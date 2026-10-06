/**
 * Shared surface for the 19 `levels/rooms/quest/vault/**` room painters (tag `v3.3.8`; ROADMAP R058f).
 *
 * These painters are self-contained pure functions over a grid (`VaultPaintLevel`, a `PaintLevel` that also
 * records the vault-only actors Java adds with `level.mobs.add(new VaultRat/VaultSentry/VaultLaser())` and the
 * `VaultLevel.VaultFlameTrap.setupTrap()` calls) and a minimal room geometry (`VaultRoomLike`, which the
 * port's `Room` satisfies structurally). They are not wired into any level yet: `VaultLevel`/`GridBuilder`
 * (ROADMAP R058d) own room construction, placement and the actor classes (R058e), and read the records below.
 *
 * RNG: every painter makes exactly the `Random.*` draws Java makes, in the same order, on whichever stream is
 * current (`SpdRandom`), with the two stated exceptions in `PORT_COVERAGE.md` (the `level.solid` rat-placement
 * loops - see `vaultRatRooms.ts`).
 */
import { PaintLevel, Terrain, fillXY, set, type GroundItem, type PlacedMob } from '../../../paintLevel';
import type { Door } from '../../../room';
import { generatedGroundKind, type GenItem } from '../../../../items/generator';

/** What a painter needs from a room: the `Rect` edges (inclusive right/bottom, `Room.width()` = right-left+1),
 *  `center()`/`random(m)` (both consume `Random` exactly as Java), and the placed doors. */
export interface VaultRoomLike {
	left: number; top: number; right: number; bottom: number;
	width(): number; height(): number;
	center(): { x: number; y: number };
	random(m?: number): { x: number; y: number };
	connected: Map<unknown, Door | null>;
}

/** `Room.connected.values()` with the not-yet-placed (`null`) doors dropped. */
export function connectedDoors(room: VaultRoomLike): Door[] {
	const out: Door[] = [];
	for (const d of room.connected.values()) if (d) out.push(d);
	return out;
}

/** `VaultTreasureRoom.entrance()` / `SpecialRoom.entrance()`: the first connected door. */
export function firstDoor(room: VaultRoomLike): Door {
	const d = connectedDoors(room)[0];
	if (!d) throw new Error('vault room has no placed door yet');
	return d;
}

/** `VaultSentry` as the painters configure it (`scanDirs` are cell lists, one list per scan step). Unset
 *  optional fields keep the Java defaults: `curCooldown = 1`, `afterScanCooldown = 1`, `giveWarning = false`. */
export interface VaultSentrySpec {
	kind: 'vaultSentry';
	pos: number;
	scanLength: number;
	scanWidth: number;
	scanDirs: number[][];
	afterScanCooldown?: number;
}

/** `VaultLaser`. Java defaults when unset: `giveWarning = true`, `laserDirIdx = 0`, `shotsAfterCooldown = 1`. */
export interface VaultLaserSpec {
	kind: 'vaultLaser';
	pos: number;
	laserDirs: number[];
	curCooldown: number;
	afterShotCooldown: number;
	giveWarning?: boolean;
}

/** `VaultRat` (a `VaultMob`: its default state is SLEEPING; `wandering` is set only where a painter assigns
 *  `rat.state = rat.WANDERING`). */
export interface VaultRatSpec {
	kind: 'vaultRat';
	pos: number;
	wandering?: boolean;
	wanderPositions?: number[];
	wanderPosIdx?: number;
}

export type VaultMobSpec = VaultSentrySpec | VaultLaserSpec | VaultRatSpec;

/** `VaultLevel.VaultFlameTrap.setupTrap(level, cell, initialCD, afterTriggerCD, triggers)`: the three values go
 *  into the `VaultFlameTraps` blob's per-cell arrays; the cell itself becomes a revealed, inactive trap tile. */
export interface VaultFlameTrapSpec {
	cell: number;
	initialCD: number;
	afterTriggerCD: number;
	triggers: number;
}

/** `LevelTransition(level, cell, BRANCH_ENTRANCE, Dungeon.depth, 0, BRANCH_EXIT)` of `VaultEntranceRoom`. */
export interface VaultBranchEntrance { pos: number; destBranch: 0 }

/** A `GroundItem` a vault painter dropped; `uncursed`/`levelKnown`/`cursedKnown` mirror the Java fix-ups on
 *  the prize weapon (`cursed = false`, curse enchant stripped, "not true ID" flags set). */
export type VaultGroundItem = GroundItem & { uncursed?: boolean; levelKnown?: boolean; cursedKnown?: boolean };

export class VaultPaintLevel extends PaintLevel {
	/** Vault actors, in `level.mobs.add` order. Kept apart from `mobs` so the live-bridge mob table never sees them. */
	readonly vaultMobs: VaultMobSpec[] = [];
	readonly vaultFlameTraps: VaultFlameTrapSpec[] = [];
	readonly branchEntrances: VaultBranchEntrance[] = [];

