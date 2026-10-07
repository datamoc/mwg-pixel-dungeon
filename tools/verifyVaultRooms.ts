import assert from 'node:assert/strict';
import { Room, Door, DoorType } from '../src/spdLevelGen/room';
import { PaintLevel, Terrain } from '../src/spdLevelGen/paintLevel';
import { SPECIAL_ROOM_META } from '../src/spdLevelGen/room';
import { impQuestSpawnRooms, resetImpQuestRunState } from '../src/spdLevelGen/impQuest';
import { paintImpVaultRoom } from '../src/spdLevelGen/rooms/special/impRoom';
import { portedFloor, primeRunState } from '../src/spdLevelGen/gameBridge';
import { SpdRandom } from '../src/spdRng';
import { VaultPaintLevel, firstDoor } from '../src/spdLevelGen/rooms/quest/vault/vaultTypes';
import {
	paintVaultCircleRoom, paintVaultCrossRoom, paintVaultEntranceRoom, paintVaultFinalRoom, paintVaultQuadrantsRoom,
} from '../src/spdLevelGen/rooms/quest/vault/vaultStructureRooms';
import {
	paintVaultEnemyCenterRoom, paintVaultLongRoom, paintVaultRingRoom, paintVaultRingsRoom, paintVaultSimpleEnemyTreasureRoom,
} from '../src/spdLevelGen/rooms/quest/vault/vaultRatRooms';
import { paintAlternatingTrapsRoom, paintVaultLasersRoom } from '../src/spdLevelGen/rooms/quest/vault/vaultTrapRooms';
import type { VaultGroundItem } from '../src/spdLevelGen/rooms/quest/vault/vaultTypes';
import {
	paintVaultBookcaseTreasureRoom, paintVaultFlamePathRoom, paintVaultLaserTreasureRoom, paintVaultManyScansRoom,
	paintVaultMultipleEnemyTreasureRoom, paintVaultSingleEnemyTreasureRoom,
} from '../src/spdLevelGen/rooms/quest/vault/vaultTreasureRooms';
import { Cat, generatedGroundKind, randomUsingDefaults } from '../src/items/generator';
import { VAULT_ROOM_PAINTERS, paintVaultRoom } from '../src/spdLevelGen/rooms/quest/vault/vaultRooms';
import { VAULT_ROOM_META, rollVaultLongWide, vaultCanConnectExtra, vaultLongDimensions, type VaultRoomKind } from '../src/spdLevelGen/rooms/quest/vault/vaultRoomMeta';
import { VAULT_LEVEL_LOOT_DRAWS, VAULT_LEVEL_LOOT_ONE_OF, isVaultLevelLootBanned, vaultLevelRoomKinds } from '../src/spdLevelGen/rooms/quest/vault/vaultLevel';
import { generateVaultLevel } from '../src/spdLevelGen/vaultBranchLevel';

/**
 * Pins for the 19 `levels/rooms/quest/vault/**` painters and their static data (tag `v3.3.8`; ROADMAP R058f):
 * pure functions over a `VaultPaintLevel` and a `Room`-shaped rect, not yet wired into a level (R058d/e own the
 * VaultLevel, GridBuilder and the actor classes). Each section builds a bare level, paints one room on a seeded
 * stream and checks the terrain, the recorded vault actors/traps/items and the documented RNG behaviour.
 */
const W = 40, H = 40;
const seeds = [1n, 7n, 42n, 123456789n, 999999999999n, 31337n, 2024n, 555n, 88n, 9n, 77n, 5150n];

type Side = 'left' | 'right' | 'top' | 'bottom';

function makeRoom(left: number, top: number, w: number, h: number, door?: { side: Side; offset: number } | Door[]): Room {
	const room = new Room('standard', 'empty');
	room.left = left; room.top = top; room.right = left + w - 1; room.bottom = top + h - 1;
	const doors: Door[] = Array.isArray(door) ? door : [];
	if (door && !Array.isArray(door)) {
		const d = new Door();
		if (door.side === 'left') { d.x = room.left; d.y = room.top + door.offset; }
		else if (door.side === 'right') { d.x = room.right; d.y = room.top + door.offset; }
		else if (door.side === 'top') { d.x = room.left + door.offset; d.y = room.top; }
		else { d.x = room.left + door.offset; d.y = room.bottom; }
		doors.push(d);
	}
	doors.forEach((d, i) => room.connected.set(new Room('standard', 'empty'), d));
	return room;
}

function at(level: VaultPaintLevel, x: number, y: number): number { return level.map[x + y * level.w]; }
function cell(x: number, y: number): number { return x + y * W; }

/** Runs `fn` on a fresh level with the generator seeded, and returns the level. */
function paint(seed: bigint, fn: (level: VaultPaintLevel) => void): VaultPaintLevel {
	SpdRandom.pushGenerator(seed);
	try {
		const level = new VaultPaintLevel(W, H);
		fn(level);
		return level;
	} finally {
		SpdRandom.popGenerator();
	}
}

function assertRing(level: VaultPaintLevel, room: Room, label: string): void {
	for (let x = room.left; x <= room.right; x++) {
		assert.equal(at(level, x, room.top), Terrain.WALL, `${label}: top wall ${x}`);
		assert.equal(at(level, x, room.bottom), Terrain.WALL, `${label}: bottom wall ${x}`);
	}
	for (let y = room.top; y <= room.bottom; y++) {
		assert.equal(at(level, room.left, y), Terrain.WALL, `${label}: left wall ${y}`);
		assert.equal(at(level, room.right, y), Terrain.WALL, `${label}: right wall ${y}`);
	}
}

