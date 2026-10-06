/**
 * The six `VaultTreasureRoom` subclasses' `.paint()` (`levels/rooms/quest/vault/treasure/*`, tag `v3.3.8`;
 * ROADMAP R058f): `VaultBookcaseTreasureRoom`, `VaultFlamePathRoom`, `VaultLaserTreasureRoom`,
 * `VaultManyScansRoom`, `VaultMultipleEnemyTreasureRoom` and `VaultSingleEnemyTreasureRoom`. The abstract base
 * (fixed 11x11, one connection, no merging, no random items, `entrance()` = first door) is `VAULT_ROOM_META` plus
 * `firstDoor()`.
 *
 * Every room is 11x11, so `center()` makes no draws here and the layouts are exact; each ends in the same prize
 * pattern (`Generator.randomUsingDefaults(WEP_Tn)` into a chest, uncursed and "not true ID"; see
 * `dropVaultWeaponChest`), and the draw order inside each painter follows Java's statement order.
 */
import { DoorType } from '../../../room';
import { Terrain, fillEllipse, fillXY, setCell } from '../../../paintLevel';
import { SpdRandom } from '../../../../spdRng';
import { Cat, randomUsingDefaults } from '../../../../items/generator';
import {
	VaultPaintLevel, type VaultRoomLike, drawInsideRoom, dropVaultWeaponChest, fillAll, fillInset, firstDoor, gate,
} from './vaultTypes';

interface Rect { left: number; top: number; right: number; bottom: number }
/** `Rect.getPoints()`: column-major (outer x, inner y), both ends inclusive. */
function rectPoints(r: Rect): { x: number; y: number }[] {
	const pts: { x: number; y: number }[] = [];
	for (let x = r.left; x <= r.right; x++) for (let y = r.top; y <= r.bottom; y++) pts.push({ x, y });
	return pts;
}

/** `VaultBookcaseTreasureRoom.paint()`: a 9x5 (or 5x9) bookcase block with two 3x3 pockets, a pedestal in each:
 *  the `findPrizeItem()` prize (if any) on the near one, a `WEP_T4` chest on the far one, and a queued
 *  `PotionOfLiquidFlame` (`addItemToSpawn`). */
export function paintVaultBookcaseTreasureRoom(level: VaultPaintLevel, room: VaultRoomLike): void {
	const w = level.width();
	fillAll(level, room, Terrain.WALL);

	const entrance = firstDoor(room);
	entrance.set(DoorType.REGULAR);

	let firstItem: number;
	let secondItem: number;

	if (entrance.x === room.left || entrance.x === room.right) {
		const bookTop = gate(room.top + 1, entrance.y - 2, room.bottom - 5);
		fillXY(level, room.left + 1, bookTop, 9, 5, Terrain.BOOKSHELF);
		fillXY(level, room.left + 2, bookTop + 1, 3, 3, Terrain.EMPTY_SP);
		fillXY(level, room.left + 6, bookTop + 1, 3, 3, Terrain.EMPTY_SP);
		if (entrance.x === room.left) {
			firstItem = (room.left + 3) + w * (bookTop + 2);
			secondItem = (room.right - 3) + w * (bookTop + 2);
		} else {
			firstItem = (room.right - 3) + w * (bookTop + 2);
			secondItem = (room.left + 3) + w * (bookTop + 2);
		}
	} else {
		const bookLeft = gate(room.left + 1, entrance.x - 2, room.right - 5);
		fillXY(level, bookLeft, room.top + 1, 5, 9, Terrain.BOOKSHELF);
		fillXY(level, bookLeft + 1, room.top + 2, 3, 3, Terrain.EMPTY_SP);
		fillXY(level, bookLeft + 1, room.top + 6, 3, 3, Terrain.EMPTY_SP);
		if (entrance.y === room.top) {
			firstItem = (bookLeft + 2) + w * (room.top + 3);
			secondItem = (bookLeft + 2) + w * (room.bottom - 3);
		} else {
			firstItem = (bookLeft + 2) + w * (room.bottom - 3);
			secondItem = (bookLeft + 2) + w * (room.top + 3);
		}
	}

	setCell(level, firstItem, Terrain.PEDESTAL);
	setCell(level, secondItem, Terrain.PEDESTAL);

	const prize = level.findPrizeItem();
	if (prize !== null) level.drop(prize, firstItem);

	dropVaultWeaponChest(level, randomUsingDefaults(Cat.WEP_T4), secondItem);

	level.addItemToSpawn('potionOfLiquidFlame');

	drawInsideRoom(level, room, entrance, 2, Terrain.EMPTY_SP);
}

