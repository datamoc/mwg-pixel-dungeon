import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const source = new URL('../src/simulation/dm300Boss.ts', import.meta.url);
const output = mkdtempSync(join(tmpdir(), 'spd-dm300-phase-'));
writeFileSync(join(output, 'package.json'), '{"type":"commonjs"}');
await build({ entryPoints: [fileURLToPath(source)], outfile: join(output, 'dm300Boss.cjs'), bundle: true, platform: 'node', format: 'cjs', logLevel: 'silent' });
const { dm300PylonEnergySeeds, dm300SuperchargeThreshold, dm300SuperchargeEntry, dm300PylonsFinished } = createRequire(import.meta.url)(join(output, 'dm300Boss.cjs'));
const lines = readFileSync(process.argv[2], 'utf8').trim().split(/\r?\n/).map((line) => JSON.parse(line));
assert.equal(lines[0].tool, 'parityDM300Damage-java');
assert.equal(lines.at(-1).cases, 10);
const rows = lines.filter((row) => row.kind === 'threshold');
assert.equal(rows.length, 10);
for (const row of rows) {
	const divisor = row.stronger ? 4 : 3;
	const multiplier = row.stronger ? 3 - row.pylonsBefore : 2 - row.pylonsBefore;
	const javaThreshold = Math.trunc(row.ht / divisor) * multiplier;
	assert.equal(dm300SuperchargeThreshold(row.ht, row.pylonsBefore, row.stronger), javaThreshold,
		`production threshold equals Java integer formula at HT=${row.ht}, pylons=${row.pylonsBefore}`);
	const hpAfterHit = row.hpBefore - row.damage;
	const enters = dm300SuperchargeEntry(false, hpAfterHit, javaThreshold);
	assert.equal(row.supercharged, enters, `Java charge entry at HP ${row.hpBefore} minus ${row.damage}`);
	assert.equal(row.chargeCalls, enters ? 1 : 0, 'the Java damage branch invokes supercharge once only at a live threshold');
	assert.equal(row.pylonsAfter, row.pylonsBefore + (enters ? 1 : 0));
	assert.equal(row.hpAfter, enters ? javaThreshold : hpAfterHit, 'Java clamps HP back to its threshold after the hit');
	const expectedLock = 10 + (row.hpBefore - hpAfterHit) / (row.stronger ? 2 : 1);
	assert.equal(row.lockLeft, expectedLock, 'LockedFloor extends by actual damage before the threshold HP clamp');
}
const pylonRows = lines.filter((row) => row.kind === 'pylon-energy');
assert.equal(pylonRows.length, 2, 'normal and STRONGER_BOSSES charge-cycle traces are present');
for (const pylon of pylonRows) {
	const terrain = new Map(pylon.terrain.map(([cell, kind]) => [cell, kind]));
	const portSeeds = dm300PylonEnergySeeds(pylon.width, pylon.height, (cell) => terrain.get(cell) ?? 'other');
	assert.deepEqual(pylon.seedCells, portSeeds,
		'production PylonEnergy direct seeds match Java from (mainArena.top - 1) * width');
	assert.equal(pylon.activatedPylons.length, 1, 'Java activates one neutral pylon per charge');
	assert.ok(!pylon.activatedPylons.includes(0), 'Java reserves the uniquely closest neutral pylon');
	assert.equal(pylon.superchargedBeforeLoss, true, 'DM300.supercharge() sets the charged state');
	assert.equal(pylon.superchargedAfterLoss, false, 'DM300.loseSupercharge() clears the charged state');
	assert.equal(pylon.pylonsActivated, 1, 'DM300.supercharge() increments the activated-pylon count');
	assert.equal(pylon.actorSpend, pylon.stronger ? 2 : 3, 'the real charge spends two challenge ticks or three normal ticks');
	assert.equal(pylon.turnsAfterLoss, 2, 'the real charge-end path clamps the ability counter to MIN_COOLDOWN-3');
	assert.equal(pylon.finalActivatedCount, pylon.stronger ? 3 : 2, 'Java finale gate uses totalPylonsToActivate');
	assert.equal(pylon.finalSupercharged, false, 'the final charge loss clears the charge state');
	assert.equal(pylon.finalBleeding, true, 'the actual final-pylon Java branch latches BossHealthBar bleeding');
	assert.equal(pylon.restoredFinalBleeding, true, 'DM300.restoreFromBundle() restores the final-pylon bleed latch');
	assert.equal(dm300PylonsFinished(pylon.finalActivatedCount, pylon.stronger), true,
		'the production final-pylon gate matches Java in both challenge modes');
}
assert.equal(dm300PylonsFinished(1, false), false);
assert.equal(dm300PylonsFinished(2, false), true);
assert.equal(dm300PylonsFinished(2, true), false);
assert.equal(dm300PylonsFinished(3, true), true);
const chargeEnd = readFileSync(new URL('../src/scenes/dungeon/combatResolution.ts', import.meta.url), 'utf8');
assert.ok(chargeEnd.includes('if (dm300PylonsFinished(dm300.dmPylonsActivated ?? 0, isChallengeEnabled(\'stronger_bosses\')))'),
	'production charge end latches the finale when Java’s activation count is complete');
const restore = readFileSync(new URL('../src/scenes/dungeon/coreSpawnTiles.ts', import.meta.url), 'utf8');
assert.ok(restore.includes("creature.kind === 'dm300' && !creature.dmSupercharged && dm300PylonsFinished"),
	'load restores Java’s final-pylon bleed latch after the charge has ended');
const bossBar = readFileSync(new URL('../src/scenes/dungeon/deathSaveRefresh.ts', import.meta.url), 'utf8');
assert.ok(bossBar.includes('if (this.currentBoss && (boss ?? null) !== this.currentBoss)'),
	'initial boss-bar assignment preserves a restored transition latch');
console.log('Java v3.3.8 DM300 trace: damage thresholds, LockedFloor, charge cycles, finale latch and pylon energy match');