// ---------------------------------------------------------------------------------------------------------------
// Static data
// ---------------------------------------------------------------------------------------------------------------
{
	const kinds = Object.keys(VAULT_ROOM_META) as VaultRoomKind[];
	assert.equal(kinds.length, 18, '18 concrete vault room classes (+ the abstract VaultTreasureRoom base = 19 files)');
	for (const k of ['bookcaseTreasure', 'flamePath', 'laserTreasure', 'manyScans', 'multipleEnemyTreasure', 'singleEnemyTreasure'] as const) {
		const m = VAULT_ROOM_META[k];
		assert.deepEqual([m.fixedWidth, m.fixedHeight, m.maxConnections, m.canPlaceItem, m.canMerge], [11, 11, 1, false, false], `${k}: VaultTreasureRoom base data`);
	}
	assert.equal(VAULT_ROOM_META.singleEnemyTreasure.canPlaceGrass, false);
	assert.equal(VAULT_ROOM_META.entrance.maxConnections, 2);
	assert.equal(VAULT_ROOM_META.entrance.isEntrance, true);
	assert.equal(VAULT_ROOM_META.final.isExit, true);
	assert.deepEqual([VAULT_ROOM_META.final.fixedWidth, VAULT_ROOM_META.final.fixedHeight, VAULT_ROOM_META.final.base], [21, 21, 'special']);
	assert.deepEqual(VAULT_ROOM_META.long.sizeCatProbs, [0, 0, 1]);
	assert.deepEqual(VAULT_ROOM_META.circle.sizeCatProbs, [0, 1, 0]);
	assert.equal(VAULT_ROOM_META.lasers.canMerge, 'standard');

	// canConnect extras, evaluated on an odd-sized (no RNG) 13x13 room centred on (20, 20)
	const room = makeRoom(14, 14, 13, 13);
	const c = { x: 20, y: 20 };
	assert.equal(vaultCanConnectExtra('cross', room, { x: c.x + 1, y: 14 }), true);
	assert.equal(vaultCanConnectExtra('cross', room, { x: c.x + 2, y: 14 }), false);
	assert.equal(vaultCanConnectExtra('quadrants', room, { x: c.x, y: 14 }), false);
	assert.equal(vaultCanConnectExtra('quadrants', room, { x: c.x + 1, y: 14 }), true);
	assert.equal(vaultCanConnectExtra('flamePath', room, { x: c.x + 1, y: 14 }), false, 'flamePath refuses doors within 1 of the centre column/row');
	assert.equal(vaultCanConnectExtra('flamePath', room, { x: c.x + 2, y: 14 }), true);
	assert.equal(vaultCanConnectExtra('multipleEnemyTreasure', room, { x: c.x + 3, y: 14 }), true);
	assert.equal(vaultCanConnectExtra('multipleEnemyTreasure', room, { x: c.x + 4, y: 14 }), false);
	assert.equal(vaultCanConnectExtra('singleEnemyTreasure', room, { x: c.x + 2, y: 14 }), true);
	assert.equal(vaultCanConnectExtra('singleEnemyTreasure', room, { x: c.x + 3, y: 14 }), false);
	assert.equal(vaultCanConnectExtra('ring', room, { x: 14, y: 14 }), true, 'kinds without an override accept anything');
}

// ---------------------------------------------------------------------------------------------------------------
// VaultEntranceRoom / VaultFinalRoom
// ---------------------------------------------------------------------------------------------------------------
for (const seed of seeds) {
	const room = makeRoom(5, 6, 12, 11, { side: 'left', offset: 4 });
	const level = paint(seed, (l) => paintVaultEntranceRoom(l, room));
	assertRing(level, room, `entrance ${seed}`);
	for (let y = room.top + 1; y < room.bottom; y++) for (let x = room.left + 1; x < room.right; x++) {
		assert.equal(at(level, x, y), Terrain.EMPTY, `entrance ${seed}: interior ${x},${y}`);
	}
	assert.equal(firstDoor(room).type, DoorType.REGULAR, 'entrance door REGULAR');
	assert.equal(level.branchEntrances.length, 1, 'one BRANCH_ENTRANCE');
	const p = level.cellToPoint(level.branchEntrances[0].pos);
	assert.ok(p.x >= room.left + 2 && p.x <= room.right - 2 && p.y >= room.top + 2 && p.y <= room.bottom - 2, `entrance ${seed}: random(2) bounds`);
	assert.equal(level.branchEntrances[0].destBranch, 0);

	const final = makeRoom(8, 8, 21, 21, { side: 'bottom', offset: 10 });
	const fl = paint(seed, (l) => paintVaultFinalRoom(l, final));
	assertRing(fl, final, `final ${seed}`);
	for (let x = final.left + 1; x < final.right; x++) {
		assert.equal(at(fl, x, final.top + 1), Terrain.REGION_DECO_ALT, 'final: REGION_DECO_ALT ring');
		if (x !== final.left + 10) assert.equal(at(fl, x, final.bottom - 1), Terrain.REGION_DECO_ALT, 'final: REGION_DECO_ALT ring (bottom)');
	}
	assert.equal(at(fl, final.left + 2, final.top + 2), Terrain.EMPTY_SP, 'final: EMPTY_SP floor');
	assert.equal(at(fl, final.left + 10, final.top + 10), Terrain.EMPTY_SP, 'final: centre floor');
	//drawInside(door, 2, EMPTY_SP) from the bottom door: the two cells above it, the second one cutting through the ring
	assert.equal(at(fl, final.left + 10, final.bottom - 1), Terrain.EMPTY_SP, 'final: approach cell 1 overwrites the ring');
	assert.equal(at(fl, final.left + 10, final.bottom - 2), Terrain.EMPTY_SP, 'final: approach cell 2');
	assert.equal(firstDoor(final).type, DoorType.REGULAR);
}

