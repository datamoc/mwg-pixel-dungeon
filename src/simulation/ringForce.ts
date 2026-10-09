/** `RingOfForce.tier/min/max/damageRoll()` (tag `v3.3.8`). Presence is separate
 * from bonus level: MagicImmune and cancelling cursed rings can yield level 0
 * while a Force buff still selects the ring's damage range. Monk abilities
 * explicitly ignore that presence. Random rolls remain in the combat adapter. */
export function unarmedDamageRange(strength: number, forcePresent: boolean, bonusLevel: number): [number, number] {
	if (!forcePresent) return [1, Math.max(strength - 8, 1)];
	let tier = Math.max(1, (strength - 8) / 2);
	if (tier > 5) tier = 5 + (tier - 5) / 2;
	if (bonusLevel <= 0) tier = 1;
	return [
		Math.max(0, Math.round(tier + bonusLevel)),
		Math.max(0, Math.round(5 * (tier + 1) + bonusLevel * (tier + 1))),
	];
}

/** Port representation of `Belongings.attackingWeapon() == null`. The class's
 * real starting weapon keeps its existing id; only lost/disarmed/stashed gear
 * carries this persisted source marker. */
export function isUnarmedWeapon(sourceClass: string | undefined): boolean {
	return sourceClass === 'unarmed';
}
