/**
 * `VaultEnemyCenterRoom`, `VaultRingRoom`, `VaultRingsRoom`, `VaultLongRoom` and
 * `VaultSimpleEnemyTreasureRoom` `.paint()` (tag `v3.3.8`; ROADMAP R058f): the rooms patrolled by a `VaultRat`.
 *
 * Deliberate divergences (CLAUDE.md "iso is no longer the goal"; `PORT_COVERAGE` rows):
 * - `VaultEnemyCenterRoom`/`VaultRingRoom` place the rat with `do { pos = ... } while (level.solid[pos])`.
 *   `Level.solid[]` is filled by `buildFlagMaps()` only *after* `build()` returns (`Level.create()`), and
 *   `setSize()` allocates it all-false, so in Java the loop body runs exactly once and `VaultRingRoom`'s rat can be
 *   placed inside the inner wall block. These painters test the painted terrain instead (`isSolidCell`) and re-roll,
 *   which only differs from Java when Java would have embedded the rat in a wall.
 * - `VaultRingsRoom`'s nine hard-coded patrol waypoints (offsets 1/5/9 from the corner) fit an 11x11 room, but the
 *   room is only LARGE (10-14), so for other sizes some waypoints fall on a wall block or the outer wall. Java
 *   keeps them; here they are dropped after the (draw-identical) shuffle, so the rat is never sent to a wall.
 * - `VaultSimpleEnemyTreasureRoom` places the rat and chest relative to `right`/`bottom` in three of its four layouts but
 *   draws the 6x6 chamber from `left`/`top`; that only lines up in an 11x11 room, while the room is LARGE (10-14), so
 *   in other sizes Java leaves the chest in the open floor outside its chamber. Here every position is `left`/`top`
 *   relative (the 11x11 values), so the chest and rat always stand in the chamber; 11x11 rooms are unchanged.
 */
import { DoorType } from '../../../room';
import { Terrain, drawLine, fillXY } from '../../../paintLevel';
import { SpdRandom } from '../../../../spdRng';
import { randomWeapon } from '../../../../items/generator';
import {
	VaultPaintLevel, type VaultRatSpec, type VaultRoomLike, connectedDoors, dropPrizeItem, dropVaultWeaponChest,
	fillAll, fillInset, isSolidCell,
} from './vaultTypes';

/** `VaultEnemyCenterRoom.paint()`: nested rings of walls and floor joined by four lanes; one wandering rat at the centre. */
export function paintVaultEnemyCenterRoom(level: VaultPaintLevel, room: VaultRoomLike): void {
	fillAll(level, room, Terrain.WALL);
	fillInset(level, room, 1, Terrain.EMPTY);

	fillInset(level, room, 2, Terrain.WALL);
	fillInset(level, room, 3, Terrain.EMPTY);
	drawLine(level, { x: room.left + 1, y: room.top + 3 }, { x: room.right - 1, y: room.top + 3 }, Terrain.EMPTY);
	drawLine(level, { x: room.left + 1, y: room.bottom - 3 }, { x: room.right - 1, y: room.bottom - 3 }, Terrain.EMPTY);
	drawLine(level, { x: room.left + 3, y: room.top + 1 }, { x: room.left + 3, y: room.bottom - 1 }, Terrain.EMPTY);
	drawLine(level, { x: room.right - 3, y: room.top + 1 }, { x: room.right - 3, y: room.bottom - 1 }, Terrain.EMPTY);

	for (const door of connectedDoors(room)) door.set(DoorType.REGULAR);

	let pos: number;
	do {
		pos = level.pointToCell(room.center());
	} while (isSolidCell(level, pos));
	level.vaultMobs.push({ kind: 'vaultRat', pos, wandering: true });
}

/** `VaultRingRoom.paint()`: a 3-wide loop around a solid core; the rat patrols the four loop corners in a random
 *  direction (`Random.Int(2)`), starting from a random waypoint (`Random.Int(4)`). */
export function paintVaultRingRoom(level: VaultPaintLevel, room: VaultRoomLike): void {
	fillAll(level, room, Terrain.WALL);
	fillInset(level, room, 1, Terrain.EMPTY);

	fillInset(level, room, 4, Terrain.WALL);

	for (const door of connectedDoors(room)) door.set(DoorType.REGULAR);

	let pos: number;
	do {
		pos = level.pointToCell(room.random(1));
	} while (isSolidCell(level, pos));

	const c = (x: number, y: number) => level.pointToCell({ x, y });
	let wanderPositions: number[];
	if (SpdRandom.int(2) === 0) {
		wanderPositions = [
			c(room.left + 2, room.top + 2), c(room.right - 2, room.top + 2),
			c(room.right - 2, room.bottom - 2), c(room.left + 2, room.bottom - 2),
		];
	} else {
		wanderPositions = [
			c(room.left + 2, room.bottom - 2), c(room.right - 2, room.bottom - 2),
			c(room.right - 2, room.top + 2), c(room.left + 2, room.top + 2),
		];
	}
	const wanderPosIdx = SpdRandom.int(4);
	level.vaultMobs.push({ kind: 'vaultRat', pos, wandering: true, wanderPositions, wanderPosIdx });
}