// ---------------------------------------------------------------------------------------------------------------
// VaultCircleRoom / VaultCrossRoom / VaultQuadrantsRoom
// ---------------------------------------------------------------------------------------------------------------
{
	const widths = new Set<number>();
	for (const seed of seeds) for (const [w, h] of [[11, 11], [12, 13], [10, 14], [13, 12]]) {
		const room = makeRoom(9, 9, w, h, { side: 'top', offset: Math.floor(w / 2) });
		const level = paint(seed, (l) => paintVaultCircleRoom(l, room));
		const label = `circle ${seed} ${w}x${h}`;
		assertRing(level, room, label);
		assert.equal(level.vaultMobs.length, 1, `${label}: one sentry`);
		const s = level.vaultMobs[0];
		assert.ok(s.kind === 'vaultSentry');
		assert.equal(level.map[s.pos], Terrain.PEDESTAL, `${label}: the sentry stands on the PEDESTAL (single centre roll)`);
		assert.equal(s.scanLength, Math.fround(4.49));
		widths.add(s.scanWidth);
		const expectedSteps = s.scanWidth === 90 ? [8, 1] : s.scanWidth === 45 ? [8, 2] : [6, 4];
		assert.deepEqual([s.scanDirs.length, s.scanDirs[0].length], expectedSteps, `${label}: scan shape for ${s.scanWidth}`);
		for (const step of s.scanDirs) for (const target of step) {
			const t = level.cellToPoint(target);
			assert.ok(t.x >= room.left && t.x <= room.right && t.y >= room.top && t.y <= room.bottom, `${label}: scan target inside the room`);
		}
		assert.equal(at(level, room.left + 2, room.top + 2), Terrain.EMPTY, `${label}: inner fill`);
		assert.equal(at(level, room.left + 4, room.top + 1), Terrain.EMPTY, `${label}: horizontal arm`);
		assert.equal(at(level, room.left + 1, room.top + 4), Terrain.EMPTY, `${label}: vertical arm`);
		assert.equal(at(level, room.left + 1, room.top + 1), Terrain.WALL, `${label}: corner stays a wall`);
		assert.equal(at(level, room.left + Math.floor(w / 2), room.top + 1), Terrain.EMPTY, `${label}: door approach (4 cells)`);
		assert.equal(firstDoor(room).type, DoorType.REGULAR);
	}
	assert.deepEqual([...widths].sort((a, b) => a - b), [22.5, 45, 90], 'all three Random.Int(4) scan patterns occur');

	for (const seed of seeds) for (const [w, h] of [[11, 11], [12, 12], [14, 10]]) {
		const room = makeRoom(9, 9, w, h, { side: 'left', offset: 3 });
		const level = paint(seed, (l) => paintVaultCrossRoom(l, room));
		const label = `cross ${seed} ${w}x${h}`;
		const s = level.vaultMobs[0];
		assert.ok(s.kind === 'vaultSentry');
		assert.equal(level.map[s.pos], Terrain.PEDESTAL, `${label}: sentry on the pedestal`);
		assert.deepEqual([s.scanLength, s.scanWidth, s.afterScanCooldown], [4, 90, 2], `${label}: sentry parameters`);
		assert.deepEqual(s.scanDirs, [[s.pos - 1], [s.pos - W], [s.pos + 1], [s.pos + W]], `${label}: four cardinal scans`);
		assert.equal(at(level, room.left + 4, room.top + 1), Terrain.EMPTY, `${label}: horizontal arm`);
		assert.equal(at(level, room.left + 1, room.top + 1), Terrain.WALL, `${label}: no inner fill, corners are walls`);
		assert.equal(at(level, room.left + 2, room.top + 2), Terrain.WALL, `${label}: only the two arms are open`);
	}

	for (const seed of seeds) for (const [w, h] of [[11, 11], [12, 13]]) {
		const room = makeRoom(9, 9, w, h, { side: 'right', offset: 2 });
		let centre = { x: 0, y: 0 };
		const level = paint(seed, (l) => {
			paintVaultQuadrantsRoom(l, room);
		});
		const label = `quadrants ${seed} ${w}x${h}`;
		assert.equal(level.vaultMobs.length, 0, `${label}: the unused VaultLaser is never added`);
		const statues: number[] = [];
		level.map.forEach((t, i) => { if (t === Terrain.STATUE) statues.push(i); });
		assert.equal(statues.length, 1, `${label}: one central STATUE`);
		centre = level.cellToPoint(statues[0]);
		assert.ok(Math.abs(centre.x - (room.left + room.right) / 2) <= 1 && Math.abs(centre.y - (room.top + room.bottom) / 2) <= 1, `${label}: STATUE at the centre`);
		for (let i = 1; i <= 3; i++) {
			assert.equal(at(level, room.left + i, centre.y), Terrain.WALL, `${label}: left stub ${i}`);
			assert.equal(at(level, room.right - i, centre.y), Terrain.WALL, `${label}: right stub ${i}`);
			assert.equal(at(level, centre.x, room.top + i), Terrain.WALL, `${label}: top stub ${i}`);
			assert.equal(at(level, centre.x, room.bottom - i), Terrain.WALL, `${label}: bottom stub ${i}`);
		}
		assert.equal(at(level, room.left + 1, room.top + 1), Terrain.EMPTY, `${label}: quadrant corner open`);
	}
}

