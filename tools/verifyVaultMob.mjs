import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import ts from 'typescript';

// Pins `src/simulation/vaultMob.ts` - the VaultMob AI kernels and VaultRat
// stats (`actors/mobs/VaultMob.java`, `actors/mobs/VaultRat.java`, tag
// `v3.3.8`). The actors themselves are not yet spawned (R058b/d), so these
// are pure rules plus the stat/save tables the later wiring will consume.
const source = new URL('../src/simulation/vaultMob.ts', import.meta.url);
const output = mkdtempSync(join(tmpdir(), 'spd-vault-mob-'));
writeFileSync(join(output, 'package.json'), '{"type":"commonjs"}');
writeFileSync(join(output, 'vaultMob.cjs'), ts.transpileModule(readFileSync(source, 'utf8'), {
	compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText);
const {
	VAULT_RAT_STATS,
	VAULT_MOB_SAVE_KEYS,
	vaultWanderingDetectionChance,
	vaultInvestigatingDetectionChance,
	vaultSleepingDetectionChance,
	vaultNextWanderTarget,
} = createRequire(import.meta.url)(join(output, 'vaultMob.cjs'));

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

console.log('vault mob: all checks pass');
