import assert from 'node:assert/strict';
import { fallenItemCells, queuedItemCells, type QueuedPlacementRoom } from '../src/scenes/dungeon/queuedPlacement';

/**
 * Queued levelgen drops (`RegularLevel.randomDropCell()`, tag `v3.3.8`): the live
 * scene must never place a leftover queued item (a locked room's `ironKey`) in the
 * entrance room or on the entrance cell - the hero spawns there afterwards, and a
 * 2026-10-09 run opened with a key under the hero on the stairs.
 */
const key = (x: number, y: number): string => `${x},${y}`;

// A floor shaped like the report: an entrance room holding the entrance cell, one
// ordinary room, an exit cell and the hero elsewhere.
const rooms: QueuedPlacementRoom[] = [
	{ left: 2, top: 2, right: 8, bottom: 8, label: 'entrance:plain' },
	{ left: 12, top: 2, right: 18, bottom: 8, label: 'standard:pool' },
];
const entrance = { x: 5, y: 5 };
const exit = { x: 15, y: 5 };
const hero = { x: 20, y: 20 };
const passable = (): boolean => true;
const free = (): boolean => false;

const cells = queuedItemCells(rooms, passable, free, entrance, exit, hero);
const set = new Set(cells.map((c) => key(c.x, c.y)));

// The whole entrance room is off-limits (Java skips `roomEntrance`, not just its cell).
for (let y = 3; y < 8; y++) for (let x = 3; x < 8; x++) {
	assert.ok(!set.has(key(x, y)), `entrance-room cell (${x},${y}) is never a candidate`);
}
assert.ok(!set.has(key(entrance.x, entrance.y)), 'the entrance cell itself is never a candidate');
assert.ok(!set.has(key(exit.x, exit.y)), 'the exit cell is never a candidate');
// Ordinary room interiors stay eligible, so keys remain playable.
assert.ok(set.has(key(13, 3)), 'an ordinary room cell stays a candidate');
assert.ok(cells.length > 0, 'candidates remain once the entrance room is skipped');

// Blocked cells (a creature or an existing heap) stay excluded alongside the hero cell.
const blocked = (x: number, y: number): boolean => x === 13 && y === 3;
const cells2 = queuedItemCells(rooms, passable, blocked, entrance, exit, { x: 13, y: 4 });
const set2 = new Set(cells2.map((c) => key(c.x, c.y)));
assert.ok(!set2.has(key(13, 3)), 'a heap/mob cell is never a candidate');
assert.ok(!set2.has(key(13, 4)), 'the hero cell is never a candidate');
assert.ok(set2.has(key(14, 4)), 'a free ordinary cell stays a candidate');

// Null stairs/entrance (branch floors): only the room rule still applies.
const cells3 = queuedItemCells(rooms, passable, free, null, null, hero);
assert.ok(cells3.every((c) => c.x < 3 || c.x > 7 || c.y < 3 || c.y > 7),
	'without an entrance cell the entrance room is still skipped whole');

// A generic floor carries no room labels: the room holding the arrival cell is the one
// skipped, and the arrival cell is refused even though the hero stands elsewhere (queued
// drops are consumed before the hero is placed, so the hero cell is the *old* position).
const bare = rooms.map(({ left, top, right, bottom }) => ({ left, top, right, bottom }));
const cells4 = queuedItemCells(bare, passable, free, entrance, exit, { x: 14, y: 6 });
const set4 = new Set(cells4.map((c) => key(c.x, c.y)));
assert.ok(!set4.has(key(entrance.x, entrance.y)), 'label-less floors still refuse the arrival cell');
assert.ok(cells4.every((c) => c.x > 8), 'label-less floors still skip the whole arrival room');
assert.ok(set4.has(key(14, 4)), 'label-less floors keep their ordinary room cells');

console.log(`queued placement: ${cells.length} candidates, entrance room and stairs excluded`);

