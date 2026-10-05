/**
 * Port of `levels/builders/GridBuilder.java` (tag `v3.3.8`; ROADMAP R058d): "a builder with static
 * room sizes aligned to a grid", used only by `VaultLevel`. Every room is forced to an 11x11 cell
 * (or 21 wide/tall for the rooms that span two cells), laid out on a grid whose pitch is 10 so that
 * neighbours share a wall, growing out from the entrance at the origin toward a random aim point
 * near it. Placement failure restarts the whole build (`null`), and `RegularLevel.build()` retries.
 *
 * Divergence (deliberate, `PORT_COVERAGE.md`): Java tracks occupied cells in a `SparseArray`
 * (libGDX `IntMap`) and picks the room to grow from with `keys[Random.Int(keys.length)]`, i.e. in
 * the hash-table order of that map. The port keeps the cells in a `Map` and picks in insertion
 * order. The distribution (a uniformly random occupied cell) is the same; the per-seed layout is
 * not the Java game's.
 */
import { Room, ALL, isEntranceRoom, isExitRoom } from './room';
import { findNeighbours } from './builder';
import { SpdRandom } from '../spdRng';

/** `GridBuilder.ROOM_SIZE`. */
export const GRID_ROOM_SIZE = 11;

/** `PointF.PI2` = `PI * 2` with `PI = 3.1415926f`, a float. */
const PI2 = Math.fround(Math.fround(3.1415926) * 2);

/** `GridBuilder.extraConnectionChance` (a float field). */
const EXTRA_CONNECTION_CHANCE = Math.fround(0.30);

interface GridRect { left: number; top: number; right: number; bottom: number }

/** `getIdx(x, y)`: `(x+100) + 1000*(y+100)`, the offset keeping every index positive. */
function gridIndex(x: number, y: number): number {
	return (x + 100) + 1000 * (y + 100);
}

/** `GridBuilder.findFreeGridSpace()`: `Builder.findFreeSpace()` on grid coordinates. */
function findFreeGridSpace(startX: number, startY: number, collision: Map<number, Room>, maxWidth: number, maxHeight: number): GridRect {
	const space: GridRect = { left: startX, top: startY, right: startX, bottom: startY };

	//expand one at a time in each direction, so as to prioritize a more square shape
	let expanded = true;
	while (expanded) {
		expanded = false;
		//left
		if (space.left > startX - (maxWidth - 1)) {
			let valid = true;
			for (let y = space.top; y <= space.bottom; y++) {
				if (collision.has(gridIndex(space.left - 1, y))) { valid = false; break; }
			}
			if (valid) { space.left--; expanded = true; }
		}
		//top
		if (space.top > startY - (maxHeight - 1)) {
			let valid = true;
			for (let x = space.left; x <= space.right; x++) {
				if (collision.has(gridIndex(x, space.top - 1))) { valid = false; break; }
			}
			if (valid) { space.top--; expanded = true; }
		}
		//right
		if (space.right < startX + (maxWidth - 1)) {
			let valid = true;
			for (let y = space.top; y <= space.bottom; y++) {
				if (collision.has(gridIndex(space.right + 1, y))) { valid = false; break; }
			}
			if (valid) { space.right++; expanded = true; }
		}
		//bottom
		if (space.bottom < startY + (maxHeight - 1)) {
			let valid = true;
			for (let x = space.left; x <= space.right; x++) {
				if (collision.has(gridIndex(x, space.bottom + 1))) { valid = false; break; }
			}
			if (valid) { space.bottom++; expanded = true; }
		}
	}
	return space;
}