/** Directions the flames of a `VaultFlamePathRoom` group move in (Java's `LEFT/UP/RIGHT/DOWN` = 0..3). */
const FLAME_LEFT = 0, FLAME_UP = 1, FLAME_RIGHT = 2, FLAME_DOWN = 3;

/** `VaultFlamePathRoom.fillGroup()`: one flame lane per row (LEFT/RIGHT) or column (UP/DOWN) of `space`, each with
 *  a distinct `Random.Int(5)` phase offset, the delay growing one per cell along the direction of travel. */
function fillFlameGroup(level: VaultPaintLevel, space: Rect, dir: number): void {
	const w = level.width();
	const priorOffsets: number[] = [];
	const rollOffset = (): number => {
		let ofs: number;
		do { ofs = SpdRandom.int(5); } while (priorOffsets.includes(ofs));
		priorOffsets.push(ofs);
		return ofs;
	};
	if (dir === FLAME_LEFT || dir === FLAME_RIGHT) {
		for (let y = space.top; y <= space.bottom; y++) {
			const ofs = rollOffset();
			let delay = 0;
			if (dir === FLAME_LEFT) for (let x = space.right; x >= space.left; x--) level.setupVaultFlameTrap(x + w * y, delay++ + ofs, 5, 2);
			else for (let x = space.left; x <= space.right; x++) level.setupVaultFlameTrap(x + w * y, delay++ + ofs, 5, 2);
		}
	} else {
		for (let x = space.left; x <= space.right; x++) {
			const ofs = rollOffset();
			let delay = 0;
			if (dir === FLAME_UP) for (let y = space.bottom; y >= space.top; y--) level.setupVaultFlameTrap(x + w * y, delay++ + ofs, 5, 2);
			else for (let y = space.top; y <= space.bottom; y++) level.setupVaultFlameTrap(x + w * y, delay++ + ofs, 5, 2);
		}
	}
}

/** The `findPrizeItem()` second-prize pattern shared by `VaultFlamePathRoom` and `VaultLaserTreasureRoom`: a free
 *  cell of `place` is rolled with `Random.element(getPoints())` until no heap lies on it. */
function dropPrizeOnFreeCell(level: VaultPaintLevel, place: Rect): void {
	const prize = level.findPrizeItem();
	if (prize === null) return;
	let cell: number;
	do {
		cell = level.pointToCell(SpdRandom.element(rectPoints(place)));
	} while (level.findHeap(cell) !== undefined);
	level.drop(prize, cell);
}

/** `VaultFlamePathRoom.paint()`: three sides of the room are flame lanes (3 wide), leaving a one-cell path along
 *  the fourth; the `WEP_T3` chest (and any prize) lie on the `EMPTY_SP` strip opposite the door. */
