/**
 * VaultSentry scan cadence (`actors/mobs/npcs/VaultSentry.java`, tag `v3.3.8`).
 *
 * Scene-free kernel for the R058 actor work: the cooldown/slice rotation the
 * later wiring will tick. The `ConeAOE` scan geometry, the `CheckedCell` /
 * `TargetedCell` presentation, the hero `!!!` + ZAP alarm and the 80ms
 * collective SFX throttle stay scene-side - this port has no `ConeAOE`
 * equivalent to sweep - so the kernel reports which slice fired (or warns)
 * and the scene renders it when wiring lands.
 *
 * Java's letter, per `act()`: `curCooldown--`; on reaching 0 the current
 * `scanDirs[scanDirIdx]` slice fires, `scanDirIdx` advances with wraparound,
 * `scansMade++`, and the cooldown resets to 1 while `scansMade` is still
 * below `scansAfterCooldown`, else `scansMade` resets and the cooldown
 * becomes `afterScanCooldown`. A warning shows while the *next* turn's slice
 * is one turn out (`curCooldown == 1 && giveWarning`).
 */

/** Bundle keys the R058 wiring will persist (`storeInBundle`, tag `v3.3.8`). */
export const VAULT_SENTRY_SAVE_KEYS = {
	scanWidth: 'scan_width',
	scanLength: 'scan_length',
	scanDirIdx: 'scan_dir_idx',
	scanDirsLen: 'scan_dirs_len',
	afterScanCooldown: 'after_shot_cooldown',
	curCooldown: 'cur_cooldown',
	scansAfterCooldown: 'shots',
	scansMade: 'shots_fired',
	giveWarning: 'warning',
} as const;

/**
 * Java's `isImmune`/`isInvulnerable` both return true unconditionally, and
 * `reset()`/`interact()` both return true (`VaultSentry.java`, tag `v3.3.8`).
 */
export const VAULT_SENTRY_IMMUNE_TO_ALL = true;
export const VAULT_SENTRY_INVULNERABLE_TO_ALL = true;

/** The mutable half of a sentry's scan state. */
export interface VaultSentryScanState {
	scanDirIdx: number;
	curCooldown: number;
	scansMade: number;
}

/** The configured half: slice count plus the two cooldown parameters. */
export interface VaultSentryScanConfig {
	sliceCount: number;
	afterScanCooldown: number;
	scansAfterCooldown: number;
	giveWarning: boolean;
}

export interface VaultSentryTick {
	/** The slice index that fired this turn, or null when cooling down. */
	firedSlice: number | null;
	/** Whether the next turn's slice shows its red warning pass. */
	warnNext: boolean;
	next: VaultSentryScanState;
}

/**
 * One `act()` worth of scan cadence. Geometry-free: the caller sweeps the
 * fired slice's `ConeAOE` (and the warned slice's `TargetedCell` pass)
 * itself. A zero-slice sentry never fires and only cools down.
 */
export function stepVaultSentryScan(state: VaultSentryScanState, config: VaultSentryScanConfig): VaultSentryTick {
	const slices = Math.max(0, Math.floor(config.sliceCount));
	const idx = slices === 0 ? 0 : ((state.scanDirIdx % slices) + slices) % slices;
	const cur = state.curCooldown - 1;
	if (cur > 0 || slices === 0) {
		const next: VaultSentryScanState = { scanDirIdx: idx, curCooldown: cur, scansMade: state.scansMade };
		return { firedSlice: null, warnNext: next.curCooldown === 1 && config.giveWarning, next };
	}
	const nextIdx = (idx + 1) % slices;
	const made = state.scansMade + 1;
	const next: VaultSentryScanState =
		made < config.scansAfterCooldown
			? { scanDirIdx: nextIdx, curCooldown: 1, scansMade: made }
			: { scanDirIdx: nextIdx, curCooldown: config.afterScanCooldown, scansMade: 0 };
	return { firedSlice: idx, warnNext: next.curCooldown === 1 && config.giveWarning, next };
}

/**
 * The `SFXLastPlayed + 80 < realTime` collective throttle the sentry, the
 * laser and the flame blob all share (tag `v3.3.8`): one of them plays at
 * most every 80ms. Millisecond clock readings on both sides.
 */
export function vaultSfxAllowed(lastPlayedMs: number, nowMs: number): boolean {
	return lastPlayedMs + 80 < nowMs;
}
