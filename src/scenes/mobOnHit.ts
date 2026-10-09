import { Roguelike, type Actors, type Blob } from 'mwg';
import { runDrawChance, runDrawFloat, runDrawInt, runDrawRange, runPickElement } from '../adapters/gameSimulation';
import { simulationRandom } from '../adapters/mwgRandom';
import { addBuff, reigniteBuff, setBleeding, type Creature } from '../combat';
import { WATER } from '../dungeonConstants';
import { capitalize, t } from '../i18n/index';
import { BASE_KIND_ALIASES, type AnyMonsterId, type MonsterId } from '../monsters';
import { Cat, randomUsingDefaults } from '../items/generator';
import { STARVING } from '../simulation/hunger';
import {
	affectionProcChance, antiEntropyProcChance, corrosionProcChance, entanglementProcChance, metabolismProcChance, multiplicityProcChance, overgrowthProcChance,
	potentialProcChance, stenchProcChance, thornsProcChance,
} from '../simulation/procChances';
import { gooAttackOozeProc } from '../simulation/gooBoss';
import { shadowCloneArmorProc } from '../simulation/rogueAbilities';
import type { Step } from '../simulation/combatState';
import { Char } from '../simulation/charState';

/**
 * What the monster-side on-hit hooks need from the scene. `mobOnHit` was a 287-line scene method; it moves
 * here unchanged (every provenance comment included) with `this` replaced by this context. The scene builds
 * it per call from live state, so the mutable fields go through getters/setters rather than copies.
 */
export interface MobOnHitContext {
	armorGlyph: string | null;
	readonly armorGlyphActive: boolean;
	readonly armorLevel: number;
	readonly heroArmorPresent: boolean;
	/** `ShadowAlly.defenseProc`'s roll, precomputed once by `attack()` (one roll per landed
	 * attack, as Java's single `defenseProc` call costs). Callers without it draw their own. */
	readonly cloneDefenseGate?: boolean;
	/** `Goo.attackProc()`'s five black sprite particles when its Ooze proc succeeds. */
	gooOozeBurst?: (target: Creature) => void;
	/** `ChaosElemental.meleeProc` (`Elemental.java`, tag `v3.3.8`): a full cursed-wand effect
	 * (`CursedWand.randomValidEffect(null, this, aim, false).effect(...)`, aimed at the defender's
	 * own cell) instead of a status rider. Optional so headless callers keep their slim contexts -
	 * without it this case is a no-op (nothing is invented in its place). */
	chaosCursedEffect?: (attacker: Creature, defender: Creature) => void;
	hunger: number;
	earthrootArmor: { level: number; pos: number } | null;
	readonly hero: Creature;
	readonly level: Roguelike.Level;
	readonly charmTargets: Map<string, string>;
	readonly manualPlants: Map<number, string>;
	readonly stenchGas: Blob;
	/** R015: quest-score writes; optional so headless callers keep their slim contexts. */
	addQuestScore?: (index: number, delta: number) => void;
	readonly toxicGas: Blob;
	readonly wandCharges: Actors.Charges;
	creatureAt(x: number, y: number): Creature | null | undefined;
	degradedLevel(trueLevel: number): number;
	armorProcMultiplier(defender: Creature): number;
	trinityBodyGlyphIs(glyph: string): boolean;
	grantHeroShield(amount: number, cap?: number): number;
	isChasmCell(x: number, y: number): boolean;
	placePortedFeature(cell: number, kind: string): void;
	say(message: string, level?: 'positive' | 'negative' | 'warning'): void;
	shakeScreen(magnitude: number, duration: number): void;
	showHeal(target: Creature, amount: number): void;
	spawnMonster(kind: AnyMonsterId, at: Step): Creature;
	subclass(): string | null;
	talentRank(id: string): number;
	thiefSteal(thief: Creature): void;
	triggerPortedPlantAt(x: number, y: number): void;
	triggerMobPlantAt(creature: Creature): boolean;
}

