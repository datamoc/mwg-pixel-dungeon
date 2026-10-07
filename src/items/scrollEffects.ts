import { Actors, Roguelike } from 'mwg';
import { sealLevelAfterArmorUpgrade } from './brokenSeal';
import { CLASS_AMMO, type ClassId } from '../classes';
import { BUFF_DURATION, addBuff, buffBlocked, type BuffId, type Creature, type Step } from '../combat';
import { t } from '../i18n/index';
import { mwlItemEffectValue } from '../mwlContent';
import { prismaticGuardMaxHp } from '../simulation/prismatic';
import { Char } from '../simulation/charState';
import { ignoresCrystalGuardianBeckon } from '../simulation/crystalSpire';
import { empoweringScrollsCharges, sharedUpgradeArmor, twinUpgradeArmor } from '../talentEffects';
import { getCurse } from './itemCurses';
import { MISSILE_DEFAULT_QUANTITY, MISSILE_MAX_DURABILITY, recordMissileUpgrade } from './missiles';
import type { EquippedRing } from './ringModifiers';
import { selectScrollId } from './scrolls';

/**
 * Scroll effects are item-domain rules. The scene supplies only world services
 * (FOV, movement, spawning and combat), keeping level orchestration out of the
 * item graph. Values and effect shape follow SPD's ScrollOf* classes.
 */
export interface ScrollEffectsContext {

	readonly hero: Creature;
	readonly creatures: Creature[];
	readonly level: { width: number; height: number; passable(x: number, y: number): boolean };
	readonly fov: { isVisible(x: number, y: number): boolean; revealAll(): void };
	readonly secrets: { isSecret(x: number, y: number): boolean; discover(x: number, y: number): void };
	isChasmCell(x: number, y: number): boolean;
	readonly creatureAt: (x: number, y: number) => Creature | null | undefined;
	readonly spawnMirrorImage: (at: Step) => void;
	readonly randomFreeCell: (exclude: Step) => Step | undefined;
	readonly moveTo: (creature: Creature, to: Step) => void;
	readonly playTeleportAppear: (from: Step, to: Step, entity: Creature) => void;
	readonly restitchAllTiles: () => void;
	readonly showDamage: (target: Creature, amount: number) => void;
	/** A rolled direct hit that calls Java `Char.damage()` rather than `Char.attack()`. */
	readonly applyDamage: (target: Creature, amount: number) => void;
	readonly showHeal: (target: Creature, amount: number) => void;
	readonly kill: (target: Creature) => void;
	readonly say: (message: string, level?: 'positive' | 'negative' | 'warning') => void;
	/** The hero's level for `PrismaticGuard.maxHP`; the scene's progression level. */
	readonly heroLevel: number;
	/** Set (or reset) the latent guard pool; the buff-map icon is re-armed with it. */
	readonly grantPrismaticGuard: (hp: number) => void;
	/** `Talent.onScrollUsed()`'s Mage/Rogue effects (`Talent.java`, tag `v3.3.8`). */
	readonly onScrollUsed: (factor?: number, chance?: number) => void;
	/** `Buff.affect(hero, ArtifactRecharge.class).set(turns)` for `ScrollOfMysticalEnergy`. */
	readonly armArtifactRecharge?: (turns: number) => void;
	/** Re-derive the hero's flags after a buff changed them (`MagicImmune`). */
	readonly syncHeroFromStats?: () => void;
	/** `Hero.search(false)` with `Foresight` up: the immediate sweep on attach. */
	readonly searchSecrets?: () => void;
	/** A `Flare` (`new Flare(5, 32).color(color, true).show(hero.sprite, 2f)`) over the hero. */
	readonly flare?: (color: number) => void;
	/** `GameScene.flash(color)`: the screen-wide flash. */
	readonly screenFlash?: (color: number) => void;
	/** `Char.damage(amount, <the scroll>)`: a non-Char magical source (`AntiMagic.RESISTS`; Aura applies, armor does not); `resistHalf` is the BOSS `resist()`. */
	readonly applyScrollDamage?: (target: Creature, amount: number, resistHalf: boolean) => void;
	/** `Buff.affect(hero, ChallengeArena.class).setup(hero.pos)`. */
	readonly startChallengeArena?: () => void;
	/** `ScrollOfDivination`'s identify-up-to-four pass (needs the scene's run-wide known sets). */
	readonly runDivination?: () => void;
	/** `ScrollOfPassage`: the interfloor return to the region's first floor. */
	readonly readPassage?: () => void;
}

