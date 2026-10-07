/**
 * `levels/VaultLevel.java` (tag `v3.3.8`; ROADMAP R058d): the Imp quest's vault, branch 1 at depths 16-19. In
 * `v3.3.8` it is a deliberately unfinished developer tester area (the City's "Developer Message" window says so):
 * a `GridBuilder` grid of 11x11 rooms - trap/sentry/laser/rat puzzles each guarding a weapon, armor, wand or ring -
 * ending in a 21x21 `VaultFinalRoom` with nothing in it.
 *
 * The caller pushes the branch's own `Dungeon.seedCurDepth()` generator (branch 1) around this. A branch level
 * skips `Level.create()`'s item-queue and feeling prologue (`!bossLevel() && branch == 0`), so the first draws are
 * `VaultLevel.build()`'s ten loot rolls, then `RegularLevel.build()`'s `initRooms()` (each room's constructor draws
 * its `sizeCat`), `Random.shuffle`, the builder, `RegularPainter.paint()`, and last `VaultLevel.createItems()`.
 */
import { Room, isEntranceRoom, type StandardRoomKind } from './room';
import { GridBuilder } from './gridBuilder';
import { PaintLevel, Terrain, isPassableTerrain } from './paintLevel';
import { layoutAndCreateLevel, placeDoors, paintDoorsForDepth, paintWater, paintGrass, isSolidTerrain } from './regularPainter';
import { paintStandardRoom } from './rooms/standard/registry';
import { VaultPaintLevel } from './rooms/quest/vault/vaultTypes';
import { decorateCityBasis } from './cityDecorate';
import { SpdRandom } from '../spdRng';
import { Cat, setGeneratorDepth, randomUsingDefaults, generatedGroundKind, type GenItem } from '../items/generator';

/**
 * `VaultLevel.initRooms()`'s room list, in Java order: `[kind, count]`. `VaultLongRoom` additionally rolls
 * `wide` in its field initializer. All 24 rooms are in the list since R058f landed.
 */
const VAULT_ROOM_PLAN: readonly (readonly [StandardRoomKind | 'vaultFinal', number])[] = [
	['vaultEntrance', 1],
	['vaultRing', 2], ['vaultCircle', 2], ['vaultCross', 2], ['vaultQuadrants', 2], ['vaultRings', 2],
	['vaultEnemyCenter', 2], ['vaultSimpleEnemyTreasure', 1], ['alternatingTraps', 1], ['vaultLasers', 1],
	['vaultLaserTreasure', 1], ['vaultFlamePath', 1],
	['vaultBookcaseTreasure', 1], ['vaultSingleEnemyTreasure', 1],
	['vaultMultipleEnemyTreasure', 1], ['vaultManyScans', 1],
	['vaultLong', 2],
	['vaultFinal', 1],
];


/** The vault's loot, by the opaque token the level's `itemsToSpawn` queue carries (see `rollVaultLoot`). */
const vaultTokenItems = new Map<string, GenItem>();

/** The generated item behind a vault queue token, or undefined for a plain queued kind. */
export function vaultTokenItem(token: string): GenItem | undefined {
	return vaultTokenItems.get(token);
}

/**
 * Drops a generated item as the vault rooms do: `level.drop(item, cell)` after the "not true ID" marking
 * (`levelKnown = cursedKnown = true`) and the curse stripping the callers perform. `chest` mirrors
 * `.type = Heap.Type.CHEST` (a plain `HEAP` otherwise). The item's upgrade level rides along.
 */
export function dropVaultItem(level: PaintLevel, item: GenItem, cell: number, chest: boolean): void {
	const heap = level.drop(generatedGroundKind(item), cell, chest ? 'chest' : undefined);
	if (!heap) return;
	heap.level = item.level;
	heap.cursedKnown = true;
}

/**
 * `item.cursed` stripping that every vault loot site repeats: `cursed = false`, and a curse enchant/glyph is
 * removed (`enchant(null)`/`inscribe(null)`). The port's `GenItem` carries only whether the roll was cursed and
 * whether it took a good enchant, never the enchant itself, so clearing `cursed` is the whole operation here.
 */
export function uncurse(item: GenItem): GenItem {
	return item.cursed ? { ...item, cursed: false } : item;
}

