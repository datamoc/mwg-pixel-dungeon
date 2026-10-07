/**
 * `VaultEntranceRoom`, `VaultFinalRoom`, `VaultCircleRoom`, `VaultCrossRoom` and `VaultQuadrantsRoom`
 * `.paint()` (tag `v3.3.8`; ROADMAP R058f). See `vaultTypes.ts` for the surface and `vaultRoomMeta.ts` for the
 * rooms' sizing/connection data.
 *
 * Deliberate divergence (CLAUDE.md "iso is no longer the goal"): `VaultCircleRoom` and `VaultCrossRoom` call
 * `center()` twice, once for `Painter.set(center(), PEDESTAL)` and once for `sentry.pos`. `Room.center()` rolls
 * `Random.Int(2)` on every odd `right-left` axis, so on a room with an even width or height Java can put the
 * pedestal and the sentry on two different (adjacent) cells. These painters compute the centre once and use it
 * for both, which costs the second pair of draws; the sentry always stands on its pedestal.
 */
import { DoorType } from '../../../room';
import { Terrain, set } from '../../../paintLevel';
import { SpdRandom } from '../../../../spdRng';
import { VaultPaintLevel, type VaultRoomLike, connectedDoors, drawInsideRoom, fillAll, fillInset, fillMargins } from './vaultTypes';

/** `VaultEntranceRoom.paint()`: a walled shell with an open interior; the branch entrance goes on a random
 *  free cell (`random(2)`, re-rolled while a mob stands there). */
export function paintVaultEntranceRoom(level: VaultPaintLevel, room: VaultRoomLike): void {
	fillAll(level, room, Terrain.WALL);
	fillInset(level, room, 1, Terrain.EMPTY);

	for (const door of connectedDoors(room)) door.set(DoorType.REGULAR);

	let entrance: number;
	do {
		entrance = level.pointToCell(room.random(2));
	} while (level.findMob(entrance) !== undefined);

	level.branchEntrances.push({ pos: entrance, destBranch: 0 });
}

/** `VaultFinalRoom.paint()` (21x21): a `REGION_DECO_ALT` ring, a 2-inset `EMPTY_SP` floor, and 2-long
 *  `EMPTY_SP` approaches in front of each door. */
export function paintVaultFinalRoom(level: VaultPaintLevel, room: VaultRoomLike): void {
	fillAll(level, room, Terrain.WALL);
	fillInset(level, room, 1, Terrain.REGION_DECO_ALT);
	fillInset(level, room, 2, Terrain.EMPTY_SP);

	for (const door of connectedDoors(room)) {
		door.set(DoorType.REGULAR);
		drawInsideRoom(level, room, door, 2, Terrain.EMPTY_SP);
	}
}

/** `VaultCircleRoom.paint()`: a cross-shaped open area around a central `PEDESTAL` holding a `VaultSentry` whose
 *  scan pattern is one of three rolled by `Random.Int(4)` (0: 8 single-cell steps at 90 degrees; 1 and 2: 8
 *  two-cell steps at 45; 3: 6 four-cell steps at 22.5). */