export function applyScrollEffect(id: string, context: ScrollEffectsContext): boolean {
	const { hero, creatures, fov } = context;
	if (id === 'scrollRage') {
		for (const creature of creatures) {
			if (Char.isHero(creature) || Char.isNPC(creature)) continue;
			//`ScrollOfRage.doRead()` calls `mob.beckon(hero.pos)` before Amok. A sleeping
			//CrystalGuardian ignores the beckon, but visible targets receive Amok, whose `Mob.add()`
			//switches state directly to HUNTING; its Sleeping.awaken() reach gate is not involved.
			if (!ignoresCrystalGuardianBeckon(creature.kind, creature.sleeping === true)) {
				creature.sleeping = false;
				creature.seesHero = true;
			}
			if (!Char.isAlly(creature) && fov.isVisible(creature.x, creature.y)) addBuff(creature, 'amok');
		}
		context.say(t('port.log.rage'));
		return true;
	}
	if (id === 'scrollLullaby') {
		for (const creature of creatures) if (!Char.isHero(creature) && !Char.isNPC(creature) && fov.isVisible(creature.x, creature.y)) addBuff(creature, 'drowsy');
		addBuff(hero, 'drowsy');
		context.say(t('port.log.lullaby'));
		return true;
	}
	if (id === 'scrollMapping') {
		fov.revealAll();
		for (let y = 0; y < context.level.height; y++) for (let x = 0; x < context.level.width; x++) {
			if (context.secrets.isSecret(x, y)) context.secrets.discover(x, y);
		}
		context.restitchAllTiles();
		context.say(t('port.log.mapping'), 'positive');
		return true;
	}
	if (id === 'scrollMirror') {
		const cells = Roguelike.neighbourOffsets(8)
			.map(([dx, dy]) => ({ x: hero.x + dx, y: hero.y + dy }))
			.filter((at) => context.level.passable(at.x, at.y) && !context.isChasmCell(at.x, at.y) && !context.creatureAt(at.x, at.y));
		for (const at of cells.slice(0, mwlItemEffectValue('scrollMirror', 'imageCount'))) context.spawnMirrorImage(at);
		context.say(t('port.log.mirror'), 'positive');
		return true;
	}
	if (id === 'scrollRecharging') {
		addBuff(hero, 'recharging');
		context.say(t('port.log.recharging'), 'positive');
		return true;
	}
	if (id === 'scrollTeleportation') {
		delete hero.buffs['roots'];
		const destination = context.randomFreeCell(hero);
		if (destination) {
			const teleportFrom = { x: hero.x, y: hero.y };
			context.moveTo(hero, destination);
			context.playTeleportAppear(teleportFrom, destination, hero);
			context.say(t('items.scrolls.scrollofteleportation.tele'), 'positive');
		} else context.say(t('items.scrolls.scrollofteleportation.no_tele'), 'negative');
		return true;
	}
	if (id === 'scrollTerror') {
		const affected: Creature[] = [];
		//`ScrollOfTerror.doRead()` (tag `v3.3.8`) skips `ALIGNMENT == ALLY` - the rage
		//branch above already had its `!isAlly` guard, terror was missing it, so a
		//read scattered the hero's own mirror images and allies. Found by the 16th
		//monster-analysis matrix (scrolls).
		for (const creature of creatures) if (Char.isMob(creature) && fov.isVisible(creature.x, creature.y)) {
			addBuff(creature, 'terror');
			affected.push(creature);
		}
		if (affected.length === 0) context.say(t('items.scrolls.scrollofterror.none'), 'negative');
		else if (affected.length === 1) context.say(t('items.scrolls.scrollofterror.one', { '0': affected[0]!.name }), 'positive');
		else context.say(t('items.scrolls.scrollofterror.many'), 'positive');
		return true;
	}
	//Exotic scrolls (`items/scrolls/exotic/*.java`, tag `v3.3.8`), the ones that need no picker:
	if (id === 'scrollMysticalEnergy') {
		//`ScrollOfMysticalEnergy.doRead()`: `ArtifactRecharge` for 30 turns (a flare, no log line).
		context.armArtifactRecharge?.(30);
		return true;
	}
	if (id === 'scrollAntiMagic') {
		//`ScrollOfAntiMagic.doRead()`: `MagicImmune` for `MagicImmune.DURATION` (20).
		hero.buffs['magicImmune'] = Math.max(hero.buffs['magicImmune'] ?? 0, BUFF_DURATION['magicImmune']);
		context.syncHeroFromStats?.();
		return true;
	}
	if (id === 'scrollForesight') {
		//`ScrollOfForesight.doRead()`: `Foresight` for 400 turns; attaching sweeps `Hero.search(false)` at once, and the buff
		//makes every later passive search a guaranteed radius-8 circle (`searchForSecrets`).
		hero.buffs['foresight'] = Math.max(hero.buffs['foresight'] ?? 0, BUFF_DURATION['foresight']);
		context.searchSecrets?.();
		return true;
	}
	if (id === 'scrollDread') {
		//`ScrollOfDread.doRead()`: a red flare, then every non-ally mob in the hero's view gets `Dread` - or plain `Terror`
		//(`Terror.DURATION` 20) when it is immune to Dread (bosses, minibosses, STATIC mobs, Tengu: `buffBlocked`). `Dread`
		//overrides Terror, doubles the mob's speed, shortens by 5 per hit taken, and removes a mob that is 6+ cells away out of
		//sight (the monster turn and `fear.ts`).
		context.flare?.(0xff0000);
		for (const creature of creatures) {
			if (!Char.isFoe(creature) || !fov.isVisible(creature.x, creature.y)) continue;
			addBuff(creature, buffBlocked(creature, 'dread') ? 'terror' : 'dread');
		}
		return true;
	}
	if (id === 'scrollPsionicBlast') {
		//`ScrollOfPsionicBlast.doRead()`: a white screen flash and the retribution blast line; the targets are every mob in view
		//(allies and NPCs too - Java does not filter), taken before anything is damaged. Each takes `round(HT/2 + HP/2)` from the
		//scroll as source (`Char.damage()`: a BOSS halves it, an AntiMagic holder is immune, a champion's factor applies), and a
		//survivor is blinded for `Blindness.DURATION`. The reader then takes `round(HT * (0.5 * 0.9^targets))` - `AntiMagic`-reducible,
		//Aura-reducible - and, if alive, Blindness plus Weakness for five times its duration.
		context.screenFlash?.(0xffffff);
		context.say(t('items.scrolls.scrollofretribution.blast'));
		const targets = creatures.filter((c) => !Char.isHero(c) && fov.isVisible(c.x, c.y));
		const prolong = (creature: Creature, buff: BuffId, duration: number): void => {
			if (buffBlocked(creature, buff)) return;
			creature.buffs[buff] = Math.max(creature.buffs[buff] ?? 0, duration);
		};
		for (const creature of targets) {
			const raw = creature.magicImmune ? 0 : Math.round(creature.maxHp / 2 + creature.hp / 2);
			if (context.applyScrollDamage) context.applyScrollDamage(creature, raw, creature.boss === true);
			else context.applyDamage(creature, raw);
			if (creature.hp > 0) prolong(creature, 'blindness', BUFF_DURATION['blindness']);
		}
		const reader = Math.max(0, Math.round(Math.fround(hero.maxHp * Math.fround(0.5 * Math.fround(Math.pow(0.9, targets.length))))));
		if (context.applyScrollDamage) context.applyScrollDamage(hero, reader, false);
		else context.applyDamage(hero, reader);
		if (hero.hp > 0) {
			prolong(hero, 'blindness', BUFF_DURATION['blindness']);
			prolong(hero, 'weakness', BUFF_DURATION['weakness'] * 5);
		}
		return true;
	}
	if (id === 'scrollPassage') {
		context.readPassage?.();
		return true;
	}
	if (id === 'scrollDivination') {
		context.runDivination?.();
		return true;
	}
	if (id === 'scrollChallenge') {
		//`ScrollOfChallenge.doRead()`: every mob is beckoned to the reader (the Rage branch's wake-and-alert, minus Amok), then the
		//`ChallengeArena` buff starts: 100 turns of no hunger and 33% less damage while the reader stays inside the arena.
		for (const creature of creatures) {
			if (!Char.isMob(creature)) continue;
			if (!ignoresCrystalGuardianBeckon(creature.kind, creature.sleeping === true)) {
				creature.sleeping = false;
				creature.seesHero = true;
			}
		}
		hero.buffs['challengeArena'] = BUFF_DURATION['challengeArena'];
		context.startChallengeArena?.();
		return true;
	}
	if (id === 'scrollRetribution') {
		const missingHpFraction = (hero.maxHp - hero.hp) / hero.maxHp;
		const power = Math.min(mwlItemEffectValue('scrollRetribution', 'maxPower'),
			mwlItemEffectValue('scrollRetribution', 'powerPerMissingHp') * missingHpFraction);
		for (const creature of [...creatures]) {
			//`ScrollOfRetribution` is one of `AntiMagic.RESISTS`' listed source classes -
			//`Char.damage()` zeroes this blast for a MagicImmune creature the same way it does
			//for every other RESISTS-listed source.
			if (Char.isHero(creature) || Char.isNPC(creature) || !fov.isVisible(creature.x, creature.y) || creature.magicImmune) continue;
			const rawDamage = Math.round(creature.maxHp * mwlItemEffectValue('scrollRetribution', 'baseHpFraction')
				+ creature.hp * power * mwlItemEffectValue('scrollRetribution', 'targetHpScale'));
			//`Char.damage()` halves the blast for a `Property.BOSS` target (`BOSS` resists `ScrollOfRetribution`), the same class resistance Psionic Blast takes above.
			if (context.applyScrollDamage) context.applyScrollDamage(creature, rawDamage, creature.boss === true);
			else context.applyDamage(creature, rawDamage);
			//`ScrollOfRetribution.doRead()` (`ScrollOfRetribution.java`, tag `v3.3.8`)
			//prolongs `Blindness` (10) on every damaged survivor plus the reader.
			//Java's Blindness is vision-only (no `act()` override, no stat touch -
			//blinded chars just see less far), which has no seam here; `daze` is the
			//standing stand-in (same as the Dazzling curse), overstating slightly
			//since it also halves rolls. Survivors only, matching Java's `isAlive()`.
			if (creature.hp > 0 && !buffBlocked(creature, 'daze')) creature.buffs['daze'] = Math.max(creature.buffs['daze'] ?? 0, 10);
		}
		addBuff(hero, 'weakness');
		if (!buffBlocked(hero, 'daze')) hero.buffs['daze'] = Math.max(hero.buffs['daze'] ?? 0, 10);
		context.say(t('items.scrolls.scrollofretribution.blast'), 'warning');
		return true;
	}
	if (id === 'scrollPrismatic') {
		//`ScrollOfPrismaticImage.doRead()` (tag `v3.3.8`): heal every live image to
		//its HT with the floating heal readout, else grant the latent guard at full
		//charge. Java's middle branch (a stasis ally that is an image) has no system
		//here - no Cleric spells, so no stasis ally can ever be an image. Java logs
		//no line on this read (READ sample plus read animation only); the buff icon
		//and the hatched image are the feedback, so this port logs none either.
		//Re-reading with a live image heals rather than stacking guards, exactly
		//like Java's `found` check; re-reading with only a guard active resets its
		//pool to full (`Buff.affect` on the existing buff, then `set(maxHP)`).
		let found = false;
		for (const creature of creatures) {
			//A fading image sits at 0 HP but is still a live mob (`isActive()` while
			//`deathTimer > 0`), and Java heals it back to full - the scroll is the
			//rescue for a fading image. Anything at 0 HP without a fade counter is
			//unreachable (death removes it), so the fade check doubles as the guard.
			if (!Char.isAlly(creature) || creature.allyKind !== 'prismatic') continue;
			if (creature.hp <= 0 && creature.prismaticFade === undefined) continue;
			found = true;
			if (creature.hp < creature.maxHp) {
				const restored = creature.maxHp - creature.hp;
				creature.hp = creature.maxHp;
				delete creature.prismaticFade;
				context.showHeal(creature, restored);
			} else delete creature.prismaticFade;
		}
		if (!found) context.grantPrismaticGuard(prismaticGuardMaxHp(context.heroLevel));
		return true;
	}
	return false;
}

