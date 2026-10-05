import { absorbShield } from './buffs';

/**
 * What `Creature.hp` is pinned to while a Brute's `rageShield` is up. Java's `Brute.isAlive()` (tag `v3.3.8`) answers "alive" from
 * `rage.shielding() > 0` with `HP` left at 0 or below; this port's many `hp <= 0` death checks cannot ask that question, so the
 * liveness stand-in is a single point of HP that no shield pool can reach (the shield absorbs first, and the pool's exhaustion drops
 * `hp` to 0 in the same `absorbCreatureShields` call, so the next death check sees a corpse exactly as Java's `isAlive()` would).
 */
export const BRUTE_RAGE_ALIVE_HP = 1;

/** Per-creature `ShieldBuff` pools a non-hero character can carry. */
export interface CreatureShields {
	/** `DivineIntervention.DivineShield`, `shieldUsePriority = 1` (tag `v3.3.8`). */
	divineShield?: number;
	/** `PowerOfMany.Barrier`, `shieldUsePriority = 0` (tag `v3.3.8`). */
	powerOfManyBarrier?: number;
	powerOfManyBarrierPartial?: number;
	/** `Brute.BruteRage` / `ArmoredBrute.ArmoredRage`, `shieldUsePriority = 0` (tag `v3.3.8`); see `BRUTE_RAGE_ALIVE_HP`. */
	rageShield?: number;
	/** The character's HP: only written when the rage pool empties (the `isAlive()` stand-in above). */
	hp?: number;
}

/**
 * `ShieldBuff.processDamage()` (tag `v3.3.8`) for a non-hero character: every shield buff
 * absorbs in descending `shieldUsePriority` order before HP. Returns the damage left for HP.
 * `DivineShield.shielding()` reads zero without a live AscendBuff on the hero, hence the flag.
 * Lower-priority pools (`PowerOfMany`'s Barrier, priority 0) belong after DivineShield here.
 */
export function absorbCreatureShields(creature: CreatureShields, damage: number, ascendedActive: boolean): number {
	if ((creature.divineShield ?? 0) > 0 && ascendedActive) {
		const absorbed = absorbShield(creature.divineShield ?? 0, damage);
		creature.divineShield = absorbed.shield;
		damage = absorbed.damage;
		if (creature.divineShield <= 0) delete creature.divineShield;
	}
	if ((creature.powerOfManyBarrier ?? 0) > 0) {
		const absorbed = absorbShield(creature.powerOfManyBarrier ?? 0, damage);
		creature.powerOfManyBarrier = absorbed.shield;
		damage = absorbed.damage;
		if (creature.powerOfManyBarrier <= 0) {
			delete creature.powerOfManyBarrier;
			delete creature.powerOfManyBarrierPartial;
		}
	}
	if ((creature.rageShield ?? 0) > 0) {
		const absorbed = absorbShield(creature.rageShield ?? 0, damage);
		creature.rageShield = absorbed.shield;
		damage = absorbed.damage;
		if (creature.rageShield <= 0) {
			//`ShieldBuff.absorbDamage()` detaches the buff at zero, and a Brute without a live BruteRage is not alive (`Brute.isAlive()`).
			delete creature.rageShield;
			creature.hp = 0;
		}
	}
	return damage;
}

/**
 * `BruteRage.act()` / `ArmoredRage.act()` (tag `v3.3.8`): a Brute that has been healed back above 0 HP loses the buff; otherwise the buff absorbs
 * `round(4 * AscensionChallenge.statModifier)` (armored: `round(statModifier)`) of its own shield and kills the Brute when the pool is spent. The decay goes
 * straight through `absorbDamage` - it is not `Char.damage()`, so no Doom, no champion curve, no other shield pool. `statModifier` is 1 with the
 * Ascension challenge not modelled (see the coverage row).
 */
export function tickBruteRage(creature: CreatureShields, amount: number): { detached: boolean; died: boolean } {
	if ((creature.hp ?? 0) > BRUTE_RAGE_ALIVE_HP) {
		delete creature.rageShield;
		return { detached: true, died: false };
	}
	const absorbed = absorbShield(creature.rageShield ?? 0, amount);
	creature.rageShield = absorbed.shield;
	if (creature.rageShield <= 0) {
		delete creature.rageShield;
		creature.hp = 0;
		return { detached: false, died: true };
	}
	return { detached: false, died: false };
}
