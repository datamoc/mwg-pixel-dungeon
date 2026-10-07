/**
 * VaultMob AI rules and VaultRat stats (`actors/mobs/VaultMob.java`,
 * `actors/mobs/VaultRat.java`, tag `v3.3.8`).
 *
 * Scene-free kernels for the R058e actor work: the three state detection
 * chances, the waypoint patrol step, the VaultRat stat block and the bundle
 * keys the later wiring will persist. Everything presentation- or
 * framework-bound stays out and is rowed in
 * `coverage/rows-terrain-traps-and-levelgen.md`: the red/orange/white
 * `BlastWave.blast` on unseen-near moves, `sprite.idle()`/`showInvestigate()`,
 * the `CharAwareness` ping on unseen detection, and the SLEEPING-to-HUNTING
 * actor transitions around these kernels.
 *
 * Angles are degrees in (-180, 180] (`PointF.angle` radians over `G2R`), and
 * the cone comparisons are Java-literal: no wraparound normalization, so a
 * mover heading +179 deg with the enemy at -179 deg reads |358| (back cone).
 */
export interface VaultWanderStep {
	target: number;
	nextIdx: number;
	lookedAround: boolean;
}

/** `VaultRat`: 8 HP, 2 evasion, no EXP (`maxLvl = -2`), 0 damage, 8 accuracy, `drRoll() + NormalIntRange(0, 1)`, rat name/desc plus the vault paragraph. */
export const VAULT_RAT_STATS = {
	hp: 8,
	maxHp: 8,
	defenseSkill: 2,
	maxLvl: -2,
	damageRoll: 0,
	attackSkill: 8,
	drBonusMin: 0,
	drBonusMax: 1,
} as const;

/** `VaultMob.storeInBundle` keys the R058e wiring will persist. */
export const VAULT_MOB_SAVE_KEYS = {
	previousPos: 'prev_pos',
	investigatingTurns: 'invest_turns',
	wanderPositions: 'wander_positions',
	wanderPosIdx: 'wander_pos_idx',
} as const;

/**
 * `VaultMob.Wandering.detectionChance()`: the classic sleeping chance when the
 * mob did not just move (`!adjacent(pos, previousPos)`), else the 90-degree
 * front cone at half distance, the 180-degree side cone at full distance, and
 * the cubed falloff floored to 0 below 0.1 behind.
 */
export function vaultWanderingDetectionChance(
	dist: number,
	stealth: number,
	prevAdjacent: boolean,
	moveAngleDeg: number,
	enemyAngleDeg: number,
): number {
	if (!prevAdjacent) return 1 / (dist + stealth);
	const diff = Math.abs(enemyAngleDeg - moveAngleDeg);
	if (diff <= 45) return 1 / (dist / 2 + stealth);
	if (diff < 90) return 1 / (dist + stealth);
	const chance = 1 / Math.pow(dist + stealth, 3);
	return chance < 0.1 ? 0 : chance;
}

/**
 * `VaultMob.Investigating.detectionChance()`: `1/(dist/2 + stealth)`, reduced
 * by 0.33 on the first investigating turn when the unreduced chance is at most
 * 1 (kept possibly-negative, like Java's float).
 */
export function vaultInvestigatingDetectionChance(dist: number, stealth: number, investigatingTurns: number): number {
	const chance = 1 / (dist / 2 + stealth);
	if (investigatingTurns === 1 && chance <= 1) return chance - 0.33;
	return chance;
}

/**
 * `VaultMob.Sleeping.detectionChance()`: `1/(dist + stealth)^2`, floored to 0
 * below 0.1 (about 4+ tiles out).
 */
export function vaultSleepingDetectionChance(dist: number, stealth: number): number {
	const chance = 1 / Math.pow(dist + stealth, 2);
	return chance < 0.1 ? 0 : chance;
}

/**
 * `VaultMob.Wandering.randomDestination()`: cycle the painted waypoints,
 * settling on the current one when reached (a lone waypoint, or none, means
 * looking around in place - the caller resets `previousPos` to `pos`).
 * The index modulo keeps corrupt saves on the rails; Java only ever writes
 * valid indices, so reachable states are unchanged.
 */
export function vaultNextWanderTarget(
	pos: number,
	wanderPositions: readonly number[] | null,
	wanderPosIdx: number,
): VaultWanderStep {
	const positions = wanderPositions === null || wanderPositions.length === 0 ? [pos] : wanderPositions;
	const idx = ((wanderPosIdx % positions.length) + positions.length) % positions.length;
	const target = positions[idx]!;
	if (target === pos) {
		if (positions.length > 1) {
			const nextIdx = (idx + 1) % positions.length;
			return { target: positions[nextIdx]!, nextIdx, lookedAround: false };
		}
		return { target: pos, nextIdx: idx, lookedAround: true };
	}
	return { target, nextIdx: idx, lookedAround: false };
}