/**
 * The scroll-read selection plus dispatch: `readScroll` in the scene, moved here
 * verbatim as the file-size refactor's twenty-seventh extraction, behavior-identical.
 * The scene keeps the one-line adapter plus a builder.
 */
export interface ReadScrollContext extends ScrollEffectsContext {
	readonly bag: Actors.Inventory;
	readonly requestedItemId: string | null;
	readonly requestedItemInstanceId: string | undefined;
	/** `Ring.setKnown()` on identify - the scene owns the per-run known set. */
	readonly markRingTypesKnown: (ids: string[]) => void;
	/** `Potion.setKnown()` on identify, and the `Potion.isIdentified() == isKnown()` gate
	 * over the target pick below - the scene owns the run-wide class set (R112). */
	readonly markPotionKindsKnown: (ids: string[]) => void;
	/** `Statistics.itemTypesDiscovered` for an identified wand/missile (`Trinity.java`, v3.3.8). */
	/** `ScrollOfIdentify.IDItem()` under the Shard of Oblivion: a weapon, armor or ring is only made ready to identify (true when it was handled). */
	readonly shardMarkReady?: (item: { id: string; instanceId?: string; identified?: boolean }) => boolean;
	readonly markMindFormItemDiscovered: (item: { id: string; identified?: boolean; quantity?: number; sourceClass?: string; tippedSeed?: string }) => void;
	readonly potionKindKnown: (id: string) => boolean;
	readonly heroClass: string;
	readonly talentRank: (id: string) => number;
	//Get/set pair (not set-only like TransmuteFlowContext): this builder spreads
	//scrollEffectsContext(), and a spread literal cannot satisfy a set-only member.
	get empoweredZaps(): number;
	set empoweredZaps(zaps: number);
	readonly itemDisplayName: (id: string, identified: boolean) => string;
	readonly procIdentifyTalents: () => void;
	/** `Talent.onScrollUsed()`'s Cleric half (tag `v3.3.8`) - the scene
	 * implementation no-ops unless the hero is a Cleric with the talent. */
	readonly armRecallInscription: (sourceClass: string) => void;
	readonly startTransmutationPick: (instanceId: string | undefined, opts?: { freeRecast?: boolean; generatedRead?: boolean }) => boolean;
	/** `ScrollOfEnchantment`'s gear + offer pickers; the scroll is consumed when an offer is chosen, so no pre-consume here. */
	readonly startEnchantmentPick?: (instanceId: string | undefined, consume?: boolean) => boolean;
	/** `ScrollOfMetamorphosis`'s talent pickers; the scroll is consumed when a swap is made. */
	readonly startMetamorphosis?: (instanceId: string | undefined, consume?: boolean) => boolean;
	/** `ScrollOfSirensSong`'s cell targeter; the scroll is consumed when a mob is chosen. */
	readonly startSirensSong?: (instanceId: string | undefined, consume?: boolean) => boolean;
	get weaponAffix(): string | null;
	set weaponAffix(affix: string | null);
	get armorGlyph(): string | null;
	set armorGlyph(glyph: string | null);
	/** Live equipped-ring object; the cleanse fallback clears its curse in place. */
	readonly equippedRing: EquippedRing | null;
	readonly equippedRing2?: EquippedRing | null;
	readonly syncHeroFromStats: () => void;
}

