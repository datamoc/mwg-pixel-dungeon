/**
 * Where a thrown item lands (`Item.throwPos`: `Ballistica(hero, dst, PROJECTILE).collisionPos`): walk the aim
 * line from the hero and stop at the first creature (it is hit at its own cell) or, before a blocking cell,
 * on the last open one.
 */
export function throwLanding(
	path: readonly { x: number; y: number }[],
	blocked: (x: number, y: number) => boolean,
	occupied: (x: number, y: number) => boolean,
): { x: number; y: number } {
	let last = path[0]!;
	for (let i = 1; i < path.length; i++) {
		const cell = path[i]!;
		if (blocked(cell.x, cell.y)) return last;
		if (occupied(cell.x, cell.y)) return cell;
		last = cell;
	}
	return last;
}