// ---------------------------------------------------------------------------------------------------------------
// Rat rooms: EnemyCenter / Ring / Rings / Long / SimpleEnemyTreasure
// ---------------------------------------------------------------------------------------------------------------
{
	const sizes: [number, number][] = [[10, 10], [11, 11], [12, 14], [14, 13], [10, 14]];
	for (const seed of seeds) for (const [w, h] of sizes) {
		const label = `${seed} ${w}x${h}`;

		const ec = makeRoom(8, 8, w, h, { side: 'top', offset: 4 });
		const el = paint(seed, (l) => paintVaultEnemyCenterRoom(l, ec));
		assertRing(el, ec, `enemyCenter ${label}`);
		assert.equal(at(el, ec.left + 1, ec.top + 1), Terrain.EMPTY, `enemyCenter ${label}: outer ring`);
		assert.equal(at(el, ec.left + 2, ec.top + 2), Terrain.WALL, `enemyCenter ${label}: wall ring`);
		assert.equal(at(el, ec.left + 3, ec.top + 3), Terrain.EMPTY, `enemyCenter ${label}: inner floor`);
		assert.equal(at(el, ec.left + 2, ec.top + 3), Terrain.EMPTY, `enemyCenter ${label}: lane`);
		const ecRat = el.vaultMobs[0];
		assert.ok(ecRat.kind === 'vaultRat' && ecRat.wandering === true, `enemyCenter ${label}: wandering rat`);
		assert.notEqual(el.map[ecRat.pos], Terrain.WALL, `enemyCenter ${label}: rat on floor`);
		assert.equal(firstDoor(ec).type, DoorType.REGULAR);

		const ring = makeRoom(8, 8, w, h, { side: 'left', offset: 5 });
		const rl = paint(seed, (l) => paintVaultRingRoom(l, ring));
		assertRing(rl, ring, `ring ${label}`);
		assert.equal(at(rl, ring.left + 4, ring.top + 4), Terrain.WALL, `ring ${label}: solid core`);
		const rr = rl.vaultMobs[0];
		assert.ok(rr.kind === 'vaultRat' && rr.wandering === true && rr.wanderPositions?.length === 4, `ring ${label}: rat with four waypoints`);
		assert.notEqual(rl.map[rr.pos], Terrain.WALL, `ring ${label}: Java's level.solid[] loop is a no-op at paint time, so the rat could start in the core; here it never does`);
		assert.ok(rr.wanderPosIdx! >= 0 && rr.wanderPosIdx! <= 3, `ring ${label}: wanderPosIdx`);
		const corners = rr.wanderPositions!.map((p) => rl.cellToPoint(p));
		assert.deepEqual(corners.map((p) => p.x).sort(), [ring.left + 2, ring.left + 2, ring.right - 2, ring.right - 2].sort(), `ring ${label}: waypoint columns`);

		const rings = makeRoom(8, 8, w, h, { side: 'bottom', offset: 5 });
		const gl = paint(seed, (l) => paintVaultRingsRoom(l, rings));
		assertRing(gl, rings, `rings ${label}`);
		assert.equal(at(gl, rings.left + 3, rings.top + 3), Terrain.WALL, `rings ${label}: pillar`);
		assert.equal(at(gl, rings.right - 3, rings.bottom - 3), Terrain.WALL, `rings ${label}: pillar`);
		const gr = gl.vaultMobs[0];
		assert.ok(gr.kind === 'vaultRat' && gr.wandering === true, `rings ${label}: wandering rat`);
		assert.notEqual(gl.map[gr.pos], Terrain.WALL, `rings ${label}: rat on floor`);
		const allWaypoints = new Set<number>();
		for (const dx of [1, 5, 9]) for (const dy of [1, 5, 9]) allWaypoints.add(gl.pointToCell({ x: rings.left + dx, y: rings.top + dy }));
		for (const p of gr.wanderPositions!) {
			assert.ok(allWaypoints.has(p), `rings ${label}: waypoint is one of the nine`);
			assert.notEqual(gl.map[p], Terrain.WALL, `rings ${label}: no waypoint inside a wall`);
		}
		assert.equal(new Set(gr.wanderPositions).size, gr.wanderPositions!.length, `rings ${label}: shuffle keeps waypoints distinct`);
		if (w === 11 && h === 11) assert.equal(gr.wanderPositions!.length, 9, 'rings 11x11: all nine waypoints are floor');
		if (w === 10 || h === 10) assert.ok(gr.wanderPositions!.length < 9, `rings ${label}: offset 9 is the outer wall on a 10-wide room and is dropped`);
	}

	const wideSeen = new Set<boolean>();
	for (const seed of seeds) {
		SpdRandom.pushGenerator(seed);
		const wide = rollVaultLongWide();
		SpdRandom.popGenerator();
		wideSeen.add(wide);
		const { width, height } = vaultLongDimensions(wide);
		assert.deepEqual(wide ? [width, height] : [height, width], [21, 11]);
		const room = makeRoom(5, 5, width, height, { side: wide ? 'left' : 'top', offset: wide ? 5 : 10 });
		const level = paint(seed, (l) => { l.addItemToSpawn('potionOfHaste'); paintVaultLongRoom(l, room, wide); });
		const label = `long ${seed} wide=${wide}`;
		assertRing(level, room, label);
		if (wide) {
			assert.equal(at(level, room.left + 10, room.top + 5), Terrain.EMPTY, `${label}: centre pocket`);
			assert.equal(at(level, room.left + 6, room.top + 5), Terrain.WALL, `${label}: core wall`);
			assert.equal(at(level, room.left + 8, room.top + 4), Terrain.EMPTY, `${label}: pocket corner`);
			assert.equal(at(level, room.left + 7, room.top + 5), Terrain.WALL, `${label}: outside the pocket`);
		} else {
			assert.equal(at(level, room.left + 5, room.top + 10), Terrain.EMPTY, `${label}: centre pocket`);
			assert.equal(at(level, room.left + 4, room.top + 8), Terrain.EMPTY, `${label}: pocket corner`);
			assert.equal(at(level, room.left + 5, room.top + 7), Terrain.WALL, `${label}: outside the pocket`);
		}
		assert.equal(level.groundItems.length, 1, `${label}: the queued prize is dropped`);
		assert.equal(level.groundItems[0].kind, 'potionOfHaste');
		assert.equal(level.groundItems[0].pos, level.pointToCell({ x: room.left + (width - 1) / 2, y: room.top + (height - 1) / 2 }), `${label}: prize on the centre`);
		const rat = level.vaultMobs[0];
		assert.ok(rat.kind === 'vaultRat' && rat.wandering === true && rat.wanderPositions?.length === 18, `${label}: rat with 18 waypoints`);
		for (const p of [rat.pos, ...rat.wanderPositions!]) assert.notEqual(level.map[p], Terrain.WALL, `${label}: every position is floor`);
	}
	assert.equal(wideSeen.size, 2, 'both VaultLongRoom orientations occur');

	const layouts = new Set<string>();
	for (const seed of seeds) for (const [w, h] of [[11, 11], [13, 14]]) {
		const room = makeRoom(8, 8, w, h, { side: 'left', offset: 2 });
		const level = paint(seed, (l) => paintVaultSimpleEnemyTreasureRoom(l, room));
		const label = `simpleEnemyTreasure ${seed} ${w}x${h}`;
		assertRing(level, room, label);
		assert.equal(level.groundItems.length, 1, `${label}: one chest`);
		const chest = level.groundItems[0] as VaultGroundItem;
		assert.equal(chest.note, 'chest', `${label}: Heap.Type.CHEST`);
		assert.ok(chest.kind.startsWith('weapon|'), `${label}: a weapon (${chest.kind})`);
		assert.deepEqual([chest.uncursed, chest.levelKnown, chest.cursedKnown], [true, true, true], `${label}: not-true-ID flags`);
		assert.equal(level.map[chest.pos], Terrain.EMPTY_SP, `${label}: chest on the special floor`);
		const rat = level.vaultMobs[0];
		assert.ok(rat.kind === 'vaultRat' && rat.wandering === undefined, `${label}: sleeping rat`);
		assert.equal(level.map[rat.pos], Terrain.EMPTY_SP, `${label}: rat on the special floor`);
		const cr = level.cellToPoint(chest.pos), rp = level.cellToPoint(rat.pos);
		assert.deepEqual([Math.abs(cr.x - rp.x), Math.abs(cr.y - rp.y)], [1, 1], `${label}: chest diagonal to the rat`);
		layouts.add(`${cr.x - room.left},${cr.y - room.top}|${room.right - cr.x},${room.bottom - cr.y}`);
	}
	assert.ok(layouts.size >= 4, 'all four Random.Int(4) layouts occur');
}

