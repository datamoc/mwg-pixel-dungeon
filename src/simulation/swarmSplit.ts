/**
 * `Swarm.defenseProc()`'s split decision (tag `v3.3.8`): a hit splits the swarm only when its pre-hit HP is at least `damage + 2`; the clone takes half of the post-hit HP
 * (rounded down) and the original gives that amount up. Returns null when no split happens. Placing the clone (a free passable 4-neighbour) stays with the scene.
 */
export function swarmSplitCloneHp(preHp: number, damage: number): number | null {
	if (preHp < damage + 2) return null;
	return Math.floor((preHp - damage) / 2);
}