export function paintVaultFlamePathRoom(level: VaultPaintLevel, room: VaultRoomLike): void {
	const w = level.width();
	const { left, top, right, bottom } = room;
	fillAll(level, room, Terrain.WALL);

	const entrance = firstDoor(room);
	entrance.set(DoorType.REGULAR);

	const c = room.center();

	const leftSide: Rect = { left: left + 1, top: top + 1, right: left + 3, bottom: bottom - 1 };
	const topSide: Rect = { left: left + 1, top: top + 1, right: right - 1, bottom: top + 3 };
	const rightSide: Rect = { left: right - 3, top: top + 1, right: right - 1, bottom: bottom - 1 };
	const bottomSide: Rect = { left: left + 1, top: bottom - 3, right: right - 1, bottom: bottom - 1 };

	let treasure: Rect | null = null;
	if (entrance.x === left) {
		if (entrance.y < c.y) {
			fillFlameGroup(level, bottomSide, FLAME_RIGHT);
			fillFlameGroup(level, rightSide, FLAME_UP);
			fillFlameGroup(level, topSide, FLAME_LEFT);
			setCell(level, (left + 1) + w * (top + 6), Terrain.EMPTY_SP);
		} else {
			fillFlameGroup(level, topSide, FLAME_RIGHT);
			fillFlameGroup(level, rightSide, FLAME_DOWN);
			fillFlameGroup(level, bottomSide, FLAME_LEFT);
			setCell(level, (left + 1) + w * (top + 4), Terrain.EMPTY_SP);
		}
		treasure = { left: left + 1, top: top + 5, right: left + 5, bottom: top + 5 };
	} else if (entrance.y === top) {
		if (entrance.x < c.x) {
			fillFlameGroup(level, rightSide, FLAME_DOWN);
			fillFlameGroup(level, bottomSide, FLAME_LEFT);
			fillFlameGroup(level, leftSide, FLAME_UP);
			setCell(level, (left + 6) + w * (top + 1), Terrain.EMPTY_SP);
		} else {
			fillFlameGroup(level, leftSide, FLAME_DOWN);
			fillFlameGroup(level, bottomSide, FLAME_RIGHT);
			fillFlameGroup(level, rightSide, FLAME_UP);
			setCell(level, (left + 4) + w * (top + 1), Terrain.EMPTY_SP);
		}
		treasure = { left: left + 5, top: top + 1, right: left + 5, bottom: top + 5 };
	} else if (entrance.x === right) {
		if (entrance.y < c.y) {
			fillFlameGroup(level, bottomSide, FLAME_LEFT);
			fillFlameGroup(level, leftSide, FLAME_UP);
			fillFlameGroup(level, topSide, FLAME_RIGHT);
			setCell(level, (right - 1) + w * (top + 6), Terrain.EMPTY_SP);
		} else {
			fillFlameGroup(level, topSide, FLAME_LEFT);
			fillFlameGroup(level, leftSide, FLAME_DOWN);
			fillFlameGroup(level, bottomSide, FLAME_RIGHT);
			setCell(level, (right - 1) + w * (top + 4), Terrain.EMPTY_SP);
		}
		treasure = { left: right - 5, top: top + 5, right: right - 1, bottom: top + 5 };
	} else if (entrance.y === bottom) {
		if (entrance.x < c.x) {
			fillFlameGroup(level, rightSide, FLAME_UP);
			fillFlameGroup(level, topSide, FLAME_LEFT);
			fillFlameGroup(level, leftSide, FLAME_DOWN);
			setCell(level, (left + 6) + w * (bottom - 1), Terrain.EMPTY_SP);
		} else {
			fillFlameGroup(level, leftSide, FLAME_UP);
			fillFlameGroup(level, topSide, FLAME_RIGHT);
			fillFlameGroup(level, rightSide, FLAME_DOWN);
			setCell(level, (left + 4) + w * (bottom - 1), Terrain.EMPTY_SP);
		}
		treasure = { left: left + 5, top: bottom - 5, right: left + 5, bottom: bottom - 1 };
	}
	if (treasure === null) throw new Error('VaultFlamePathRoom: the door is on no edge of the room');

	fillXY(level, treasure.left, treasure.top, treasure.right - treasure.left + 1, treasure.bottom - treasure.top + 1, Terrain.EMPTY_SP);
	const treasurePos = level.pointToCell(SpdRandom.element(rectPoints(treasure)));
	dropVaultWeaponChest(level, randomUsingDefaults(Cat.WEP_T3), treasurePos);

	dropPrizeOnFreeCell(level, treasure);
}

/** `VaultLaserTreasureRoom.paint()`: a 9x5 (or 5x9) crossfire corridor lined with 3-turn lasers (no warning),
 *  staggered so they sweep toward the `WEP_T3` chest strip at the far end. */
