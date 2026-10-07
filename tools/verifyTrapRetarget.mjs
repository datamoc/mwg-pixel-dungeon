import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import ts from 'typescript';

// Pins `src/simulation/trapRetarget.ts` - the GrimTrap / DisintegrationTrap /
// PoisonDartTrap closest-char retarget (`levels/traps/*.java`, tag `v3.3.8`) -
// and pins the scene table to the seam: the unattended trigger must route
// through the shared rule, never carry a second copy.
const source = new URL('../src/simulation/trapRetarget.ts', import.meta.url);
const output = mkdtempSync(join(tmpdir(), 'spd-trap-retarget-'));
writeFileSync(join(output, 'package.json'), '{"type":"commonjs"}');
writeFileSync(join(output, 'trapRetarget.cjs'), ts.transpileModule(readFileSync(source, 'utf8'), {
	compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText);
const { trapRetargetRange, chooseTrapRetarget } = createRequire(import.meta.url)(join(output, 'trapRetarget.cjs'));

// `Math.max(6, viewDistance)+0.5f`: torch-range floor, vision-shape half cell.
assert.equal(trapRetargetRange(8), 8.5);
assert.equal(trapRetargetRange(2), 6.5);
assert.equal(trapRetargetRange(4), 6.5);

const cand = (key, dist, opts = {}) => ({
	key, hero: false, alive: true, dist, invisible: false, reachable: true, gated: true, ...opts,
});

// The occupant takes the hit without scanning.
assert.equal(chooseTrapRetarget(8.5, 0, [cand(0, 0), cand(1, 1)]), 0);
// Closest reachable living char wins; dead, gated-out and unreachable skip.
assert.equal(chooseTrapRetarget(8.5, null, [
	cand(0, 7),
	cand(1, 2, { alive: false }),
	cand(2, 1, { gated: false }),
	cand(3, 1, { reachable: false }),
	cand(4, 3),
]), 4);
// Invisible chars count at the range: the visible one at 5 beats an invisible at 2.
assert.equal(chooseTrapRetarget(8.5, null, [cand(0, 2, { invisible: true }), cand(1, 5)]), 1);
// Alone in range, the invisible char still takes the hit.
assert.equal(chooseTrapRetarget(8.5, null, [cand(0, 2, { invisible: true })]), 0);
// Beyond the range nobody takes it (`closestDist > range` nulls).
assert.equal(chooseTrapRetarget(8.5, null, [cand(0, 9)]), null);
assert.equal(chooseTrapRetarget(8.5, null, []), null);
// At exactly the range the hit lands (Java nulls only strictly beyond).
assert.equal(chooseTrapRetarget(8.5, null, [cand(0, 8.5)]), 0);
// Ties go to the hero whichever order the scene scans in.
assert.equal(chooseTrapRetarget(8.5, null, [cand(0, 4, { hero: true }), cand(1, 4)]), 0);
assert.equal(chooseTrapRetarget(8.5, null, [cand(0, 4), cand(1, 4, { hero: true })]), 1);
// Non-hero ties keep the first scanned.
assert.equal(chooseTrapRetarget(8.5, null, [cand(0, 4), cand(1, 4)]), 0);

// The scene table runs the shared rule, not a second copy of the scan.
const table = readFileSync(new URL('../src/scenes/dungeon/environmentFireTraps.ts', import.meta.url), 'utf8');
for (const name of ['chooseTrapRetarget', 'trapRetargetRange']) {
	assert.ok(table.includes(name), `unattended trigger delegates to ${name}`);
}
assert.ok(table.includes('strikeUnattendedTrapRetarget'), 'unattended grim/dart hits route through the retarget strike');
assert.ok(table.includes('pickTrapRetargetAt'), 'shared occupant-or-closest picker exists');
assert.ok(!table.includes('? 0 : null'), 'no fixed-slot occupant key beside the picker');
assert.ok(!table.includes('no seam for (see PORT_COVERAGE.md)'), 'stale no-seam comments updated');

// Disintegration shares the same picker: no inline closest-char copy remains.
const halls = readFileSync(new URL('../src/scenes/dungeon/cityHallsTraps.ts', import.meta.url), 'utf8');
assert.ok(halls.includes('pickTrapRetargetAt(x, y, false)'), 'disintegration selects through the shared picker');
assert.ok(!halls.includes('closestDist'), 'disintegration keeps no inline closest scan');
assert.ok(!halls.includes('Math.max(6, 8)'), 'disintegration keeps no fixed-range copy');
assert.ok(halls.includes("target.isHero && target.hp <= 0 && !steppedOn"), 'retargeted disint hero deaths say ondeath');
assert.ok(table.includes("levels.traps.grimtrap.ondeath"), 'stepper and strike grim deaths say ondeath');
assert.ok(table.includes("levels.traps.disintegrationtrap.ondeath"), 'stepper disint deaths say ondeath');
assert.ok(table.includes("if (victim.hp <= 0) this.kill(victim, 'trap')"), 'retargeted 0-HP hero deaths are booked');
assert.ok(table.includes('dealGrimHeroHit(this.hero)') && table.includes('dealGrimHeroHit(victim)'), 'stepper and strike share the grim hero half');
assert.ok(table.includes('dealDartHeroHit(this.hero, kind)') && table.includes('dealDartHeroHit(victim, kind)'), 'stepper and strike share the dart hero half');
assert.ok(!table.includes('grimBefore') && !table.includes('dartBefore') && !table.includes('wornBefore'), 'no per-site hero damage copies remain');

console.log('trap retarget: all checks pass');
