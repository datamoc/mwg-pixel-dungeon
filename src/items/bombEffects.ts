import { Random, Roguelike } from 'mwg';
import { absorbShield, addBuff, BUFF_DURATION, buffBlocked, doomDamage, npcHasNoOpDamageAndBuff, reigniteBuff, type Creature, type GroundItem, type Step } from '../combat';
import { isUndeadOrDemonic } from '../monsters';
import { MWL_BOMB_RULES, mwlItemEffectValue } from '../mwlContent';
import type { DamageSourceElement } from '../simulation/buffs';
import { smokeBombSeedPlan } from '../simulation/smoke';
import { SPECIALTY_BOMB_IDS } from './itemKinds';
import { Char } from '../simulation/charState';

export interface BombEffectsContext {
	readonly hero: Creature;
	readonly creatures: Creature[];
	readonly groundItems: GroundItem[];
	readonly depth: number;
	readonly progressionLevel: number;
	readonly level: { width: number; height: number; inside(x: number, y: number): boolean; passable(x: number, y: number): boolean };
	readonly isFlammableTerrain: (x: number, y: number) => boolean;
	readonly burnFlammableTerrain: (x: number, y: number) => void;
	readonly creatureAt: (x: number, y: number) => Creature | null;
	readonly groundItemAt: (x: number, y: number) => GroundItem | null;
	readonly removeGroundItem: (ground: GroundItem) => void;
	readonly explodeGroundItem: (ground: GroundItem, chained: Set<string>) => boolean;
	readonly spawnSheep: (at: Step) => void;
	readonly seedFire: (x: number, y: number, duration: number) => void;
	readonly seedSmoke: (x: number, y: number, volume: number) => void;
	readonly growRegrowthBomb: (x: number, y: number) => void;
	readonly cureHeroBuffs: () => void;
	readonly noHealing: boolean;
	readonly healHeroFromRegrowth: () => void;
	readonly onBombDeath: () => void;
	readonly onPharmacophobia: () => void;
	readonly absorbHeroDamage: (amount: number) => number;
	readonly protectDamage?: (target: Creature, amount: number) => number;
	readonly showDamage: (target: Creature, amount: number) => void;
	/** `Bomb.explode()` presentation (tag `v3.3.8`): BLAST always, plus the 30-mote
	 * burst when the blast is destructive. Scene callers wire it; headless item-rule
	 * callers omit it, like `applyCharacterDamage`. */
	readonly blastPresentation?: (x: number, y: number, destructive: boolean) => void;
	readonly kill: (target: Creature, cause?: 'poison' | 'fire' | 'hunger' | 'trap' | 'foe') => void;
	readonly say: (message: string, level?: 'positive' | 'negative' | 'warning') => void;
	readonly yogShielded: (target: Creature) => boolean;
	readonly guardFist: (target: Creature) => boolean;
	readonly clampTenguBracket: (target: Creature, previousHp: number) => void;
	/** `LockedFloor.addTime` from each boss's `damage()` override (`simulation/regeneration.ts`). */
	readonly onBossDamageTaken?: (target: Creature, dealt: number, hpLost: number) => void;
	readonly yogDamageHook: (target: Creature, previousHp: number) => void;
	readonly kingDamageHook: (target: Creature) => void;
	readonly tenguBracketJump: (target: Creature, previousHp: number) => void;
	/** Clears `Statistics.qualifiedForBossChallengeBadge` when a bomb hurts a boss: a bomb is
	 * never a plain weapon hit. Optional so headless callers keep working. */
	readonly onNonWeaponBossDamage?: (target: Creature) => void;
	/** Clears the badge when Tengu's own bomb blast catches the hero (`BombAbility.act()`,
	 * tag `v3.3.8`, fouls on presence in radius, even at zero damage). Optional likewise. */
	readonly onTenguBombHeroHit?: () => void;
	/** Scene-backed `Char.damage()` dispatcher. When present, all production blast callers
	 * share the scene's target overrides, shields, HP bookkeeping and death hooks; headless
	 * item-rule callers may omit it and exercise this module's compatibility implementation. */
	readonly applyCharacterDamage?: (target: Creature, amount: number, options: CharacterDamageOptions) => boolean;
	/** `PhantomPiranha.damage()` halves direct non-character damage and relocates after a
	 * surviving hit. Bomb/blob sources are not `Char` instances in Java, so these callbacks
	 * intentionally use the source-less random-water branch. */
	readonly phantomPiranhaDamage?: (target: Creature, amount: number) => number;
	readonly phantomPiranhaSurvived?: (target: Creature) => void;
}