function newToken(item: GenItem): string {
	const token = `vaultItem:${vaultTokenItems.size}`;
	vaultTokenItems.set(token, item);
	return token;
}

/**
 * The rooms' `Item i = level.findPrizeItem(); if (i != null) level.drop(i, cell)` drops a queue token as the heap's
 * kind (the queue holds opaque tokens, see `rollVaultLoot`); once painting is done, swap each such heap for the
 * generated item it stands for: its family/class kind, upgrade level and the "not true ID" `cursedKnown` mark.
 */
function resolvePrizeHeaps(level: PaintLevel): void {
	for (const heap of level.groundItems) {
		const item = vaultTokenItems.get(heap.kind);
		if (!item) continue;
		heap.kind = generatedGroundKind(item);
		heap.level = item.level;
		heap.cursedKnown = true;
	}
}

/**
 * `VaultLevel.build()`: `itemsToSpawn.clear()`, then ten `Generator.randomUsingDefaults(Random.oneOf(WEP_T2,
 * WEP_T2, ARMOR, ARMOR, WAND, RING))` rolls (a `WandOfRegrowth` is skipped - "it can be used to farm HP regen"),
 * uncursed and marked known. The tokens are what `addItemToSpawn` queues.
 */
function rollVaultLoot(): string[] {
	vaultTokenItems.clear();
	const queue: string[] = [];
	const cats = [Cat.WEP_T2, Cat.WEP_T2, Cat.ARMOR, Cat.ARMOR, Cat.WAND, Cat.RING];
	for (let i = 0; i < 10; i++) {
		const item = randomUsingDefaults(cats[SpdRandom.int(cats.length)]!);
		if (item.cls === 'WandOfRegrowth') continue;
		queue.push(newToken(uncurse(item)));
	}
	return queue;
}

/** `VaultLevel.initRooms()` (the ported subset). `roomEntrance` is the entrance room of the returned list. */
function initRooms(): Room[] {
	const rooms: Room[] = [];
	for (const [kind, count] of VAULT_ROOM_PLAN) {
		for (let i = 0; i < count; i++) {
			if (kind === 'vaultFinal') {
				rooms.push(new Room('special', undefined, 'vaultFinal'));
				continue;
			}
			const room = new Room('standard', kind);
			//`VaultLongRoom`'s `private boolean wide = Random.Int(2) == 0;` runs after StandardRoom's `setSizeCat()`.
			if (kind === 'vaultLong') room.vaultWide = SpdRandom.int(2) === 0;
			rooms.push(room);
		}
	}
	return rooms;
}

/** `Room.canPlaceItem(p, level)` for the vault's rooms: `Room`'s default is `inside(p)`; the treasure rooms, the
 *  simple enemy treasure room and the alternating-traps room refuse every cell (the last one's `p == center()` is a
 *  reference comparison on a freshly allocated `Point`, so it never holds). */
function canPlaceItem(room: Room, x: number, y: number): boolean {
	switch (room.standardKind) {
		case 'vaultBookcaseTreasure': case 'vaultFlamePath': case 'vaultLaserTreasure': case 'vaultManyScans':
		case 'vaultMultipleEnemyTreasure': case 'vaultSingleEnemyTreasure':
		case 'vaultSimpleEnemyTreasure': case 'alternatingTraps':
			return false;
	}
	return x > room.left && y > room.top && x < room.right && y < room.bottom;
}

/** Traps whose cell destroys an item (`RegularLevel.randomDropCell()`'s list). */
const ITEM_DESTROYING_TRAPS = new Set(['burning', 'blazing', 'chilling', 'frost', 'explosive', 'disintegration', 'pitfall']);

/**
 * `RegularLevel.randomDropCell()` = `randomDropCell(StandardRoom.class)`: up to 100 tries, each reshuffling the
 * level's rooms (`randomRoom()`) to take the first `StandardRoom`, skipping the entrance room, then one
 * `room.random()` point that is passable, not solid, not the transition cell (`exit()` falls back to the entrance
 * transition on a level with no regular exit), heap-free, accepted by `canPlaceItem` and mob-free.
 */
