/**
 * GrimTrap / DisintegrationTrap / PoisonDartTrap closest-char retarget
 * (`levels/traps/GrimTrap.java`, `levels/traps/DisintegrationTrap.java`,
 * `levels/traps/PoisonDartTrap.java`, tag `v3.3.8`).
 *
 * The three kinds share one algorithm: the occupant of the trap cell takes the
 * hit, else every living char is scanned for the closest one the trap can shoot
 * - within `max(6, viewDistance) + 0.5` (torch range floor, +0.5 for the vision
 * radius shape), an invisible char counted at that range, reachable by a
 * PROJECTILE bolt. Scene-free: distances, reachability and the kind gate arrive
 * precomputed on the candidates; the scene resolves the winning key.
 *
 * Two deliberate divergences from Java's letter, both rowed in
 * `coverage/rows-terrain-traps-and-levelgen.md`: the tie-break reads
 * `target instanceof Hero` where `target` is the *incumbent*, so Java resolves
 * ties AGAINST the hero (almost certainly a `ch` typo) - this port implements
 * the intended ties-to-the-hero, matching its own DisintegrationTrap seam; and
 * the scan order is the scene's creature order where Java iterates
 * `Actor.chars()` (a hash set whose order is unspecified anyway), so only
 * non-hero ties could ever differ.
 */
export interface TrapRetargetCandidate {
	key: number;
	hero: boolean;
	alive: boolean;
	dist: number;
	invisible: boolean;
	reachable: boolean;
	gated: boolean;
}

/** `Math.max(6, Dungeon.level.viewDistance)+0.5f`, shared by all three kinds. */
export function trapRetargetRange(viewDistance: number): number {
	return Math.max(6, viewDistance) + 0.5;
}

/**
 * The occupant takes the hit (`Actor.findChar(pos)`); a gated-out or missing
 * occupant falls through to the closest-char scan (`PoisonDartTrap` nulls a
 * gated-out occupant before scanning). Returns the winning candidate key, or
 * null when nothing is in range (Java sets `target = null` when
 * `closestDist > range`).
 */
export function chooseTrapRetarget(
	range: number,
	occupantKey: number | null,
	candidates: readonly TrapRetargetCandidate[],
): number | null {
	if (occupantKey !== null) return occupantKey;
	let best: number | null = null;
	let bestHero = false;
	let closest = Number.POSITIVE_INFINITY;
	for (const candidate of candidates) {
		if (!candidate.alive || !candidate.gated) continue;
		const dist = candidate.invisible ? Math.max(candidate.dist, range) : candidate.dist;
		if (!candidate.reachable) continue;
		if (dist < closest || (dist === closest && candidate.hero && !bestHero)) {
			best = candidate.key;
			bestHero = candidate.hero;
			closest = dist;
		}
	}
	if (closest > range) return null;
	return best;
}
