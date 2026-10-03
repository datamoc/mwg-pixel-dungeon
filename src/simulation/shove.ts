/**
 * One cell of a straight shove (Crossbow's charged-shot knockback, a Spear/Glaive spike, Repulsion's push - tag `v3.3.8`): the cell directly along `(dx, dy)` from `from`, or `null`
 * when there is no direction or the cell cannot be entered. The caller moves the creature and asks again from where it actually ended up, which is why this is one step and not a plan -
 * a landing can still redirect or kill the mover, and the old loops re-read its position every iteration.
 */
export function shoveStep(
	from: { x: number; y: number },
	dx: number,
	dy: number,
	canStep: (x: number, y: number) => boolean,
): { x: number; y: number } | null {
	if (dx === 0 && dy === 0) return null;
	const next = { x: from.x + dx, y: from.y + dy };
	return canStep(next.x, next.y) ? next : null;
}
