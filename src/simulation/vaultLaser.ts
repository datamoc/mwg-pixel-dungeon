/**
 * VaultLaser shot cadence (`actors/mobs/npcs/VaultLaser.java`, tag `v3.3.8`).
 *
 * Scene-free kernel for the R058 actor work, mirroring the sentry's shape:
 * the cooldown/direction rotation the later wiring will tick. The `Ballistica`
 * beam walk, the `Beam.DeathRay` presentation, the hero `!!!` + RAY alarm and
 * the 80ms collective SFX throttle stay scene-side, so the kernel reports
 * which direction fired (or warns) and the scene renders it when wiring lands.
 *
 * Java's letter, per `act()`: `curCooldown--`; on reaching 0 the
 * `laserDirs[laserDirIdx]` beam fires, `laserDirIdx` advances with
 * wraparound, `shotsFired++`, and the cooldown resets to 1 while
 * `shotsFired` is still below `shotsAfterCooldown`, else `shotsFired`
 * resets and the cooldown becomes `afterShotCooldown`. A warning shows
 * while the *next* turn's beam is one turn out
 * (`curCooldown == 1 && giveWarning`, default true).
 */

/** Bundle keys the R058 wiring will persist (`storeInBundle`, tag `v3.3.8`). */
export const VAULT_LASER_SAVE_KEYS = {
	laserDirs: 'laser_dirs',
	laserDirIdx: 'laser_dir_idx',
	afterShotCooldown: 'after_shot_cooldown',
	curCooldown: 'cur_cooldown',
	shotsAfterCooldown: 'shots',
	shotsFired: 'shots_fired',
	giveWarning: 'warning',
} as const;

/**
 * Java's `isImmune`/`isInvulnerable` both return true unconditionally, and
 * `reset()`/`interact()` both return true (`VaultLaser.java`, tag `v3.3.8`).
 */
export const VAULT_LASER_IMMUNE_TO_ALL = true;
export const VAULT_LASER_INVULNERABLE_TO_ALL = true;

/** The mutable half of a laser's shot state. */
export interface VaultLaserShotState {
	laserDirIdx: number;
	curCooldown: number;
	shotsFired: number;
}

/** The configured half: direction count plus the two cooldown parameters. */
export interface VaultLaserShotConfig {
	dirCount: number;
	afterShotCooldown: number;
	shotsAfterCooldown: number;
	giveWarning: boolean;
}

export interface VaultLaserTick {
	/** The direction index that fired this turn, or null when cooling down. */
	firedDir: number | null;
	/** Whether the next turn's beam shows its red warning pass. */
	warnNext: boolean;
	next: VaultLaserShotState;
}

/**
 * One `act()` worth of shot cadence. Geometry-free: the caller walks the
 * fired beam's `Ballistica` (and the warned beam's `TargetedCell` pass)
 * itself. A direction-less laser never fires and only cools down.
 */
export function stepVaultLaserShot(state: VaultLaserShotState, config: VaultLaserShotConfig): VaultLaserTick {
	const dirs = Math.max(0, Math.floor(config.dirCount));
	const idx = dirs === 0 ? 0 : ((state.laserDirIdx % dirs) + dirs) % dirs;
	const cur = state.curCooldown - 1;
	if (cur > 0 || dirs === 0) {
		const next: VaultLaserShotState = { laserDirIdx: idx, curCooldown: cur, shotsFired: state.shotsFired };
		return { firedDir: null, warnNext: next.curCooldown === 1 && config.giveWarning, next };
	}
	const nextIdx = (idx + 1) % dirs;
	const fired = state.shotsFired + 1;
	const next: VaultLaserShotState =
		fired < config.shotsAfterCooldown
			? { laserDirIdx: nextIdx, curCooldown: 1, shotsFired: fired }
			: { laserDirIdx: nextIdx, curCooldown: config.afterShotCooldown, shotsFired: 0 };
	return { firedDir: idx, warnNext: next.curCooldown === 1 && config.giveWarning, next };
}

/**
 * The pre-3.3 save fallback (`restoreFromBundle`, tag `v3.3.8`): saves
 * without the cooldown keys re-roll `afterShotCooldown` in 3..7 and start
 * `curCooldown` somewhere inside 1..after. Draws arrive injected so the
 * kernel stays scene-free.
 */
export function vaultLaserLegacyCooldowns(intRange: (lo: number, hi: number) => number): { afterShotCooldown: number; curCooldown: number } {
	const after = intRange(3, 7);
	return { afterShotCooldown: after, curCooldown: intRange(1, after) };
}
