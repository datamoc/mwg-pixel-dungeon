import { absorbShield } from './buffs';
import { absorbEarthrootArmor } from './plantPools';

/** The boss-local damage pools a landed hit meets after the LifeLink split (tag `v3.3.8`): the Dwarf King's DKBarrier, a statue's `BlockBuff`, and DM-300's PylonEnergy barrier. */
export interface SoakInputs {
	kind: string | undefined;
	kingShield: number;
	blockShield: number;
	dmBarrier: number;
	damage: number;
}

export interface SoakResult { damage: number; kingShield: number; blockShield: number; dmBarrier: number }

/**
 * Each pool absorbs before HP, in this order and only for its owner: the King's phase-2 shield (`DwarfKing.damage()`), any creature's `Blocking` shield
 * (`BlockBuff`, a short-lived pool), then DM-300's barrier while it is charged (`DM300.move()`/`PylonEnergy`). Pools only ever drain here; their regen and expiry
 * live with their owners' turns.
 */
export function soakPools(i: SoakInputs): SoakResult {
	let { damage, kingShield, blockShield, dmBarrier } = i;
	if (i.kind === 'king' && kingShield > 0) {
		const a = absorbShield(kingShield, damage);
		kingShield = a.shield;
		damage = a.damage;
	}
	if (blockShield > 0) {
		const a = absorbShield(blockShield, damage);
		blockShield = a.shield;
		damage = a.damage;
	}
	if (i.kind === 'dm300' && dmBarrier > 0) {
		const blocked = Math.min(dmBarrier, damage);
		dmBarrier -= blocked;
		damage -= blocked;
	}
	return { damage, kingShield, blockShield, dmBarrier };
}

export interface BruteRevivalInputs { kind: string | undefined; maxHp: number; hp: number; hasRaged: boolean }
/** `shield` is the `BruteRage`/`ArmoredRage` pool the enrage grants (`ShieldBuff.setShield`); `armoredRageTicks` seeds the ArmoredRage every-third-turn clock. */
export interface BruteRevival { revive: boolean; shield: number; armoredRageTicks: number | null }

/**
 * `Brute.isAlive()`/`triggerEnrage()` (tag `v3.3.8`): the first time a Brute reads as dead (`HP <= 0` with `hasRaged` still false) it enrages instead - `BruteRage` with a
 * `ShieldBuff` pool of `HT/2 + 4` (integer division; `ArmoredBrute.triggerEnrage()` overrides it to `HT/2 + 1` with a fresh `ArmoredRage` decay clock) - and stays alive while
 * that pool holds. Nothing here asks who dealt the blow: a hero execute (Preparation KO, Combined Lethality) sets `HP = 0` and detaches a BruteRage that EXISTS, so it ends an
 * already-enraged Brute but still enrages a fresh one (`Char.attack()`'s `enemy.isAlive()` re-asks and `triggerEnrage()` runs) - the old `heroExecuted` veto was a misreading.
 */
export function bruteRevival(i: BruteRevivalInputs): BruteRevival {
	if (i.hp > 0 || (i.kind !== 'brute' && i.kind !== 'armoredBrute') || i.hasRaged) return { revive: false, shield: 0, armoredRageTicks: null };
	return i.kind === 'armoredBrute'
		? { revive: true, shield: Math.floor(i.maxHp / 2) + 1, armoredRageTicks: 0 }
		: { revive: true, shield: Math.floor(i.maxHp / 2) + 4, armoredRageTicks: null };
}

/**
 * `LifeLink`'s damage division (`Char.damage()`, tag `v3.3.8`): the hit is divided `ceil(dmg / (links + 1))` across the linked actors. A linked subject carries exactly one
 * link (the King), hence `/2`; the King's divisor counts his live subjects. With no live subject the King takes the whole hit.
 */
export function lifeLinkShare(role: 'subject' | 'king', damage: number, liveSubjects: number): number {
	if (role === 'subject') return Math.ceil(damage / 2);
	return liveSubjects > 0 ? Math.ceil(damage / (liveSubjects + 1)) : damage;
}

export interface EndureInputs { enduring: boolean; hits: number; banked: number; damage: number }
export interface EndureResult { damage: number; hits: number; windowClosed: boolean }

/**
 * `EndureTracker.damageFactor()`, once per hero attack: while the endure window is still open it does nothing; afterwards it adds the per-hit banked bonus and
 * consumes one of the tracker's hits, closing the tracker (`windowClosed`) on the last.
 */
export function endureBonus(i: EndureInputs): EndureResult {
	if (i.enduring || i.hits <= 0) return { damage: i.damage, hits: i.hits, windowClosed: false };
	const hits = i.hits - 1;
	return { damage: i.damage + i.banked, hits, windowClosed: hits <= 0 };
}

export interface PostCurveInputs {
	damage: number;
	/** A mob defender's `Earthroot.Armor` pool (`undefined` for none, and always for the hero, whose own pool the hero-defense chain handles). */
	earthroot?: { level: number; blocking: number; moved: boolean };
	/** `PhantomPiranha.damage()`: the source is not adjacent. */
	phantomRemote: boolean;
}
export interface PostCurveResult { damage: number; earthroot: { level: number | null } | null }

/**
 * The defender-side absorbs between the damage curves and the hero-defense block (tag `v3.3.8`): `Earthroot.Armor` takes `min(damage, blocking)` and detaches when
 * exhausted or its owner left the grant cell, then `PhantomPiranha.damage()` halves a non-adjacent hit (rounded). `earthroot` is `null` when no pool was involved.
 */
export function postCurveAbsorbs(i: PostCurveInputs): PostCurveResult {
	let damage = i.damage;
	let earthroot: PostCurveResult['earthroot'] = null;
	if (i.earthroot) {
		const a = absorbEarthrootArmor(i.earthroot.level, damage, i.earthroot.blocking, i.earthroot.moved);
		earthroot = { level: a.level };
		damage = a.damage;
	}
	if (i.phantomRemote) damage = Math.round(damage / 2);
	return { damage, earthroot };
}

