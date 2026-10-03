/** `DwarfKing` phase 1 (tag `v3.3.8`): damage taken accelerates both cooldowns by `taken / 8`. Returns the new cooldown. */
export function kingCooldownAfterHit(cooldown: number, preHp: number, hp: number): number {
	return cooldown - Math.max(0, preHp - hp) / 8;
}

/**
 * `CapeOfThorns` retaliation gate: the deflected amount is returned only while the attacker still lives, is not the hero, and stands adjacent (Chebyshev
 * distance <= 1) to the defender. Java's `Thorns.proc()` has no range test since it only fires on melee; this port also reaches ranged attackers here, so the
 * adjacency check stays port-side.
 */
export function capeRetaliationApplies(amount: number, attackerHp: number, attackerIsHero: boolean, distance: number): boolean {
	return amount > 0 && attackerHp > 0 && !attackerIsHero && distance <= 1;
}
