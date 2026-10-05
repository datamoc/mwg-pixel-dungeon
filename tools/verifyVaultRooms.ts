import assert from 'node:assert/strict';
import { Room, Door, DoorType } from '../src/spdLevelGen/room';
import { Terrain } from '../src/spdLevelGen/paintLevel';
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
import { VAULT_ROOM_META, rollVaultLongWide, vaultCanConnectExtra, vaultLongDimensions, type VaultRoomKind } from '../src/spdLevelGen/rooms/quest/vault/vaultRoomMeta';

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

console.log('Vault room checks passed.');