export function paintVaultLaserTreasureRoom(level: VaultPaintLevel, room: VaultRoomLike): void {
	const w = level.width();
	const { left, top, right, bottom } = room;
	fillAll(level, room, Terrain.WALL);

	const entrance = firstDoor(room);
	entrance.set(DoorType.REGULAR);

	const addLaser = (pos: number, dir: number, curCooldown: number): void => {
		setCell(level, pos, Terrain.PEDESTAL);
		level.vaultMobs.push({ kind: 'vaultLaser', pos, laserDirs: [pos + dir], curCooldown, afterShotCooldown: 3, giveWarning: false });
	};

	let itemPlace: Rect;

	if (entrance.x === left || entrance.x === right) {
		const areaTop = gate(top + 2, entrance.y - 2, bottom - 6);
		fillXY(level, left + 1, areaTop, 9, 5, Terrain.EMPTY);
		if (entrance.x === left) {
			itemPlace = { left: right - 1, top: areaTop, right: right - 1, bottom: areaTop + 4 };
			for (let x = right - 2; x > left + 1; x--) {
				addLaser(x + w * (areaTop - 1), w, right - x);
				addLaser(x + w * (areaTop + 5), -w, right - x);
			}
		} else {
			itemPlace = { left: left + 1, top: areaTop, right: left + 1, bottom: areaTop + 4 };
			for (let x = left + 2; x < right - 1; x++) {
				addLaser(x + w * (areaTop - 1), w, x - left);
				addLaser(x + w * (areaTop + 5), -w, x - left);
			}
		}
	} else {
		const areaLeft = gate(left + 2, entrance.x - 2, right - 6);
		fillXY(level, areaLeft, top + 1, 5, 9, Terrain.EMPTY);
		if (entrance.y === top) {
			itemPlace = { left: areaLeft, top: bottom - 1, right: areaLeft + 4, bottom: bottom - 1 };
			for (let y = bottom - 2; y > top + 1; y--) {
				addLaser(areaLeft - 1 + w * y, 1, bottom - y);
				addLaser(areaLeft + 5 + w * y, -1, bottom - y);
			}
		} else {
			itemPlace = { left: areaLeft, top: top + 1, right: areaLeft + 4, bottom: top + 1 };
			for (let y = top + 2; y < bottom - 1; y++) {
				addLaser(areaLeft - 1 + w * y, 1, y - top);
				addLaser(areaLeft + 5 + w * y, -1, y - top);
			}
		}
	}

	drawInsideRoom(level, room, entrance, 1, Terrain.EMPTY);

	fillXY(level, itemPlace.left, itemPlace.top, itemPlace.right - itemPlace.left + 1, itemPlace.bottom - itemPlace.top + 1, Terrain.EMPTY_SP);
	const treasurePos = level.pointToCell(SpdRandom.element(rectPoints(itemPlace)));
	dropVaultWeaponChest(level, randomUsingDefaults(Cat.WEP_T3), treasurePos);

	dropPrizeOnFreeCell(level, itemPlace);
}

/** `VaultManyScansRoom.paint()`: an `EMPTY_SP` hall with up to eight 70-degree, 7-long `VaultSentry`s on the edge
 *  midpoints/corners (all but the centre, and any within distance 2 of the door) all aimed at the central
 *  pedestal's `WEP_T5` chest; a `PotionOfInvisibility` is queued for the level. */
export function paintVaultManyScansRoom(level: VaultPaintLevel, room: VaultRoomLike): void {
	const w = level.width();
	const { left, top, right, bottom } = room;
	fillAll(level, room, Terrain.WALL);
	fillInset(level, room, 1, Terrain.EMPTY_SP);

	const c = room.center();
	const corners = [
		left + 1 + w * (top + 1), c.x + w * (top + 1), right - 1 + w * (top + 1),
		left + 1 + w * c.y,
		//skip center
		right - 1 + w * c.y,
		left + 1 + w * (bottom - 1), c.x + w * (bottom - 1), right - 1 + w * (bottom - 1),
	];

	const entrance = firstDoor(room);
	entrance.set(DoorType.REGULAR);

	for (const cell of corners) {
		if (level.trueDistance(cell, level.pointToCell(entrance)) >= 2) {
			level.vaultMobs.push({ kind: 'vaultSentry', pos: cell, scanLength: 7, scanWidth: 70, scanDirs: [[c.x + w * c.y]] });
		}
	}

	setCell(level, c.x + w * c.y, Terrain.PEDESTAL);
	dropVaultWeaponChest(level, randomUsingDefaults(Cat.WEP_T5), c.x + w * c.y);

	level.addItemToSpawn('potionOfInvisibility');
}

