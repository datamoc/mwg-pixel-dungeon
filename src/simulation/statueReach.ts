import type { Step } from '../combat';

/**
 * `Statue.canAttack()`'s weapon-reach half (`actors/mobs/Statue.java`, tag `v3.3.8`:107-108,
 * delegating to `KindOfWeapon.canReach()`, `items/KindOfWeapon.java`:265-279). The adjacency
 * half already answers in `Mob.canAttack()` (`Mob.java`:477-480), so what is left is "the
 * target is within the weapon's reach with a clear line": a Chebyshev distance gate, then a
 * path from the statue that ends on the target within `reach` cells.
 *
 * Java answers the clear line with `PathFinder.buildDistanceMap` over the non-solid grid with
 * every other `Char` occupying its cell, so a reach-2 statue can bend its reach around a corner
 * or a bystander. The port traces one straight `Ballistica.PROJECTILE` ray instead and truncates
 * it at the first creature - the standing reduction this row records (see the R124 statue-reach
 * row in `coverage/rows-architecture-mwg-and-simulation.md`). The caller injects that ray as a
 * thunk because the rule itself never touches the level, which keeps it runnable from a verifier
 * over scripted paths, exactly like `simulation/mobNotice.ts` injects its draw.
 *
 * @param distance Chebyshev distance between the statue and its target.
 * @param to The target cell; the traced path has to end on it.
 * @param reach The weapon's `reachFactor` (`monster.reach ?? 1`, projecting already added by
 *   `applyStatueKit`). `reach <= 1` with the target not adjacent is a miss, as in Java.
 * @param trace Straight-line cells from the statue to `to`, already truncated at the first
 *   creature (the caller's `traceRayToTarget`); only called once the cheap gates passed.
 */
export function statueCanAttackReach(
	distance: number,
	to: Step,
	reach: number,
	trace: () => Step[],
): boolean {
	//`Mob.canAttack()`: adjacency answers before the weapon is ever consulted.
	if (distance === 1) return true;
	//`KindOfWeapon.canReach()`: out of reach is a miss without tracing anything.
	if (reach <= 1 || distance > reach) return false;
	const path = trace();
	const last = path[path.length - 1];
	return path.length <= reach && last !== undefined && last.x === to.x && last.y === to.y;
}
