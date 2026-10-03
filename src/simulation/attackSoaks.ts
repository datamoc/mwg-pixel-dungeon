import { absorbShield } from './buffs';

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

export interface BruteRevivalInputs { kind: string | undefined; maxHp: number; hp: number; hasRaged: boolean; heroExecuted: boolean }
export interface BruteRevival { revive: boolean; hp: number; armoredRageTicks: number | null }

/**
 * `Brute.isAlive()`/`triggerEnrage()` (tag `v3.3.8`): the first time a Brute would die it survives instead with a shield of `HT/2 + 4`, an ArmoredBrute with `HT/2 + 1` and a
 * fresh decay counter; a hero execute (Combined Lethality or the Assassin's KO) suppresses it, as `Char.java` detaches `BruteRage` first. The port stores the shield in `hp`.
 */
export function bruteRevival(i: BruteRevivalInputs): BruteRevival {
	if (i.hp > 0 || (i.kind !== 'brute' && i.kind !== 'armoredBrute') || i.hasRaged || i.heroExecuted) return { revive: false, hp: i.hp, armoredRageTicks: null };
	return i.kind === 'armoredBrute'
		? { revive: true, hp: Math.round(i.maxHp / 2 + 1), armoredRageTicks: 0 }
		: { revive: true, hp: Math.round(i.maxHp / 2 + 4), armoredRageTicks: null };
}
