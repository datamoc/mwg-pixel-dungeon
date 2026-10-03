import assert from 'node:assert/strict';
import { generatorFullReset } from '../src/items/generator';
import { PaintLevel, Terrain } from '../src/spdLevelGen/paintLevel';
import { freshLevelCreationDropState, queueLevelCreationItems } from '../src/spdLevelGen/levelCreationQueue';
import { portedFloor, resetPortedRun } from '../src/spdLevelGen/gameBridge';
import { SpdRandom, pushRunInitGenerator, spdSeedForDepth } from '../src/spdRng';

function withFloorStream<T>(seed: bigint, depth: number, run: () => T): T {
	pushRunInitGenerator(seed);
	try { generatorFullReset(); } finally { SpdRandom.popGenerator(); }
	SpdRandom.pushGenerator(spdSeedForDepth(seed, depth));
	try { return run(); } finally { SpdRandom.popGenerator(); }
}

// Floor 4 has max=0 for both Java `Random.Int(4-depth)` checks; SPD's Random.Int(max<=0) returns 0.
const depthFour = withFloorStream(101n, 4, () => queueLevelCreationItems(4, false, false, freshLevelCreationDropState()));
assert.ok(depthFour.includes('food'), 'Level.create starts the queue with Generator.random(FOOD)');
assert.ok(depthFour.includes('StoneOfIntuition'), 'depth-four Intuition Stone draw is guaranteed');
assert.ok(depthFour.includes('TrinketCatalyst'), 'depth-four catalyst draw is guaranteed');

// NO_SCROLLS removes each second queued Upgrade, but the LimitedDrops count still advances.
const noScrollState = freshLevelCreationDropState();
noScrollState.upgradeScrolls = 1;
const noScrollQueue = withFloorStream(102n, 4, () => queueLevelCreationItems(4, false, true, noScrollState));
assert.equal(noScrollState.upgradeScrolls, 2);
assert.ok(!noScrollQueue.includes('ScrollOfUpgrade'), 'suppressed SOU still advances the run counter');

const bossState = freshLevelCreationDropState();
const bossQueue = withFloorStream(103n, 5, () => queueLevelCreationItems(5, true, false, bossState));
assert.deepEqual(bossQueue, [], 'boss floors skip Level.create guaranteed item queue');
assert.deepEqual(bossState, freshLevelCreationDropState(), 'boss floors leave LimitedDrops counters untouched');

// PaintLevel receives the queue before any room paint, making a catalyst immediately claimable.
const level = new PaintLevel(3, 3, Terrain.WALL, depthFour);
assert.equal(level.findPrizeItemOfExactKind('trinketCatalyst'), 'TrinketCatalyst');

// Exercise the actual region painters over deterministic runs: at depth 4 the catalyst is
// guaranteed, and it must either remain queued for post-paint placement or appear as a room prize.
let catalystClaimedByRoom = false;
let roomClaimSeed = 0n, roomClaimDepth = 0;
for (let seed = 1n; seed <= 64n && !catalystClaimedByRoom; seed++) {
	resetPortedRun();
	let droppedBefore = false;
	for (let depth = 1; depth <= 4; depth++) {
		const floor = portedFloor(seed, depth);
		const droppedAfter = floor.levelCreationDropState?.trinketCatalystDropped ?? false;
		if (!droppedBefore && droppedAfter) {
			const queued = floor.queuedItems.some((kind) => kind.toLowerCase() === 'trinketcatalyst');
			const prize = floor.groundItems.some((item) => item.kind.toLowerCase().includes('trinketcatalyst'));
			assert.ok(queued || prize, `seed ${seed}, depth ${depth}: rolled catalyst must be retained or emitted as a room prize`);
			if (!queued && prize) { catalystClaimedByRoom = true; roomClaimSeed = seed; roomClaimDepth = depth; }
		}
		droppedBefore = droppedAfter;
	}
}
assert.ok(catalystClaimedByRoom, 'at least one deterministic depth-four prize room claims the prequeued catalyst');

console.log(`Level.create pre-paint queue and LimitedDrops checks passed; room claim seed=${roomClaimSeed} depth=${roomClaimDepth}.`);
