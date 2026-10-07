/**
 * VaultLevel layout composition (`levels/VaultLevel.java`, tag `v3.3.8`).
 *
 * First wired half of R058d: the 25 rooms from `vaultLevelRoomKinds()` placed
 * through the port's own `FigureEightBuilder`/`layoutAndCreateLevel` pipeline
 * (the mining branch's shape in `spdLevelGen/miningLevel.ts`), painted per
 * kind, with the ten loot rolls dropped afterwards. Deliberate divergences
 * from Java, all rowed: Java tiles the rooms on a `GridBuilder` grid honoring
 * each room's `maxConnections` (no port equivalent - the meta table carries
 * the constraints for the future), and the `CityLevel` water/grass/deco
 * passes are not applied. Still open: the branch entry/exit, the
 * `CrystalKey` gate, the `EscapeCrystal`, transitions, the no-respawn rule,
 * and the actor/flame placement the R058e kernels will drive.
 */

import { Room } from './room';
import { PaintLevel, Terrain, isPassableTerrain } from './paintLevel';
import { FigureEightBuilder } from './figureEightBuilder';
import { layoutAndCreateLevel, placeDoors } from './regularPainter';
import { Cat, generatedGroundKind, randomUsingDefaults, setGeneratorDepth, type GenItem } from '../items/generator';
import { SpdRandom } from '../spdRng';
import { VAULT_ROOM_META, rollVaultLongWide, type VaultRoomKind } from './rooms/quest/vault/vaultRoomMeta';
import { VaultPaintLevel } from './rooms/quest/vault/vaultTypes';
import { paintVaultRoom } from './rooms/quest/vault/vaultRooms';
import { VAULT_LEVEL_LOOT_DRAWS, VAULT_LEVEL_LOOT_ONE_OF, isVaultLevelLootBanned, vaultLevelRoomKinds } from './rooms/quest/vault/vaultLevel';
import type { VaultGroundItem } from './rooms/quest/vault/vaultTypes';

export interface VaultPlacedRoom {
	kind: VaultRoomKind;
	room: Room;
}

export interface VaultLevelResult {
	paint: VaultPaintLevel;
	rooms: VaultPlacedRoom[];
	attempts: number;
	lootDropped: number;
	lootBanned: number;
}

/** Size one room from the meta: fixed rects verbatim, standards LARGE. */
function sizeVaultRoom(kind: VaultRoomKind, room: Room): void {
	const meta = VAULT_ROOM_META[kind];
	if (meta.fixedWidth !== undefined && meta.fixedHeight !== undefined) {
		room.left = 0; room.top = 0;
		room.right = meta.fixedWidth - 1; room.bottom = meta.fixedHeight - 1;
		return;
	}
	//`StandardRoom`'s constructor initializer already burned one chances draw;
	//pin LARGE like the meta's `{0,1,0}` (GIANT for `long`) then roll the rect.
	room.setSizeCat(kind === 'long' ? 2 : 1, kind === 'long' ? 2 : 1);
	room.setSize();
}

/** `VaultLevel.build()` loot rolls: ten `oneOf` picks, regrowth rolls dropped. */
function rollVaultLoot(): { kept: GenItem[]; banned: number } {
	const kept: GenItem[] = [];
	let banned = 0;
	for (let i = 0; i < VAULT_LEVEL_LOOT_DRAWS; i++) {
		const item = randomUsingDefaults(SpdRandom.element(VAULT_LEVEL_LOOT_ONE_OF));
		if (item.cat === Cat.WAND && isVaultLevelLootBanned(item.cls)) { banned++; continue; }
		kept.push(item);
	}
	return { kept, banned };
}

/** `Level.randomDropCell()`: a passable, unoccupied, trap-free cell, up to 100 tries. */
function randomVaultDropCell(level: PaintLevel): number {
	for (let tries = 0; tries < 100; tries++) {
		const pos = SpdRandom.int(level.map.length);
		const terrain = level.map[pos]!;
		if (isPassableTerrain(terrain) && !level.findHeap(pos) && !level.findMob(pos) && !level.traps.has(pos)) return pos;
	}
	return -1;
}

/**
 * `VaultLevel` from `build()` onward, for the vault branch depths. Mirrors the
 * treasure rooms' shared prize pattern (`dropVaultWeaponChest`): the roll is
 * uncursed and the heap carries uncursed/levelKnown/cursedKnown ("not true
 * ID"), floor-dropped instead of chested.
 */
export function generateVaultLevel(depth: number): VaultLevelResult {
	setGeneratorDepth(depth);
	//Java's `build()` prologue order: the loot rolls come before `super.build()`.
	const loot = rollVaultLoot();

	//The entrance rides `RoomKind 'entrance'` so the builder seats the loop on
	//it; every other room is a plain standard rect with its kind alongside.
	const placed: VaultPlacedRoom[] = vaultLevelRoomKinds().map((kind) => {
		const room = kind === 'entrance' ? new Room('entrance') : new Room('standard', 'empty');
		if (kind !== 'entrance') sizeVaultRoom(kind, room);
		else { room.setSizeCat(1, 1); room.setSize(); }
		return { kind, room };
	});

	const builder = new FigureEightBuilder();
	builder.pathLength = Math.fround(0.8);
	builder.pathLenJitterChances = [1];
	builder.pathTunnelChances = [1];
	builder.branchTunnelChances = [1];
	const initial = placed.map((p) => p.room);
	SpdRandom.shuffle(initial);
	let rooms: Room[] | null = null;
	let attempts = 0;
	const MAX_ATTEMPTS = 200;
	while (rooms === null && attempts < MAX_ATTEMPTS) {
		attempts++;
		for (const r of initial) { r.neigbours = []; r.connected.clear(); }
		rooms = builder.build(initial.slice(), depth);
	}
	if (!rooms) throw new Error(`generateVaultLevel: failed to converge after ${MAX_ATTEMPTS} attempts (depth ${depth})`);

	const level = layoutAndCreateLevel(rooms, null, 3, [], (w, h, background, items) => new VaultPaintLevel(w, h, background, items)) as VaultPaintLevel;
	const byRoom = new Map<Room, VaultRoomKind>(placed.map((p) => [p.room, p.kind]));
	SpdRandom.shuffle(rooms);
	for (const r of rooms) {
		placeDoors(r);
		const kind = byRoom.get(r);
		//Tunnel rooms the builder inserts have no vault kind and paint standard.
		if (kind === undefined) continue;
		paintVaultRoom(kind, level, r, kind === 'long' ? rollVaultLongWide() : false);
	}

	let dropped = 0;
	for (const item of loot.kept) {
		const cell = randomVaultDropCell(level);
		if (cell < 0) continue;
		item.cursed = false;
		const heap = level.drop(generatedGroundKind(item), cell) as VaultGroundItem | undefined;
		if (!heap) continue;
		heap.uncursed = true;
		heap.levelKnown = true;
		heap.cursedKnown = true;
		dropped++;
	}
	return { paint: level, rooms: placed, attempts, lootDropped: dropped, lootBanned: loot.banned };
}
