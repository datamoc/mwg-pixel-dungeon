import type { SimulationRandom } from './random';

/**
 * The small draws of the monster/weapon decision code that were still scene-bodied (R124), as one pure rule each, called at the exact spot the scene drew them so the random-stream order is unchanged:
 * - `debuffCoin`: `Shaman.zap()` / `Warlock.zap()` (`v3.3.8`) apply their debuff (Weakness/Vulnerable/Hex, Degrade) when `Random.Int(2) == 0` after a landed bolt (an integer draw, `int(0, 2)`).
 * - `eyeBeamCooldown`: `Eye.deathGaze()` (`Eye.java` line 166) sets `beamCooldown = Random.IntRange(4, 6)`, i.e. `4 + Random.Int(3)`, one draw over 0..2.
 * - `pickIndex`: `Random.element(list)` as mwg draws it (`items[int(length)]`, `null` for an empty list), used by the Unstable delegate pick (`Unstable.proc()`, `Random.oneOf`) and the wander/flee candidate picks.
 */
export type AiRollInputs =
	| { roll: 'debuffCoin' }
	| { roll: 'eyeBeamCooldown' }
	| { roll: 'pickIndex'; length: number };

export type AiRollResult =
	| { roll: 'debuffCoin'; hit: boolean }
	| { roll: 'eyeBeamCooldown'; cooldown: number }
	| { roll: 'pickIndex'; index: number | null };

export function aiRoll(inputs: AiRollInputs, random: SimulationRandom): AiRollResult {
	switch (inputs.roll) {
		case 'debuffCoin': return { roll: 'debuffCoin', hit: random.int(0, 2) === 0 };
		case 'eyeBeamCooldown': return { roll: 'eyeBeamCooldown', cooldown: 4 + random.int(0, 3) };
		case 'pickIndex': return { roll: 'pickIndex', index: inputs.length > 0 ? random.int(0, inputs.length) : null };
	}
}