/** `VaultRingsRoom.paint()`: four 3x3 pillars; the rat patrols nine waypoints in a `Random.shuffle(int[])` order. */
export function paintVaultRingsRoom(level: VaultPaintLevel, room: VaultRoomLike): void {
	fillAll(level, room, Terrain.WALL);
	fillInset(level, room, 1, Terrain.EMPTY);

	fillXY(level, room.left + 2, room.top + 2, 3, 3, Terrain.WALL);
	fillXY(level, room.right - 4, room.top + 2, 3, 3, Terrain.WALL);
	fillXY(level, room.left + 2, room.bottom - 4, 3, 3, Terrain.WALL);
	fillXY(level, room.right - 4, room.bottom - 4, 3, 3, Terrain.WALL);

	for (const door of connectedDoors(room)) door.set(DoorType.REGULAR);

	let pos: number;
	do {
		pos = level.pointToCell(room.random(1));
	} while (level.map[pos] === Terrain.WALL);

	const waypoints: number[] = [];
	for (const dx of [1, 5, 9]) for (const dy of [1, 5, 9]) waypoints.push(level.pointToCell({ x: room.left + dx, y: room.top + dy }));
	SpdRandom.shuffleArrayForward(waypoints);
	const wanderPositions = waypoints.filter((cell) => !isSolidCell(level, cell));
	level.vaultMobs.push({ kind: 'vaultRat', pos, wandering: true, wanderPositions });
}

/** `VaultLongRoom`'s per-instance `wide` flag decides 21x11 vs 11x21 (see `vaultLongDimensions`). */
export function paintVaultLongRoom(level: VaultPaintLevel, room: VaultRoomLike, wide: boolean): void {
	fillAll(level, room, Terrain.WALL);
	fillInset(level, room, 1, Terrain.EMPTY);

	fillInset(level, room, 4, Terrain.WALL);

	if (wide) {
		fillXY(level, room.left + 8, room.top + 4, room.width() - 16, room.height() - 8, Terrain.EMPTY);
	} else {
		fillXY(level, room.left + 4, room.top + 8, room.width() - 8, room.height() - 16, Terrain.EMPTY);
	}

	const c = room.center();
	dropPrizeItem(level, level.pointToCell(c));

	const randomWander = (): number => {
		let pos: number;
		do {
			pos = level.pointToCell(room.random(1));
		} while (level.map[pos] === Terrain.WALL);
		return pos;
	};
	const rat: VaultRatSpec = { kind: 'vaultRat', pos: randomWander(), wandering: true };
	rat.wanderPositions = [];
	for (let i = 0; i < 18; i++) rat.wanderPositions.push(randomWander());
	level.vaultMobs.push(rat);

	for (const door of connectedDoors(room)) door.set(DoorType.REGULAR);
}

/** `VaultSimpleEnemyTreasureRoom.paint()`: one of four mirrored 6x6 walled chambers (`Random.Int(4)`) holding a
 *  sleeping rat and a `Generator.randomWeapon(true)` chest; the leading draws are the layout, then the weapon. */
export function paintVaultSimpleEnemyTreasureRoom(level: VaultPaintLevel, room: VaultRoomLike): void {
	fillAll(level, room, Terrain.WALL);
	fillInset(level, room, 1, Terrain.EMPTY);

	const { left, top, right, bottom } = room;
	const cell = (x: number, y: number) => level.pointToCell({ x, y });
	let ratPos = 0;
	let treasurePos = 0;
	switch (SpdRandom.int(4)) {
		case 0:
			fillXY(level, left + 2, top + 2, 6, 6, Terrain.WALL);
			fillXY(level, left + 3, top + 3, 4, 4, Terrain.EMPTY_SP);
			fillXY(level, left + 4, top + 7, 2, 1, Terrain.EMPTY_SP);
			fillXY(level, left + 7, top + 4, 1, 2, Terrain.EMPTY_SP);
			ratPos = cell(left + 4, top + 4);
			treasurePos = cell(left + 3, top + 3);
			break;
		case 1:
			fillXY(level, left + 3, top + 2, 6, 6, Terrain.WALL);
			fillXY(level, left + 4, top + 3, 4, 4, Terrain.EMPTY_SP);
			fillXY(level, left + 5, top + 7, 2, 1, Terrain.EMPTY_SP);
			fillXY(level, left + 3, top + 4, 1, 2, Terrain.EMPTY_SP);
			ratPos = cell(left + 6, top + 4);
			treasurePos = cell(left + 7, top + 3);
			break;
		case 2:
			fillXY(level, left + 3, top + 3, 6, 6, Terrain.WALL);
			fillXY(level, left + 4, top + 4, 4, 4, Terrain.EMPTY_SP);
			fillXY(level, left + 5, top + 3, 2, 1, Terrain.EMPTY_SP);
			fillXY(level, left + 3, top + 5, 1, 2, Terrain.EMPTY_SP);
			ratPos = cell(left + 6, top + 6);
			treasurePos = cell(left + 7, top + 7);
			break;
		default:
			fillXY(level, left + 2, top + 3, 6, 6, Terrain.WALL);
			fillXY(level, left + 3, top + 4, 4, 4, Terrain.EMPTY_SP);
			fillXY(level, left + 4, top + 3, 2, 1, Terrain.EMPTY_SP);
			fillXY(level, left + 7, top + 5, 1, 2, Terrain.EMPTY_SP);
			ratPos = cell(left + 4, top + 6);
			treasurePos = cell(left + 3, top + 7);
			break;
	}

	dropVaultWeaponChest(level, randomWeapon(undefined, true), treasurePos);

	for (const door of connectedDoors(room)) door.set(DoorType.REGULAR);

	level.vaultMobs.push({ kind: 'vaultRat', pos: ratPos });
}