/** Call-specific parts of `Char.damage()` that are not properties of the target itself. */
export interface CharacterDamageOptions {
	readonly pierceArmor: boolean;
	/** Mirrors `kill()`'s cause union (`deathSaveRefresh.ts`) so non-attack sources -
	 * blobs and traps next - can name their death badge exactly like `attack()` can. */
	readonly cause: 'foe' | 'fire' | 'trap' | 'poison' | 'hunger' | 'falling' | 'friendlyMagic';
	/** A source policy that already applied `Doom` before this shared dispatch. */
	readonly skipDoom?: boolean;
	/** Direct `Char.damage()` paths bypass `Char.attack()`'s Aura reduction (`Char.java:465-469`). */
	readonly skipAura?: boolean;
	/** A magical source: the hero-side `absorbHeroDamage(_, true)` path (skips Earthroot/HolyWard like Java's non-melee sources). */
	readonly magical?: boolean;
	/** The caller runs its own `kill()` tail after post-hit work (a wand zap loop's XP/loot flow),
	 * so the dispatch writes HP and runs every damage hook but leaves the final `kill` to it. */
	/** `Char.damage()`'s `resist(srcClass)` for an elemental source class (ICY/ELECTRIC/FIERY holders halve it,
	 * one `Math.round`), applied after Doom exactly where Java does. */
	readonly sourceElement?: DamageSourceElement;
	/** `Char.damage()`'s `resist(srcClass)` for a target-specific source class the element lookup
	 * cannot express: `YogFist.BurningFist`'s own `resistances.add(GeyserTrap.class)` (`YogFist.java`
	 * 284, tag `v3.3.8`) halves its geyser hit. Same static 0.5 and single `Math.round` as
	 * `sourceElement`, at the same post-Doom position. */
	readonly sourceClassResistHalf?: boolean;
	readonly deferKill?: boolean;
	/** The hit is itself a `LifeLink` share (`ch.damage(dmg, link)`): `Char.damage()` skips the link split for `src instanceof LifeLink`, which is what ends the recursion. */
	readonly lifeLink?: boolean;
	/** Hero-side `Hero.damage()` pieces the caller already applied (`Skeleton.die()`'s Earthroot/HolyWard folding). */
	readonly heroAbsorb?: { skipEarthroot?: boolean; skipHolyWard?: boolean };
	/** Fired when `MirrorImage.damage()` / `PrismaticImage.die()` consumed the hit (the victim
	 * faded instead of taking ordinary HP damage) so a looping caller can skip its post-hit work. */
	readonly onFade?: () => void;
	readonly onHeroDeath?: () => void;
	readonly onNonWeaponBossDamage?: (target: Creature) => void;
}

/** Exported for `CursedWand.Explosion` (`simulation/cursedWand.ts`'s scoping note): a bare
 * `Bomb.ConjuredBomb` (an empty `Bomb` subclass with no overrides, tag `v3.3.8`) resolves the
 * exact same per-character blast damage this function already implements for every ordinary
 * bomb, so the cursed effect reuses it directly rather than re-deriving the boss-hook/King-
 * shield/PhantomPiranha/Yog/Tengu edge cases it already covers. */