export function paintVaultCircleRoom(level: VaultPaintLevel, room: VaultRoomLike): void {
	fillAll(level, room, Terrain.WALL);
	fillInset(level, room, 2, Terrain.EMPTY);

	fillMargins(level, room, 4, 1, 4, 1, Terrain.EMPTY);
	fillMargins(level, room, 1, 4, 1, 4, Terrain.EMPTY);

	const c = room.center();
	set(level, c.x, c.y, Terrain.PEDESTAL);

	const pos = level.pointToCell(c);
	const w = level.width();
	let scanWidth: number;
	let scanDirs: number[][];

	switch (SpdRandom.int(4)) {
		case 0:
			scanWidth = 90;
			scanDirs = [
				[pos - 1], [pos - 1 - w], [pos - w], [pos + 1 - w],
				[pos + 1], [pos + 1 + w], [pos + w], [pos + w - 1],
			];
			break;
		case 1: case 2:
			scanWidth = 45;
			scanDirs = [
				[pos - 2, pos + 2],
				[pos - 2 - w, pos + 2 + w],
				[pos - 2 - 2 * w, pos + 2 + 2 * w],
				[pos - 1 - 2 * w, pos + 1 + 2 * w],
				[pos - 2 * w, pos + 2 * w],
				[pos + 1 - 2 * w, pos - 1 + 2 * w],
				[pos + 2 - 2 * w, pos - 2 + 2 * w],
				[pos + 2 - w, pos - 2 + w],
			];
			break;
		default:
			scanWidth = 22.5;
			scanDirs = [
				[pos - 3, pos - 3 * w, pos + 3, pos + 3 * w],
				[pos - 3 - 1 * w, pos + 1 - 3 * w, pos + 3 + 1 * w, pos - 1 + 3 * w],
				[pos - 3 - 2 * w, pos + 2 - 3 * w, pos + 3 + 2 * w, pos - 2 + 3 * w],
				[pos - 3 - 3 * w, pos + 3 - 3 * w, pos + 3 + 3 * w, pos - 3 + 3 * w],
				[pos - 2 - 3 * w, pos + 3 - 2 * w, pos + 2 + 3 * w, pos - 3 + 2 * w],
				[pos - 1 - 3 * w, pos + 3 - 1 * w, pos + 1 + 3 * w, pos - 3 + 1 * w],
			];
			break;
	}

	level.vaultMobs.push({ kind: 'vaultSentry', pos, scanLength: Math.fround(4.49), scanWidth, scanDirs });

	for (const door of connectedDoors(room)) {
		door.set(DoorType.REGULAR);
		drawInsideRoom(level, room, door, 4, Terrain.EMPTY);
	}
}

/** `VaultCrossRoom.paint()`: a plus-shaped corridor pair with a four-direction `VaultSentry` (length 4, 90
 *  degrees, `afterScanCooldown` 2) on the central `PEDESTAL`. */
export function paintVaultCrossRoom(level: VaultPaintLevel, room: VaultRoomLike): void {
	fillAll(level, room, Terrain.WALL);

	fillMargins(level, room, 4, 1, 4, 1, Terrain.EMPTY);
	fillMargins(level, room, 1, 4, 1, 4, Terrain.EMPTY);

	const c = room.center();
	set(level, c.x, c.y, Terrain.PEDESTAL);

	const pos = level.pointToCell(c);
	const w = level.width();
	level.vaultMobs.push({
		kind: 'vaultSentry', pos, scanLength: 4, scanWidth: 90, afterScanCooldown: 2,
		scanDirs: [[pos - 1], [pos - w], [pos + 1], [pos + w]],
	});

	for (const door of connectedDoors(room)) door.set(DoorType.REGULAR);
}

/** `VaultQuadrantsRoom.paint()`: four 3-long wall stubs from the edge midpoints toward a central `STATUE`. Java also
 *  builds an unused `VaultLaser` here (Java's own "TODO 4x laser?" comment, `VaultQuadrantsRoom.paint()` v3.3.8);
 *  it is never added to the level and makes no draws. */
export function paintVaultQuadrantsRoom(level: VaultPaintLevel, room: VaultRoomLike): void {
	fillAll(level, room, Terrain.WALL);
	fillInset(level, room, 1, Terrain.EMPTY);

	const c = room.center();
	drawInsideRoom(level, room, { x: room.left, y: c.y }, 3, Terrain.WALL);
	drawInsideRoom(level, room, { x: room.right, y: c.y }, 3, Terrain.WALL);
	drawInsideRoom(level, room, { x: c.x, y: room.top }, 3, Terrain.WALL);
	drawInsideRoom(level, room, { x: c.x, y: room.bottom }, 3, Terrain.WALL);

	set(level, c.x, c.y, Terrain.STATUE);

	for (const door of connectedDoors(room)) door.set(DoorType.REGULAR);
}
