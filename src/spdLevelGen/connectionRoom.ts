/**
 * Port of `levels/rooms/connection/ConnectionRoom.java`'s `createRoom()` class-selection table.
 * The 6 concrete subclasses (`TunnelRoom`, `BridgeRoom`, `PerimeterRoom`, `WalkwayRoom`,
 * `RingTunnelRoom`, `RingBridgeRoom`, in `ConnectionRoom.rooms[]`'s real registration order) are
 * now distinguished via `Room.connectionKind` - `RingTunnelRoom`/`RingBridgeRoom` override
 * `minWidth()`/`minHeight()` to 5 (see `room.ts`'s `CONNECTION_ROOM_META`), the other four keep
 * the base 3. Their Java `paint()` methods are dispatched by `rooms/standard/registry.ts` and
 * `rooms/connection/paint.ts`, including the tunnel/bridge/chasm geometry and all paint-stage
 * RNG draws (`getDoorCenter()`'s two `Random.Float()` calls and TunnelRoom's diagonal roll).
 * `MazeConnectionRoom` (used for the tunnel leading to a `SecretRoom`) is NOT one of these 6 -
 * it's instantiated directly in `RegularBuilder.createBranches` when branching a `SecretRoom`,
 * so it doesn't go through this table at all in the real Java either.
 */
import { Room, type ConnectionRoomKind } from './room';
import { SpdRandom } from '../spdRng';
import { cell, MWL_CONTENT, MWL_TRAIT_NODES, uniqueRows } from '../mwlContent';
import { connectionRoomChanceRowsRows } from '../generated/mwlTableTypes';

/**
 * `ConnectionRoom.chances[]`, indexed by depth (1-26): Sewers rows 1-5, Prison 6-10,
 * Caves 11-15, City 16-20, depth 21 alone (a repeat of the depth-5 row), Halls 22-26.
 * Note Prison's table zeroes `TunnelRoom`/`BridgeRoom` entirely and is dominated
 * by `PerimeterRoom` (22) with a little `WalkwayRoom` (3) - the inverse of Sewers, where
 * `PerimeterRoom` is the one class that can never appear.
 */
/** `ConnectionRoom.rooms[]`'s real registration order (`ConnectionRoom.java:50-57`). */
const KINDS: ConnectionRoomKind[] = (() => {
	const node = MWL_TRAIT_NODES.find((candidate) => candidate.attributes.id === 'connectionRoomChances');
	const effect = node?.children.find((child) => child.tag === 'effect' && child.attributes.apply_to === 'classes');
	const values = effect?.attributes.set?.split(',').filter(Boolean) ?? [];
	if (values.length !== 6) throw new Error('MWL room rule has invalid connection-room class order');
	return values as ConnectionRoomKind[];
})();

const CHANCES: Record<number, number[]> = Object.fromEntries(
	uniqueRows('connectionRoomChanceRows', 'depth', connectionRoomChanceRowsRows(MWL_CONTENT)).map((row) => [
		cell('connectionRoomChanceRows', 'depth', row.depth),
		(row.chances ?? []).map(Number),
	]),
);

export function createConnectionRoom(depth: number, maze: boolean): Room {
	if (maze) {
		const r = new Room('mazeConnection');
		return r;
	}
	// Nearest row at or below the depth, mirroring `standardRoomChances()` in
	// `regularLevel.ts` (the MWL table carries anchor rows 1-10, 11, 16, 21, 22,
	// matching `ConnectionRoom.chances[]`'s own depth bands at tag v3.3.8).
	const depths = Object.keys(CHANCES).map(Number).sort((x, y) => x - y);
	let table = CHANCES[depths[0]];
	for (const anchor of depths) { if (anchor <= depth) table = CHANCES[anchor]; }
	const ordinal = SpdRandom.chances(table);
	const kind = KINDS[ordinal] ?? 'tunnel';
	return new Room('connection', undefined, undefined, undefined, kind);
}