// ---------------------------------------------------------------------------------------------------------------
// AlternatingTrapsRoom / VaultLasersRoom
// ---------------------------------------------------------------------------------------------------------------
for (const seed of seeds) for (const [w, h] of [[10, 10], [11, 12], [14, 14]]) {
	const label = `${seed} ${w}x${h}`;
	const room = makeRoom(8, 8, w, h, { side: 'top', offset: 3 });
	const level = paint(seed, (l) => { l.addItemToSpawn('potionOfHaste'); paintAlternatingTrapsRoom(l, room); });
	assertRing(level, room, `traps ${label}`);
	assert.equal(level.vaultFlameTraps.length, (w - 2) * (h - 2) - 1, `traps ${label}: every interior cell but the pedestal`);
	const ped: number[] = [];
	level.map.forEach((t, i) => { if (t === Terrain.PEDESTAL) ped.push(i); });
	assert.equal(ped.length, 1, `traps ${label}: one pedestal`);
	assert.equal(level.groundItems[0]?.pos, ped[0], `traps ${label}: the prize lies on the pedestal`);
	for (const t of level.vaultFlameTraps) {
		assert.equal(level.map[t.cell], Terrain.INACTIVE_TRAP, `traps ${label}: INACTIVE_TRAP tile`);
		assert.deepEqual([t.afterTriggerCD, t.triggers], [2, 1]);
		assert.ok(t.initialCD === 0 || t.initialCD === 1);
		assert.equal(level.traps.get(t.cell)?.kind, 'vaultFlameTrap');
	}
	//column-major toggle: consecutive cells of a column alternate (the pedestal still advances the toggle)
	const byCell = new Map(level.vaultFlameTraps.map((t) => [t.cell, t.initialCD]));
	assert.equal(byCell.get(cell(room.left + 1, room.top + 1)), 0, `traps ${label}: the first cell starts at 0`);
	const second = byCell.get(cell(room.left + 1, room.top + 2));
	if (second !== undefined) assert.equal(second, 1, `traps ${label}: the next cell alternates to 1`);

	const lroom = makeRoom(8, 8, w, h, { side: 'bottom', offset: 4 });
	const ll = paint(seed, (l) => paintVaultLasersRoom(l, lroom));
	assertRing(ll, lroom, `lasers ${label}`);
	const lasers = ll.vaultMobs.filter((m) => m.kind === 'vaultLaser');
	assert.equal(lasers.length, ll.vaultMobs.length);
	assert.ok(lasers.length >= 1, `lasers ${label}: at least one emitter`);
	for (const m of lasers) {
		assert.ok(m.kind === 'vaultLaser');
		assert.equal(ll.map[m.pos], Terrain.PEDESTAL, `lasers ${label}: emitter on a PEDESTAL`);
		assert.equal(m.laserDirs.length, 1);
		assert.equal(ll.map[m.laserDirs[0]], Terrain.EMPTY, `lasers ${label}: beam starts on floor`);
		const a = ll.cellToPoint(m.pos), b = ll.cellToPoint(m.laserDirs[0]);
		assert.equal(Math.abs(a.x - b.x) + Math.abs(a.y - b.y), 1, `lasers ${label}: beam target adjacent`);
		assert.ok(m.afterShotCooldown >= 3 && m.afterShotCooldown <= 7, `lasers ${label}: afterShotCooldown 3..7`);
		assert.ok(m.curCooldown >= 1 && m.curCooldown <= m.afterShotCooldown, `lasers ${label}: curCooldown 1..afterShotCooldown`);
		assert.equal(m.giveWarning, undefined, 'default warning kept');
	}
	assert.equal(new Set(lasers.map((m) => m.pos)).size, lasers.length, `lasers ${label}: one emitter per cell`);
	assert.equal(firstDoor(lroom).type, DoorType.REGULAR);
	assert.equal(at(ll, lroom.left + 4, lroom.bottom - 1), Terrain.EMPTY, `lasers ${label}: door approach`);
}

