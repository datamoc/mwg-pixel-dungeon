/**
 * Port of `levels/rooms/quest/AmbitiousImpRoom.java`'s `paint()` (tag `v3.3.8`; ROADMAP R058b).
 *
 * A fixed 9x9 `SpecialRoom`: a `WALL_DECO` shell, an `EMPTY` interior with four `REGION_DECO` pillars
 * at (+-2, +-2) and four `WALL_DECO` corner studs at (+-3, +-3) from the centre. The Imp stands two
 * cells in front of the centre on the door side, offset by one `Random.IntRange(-1, 1)` draw (the
 * room's only RNG). The centre becomes an `EXIT` carrying a `BRANCH_EXIT` transition into branch 1
 * (the vault, depths 16-19); the live scene draws `QuestEntrance` (5x5 at centre-2) and the
 * pulsing `EntranceBarrier` (3x3 at centre-1) over it from the transition cell.
 *
 * `canPlaceCharacter`/`canPlaceItem`/`canPlaceTrap` = false and the `canPlaceGrass`/`canPlaceWater`
 * "at least 3 from the centre" rule are applied by `regularPainter.ts` (traps/grass/water) and the
 * scene's `randomSpawnRoom()` (characters/items); this module only paints.
 */
import { Room, DoorType } from '../../room';
import { PaintLevel, Terrain, fillRoom, fillRoomInset, drawInside, set } from '../../paintLevel';
import { SpdRandom } from '../../../spdRng';

export function paintAmbitiousImpRoom(level: PaintLevel, room: Room): void {
	fillRoom(level, room, Terrain.WALL_DECO);
	fillRoomInset(level, room, 1, Terrain.EMPTY);

	const c = room.center();

	set(level, c.x - 2, c.y - 2, Terrain.REGION_DECO);
	set(level, c.x + 2, c.y - 2, Terrain.REGION_DECO);
	set(level, c.x - 2, c.y + 2, Terrain.REGION_DECO);
	set(level, c.x + 2, c.y + 2, Terrain.REGION_DECO);

	set(level, c.x - 3, c.y - 3, Terrain.WALL_DECO);
	set(level, c.x + 3, c.y - 3, Terrain.WALL_DECO);
	set(level, c.x - 3, c.y + 3, Terrain.WALL_DECO);
	set(level, c.x + 3, c.y + 3, Terrain.WALL_DECO);

	const entrance = room.entranceDoor();
	let npcPos = level.pointToCell(c);
	//Java keeps the Imp in front of the centre for now ("TODO ... do we want to put him in the back?").
	if (entrance.x === room.left || entrance.x === room.right) {
		npcPos += SpdRandom.intRange(-1, 1) * level.width();
		npcPos += entrance.x === room.left ? -2 : 2;
	} else if (entrance.y === room.top || entrance.y === room.bottom) {
		npcPos += SpdRandom.intRange(-1, 1);
		npcPos += level.width() * (entrance.y === room.top ? -2 : 2);
	}
	level.mobs.push({ pos: npcPos, kind: 'imp' });

	drawInside(level, room, entrance, 1, Terrain.EMPTY);
	entrance.set(DoorType.REGULAR);

	const entrancePos = level.pointToCell(c);
	level.transitions.push({ pos: entrancePos, type: 'branchExit', branch: 1 });
	set(level, c.x, c.y, Terrain.EXIT);
}
