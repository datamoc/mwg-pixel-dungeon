/**
 * The Imp quest's vault rooms (`levels/rooms/quest/vault/*.java`, tag `v3.3.8`; ROADMAP R058d/R058f).
 * `VaultLevel.initRooms()` builds the level from these on a `GridBuilder`; every `paint()` below is a
 * transcription of the Java one, with the RNG draws in the Java order. See `vaultLevel.ts` for the level.
 */
import { Room, DoorType } from '../../room';
import { PaintLevel, Terrain, fillRoom, fillRoomInset, drawInside } from '../../paintLevel';

/** `VaultEntranceRoom.paint()`: a walled 11x11 with an `EMPTY` floor; the `BRANCH_ENTRANCE` transition cell is a
 *  random point at least two in from the walls that no mob stands on. Java never paints `Terrain.ENTRANCE` here
 *  (the cell stays `EMPTY`; the hero is placed by the transition), so neither does the port. */
function paintVaultEntranceRoom(level: PaintLevel, room: Room): void {
	fillRoom(level, room, Terrain.WALL);
	fillRoomInset(level, room, 1, Terrain.EMPTY);

	for (const door of room.connected.values()) door!.set(DoorType.REGULAR);

	let entrance: number;
	do {
		entrance = level.pointToCell(room.random(2));
	} while (level.findMob(entrance) !== undefined);

	level.transitions.push({ pos: entrance, type: 'branchEntrance', branch: 0 });
}

/** `VaultFinalRoom.paint()`: the 21x21 end room, a `REGION_DECO_ALT` rim round an `EMPTY_SP` hall, with each door
 *  opening through both layers. Nothing else is in it in `v3.3.8` (the vault is an unfinished tester area). */
export function paintVaultFinalRoom(level: PaintLevel, room: Room): void {
	fillRoom(level, room, Terrain.WALL);
	fillRoomInset(level, room, 1, Terrain.REGION_DECO_ALT);
	fillRoomInset(level, room, 2, Terrain.EMPTY_SP);

	for (const door of room.connected.values()) {
		door!.set(DoorType.REGULAR);
		drawInside(level, room, door!, 2, Terrain.EMPTY_SP);
	}
}

/** Routes a vault `StandardRoomKind` to its painter. */
export function paintVaultRoom(level: PaintLevel, room: Room): void {
	switch (room.standardKind) {
		case 'vaultEntrance': return paintVaultEntranceRoom(level, room);
		default: throw new Error(`paintVaultRoom: '${room.standardKind}' is not ported`);
	}
}