// ---------------------------------------------------------------------------------------------------------------
// Treasure rooms (11x11, one door)
// ---------------------------------------------------------------------------------------------------------------
{
	const sides: Side[] = ['left', 'top', 'right', 'bottom'];
	/** Every door spot the room's own `canConnect(Point)` allows (offsets 1..9 along each edge). */
	function doorSpots(kind: VaultRoomKind): { side: Side; offset: number }[] {
		const probe = makeRoom(8, 8, 11, 11);
		const out: { side: Side; offset: number }[] = [];
		for (const side of sides) for (let offset = 1; offset <= 9; offset++) {
			const p = side === 'left' ? { x: probe.left, y: probe.top + offset } : side === 'right' ? { x: probe.right, y: probe.top + offset }
				: side === 'top' ? { x: probe.left + offset, y: probe.top } : { x: probe.left + offset, y: probe.bottom };
			if (vaultCanConnectExtra(kind, probe, p)) out.push({ side, offset });
		}
		return out;
	}
	const inRect = (p: { x: number; y: number }, r: { left: number; top: number; right: number; bottom: number }) =>
		p.x >= r.left && p.x <= r.right && p.y >= r.top && p.y <= r.bottom;
	function chestOf(level: VaultPaintLevel, label: string): VaultGroundItem {
		const chests = level.groundItems.filter((g) => g.note === 'chest') as VaultGroundItem[];
		assert.equal(chests.length, 1, `${label}: exactly one chest`);
		assert.ok(chests[0].kind.startsWith('weapon|'), `${label}: a weapon chest (${chests[0].kind})`);
		assert.deepEqual([chests[0].uncursed, chests[0].levelKnown, chests[0].cursedKnown], [true, true, true], `${label}: not-true-ID flags`);
		return chests[0];
	}
	/** The weapon class the generator rolls on the same stream, for painters whose first draw is the weapon. */
	function expectedWeapon(seed: bigint, cat: Cat): string {
		SpdRandom.pushGenerator(seed);
		try { return generatedGroundKind(randomUsingDefaults(cat)); } finally { SpdRandom.popGenerator(); }
	}

	for (const seed of seeds) {
		// ---- Bookcase
		for (const spot of doorSpots('bookcaseTreasure')) for (const queued of [false, true]) {
			const room = makeRoom(8, 8, 11, 11, spot);
			const label = `bookcase ${seed} ${spot.side}@${spot.offset} prize=${queued}`;
			const level = paint(seed, (l) => { if (queued) l.addItemToSpawn('potionOfHaste'); paintVaultBookcaseTreasureRoom(l, room); });
			assertRing(level, room, label);
			assert.equal(firstDoor(room).type, DoorType.REGULAR);
			const peds: number[] = [];
			level.map.forEach((t, i) => { if (t === Terrain.PEDESTAL) peds.push(i); });
			assert.equal(peds.length, 2, `${label}: two pedestals`);
			const chest = chestOf(level, label);
			assert.ok(peds.includes(chest.pos), `${label}: the chest stands on a pedestal`);
			const other = peds.find((p) => p !== chest.pos)!;
			const door = firstDoor(room);
			const dist = (cellIdx: number) => { const q = level.cellToPoint(cellIdx); return Math.abs(q.x - door.x) + Math.abs(q.y - door.y); };
			assert.ok(dist(other) < dist(chest.pos), `${label}: the prize pedestal is the near one, the chest the far one`);
			assert.deepEqual(level.groundItems.some((g) => g.pos === other), queued, `${label}: the queued prize (if any) lies on the near pedestal`);
			assert.ok(level.itemsToSpawn.includes('potionOfLiquidFlame'), `${label}: PotionOfLiquidFlame queued`);
			assert.equal(level.itemsToSpawn.includes('potionOfHaste'), false, `${label}: findPrizeItem consumed the queued potion`);
			assert.ok(level.map.filter((t) => t === Terrain.BOOKSHELF).length >= 45 - 18 - 2, `${label}: bookcase block`);
			const inner = level.cellToPoint(chest.pos);
			assert.equal(at(level, door.x === room.left ? room.left + 1 : door.x === room.right ? room.right - 1 : door.x, door.y === room.top ? room.top + 1 : door.y === room.bottom ? room.bottom - 1 : door.y), Terrain.EMPTY_SP, `${label}: door approach`);
			assert.ok(inRect(inner, room), `${label}: chest inside`);
		}

		// ---- FlamePath
		for (const spot of doorSpots('flamePath')) for (const queued of [false, true]) {
			const room = makeRoom(8, 8, 11, 11, spot);
			const label = `flamePath ${seed} ${spot.side}@${spot.offset} prize=${queued}`;
			const level = paint(seed, (l) => { if (queued) l.addItemToSpawn('potionOfHaste'); paintVaultFlamePathRoom(l, room); });
			assertRing(level, room, label);
			assert.equal(firstDoor(room).type, DoorType.REGULAR);
			const { left, top, right, bottom } = room;
			const lanes = [
				{ left: left + 1, top: top + 1, right: left + 3, bottom: bottom - 1 }, { left: left + 1, top: top + 1, right: right - 1, bottom: top + 3 },
				{ left: right - 3, top: top + 1, right: right - 1, bottom: bottom - 1 }, { left: left + 1, top: bottom - 3, right: right - 1, bottom: bottom - 1 },
			];
			const chest = chestOf(level, label);
			assert.equal(level.map[chest.pos], Terrain.EMPTY_SP, `${label}: chest on the safe strip`);
			assert.ok(level.vaultFlameTraps.length > 0 && level.vaultFlameTraps.length <= 3 * 27, `${label}: three lane groups`);
			const seen = new Set<number>();
			for (const t of level.vaultFlameTraps) {
				assert.ok(!seen.has(t.cell), `${label}: overlapping lane cells are recorded once (last call wins)`);
				seen.add(t.cell);
				assert.ok(lanes.some((r) => inRect(level.cellToPoint(t.cell), r)), `${label}: trap inside a lane`);
				assert.deepEqual([t.afterTriggerCD, t.triggers], [5, 2], `${label}: trap cooldown 5, 2 triggers`);
				assert.ok(t.initialCD >= 0 && t.initialCD <= 8 + 4, `${label}: initial cooldown delay+offset`);
				assert.equal(level.map[t.cell], Terrain.INACTIVE_TRAP);
				assert.notEqual(chest.pos, t.cell, `${label}: no trap under the chest`);
			}
			//delays grow by exactly one per cell along a lane's direction of travel (central columns/rows belong to one lane only)
			const cd = new Map(level.vaultFlameTraps.map((t) => [t.cell, t.initialCD]));
			for (let y = top + 1; y <= bottom - 1; y++) for (let x = left + 4; x < right - 4; x++) {
				const a = cd.get(cell(x, y)), b = cd.get(cell(x + 1, y));
				if (a !== undefined && b !== undefined) assert.equal(Math.abs(a - b), 1, `${label}: horizontal lane delay step at ${x},${y}`);
			}
			for (let x = left + 1; x <= right - 1; x++) for (let y = top + 4; y < bottom - 4; y++) {
				const a = cd.get(cell(x, y)), b = cd.get(cell(x, y + 1));
				if (a !== undefined && b !== undefined) assert.equal(Math.abs(a - b), 1, `${label}: vertical lane delay step at ${x},${y}`);
			}
			assert.equal(level.groundItems.length, queued ? 2 : 1, `${label}: chest + optional prize`);
			if (queued) {
				const prize = level.groundItems.find((g) => g.note !== 'chest')!;
				assert.notEqual(prize.pos, chest.pos, `${label}: prize on a free strip cell`);
				assert.equal(level.map[prize.pos], Terrain.EMPTY_SP);
			}
		}

		// ---- LaserTreasure
		for (const spot of doorSpots('laserTreasure')) for (const queued of [false, true]) {
			const room = makeRoom(8, 8, 11, 11, spot);
			const label = `laserTreasure ${seed} ${spot.side}@${spot.offset} prize=${queued}`;
			const level = paint(seed, (l) => { if (queued) l.addItemToSpawn('potionOfHaste'); paintVaultLaserTreasureRoom(l, room); });
			assertRing(level, room, label);
			const lasers = level.vaultMobs.filter((m) => m.kind === 'vaultLaser') as import('../src/spdLevelGen/rooms/quest/vault/vaultTypes').VaultLaserSpec[];
			assert.equal(lasers.length, 14, `${label}: 7 emitters on each side of the corridor`);
			for (const m of lasers) {
				assert.equal(level.map[m.pos], Terrain.PEDESTAL, `${label}: emitter on a PEDESTAL`);
				assert.equal(level.map[m.laserDirs[0]], Terrain.EMPTY, `${label}: beam over the corridor floor`);
				assert.deepEqual([m.afterShotCooldown, m.giveWarning], [3, false], `${label}: 3-turn lasers without warning`);
				assert.ok(m.curCooldown >= 2 && m.curCooldown <= 8, `${label}: staggered cooldown ${m.curCooldown}`);
			}
			const chest = chestOf(level, label);
			assert.equal(level.map[chest.pos], Terrain.EMPTY_SP, `${label}: chest on the strip`);
			assert.equal(level.groundItems.length, queued ? 2 : 1, `${label}: chest + optional prize`);
			if (queued) assert.notEqual(level.groundItems.find((g) => g.note !== 'chest')!.pos, chest.pos);
			const door = firstDoor(room);
			const near = level.cellToPoint(level.pointToCell({
				x: door.x === room.left ? room.left + 1 : door.x === room.right ? room.right - 1 : door.x,
				y: door.y === room.top ? room.top + 1 : door.y === room.bottom ? room.bottom - 1 : door.y,
			}));
			assert.equal(at(level, near.x, near.y), Terrain.EMPTY, `${label}: door approach floor`);
		}

		// ---- ManyScans
		for (const spot of doorSpots('manyScans')) {
			const room = makeRoom(8, 8, 11, 11, spot);
			const label = `manyScans ${seed} ${spot.side}@${spot.offset}`;
			const level = paint(seed, (l) => paintVaultManyScansRoom(l, room));
			const c = cell(13, 13);
			assert.equal(level.map[c], Terrain.PEDESTAL, `${label}: central pedestal`);
			const chest = chestOf(level, label);
			assert.equal(chest.pos, c, `${label}: chest on the pedestal`);
			assert.equal(chest.kind, expectedWeapon(seed, Cat.WEP_T5), `${label}: WEP_T5 via randomUsingDefaults, no draws before it`);
			const door = firstDoor(room);
			const cornersAll = [[9, 9], [13, 9], [17, 9], [9, 13], [17, 13], [9, 17], [13, 17], [17, 17]];
			const expected = cornersAll.filter(([x, y]) => Math.hypot(x - door.x, y - door.y) >= 2).map(([x, y]) => cell(x, y));
			const sentries = level.vaultMobs.filter((m) => m.kind === 'vaultSentry') as import('../src/spdLevelGen/rooms/quest/vault/vaultTypes').VaultSentrySpec[];
			assert.deepEqual(sentries.map((s) => s.pos), expected, `${label}: sentries on every spot at distance >= 2 from the door`);
			for (const s of sentries) assert.deepEqual([s.scanLength, s.scanWidth, s.scanDirs], [7, 70, [[c]]], `${label}: sentry scan`);
			assert.equal(at(level, 9, 9), Terrain.EMPTY_SP);
			assert.ok(level.itemsToSpawn.includes('potionOfInvisibility'), `${label}: PotionOfInvisibility queued`);
		}

		// ---- MultipleEnemy
		for (const spot of doorSpots('multipleEnemyTreasure')) {
			const room = makeRoom(8, 8, 11, 11, spot);
			const label = `multipleEnemy ${seed} ${spot.side}@${spot.offset}`;
			const level = paint(seed, (l) => paintVaultMultipleEnemyTreasureRoom(l, room));
			assertRing(level, room, label);
			const rats = level.vaultMobs.filter((m) => m.kind === 'vaultRat');
			assert.equal(rats.length, 3, `${label}: three rats`);
			for (const r of rats) assert.equal(level.map[r.pos], Terrain.EMPTY_SP, `${label}: rat on the arena floor`);
			const chest = chestOf(level, label);
			assert.equal(level.map[chest.pos], Terrain.PEDESTAL, `${label}: chest on a pedestal`);
			assert.equal(chest.kind, expectedWeapon(seed, Cat.WEP_T5), `${label}: WEP_T5, no draws before it`);
			const third = level.cellToPoint(rats[2].pos), t = level.cellToPoint(chest.pos);
			assert.equal(Math.abs(third.x - t.x) + Math.abs(third.y - t.y), 2, `${label}: the third rat is two cells from the chest`);
			const door = firstDoor(room);
			const horizontal = door.x === room.left || door.x === room.right;
			//the chest is on the far side of the third rat from the door
			if (horizontal) assert.equal(Math.sign(t.x - third.x), door.x === room.left ? 1 : -1, `${label}: chest behind the rat`);
			else assert.equal(Math.sign(t.y - third.y), door.y === room.top ? 1 : -1, `${label}: chest behind the rat`);
		}

		// ---- SingleEnemy
		for (const spot of doorSpots('singleEnemyTreasure')) {
			const room = makeRoom(8, 8, 11, 11, spot);
			const label = `singleEnemy ${seed} ${spot.side}@${spot.offset}`;
			const level = paint(seed, (l) => paintVaultSingleEnemyTreasureRoom(l, room));
			assertRing(level, room, label);
			assert.equal(level.vaultMobs.length, 1);
			const rat = level.vaultMobs[0];
			assert.equal(rat.pos, cell(13, 13), `${label}: rat on the centre`);
			assert.equal(level.map[rat.pos], Terrain.EMPTY);
			const chest = chestOf(level, label);
			assert.equal(chest.kind, expectedWeapon(seed, Cat.WEP_T4), `${label}: WEP_T4, no draws before it`);
			const door = firstDoor(room);
			const expectedChest = door.x === room.left ? rat.pos + 2 : door.y === room.top ? rat.pos + 2 * W : door.x === room.right ? rat.pos - 2 : rat.pos - 2 * W;
			assert.equal(chest.pos, expectedChest, `${label}: chest two cells behind the rat`);
			assert.equal(level.map[chest.pos], Terrain.EMPTY, `${label}: chest on the ellipse floor`);
			assert.equal(firstDoor(room).type, DoorType.REGULAR);
		}
	}
}