/** monster-side on-hit hooks (all pre-existing, now grouped) */
export function mobOnHit(ctx: MobOnHitContext, attacker: Creature, defender: Creature, damage: number): void {
	const armorGlyph = (id: string): boolean => ctx.armorGlyphActive && ctx.armorGlyph === id;
	//`ShadowAlly.defenseProc()` (`ShadowClone.java` 249-257, tag v3.3.8): the clone runs the
	//hero's `Armor.proc` when `Random.Int(4) < pointsInTalent(CLONED_ARMOR)` and any armor is
	//equipped. Java draws the roll before testing armor, so an unarmored hero still consumes it.
	//Check armor presence, not glyph presence: Java's `Armor.proc` can also dispatch a separate
	//Trinity BodyForm glyph when the worn armor itself has none. `attack()` passes its single roll
	//in; another caller draws it here.
	const cloneDefenderGate = ctx.cloneDefenseGate ?? (defender.allyKind === 'shadowClone'
		&& shadowCloneArmorProc(runDrawInt(0, 4), ctx.talentRank('cloned_armor'), ctx.heroArmorPresent));
	//Java calls the hero's worn armor proc for a CLONED_ARMOR-gated ShadowAlly.
	//Metabolism and Potential explicitly require a Hero; AntiEntropy, Overgrowth and
	//Entanglement use the generic Char defender and act at the clone's own cell.
	const roseArmorGate = defender.allyKind === 'ghost' && defender.roseArmor !== undefined;
	const glyphDefender = Char.isHero(defender) || cloneDefenderGate || roseArmorGate;
	//`RottingFist.attackProc` is the only fist subclass with a melee-contact effect:
	//half of all landed melee hits ooze the victim (`Ooze.DURATION` is the table's own
	//20). The burning/soiled/rusted/bright/dark contact riders this hook used to carry
	//were invented - Java's other five subclasses have no `attackProc` at all (their
	//zap riders fire at range, never on contact), so they are gone, not rebuilt.
	if (attacker.kind === 'yogFist' && attacker.yogFistType === 'rotting' && runDrawInt(0, 2) === 0) {
		addBuff(defender, 'ooze');
	}
	//Elemental meleeProc() (Elemental.java, tag `v3.3.8`): preserve each concrete subtype's
	//contact effect. Shock delegates its recursive 40%-damage arc to the scene so the
	//normal hero-absorption and kill seams still own HP mutation. Chaos has no status rider
	//at all: `ChaosElemental.meleeProc` fires a cursed-wand effect through the scene, aimed
	//at the defender's cell with no FX step first (Java's own `randomValidEffect(...).effect(...)`
	//shortcut), so the whole table lives behind that callback.
	if (attacker.kind === 'elemental') {
		switch (attacker.elementalType ?? 'fire') {
			case 'fire': if (runDrawChance(0.5) && ctx.level.get(defender.x, defender.y) !== WATER) reigniteBuff(defender, 'burning'); break;
			case 'frost': if (runDrawChance(1 / 3) || ctx.level.get(defender.x, defender.y) === WATER) addBuff(defender, 'frost'); break;
			case 'shock': break;
			case 'chaos': ctx.chaosCursedEffect?.(attacker, defender); break;
		}
	}
	//Affection.proc() (items/armor/glyphs/Affection.java, tag 4.0.0-beta):
	//an adjacent hit can charm the attacker toward the armor wearer with
	//(level+3)/(level+20) x Arcana chance, for round(10 x max(1, chance)).
	//The existing charm target map supplies Java's object payload; direct map
	//assignment preserves the level-scaled duration that addBuff alone cannot set.
	if (glyphDefender && (armorGlyph('affection') || ctx.trinityBodyGlyphIs('affection')) && attacker.hp > 0
		&& runDrawChance(affectionProcChance(Math.max(0, ctx.degradedLevel(ctx.armorLevel)), ctx.armorProcMultiplier(defender)))) {
		const level = Math.max(0, ctx.degradedLevel(ctx.armorLevel));
		const chance = affectionProcChance(level, ctx.armorProcMultiplier(defender));
		addBuff(attacker, 'charm');
		attacker.buffs.charm = Math.max(attacker.buffs.charm ?? 0, Math.round(10 * Math.max(1, chance)));
		ctx.charmTargets.set(attacker.id, defender.id);
	}
	//`Metabolism.proc()` (`items/armor/curses/Metabolism.java`, tag `v3.3.8`):
	//1-in-6 x arcana, healing `min(STARVING/100, missing HP)` - and the price is
	//hunger ADDED, not removed: Java calls `hunger.affectHunger(healing * -10)` and
	//`affectHunger` subtracts its argument, so the hero gets hungrier by 10x the
	//healing, capped at STARVING and never while starving. What stood here
	//subtracted (satiated), making the curse heal and feed - a pure benefit.
	if (Char.isHero(defender) && armorGlyph('metabolism') && ctx.hunger < STARVING && ctx.hero.hp < ctx.hero.maxHp && runDrawChance((1 / 6) * ctx.armorProcMultiplier(defender))) {
		const healing = Math.min(Math.floor(STARVING / 100), ctx.hero.maxHp - ctx.hero.hp);
		if (healing > 0) {
			ctx.hunger = Math.min(STARVING, ctx.hunger + healing * 10);
			ctx.hero.hp += healing;
			ctx.showHeal(ctx.hero, healing);
		}
	}
	//`AntiEntropy.proc()` (`items/armor/curses/AntiEntropy.java`, tag `v3.3.8`):
	//a 1-in-8 x glyph-multiplier proc freezes the eight neighboring cells and reignites
	//the wearer for 4 - but NOT while standing in water. This port cannot freeze terrain
	//cells, so it applies Daze to creatures found in those cells as its stated freeze stand-in.
	if (glyphDefender && armorGlyph('antientropy') && runDrawChance(antiEntropyProcChance(ctx.armorProcMultiplier(defender)))) {
		if (ctx.level.get(defender.x, defender.y) !== WATER) reigniteBuff(defender, 'burning', 4);
		for (const [dx, dy] of Roguelike.neighbourOffsets(8)) {
			const nearby = ctx.creatureAt(defender.x + dx, defender.y + dy);
			if (nearby && nearby !== defender) addBuff(nearby, 'daze');
		}
	}
	//`Corrosion.proc()` (`items/armor/curses/Corrosion.java`, tag `v3.3.8`): a
	//1-in-10 x arcana proc oozes NEIGHBOURS9 - the wearer's own cell included -
	//at `Ooze.DURATION/2` (10). What stood here skipped the wearer and applied
	//the table's whole-20 duration.
	if (glyphDefender && armorGlyph('corrosion') && runDrawChance(corrosionProcChance(ctx.armorProcMultiplier(defender)))) {
		addBuff(defender, 'ooze', 10);
		for (const [dx, dy] of Roguelike.neighbourOffsets(8)) {
			const nearby = ctx.creatureAt(defender.x + dx, defender.y + dy);
			if (nearby && nearby !== defender) addBuff(nearby, 'ooze', 10);
		}
	}
	//Multiplicity.proc(): a 1-in-20 proc duplicates the attacker into an available
	//neighboring cell. Java refuses to copy several classes - `!(toDuplicate instanceof Mob)`,
	//a `BOSS` or `MINIBOSS` carrier, a `Mimic`, a `Statue` or an `NPC` (`Multiplicity.java`
	//82-84) - and rather than skipping the proc it substitutes `Dungeon.level.createMob()`,
	//a random floor mob. This port tests those exclusions the way the rest of the file does
	//now: the two properties through the real flags, and Mimic/Statue through the base-kind
	//chain (`crystalMimic`/`armoredStatue` inherit their base's exclusion exactly as Java's
	//`instanceof` gives them). The previous hand-written kind list named only the six bosses,
	//so every miniboss could be duplicated; it also never covered Mimic or Statue. Still not
	//modelled: the random-mob substitution itself (an excluded attacker simply goes
	//un-duplicated here), and mirror-image duplication, which has no separate actor type -
	//which is why Java's hero half is skipped.
	if (glyphDefender && armorGlyph('multiplicity') && !Char.isHero(attacker) && !Char.isNPC(attacker)
		&& !attacker.boss && !attacker.miniboss && runDrawChance((1 / 20) * ctx.armorProcMultiplier(defender))) {
		const adjacent = Roguelike.neighbourOffsets(8)
			.map(([dx, dy]) => ({ x: defender.x + dx, y: defender.y + dy }))
			.filter((at) => ctx.level.passable(at.x, at.y) && !ctx.isChasmCell(at.x, at.y) && !ctx.creatureAt(at.x, at.y));
		const destination = runPickElement(adjacent, simulationRandom) ?? undefined;
		const attackerKind = attacker.kind;
		const copyBase = attackerKind === undefined ? undefined : BASE_KIND_ALIASES[attackerKind as AnyMonsterId] ?? (attackerKind as MonsterId);
		if (destination && attackerKind && copyBase !== 'mimic' && copyBase !== 'statue') {
			ctx.spawnMonster(attackerKind, destination);
		}
	}
	//Overgrowth.proc() (`items/armor/curses/Overgrowth.java`, tag `v3.3.8`): a 1-in-20 x
	//arcana proc couches and activates `Generator.randomUsingDefaults(SEED)` at the
	//defender's cell. Reuse the port's weighted default-generator draw, including its
	//Java seed probabilities and single level-stream draw.
	if (glyphDefender && armorGlyph('overgrowth') && runDrawChance(overgrowthProcChance(ctx.armorProcMultiplier(defender)))) {
		const seed = randomUsingDefaults(Cat.SEED).cls.replace(/Seed$/, '').toLowerCase();
		if (seed) {
			const cell = ctx.level.index(defender.x, defender.y);
			ctx.manualPlants.set(cell, seed);
			ctx.placePortedFeature(cell, `plant:${seed}`);
			//`Overgrowth.proc()` activates the weighted SEED result on the actual Char
			//passed to `Armor.proc()`, including a clone defender.
			if (Char.isHero(defender)) ctx.triggerPortedPlantAt(defender.x, defender.y);
			else ctx.triggerMobPlantAt(defender);
		}
	}
	//Stench.proc() (Armor.java, tag v3.3.8): 1/8 x arcana chance when hit seeds a
	//250-volume ToxicGas blob at the wearer's own feet. Java's Stench.java imports
	//ToxicGas; only FetidRat's defenseProc seeds the distinct StenchGas blob.
	if (glyphDefender && armorGlyph('stench') && runDrawChance(stenchProcChance(ctx.armorProcMultiplier(defender)))) {
		ctx.toxicGas.seed(defender.x, defender.y, 250);
		ctx.say(t('port.log.stenchcurse'), 'negative');
	}
	if (attacker.kind === 'bat' && damage > 4) {
		const reg = Math.min(damage - 4, attacker.maxHp - attacker.hp);
		if (reg > 0) {
			attacker.hp += reg;
			ctx.say(t('port.log.batfeeds', { who: capitalize(attacker.name), amount: reg }), 'negative');
		}
	}
	if ((attacker.kind === 'thief' || attacker.kind === 'bandit') && !attacker.stolen && Char.isHero(defender)) {
		ctx.thiefSteal(attacker);
 			if (attacker.kind === 'bandit' && attacker.stolen) {
 				//`Bandit.java` on a successful steal: `prolong(hero, Blindness, DURATION/2)`
 				//(5), `affect(hero, Poison).set(IntRange(5, 6))` (a 5-or-6 overwrite, even
 				//shortening), and `prolong(hero, Cripple, DURATION/2)` (keep-max 5). Blindness
 				//itself arrives as the port's `daze` stand-in: the `blindness` id exists but
 				//is inert for the hero (no hero-FOV-emptying seam), so a faithful-but-silent
 				//buff would be worse than a felt one - see the blindweed branch.
 				addBuff(defender, 'poison', 5 + runDrawInt(0, 2));
 				reigniteBuff(defender, 'cripple', 5);
 				addBuff(defender, 'daze');
 			}
	}
	//The three weapon curses this file used to resolve here (explosive/dazzling/annoying) now
	//live in `heroOnHit`, where the attacker is the weapon's own wielder - see the note there.
	//Albino.attackProc() (Albino.java, tag v3.3.8): half of landed hits dealing
	//damage>0 apply `Bleeding.set(Random.NormalFloat(2, 3))`. The port's bleeding
	//primitive (`setBleeding`, max-wins) is the direct equivalent - the `poison`
	//stand-in this site used to apply is removed. `runDrawFloat(1)` is uniform on
	//[2, 3), a stated stand-in for Java's bell-curved `NormalFloat(2, 3)`.
	if (attacker.kind === 'albino' && damage > 0 && runDrawChance(0.5)) {
		setBleeding(defender, 2 + runDrawFloat(1));
	}
	if ((attacker.kind === 'causticSlime' || attacker.kind === 'acidic') && runDrawChance(attacker.kind === 'acidic' ? 1 : 0.5)) {
		addBuff(defender, 'ooze');
		if (attacker.kind === 'acidic') addBuff(defender, 'cripple');
	}
	//RotLasher.attackProc() (RotLasher.java, tag v3.3.8): every landed hit cripples
	//for 2 turns (`Buff.affect(enemy, Cripple.class, 2f)` - unconditional, like the
	//caustic proc above, not damage-gated like Albino's).
	if (attacker.kind === 'rotLasher') {
		addBuff(defender, 'cripple', 2);
		//The `questScores[1] -= 100` half of `RotLasher.attack()` lives at attack
		//initiation in the lasher act block (Java fires on the attempt, misses included),
		//so this landed-only hook keeps just the cripple.
	}
	//RotHeart.defenseProc() (RotHeart.java, tag v3.3.8): a struck heart seeds ToxicGas
	//at its own cell with volume `5 + 3 * openNearby`, where openness counts non-solid
	//8-neighbours - fewer gas in enclosed spaces. Passable stands in for non-solid
	//here (same substitution the split gate uses for free cells). Only hits routed
	//through mobOnHit (melee, monster projectiles) seed gas - wand and bomb hits on
	//the heart bypass it, a recorded residual of Java's source-independent defenseProc.
	if (defender.kind === 'rotHeart') {
		let openNearby = 0;
		for (const [dx, dy] of Roguelike.neighbourOffsets(8)) {
			if (ctx.level.passable(defender.x + dx, defender.y + dy)) openNearby++;
		}
		ctx.toxicGas.seed(defender.x, defender.y, 5 + 3 * openNearby);
	}
	//FetidRat.defenseProc() (FetidRat.java, tag v3.3.8): a struck rat seeds StenchGas
	//volume 20 at its own cell, unconditionally - same hook and same wand/bomb residual
	//as the heart above.
	if (defender.kind === 'fetidRat') {
		ctx.stenchGas.seed(defender.x, defender.y, 20);
	}
	//`Acidic.defenseProc()` (`Acidic.java`, tag `v3.3.8`): a struck acidic oozes an
	//adjacent attacker (`Dungeon.level.adjacent`, i.e. Chebyshev 1). The attacker-side
	//ooze above covers the acidic's own hits; nothing covered hitting one back.
	if (defender.kind === 'acidic' && Roguelike.chebyshevDistance(defender, attacker) === 1) {
		addBuff(attacker, 'ooze');
		ctx.say(t(Char.isHero(attacker) ? 'port.log.oozedhero' : 'port.log.oozed', { who: capitalize(attacker.name) }), 'negative');
	}
	//`FetidRat.attackProc()` (tag `v3.3.8`): the 1/3 ooze scores `questScores[0] -= 50`
	//when it lands on the hero outside water.
	if (attacker.kind === 'fetidRat' && runDrawChance(1 / 3)) {
		addBuff(defender, 'ooze');
		if (Char.isHero(defender) && ctx.level.get(defender.x, defender.y) !== WATER) ctx.addQuestScore?.(0, -50);
		ctx.say(t(Char.isHero(defender) ? 'port.log.oozedhero' : 'port.log.oozed', { who: capitalize(defender.name) }), 'negative');
	}
	//`Goo.attackProc()` (`Goo.java`, tag `v3.3.8`): a third of landed hits
	//afflict Ooze for its full duration - the same `addBuff` the FetidRat
	//branch just above uses. Java also emits five black sprite particles; the scene
	//uses a five-black-pixel stand-in on that same proc (sprite cadence is simplified).
	//The death-by-ooze badge also has no bucket here (see the death-badge note).
	if (attacker.kind === 'goo' && gooAttackOozeProc(runDrawInt(0, 3))) {
		addBuff(defender, 'ooze');
		ctx.gooOozeBurst?.(defender);
		ctx.say(t(Char.isHero(defender) ? 'port.log.oozedhero' : 'port.log.oozed', { who: capitalize(defender.name) }), 'negative');
	}
	//Spinner.attackProc() (Spinner.java, v3.3.8): half of landed bites apply
	//Poison for Random.IntRange(7, 8) turns and switch the spider into its own FLEEING
	//state. This is separate from Hunting.shootWeb(), which is the ranged web/root
	//action above (and stays available while fleeing, as in Java).
	if (attacker.kind === 'spinner' && Char.isHero(defender) && runDrawChance(0.5)) {
		addBuff(defender, 'poison');
		defender.buffs.poison = runDrawRange(7, 8);
		attacker.seesHero = true;
		attacker.fleeing = true;
	}
	//GnollTrickster.attackProc(): real formula is `Random.Int(4) + combo` (combo incrementing
	//every landed hit, reset to 0 whenever it moves instead - see `stepAway`), not a flat
	//combo>=3/>=6 cutoff - the randomness means an early hit can occasionally ignite or
	//poison too, while a long combo isn't a hard guarantee either. `effect>=6` ignites (skip
	//if already burning); otherwise `effect>2` poisons. Java's `Poison.set(effect-2)` sets a
	//real magnitude this port's poison buff has no field for (a pre-existing, documented
	//simplification elsewhere), so only the ignite-vs-poison-vs-nothing threshold is fixed here.
	if (attacker.kind === 'gnollTrickster') {
		//`GnollTrickster.attackProc()` (tag `v3.3.8`): `questScores[0] -= 50` from the
		//second consecutive hit on (`combo >= 1` reads pre-increment, like Java), with
		//no hero gate - Java scores the combo whoever the victim is.
		if ((attacker.combo ?? 0) >= 1) ctx.addQuestScore?.(0, -50);
		attacker.combo = (attacker.combo ?? 0) + 1;
		const effect = runDrawInt(0, 4) + attacker.combo;
		if (effect >= 6 && !defender.buffs['burning']) {
			addBuff(defender, 'burning');
			ctx.say(t('port.log.tricksterfire'), 'negative');
		} else if (effect > 2) {
			addBuff(defender, 'poison');
			ctx.say(t('port.log.trickstervenom'), 'negative');
		}
	}
	//Succubus.attackProc() (`Succubus.java`, tag `v3.3.8`): feeds ONLY on a victim
	//that arrives already charmed - a fresh 1/3 charm (with `ignoreNextHit`) never
	//feeds the same hit - and converts feed overflow past full HP into a `Barrier`
	//shield. The old branch checked daze after applying it, feeding on the very hit
	//that landed the charm. The shield half has no expression (no per-mob shield
	//pool exists - the same precedent the Bless row states), so the feed still caps
	//at missing HP, stated rather than upgraded silently. Any live `daze` reads as
	//charmed (the stand-in), even from non-succubus sources - inherent to it.
	if (attacker.kind === 'succubus' && Char.isHero(defender)) {
		const alreadyCharmed = defender.buffs['daze'] !== undefined;
		if (runDrawChance(1 / 3)) {
			addBuff(defender, 'daze');
			ctx.say(t('port.log.charm'), 'negative');
		}
		if (alreadyCharmed) {
			const feed = Math.min(5 + damage, attacker.maxHp - attacker.hp);
			if (feed > 0) {
				attacker.hp += feed;
				ctx.say(t('port.log.succubusfeeds', { who: capitalize(attacker.name), amount: feed }), 'negative');
			}
		}
	}
 		//Scorpio: 50% cripple on a hit. Acidic's own attackProc() calls super.attackProc() after
 		//adding its Ooze proc, so it still applies this too - previously excluded here.
 		//`Buff.prolong(enemy, Cripple.class, Cripple.DURATION)`: keep-max whole 10.
 		if ((attacker.kind === 'scorpio' || attacker.kind === 'acidic') && runDrawChance(0.5)) {
 			reigniteBuff(defender, 'cripple');
		ctx.say(t('port.log.cripple'), 'negative');
	}
	//`Thorns.proc()` (items/armor/glyphs/Thorns.java, tag v3.3.8): an Arcana-scaled
	//`(level+2)/(level+12)` chance against an opposite-alignment attacker, applying
	//`Bleeding` at `round((4 + level) * max(1, chance))`. The same proc is reachable through
	//Trinity's temporary BodyForm glyph. Java runs this in Armor.proc(); the port invokes it
	//from this shared landed-hit hook after damage has been resolved.
	if (glyphDefender && !defender.magicImmune
		&& (armorGlyph('thorns') || ctx.trinityBodyGlyphIs('thorns'))
		&& Char.isMob(attacker) && attacker.hp > 0) {
		const level = Math.max(0, ctx.degradedLevel(ctx.armorLevel));
		const procChance = thornsProcChance(level, ctx.armorProcMultiplier(defender));
		if (runDrawChance(procChance)) {
			setBleeding(attacker, Math.round((4 + level) * Math.max(1, procChance)));
			ctx.say(t('port.log.thorns'), 'positive');
		}
	}
	//`Entanglement.proc()`/`Earthroot.Armor` (tag v3.3.8): the 1/4 chance uses the defender's
	//glyph multiplier, and the **defender Char** gains the block pool the Earthroot plant grants
	//at `round((5 + 2 * armorLevel) * max(1, chance))`. A CLONED_ARMOR-gated ShadowAlly stores
	//that pool on its own creature fields; the hero uses the scene pool. This port used to give
	//the *attacker* a `cripple` lock instead of protecting the glyph wearer.
	if (glyphDefender && (armorGlyph('entanglement') || ctx.trinityBodyGlyphIs('entanglement')) && !Char.isHero(attacker)) {
		const level = Math.max(0, ctx.degradedLevel(ctx.armorLevel));
		const procChance = entanglementProcChance(ctx.armorProcMultiplier(defender));
		if (runDrawChance(procChance)) {
			const pool = Math.round((5 + 2 * level) * Math.max(1, procChance));
			if (Char.isHero(defender)) {
				ctx.earthrootArmor = {
					level: Math.max(ctx.earthrootArmor?.level ?? 0, pool),
					pos: ctx.level.index(defender.x, defender.y),
				};
				//the burst shakes only when the defender is the hero (`Entanglement.proc()`, tag `v3.3.8`).
				ctx.shakeScreen(1, 0.4);
				ctx.say(t('port.log.entanglement'), 'positive');
			} else {
				defender.earthrootArmorLevel = Math.max(defender.earthrootArmorLevel ?? 0, pool);
				defender.earthrootArmorPos = ctx.level.index(defender.x, defender.y);
			}
		}
	}
	//`Potential.proc()` (tag v3.3.8): proc chance is `(level+1)/(level+6) * Arcana`
	//and `belongings.charge(powerMulti)` adds fractional charge progress, with
	//`powerMulti = max(1, procChance)`. `Charges.advance()` already accepts fractional
	//progress and retains it through save/load, so it is the correct generic seam here.
	if (Char.isHero(defender) && (armorGlyph('potential') || ctx.trinityBodyGlyphIs('potential'))) {
		const level = Math.max(0, ctx.degradedLevel(ctx.armorLevel));
		const procChance = potentialProcChance(level, ctx.armorProcMultiplier(defender));
		if (runDrawFloat(1) < procChance) {
			ctx.wandCharges.advance(Math.max(1, procChance));
			ctx.say(t('port.log.potential'), 'positive');
		}
	}
	if (attacker.champion === 'blazing') addBuff(defender, 'burning');
	if (!Char.isHero(attacker) && attacker.hp <= attacker.maxHp * 0.5 && !attacker.buffs['fury'] && attacker.kind !== 'necroSkeleton') {
		addBuff(attacker, 'fury');
		ctx.say(t('port.log.fury', { who: capitalize(attacker.name) }), 'warning');
	}
}
