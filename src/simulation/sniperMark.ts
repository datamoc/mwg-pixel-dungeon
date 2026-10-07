import { sniperMarkBonus, sniperMarkDuration } from './subclassPassives';

/**
 * `SnipersMark` (`actors/buffs/SnipersMark.java`) and the `SpiritBow` sniper-special clauses (`items/weapon/SpiritBow.java`,
 * tag `v3.3.8`) as pure transitions. The scene owns the live state, the target lookup and the shot itself
 * (`scenes/dungeon/hero/spiritBow.ts`).
 */

/** `Weapon.Augment` as the port spells it (`'none'`/`null` are the unaugmented bow). */
export type BowAugment = 'speed' | 'damage' | 'none' | null;

/** The buff: `object` is the marked creature's id, `percentDmgBonus` the Shared Upgrades bonus. */
export interface SniperMark {
	object: string;
	/** Java saves the actor id: the mark tracks its still-living target's creature id (`sniperMarkLabel`/`snipersMarkAttackBonus`), rebound on load via `cell`. */
	targetId?: string;
	bonus: number;
	/** Turns left; a `FlavourBuff` detaches when its duration runs out. */
	turns: number;
	/**
	 * Set only on a mark read back from a save: creature ids are re-minted when a run loads, so the saved target is found again by the cell
	 * it stood on (`sniperMarkSync` rebinds `object` and clears this). Java saves the actor id, which survives a bundle round trip.
	 */
	cell?: { x: number; y: number };
}

/**
 * `Hero.attack()`'s SNIPER case: `Buff.prolong(hero, SnipersMark.class, DURATION + levelBonus).set(enemy.id(), bonusDmg)`.
 * `prolong` only ever lengthens an existing mark's duration (`Actor.postpone` keeps the later end), while `set` always
 * overwrites the object and bonus - so a re-mark on another target keeps the longer clock but moves the mark.
 */
export function applySniperMark(current: SniperMark | null, objectId: string, sharedUpgradesRank: number, weaponLevel: number): SniperMark {
	const duration = sniperMarkDuration(sharedUpgradesRank, weaponLevel);
	return {
		object: objectId,
		bonus: sharedUpgradesRank > 0 ? sniperMarkBonus(sharedUpgradesRank, weaponLevel) : 0,
		turns: Math.max(current?.turns ?? 0, duration),
	};
}

/** The buff's own countdown over `cost` hero turns; `null` once it has run out. */
export function tickSniperMark(mark: SniperMark | null, cost: number): SniperMark | null {
	if (!mark) return null;
	const turns = mark.turns - cost;
	return turns > 0 ? { ...mark, turns } : null;
}

/** `SnipersMark.actionName()`'s switch over the bow's augment, as the message-key suffix. */
export function sniperActionKey(augment: BowAugment): 'snapshot' | 'volley' | 'sniper' {
	return augment === 'speed' ? 'volley' : augment === 'damage' ? 'sniper' : 'snapshot';
}

/** `SpiritBow.damageRoll()`'s `augment.damageFactor` (`Weapon.Augment`: SPEED 0.7, DAMAGE 1.5, NONE 1). */
export function bowAugmentDamageFactor(augment: BowAugment): number {
	return augment === 'speed' ? 0.7 : augment === 'damage' ? 1.5 : 1;
}

/** `Weapon.Augment.delayFactor` (SPEED 2/3, DAMAGE 5/3, NONE 1) - the delay of an ordinary, non-special bow shot. */
export function bowAugmentDelayFactor(augment: BowAugment): number {
	return augment === 'speed' ? 2 / 3 : augment === 'damage' ? 5 / 3 : 1;
}

/**
 * `SpiritBow.damageRoll()`'s `if (sniperSpecial)` block, applied to the already augment-scaled roll: the mark's
 * bonus first, then the per-augment factor - NONE x0.667, SPEED x0.5 (each of the three arrows), DAMAGE x
 * `min(3, 1.2 x 1.125^(distance - 1))` (1.20x adjacent up to the 3.00x cap). `distance` is `Level.distance(owner.pos,
 * targetPos)`, the Chebyshev distance in this port's grid.
 */
export function sniperSpecialDamage(augment: BowAugment, roll: number, bonus: number, distance: number): number {
	let damage = Math.round(roll * (1 + bonus));
	switch (augment) {
		case 'speed': return Math.round(damage * 0.5);
		case 'damage': {
			const multiplier = Math.min(3, 1.2 * Math.pow(1.125, distance - 1));
			return Math.round(damage * multiplier);
		}
		default: return Math.round(damage * 0.667);
	}
}

/** `SpiritBow.baseDelay()` while `sniperSpecial`: NONE 0 (no turn), SPEED 1 (the whole volley), DAMAGE 2. */
export function sniperSpecialDelay(augment: BowAugment): number {
	return augment === 'speed' ? 1 : augment === 'damage' ? 2 : 0;
}

/** `SpiritArrow.cast()`'s `flurryCount = 3` for a SPEED special. */
export const SNIPER_VOLLEY_ARROWS = 3;
