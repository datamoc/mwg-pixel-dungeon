import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { miningBranchFloor } from '../src/spdLevelGen/gameBridge';
import { Terrain } from '../src/spdLevelGen/paintLevel';

/**
 * `MiningLevel` (tag `v3.3.8`, `src/spdLevelGen/miningLevel.ts` + `rooms/quest/mineRooms.ts`):
 * structural pins over several seeds and both quest types - Java's room roster, the 45-47 gold
 * budget (veins plus the Gnoll secret caches), one boss plus three large-room camps, the quest
 * terrains, no chasms, determinism - and the scene-side quest flow shape.
 */
const seeds = [1n, 7n, 42n, 123456789n, 999999999999n];
const CRYSTAL = 1, GNOLL = 2;

for (const seed of seeds) for (const type of [CRYSTAL, GNOLL] as const) {
	const floor = miningBranchFloor(seed, 13, type);
	const again = miningBranchFloor(seed, 13, type);
	const label = `seed ${seed} type ${type}`;
	assert.deepEqual([...floor.paint.map], [...again.paint.map], `${label}: generation is not deterministic`);
	const kinds = floor.rooms.map((r) => r.label);
	assert.equal(kinds.filter((k) => k === 'standard:mineEntrance').length, 1, `${label}: one MineEntrance`);
	assert.equal(kinds.filter((k) => k === 'standard:mineGiant').length, 1, `${label}: one MineGiantRoom`);
	assert.equal(kinds.filter((k) => k === 'standard:mineLarge').length, 3, `${label}: three MineLargeRooms`);
	const smalls = kinds.filter((k) => k === 'standard:mineSmall').length;
	assert.ok(smalls >= 6 && smalls <= 8, `${label}: 6-8 MineSmallRooms, got ${smalls}`);
	assert.equal(kinds.filter((k) => k === 'secret:mine').length, 2, `${label}: two MineSecretRooms`);
	assert.ok(floor.entrance, `${label}: has the mine exit`);
	assert.equal(floor.exit, null, `${label}: a branch level has no down stairs`);

	const map = [...floor.paint.map];
	assert.ok(!map.includes(Terrain.CHASM), `${label}: MiningLevelPainter removes every chasm`);
	const veins = map.filter((t) => t === Terrain.WALL_DECO).length;
	const cached = floor.groundItems.filter((g) => g.kind === 'darkGold').reduce((n, g) => n + (g.quantity ?? 0), 0);
	assert.ok(veins + cached >= 45 && veins + cached <= 47, `${label}: gold budget 45-47, got ${veins}+${cached}`);
	assert.ok(floor.groundItems.some((g) => g.kind === 'food'), `${label}: createItems drops food`);

	const mobs = floor.mobs.map((m) => m.kind);
	if (type === CRYSTAL) {
		assert.deepEqual(mobs.filter((k) => k === 'crystalSpire').length, 1, `${label}: one CrystalSpire`);
		assert.deepEqual(mobs.filter((k) => k === 'crystalGuardian').length, 3, `${label}: a guardian per large room`);
		assert.ok(map.includes(Terrain.MINE_CRYSTAL) && !map.includes(Terrain.MINE_BOULDER), `${label}: crystals only`);
		assert.equal(cached, 0, `${label}: crystal secrets hold veins, not chests`);
	} else {
		const geomancer = floor.mobs.find((m) => m.kind === 'gnollGeomancer');
		assert.equal(geomancer?.shield, 50, `${label}: the Geomancer spawns with RockArmor 50`);
		const sappers = floor.mobs.filter((m) => m.kind === 'gnollSapper');
		assert.equal(sappers.length, 3, `${label}: a sapper per large room`);
		for (const sapper of sappers) {
			assert.deepEqual(sapper.spawnPos, { x: sapper.x, y: sapper.y }, `${label}: sapper spawnPos is its cell`);
			assert.ok(floor.mobs.some((m) => m.kind === 'gnollGuard' && m.x === sapper.partnerPos?.x && m.y === sapper.partnerPos?.y), `${label}: sapper linked to its guard`);
		}
		assert.ok(map.includes(Terrain.MINE_BOULDER) && !map.includes(Terrain.MINE_CRYSTAL), `${label}: boulders only`);
		assert.ok(floor.traps.length >= 6 && floor.traps.every((t) => t.spdClass === 'gnollRockfall' && !t.hidden), `${label}: 2-3 revealed rockfall traps per large room`);
		assert.equal(floor.groundItems.filter((g) => g.kind === 'food').length, 2, `${label}: the gnoll mine drops a second food`);
		assert.ok(cached >= 8 && cached <= 10, `${label}: two 4-5 DarkGold chests`);
	}
}

