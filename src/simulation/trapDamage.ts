import type { SimulationRandom } from './random';

/**
 * `PoisonDartTrap`/`WornDartTrap` hit damage (`levels/traps/PoisonDartTrap.java` 137, `WornDartTrap.java` 115, tag `v3.3.8`): `NormalIntRange(4, 8)` minus the target's
 * full `drRoll()`, never below zero. The dart roll is drawn before the armor roll. Shared by the hero and mob branches of both traps.
 */
export function dartTrapDamage(armor: readonly [number, number], random: SimulationRandom): number {
	const dart = random.normalRange(4, 8);
	return Math.max(0, dart - random.normalRange(armor[0], armor[1]));
}
