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
	 * The creature's generic `Barrier` pool (`shieldUsePriority = 0`, tag `v3.3.8`). The field name is historical: `PowerOfMany.activate()` was its
	 * first writer (`Buff.affect(ch, Barrier.class).setShield(25)`), but it is the plain `Barrier` buff, so every other source that shields a
	 * non-hero character - Bless/Cleanse/LayOnHands/HallowedGround, the Satiated-Spells share, the linked ally - writes the same pool through
	 * `setCreatureBarrier`/`incCreatureBarrier`, and `tickCreatureBarrier` decays it exactly as `Barrier.act()` does.
	 */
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
	//The priority-0 pools (DKBarrier, DM-300's barrier, PowerOfMany's Barrier, BruteRage) follow in that fixed order; Java ties break on buff-attach order, which this port does not track.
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

/** `Barrier.shielding()` for a non-hero character (the generic pool, see `CreatureShields.powerOfManyBarrier`). */
export function creatureBarrier(creature: CreatureShields): number {
	return creature.powerOfManyBarrier ?? 0;
}

/**
 * `Buff.affect(ch, Barrier.class).setShield(shield)` (`Barrier.setShield`/`ShieldBuff.setShield`, tag `v3.3.8`): keeps the higher of the running pool and
 * `shield` (never additive), and resets the fractional decay when the pool now equals `shield`.
 */
export function setCreatureBarrier(creature: CreatureShields, shield: number): void {
	if (creatureBarrier(creature) <= shield) creature.powerOfManyBarrier = shield;
	if (creatureBarrier(creature) === shield) creature.powerOfManyBarrierPartial = 0;
	if (creatureBarrier(creature) <= 0) { delete creature.powerOfManyBarrier; delete creature.powerOfManyBarrierPartial; }
}

/** `Barrier.incShield(amt)` (tag `v3.3.8`): additive, and the fractional decay restarts. */
export function incCreatureBarrier(creature: CreatureShields, amount: number): void {
	creature.powerOfManyBarrier = creatureBarrier(creature) + amount;
	creature.powerOfManyBarrierPartial = 0;
	if (creatureBarrier(creature) <= 0) { delete creature.powerOfManyBarrier; delete creature.powerOfManyBarrierPartial; }
}

/**
 * `Barrier.act()` (tag `v3.3.8`): `min(1, shielding/20) * HoldFast.buffDecayFactor` accrues per actor turn and one shield point is absorbed whenever the fraction
 * reaches 1; an emptied pool detaches. `HoldFast.buffDecayFactor` is 1 for every non-hero character here (the hero's own pool decays in `spendHeroTurn`).
 */
export function tickCreatureBarrier(creature: CreatureShields): void {
	if (creatureBarrier(creature) <= 0) return;
	creature.powerOfManyBarrierPartial = (creature.powerOfManyBarrierPartial ?? 0) + Math.min(1, creatureBarrier(creature) / 20);
	if ((creature.powerOfManyBarrierPartial ?? 0) >= 1) {
		creature.powerOfManyBarrier = creatureBarrier(creature) - 1;
		creature.powerOfManyBarrierPartial = 0;
	}
	if (creatureBarrier(creature) <= 0) { delete creature.powerOfManyBarrier; delete creature.powerOfManyBarrierPartial; }
}

/** `Char.shielding()` for a non-hero character: every live `ShieldBuff` pool summed (`DivineShield` reads zero without a live AscendBuff). */
export function creatureShielding(creature: CreatureShields, ascendedActive: boolean): number {
	return (creature.blockShield ?? 0)
		+ (ascendedActive ? (creature.divineShield ?? 0) : 0)
		+ (creature.kind === 'king' ? (creature.kingShield ?? 0) : 0)
		+ (creature.kind === 'dm300' ? (creature.dmBarrier ?? 0) : 0)
		+ creatureBarrier(creature)
		+ (creature.rageShield ?? 0);
}
