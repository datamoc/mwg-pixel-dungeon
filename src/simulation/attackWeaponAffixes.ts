import type { SimulationRandom } from './random';

export interface WeaponAffixState {
	affix: string | null;
	/** The `gearAttacker` gate (`attack()`'s hero/clone/rose swing), NOT the live
	 * hero alone: the coverage row's SHADOW_BLADE half delegates the hero's
	 * `Weapon.proc` to landed ShadowAlly swings, so every affix branch fires for
	 * them too. A delegated swing rolls at Java's base 1.0 because the caller's
	 * `enchantProcMultiplier()` answers through the `delegatedGearSwing` flag. */
	gearAttacker: boolean;
	enchantProcMultiplier: number;
	attackerHp: number;
	attackerMaxHp: number;
	defenderIsNpc: boolean;
	defenderImmovable: boolean;
}

export interface WeaponAffixResolution {
	damage: number;
	applySacrificialBleeding: boolean;
	sacrificialBleedAmount: number;
	displaceDefender: boolean;
}

/** Resolves attack-time weapon-affix rolls from `Weapon.proc()` (tag `v3.3.8`). */
export function resolveAttackWeaponAffixes(
	damage: number,
	state: WeaponAffixState,
	random: SimulationRandom,
): WeaponAffixResolution {
	let applySacrificialBleeding = false;
	let sacrificialBleedAmount = 0;
	let displaceDefender = false;
	if (state.gearAttacker && state.affix === 'polarized') {
		damage = random.chance(polarizedProcChance(state.enchantProcMultiplier)) ? Math.round(damage * 1.5) : 0;
	}
	if (state.gearAttacker && state.affix === 'sacrificial'
		&& random.chance(sacrificialProcChance(state.enchantProcMultiplier))) {
		sacrificialBleedAmount = (state.attackerHp / state.attackerMaxHp) ** 2 * state.attackerMaxHp / 8;
		applySacrificialBleeding = random.chance(sacrificialBleedAmount);
	}
	if (state.gearAttacker && state.affix === 'displacing' && !state.defenderIsNpc && !state.defenderImmovable) {
		displaceDefender = random.chance(displacingProcChance(state.enchantProcMultiplier));
	}
	return { damage, applySacrificialBleeding, sacrificialBleedAmount, displaceDefender };
}
/**
 * Weapon enchant/curse proc chances - the pure decision half of each `Weapon.proc()` branch
 * (`items/weapon/enchantments/*.java`, curses under `items/weapon/curses/`, tag `v3.3.8`).
 * Extracted from the post-hit affix chain in combatResolution so the parity kit (BACKLOG B7)
 * checks the *same* chances the game rolls rather than a second copy of them.
 * Behavior-identical: the same formulas in the same order; the `Random.chance` rolls, the
 * per-branch gates (killing hit, buff presence, hero/delegated wielder) and all effects stay
 * scene-side. Each formula verified against its Java class; the shared `multiplier` is the
 * port's `enchantProcMultiplier()` (Arcana-inclusive, per the ring row).
 */

/** `Blazing.proc()` (33/50/60% at 0/1/2): `(level+1)/(level+3) x arcana`. */
export function blazingProcChance(level: number, multiplier: number): number {
	return ((level + 1) / (level + 3)) * multiplier;
}

/** `Blooming.proc()`: `(level+1)/(level+3) x arcana`. */
export function bloomingProcChance(level: number, multiplier: number): number {
	return ((level + 1) / (level + 3)) * multiplier;
}

/** `Chilling.proc()` (25/40/50% at 0/1/2): `(level+1)/(level+4) x arcana`. */
export function chillingProcChance(level: number, multiplier: number): number {
	return ((level + 1) / (level + 4)) * multiplier;
}

/** `Elastic.proc()`: `(level+1)/(level+5) x arcana`. */
export function elasticProcChance(level: number, multiplier: number): number {
	return ((level + 1) / (level + 5)) * multiplier;
}

/** `Lucky.proc()`: `(buffedLvl+4)/(buffedLvl+40) x arcana` - only a would-be-killing hit can
 * arm the deferred bonus (gate stays scene-side). */
export function luckyProcChance(level: number, multiplier: number): number {
	return ((level + 4) / (level + 40)) * multiplier;
}

/** `Blocking.proc()` (10% at 0): `(level+4)/(level+40) x arcana`. */
export function blockingProcChance(level: number, multiplier: number): number {
	return ((level + 4) / (level + 40)) * multiplier;
}

/** `Shocking.proc()`: flat `1/3 x arcana`. */
export function shockingProcChance(multiplier: number): number {
	return (1 / 3) * multiplier;
}

/** `Vampiric.proc()`: `(0.05 + 0.25 x missing-HP fraction) x arcana`, 5% unhurt to 30%. */
export function vampiricHealChance(attackerHp: number, attackerMaxHp: number, multiplier: number): number {
	const missing = attackerMaxHp > 0 ? (attackerMaxHp - attackerHp) / attackerMaxHp : 0;
	return (0.05 + 0.25 * missing) * multiplier;
}

/** `Explosive` fuse wear: each hit removes `round(IntRange(0,10) x arcana)` from the
 * 100-point fuse (mean 5, ~20 hits per explosion). Takes the rolled draw. */
export function explosiveFuseWear(rawDraw: number, multiplier: number): number {
	return Math.round(rawDraw * multiplier);
}

