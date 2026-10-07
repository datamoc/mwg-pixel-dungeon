import assert from 'node:assert/strict';
import { portedFloor, resetPortedRun } from '../src/spdLevelGen/gameBridge';
import { Terrain } from '../src/spdLevelGen/paintLevel';

/**
 * `Imp.Quest.spawn()` + `AmbitiousImpRoom.paint()` (tag `v3.3.8`; ROADMAP R058b), as the level generator now
 * builds them: exactly one City floor per run carries the 9x9 shrine (guaranteed by depth 19, where
 * `Random.Int(20 - depth)` is `Int(1)`), with the Imp two cells in front of the centre on the door side, a
 * BRANCH_EXIT/EXIT at the centre, the four REGION_DECO pillars and four WALL_DECO studs, and the depth-switched
 * `alternative` flag (17 monks, 19 golems, 18 either) plus a non-cursed ring reward handed to the scene.
 */
const seeds = [1n, 7n, 42n, 123456789n, 999999999999n, 31337n, 2024n, 555n, 88n, 9n];
const seenDepth = new Set<number>();
const seenAlternative = new Map<number, Set<boolean>>();

for (const seed of seeds) {
	resetPortedRun();
	const holders: number[] = [];
	for (let depth = 16; depth <= 19; depth++) {
		const floor = portedFloor(seed, depth);
		const label = `seed ${seed} depth ${depth}`;
		const rooms = floor.rooms.filter((r) => r.label === 'special:ambitiousImp');
		if (depth === 16) {
			assert.equal(rooms.length, 0, `${label}: depth 16 (the shop floor) never rolls the Imp quest`);
			assert.equal(floor.impQuest, undefined, `${label}: no quest state on depth 16`);
		}
		if (rooms.length === 0) {
			assert.equal(floor.impQuest, undefined, `${label}: no room, no quest hand-over`);
			assert.equal(floor.branchExits.length, 0, `${label}: no branch exit without the room`);
			assert.ok(!floor.mobs.some((m) => m.kind === 'imp'), `${label}: no Imp without the room`);
			continue;
		}
		holders.push(depth);
		assert.equal(rooms.length, 1, `${label}: one AmbitiousImpRoom`);
		const room = rooms[0];
		assert.equal(room.right - room.left + 1, 9, `${label}: 9 wide`);
		assert.equal(room.bottom - room.top + 1, 9, `${label}: 9 tall`);
		const cx = (room.left + room.right) / 2, cy = (room.top + room.bottom) / 2;

		assert.equal(floor.branchExits.length, 1, `${label}: one BRANCH_EXIT`);
		assert.deepEqual([floor.branchExits[0].x, floor.branchExits[0].y], [cx, cy], `${label}: the exit is the room centre`);
		assert.equal(floor.paint.map[cy * floor.width + cx], Terrain.EXIT, `${label}: centre is Terrain.EXIT`);
		for (const [dx, dy] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) {
			assert.equal(floor.paint.map[(cy + dy) * floor.width + cx + dx], Terrain.REGION_DECO, `${label}: pillar ${dx},${dy}`);
		}
		for (const [dx, dy] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) {
			//`drawInside(entrance, 1, EMPTY)` runs after the studs, so the stud beside the door can be carved away (Java does the same).
			const sx = cx + dx, sy = cy + dy;
			const besideDoor = floor.doors.some((d) => Math.abs(d.x - sx) + Math.abs(d.y - sy) === 1);
			if (floor.paint.map[sy * floor.width + sx] !== Terrain.WALL_DECO) assert.ok(besideDoor, `${label}: stud ${dx},${dy} overwritten away from the door`);
		}

		const imps = floor.mobs.filter((m) => m.kind === 'imp');
		assert.equal(imps.length, 1, `${label}: one Imp`);
		const imp = imps[0];
		//two cells in front of the centre on the door side, +-1 along the other axis
		const dx = imp.x - cx, dy = imp.y - cy;
		assert.ok((Math.abs(dx) === 2 && Math.abs(dy) <= 1) || (Math.abs(dy) === 2 && Math.abs(dx) <= 1), `${label}: Imp offset ${dx},${dy}`);
		assert.ok(imp.x > room.left && imp.x < room.right && imp.y > room.top && imp.y < room.bottom, `${label}: Imp inside the room`);

		const quest = floor.impQuest;
		assert.ok(quest, `${label}: the spawning floor hands over the quest`);
		assert.equal(quest.reward.cursed, false, `${label}: ring reward is a non-cursed reroll result`);
		assert.ok(quest.reward.level >= 2, `${label}: ring reward carries upgrade(2)`);
		if (depth === 17) assert.equal(quest.alternative, true, `${label}: monks on 17`);
		if (depth === 19) assert.equal(quest.alternative, false, `${label}: golems on 19`);
		seenDepth.add(depth);
		if (!seenAlternative.has(depth)) seenAlternative.set(depth, new Set());
		seenAlternative.get(depth)!.add(quest.alternative);

		//deterministic regeneration of the same floor
		resetPortedRun();
		const again = portedFloor(seed, depth);
		assert.deepEqual([...again.paint.map], [...floor.paint.map], `${label}: regenerates identically`);
		assert.deepEqual(again.impQuest?.alternative, quest.alternative, `${label}: alternative is deterministic`);
		resetPortedRun();
		for (let d = 16; d <= 19; d++) portedFloor(seed, d);
	}
	assert.equal(holders.length, 1, `seed ${seed}: exactly one City floor holds the Imp room (got ${holders.join(',')})`);
}

assert.ok(seenDepth.has(17) || seenDepth.has(18) || seenDepth.has(19), 'at least one depth rolled across the seeds');
console.log(`Imp quest room checks passed (${seeds.length} seeds; spawn depths ${[...seenDepth].sort().join(',')}).`);