export function applyBlastDamage(target: Creature, amount: number, pierceArmor: boolean, context: BombEffectsContext): boolean {
	if (context.applyCharacterDamage) {
		return context.applyCharacterDamage(target, amount, {
			pierceArmor,
			cause: 'fire',
			onHeroDeath: context.onBombDeath,
			onNonWeaponBossDamage: context.onNonWeaponBossDamage,
		});
	}
	//`Sheep.damage()` (tag `v3.3.8`) is a no-op - the blast passes through sheep.
	if (target.allyKind === 'sheep') return false;
	//`SentryRoom$Sentry.damage()` (tag `v3.3.8`) is likewise a no-op.
	if (target.kind === 'sentry') return false;
	//The named quest/shop NPCs override `damage(int, Object)` with a no-op (tag `v3.3.8`); Ward inherits Char.damage.
	//The scene dispatch (`applyCharacterDamage`) carries this gate for live callers;
	//this headless compatibility half needs its own copy, exactly like the two above.
	if (npcHasNoOpDamageAndBuff(target)) return false;
	//`Challenge.SpectatorFreeze` makes `Char.isInvulnerable()` true for every damage
	//source (tag `v3.3.8`), not only melee attacks. Keep the bomb's damage roll above
	//this seam, then discard the HP change just as Java's `Char.damage()` does.
	if (!Char.isHero(target) && target.buffs['spectatorFreeze'] !== undefined) return false;
	if (Char.isHero(target)) {
		const damage = context.absorbHeroDamage(amount);
		context.hero.hp -= damage;
		context.showDamage(context.hero, damage);
		if (context.hero.hp <= 0) {
			context.onBombDeath();
			context.kill(context.hero, 'fire');
			return true;
		}
		return false;
	}
	if (target.kind === 'yog' && context.yogShielded(target)) return false;
	if (target.kind === 'yogFist' && context.guardFist(target)) return false;
	context.onNonWeaponBossDamage?.(target);
	let damage = context.protectDamage?.(target, amount) ?? amount;
	if (!pierceArmor) damage = Math.max(0, damage - Random.normalRange(target.armor[0], target.armor[1]));
	//`Bomb.explode()` rolls armor before `Char.damage()` applies Doom (Char.java).
	damage = doomDamage(damage, target);
	//DKBarrier absorbs on every `Char.damage()` path - the same `absorbShield` block
	//as the attack tail. The live bomb seam ran without it (like the trap/blob/DoT
	//seams before their own fix), so bursting a P2 King bled HP through a full
	//shield. Found by the 18th monster-analysis matrix (bombs).
	if (target.kind === 'king' && (target.kingShield ?? 0) > 0) {
		const absorbed = absorbShield(target.kingShield ?? 0, damage);
		target.kingShield = absorbed.shield;
		damage = absorbed.damage;
	}
	damage = context.phantomPiranhaDamage?.(target, damage) ?? damage;
	const previousHp = target.hp;
	target.hp -= damage;
	if (target.kind === 'phantomPiranha' && target.hp > 0) context.phantomPiranhaSurvived?.(target);
	context.onBossDamageTaken?.(target, damage, previousHp - target.hp);
	if (target.kind === 'tengu') context.clampTenguBracket(target, previousHp);
	if (target.kind === 'yog' && target.hp > 0) context.yogDamageHook(target, previousHp);
	//Phase transitions ride the damage event (`DwarfKing.damage()`), with the P1
	//`- taken/8` accel first - same order as the attack tail.
	if (target.kind === 'king' && target.hp > 0 && (target.kingPhase ?? 1) === 1) {
		const taken = Math.max(0, previousHp - target.hp);
		target.kingSummonCd = (target.kingSummonCd ?? 0) - taken / 8;
		target.kingAbilityCd = (target.kingAbilityCd ?? 0) - taken / 8;
	}
	if (target.kind === 'king' && target.hp > 0) context.kingDamageHook(target);
	context.showDamage(target, damage);
	target.sleeping = false;
	if (target.hp <= 0) context.kill(target, 'fire');
	else if (target.kind === 'tengu') context.tenguBracketJump(target, previousHp);
	return false;
}

