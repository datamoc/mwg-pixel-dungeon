import assert from 'node:assert/strict';
import {
	USES_TO_ID, freshProgress, gainExperience, isReady, itemIdSpeedFactor, markReady, spendUse,
} from '../src/items/passiveId';
import {
	WAND_USE_TRACKER_TURNS, idProgressFor, identifyWandType, passiveIdGainExperience, passiveIdOnWandUse,
	shardMarkReady, useShardOfOblivion, wandProgressKey, wandTypesIdentifiedFor,
} from '../src/scenes/dungeon/passiveId';
import { shardLootBonus } from '../src/scenes/dungeon/trinkets';
import { wandTypeFromSource } from '../src/items/wands';
import type { DungeonScene } from '../src/scenes/dungeonScene';

// Pins wand passive identification (`Wand.wandUsed`, `Wand.onHeroGainExp`,
// `ShardOfOblivion` selector/trackers, tag `v3.3.8`).
//
// Run: esbuild tools/verifyWandId.ts --bundle --platform=node --format=esm \
//   --outfile=tools/scratch/verifyWandId.mjs && node tools/scratch/verifyWandId.mjs

const close = (a: number, b: number, why: string) => assert.ok(Math.abs(a - b) < 1e-9, `${why}: ${a} vs ${b}`);

// Core: USES_TO_ID 10, pool starts at half, scholars column is 1 + 2 x rank.
assert.equal(USES_TO_ID.wand, 10);
assert.deepEqual(freshProgress('wand'), { left: 10, available: 5 });
const noRanks = { adventurers: 0, veterans: 0, thiefs: 0, scholars: 0, survivalists: 0 };
assert.equal(itemIdSpeedFactor('wand', noRanks), 1);
assert.equal(itemIdSpeedFactor('wand', { ...noRanks, scholars: 1 }), 3);
assert.equal(itemIdSpeedFactor('wand', { ...noRanks, scholars: 2 }), 5);

// Core: uses cannot be farmed past the pool; experience refills at half the weapon rate.
{
	const p = freshProgress('wand');
	for (let i = 0; i < 5; i++) assert.equal(spendUse(p, 1), false);
	assert.deepEqual([p.left, p.available], [5, 0]);
	assert.equal(spendUse(p, 1), false, 'empty pool spends nothing');
	assert.equal(p.left, 5);
	assert.equal(gainExperience('wand', p, 0.5, 1), false);
	close(p.available, 0.5 * 10 / 2, 'wand refill is levelPercent x USES/2');
	assert.equal(markReady(p) ?? isReady(p), true);
}

// Minimal scene: wielded fireblast, no talents, no shard unless noted.
function fakeScene(opts: { scholars?: number; shardLevel?: number; lines?: string[] } = {}) {
	const lines = opts.lines ?? [];
	const bagItems: Array<{ id: string; quantity: number; level?: number; identified?: boolean; instanceId?: string; sourceClass?: string }> = [];
	if (opts.shardLevel !== undefined) bagItems.push({ id: 'trinketShardOfOblivion', quantity: 1, level: opts.shardLevel });
	return {
		scene: {
			wandType: 'fireblast',
			talentRank: (id: string) => (id === 'scholars_intuition' ? (opts.scholars ?? 0) : 0),
			itemDisplayName: () => 'wand',
			say: (line: string) => { lines.push(line); },
			hero: { buffs: {} as Record<string, number> },
			//The two-rings refactor reads `scene.wornRings()` (`passiveId.ts`'s
			//`wornRingGears`); this fake wears none.
			wornRings: () => [],
			equippedRing: undefined,
			procIdentifyTalents: () => {},
			syncHeroFromStats: () => {},
			refreshInventoryPanel: () => {},
			bag: { items: bagItems },
			openItemPicker: () => {},
		} as unknown as DungeonScene,
		lines,
		bagItems,
	};
}

// Ten zaps identify (experience between halves refills the anti-farm pool, like Java); the tracker rides every unidentified use.
{
	const { scene, lines } = fakeScene();
	for (let i = 0; i < 5; i++) {
		passiveIdOnWandUse(scene);
		assert.equal(wandTypesIdentifiedFor(scene).has('fireblast'), false, `zap ${i + 1}`);
	}
	assert.equal(scene.hero.buffs['wandUseTracker'], WAND_USE_TRACKER_TURNS);
	passiveIdGainExperience(scene, 1.0);
	for (let i = 0; i < 4; i++) {
		passiveIdOnWandUse(scene);
		assert.equal(wandTypesIdentifiedFor(scene).has('fireblast'), false, `zap ${i + 6}`);
	}
	passiveIdOnWandUse(scene);
	assert.equal(wandTypesIdentifiedFor(scene).has('fireblast'), true, 'tenth zap identifies');
	assert.ok(lines.length > 0, 'identify announces');
	const announced = lines.length;
	passiveIdOnWandUse(scene);
	assert.equal(lines.length, announced, 'identified wands count nothing more');
}

