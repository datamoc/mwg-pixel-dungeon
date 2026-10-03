/**
 * `Charm.recover()` (`actors/buffs/Charm.java`, tag `v3.3.8`): when a charmed actor reaches its recorded object the charm shortens by `Charm.DURATION / 2` (5) turns - for both
 * Affection's and Friendly's charms. Returns the turns left, or `null` once the charm has run out and detaches.
 */
export const CHARM_RECOVER_TURNS = 5;

export function charmRecover(turns: number): number | null {
	const left = turns - CHARM_RECOVER_TURNS;
	return left > 0 ? left : null;
}
