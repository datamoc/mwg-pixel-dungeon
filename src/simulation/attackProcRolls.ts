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
	| { proc: 'lethalMomentum'; rank: number }
	/** `FireImbue.proc()` (tag `v3.3.8`): `Random.Int(2) == 0` reignites Burning on the struck enemy. An integer draw, not `chance()`, so the stream position matches the scene's old `Random.int(2)`. */
	| { proc: 'fireImbue' }
	/** `Char.defenseProc()`'s else branch (tag `v3.3.8`): a non-Cleric SHIELD_OF_LIGHT hero cuts 1 damage when `Random.Int(6) < 1 + points`. An integer draw (`int(0, 6)`), as the scene drew it. */
	| { proc: 'shieldOfLightCut'; rank: number };

export function procChance(i: ProcRollInputs): number {
	switch (i.proc) {
		case 'friendly': return friendlyProcChance(i.multiplier);
		case 'corrupting': return corruptingProcChance(i.weaponLevel, i.multiplier);
		case 'grim': return grimExecuteChance(i.weaponLevel, i.multiplier, i.hp, i.maxHp);
		case 'lethalMomentum': return lethalMomentumChance(i.rank);
		//Nominal probabilities of the two integer-draw rolls (`procRoll` draws `int`, not `chance`).
		case 'fireImbue': return 1 / 2;
		case 'shieldOfLightCut': return Math.min(1, (1 + i.rank) / 6);
	}
}

export function procRoll(i: ProcRollInputs, random: SimulationRandom): boolean {
	if (i.proc === 'fireImbue') return random.int(0, 2) === 0;
	if (i.proc === 'shieldOfLightCut') return random.int(0, 6) < 1 + i.rank;
	return random.chance(procChance(i));
}