// --- `fallenItemCells`: where `landFallenItems` may put an item that fell with the hero onto
// this depth. Java lands those at `GameScene.java:564` via `randomRespawnCell(null)`, which
// never draws the entrance room (`RegularLevel.java:330`), refuses `exit()` and any cell
// outside `passable[]` (false on `CHASM`). A 2026-10-09 run dropped keys and gold next to the
// hero inside the entrance room instead - this pins the whole rule.
const fallenRooms: QueuedPlacementRoom[] = [
	{ left: 2, top: 2, right: 8, bottom: 8, label: 'entrance:plain' }, // entrance room: interior x/y 3..7
	{ left: 12, top: 2, right: 18, bottom: 8, label: 'standard:pool' }, // interior x/y 13..17, 3..7
];
const fEntrance = { x: 5, y: 5 };
const fExit = { x: 15, y: 5 };
const fHero = { x: 4, y: 4 }; // hero stands *inside* the entrance room (the reported case)
const fallen = fallenItemCells(fallenRooms, passable, free, fEntrance, fExit, fHero);
const fallenSet = new Set(fallen.map((c) => key(c.x, c.y)));
for (let y = 3; y < 8; y++) for (let x = 3; x < 8; x++) {
	assert.ok(!fallenSet.has(key(x, y)), `fallen item never lands in the entrance room (${x},${y})`);
}
assert.ok(!fallenSet.has(key(fExit.x, fExit.y)), 'fallen item never lands on the exit cell');
assert.ok(!fallenSet.has(key(fHero.x, fHero.y)), 'fallen item never lands on the hero');
assert.ok(fallenSet.has(key(13, 3)), 'an ordinary room cell stays available for fallen items');
assert.ok(fallen.length > 0, 'fallen candidates remain once the entrance room is skipped');

// The hero's own cell is refused even when the hero stands outside the entrance room.
const fallenHeroElsewhere = fallenItemCells(fallenRooms, passable, free, fEntrance, fExit, { x: 14, y: 4 });
assert.ok(!fallenHeroElsewhere.some((c) => c.x === 14 && c.y === 4), 'fallen item never lands on the hero');

// The Imp's shrine (depth 20) never takes a fallen item, like Java's `canPlaceItem()`.
const impShrine: QueuedPlacementRoom = { left: 12, top: 12, right: 18, bottom: 18, label: 'special:ambitiousImp' };
const withImp = fallenItemCells([...fallenRooms, impShrine], passable, free, fEntrance, fExit, { x: 20, y: 20 });
assert.ok(withImp.every((c) => c.x < 12 || c.x > 18 || c.y < 12 || c.y > 18), 'the Imp shrine room never takes a fallen item');

// Unlike the queued path, `fallenItemCells` keeps rooms anchored at the map's top/left edge:
// that pre-filter would starve a landing choice for no Java-side reason.
const edgeRooms: QueuedPlacementRoom[] = [{ left: 1, top: 1, right: 6, bottom: 6, label: 'standard:pool' }];
const edgeQueued = queuedItemCells(edgeRooms, passable, free, null, null, { x: 20, y: 20 });
const edgeFallen = fallenItemCells(edgeRooms, passable, free, null, null, { x: 20, y: 20 });
assert.equal(edgeQueued.length, 0, 'the queued path keeps its left/top edge pre-filter');
assert.ok(edgeFallen.some((c) => c.x === 2 && c.y === 2), 'the fallen path does not apply that pre-filter');

// Blocked cells (an existing heap, a mob) and unpassable ones (a chasm, which this port reads
// as `floor` otherwise) are refused on the fallen path too.
const fallenBlocked = fallenItemCells(fallenRooms, passable, (x, y) => x === 13 && y === 3, fEntrance, fExit, fHero);
assert.ok(!fallenBlocked.some((c) => c.x === 13 && c.y === 3), 'a heap/mob cell is never a fallen landing');
const fallenChasm = fallenItemCells(fallenRooms, (x, y) => !(x === 13 && y === 3), free, fEntrance, fExit, fHero);
assert.ok(!fallenChasm.some((c) => c.x === 13 && c.y === 3), 'an unpassable (chasm) cell is never a fallen landing');

console.log(`fallen items: ${fallen.length} candidates, entrance room, exit, hero and shrine excluded`);
