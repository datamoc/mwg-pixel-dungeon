import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { bleedsOnHit, bloodBurstCount, bloodColor, DEFAULT_BLOOD } from '../src/simulation/bloodSplash';

// Pins `CharSprite.bloodBurstA()`/`blood()` (sprites/CharSprite.java 345-355, tag `v3.3.8`).
//
// Run: esbuild tools/verifyBloodSplash.ts --bundle --platform=node --format=esm \
//   --outfile=tools/scratch/verifyBloodSplash.mjs && node tools/scratch/verifyBloodSplash.mjs

// n = (int) min(9 * sqrt(damage / HT), 9)
assert.equal(bloodBurstCount(0, 10), 0);
assert.equal(bloodBurstCount(1, 100), 0, '9 * 0.1 = 0.9 truncates to 0');
assert.equal(bloodBurstCount(1, 10), 2, '9 * sqrt(0.1) = 2.84');
assert.equal(bloodBurstCount(5, 10), 6, '9 * sqrt(0.5) = 6.36');
assert.equal(bloodBurstCount(10, 10), 9);
assert.equal(bloodBurstCount(500, 10), 9, 'capped at 9');

// colours
assert.equal(bloodColor('rat'), DEFAULT_BLOOD, 'no override = 0xBB0000');
assert.equal(bloodColor('skeleton'), 0xCCCCCC);
assert.equal(bloodColor('slime'), 0x88CC44);
assert.equal(bloodColor('goo'), 0x000000);
assert.equal(bloodColor('elemental', 'frost'), 0x8EE3FF);
assert.equal(bloodColor('elemental', 'chaos'), 0xE3E3E3);
assert.equal(bloodColor('elemental'), 0xFFBB33, 'an untyped elemental is the fire sprite');
assert.equal(bloodColor(undefined), DEFAULT_BLOOD);

// who bleeds
assert.equal(bleedsOnHit({ isHero: true, kind: undefined, hp: 5 }), false, 'HeroSprite.bloodBurstA does nothing');
assert.equal(bleedsOnHit({ allyKind: 'mirror', kind: 'rat', hp: 5 }), false, 'MirrorSprite.bloodBurstA does nothing');
assert.equal(bleedsOnHit({ kind: 'demonSpawner', hp: 0 }), false, 'a dead spawner does not bleed');
assert.equal(bleedsOnHit({ kind: 'demonSpawner', hp: 3 }), true);
assert.equal(bleedsOnHit({ kind: 'rat', hp: 0 }), true, 'a killing blow still splashes');

// the live hit site delegates (no inline copy)

const site = readFileSync(join(process.cwd(), 'src/scenes/dungeon/attackSeams.ts'), 'utf8');
assert.ok(site.includes('spawnBloodBurst(this, attacker, defender, damage)'), 'attack() splashes through the presentLandedHit seam');
console.log('blood splash: all checks pass');