function randomDropCell(level: PaintLevel, rooms: Room[], roomEntrance: Room, entranceCell: number): number {
	for (let tries = 100; tries > 0; tries--) {
		SpdRandom.shuffle(rooms);
		const room = rooms.find((r) => r.kind === 'standard');
		if (!room) return -1;
		if (room === roomEntrance) continue;
		const p = room.random();
		const pos = level.pointToCell(p);
		const terrain = level.map[pos]!;
		if (isPassableTerrain(terrain) && !isSolidTerrain(terrain)
			&& pos !== entranceCell && !level.findHeap(pos) && canPlaceItem(room, p.x, p.y) && !level.findMob(pos)) {
			const trap = level.traps.get(pos);
			if (!trap || !ITEM_DESTROYING_TRAPS.has(trap.kind)) return pos;
		}
	}
	return -1;
}

/**
 * `VaultLevel.createItems()` ("copypasta from super.createItems"): every queued item goes to a `randomDropCell()`
 * as a plain heap (rooms' `findPrizeItem()` already took theirs off the queue), flattening a high or furrowed grass
 * cell to `GRASS` first.
 */
function createVaultItems(level: PaintLevel, rooms: Room[], roomEntrance: Room, entranceCell: number): void {
	const queue = level.itemsToSpawn.splice(0, level.itemsToSpawn.length);
	for (const token of queue) {
		const cell = randomDropCell(level, rooms, roomEntrance, entranceCell);
		//Java would index the heaps with -1 and throw; a vault with no free cell is a generation failure, never a crash.
		if (cell < 0) continue;
		const item = vaultTokenItems.get(token);
		if (item) dropVaultItem(level, item, cell, false);
		else level.drop(token, cell);
		if (level.map[cell] === Terrain.HIGH_GRASS || level.map[cell] === Terrain.FURROWED_GRASS) level.map[cell] = Terrain.GRASS;
	}
}

export interface VaultLevelResult {
	paint: VaultPaintLevel;
	rooms: Room[];
	attempts: number;
}

/**
 * `VaultLevel` from `build()` onward, for one vault floor. `CityLevel.painter()` supplies the painter: water 0.30
 * (smoothness 4), grass 0.20 (3), `CityPainter.decorate()`, and `nTraps()` is overridden to 0 so no random traps.
 */
export function generateVaultLevel(depth: number): VaultLevelResult {
	setGeneratorDepth(depth);
	const loot = rollVaultLoot();

	const builder = new GridBuilder();
	const initial = initRooms();
	const roomEntrance = initial.find(isEntranceRoom);
	if (!roomEntrance) throw new Error('generateVaultLevel: no entrance room');
	SpdRandom.shuffle(initial);

	let rooms: Room[] | null = null;
	let attempts = 0;
	const MAX_ATTEMPTS = 200;
	while (rooms === null && attempts < MAX_ATTEMPTS) {
		attempts++;
		for (const r of initial) { r.neigbours = []; r.connected.clear(); }
		rooms = builder.build(initial.slice());
	}
	if (!rooms) throw new Error(`generateVaultLevel: failed to converge after ${MAX_ATTEMPTS} attempts (depth ${depth})`);

	//RegularPainter.paint(): the bounds/shift/setSize prologue, shuffle, doors + room paint, paintDoors.
	const level = layoutAndCreateLevel(rooms, null, undefined, loot, (w, h, background, items) => new VaultPaintLevel(w, h, background, items)) as VaultPaintLevel;
	SpdRandom.shuffle(rooms);
	for (const r of rooms) {
		placeDoors(r);
		paintStandardRoom(level, r, depth);
	}
	paintDoorsForDepth(level, rooms, depth, null);
	resolvePrizeHeaps(level);

	//"use a separate RNG here so that extra painting variance doesn't affect the rest of levelgen"
	SpdRandom.pushGenerator(SpdRandom.long());
	try {
		paintWater(level, rooms, Math.fround(0.30), 4);
		paintGrass(level, rooms, Math.fround(0.20), 3);
		decorateCityBasis(level, depth);
	} finally {
		SpdRandom.popGenerator();
	}

	const entrance = level.transitions.find((t) => t.type === 'branchEntrance');
	if (!entrance) throw new Error('generateVaultLevel: the entrance room placed no transition');
	createVaultItems(level, rooms, roomEntrance, entrance.pos);
	return { paint: level, rooms, attempts };
}