/**
 * The `getClass()` Java's `readAnimation` reports to `Talent.onScrollUsed()`
 * (`items/scrolls/Scroll.java`, tag `v3.3.8`) per port scroll id. Four ids rename
 * (`scrollCleanse` is `ScrollOfRemoveCurse`, `scrollMapping` is
 * `ScrollOfMagicMapping`, `scrollMirror` is `ScrollOfMirrorImage`, `scrollPrismatic`
 * is the exotic `ScrollOfPrismaticImage`); the rest are `ScrollOf` + remainder.
 * Unknown ids have no Java class and arm nothing (their cost would be 0, which
 * also fails `canCast`). Upgrade/transmutation never reach the call below -
 * refused/delegated before the consume - so they need no special case.
 */
export function recallScrollClass(id: string): string | undefined {
	if (id === 'scrollCleanse') return 'ScrollOfRemoveCurse';
	if (id === 'scrollMapping') return 'ScrollOfMagicMapping';
	if (id === 'scrollMirror') return 'ScrollOfMirrorImage';
	if (id === 'scrollPrismatic') return 'ScrollOfPrismaticImage';
	if (!id.startsWith('scroll')) return undefined;
	const known = ['scrollIdentify', 'scrollLullaby', 'scrollRage', 'scrollRecharging',
		'scrollRetribution', 'scrollTeleportation', 'scrollTerror', 'scrollTransmutation', 'scrollUpgrade',
		//the exotics with a read effect that needs no picker; Enchantment, Metamorphosis and Siren's Song consume their scroll
		//when the choice is made, which a free Recall Inscription re-read has no scroll to do, so they are not recallable here
		'scrollMysticalEnergy', 'scrollAntiMagic', 'scrollForesight', 'scrollDread', 'scrollPsionicBlast', 'scrollChallenge',
		'scrollDivination', 'scrollPassage'];
	if (!known.includes(id)) return undefined;
	return `ScrollOf${id.slice('scroll'.length)}`;
}

