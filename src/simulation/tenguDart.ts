/** `TenguDartTrap.poisonAmount()` (`levels/traps/TenguDartTrap.java`, tag `v3.3.8`):
 * unlike the regular depth-scaled `PoisonDartTrap`, this is fixed at 8 normally and 15
 * under `STRONGER_BOSSES`. */
export function tenguDartPoisonAmount(strongerBosses: boolean): number {
	return strongerBosses ? 15 : 8;
}

/** `PrisonBossLevel.placeTrapsInTenguCell()` (`PrisonBossLevel.java`, tag `v3.3.8`)
 * increases the Tengu jump patch fill under `STRONGER_BOSSES`. */
/** `PrisonBossLevel.placeTrapsInTenguCell()`'s density before `STRONGER_BOSSES` (tag `v3.3.8`): `0.9 - 0.5 x (hp - half) / half`, clamped to [0.4, 0.9]: 0.4 at full health, rising to 0.9 as Tengu nears half health. */
export function tenguCellBaseFill(hp: number, maxHp: number): number {
	const half = maxHp / 2;
	return Math.min(0.9, Math.max(0.4, 0.9 - 0.5 * ((hp - half) / half)));
}

export function tenguTrapFill(fill: number, strongerBosses: boolean): number {
	return strongerBosses ? 0.675 + fill / 4 : fill;
}
