/**
 * Entry point for the vault room painters (ROADMAP R058f; tag `v3.3.8`): `VAULT_ROOM_PAINTERS` maps each
 * `VaultRoomKind` to its `paint()` port, `VAULT_ROOM_META`/`vaultCanConnectExtra` (re-exported) carry the static
 * data. `VaultLevel.initRooms()` (R058d) builds the 24-room list from these kinds; `VaultLongRoom` needs its
 * construction-time `wide` flag (`rollVaultLongWide()`), passed through `paintVaultRoom`.
 */
import type { VaultPaintLevel, VaultRoomLike } from './vaultTypes';
import type { VaultRoomKind } from './vaultRoomMeta';
import {
	paintVaultCircleRoom, paintVaultCrossRoom, paintVaultEntranceRoom, paintVaultFinalRoom, paintVaultQuadrantsRoom,
} from './vaultStructureRooms';
import {
	paintVaultEnemyCenterRoom, paintVaultLongRoom, paintVaultRingRoom, paintVaultRingsRoom, paintVaultSimpleEnemyTreasureRoom,
} from './vaultRatRooms';
import { paintAlternatingTrapsRoom, paintVaultLasersRoom } from './vaultTrapRooms';
import {
	paintVaultBookcaseTreasureRoom, paintVaultFlamePathRoom, paintVaultLaserTreasureRoom, paintVaultManyScansRoom,
	paintVaultMultipleEnemyTreasureRoom, paintVaultSingleEnemyTreasureRoom,
} from './vaultTreasureRooms';

export { VAULT_ROOM_META, rollVaultLongWide, vaultCanConnectExtra, vaultLongDimensions, type VaultRoomKind } from './vaultRoomMeta';

type Painter = (level: VaultPaintLevel, room: VaultRoomLike) => void;

export const VAULT_ROOM_PAINTERS: Record<Exclude<VaultRoomKind, 'long'>, Painter> = {
	entrance: paintVaultEntranceRoom,
	final: paintVaultFinalRoom,
	circle: paintVaultCircleRoom,
	cross: paintVaultCrossRoom,
	enemyCenter: paintVaultEnemyCenterRoom,
	quadrants: paintVaultQuadrantsRoom,
	ring: paintVaultRingRoom,
	rings: paintVaultRingsRoom,
	simpleEnemyTreasure: paintVaultSimpleEnemyTreasureRoom,
	alternatingTraps: paintAlternatingTrapsRoom,
	lasers: paintVaultLasersRoom,
	bookcaseTreasure: paintVaultBookcaseTreasureRoom,
	flamePath: paintVaultFlamePathRoom,
	laserTreasure: paintVaultLaserTreasureRoom,
	manyScans: paintVaultManyScansRoom,
	multipleEnemyTreasure: paintVaultMultipleEnemyTreasureRoom,
	singleEnemyTreasure: paintVaultSingleEnemyTreasureRoom,
};

/** Paints any vault room; `wide` is only read for `'long'` (the room's per-instance orientation flag). */
export function paintVaultRoom(kind: VaultRoomKind, level: VaultPaintLevel, room: VaultRoomLike, wide = false): void {
	if (kind === 'long') paintVaultLongRoom(level, room, wide);
	else VAULT_ROOM_PAINTERS[kind](level, room);
}
