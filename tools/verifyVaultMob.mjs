import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import ts from 'typescript';

// Pins `src/simulation/vaultMob.ts` - the VaultMob AI kernels and VaultRat
// stats (`actors/mobs/VaultMob.java`, `actors/mobs/VaultRat.java`, tag
// `v3.3.8`) - plus `vaultSentry.ts`, `vaultLaser.ts` and `vaultFlame.ts`, the
// sentry/laser/flame cadences (`actors/mobs/npcs/VaultSentry.java`,
// `actors/mobs/npcs/VaultLaser.java`, `actors/blobs/VaultFlameTraps.java` and
// `levels/VaultLevel.java`'s `VaultFlameTrap`, tag `v3.3.8`). The actors
// themselves are not yet spawned (R058 wiring), so these are pure rules plus
// the stat/save tables the later wiring will consume.
function loadModule(name) {
	const moduleSource = new URL(`../src/simulation/${name}.ts`, import.meta.url);
	const dir = mkdtempSync(join(tmpdir(), `spd-vault-${name}-`));
	writeFileSync(join(dir, 'package.json'), '{"type":"commonjs"}');
	writeFileSync(join(dir, `${name}.cjs`), ts.transpileModule(readFileSync(moduleSource, 'utf8'), {
		compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
	}).outputText);
	return createRequire(import.meta.url)(join(dir, `${name}.cjs`));
}
const {
	VAULT_RAT_STATS,
	VAULT_MOB_SAVE_KEYS,
	vaultWanderingDetectionChance,
	vaultInvestigatingDetectionChance,
	vaultSleepingDetectionChance,
	vaultNextWanderTarget,
} = loadModule('vaultMob');
const {
	VAULT_SENTRY_SAVE_KEYS,
	VAULT_SENTRY_IMMUNE_TO_ALL,
	VAULT_SENTRY_INVULNERABLE_TO_ALL,
	stepVaultSentryScan,
	vaultSfxAllowed,
} = loadModule('vaultSentry');
const {
	VAULT_LASER_SAVE_KEYS,
	VAULT_LASER_IMMUNE_TO_ALL,
	VAULT_LASER_INVULNERABLE_TO_ALL,
	stepVaultLaserShot,
	vaultLaserLegacyCooldowns,
} = loadModule('vaultLaser');
const {
	VAULT_FLAME_SAVE_KEYS,
	VAULT_FLAME_TRAP,
	stepVaultFlameTimers,
	summarizeVaultFlameEvolve,
} = loadModule('vaultFlame');

// VaultRat: 8 HP, 2 evasion, no EXP, 0 damage, 8 accuracy, +0-1 DR.
assert.deepEqual({ ...VAULT_RAT_STATS }, {
	hp: 8, maxHp: 8, defenseSkill: 2, maxLvl: -2, damageRoll: 0, attackSkill: 8, drBonusMin: 0, drBonusMax: 1,
});
assert.deepEqual({ ...VAULT_MOB_SAVE_KEYS }, {
	previousPos: 'prev_pos', investigatingTurns: 'invest_turns', wanderPositions: 'wander_positions', wanderPosIdx: 'wander_pos_idx',
});

// Wandering: no fresh move reads the sleeping chance.
assert.equal(vaultWanderingDetectionChance(4, 1, false, 0, 0), 1 / 5);
// Front 90-degree cone (boundary inclusive) halves the distance.
assert.equal(vaultWanderingDetectionChance(4, 1, true, 0, 0), 1 / 3);
assert.equal(vaultWanderingDetectionChance(4, 1, true, 0, 45), 1 / 3);
// Side 180-degree cone reads full distance (45 exclusive, 90 exclusive).
assert.equal(vaultWanderingDetectionChance(4, 1, true, 0, 60), 1 / 5);
assert.equal(vaultWanderingDetectionChance(4, 1, true, 0, 89.9), 1 / 5);
// Behind: cubed falloff, floored to 0 below 0.1.
assert.equal(vaultWanderingDetectionChance(2, 0, true, 0, 180), 1 / 8);
assert.equal(vaultWanderingDetectionChance(3, 0, true, 0, 180), 0);
// The un-normalized angle difference is Java-literal: +179 vs -179 reads back cone.
assert.equal(vaultWanderingDetectionChance(3, 0, true, 179, -179), 0);

