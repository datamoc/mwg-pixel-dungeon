/**
 * `Mob.Wandering.detectionChance()` (`actors/mobs/Mob.java`, tag `v3.3.8`): chance is
 * 1 in (distance/2 + stealth), rolled as `Random.Float() < chance` before entering HUNTING.
 * Drawing `roll` uniform over [0, range) and comparing against 1 is the same test with the
 * same single draw (`roll/range` is uniform over [0, 1), and `roll < 1` iff
 * `roll/range < 1/range`), so both call sites route through it with `(range) => Random.float(range)`.
 *
 * @param distance Chebyshev distance between the mob and the candidate enemy.
 * @param stealth The candidate's `Char.stealth()` (hero, or the shadow clone's glyph level).
 * @param roll A single uniform draw over [0, range); true (noticed) iff the draw is below 1.
 */
export function mobDetectionNoticed(
	distance: number,
	stealth: number,
	roll: (range: number) => number,
): boolean {
	return roll(distance / 2 + stealth) < 1;
}
