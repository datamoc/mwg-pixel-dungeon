/**
 * The static, non-painting data of the 19 `levels/rooms/quest/vault/**` room classes (tag `v3.3.8`;
 * ROADMAP R058f): size-category probabilities, fixed dimensions, connection limits and the `canConnect(Point)`
 * extras. `VaultLevel`/`GridBuilder` (R058d) read this when it constructs and places the rooms; nothing here
 * paints.
 *
 * `StandardRoom`'s `{ setSizeCat(); }` instance initializer burns one `Random.chances(sizeCatProbs())` per
 * constructed room (see `room.ts`); `VaultLongRoom`'s `wide` field initializer then burns one `Random.Int(2)`
 * *after* it (`rollVaultLongWide`), exactly in Java's initializer order (superclass initializers first).
 */
import { SpdRandom } from '../../../../spdRng';

export type VaultRoomKind =
	| 'entrance' | 'final' | 'circle' | 'cross' | 'enemyCenter' | 'quadrants' | 'ring' | 'rings' | 'long'
	| 'simpleEnemyTreasure' | 'alternatingTraps' | 'lasers'
	| 'bookcaseTreasure' | 'flamePath' | 'laserTreasure' | 'manyScans' | 'multipleEnemyTreasure' | 'singleEnemyTreasure';

export interface VaultRoomMeta {
	/** Java superclass: `StandardRoom` (size-category sizing) or `SpecialRoom` (`VaultFinalRoom`). */
	base: 'standard' | 'special';
	/** `sizeCatProbs()` for StandardRoom bases (`{0,1,0}` = always LARGE; `{0,0,1}` = always GIANT). */
	sizeCatProbs?: [number, number, number];
	/** Fixed `minWidth()==maxWidth()` / `minHeight()==maxHeight()` where the class pins them. */
	fixedWidth?: number;
	fixedHeight?: number;
	/** `maxConnections(ALL)`; `VaultTreasureRoom` and `SpecialRoom` return 1 for every direction, `VaultEntranceRoom` 2 for ALL. */
	maxConnections?: number;
	isEntrance?: boolean;
	isExit?: boolean;
	/** `canMerge()`: `false` where the class overrides to false; `'standard'` keeps `StandardRoom`'s
	 *  "pointInside(p,1) is not SOLID" rule (`VaultLasersRoom`); `VaultFinalRoom` inherits `Room`'s `false`. */
	canMerge: false | 'standard';
	/** `canPlaceItem()`: `false` where overridden to refuse every point (see the `AlternatingTrapsRoom` note). */
	canPlaceItem: boolean;
	/** `canPlaceGrass()`: only `VaultSingleEnemyTreasureRoom` refuses ("no grass to obstruct vision"). */
	canPlaceGrass: boolean;
}

const LARGE: [number, number, number] = [0, 1, 0];
const standard = (extra: Partial<VaultRoomMeta> = {}): VaultRoomMeta =>
	({ base: 'standard', sizeCatProbs: LARGE, canMerge: false, canPlaceItem: true, canPlaceGrass: true, ...extra });
/** `VaultTreasureRoom`: 11x11, one connection, never merges, never takes a random item. */
const treasure = (extra: Partial<VaultRoomMeta> = {}): VaultRoomMeta =>
	standard({ fixedWidth: 11, fixedHeight: 11, maxConnections: 1, canPlaceItem: false, ...extra });

export const VAULT_ROOM_META: Record<VaultRoomKind, VaultRoomMeta> = {
	entrance: standard({ maxConnections: 2, isEntrance: true }),
	// `SpecialRoom` base: 21x21, one connection; `isExit()`; `canPlaceItem` false; `Room.canMerge` is false.
	final: { base: 'special', fixedWidth: 21, fixedHeight: 21, maxConnections: 1, isExit: true, canMerge: false, canPlaceItem: false, canPlaceGrass: true },
	circle: standard(),
	cross: standard(),
	enemyCenter: standard(),
	quadrants: standard(),
	ring: standard(),
	rings: standard(),
	// GIANT; the 21x11 / 11x21 dimensions depend on the per-instance `wide` flag - see `vaultLongDimensions`.
	long: standard({ sizeCatProbs: [0, 0, 1] }),
	// `canPlaceItem` false: the chest is dropped by the painter.
	simpleEnemyTreasure: standard({ canPlaceItem: false }),
	// `canPlaceItem(p) = super.canPlaceItem(p) && p == center()` compares a Point *reference* with a freshly
	// built one, so it is false for every point; kept as false (the painter drops the room's prize itself).
	alternatingTraps: standard({ canPlaceItem: false }),
	lasers: standard({ canMerge: 'standard' }),
	bookcaseTreasure: treasure(),
	flamePath: treasure(),
	laserTreasure: treasure(),
	manyScans: treasure(),
	multipleEnemyTreasure: treasure(),
	singleEnemyTreasure: treasure({ canPlaceGrass: false }),
};

/** `VaultLongRoom.wide = Random.Int(2) == 0` (field initializer, run at construction). */
export function rollVaultLongWide(): boolean {
	return SpdRandom.int(2) === 0;
}

/** `VaultLongRoom.minWidth()/maxWidth()/minHeight()/maxHeight()`. */
export function vaultLongDimensions(wide: boolean): { width: number; height: number } {
	return wide ? { width: 21, height: 11 } : { width: 11, height: 21 };
}

/**
 * The extra condition of a vault room's `canConnect(Point p)` override (`cond && super.canConnect(p)`); the
 * caller still ANDs `Room.canConnect(Point)` (a door spot on exactly one of the two edge axes). Java builds
 * `center()` first, which consumes `Random.Int(2)` per odd-sized axis, so `room.center()` is called exactly
 * once here, even for the kinds whose rule would not need it.
 *
 * Returns `true` for the kinds that do not override `canConnect`.
 */
export function vaultCanConnectExtra(
	kind: VaultRoomKind,
	room: { center(): { x: number; y: number } },
	p: { x: number; y: number },
): boolean {
	switch (kind) {
		case 'cross': {
			const c = room.center();
			return Math.abs(c.x - p.x) <= 1 || Math.abs(c.y - p.y) <= 1;
		}
		case 'quadrants': {
			const c = room.center();
			return c.x !== p.x && c.y !== p.y;
		}
		case 'flamePath': {
			const c = room.center();
			return Math.abs(c.x - p.x) > 1 && Math.abs(c.y - p.y) > 1;
		}
		case 'multipleEnemyTreasure': {
			const c = room.center();
			return Math.abs(c.x - p.x) <= 3 || Math.abs(c.y - p.y) <= 3;
		}
		case 'singleEnemyTreasure': {
			const c = room.center();
			return Math.abs(c.x - p.x) <= 2 || Math.abs(c.y - p.y) <= 2;
		}
		default:
			return true;
	}
}
