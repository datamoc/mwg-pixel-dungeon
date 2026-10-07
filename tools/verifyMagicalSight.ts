import assert from 'node:assert/strict';
import { MAGICAL_SIGHT_DISTANCE, MAGICAL_SIGHT_DURATION, magicalSightCells, senseRowHalfWidth, shadowCasterRounding } from '../src/simulation/magicalSight';

// Pins `MagicalSight`'s sense circle (`levels/Level.updateFieldOfView()` 1349-1405 over
// `ShadowCaster.rounding`, tag `v3.3.8`): the circular shape, the discoverable filter and the constants.
//
// Run: esbuild tools/verifyMagicalSight.ts --bundle --platform=node --format=esm \
//   --outfile=tools/scratch/verifyMagicalSight.mjs && node tools/scratch/verifyMagicalSight.mjs

assert.equal(MAGICAL_SIGHT_DISTANCE, 12);
assert.equal(MAGICAL_SIGHT_DURATION, 50);

// `rounding[i][j] = min(j, round(i * cos(asin(j / (i + 0.5)))))`, `[i][0]` stays 0.
assert.equal(shadowCasterRounding(12, 0), 0);
assert.equal(shadowCasterRounding(12, 1), 1, 'clamped to the row index near the middle');
assert.equal(shadowCasterRounding(12, 12), 3, 'the top row of the circle: round(12*cos(asin(12/12.5))) = 3');
assert.equal(shadowCasterRounding(12, 11), 6);

// Row half-widths: the middle row reaches the full radius, steep rows come straight from the table,
// the clamped ones are found by the transposed search.
assert.equal(senseRowHalfWidth(12, 0), 12);
assert.equal(senseRowHalfWidth(12, 12), 3);
assert.equal(senseRowHalfWidth(12, 11), 6);
assert.equal(senseRowHalfWidth(12, 6), 11, 'dy=6 clamps, so the transposed search gives the largest column whose extent >= 6');

// Shape on an all-open map: roughly a disc of radius 12.5, symmetric on both axes.
const W = 41, H = 41, cx = 20, cy = 20;
const cells = new Set(magicalSightCells(W, H, cx, cy, 12, () => true));
assert.ok(cells.size > 440 && cells.size < 540, `a disc of radius ~12: ${cells.size}`);
for (const cell of cells) {
	const x = cell % W, y = Math.floor(cell / W);
	assert.ok(cells.has(y * W + (2 * cx - x)) && cells.has((2 * cy - y) * W + x), 'mirror-symmetric');
	assert.ok(Math.hypot(x - cx, y - cy) <= 13, 'inside the circle');
}
assert.ok(cells.has(cy * W + cx + 12) && !cells.has(cy * W + cx + 13), 'reaches exactly 12 on the axis');

// Discoverable filter and map edges.
const none = magicalSightCells(W, H, cx, cy, 12, () => false);
assert.equal(none.length, 0, 'nothing discoverable, nothing sensed');
const corner = magicalSightCells(W, H, 0, 0, 12, () => true);
assert.ok(corner.every((cell) => cell % W < W && Math.floor(cell / W) < H) && corner.length > 100 && corner.length < cells.size, 'clipped at the map corner');

console.log('magical sight: all checks pass');
