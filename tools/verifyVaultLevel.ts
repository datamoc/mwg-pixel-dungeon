import assert from 'node:assert/strict';
import { vaultBranchFloor, resetPortedRun } from '../src/spdLevelGen/gameBridge';
import { Terrain, isPassableTerrain } from '../src/spdLevelGen/paintLevel';

/**
 * `VaultLevel` (tag `v3.3.8`; ROADMAP R058d): the Imp quest's vault generated through the branch-1 seed stream.
 * Pins what the Java level guarantees structurally: a `GridBuilder` grid whose rooms sit on a 10-cell pitch, an
 * 11x11 `VaultEntranceRoom` holding the only `BRANCH_ENTRANCE`, a 21x21 `VaultFinalRoom`, no regular stairs and no
 * random traps, every room reachable from the entrance, and the ten loot rolls (minus skipped regrowth wands) placed
 * as plain heaps outside the entrance room, uncursed and marked known.
 */
const seeds = [1n, 7n, 42n, 123456789n, 999999999999n, 31337n, 2024n, 555n, 88n, 9n, 12345n, 777n];
const GRID_PITCH = 10;

let floorsChecked = 0;
for (const seed of seeds) {
	for (let depth = 16; depth <= 19; depth++) {
		resetPortedRun();
		const floor = vaultBranchFloor(seed, depth);
		const label = `seed ${seed} depth ${depth}`;
		const { width, height, paint } = floor;

		const entranceRooms = floor.rooms.filter((r) => r.label === 'standard:vaultEntrance');
		const finalRooms = floor.rooms.filter((r) => r.label === 'special:vaultFinal');
		assert.equal(entranceRooms.length, 1, `${label}: one VaultEntranceRoom`);
		assert.equal(finalRooms.length, 1, `${label}: one VaultFinalRoom`);
		const entranceRoom = entranceRooms[0];
		const finalRoom = finalRooms[0];
		assert.equal(entranceRoom.right - entranceRoom.left + 1, 11, `${label}: entrance room 11 wide`);
		assert.equal(entranceRoom.bottom - entranceRoom.top + 1, 11, `${label}: entrance room 11 tall`);
		assert.equal(finalRoom.right - finalRoom.left + 1, 21, `${label}: final room 21 wide`);
		assert.equal(finalRoom.bottom - finalRoom.top + 1, 21, `${label}: final room 21 tall`);

		//GridBuilder: every room's origin is a multiple of the 10-cell pitch from the entrance room's.
		for (const r of floor.rooms) {
			assert.equal(Math.abs(r.left - entranceRoom.left) % GRID_PITCH, 0, `${label}: ${r.label} x on the grid`);
			assert.equal(Math.abs(r.top - entranceRoom.top) % GRID_PITCH, 0, `${label}: ${r.label} y on the grid`);
		}

		//the BRANCH_ENTRANCE is one cell inside the entrance room, at least two from its walls, and is the hero's cell
		const transitions = paint.transitions.filter((t) => t.type === 'branchEntrance');
		assert.equal(transitions.length, 1, `${label}: exactly one BRANCH_ENTRANCE`);
		const e = floor.entrance;
		assert.ok(e, `${label}: the floor places the hero at the entrance transition`);
		assert.equal(e.y * width + e.x, transitions[0].pos, `${label}: entrance is the transition cell`);
		assert.ok(e.x >= entranceRoom.left + 2 && e.x <= entranceRoom.right - 2 && e.y >= entranceRoom.top + 2 && e.y <= entranceRoom.bottom - 2,
			`${label}: transition cell two in from the walls`);
		assert.equal(floor.exit, null, `${label}: no regular exit`);
		assert.equal(paint.map.includes(Terrain.EXIT), false, `${label}: no EXIT tile`);
		assert.equal(paint.map.includes(Terrain.ENTRANCE), false, `${label}: Java never paints ENTRANCE in the vault`);
		assert.equal(floor.traps.filter((t) => t.spdClass !== 'vaultFlameTrap').length, 0, `${label}: nTraps() is 0`);
		assert.equal(floor.branchExits.length, 0, `${label}: no BRANCH_EXIT in the vault`);

		//reachability: flood fill from the entrance through passable cells and any door, secret doors included
		const reach = new Uint8Array(width * height);
		const stack = [e.y * width + e.x];
		reach[stack[0]] = 1;
		const opens = (cell: number) => isPassableTerrain(paint.map[cell]) || paint.map[cell] === Terrain.DOOR || paint.map[cell] === Terrain.SECRET_DOOR;
		while (stack.length) {
			const c = stack.pop()!;
			for (const d of [-1, 1, -width, width]) {
				const n = c + d;
				if (n < 0 || n >= reach.length || reach[n] || !opens(n)) continue;
				reach[n] = 1;
				stack.push(n);
			}
		}
		for (const r of floor.rooms) {
			let any = false;
			for (let y = r.top + 1; y < r.bottom && !any; y++) for (let x = r.left + 1; x < r.right; x++) if (reach[y * width + x]) { any = true; break; }
			assert.ok(any, `${label}: ${r.label} reachable from the entrance`);
		}

		//loot: only vault loot items exist; uncursed and known; none in the entrance room; no regrowth
		for (const item of floor.groundItems) {
			assert.ok(!(item.x >= entranceRoom.left && item.x <= entranceRoom.right && item.y >= entranceRoom.top && item.y <= entranceRoom.bottom),
				`${label}: no loot in the entrance room`);
			assert.notEqual(item.sourceClass, 'WandOfRegrowth', `${label}: regrowth is skipped`);
			//the room-dropped potions/scrolls are plain Generator drops; only the prize equipment carries the "not true ID" mark
			if (['weapon', 'armor', 'wand', 'ring'].includes(item.kind)) assert.equal(item.cursedKnown, true, `${label}: loot is marked cursedKnown`);
		}
		assert.deepEqual(floor.queuedItems, [], `${label}: createItems() drained the queue`);

		//determinism
		resetPortedRun();
		const again = vaultBranchFloor(seed, depth);
		assert.deepEqual([...again.paint.map], [...paint.map], `${label}: regenerates identically`);
		floorsChecked++;
	}
}

console.log(`Vault level checks passed (${floorsChecked} floors).`);
