// tools/verifyQueuedPlacement.ts
import assert from "node:assert/strict";

// src/scenes/dungeon/queuedPlacement.ts
function isEntranceRoomCell(room, entrance2) {
  if (room.label === "standard:mineEntrance" || room.label === "standard:vaultEntrance") return true;
  if (room.label !== void 0 && room.label.startsWith("entrance:")) return true;
  if (entrance2 === null) return false;
  return entrance2.x >= room.left && entrance2.x <= room.right && entrance2.y >= room.top && entrance2.y <= room.bottom;
}
function queuedItemCells(rooms2, isPassable, isBlocked, entrance2, exit2, hero2) {
  return eligibleCells(rooms2, isPassable, isBlocked, entrance2, exit2, hero2, true);
}
function fallenItemCells(rooms2, isPassable, isBlocked, entrance2, exit2, hero2) {
  return eligibleCells(rooms2, isPassable, isBlocked, entrance2, exit2, hero2, false);
}
function eligibleCells(rooms2, isPassable, isBlocked, entrance2, exit2, hero2, dropEdgeAnchored) {
  const candidates = [];
  for (const room of rooms2) {
    if (dropEdgeAnchored && (room.left <= 1 || room.top <= 1)) continue;
    if (room.label === "special:ambitiousImp") continue;
    if (isEntranceRoomCell(room, entrance2)) continue;
    for (let y = room.top + 1; y < room.bottom; y++) for (let x = room.left + 1; x < room.right; x++) {
      if (!isPassable(x, y) || isBlocked(x, y)) continue;
      if (hero2.x === x && hero2.y === y) continue;
      if (exit2 !== null && exit2.x === x && exit2.y === y) continue;
      if (entrance2 !== null && entrance2.x === x && entrance2.y === y) continue;
      candidates.push({ x, y });
    }
  }
  return candidates;
}

// tools/verifyQueuedPlacement.ts
var key = (x, y) => `${x},${y}`;
var rooms = [
  { left: 2, top: 2, right: 8, bottom: 8, label: "entrance:plain" },
  { left: 12, top: 2, right: 18, bottom: 8, label: "standard:pool" }
];
var entrance = { x: 5, y: 5 };
var exit = { x: 15, y: 5 };
var hero = { x: 20, y: 20 };
var passable = () => true;
var free = () => false;
var cells = queuedItemCells(rooms, passable, free, entrance, exit, hero);
var set = new Set(cells.map((c) => key(c.x, c.y)));
for (let y = 3; y < 8; y++) for (let x = 3; x < 8; x++) {
  assert.ok(!set.has(key(x, y)), `entrance-room cell (${x},${y}) is never a candidate`);
}
assert.ok(!set.has(key(entrance.x, entrance.y)), "the entrance cell itself is never a candidate");
assert.ok(!set.has(key(exit.x, exit.y)), "the exit cell is never a candidate");
assert.ok(set.has(key(13, 3)), "an ordinary room cell stays a candidate");
assert.ok(cells.length > 0, "candidates remain once the entrance room is skipped");
var blocked = (x, y) => x === 13 && y === 3;
var cells2 = queuedItemCells(rooms, passable, blocked, entrance, exit, { x: 13, y: 4 });
var set2 = new Set(cells2.map((c) => key(c.x, c.y)));
assert.ok(!set2.has(key(13, 3)), "a heap/mob cell is never a candidate");
assert.ok(!set2.has(key(13, 4)), "the hero cell is never a candidate");
assert.ok(set2.has(key(14, 4)), "a free ordinary cell stays a candidate");
var cells3 = queuedItemCells(rooms, passable, free, null, null, hero);
assert.ok(
  cells3.every((c) => c.x < 3 || c.x > 7 || c.y < 3 || c.y > 7),
  "without an entrance cell the entrance room is still skipped whole"
);
var bare = rooms.map(({ left, top, right, bottom }) => ({ left, top, right, bottom }));
var cells4 = queuedItemCells(bare, passable, free, entrance, exit, { x: 14, y: 6 });
var set4 = new Set(cells4.map((c) => key(c.x, c.y)));
assert.ok(!set4.has(key(entrance.x, entrance.y)), "label-less floors still refuse the arrival cell");
assert.ok(cells4.every((c) => c.x > 8), "label-less floors still skip the whole arrival room");
assert.ok(set4.has(key(14, 4)), "label-less floors keep their ordinary room cells");
console.log(`queued placement: ${cells.length} candidates, entrance room and stairs excluded`);
var fallenRooms = [
  { left: 2, top: 2, right: 8, bottom: 8, label: "entrance:plain" },
  // entrance room: interior x/y 3..7
  { left: 12, top: 2, right: 18, bottom: 8, label: "standard:pool" }
  // interior x/y 13..17, 3..7
];
var fEntrance = { x: 5, y: 5 };
var fExit = { x: 15, y: 5 };
var fHero = { x: 4, y: 4 };
var fallen = fallenItemCells(fallenRooms, passable, free, fEntrance, fExit, fHero);
var fallenSet = new Set(fallen.map((c) => key(c.x, c.y)));
for (let y = 3; y < 8; y++) for (let x = 3; x < 8; x++) {
  assert.ok(!fallenSet.has(key(x, y)), `fallen item never lands in the entrance room (${x},${y})`);
}
assert.ok(!fallenSet.has(key(fExit.x, fExit.y)), "fallen item never lands on the exit cell");
assert.ok(!fallenSet.has(key(fHero.x, fHero.y)), "fallen item never lands on the hero");
assert.ok(fallenSet.has(key(13, 3)), "an ordinary room cell stays available for fallen items");
assert.ok(fallen.length > 0, "fallen candidates remain once the entrance room is skipped");
var fallenHeroElsewhere = fallenItemCells(fallenRooms, passable, free, fEntrance, fExit, { x: 14, y: 4 });
assert.ok(!fallenHeroElsewhere.some((c) => c.x === 14 && c.y === 4), "fallen item never lands on the hero");
var impShrine = { left: 12, top: 12, right: 18, bottom: 18, label: "special:ambitiousImp" };
var withImp = fallenItemCells([...fallenRooms, impShrine], passable, free, fEntrance, fExit, { x: 20, y: 20 });
assert.ok(withImp.every((c) => c.x < 12 || c.x > 18 || c.y < 12 || c.y > 18), "the Imp shrine room never takes a fallen item");
var edgeRooms = [{ left: 1, top: 1, right: 6, bottom: 6, label: "standard:pool" }];
var edgeQueued = queuedItemCells(edgeRooms, passable, free, null, null, { x: 20, y: 20 });
var edgeFallen = fallenItemCells(edgeRooms, passable, free, null, null, { x: 20, y: 20 });
assert.equal(edgeQueued.length, 0, "the queued path keeps its left/top edge pre-filter");
assert.ok(edgeFallen.some((c) => c.x === 2 && c.y === 2), "the fallen path does not apply that pre-filter");
var fallenBlocked = fallenItemCells(fallenRooms, passable, (x, y) => x === 13 && y === 3, fEntrance, fExit, fHero);
assert.ok(!fallenBlocked.some((c) => c.x === 13 && c.y === 3), "a heap/mob cell is never a fallen landing");
var fallenChasm = fallenItemCells(fallenRooms, (x, y) => !(x === 13 && y === 3), free, fEntrance, fExit, fHero);
assert.ok(!fallenChasm.some((c) => c.x === 13 && c.y === 3), "an unpassable (chasm) cell is never a fallen landing");
console.log(`fallen items: ${fallen.length} candidates, entrance room, exit, hero and shrine excluded`);