// ---------------------------------------------------------------------------------------------------------------
// Registry: every kind has a painter (and the long room goes through its wide flag)
// ---------------------------------------------------------------------------------------------------------------
{
	const kinds = Object.keys(VAULT_ROOM_META) as VaultRoomKind[];
	assert.deepEqual(Object.keys(VAULT_ROOM_PAINTERS).sort(), kinds.filter((k) => k !== 'long').sort(), 'a painter per kind but long');
	const room = makeRoom(5, 5, 21, 11, { side: 'left', offset: 5 });
	const level = paint(1n, (l) => paintVaultRoom('long', l, room, true));
	assert.equal(level.vaultMobs.length, 1, 'paintVaultRoom dispatches the long room');
}
// ---------------------------------------------------------------------------------------------------------------
// Level assembly: the fixed initRooms order and the loot table (`levels/VaultLevel.java`, tag `v3.3.8`)
// ---------------------------------------------------------------------------------------------------------------
{
	const kinds = vaultLevelRoomKinds();
	assert.equal(kinds.length, 25, 'initRooms builds 25 rooms');
	assert.equal(kinds[0], 'entrance', 'entrance first');
	assert.equal(kinds[kinds.length - 1], 'final', 'final last');
	const counts = new Map<string, number>();
	for (const kind of kinds) counts.set(kind, (counts.get(kind) ?? 0) + 1);
	assert.deepEqual(Object.fromEntries([...counts].sort()), {
		alternatingTraps: 1, bookcaseTreasure: 1, circle: 2, cross: 2, enemyCenter: 2, entrance: 1,
		final: 1, flamePath: 1, laserTreasure: 1, lasers: 1, long: 2, manyScans: 1,
		multipleEnemyTreasure: 1, quadrants: 2, ring: 2, rings: 2, singleEnemyTreasure: 1,
		simpleEnemyTreasure: 1,
	}, 'Java room multiset');
	assert.equal(VAULT_LEVEL_LOOT_DRAWS, 10, 'ten loot draws');
	assert.deepEqual(VAULT_LEVEL_LOOT_ONE_OF, [Cat.WEP_T2, Cat.WEP_T2, Cat.ARMOR, Cat.ARMOR, Cat.WAND, Cat.RING], 'oneOf weights');
	assert.equal(isVaultLevelLootBanned('WandOfRegrowth'), true, 'regrowth dropped');
	assert.equal(isVaultLevelLootBanned('WandOfFireblast'), false, 'other wands kept');
}