/** `VaultMultipleEnemyTreasureRoom.paint()`: a plus-shaped `EMPTY_SP` arena guarded by three rats (two on the arm
 *  ends, one between the door and the pedestal two cells further) around a `WEP_T5` chest. */
export function paintVaultMultipleEnemyTreasureRoom(level: VaultPaintLevel, room: VaultRoomLike): void {
	const w = level.width();
	const { left, top, right, bottom } = room;
	fillAll(level, room, Terrain.WALL);

	const entrance = firstDoor(room);
	entrance.set(DoorType.REGULAR);

	const c = room.center();
	let treasurePos: number;

	if (entrance.x === left || entrance.x === right) {
		const areaTop = gate(top + 1, entrance.y - 2, bottom - 5);
		fillXY(level, left + 1, areaTop + 1, 9, 3, Terrain.EMPTY_SP);
		fillXY(level, left + 4, areaTop, 3, 5, Terrain.EMPTY_SP);

		level.vaultMobs.push({ kind: 'vaultRat', pos: c.x + areaTop * w });
		level.vaultMobs.push({ kind: 'vaultRat', pos: c.x + (areaTop + 4) * w });

		let ratPos: number;
		if (entrance.x === left) {
			ratPos = c.x + 1 + (areaTop + 2) * w;
			treasurePos = ratPos + 2;
		} else {
			ratPos = c.x - 1 + (areaTop + 2) * w;
			treasurePos = ratPos - 2;
		}
		level.vaultMobs.push({ kind: 'vaultRat', pos: ratPos });
	} else {
		const areaLeft = gate(left + 1, entrance.x - 2, right - 5);
		fillXY(level, areaLeft + 1, top + 1, 3, 9, Terrain.EMPTY_SP);
		fillXY(level, areaLeft, top + 4, 5, 3, Terrain.EMPTY_SP);

		level.vaultMobs.push({ kind: 'vaultRat', pos: areaLeft + c.y * w });
		level.vaultMobs.push({ kind: 'vaultRat', pos: areaLeft + 4 + c.y * w });

		let ratPos: number;
		if (entrance.y === top) {
			ratPos = areaLeft + 2 + (c.y + 1) * w;
			treasurePos = ratPos + 2 * w;
		} else {
			ratPos = areaLeft + 2 + (c.y - 1) * w;
			treasurePos = ratPos - 2 * w;
		}
		level.vaultMobs.push({ kind: 'vaultRat', pos: ratPos });
	}

	setCell(level, treasurePos, Terrain.PEDESTAL);
	dropVaultWeaponChest(level, randomUsingDefaults(Cat.WEP_T5), treasurePos);
}

/** `VaultSingleEnemyTreasureRoom.paint()`: an elliptical hall (3-inset) joined to the door by a 3-cell approach, one
 *  rat on the centre and a `WEP_T4` chest two cells behind it, away from the door. */
export function paintVaultSingleEnemyTreasureRoom(level: VaultPaintLevel, room: VaultRoomLike): void {
	const w = level.width();
	fillAll(level, room, Terrain.WALL);

	fillEllipse(level, room.left + 3, room.top + 3, room.width() - 6, room.height() - 6, Terrain.EMPTY);

	const entrance = firstDoor(room);
	drawInsideRoom(level, room, entrance, 3, Terrain.EMPTY);

	const ratPos = level.pointToCell(room.center());
	level.vaultMobs.push({ kind: 'vaultRat', pos: ratPos });

	let treasurePos: number;
	if (entrance.x === room.left) treasurePos = ratPos + 2;
	else if (entrance.y === room.top) treasurePos = ratPos + 2 * w;
	else if (entrance.x === room.right) treasurePos = ratPos - 2;
	else treasurePos = ratPos - 2 * w;

	dropVaultWeaponChest(level, randomUsingDefaults(Cat.WEP_T4), treasurePos);

	entrance.set(DoorType.REGULAR);
}
