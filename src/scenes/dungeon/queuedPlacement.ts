/**
 * Candidate cells for queued levelgen drops (`placeQueuedPortedItem`).
 *
 * `RegularLevel.randomDropCell()` (`levels/RegularLevel.java`, tag `v3.3.8`) shuffles rooms,
 * draws a `StandardRoom` that is **not** the entrance room (`room != roomEntrance`), then a
 * point in it that is passable, not solid, not the `exit()` cell, free of heaps and mobs,
 * accepted by `room.canPlaceItem()`, and not on a trap that destroys items. The live scene
 * cannot draw rooms that way (its floors arrive pre-painted), so this collects every eligible
 * interior cell and lets the caller pick one: same guards, uniform over cells instead of
 * rooms-first, and without Java's `solid`, `Room.canPlaceItem` (only the Imp's shrine is
 * modelled, by label) and item-destroying-trap filters.
 *
 * The entrance room and the entrance cell are both hard-excluded, and that is the fix for a
 * user-reported bug (2026-10-09): queued drops are consumed by `adoptPortedFeatures`, which
 * runs **before** the hero is placed on the arrival cell (`coreSpawnTiles.ts`), so the
 * caller's hero-cell guard still reads the previous floor's position - or `0,0` on a fresh
 * run - and let a leftover queued key (a locked room's `ironKey`) land exactly on the
 * entrance cell, where the hero then spawned, on top of it, on the stairs. Java cannot reach
 * that cell at all: `randomDropCell` skips `roomEntrance` outright. The entrance *cell* is
 * excluded as well as its room because the two are identified independently here (see
 * `isEntranceRoomCell` below), and neither may ever be the answer.
 *
 * `room.left <= 1 || room.top <= 1` is kept from the original implementation: it drops any
 * room anchored at the map's top/left edge. Java has no such rule, so it only shrinks the
 * candidate set - it can never add a cell Java would refuse.
 */
export interface QueuedPlacementRoom {
	left: number;
	top: number;
	right: number;
	bottom: number;
	label?: string;
}

export interface QueuedPlacementCell {
	x: number;
	y: number;
}

/** `Room.isEntrance()` as the live scene can see it (`src/spdLevelGen/room.ts`): the label
 *  projection of `kind === 'entrance'` (`roomLabel()` in `gameBridge.ts` writes
 *  `entrance:plain`, since that kind carries no sub-kind), the two `StandardRoom` subclasses
 *  that also answer true (`standard:mineEntrance`, `standard:vaultEntrance`), or - when the
 *  floor never painted an `ENTRANCE` tile to project a label onto - whichever room rect holds
 *  the cell the hero arrives on, which is what `RegularLevel.roomEntrance` denotes. */
function isEntranceRoomCell(room: QueuedPlacementRoom, entrance: QueuedPlacementCell | null): boolean {
	if (room.label === 'standard:mineEntrance' || room.label === 'standard:vaultEntrance') return true;
	if (room.label !== undefined && room.label.startsWith('entrance:')) return true;
	if (entrance === null) return false;
	return entrance.x >= room.left && entrance.x <= room.right
		&& entrance.y >= room.top && entrance.y <= room.bottom;
}

export function queuedItemCells(
	rooms: QueuedPlacementRoom[],
	isPassable: (x: number, y: number) => boolean,
	isBlocked: (x: number, y: number) => boolean,
	entrance: QueuedPlacementCell | null,
	exit: QueuedPlacementCell | null,
	hero: QueuedPlacementCell,
): QueuedPlacementCell[] {
	return eligibleCells(rooms, isPassable, isBlocked, entrance, exit, hero, true);
}

/**
 * Candidate cells for `GameScene`'s fallen-item landing (`landFallenItems` in `coreSpawnTiles.ts`).
 *
 * Java lands every item that fell to a chasm on the depth below at `GameScene.java:564`:
 * `Dungeon.level.randomRespawnCell(null)`, which draws a room that is **not** the entrance room
 * (`RegularLevel.java:330`) and refuses `exit()`, an occupied cell and anything outside Java's
 * `passable[]` - which is false on `CHASM` (`Terrain.CHASM = AVOID|PIT`), so a fallen heap can
 * never be re-dropped onto another chasm. Both of those are the caller's `isPassable`/
 * `isBlocked` answers here, because this port's coarse terrain kind reads a chasm cell as
 * `floor` (see `spdLevelGen/gameBridge.ts`), so the chasm refusal has to be spelled out.
 *
 * Same walk as `queuedItemCells` minus that function's `left <= 1 || top <= 1` pre-filter: the
 * pre-filter belongs to the queued-drop path and would needlessly starve this one (an empty
 * candidate set here means falling back to a non-entrance-room cell, see `landFallenItems`).
 */
export function fallenItemCells(
	rooms: QueuedPlacementRoom[],
	isPassable: (x: number, y: number) => boolean,
	isBlocked: (x: number, y: number) => boolean,
	entrance: QueuedPlacementCell | null,
	exit: QueuedPlacementCell | null,
	hero: QueuedPlacementCell,
): QueuedPlacementCell[] {
	return eligibleCells(rooms, isPassable, isBlocked, entrance, exit, hero, false);
}

/** The room/cell walk both placement paths above share; `dropEdgeAnchored` keeps the queued path's
 *  historical `left <= 1 || top <= 1` pre-filter (documented in `queuedItemCells`'s header). */
function eligibleCells(
	rooms: QueuedPlacementRoom[],
	isPassable: (x: number, y: number) => boolean,
	isBlocked: (x: number, y: number) => boolean,
	entrance: QueuedPlacementCell | null,
	exit: QueuedPlacementCell | null,
	hero: QueuedPlacementCell,
	dropEdgeAnchored: boolean,
): QueuedPlacementCell[] {
	const candidates: QueuedPlacementCell[] = [];
	for (const room of rooms) {
		if (dropEdgeAnchored && (room.left <= 1 || room.top <= 1)) continue;
		//`AmbitiousImpRoom.canPlaceItem()`/`canPlaceCharacter()` are false.
		if (room.label === 'special:ambitiousImp') continue;
		//Java's `randomDropCell`/`randomRespawnCell` never draw the entrance room.
		if (isEntranceRoomCell(room, entrance)) continue;
		for (let y = room.top + 1; y < room.bottom; y++) for (let x = room.left + 1; x < room.right; x++) {
			if (!isPassable(x, y) || isBlocked(x, y)) continue;
			if (hero.x === x && hero.y === y) continue;
			if (exit !== null && exit.x === x && exit.y === y) continue;
			//Java never tests this cell because it never leaves `roomEntrance`; here the two
			//rules are independent, so the arrival cell itself is refused outright too.
			if (entrance !== null && entrance.x === x && entrance.y === y) continue;
			candidates.push({ x, y });
		}
	}
	return candidates;
}