/**
 * `RecallInscription.onCast()`'s re-read (`RecallInscription.java`, tag `v3.3.8`):
 * the recalled scroll is a fresh instance (`Reflection.newInstance`) read with
 * `talentChance = 0` - its effect runs fully (identify still identifies, the cleanse
 * fallback still cleanses) but nothing is consumed from the bag, no talent procs
 * fire (`EMPOWERING_SCROLLS`, identify talents, the recall re-arm), and no turn is
 * spent here (Java's `onCast` spends none either). `forceItemId` selects that
 * scroll directly; transmutation recall keeps its own path (it still consumes the
 * *target*, so it threads through `startTransmutationPick`, not here).
 */
/**
 * The inverse of `recallScrollClass`: the port id a tracked Java scroll class
 * re-reads as in `resolveRecall`. Exotic classes have no port effect (this port
 * generates no exotic scrolls, so they can never be tracked either) and map to
 * `undefined`, which refuses the cast like a lapsed tracker.
 */
export function recallPortScrollId(javaClass: string): string | undefined {
	switch (javaClass) {
		case 'ScrollOfRemoveCurse': return 'scrollCleanse';
		case 'ScrollOfMagicMapping': return 'scrollMapping';
		case 'ScrollOfMirrorImage': return 'scrollMirror';
		case 'ScrollOfPrismaticImage': return 'scrollPrismatic';
		case 'ScrollOfMysticalEnergy': return 'scrollMysticalEnergy';
		case 'ScrollOfAntiMagic': return 'scrollAntiMagic';
		case 'ScrollOfForesight': return 'scrollForesight';
		case 'ScrollOfDread': return 'scrollDread';
		case 'ScrollOfPsionicBlast': return 'scrollPsionicBlast';
		case 'ScrollOfChallenge': return 'scrollChallenge';
		case 'ScrollOfDivination': return 'scrollDivination';
		case 'ScrollOfPassage': return 'scrollPassage';
		case 'ScrollOfIdentify': return 'scrollIdentify';
		case 'ScrollOfLullaby': return 'scrollLullaby';
		case 'ScrollOfRage': return 'scrollRage';
		case 'ScrollOfRecharging': return 'scrollRecharging';
		case 'ScrollOfRetribution': return 'scrollRetribution';
		case 'ScrollOfTeleportation': return 'scrollTeleportation';
		case 'ScrollOfTerror': return 'scrollTerror';
		case 'ScrollOfTransmutation': return 'scrollTransmutation';
		default: return undefined;
	}
}

/**
 * The port bag id a tracked Java class re-activates as (`resolveRecall`) and names
 * in the tracker's info window: `StoneOfX` stones lowercase their initial, scrolls
 * invert `recallScrollClass`. `undefined` for classes this port has no effect for
 * (exotics, unknowns) - which refuses the cast like a lapsed tracker.
 */
export function recallTrackedPortId(javaClass: string): string | undefined {
	if (javaClass.startsWith('StoneOf')) {
		if (!RECALLABLE_STONES.has(javaClass)) return undefined;
		return `stone${javaClass.slice('Stone'.length)}`;
	}
	return recallPortScrollId(javaClass);
}

/** The twelve `Runestone` classes `recastStone` (`stones.ts`) reactivates - extend both. */
const RECALLABLE_STONES: ReadonlySet<string> = new Set(['StoneOfFlock', 'StoneOfAggression',
	'StoneOfAugmentation', 'StoneOfFear', 'StoneOfDeepSleep', 'StoneOfBlink',
	'StoneOfClairvoyance', 'StoneOfShock', 'StoneOfBlast', 'StoneOfEnchantment',
	'StoneOfDetectMagic', 'StoneOfIntuition']);