export class GridBuilder {
	build(rooms: Room[]): Room[] | null {
		for (const r of rooms) r.setEmpty();

		let entrance: Room | null = null;
		let exit: Room | null = null;
		for (const r of rooms) {
			if (isEntranceRoom(r)) entrance = r;
			else if (isExitRoom(r)) exit = r;
		}
		if (!entrance) throw new Error('GridBuilder: no entrance room');

		if (!entrance.forceSize(GRID_ROOM_SIZE, GRID_ROOM_SIZE)) throw new Error('rigid room sizes for now!');
		entrance.setPos(0, 0);

		const toPlace: Room[] = [];

		//we try to interleave things so we get though a few normal rooms for every special room
		const multis: Room[] = [];
		const singles: Room[] = [];
		for (const r of rooms) {
			if (r.maxConnections(ALL) === 1) singles.push(r);
			else multis.push(r);
		}

		if (multis.length > 0) toPlace.push(multis.shift()!);
		if (multis.length > 0) toPlace.push(multis.shift()!);
		while (multis.length > 0 || singles.length > 0) {
			if (multis.length > 0) toPlace.push(multis.shift()!);
			if (multis.length > 0) toPlace.push(multis.shift()!);
			if (multis.length > 0) toPlace.push(multis.shift()!);
			if (singles.length > 0) toPlace.push(singles.shift()!);
		}
		toPlace.splice(toPlace.indexOf(entrance), 1);

		//move the exit to the back
		if (exit) {
			toPlace.splice(toPlace.indexOf(exit), 1);
			toPlace.push(exit);
		}

		const placed: Room[] = [entrance];

		//`aimCenter.polar(Random.Float(PI2), Random.Float(2, 4))`: both are float products.
		const angle = SpdRandom.floatMax(PI2);
		const length = SpdRandom.floatRange(2, 4);
		const aimX = Math.fround(length * Math.fround(Math.cos(angle)));
		const aimY = Math.fround(length * Math.fround(Math.sin(angle)));

		//tracks room positions, mapping x + 1000*y (+ the 100,100 offset) to the room occupying that cell
		const gridCells = new Map<number, Room>();
		gridCells.set(100_100, entrance);
		let roomPlacementFailures = 0;
		while (toPlace.length > 0) {
			const r = toPlace.shift()!;
			let cellWidth = 1;
			let cellHeight = 1;
			if (!r.forceSize(GRID_ROOM_SIZE, GRID_ROOM_SIZE)) {
				if (!r.forceSize(2 * GRID_ROOM_SIZE - 1, 2 * GRID_ROOM_SIZE - 1)) {
					if (!r.forceSize(GRID_ROOM_SIZE, 2 * GRID_ROOM_SIZE - 1)) {
						if (!r.forceSize(2 * GRID_ROOM_SIZE - 1, GRID_ROOM_SIZE)) {
							throw new Error('rigid room sizes for now!');
						}
						cellWidth = 2; cellHeight = 1;
					} else {
						cellWidth = 1; cellHeight = 2;
					}
				} else {
					cellWidth = cellHeight = 2;
				}
			}
			let tries = 0;
			do {
				r.neigbours = [];
				tries++;
				if (tries > 100) {
					//can't place for now, put it back into the list
					toPlace.splice(Math.min(2, toPlace.length), 0, r);

					//if we're consistently failing to place a room, then restart
					roomPlacementFailures++;
					if (roomPlacementFailures > 100) return null;
					break;
				}
				const keys = [...gridCells.keys()];
				const nIdx = keys[SpdRandom.int(keys.length)]!;
				const n = gridCells.get(nIdx)!;
				let rIdx = nIdx;
				const xDiff = Math.fround(aimX - ((rIdx % 1000) - 100));
				const yDiff = Math.fround(aimY - (Math.trunc(rIdx / 1000) - 100));
				const dist = Math.fround(Math.sqrt(Math.pow(xDiff, 2) + Math.pow(yDiff, 2)));
				//farther out from the center = more likely to pull to center
				// 67-100% chance to pull to center at 0-4 tiles of distance
				//also always go toward center on first room placement
				if (SpdRandom.floatMax(12) < Math.fround(8 + dist) || placed.length === 1) {
					if (Math.abs(xDiff) >= Math.abs(yDiff)) {
						rIdx += xDiff > 0 ? 1 : -1;
					} else {
						rIdx += yDiff > 0 ? 1000 : -1000;
					}
				} else {
					switch (SpdRandom.int(4)) {
						case 0: rIdx += 1; break;
						case 1: rIdx -= 1000; break;
						case 2: rIdx -= 1; break;
						case 3: rIdx += 1000; break;
					}
				}
				//-100 to cancel offsets
				let x = (rIdx % 1000) - 100;
				let y = Math.trunc(rIdx / 1000) - 100;
				let valid: boolean;

				if (!gridCells.has(rIdx)) {
					if (cellWidth === 1 && cellHeight === 1) {
						valid = true;
					} else {
						//more complex check for larger rooms
						const space = findFreeGridSpace(x, y, gridCells, cellWidth, cellHeight);
						//add 1 to width/height as it's inclusive
						const excessWidth = (space.right - space.left + 1) - cellWidth;
						const excessHeight = (space.bottom - space.top + 1) - cellHeight;
						valid = excessWidth >= 0 && excessHeight >= 0;
						if (valid) {
							//randomly place the room within available space.
							x = space.left + SpdRandom.int(excessWidth + 1);
							y = space.top + SpdRandom.int(excessHeight + 1);
							rIdx = gridIndex(x, y);
						}
					}
				} else {
					valid = false;
				}

				if (valid) {
					r.setPos(x * (GRID_ROOM_SIZE - 1), y * (GRID_ROOM_SIZE - 1));
					if (r.connect(n)) {
						placed.push(r);
						for (let i = 0; i < cellWidth; i++) {
							for (let j = 0; j < cellHeight; j++) gridCells.set(rIdx + i + j * 1000, r);
						}
					}
				}
			} while (!placed.includes(r));
		}

		findNeighbours(rooms);

		for (const r of rooms) {
			for (const n of r.neigbours) {
				if (!n.connected.has(r) && SpdRandom.float() < EXTRA_CONNECTION_CHANCE) r.connect(n);
			}
		}

		return rooms;
	}
}