// ---------------------------------------------------------------------------------------------------------------
// Branch composition: 25 rooms placed through the port pipeline, loot equation holds, content recorded
// ---------------------------------------------------------------------------------------------------------------
{
	const runBranch = (seed: bigint) => {
		SpdRandom.pushGenerator(seed);
		try { return generateVaultLevel(16); } finally { SpdRandom.popGenerator(); }
	};
	for (const seed of [7n, 42n, 123456789n]) {
		const first = runBranch(seed);
		const again = runBranch(seed);
		assert.equal(first.rooms.length, 25, 'branch places 25 rooms');
		assert.deepEqual(first.rooms.map((p) => p.kind).sort(), vaultLevelRoomKinds().sort(), 'branch room multiset');
		assert.ok(first.attempts < 200, 'builder converges');
		assert.equal(first.lootDropped + first.lootBanned, 10, 'loot equation holds');
		assert.deepEqual(
			{ dropped: first.lootDropped, banned: first.lootBanned, attempts: first.attempts },
			{ dropped: again.lootDropped, banned: again.lootBanned, attempts: again.attempts },
			'branch generation is seed-deterministic',
		);
		assert.ok(first.paint.vaultMobs.length > 0, 'enemy rooms record vault mobs (kept apart from mobs)');
		assert.ok(first.paint.vaultFlameTraps.length > 0, 'flame lanes record flame traps');
		assert.ok(first.paint.traps.size > 0, 'trial rooms record traps');
		for (const item of first.paint.groundItems) {
			assert.notEqual(item.sourceClass, 'WandOfRegrowth', 'no regrowth loot hits the floor');
		}
	}
}
// ---------------------------------------------------------------------------------------------------------------
// R058 wiring, step 1: the AmbitiousImpRoom - the vault branch's city-side portal
// (`Imp.Quest.spawn`'s append + `AmbitiousImpRoom.paint`, tag `v3.3.8`)
// ---------------------------------------------------------------------------------------------------------------
{
	//`AmbitiousImpRoom`'s four dimension overrides are all 9: a fixed 9x9 SpecialRoom.
	assert.deepEqual(
		[SPECIAL_ROOM_META.impVault.minWidth, SPECIAL_ROOM_META.impVault.maxWidth, SPECIAL_ROOM_META.impVault.minHeight, SPECIAL_ROOM_META.impVault.maxHeight],
		[9, 9, 9, 9], 'fixed 9x9');

	//The paint: WALL_DECO ring, EMPTY interior, the four REGION_DECO and four WALL_DECO corner
	//marks, the REGULAR door + drawInside, and the portal - EXIT cell at the centre with the
	//branch transition carrying to: 'vault' (the mine's own portals leave `to` unset).
	const impLevel = new PaintLevel(32, 32, Terrain.WALL);
	const impRoom = new Room('special', undefined, 'impVault');
	impRoom.left = 4; impRoom.top = 4; impRoom.right = 12; impRoom.bottom = 12;
	const neighbour = new Room('special');
	neighbour.left = 20; neighbour.top = 4; neighbour.right = 28; neighbour.bottom = 12;
	const impDoor = new Door();
	impRoom.connected.set(neighbour, impDoor);
	neighbour.connected.set(impRoom, impDoor);
	SpdRandom.pushGenerator(99n);
	try { paintImpVaultRoom(impLevel, impRoom); } finally { SpdRandom.popGenerator(); }
	const impAt = (x: number, y: number) => impLevel.map[y * impLevel.w + x];
	const c = { x: 8, y: 8 };
	assert.equal(impAt(c.x, c.y), Terrain.EXIT, 'portal cell is EXIT');
	assert.equal(impLevel.transitions.length, 1, 'one branch transition');
	assert.deepEqual(impLevel.transitions[0], { pos: c.y * impLevel.w + c.x, type: 'branchExit', branch: 1, to: 'vault' },
		'the vault-branch transition carries its to marker');
	assert.equal(impAt(4, 4), Terrain.WALL_DECO, 'WALL_DECO ring');
	assert.equal(impAt(7, 7), Terrain.EMPTY, 'EMPTY interior between the corner marks');
	assert.equal(impAt(c.x - 2, c.y - 2), Terrain.REGION_DECO, 'REGION_DECO corner mark');
	assert.equal(impAt(c.x - 3, c.y - 3), Terrain.WALL_DECO, 'WALL_DECO corner mark');
	assert.equal(impDoor.type, DoorType.REGULAR, 'REGULAR door');

	//`Imp.Quest.spawn`'s gate: `!spawned && depth > 16 && Int(20-depth) == 0` - Int(1) is
	//always 0 at depth 19, so exactly one room appears per run by 19 at the latest, and
	//depth 16 (the shop floor) never rolls. `reset()` clears the spawned flag.
	resetImpQuestRunState();
	const spawnedRooms: number[] = [];
	for (const depth of [16, 17, 18, 19, 17, 18, 19]) {
		const rooms = impQuestSpawnRooms([new Room('standard')], depth);
		spawnedRooms.push(rooms.length - 1);
	}
	assert.equal(spawnedRooms.reduce((a, b) => a + b, 0), 1, 'exactly one room spawns per run');
	assert.equal(spawnedRooms[0], 0, 'depth 16 (the shop floor) never rolls');
	resetImpQuestRunState();

	//End to end through the port pipeline: some City floor of 17-19 carries the impVault room
	//and its portal flows out as the branchExit with to: 'vault' (the mine's stay 'mine').
	const seen: { impVault: boolean; vaultPortal: boolean; minePortal: boolean } = { impVault: false, vaultPortal: false, minePortal: false };
	primeRunState(123456789n);
	for (const depth of [17, 18, 19]) {
		const floor = portedFloor(123456789n, depth);
		if (floor.rooms.some((r) => r.label === 'special:impVault')) {
			seen.impVault = true;
			assert.ok(floor.branchExits.some((e) => e.to === 'vault'), 'the floor with the room carries its vault portal');
		}
		for (const e of floor.branchExits) {
			if (e.to === 'vault') seen.vaultPortal = true;
			if (e.to === 'mine') seen.minePortal = true;
		}
	}
	assert.ok(seen.impVault, 'some City floor of 17-19 places the AmbitiousImpRoom');
	assert.ok(seen.vaultPortal, 'the vault portal reaches the live bridge');
	assert.ok(!seen.minePortal, 'City floors carry no mine portal');
}
console.log('Vault room checks passed.');