// Scholar's Intuition 2 identifies on the first counted zap.
{
	const { scene } = fakeScene({ scholars: 2 });
	passiveIdOnWandUse(scene);
	assert.equal(wandTypesIdentifiedFor(scene).has('fireblast'), true);
}

// Under the Shard nothing self-identifies: the counter goes ready and the line fires once.
{
	const { scene, lines } = fakeScene({ shardLevel: 0 });
	for (let i = 0; i < 5; i++) passiveIdOnWandUse(scene);
	passiveIdGainExperience(scene, 1.0);
	for (let i = 0; i < 5; i++) passiveIdOnWandUse(scene);
	assert.equal(wandTypesIdentifiedFor(scene).has('fireblast'), false);
	const progress = idProgressFor(scene).get(wandProgressKey('fireblast'));
	assert.ok(progress && isReady(progress), 'counter ready');
	assert.ok(lines.length > 0, 'identify_ready announces');
	assert.equal(scene.hero.buffs['wandUseTracker'], WAND_USE_TRACKER_TURNS, 'tracker still prolongs under the Shard');
}

// Experience refills the wand pool through the scene hook.
{
	const { scene } = fakeScene();
	const progress = idProgressFor(scene).get(wandProgressKey('fireblast')) ?? freshProgress('wand');
	progress.available = 1;
	idProgressFor(scene).set(wandProgressKey('fireblast'), progress);
	passiveIdGainExperience(scene, 0.5);
	close(progress.available, 1 + 0.5 * 10 / 2, 'scene exp refill');
}

// The Shard's Identify names the wielded wand only when its counter is ready.
{
	const { scene, lines } = fakeScene({ shardLevel: 0 });
	let picked = false;
	(scene as unknown as { openItemPicker: (...args: unknown[]) => void }).openItemPicker = (_t: unknown, _e: unknown, cb: unknown) => {
		picked = true;
		(cb as (pick: { id: string; instanceId?: string }) => void)({ id: 'wand', instanceId: wandProgressKey('fireblast') });
	};
	useShardOfOblivion(scene);
	assert.equal(picked, true, 'wielded wand listed');
	assert.equal(wandTypesIdentifiedFor(scene).has('fireblast'), false, 'unready counter refuses');
	assert.ok(lines.length > 0, 'isn’t-ready-yet warns');
	for (let i = 0; i < 5; i++) passiveIdOnWandUse(scene);
	passiveIdGainExperience(scene, 1.0);
	for (let i = 0; i < 5; i++) passiveIdOnWandUse(scene);
	useShardOfOblivion(scene);
	assert.equal(wandTypesIdentifiedFor(scene).has('fireblast'), true, 'ready counter identifies');
}

// Scroll-of-Identify under the Shard readies (never identifies) a spare wand's class.
{
	const { scene } = fakeScene({ shardLevel: 0 });
	const spare = { id: 'wand', quantity: 1, identified: false, instanceId: 'w1', sourceClass: 'WandOfFireblast' };
	scene.bag.items.push(spare as never);
	assert.equal(wandTypeFromSource('WandOfFireblast'), 'fireblast');
	assert.equal(shardMarkReady(scene, { id: 'wand', instanceId: 'w1' }), true);
	assert.ok(isReady(idProgressFor(scene).get(wandProgressKey('fireblast'))!), 'class counter ready');
	identifyWandType(scene, 'fireblast', false);
	assert.equal(wandTypesIdentifiedFor(scene).has('fireblast'), true);
}

// The tracker counts for the Shard's loot bonus while present.
{
	const noTracker = fakeScene({ shardLevel: 0 }).scene as unknown as Parameters<typeof shardLootBonus>[0];
	(noTracker as unknown as { weaponIdentified: boolean; armorIdentified: boolean }).weaponIdentified = true;
	(noTracker as unknown as { armorIdentified: boolean }).armorIdentified = true;
	assert.equal(shardLootBonus(noTracker), 0);
	noTracker.hero.buffs['wandUseTracker'] = 50;
	close(shardLootBonus(noTracker), 0.2, 'one tracked use is +20%');
}

console.log('verifyWandId: all wand passive-ID pins hold');
