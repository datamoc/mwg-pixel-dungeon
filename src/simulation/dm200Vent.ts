import type { SimulationRandom } from './random';

/**
 * `DM200.Hunting.act()`'s vent roll (`DM200.java` line 157, tag `v3.3.8`): `distance(enemy) >= 1 && Random.Int(100/distance(enemy)) == 0`, evaluated before `canVent`. Farther away is *more*
 * likely (a one-in-`100/distance` roll). The draw happens only when `distance >= 1` (Java's `&&` short-circuits). Java's integer `100/distance` is `0` past distance 100, which would make
 * `Random.Int(0)` throw; this port clamps the bound to 1 (a certain vent) rather than reproduce the crash, a deliberate divergence recorded in `coverage/rows-architecture-mwg-and-simulation.md`.
 */
export function dm200VentRoll(distance: number, random: SimulationRandom): boolean {
	if (distance < 1) return false;
	return random.int(0, Math.max(1, Math.floor(100 / distance))) === 0;
}
