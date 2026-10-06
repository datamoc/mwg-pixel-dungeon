import { absorbShield } from './buffs';

/** Per-creature `ShieldBuff` pools a non-hero character can carry. */
export interface CreatureShields {
	/** `DivineIntervention.DivineShield`, `shieldUsePriority = 1` (tag `v3.3.8`). */
	divineShield?: number;
	/**
	 * A plain `Barrier` (`shieldUsePriority = 0`, tag `v3.3.8`) - the Satiated,
	 * Cleanse and Bless spell shares, which Java grants to LifeLinked allies with
	 * `Buff.affect(ally, Barrier.class).setShield(...)`. Kept separate from the
	 * hero's `heroBarrier` pool and from `powerOfManyBarrier` below.
	 */
	barrier?: number;
	barrierPartial?: number;
	/** `PowerOfMany.Barrier`, `shieldUsePriority = 0` (tag `v3.3.8`). */
	powerOfManyBarrier?: number;
	powerOfManyBarrierPartial?: number;
}

/**
 * `Barrier.setShield()` (tag `v3.3.8`): keep the higher of the current pool and
 * the fresh amount, never additive. Returns the amount actually added.
 */
export function setAllyBarrier(creature: CreatureShields, amount: number): number {
	if (amount <= 0) return 0;
	const current = creature.barrier ?? 0;
	if (current > amount) return 0;
	creature.barrier = amount;
	//`Barrier.setShield()` resets `partialLostShield` whenever the pool reads
	//back at the set amount afterwards - including an equal re-set - so an even
	//top-up never spends the fraction already accrued toward decay.
	creature.barrierPartial = 0;
	return amount - current;
}

/**
 * One `Barrier.act()` decay step (tag `v3.3.8`): accumulate
 * `min(1, shielding/20)` (times the caller's `HoldFast.buffDecayFactor`, 1 for
 * a non-hero holder, which never carries HoldFast) and absorb one shield point
 * per full unit. Mutates the pool in place; clears both fields at zero.
 */
export function decayShieldPool(pool: { shield: number; partial: number }): void {
	pool.partial += Math.min(1, pool.shield / 20);
	if (pool.partial >= 1) {
		pool.shield -= 1;
		pool.partial = 0;
	}
}

/**
 * `ShieldBuff.processDamage()` (tag `v3.3.8`) for a non-hero character: every shield buff
 * absorbs in descending `shieldUsePriority` order before HP. Returns the damage left for HP.
 * `DivineShield.shielding()` reads zero without a live AscendBuff on the hero, hence the flag.
 * Lower-priority pools (the spell `Barrier` and `PowerOfMany`'s, both priority 0)
 * belong after DivineShield here.
 */
export function absorbCreatureShields(creature: CreatureShields, damage: number, ascendedActive: boolean): number {
	if ((creature.divineShield ?? 0) > 0 && ascendedActive) {
		const absorbed = absorbShield(creature.divineShield ?? 0, damage);
		creature.divineShield = absorbed.shield;
		damage = absorbed.damage;
		if (creature.divineShield <= 0) delete creature.divineShield;
	}
	//Both plain-`Barrier` pools below share `shieldUsePriority = 0`, where Java
	//stable-sorts by attachment order; the port fixes spell-Barrier ahead of the
	//empowerment Barrier and states the order (see the cleric coverage row).
	if ((creature.barrier ?? 0) > 0) {
		const absorbed = absorbShield(creature.barrier ?? 0, damage);
		creature.barrier = absorbed.shield;
		damage = absorbed.damage;
		if (creature.barrier <= 0) {
			delete creature.barrier;
			delete creature.barrierPartial;
		}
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
	return damage;
}