/** Item-domain implementation of Bomb.explode(), including specialty payloads and chaining. */
export function detonateBomb(ground: GroundItem, chained: Set<string>, context: BombEffectsContext): boolean {
	chained.add(ground.id);
	const at = { x: ground.x, y: ground.y };
	context.removeGroundItem(ground);
	const variant: string | undefined = ground.item?.id;
	const tengu = ground.item?.tenguBomb === true;
	// Values mirror `Bomb.explode()` and `TenguBomb.explode()` in SPD's Bomb.java/TenguBomb.java;
	// MWL owns the portable scalar parameters while this adapter retains the stateful payloads.
	const ruleKey = tengu ? 'tengu' : variant === 'shrapnelBomb' || variant === 'regrowthBomb' || variant === 'arcaneBomb' ? variant : variant && SPECIALTY_BOMB_IDS.has(variant) ? 'specialty' : 'standard';
	const rule = MWL_BOMB_RULES[ruleKey] ?? MWL_BOMB_RULES.standard;
	if (!rule) throw new Error(`MWL bomb rule is missing: ${ruleKey}`);
	//`Bomb.explode()` (tag `v3.3.8`) plays BLAST on every detonation and bursts 30
	//motes only when `explodesDestructively()` - the MWL `baseBlast` flag already
	//encodes exactly that split (false only for regrowth/arcane/shrapnel).
	context.blastPresentation?.(at.x, at.y, rule.baseBlast);
	const lo = rule.minBase + rule.minPerDepth * context.depth;
	const hi = rule.maxBase + rule.maxPerDepth * context.depth;
	let heroDied = false;
	//`Bomb.MagicalBomb` (a marker `ArcaneBomb`/`HolyBomb` both implement) is one of
	//`AntiMagic.RESISTS`' listed source classes - `Char.damage()` zeroes the whole blast for a
	//MagicImmune target, base damage included, unlike an ordinary (non-magical) bomb.
	const magicalBomb = variant === 'arcaneBomb' || variant === 'holyBomb';
	// `Bomb.explode()` destroys every affected `flamable` cell before resolving
	// character damage. Specialty bombs with non-destructive subclasses skip it.
	if (rule.baseBlast) {
			for (let y = at.y - rule.affectedRadius; y <= at.y + rule.affectedRadius; y++) {
			for (let x = at.x - rule.affectedRadius; x <= at.x + rule.affectedRadius; x++) {
				if (!context.level.inside(x, y) || Roguelike.chebyshevDistance(at, { x, y }) > rule.affectedRadius) continue;
				if (context.isFlammableTerrain(x, y)) context.burnFlammableTerrain(x, y);
			}
		}
	}
	// `Heap.explode()` runs before character damage. This port has one payload per
	// cell, so recurse bombs and remove only ordinary, non-equipment payloads.
	if (rule.baseBlast) {
		for (const other of [...context.groundItems]) {
			if (other === ground || !context.groundItems.includes(other)
				|| Roguelike.chebyshevDistance(at, other) > rule.affectedRadius) continue;
			if (context.explodeGroundItem(other, chained)) heroDied = true;
		}
	}
	if (rule.baseBlast) for (const target of [...context.creatures]) {
		if (npcHasNoOpDamageAndBuff(target) || target.hp <= 0 || !context.level.passable(target.x, target.y) || Roguelike.chebyshevDistance(at, target) > rule.affectedRadius) continue;
		if (magicalBomb && target.magicImmune) continue;
		if (applyBlastDamage(target, Math.max(0, Random.normalRange(lo, hi)), false, context)) heroDied = true;
	}
	//`BombAbility.act()` fouls the hero on mere presence in the blast, outside the
	//`dmg > 0` guard - so this presence check ignores the damage roll entirely.
	if (tengu && context.level.passable(context.hero.x, context.hero.y)
		&& Roguelike.chebyshevDistance(at, context.hero) <= rule.affectedRadius) {
		context.onTenguBombHeroHit?.();
	}
	const affected = [...context.creatures].filter((target) => !npcHasNoOpDamageAndBuff(target) && target.hp > 0 && context.level.passable(target.x, target.y) && Roguelike.chebyshevDistance(at, target) <= rule.affectedRadius);
	const payload: string = String(variant ?? '');
	if (payload === 'frostBomb') for (const target of affected) {
		delete target.buffs['burning'];
		if (target.buffs['chill'] && !buffBlocked(target, 'paralysis')) target.buffs['paralysis'] = Math.max(target.buffs['paralysis'] ?? 0, BUFF_DURATION.frost);
		else addBuff(target, 'chill');
	}
	else if (payload === 'fireBomb') {
		const radius = mwlItemEffectValue('fireBomb', 'fireRadius');
		const duration = mwlItemEffectValue('fireBomb', 'fireDuration');
		for (let y = at.y - radius; y <= at.y + radius; y++) for (let x = at.x - radius; x <= at.x + radius; x++) if (context.level.inside(x, y) && context.level.passable(x, y) && Roguelike.chebyshevDistance(at, { x, y }) <= radius) context.seedFire(x, y, duration);
	}
	else if (payload === 'flashbang') for (const target of affected) {
		//`FlashBangBomb.explode()` (tag `v3.3.8`): the pre-`v3.3.8` blinder (daze here) is
		//gone - every char in the flood takes a fresh `NormalIntRange(4 + depth/2, 6 +
		//depth)` quartered as `Electricity` damage plus a `Paralysis` prolong, with no LOS
		//gate (the old ShockBomb's `Ballistica` check went with it). `Char.damage()` takes
		//no armor, so the electric hit pierces; the Ring-of-Elements resistance the blob
		//path models does not reach this adapter (stated gap). The prolong lands the
		//port's 3-turn paralysis rather than Java's 10 (global buff-table reduction).
		const electric = Math.round(Random.normalRange(4 + Math.floor(context.depth / 2), 6 + context.depth) / 4);
		applyBlastDamage(target, electric, true, context);
		reigniteBuff(target, 'paralysis');
	}
	else if (payload === 'smokeBomb') {
		//`SmokeBomb.explode()`'s smoke half: 40 per distance-2 flood cell, the unplaced
		//share of the 1000-volume budget piled onto the center. The blast above is the
		//shared `super.explode()`; the pre-v3.3.8 electric ShockBomb this id replaced
		//(arcs + paralysis, no smoke at all) is gone with it - see `PORT_COVERAGE.md`.
		const plan = smokeBombSeedPlan(context.level.width, context.level.height,
			(x, y) => !context.level.inside(x, y) || !context.level.passable(x, y), at.x, at.y);
		for (const seed of plan.seeds) context.seedSmoke(seed.x, seed.y, seed.volume);
		if (plan.centerVolume > 0) context.seedSmoke(at.x, at.y, plan.centerVolume);
	}
	else if (payload === 'regrowthBomb') {
		//Simplification: Java's RegrowthBomb heals and cures every aligned character in its flood;
		//this adapter currently exposes potion cures/healing only for the hero (`Bomb.java`/`RegrowthBomb.java`).
		context.cureHeroBuffs();
		if (context.noHealing) {
			if (!buffBlocked(context.hero, 'poison')) context.hero.buffs['poison'] = mwlItemEffectValue('regrowthBomb', 'noHealingPoisonBase')
				+ Math.floor(context.progressionLevel / mwlItemEffectValue('regrowthBomb', 'noHealingPoisonLevelDivisor'));
			context.onPharmacophobia();
		} else context.healHeroFromRegrowth();
		//RegrowthBomb adds a Regrowth blob and seeds through Level.plant(); it does not instantly paint blooming grass.
		context.growRegrowthBomb(at.x, at.y);
	}
	else if (payload === 'arcaneBomb') {
		for (const target of affected) if (!target.magicImmune && applyBlastDamage(target, Math.round(Random.normalRange(lo, hi)), rule.piercesArmor, context)) heroDied = true;
	}
	else if (payload === 'shrapnelBomb') {
		for (const target of affected) if (applyBlastDamage(target, Math.max(0, Random.normalRange(lo, hi)), rule.piercesArmor, context)) heroDied = true;
	}
	else if (payload === 'woollyBomb') {
		let sheepCount = 0;
		const maxSheep = mwlItemEffectValue('woollyBomb', 'sheepCount');
		for (const [dx, dy] of [[0, 0], ...Roguelike.neighbourOffsets(8)]) {
			if (sheepCount >= maxSheep) break;
			const cell = { x: at.x + dx, y: at.y + dy };
			if (!context.level.inside(cell.x, cell.y) || !context.level.passable(cell.x, cell.y) || context.creatureAt(cell.x, cell.y) || context.groundItemAt(cell.x, cell.y)) continue;
			context.spawnSheep(cell); sheepCount++;
		}
	}
	else if (payload === 'holyBomb') for (const target of affected) if (isUndeadOrDemonic(target.kind) && !target.magicImmune) {
		const bonus = Math.round(Random.normalRange(4 + context.depth, 12 + 3 * context.depth) * mwlItemEffectValue('holyBomb', 'damageFraction'));
		if (applyBlastDamage(target, bonus, true, context)) heroDied = true;
	}
	for (const other of [...context.groundItems]) if (other.kind === 'bomb' && other.item && !chained.has(other.id) && context.level.passable(other.x, other.y) && Roguelike.chebyshevDistance(at, other) <= rule.chainRadius) if (detonateBomb(other, chained, context)) heroDied = true;
	return heroDied;
}
