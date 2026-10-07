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
	/** Only the Dwarf King's DKBarrier / DM-300's PylonEnergy barrier read `kind` (their pools live on those bosses alone). */
	kind?: string;
	/** `Blocking.BlockBuff`, `shieldUsePriority = 2` (`items/weapon/enchantments/Blocking.java`, tag `v3.3.8`): a statue's short-lived pool, drained first. */
	blockShield?: number;
	/** `DwarfKing.DKBarrior` (a `Barrier`, priority 0): the phase-2 shield. */
	kingShield?: number;
	/** DM-300's charged `PylonEnergy` barrier (a `Barrier`, priority 0). */
	dmBarrier?: number;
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
	/** `Brute.BruteRage` / `ArmoredBrute.ArmoredRage`, `shieldUsePriority = 0` (tag `v3.3.8`); see `BRUTE_RAGE_ALIVE_HP`. */
	rageShield?: number;
	/** The character's HP: only written when the rage pool empties (the `isAlive()` stand-in above). */
	hp?: number;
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
	//BlockBuff (priority 2) first. The pool only drains here; its cliff-edge expiry lives with the owner's turn (`monsterAi.ts`).
	if ((creature.blockShield ?? 0) > 0) {
		const absorbed = absorbShield(creature.blockShield ?? 0, damage);
		creature.blockShield = absorbed.shield;
		damage = absorbed.damage;
	}
	if ((creature.divineShield ?? 0) > 0 && ascendedActive) {
		const absorbed = absorbShield(creature.divineShield ?? 0, damage);
		creature.divineShield = absorbed.shield;
		damage = absorbed.damage;
		if (creature.divineShield <= 0) delete creature.divineShield;
	}
	//All plain-`Barrier` pools below share `shieldUsePriority = 0`, where Java stable-sorts by
	//attachment order; the port fixes one stated order instead (see the cleric coverage row):
	//the Cleric spell-Barrier ahead of the empowerment Barrier, then the boss pools the dispatch
	//owns since R001 (DKBarrier, DM-300's barrier), PowerOfMany's Barrier and BruteRage.
	if ((creature.barrier ?? 0) > 0) {
		const absorbed = absorbShield(creature.barrier ?? 0, damage);
		creature.barrier = absorbed.shield;
		damage = absorbed.damage;
		if (creature.barrier <= 0) {
			delete creature.barrier;
			delete creature.barrierPartial;
		}
	}
	if (creature.kind === 'king' && (creature.kingShield ?? 0) > 0) {
		const absorbed = absorbShield(creature.kingShield ?? 0, damage);
		creature.kingShield = absorbed.shield;
		damage = absorbed.damage;
	}
	if (creature.kind === 'dm300' && (creature.dmBarrier ?? 0) > 0) {
		const blocked = Math.min(creature.dmBarrier ?? 0, damage);
		creature.dmBarrier = (creature.dmBarrier ?? 0) - blocked;
		damage -= blocked;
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

/**
 * What `absorbCreatureShields` would leave for HP, without touching the creature: the execute checks (`Preparation.canKO`, Combined Lethality) read the HP the hit
 * actually leaves, i.e. after every shield pool, so they ask this before the real commit.
 */
export function shieldedDamagePreview(creature: CreatureShields, damage: number, ascendedActive: boolean): number {
	const probe: CreatureShields = { ...creature };
	return absorbCreatureShields(probe, damage, ascendedActive);
}
