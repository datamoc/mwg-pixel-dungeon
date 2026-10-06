/**
 * `AlternatingTrapsRoom` and `VaultLasersRoom` `.paint()` (tag `v3.3.8`; ROADMAP R058f): the two non-treasure
 * hazard rooms. Flame traps go through `VaultPaintLevel.setupVaultFlameTrap` (Java: `VaultLevel.VaultFlameTrap
 * .setupTrap`), lasers are recorded as `VaultLaserSpec`s.
 */
import { DoorType } from '../../../room';
import { Terrain, setCell } from '../../../paintLevel';
import { SpdRandom } from '../../../../spdRng';
import {
	VaultPaintLevel, type VaultRoomLike, connectedDoors, drawInsideRoom, dropPrizeItem, fillAll, fillInset,
} from './vaultTypes';

/** `AlternatingTrapsRoom.paint()`: every interior cell but the central `PEDESTAL` is a flame trap, with the initial
 *  cooldown alternating 0/1 in column-major order (the toggle also advances on the pedestal cell), after-trigger
 *  cooldown 2, one trigger. The room's prize (`findPrizeItem()`, if any) lies on the pedestal. */
export function paintAlternatingTrapsRoom(level: VaultPaintLevel, room: VaultRoomLike): void {
	fillAll(level, room, Terrain.WALL);
	fillInset(level, room, 1, Terrain.EMPTY);

	for (const door of connectedDoors(room)) door.set(DoorType.REGULAR);

	const c = room.center();
	const centreCell = level.pointToCell(c);
	setCell(level, centreCell, Terrain.PEDESTAL);

	dropPrizeItem(level, centreCell);

	let alternate = false;
	for (let x = room.left + 1; x <= room.right - 1; x++) {
		for (let y = room.top + 1; y <= room.bottom - 1; y++) {
			const cell = x + y * level.width();
			if (level.map[cell] !== Terrain.PEDESTAL) {
				level.setupVaultFlameTrap(cell, alternate ? 1 : 0, 2, 1);
			}
			alternate = !alternate;
		}
	}
}

/** `VaultLasersRoom.paint()`: a 2-inset open floor whose first/last interior rows and columns are fed by wall-mounted
 *  lasers - one `PEDESTAL` emitter per column (top or bottom, `Random.Int(2)`) wherever both ends are still wall, then
 *  per row (left or right). `afterShotCooldown = IntRange(3, 7)`, `curCooldown = IntRange(1, afterShotCooldown)`. */
export function paintVaultLasersRoom(level: VaultPaintLevel, room: VaultRoomLike): void {
	const w = level.width();
	fillAll(level, room, Terrain.WALL);
	fillInset(level, room, 2, Terrain.EMPTY);

	for (const door of connectedDoors(room)) {
		drawInsideRoom(level, room, door, 2, Terrain.EMPTY);
		door.set(DoorType.REGULAR);
	}

	const addLaser = (cell: number, dir: number): void => {
		setCell(level, cell, Terrain.PEDESTAL);
		const afterShotCooldown = SpdRandom.intRange(3, 7);
		const curCooldown = SpdRandom.intRange(1, afterShotCooldown);
		level.vaultMobs.push({ kind: 'vaultLaser', pos: cell, laserDirs: [cell + dir], curCooldown, afterShotCooldown });
	};

	for (let x = room.left + 2; x <= room.right - 2; x++) {
		if (level.map[x + (room.top + 1) * w] === Terrain.WALL && level.map[x + (room.bottom - 1) * w] === Terrain.WALL) {
			if (SpdRandom.int(2) === 0) addLaser(x + w * (room.top + 1), w);
			else addLaser(x + w * (room.bottom - 1), -w);
		}
	}

	for (let y = room.top + 2; y <= room.bottom - 2; y++) {
		if (level.map[room.left + 1 + y * w] === Terrain.WALL && level.map[room.right - 1 + y * w] === Terrain.WALL) {
			if (SpdRandom.int(2) === 0) addLaser(room.left + 1 + w * y, 1);
			else addLaser(room.right - 1 + w * y, -1);
		}
	}
}