export function readScrollFlow(context: ReadScrollContext, opts?: { freeRecast?: boolean; generatedRead?: boolean; forceItemId?: string }): boolean {
	const { bag } = context;
	const free = opts?.freeRecast === true;
	const selectedScroll = opts?.forceItemId ?? selectScrollId({
		bag,
		requestedItemId: context.requestedItemId,
		say: (line, level) => context.say(line, level === 'info' ? undefined : level),
	});
	if (!selectedScroll) return false;
	//`Talent.EMPOWERING_SCROLLS` (Battlemage/Warlock T3): reading any scroll arms the next
	//1/2/3 wand zaps at +3 levels (`empoweredZaps`, consumed one per zap in `useSpecial`'s
	//zap branch). Armed here at selection time rather than at consumption: every branch
	//below consumes the scroll on a successful read (transmutation inside
	//`completeTransmutation`, which arms the same way), while a cancelled picker or an
	//empty eligible list consumes nothing - and arming on a cancelled read would hand out
	//free charges, so transmutation returns before arming and arms only on success there.
	//(Identify/effect/cleanse all consume below, so arming here is exact for them.)
	const armEmpowered = selectedScroll !== 'scrollTransmutation'
		&& context.talentRank('empowering_scrolls') > 0;
	//`ScrollOfIdentify` picks Java's `!Item.isIdentified()` target (`ScrollOfIdentify.java`,
	//tag `v3.3.8`), and for potions `isIdentified()` returns `isKnown()` - so a potion whose
	//CLASS is already known is not a target even while this instance never had its flag set
	//(a colour-mate learned by quaffing, or a pickup made after the class was learned).
	const unidentified = bag.items.find((i) => !i.identified && i.quantity > 0
		&& !(i.id.startsWith('potion') && context.potionKindKnown(i.id)));
	const id = selectedScroll;
	if (id === 'scrollUpgrade') {
		context.say(t('port.log.scrollisforgear'));
		return false;
	}
	//Transmutation targeting and reroll live in `items/transmutation.ts` behind
	//`TransmuteFlowContext` (file-size refactor) - see `startTransmutationPick`.
	if (id === 'scrollTransmutation') return context.startTransmutationPick(context.requestedItemInstanceId,
		{ freeRecast: free, generatedRead: opts?.generatedRead === true });
	if (id === 'scrollSirensSong' && context.startSirensSong) return context.startSirensSong(context.requestedItemInstanceId, !free && !opts?.generatedRead);
	if (id === 'scrollMetamorphosis' && context.startMetamorphosis) return context.startMetamorphosis(context.requestedItemInstanceId, !free && !opts?.generatedRead);
	if (id === 'scrollEnchantment' && context.startEnchantmentPick) return context.startEnchantmentPick(context.requestedItemInstanceId, !free && !opts?.generatedRead);
	if (!free && !opts?.generatedRead) bag.remove(id, 1, context.requestedItemInstanceId);
	//`Scroll.readAnimation()` reaches `Talent.onScrollUsed()` after the successful read
	//(`Scroll.java`, tag `v3.3.8`); free Recall Inscription re-reads use talentChance 0.
	if (!free) context.onScrollUsed();
	//`Scroll.readAnimation()`'s `Random.Float() < talentChance` (same file): chance is 1
	//for every ported scroll, so each successful read below arms the recall tracker -
	//except a free re-read, whose `talentChance = 0` reports no class back.
	const recallClass = free ? undefined : recallScrollClass(id);
	if (recallClass !== undefined) context.armRecallInscription(recallClass);
	if (armEmpowered && !free) context.empoweredZaps = empoweringScrollsCharges(context.talentRank('empowering_scrolls'));

	if (id === 'scrollIdentify') {
		if (unidentified && context.shardMarkReady?.(unidentified)) {
			context.say(t('items.trinkets.shardofoblivion.identify_ready', { '0': context.itemDisplayName(unidentified.id, false) }), 'positive');
		} else if (unidentified) {
			Actors.identify(unidentified);
			context.markMindFormItemDiscovered(unidentified);
			if (unidentified.id.startsWith('ring_')) context.markRingTypesKnown([unidentified.id]);
			if (unidentified.id.startsWith('potion')) context.markPotionKindsKnown([unidentified.id]);
			//**Correction, 2026-09-09 roadmap pass**: a prior audit pass (checking only
			//Java tags `v3.3.8`/`4.0.0-beta`) wrongly called `test_subject`/`tested_hypothesis`
			//invented substitutes for the unrelated `PROVOKED_ANGER`/`LINGERING_MAGIC` talents.
			//They are real, named talents in the version of SPD this checkout's generated
			//message catalog was actually built from (`actors.hero.talent.test_subject`/
			//`tested_hypothesis`, real English text still in `src/generated/spdMessages.ts`),
			//simply absent from the two older tags checked. Both amounts live in
			//`procIdentifyTalents`, which every identify site shares (see its own comment).
			const heal = context.talentRank('test_subject');
			const charge = context.talentRank('tested_hypothesis');
			if (!free && (heal > 0 || charge > 0)) context.procIdentifyTalents();
			//The old secret-revealing radius here invoked `arcaneVisionRadius()` - removed
			//outright: real Arcane Vision (Mage T2, `Wand.wandProc()`) marks the ZAPPED
			//target with `CharAwareness` for `5+5*points` turns, and has no identify/read
			//interaction at all. Revealing secrets on identify had no Java basis (the same
			//fabricated-stand-in class as the old Nature's Bounty dew odds). The real
			//zap-half lives in `useSpecial`'s zap branch now.
			context.say(t('port.log.identify', { item: context.itemDisplayName(unidentified.id, true) }), 'positive');
		} else context.say(t('port.log.nothingunidentified'), 'negative');
	} else if (applyScrollEffect(id, context)) {
		return true;
	} else {
		//ScrollOfRemoveCurse.doRead() is genuinely this branch's effect ('scrollCleanse' hits
		//it correctly). `ScrollOfTransmutation` has its own transmute branch above, so
		//this default is only reached by genuinely unknown scroll ids - still Remove
		//Curse's effect, a deliberate fallback rather than a silent misbehavior.
		//See `PORT_COVERAGE.md`.
		for (const b of ['weakness', 'vulnerable', 'hex', 'daze'] as BuffId[]) delete context.hero.buffs[b];
		for (const item of bag.items) if (item.cursed || getCurse(item.affix ?? '')) Actors.removeAffix(item);
		if (getCurse(context.weaponAffix ?? '')) context.weaponAffix = null;
		if (getCurse(context.armorGlyph ?? '')) context.armorGlyph = null;
		if (context.equippedRing?.cursed) context.equippedRing.cursed = false;
		if (context.equippedRing2?.cursed) context.equippedRing2.cursed = false;
		context.syncHeroFromStats();
		context.say(t('port.log.cleanse'), 'positive');
	}
	return true;
}