// Investigating: base, minus 0.33 on the first turn when at most 1.
assert.equal(vaultInvestigatingDetectionChance(4, 1, 2), 1 / 3);
assert.equal(vaultInvestigatingDetectionChance(4, 1, 1), 1 / 3 - 0.33);
assert.equal(vaultInvestigatingDetectionChance(4, 1, 0), 1 / 3);
// Above-1 chances skip the reduction; a small chance goes negative, like Java.
assert.equal(vaultInvestigatingDetectionChance(0, 0.5, 1), 2);
assert.equal(vaultInvestigatingDetectionChance(0, 0, 1), Infinity);
assert.ok(Math.abs(vaultInvestigatingDetectionChance(8, 0, 1) + 0.08) < 1e-12);

// Sleeping: squared falloff, floored to 0 below 0.1.
assert.equal(vaultSleepingDetectionChance(2, 1), 1 / 9);
assert.equal(vaultSleepingDetectionChance(3, 1), 0);

// Patrol: no waypoints means looking around in place.
assert.deepEqual(vaultNextWanderTarget(7, null, 0), { target: 7, nextIdx: 0, lookedAround: true });
// A reached waypoint advances the cycle, wrapping at the end.
assert.deepEqual(vaultNextWanderTarget(5, [5, 9, 12], 0), { target: 9, nextIdx: 1, lookedAround: false });
assert.deepEqual(vaultNextWanderTarget(12, [5, 9, 12], 2), { target: 5, nextIdx: 0, lookedAround: false });
// En route the target holds and the index stays put.
assert.deepEqual(vaultNextWanderTarget(7, [5, 9, 12], 1), { target: 9, nextIdx: 1, lookedAround: false });
// A lone waypoint reached is looking around, not advancing.
assert.deepEqual(vaultNextWanderTarget(5, [5], 0), { target: 5, nextIdx: 0, lookedAround: true });

// Sentry: save keys, immunities, and the scan cadence.
assert.deepEqual({ ...VAULT_SENTRY_SAVE_KEYS }, {
	scanWidth: 'scan_width', scanLength: 'scan_length', scanDirIdx: 'scan_dir_idx',
	scanDirsLen: 'scan_dirs_len', afterScanCooldown: 'after_shot_cooldown', curCooldown: 'cur_cooldown',
	scansAfterCooldown: 'shots', scansMade: 'shots_fired', giveWarning: 'warning',
});
assert.equal(VAULT_SENTRY_IMMUNE_TO_ALL, true);
assert.equal(VAULT_SENTRY_INVULNERABLE_TO_ALL, true);
// Cooling down fires nothing; the warning shows one turn before the next slice.
assert.deepEqual(
	stepVaultSentryScan({ scanDirIdx: 0, curCooldown: 3, scansMade: 0 },
		{ sliceCount: 2, afterScanCooldown: 4, scansAfterCooldown: 2, giveWarning: true }),
	{ firedSlice: null, warnNext: false, next: { scanDirIdx: 0, curCooldown: 2, scansMade: 0 } },
);
assert.deepEqual(
	stepVaultSentryScan({ scanDirIdx: 1, curCooldown: 2, scansMade: 0 },
		{ sliceCount: 2, afterScanCooldown: 4, scansAfterCooldown: 2, giveWarning: true }),
	{ firedSlice: null, warnNext: true, next: { scanDirIdx: 1, curCooldown: 1, scansMade: 0 } },
);
// Firing advances the slice with wraparound; scansMade below the quota resets to 1.
assert.deepEqual(
	stepVaultSentryScan({ scanDirIdx: 1, curCooldown: 1, scansMade: 0 },
		{ sliceCount: 2, afterScanCooldown: 4, scansAfterCooldown: 2, giveWarning: true }),
	{ firedSlice: 1, warnNext: true, next: { scanDirIdx: 0, curCooldown: 1, scansMade: 1 } },
);
// Reaching the quota resets the count and parks on the after-scan cooldown.
assert.deepEqual(
	stepVaultSentryScan({ scanDirIdx: 0, curCooldown: 1, scansMade: 1 },
		{ sliceCount: 3, afterScanCooldown: 4, scansAfterCooldown: 2, giveWarning: false }),
	{ firedSlice: 0, warnNext: false, next: { scanDirIdx: 1, curCooldown: 4, scansMade: 0 } },
);
// The shared 80ms collective SFX throttle is a strict inequality.
assert.equal(vaultSfxAllowed(1000, 1080), false);
assert.equal(vaultSfxAllowed(1000, 1081), true);

