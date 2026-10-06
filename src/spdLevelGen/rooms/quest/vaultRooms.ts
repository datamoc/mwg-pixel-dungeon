/**
 * The Imp quest's vault rooms (`levels/rooms/quest/vault/*.java`, tag `v3.3.8`; ROADMAP R058d/R058f).
 * `VaultLevel.initRooms()` builds the level from these on a `GridBuilder`; every `paint()` below is a
 * transcription of the Java one, with the RNG draws in the Java order. See `vaultLevel.ts` for the level.
 */
import { Room, DoorType, type VaultStandardRoomKind } from '../../room';
import { PaintLevel, Terrain, fillRoom, fillRoomInset, drawInside } from '../../paintLevel';
import { VaultPaintLevel } from './vault/vaultTypes';
import { paintVaultRoom as paintVaultRoomPort } from './vault/vaultRooms';
import type { VaultRoomKind } from './vault/vaultRoomMeta';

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

/** `StandardRoomKind` -> the R058f painter's `VaultRoomKind`. */
const VAULT_KIND: Record<VaultStandardRoomKind, VaultRoomKind> = {
	vaultEntrance: 'entrance', vaultRing: 'ring', vaultCircle: 'circle', vaultCross: 'cross', vaultQuadrants: 'quadrants',
	vaultRings: 'rings', vaultLong: 'long', vaultEnemyCenter: 'enemyCenter', vaultSimpleEnemyTreasure: 'simpleEnemyTreasure',
	alternatingTraps: 'alternatingTraps', vaultLasers: 'lasers', vaultBookcaseTreasure: 'bookcaseTreasure',
	vaultFlamePath: 'flamePath', vaultLaserTreasure: 'laserTreasure', vaultManyScans: 'manyScans',
	vaultMultipleEnemyTreasure: 'multipleEnemyTreasure', vaultSingleEnemyTreasure: 'singleEnemyTreasure',
};

/**
 * Routes a vault `StandardRoomKind` to its `paint()` port (`rooms/quest/vault/*`, R058f). The level must be a
 * `VaultPaintLevel` (it records the vault's actors and flame traps); the entrance room's `BRANCH_ENTRANCE` record
 * becomes the level transition here, which is what `LevelTransition(level, cell, BRANCH_ENTRANCE, depth, 0, BRANCH_EXIT)` is.
 */
export function paintVaultRoom(level: PaintLevel, room: Room): void {
	if (!(level instanceof VaultPaintLevel)) throw new Error('paintVaultRoom: the vault needs a VaultPaintLevel');
	const kind = VAULT_KIND[room.standardKind as VaultStandardRoomKind];
	if (!kind) throw new Error(`paintVaultRoom: '${room.standardKind}' is not a vault room`);
	paintVaultRoomPort(kind, level, room, room.vaultWide);
	for (const entrance of level.branchEntrances.splice(0)) level.transitions.push({ pos: entrance.pos, type: 'branchEntrance', branch: entrance.destBranch });
}