//Scene flow shape (no DOM harness): completion happens on the way out, graded by carried gold.
//The npm script runs from the repository root; using cwd paths keeps esbuild from
//trying to resolve the source-inspection paths while bundling this verifier.
const scene = readFileSync('src/scenes/dungeon/npcShopBlacksmith.ts', 'utf8').replace(/\r\n/g, '\n');
const hazards = readFileSync('src/scenes/dungeon/actorTurnsHazards.ts', 'utf8').replace(/\r\n/g, '\n');
//`tryEnterMiningBranch` grew its exit-cell argument ({ x, y }) after this pin was
//written; the gates order is what is pinned, not the call's arity.
assert.match(hazards, /this\.tryLeaveMiningBranch\(\);[\s\S]{0,200}this\.tryEnterMiningBranch\(/, 'the ladders go through the quest gates');
assert.match(scene, /gold < 10 \? 'port\.blacksmith\.exit_warn_none' : gold < 20 \? 'port\.blacksmith\.exit_warn_low'\s*: gold < 30 \? 'port\.blacksmith\.exit_warn_med' : gold < 40 \? 'port\.blacksmith\.exit_warn_high' : 'port\.blacksmith\.exit_warn_full'/, 'exit warnings grade 10/20/30/40');
assert.match(scene, /completeBlacksmithQuest\(\);\s*this\.leaveMiningBranch\(\);/, 'confirming the exit completes the quest first');

//Mine quest-score writes (R055/R056): every `Statistics.questScores[2] -= 100` site pinned at
//its scene seam - the shared rock strike (boulder impact and `GnollRockFall.affectChar` both
//route through it) pays it on the hero, and the guardian/spike halves live in the crystal pins.
const gnoll = readFileSync('src/scenes/dungeon/monsters/gnollMine.ts', 'utf8').replace(/\r\n/g, '\n');
const rockStrike = /\tgnollRockStrike\(this: DungeonScene[^)]*\)[^{]*\{([\s\S]*?)\n\t\},/.exec(gnoll);
assert.ok(rockStrike, 'gnollRockStrike is a scene seam');
assert.match(rockStrike[1] ?? '', /if \(Char\.isHero\(target\)\) \{\s*(?:\/\/[^\n]*\n\s*)*addQuestScore\(this, 2, -100\)/, 'a boulder or rockfall on the hero pays [2] -= 100');


//Mine-actor persistence (R055/R056): the mine is a stored floor under depth + 100, so a
//revisit or a save/load restores terrain, ground items and live actors instead of
//regenerating from the seed. Saved per actor: the gnoll partner links (re-keyed by id),
//spawn cell, ability cooldown, queued boulder throws and warn cells, geomancer hits /
//sapper spawns / rock armor, the crystal tint, the guardian recovery flag, spire hits /
//HP / cooldown / queued spike targets.
const tiles = readFileSync('src/scenes/dungeon/coreSpawnTiles.ts', 'utf8').replace(/\r\n/g, '\n');
const refresh = readFileSync('src/scenes/dungeon/deathSaveRefresh.ts', 'utf8').replace(/\r\n/g, '\n');
const panels = readFileSync('src/scenes/dungeon/panelsSingleUse.ts', 'utf8').replace(/\r\n/g, '\n');
//The branch key generalized into `branches.ts`'s `branchFloorKey` (branch ? depth + 100*id :
//depth - the single mining branch, id 1, keeps the same depth+100 key); the pin follows the delegation.
assert.match(tiles, /floorStateKey\(this: DungeonScene\): number \{\s*return branchFloorKey\(this\.branch, this\.depth\);\s*\}/, 'the mine snapshot stores under its branch floor key');
assert.match(tiles, /if \(!savedFloor\) \{\s*this\.populate\(\);\s*this\.spawnPortedMobs\(\);/, 'a saved floor (mine included) never repopulates or respawns quest actors');
assert.match(tiles, /gnollPartnerIndex: creature\.gnollPartnerId/, 'capture re-keys the gnoll partner link');
assert.match(tiles, /gnollSpawnCell: creature\.gnollSpawnCell, gnollAbilityCd: creature\.gnollAbilityCd/, 'capture carries the gnoll spawn cell and cooldown');
assert.match(tiles, /geomancerHits: creature\.geomancerHits/, 'capture carries the geomancer hits');
assert.match(tiles, /spireHp: creature\.spireHp,/, 'capture carries the spire HP');
assert.match(tiles, /guardianRecovering: creature\.guardianRecovering,/, 'capture carries the guardian recovery flag');
assert.match(tiles, /for \(const saved of state\.creatures\) \{/, 'restore rebuilds the live actors from the snapshot');
assert.match(gnoll, /if \(this\.blacksmithBossBeaten\) \{ this\.destroyAlly\(creature\); continue; \}/, 'a beaten geomancer is removed instead of restored');
assert.match(refresh, /floors: \[\.\.\.this\.floorStates\],/, 'saveRun persists every floor snapshot');
assert.match(refresh, /miningBranchActive: this\.miningBranchActive,/, 'saveRun persists the mine flag');
assert.match(panels, /this\.floorStates = new Map\(s\.floors \?\? \[\]\);/, 'loadRun restores the snapshots');
//The branch refactor saves/loads the generalized branch id (`branch: branchId(this.branch)`)
//with the old `miningBranchActive` kept as the legacy fallback for older saves.
assert.match(refresh, /branch: branchId\(this\.branch\),/, 'saveRun persists the branch id');
assert.match(panels, /this\.branch = \(s\.branch \?\? \(s\.miningBranchActive \? 1 : 0\)\) === 1 \? branchAt\(this\.depth\) : null;/, 'loadRun restores the branch (the legacy mine flag as fallback)');

console.log(`Mining branch checks passed (${seeds.length} seeds x 2 quest types).`);
