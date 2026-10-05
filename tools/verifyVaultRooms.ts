import assert from 'node:assert/strict';
import { Room, Door, DoorType } from '../src/spdLevelGen/room';
import { Terrain } from '../src/spdLevelGen/paintLevel';
import { SpdRandom } from '../src/spdRng';
import { VaultPaintLevel, firstDoor } from '../src/spdLevelGen/rooms/quest/vault/vaultTypes';
import {
	paintVaultCircleRoom, paintVaultCrossRoom, paintVaultEntranceRoom, paintVaultFinalRoom, paintVaultQuadrantsRoom,
} from '../src/spdLevelGen/rooms/quest/vault/vaultStructureRooms';
import { VAULT_ROOM_META, vaultCanConnectExtra, type VaultRoomKind } from '../src/spdLevelGen/rooms/quest/vault/vaultRoomMeta';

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

console.log('Vault room checks passed.');
