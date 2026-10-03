import { corruptingProcChance, friendlyProcChance, grimExecuteChance, lethalMomentumChance } from './attackWeaponAffixes';
import type { SimulationRandom } from './random';

/**
 * The single-draw proc rolls of `Char.attack()`'s tail (tag `v3.3.8`): Friendly's charm, Corrupting's conversion, Grim's missing-HP execute and Lethal Momentum's free turn. Each is
 * one chance computation plus one draw, dispatched at the exact spot the scene used to draw it so the random-stream order is unchanged (a roll inside a short-circuited condition
 * is still only drawn when the earlier conditions held).
 */
export type ProcRollInputs =
	| { proc: 'friendly'; multiplier: number }
	| { proc: 'corrupting'; weaponLevel: number; multiplier: number }
	| { proc: 'grim'; weaponLevel: number; multiplier: number; hp: number; maxHp: number }
	| { proc: 'lethalMomentum'; rank: number };

export function procChance(i: ProcRollInputs): number {
	switch (i.proc) {
		case 'friendly': return friendlyProcChance(i.multiplier);
		case 'corrupting': return corruptingProcChance(i.weaponLevel, i.multiplier);
		case 'grim': return grimExecuteChance(i.weaponLevel, i.multiplier, i.hp, i.maxHp);
		case 'lethalMomentum': return lethalMomentumChance(i.rank);
	}
}

export function procRoll(i: ProcRollInputs, random: SimulationRandom): boolean {
	return random.chance(procChance(i));
}