/**
 * The `scrollUpgrade` action (`upgradeGear` in the scene, plus its
 * `rollUpgradeAffixLoss` helper), moved here verbatim as the file-size refactor's
 * twenty-eighth extraction, behavior-identical - except that the two `Random` rolls
 * arrive on the context (`randomInt`/`randomFloat`, the scene passing the real ones),
 * so the headless drive can script them exactly like the suite's other scripted-rng
 * seams. The scene keeps the one-line adapter plus a builder.
 */
export interface UpgradeGearContext {
	readonly bag: Actors.Inventory;
	readonly hero: Creature;
	readonly heroClass: ClassId;
	readonly subclass: () => string | null;
	readonly talentRank: (id: string) => number;
	get missileLevel(): number;
	set missileLevel(level: number);
	get weaponLevel(): number;
	set weaponLevel(level: number);
	get weaponCursed(): boolean;
	set weaponCursed(cursed: boolean);
	readonly weaponCursedKnown: boolean;
	get armorLevel(): number;
	set armorLevel(level: number);
	get armorCursed(): boolean;
	set armorCursed(cursed: boolean);
	readonly armorCursedKnown: boolean;
	get ammo(): number;
	set ammo(ammo: number);
	set ammoDurability(durability: number);
	get ammoSetId(): string;
	set ammoSetId(id: string);
	readonly newMissileSetId: () => string;
	get missileThresholds(): Map<string, number>;
	set missileThresholds(thresholds: Map<string, number>);
	readonly wandCharges: { refund(n: number): void };
	get weaponAffix(): string | null;
	set weaponAffix(affix: string | null);
	get armorGlyph(): string | null;
	set armorGlyph(glyph: string | null);
	get weaponHardened(): boolean;
	set weaponHardened(hardened: boolean);
	get armorHardened(): boolean;
	set armorHardened(hardened: boolean);
	/** The worn armor's `BrokenSeal` (`Armor.upgrade()` raises a level-0 seal to 1). Optional: headless contexts have no seal. */
	armorSealed?: boolean;
	armorSealLevel?: number;
	/** Scriptable rolls: `Random.int`/`Random.float` in play, a queue in the suite. */
	readonly randomInt: (min: number, max: number) => number;
	readonly randomFloat: (bound: number) => number;
	/** `Talent.onScrollUsed()` after a successful paid ScrollOfUpgrade. */
	readonly onScrollUsed: (factor?: number, chance?: number) => void;
	readonly say: (message: string, level?: 'positive' | 'negative' | 'warning') => void;
	readonly syncHeroFromStats: () => void;
}

export function upgradeGearFlow(context: UpgradeGearContext): boolean {
	if (!context.bag.find('scrollUpgrade')) {
		context.say(t('port.log.noupgrade'), 'negative');
		return false;
	}
	//The headless auto-selection (no picker): with ammo users, catch missiles up after both equipped items have reached
	//that level; otherwise choose the lower-level weapon/armor pair. The live scene now opens the Java item picker instead
	//(`scenes/dungeon/upgradeScrollPick.ts`) and calls `upgradeEquippedSlot` for the chosen worn slot.
	const target = CLASS_AMMO.has(context.heroClass) && context.missileLevel < Math.min(context.weaponLevel, context.armorLevel) ? 'missile'
		: context.weaponLevel <= context.armorLevel ? 'weapon' : 'armor';
	return upgradeEquippedSlot(context, target);
}

/** One paid Scroll of Upgrade on a worn slot (`Weapon.upgrade()` / `Armor.upgrade()` / the wielded missile stack's
 * `MissileWeapon.upgrade()`), consuming the scroll. Shared by the headless auto-selection above and the live item picker. */
export function upgradeEquippedSlot(context: UpgradeGearContext, target: 'missile' | 'weapon' | 'armor'): boolean {
	if (!context.bag.find('scrollUpgrade')) {
		context.say(t('port.log.noupgrade'), 'negative');
		return false;
	}
	if (target === 'missile') {
		context.bag.remove('scrollUpgrade', 1);
		context.missileLevel++;
		//`MissileWeapon.upgrade()` on the wielded stack: full wear, and the refill to
		//`defaultQuantity()` - the pile count *is* that stack's quantity here.
		context.ammo = Math.max(context.ammo, MISSILE_DEFAULT_QUANTITY);
		context.ammoDurability = MISSILE_MAX_DURABILITY;
		//`MissileWeapon.upgrade()`: the upgraded stack's set records `trueLevel()+1`, so
		//heaps of that set scattered before this upgrade crumble on pickup (see below).
		//An upgraded *stack* owns the set its threshold is recorded under, so an empty pile - which
		//has no stack yet - mints one now rather than recording a threshold under the empty set.
		if (!context.ammoSetId) context.ammoSetId = context.newMissileSetId();
		context.missileThresholds = recordMissileUpgrade(context.missileThresholds, context.ammoSetId, context.missileLevel);
		context.syncHeroFromStats();
		context.say(t('port.log.missileupgraded', { level: context.missileLevel }), 'positive');
	} else if (target === 'weapon') {
		//Weapon.upgrade(): fixed class tier, plain +1 level.
		context.bag.remove('scrollUpgrade', 1);
		rollUpgradeAffixLoss(context, 'weapon');
		context.weaponLevel++;
		const sharedArmor = sharedUpgradeArmor(context.subclass(), context.talentRank('shared_upgrades'), context.armorLevel);
		const twinArmor = twinUpgradeArmor(context.subclass(), context.talentRank('twin_upgrades'), context.armorLevel);
		context.armorLevel += Math.max(sharedArmor, twinArmor);
		if (context.talentRank('energizing_upgrade') > 0) context.wandCharges.refund(context.talentRank('energizing_upgrade') === 1 ? 4 : 6);
		if (context.talentRank('mystical_upgrade') > 0) context.hero.buffs['cloak'] = 9999;
		context.syncHeroFromStats();
		context.say(
			t('port.log.weaponupgraded', { level: context.weaponLevel, min: context.hero.damage[0], max: context.hero.damage[1] }),
			'positive'
		);
	} else {
		//Armor.upgrade(): fixed class tier, plain +1 level.
		context.bag.remove('scrollUpgrade', 1);
		rollUpgradeAffixLoss(context, 'armor');
		//`Armor.upgrade()`: `if (seal != null && seal.level() == 0) seal.upgrade()`, before the armor's own +1.
		if (context.armorSealed) context.armorSealLevel = sealLevelAfterArmorUpgrade(true, context.armorSealLevel ?? 0);
		context.armorLevel++;
		context.syncHeroFromStats();
		context.say(t('port.log.armorupgraded', { level: context.armorLevel }), 'positive');
	}
	//`Scroll.readAnimation()` runs the shared talent hook after the successful upgrade.
	context.onScrollUsed(2); //`ScrollOfUpgrade.talentFactor = 2f` (tag `v3.3.8`)
	return true;
}