// Laser: save keys, immunities, the shot cadence, and the legacy fallback.
assert.deepEqual({ ...VAULT_LASER_SAVE_KEYS }, {
	laserDirs: 'laser_dirs', laserDirIdx: 'laser_dir_idx', afterShotCooldown: 'after_shot_cooldown',
	curCooldown: 'cur_cooldown', shotsAfterCooldown: 'shots', shotsFired: 'shots_fired', giveWarning: 'warning',
});
assert.equal(VAULT_LASER_IMMUNE_TO_ALL, true);
assert.equal(VAULT_LASER_INVULNERABLE_TO_ALL, true);
assert.deepEqual(
	stepVaultLaserShot({ laserDirIdx: 2, curCooldown: 1, shotsFired: 0 },
		{ dirCount: 3, afterShotCooldown: 5, shotsAfterCooldown: 1, giveWarning: true }),
	{ firedDir: 2, warnNext: false, next: { laserDirIdx: 0, curCooldown: 5, shotsFired: 0 } },
);
assert.deepEqual(
	stepVaultLaserShot({ laserDirIdx: 0, curCooldown: 2, shotsFired: 1 },
		{ dirCount: 3, afterShotCooldown: 5, shotsAfterCooldown: 3, giveWarning: true }),
	{ firedDir: null, warnNext: true, next: { laserDirIdx: 0, curCooldown: 1, shotsFired: 1 } },
);
const legacy = vaultLaserLegacyCooldowns((lo, hi) => lo);
assert.deepEqual(legacy, { afterShotCooldown: 3, curCooldown: 1 });
const legacyHi = vaultLaserLegacyCooldowns((lo, hi) => hi);
assert.deepEqual(legacyHi, { afterShotCooldown: 7, curCooldown: 7 });

// Flame: save keys, the decoration trap's fixed presentation, timer stepping, evolve summary.
assert.deepEqual({ ...VAULT_FLAME_SAVE_KEYS }, {
	afterTriggerCooldowns: 'after_trigger_cds', curCooldowns: 'cur_cooldowns', triggersAfterCooldown: 'triggers',
});
assert.deepEqual({ ...VAULT_FLAME_TRAP }, { canBeHidden: false, active: false, revealed: true });
// A fresh cell reloads from its after-trigger cooldown, ticks, and seeds at zero;
// an unarmed cell (after -1) is skipped and untouched.
{
	const cur = new Map([[7, 0]]);
	const after = new Map([[7, 2], [9, -1]]);
	const triggers = new Map([[7, 5]]);
	assert.deepEqual(stepVaultFlameTimers(cur, after, triggers), []);
	assert.equal(cur.get(7), 1);
	assert.deepEqual(stepVaultFlameTimers(cur, after, triggers), [{ cell: 7, amount: 5 }]);
	assert.equal(cur.get(7), 0);
	assert.equal(cur.has(9), false);
}
// Evolve: the hero alarm fires per hero-occupied flame cell even unseen;
// bursts (and the throttled cue with them) need visible flame.
assert.deepEqual(
	summarizeVaultFlameEvolve([
		{ cell: 3, flame: 2, heroPresent: true, visible: false },
		{ cell: 4, flame: 2, heroPresent: false, visible: true },
		{ cell: 5, flame: 0, heroPresent: true, visible: true },
	]),
	{ alarms: [3], burstCells: [4], playSfx: true },
);
assert.deepEqual(
	summarizeVaultFlameEvolve([{ cell: 3, flame: 2, heroPresent: true, visible: false }]),
	{ alarms: [3], burstCells: [], playSfx: false },
);

console.log('vault mob: all checks pass');
