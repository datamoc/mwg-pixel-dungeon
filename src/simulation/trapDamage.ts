import type { SimulationRandom } from './random';

/**
 * `PoisonDartTrap`/`WornDartTrap` hit damage (`levels/traps/PoisonDartTrap.java` 137, `WornDartTrap.java` 115, tag `v3.3.8`): `NormalIntRange(4, 8)` minus the target's
 * full `drRoll()`, never below zero. The dart roll is drawn before the armor roll. Shared by the hero and mob branches of both traps.
 */
export function dartTrapDamage(armor: readonly [number, number], random: SimulationRandom): number {
	const dart = random.normalRange(4, 8);
	return Math.max(0, dart - random.normalRange(armor[0], armor[1]));
}

/**
 * A trap or blast hit that rolls its own range, then the target's `drRoll()`, and floors at zero: `ExplosiveTrap`'s stock `Bomb.explode()` (`dmg -= ch.drRoll()`) and
 * `RockfallTrap` (`NormalIntRange(5 + d, 10 + 2d) - drRoll()`), tag `v3.3.8`. The trap roll is drawn before the armor roll. The scene still decides who is hit and how.
 */
export function trapHitDamage(min: number, max: number, armor: readonly [number, number], random: SimulationRandom): number {
	const hit = random.normalRange(min, max);
	return Math.max(0, hit - random.normalRange(armor[0], armor[1]));
}

/** `GrippingTrap.activate()` bleed (`levels/traps/GrippingTrap.java`, tag `v3.3.8`): `max(0, (2 + scalingDepth()/2) - drRoll()/2)` in Java's integer maths. One armor draw. */
export function grippingTrapBleed(depth: number, armor: readonly [number, number], random: SimulationRandom): number {
	const dr = Math.floor(random.normalRange(armor[0], armor[1]) / 2);
	return Math.max(0, 2 + Math.floor(depth / 2) - dr);
}

/** `FlashingTrap.activate()` bleed (`levels/traps/FlashingTrap.java`, tag `v3.3.8`): `max(0, (4 + scalingDepth()/2) - drRoll()/2)` in Java's integer maths. One armor draw. */
export function flashingTrapBleed(depth: number, armor: readonly [number, number], random: SimulationRandom): number {
	const dr = Math.floor(random.normalRange(armor[0], armor[1]) / 2);
	return Math.max(0, 4 + Math.floor(depth / 2) - dr);
}