	/** `Level.findMob(cell)` over both the ordinary and the vault mob lists. */
	override findMob(cell: number): PlacedMob | undefined {
		const ordinary = super.findMob(cell);
		if (ordinary) return ordinary;
		const vault = this.vaultMobs.find((m) => m.pos === cell);
		return vault ? { pos: vault.pos, kind: vault.kind } : undefined;
	}

	/** `VaultFlameTrap.setupTrap()`: seed the blob arrays, `level.setTrap(new VaultFlameTrap().reveal(), cell)`,
	 *  then `Painter.set(cell, INACTIVE_TRAP)`. */
	setupVaultFlameTrap(cell: number, initialCD: number, afterTriggerCD: number, triggers: number): void {
		//the blob's per-cell arrays are overwritten by a later call on the same cell (overlapping `VaultFlamePathRoom` lanes), so the last call wins
		const spec = { cell, initialCD, afterTriggerCD, triggers };
		const existing = this.vaultFlameTraps.findIndex((t) => t.cell === cell);
		if (existing >= 0) this.vaultFlameTraps[existing] = spec;
		else this.vaultFlameTraps.push(spec);
		this.setTrap('vaultFlameTrap', false, false, cell);
		this.map[cell] = Terrain.INACTIVE_TRAP;
	}
}

/** `Level.solid[]` is only filled by `buildFlagMaps()` *after* painting, so Java's `while (level.solid[pos])`
 *  re-roll loops never actually re-roll (see `vaultRatRooms.ts`). This is the terrain-based test they meant:
 *  the `SOLID` terrains a vault painter can leave on the map. */
export function isSolidCell(level: PaintLevel, cell: number): boolean {
	const t = level.map[cell];
	return t === Terrain.WALL || t === Terrain.WALL_DECO || t === Terrain.BOOKSHELF || t === Terrain.STATUE
		|| t === Terrain.STATUE_SP || t === Terrain.SECRET_DOOR || t === Terrain.LOCKED_DOOR || t === Terrain.BARRICADE;
}

/** `GameMath.gate(min, value, max)` on ints (min is checked first, as in Java). */
export function gate(min: number, value: number, max: number): number {
	if (value < min) return min;
	if (value > max) return max;
	return value;
}

/** `Painter.fill(level, room, value)` for a `VaultRoomLike` (the room's own rect, `width()` inclusive). */
export function fillAll(level: PaintLevel, room: VaultRoomLike, value: number): void {
	fillXY(level, room.left, room.top, room.width(), room.height(), value);
}
/** `Painter.fill(level, room, m, value)`. */
export function fillInset(level: PaintLevel, room: VaultRoomLike, m: number, value: number): void {
	fillXY(level, room.left + m, room.top + m, room.width() - m * 2, room.height() - m * 2, value);
}
/** `Painter.fill(level, room, l, t, r, b, value)`. */
export function fillMargins(level: PaintLevel, room: VaultRoomLike, l: number, t: number, r: number, b: number, value: number): void {
	fillXY(level, room.left + l, room.top + t, room.width() - (l + r), room.height() - (t + b), value);
}
/** `Painter.drawInside(level, room, from, n, value)`: `n` cells inward from an edge point. */
export function drawInsideRoom(level: PaintLevel, room: VaultRoomLike, from: { x: number; y: number }, n: number, value: number): void {
	let stepX = 0, stepY = 0;
	if (from.x === room.left) stepX = 1;
	else if (from.x === room.right) stepX = -1;
	else if (from.y === room.top) stepY = 1;
	else if (from.y === room.bottom) stepY = -1;
	let x = from.x + stepX, y = from.y + stepY;
	for (let i = 0; i < n; i++) {
		set(level, x, y, value);
		x += stepX; y += stepY;
	}
}

/**
 * The shared prize pattern of the vault treasure rooms: `level.drop(weapon, cell).type = Heap.Type.CHEST`, then
 * `if (cursed) { cursed = false; strip a curse enchant }` and `levelKnown = cursedKnown = true` ("not true ID").
 * None of that consumes RNG; the flags ride on the dropped record for the level wiring to apply to the real item.
 */
export function dropVaultWeaponChest(level: PaintLevel, item: GenItem, cell: number): VaultGroundItem {
	item.cursed = false;
	const heap = level.drop(generatedGroundKind(item), cell, 'chest') as VaultGroundItem;
	heap.uncursed = true;
	heap.levelKnown = true;
	heap.cursedKnown = true;
	return heap;
}

/** `Item i = level.findPrizeItem(); if (i != null) level.drop(i, cell);` - returns whether a prize was dropped. */
export function dropPrizeItem(level: PaintLevel, cell: number): boolean {
	const prize = level.findPrizeItem();
	if (prize === null) return false;
	level.drop(prize, cell);
	return true;
}