/** `Armor.upgrade()`'s `lossChanceStart` (`Armor.java` 478-482, tag `v3.3.8`): 4, raised by `1 + points` when a NON-Warrior
 * holds `RUNIC_TRANSFERENCE` (only reachable through Scroll of Metamorphosis). Only the start level moves - the chance
 * itself stays `2^(level-4)`, so the first loss roll after the floor is already 2^(floor-4)/10 (e.g. +6 at 1 point). */
export function armorGlyphLossFloor(context: Pick<UpgradeGearContext, 'heroClass' | 'talentRank'>): number {
	const points = context.talentRank('runic_transference');
	return context.heroClass !== 'warrior' && points > 0 ? 4 + 1 + points : 4;
}

/** Shared `Weapon.upgrade()`/`Armor.upgrade()` affix-loss roll, keyed on the CURRENT
 * upgrade level (before the +1 level is applied). `getCurse` distinguishes curse from
 * good affixes exactly the way `hasCurseEnchant()`/`hasCurseGlyph()` do. */
export function rollUpgradeAffixLoss(context: UpgradeGearContext, slot: 'weapon' | 'armor'): void {
	const affix = slot === 'weapon' ? context.weaponAffix : context.armorGlyph;
	const level = slot === 'weapon' ? context.weaponLevel : context.armorLevel;
	const wasCursed = slot === 'weapon' ? context.weaponCursed : context.armorCursed;
	const wasCursedKnown = slot === 'weapon' ? context.weaponCursedKnown : context.armorCursedKnown;
	const hadCurseAffix = Boolean(getCurse(affix ?? ''));
	//`Weapon.upgrade()`/`Armor.upgrade()`'s hardening branch, which comes *before* the affix
	//rolls and replaces them: while the item is hardened the enchant cannot be lost at all -
	//what can be lost is the hardening itself, with the same escalating odds but starting one
	//step later (`level() >= 6 && Random.Float(10) < 2^(level-6)`, against the ordinary
	//roll's `level() >= 4 && ... 2^(level-4)`). The affix-loss branch is guarded on the affix
	//being present in Java too (`else if (glyph != null)`); the separate item curse still clears.
	if (affix && (slot === 'weapon' ? context.weaponHardened : context.armorHardened)) {
		if (level >= 6 && context.randomFloat(10) < Math.pow(2, level - 6)) {
			if (slot === 'weapon') {
				context.weaponHardened = false;
				context.say(t('port.log.hardeninggone.weapon'), 'warning');
			} else {
				context.armorHardened = false;
				context.say(t('port.log.hardeninggone.armor'), 'warning');
			}
		}
	} else if (affix && getCurse(affix)) {
		if (context.randomInt(0, 3) === 0) {
			if (slot === 'weapon') context.weaponAffix = null;
			else context.armorGlyph = null;
		}
	} else if (affix && level >= (slot === 'armor' ? armorGlyphLossFloor(context) : 4) && context.randomFloat(10) < Math.pow(2, level - 4)) {
		if (slot === 'weapon') {
			context.weaponAffix = null;
			context.say(t('items.weapon.weapon.incompatible'), 'warning');
		} else {
			context.armorGlyph = null;
			context.say(t('items.armor.armor.incompatible'), 'warning');
		}
	}
	//`Weapon.upgrade()`/`Armor.upgrade()` (`Weapon.java`/`Armor.java`, tag `v3.3.8`)
	//always clear the item's `cursed` flag after resolving affix loss. The port previously
	//tracked enchant/glyph curses but dropped this separate item state, leaving equipped
	//gear bound after its Java upgrade should have weakened the curse.
	if (slot === 'weapon') context.weaponCursed = false;
	else context.armorCursed = false;
	const currentAffix = slot === 'weapon' ? context.weaponAffix : context.armorGlyph;
	if (hadCurseAffix && !getCurse(currentAffix ?? '') && wasCursedKnown) {
		context.say(t('items.scrolls.scrollofupgrade.remove_curse'), 'positive');
	} else if (wasCursed && wasCursedKnown) {
		context.say(t('items.scrolls.scrollofupgrade.weaken_curse'), 'positive');
	}
}