/** `Dazzling.proc()`: `1/10 x arcana`. */
export function dazzlingProcChance(multiplier: number): number {
	return (1 / 10) * multiplier;
}

/** `Annoying.proc()`: `1/20 x arcana`. */
export function annoyingProcChance(multiplier: number): number {
	return (1 / 20) * multiplier;
}

/** `Wayward.proc()`: `1/4 x arcana` toggles the wielder's buff (toggle stays scene-side). */
export function waywardProcChance(multiplier: number): number {
	return (1 / 4) * multiplier;
}
/** `Friendly.proc()` (`items/weapon/curses/Friendly.java`, tag `v3.3.8`): `1/10 x arcana`,
 * charming both sides of the exchange (payloads stay scene-side). */
export function friendlyProcChance(multiplier: number): number {
	return (1 / 10) * multiplier;
}

/** `Grim` execute chance: `Grim.proc()` banks `maxChance = (0.5 + 0.05 x level) x arcana`
 * on the defender's `GrimTracker`, and `Char.damage()` (`actors/Char.java`, tag `v3.3.8`)
 * rolls `Random.Float() < maxChance x missing-HP-fraction-squared` for the execute.
 * Takes the clamped weapon level and the defender's surviving HP; the living/immunity/boss
 * gates and the execute payload stay scene-side. */
export function grimExecuteChance(level: number, multiplier: number, defenderHp: number, defenderMaxHp: number): number {
	const maxChance = (0.5 + 0.05 * level) * multiplier;
	const missing = defenderMaxHp > 0 ? (defenderMaxHp - defenderHp) / defenderMaxHp : 0;
	return maxChance * missing * missing;
}

/** `Corrupting.proc()` (`items/weapon/enchantments/Corrupting.java`, tag `v3.3.8`):
 * `(level+5)/(level+25) x arcana`, 20% at 0. Takes the clamped weapon level; the
 * lethal-hit, living-mob and immunity gates plus the conversion payload stay scene-side. */
export function corruptingProcChance(level: number, multiplier: number): number {
	return ((level + 5) / (level + 25)) * multiplier;
}
/**
 * Hero weapon-proc decisions - the pure decision half of the Kinetic conserve/store
 * (`items/weapon/enchantments/Kinetic.java`), Spirit Blades arming (`Talent.java` 896-901)
 * and the Holy-weapon bonus hit (`Weapon.java` 147-154, tag `v3.3.8`). Extracted from the
 * pre/post-hit weapon blocks in combatResolution so the parity kit (BACKLOG B7) checks the
 * *same* decisions the game runs rather than a second copy of them. Behavior-identical;
 * gates (hero wielder, tracker armed, live defender) and effects stay scene-side.
 */

/** Spirit Blades: an armed tracker fires the SpiritBow proc on `Int(10) < 3*points`.
 * Takes the rolled draw; a failed roll leaves it armed (Java detaches only on success). */
export function spiritBladesFires(armed: boolean, isHero: boolean, intRoll: number, talentPoints: number): boolean {
	return armed && isHero && intRoll < 3 * talentPoints;
}

/** Kinetic conserve release: the banked overkill pays out ceiled, then zeroes. */
export function kineticConserveRelease(stored: number): number {
	return Math.ceil(stored);
}

/** Kinetic kill storage: the overkill beyond this swing's conserved bonus, scaled by the
 * generic multiplier, REPLACING the old amount. */
export function kineticOverkillStore(defenderHp: number, conservedAdded: number, multiplier: number): number {
	return Math.round(Math.max(0, -defenderHp - conservedAdded) * multiplier);
}

/** Holy-weapon bonus hit: `round((Paladin ? 6 : 2) x generic multiplier)` off the subclass
 * bonus. Takes the precomputed bonus; melee-bump and defender gates stay scene-side. */
export function holyWeaponHitDamage(subclassBonus: number, multiplier: number): number {
	return Math.round(subclassBonus * multiplier);
}

/** Lethal Momentum arming (`Mob.die()`, tag `v3.3.8`): `0.34 + 0.33 x points`
 * (0.67 at rank 1, certain at 2). Takes the talent rank; the kill/hero gates and
 * the free-turn tracker payload stay scene-side. This replaces the old `2/3`
 * rounding with Java's own two-decimal formula. */
export function lethalMomentumChance(talentPoints: number): number {
	return 0.34 + 0.33 * talentPoints;
}

/** `Sacrificial.proc()` (`items/weapon/curses/Sacrificial.java`, tag `v3.3.8`): `1/10 x arcana` for the first stage (the bleed then rolls `(hp/ht)^2 x ht / 8`). */
export function sacrificialProcChance(multiplier: number): number {
	return (1 / 10) * multiplier;
}

/** `Displacing.proc()` (`items/weapon/curses/Displacing.java`, tag `v3.3.8`): `1/12 x arcana`, teleporting a movable defender. */
export function displacingProcChance(multiplier: number): number {
	return (1 / 12) * multiplier;
}

/** `Polarized.proc()` (`items/weapon/curses/Polarized.java`, tag `v3.3.8`): `1/2 x arcana` for the x1.5 outcome, otherwise zero damage. Java scales the chance by
 * `procChanceMultiplier(attacker)`; this port's roll used a flat 0.5 until the enchantment-proc parity stage (2026-10-06) compared the two. */
export function polarizedProcChance(multiplier: number): number {
	return (1 / 2) * multiplier;
}
