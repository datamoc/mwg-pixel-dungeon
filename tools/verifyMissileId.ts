import assert from 'node:assert/strict';
import {
	USES_TO_ID, freshProgress, gainExperience, isReady, itemIdSpeedFactor, markReady, spendUse,
} from '../src/items/passiveId';
import {
	THROWN_USE_TRACKER_TURNS, idProgressFor, identifyMissileType, isMissileEntry, missileProgressKey,
	missileTypesIdentifiedFor, passiveIdGainExperience, passiveIdOnThrownUse, shardMarkReady,
	useShardOfOblivion,
} from '../src/scenes/dungeon/passiveId';
import { shardLootBonus } from '../src/scenes/dungeon/trinkets';
import type { DungeonScene } from '../src/scenes/dungeonScene';

// Pins thrown-missile passive identification (`MissileWeapon.proc` ID half,
// `Weapon.proc` spend, `Talent.itemIDSpeedFactor` survivalist column,
// `ShardOfOblivion` selector/trackers, tag `v3.3.8`).
//
// Run: esbuild tools/verifyMissileId.ts --bundle --platform=node --format=esm \
//   --outfile=tools/scratch/verifyMissileId.mjs && node tools/scratch/verifyMissileId.mjs

const close = (a: number, b: number, why: string) => assert.ok(Math.abs(a - b) < 1e-9, `${why}: ${a} vs ${b}`);

// Core: MissileWeapon.usesToID is 10 ("half of a melee weapon"), pool starts at half,
// survivalist column is 1 + 2 x rank (3x at +1, instant ID at +2 is scene-level).
assert.equal(USES_TO_ID.missile, 10);
assert.deepEqual(freshProgress('missile'), { left: 10, available: 5 });
const noRanks = { adventurers: 0, veterans: 0, thiefs: 0, scholars: 0, survivalists: 0 };
assert.equal(itemIdSpeedFactor('missile', noRanks), 1);
assert.equal(itemIdSpeedFactor('missile', { ...noRanks, survivalists: 1 }), 3);
assert.equal(itemIdSpeedFactor('missile', { ...noRanks, survivalists: 2 }), 5);

// Core: uses cannot be farmed past the pool; experience refills at the generic
// weapon rate (levelPercent x USES_TO_ID, capped at half - only wands refill slower).
{
	const p = freshProgress('missile');
	for (let i = 0; i < 5; i++) assert.equal(spendUse(p, 1), false);
	assert.deepEqual([p.left, p.available], [5, 0]);
	assert.equal(spendUse(p, 1), false, 'empty pool spends nothing');
	assert.equal(p.left, 5);
	assert.equal(gainExperience('missile', p, 0.5, 1), false);
	close(p.available, 0.5 * 10, 'missile refill is levelPercent x USES_TO_ID');
	assert.equal(markReady(p) ?? isReady(p), true);
}

// Minimal scene: throwing knives, no talents, no shard unless noted.
function fakeScene(opts: { survivalists?: number; shardLevel?: number; lines?: string[] } = {}) {
	const lines = opts.lines ?? [];
	const bagItems: Array<{ id: string; quantity: number; level?: number; identified?: boolean; instanceId?: string; sourceClass?: string }> = [];
	if (opts.shardLevel !== undefined) bagItems.push({ id: 'trinketShardOfOblivion', quantity: 1, level: opts.shardLevel });
	return {
		scene: {
			talentRank: (id: string) => (id === 'survivalists_intuition' ? (opts.survivalists ?? 0) : 0),
			itemDisplayName: (id: string) => id,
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

// Ten landed throws identify (experience between halves refills the anti-farm pool, like Java); the tracker rides every unidentified use.
{
	const { scene, lines } = fakeScene();
	for (let i = 0; i < 5; i++) {
		passiveIdOnThrownUse(scene, 'ThrowingKnife');
		assert.equal(missileTypesIdentifiedFor(scene).has('ThrowingKnife'), false, `throw ${i + 1}`);
	}
	assert.equal(scene.hero.buffs['thrownUseTracker'], THROWN_USE_TRACKER_TURNS);
	passiveIdGainExperience(scene, 1.0);
	for (let i = 0; i < 4; i++) {
		passiveIdOnThrownUse(scene, 'ThrowingKnife');
		assert.equal(missileTypesIdentifiedFor(scene).has('ThrowingKnife'), false, `throw ${i + 6}`);
	}
	passiveIdOnThrownUse(scene, 'ThrowingKnife');
	assert.equal(missileTypesIdentifiedFor(scene).has('ThrowingKnife'), true, 'tenth throw identifies');
	assert.ok(lines.length > 0, 'identify announces');
	const announced = lines.length;
	passiveIdOnThrownUse(scene, 'ThrowingKnife');
	assert.equal(lines.length, announced, 'identified classes count nothing more');
}

// Survivalist's Intuition 2 identifies on the first landed hit.
{
	const { scene } = fakeScene({ survivalists: 2 });
	passiveIdOnThrownUse(scene, 'ThrowingKnife');
	assert.equal(missileTypesIdentifiedFor(scene).has('ThrowingKnife'), true);
}

// Under the Shard nothing self-identifies: the counter goes ready and the line fires once.
{
	const { scene, lines } = fakeScene({ shardLevel: 0 });
	for (let i = 0; i < 5; i++) passiveIdOnThrownUse(scene, 'ThrowingKnife');
	passiveIdGainExperience(scene, 1.0);
	for (let i = 0; i < 5; i++) passiveIdOnThrownUse(scene, 'ThrowingKnife');
	assert.equal(missileTypesIdentifiedFor(scene).has('ThrowingKnife'), false);
	const progress = idProgressFor(scene).get(missileProgressKey('ThrowingKnife'));
	assert.ok(progress && isReady(progress), 'counter ready');
	assert.ok(lines.length > 0, 'identify_ready announces');
	assert.equal(scene.hero.buffs['thrownUseTracker'], THROWN_USE_TRACKER_TURNS, 'tracker still prolongs under the Shard');
}

// Identifying a class marks every carried stack of it.
{
	const { scene, bagItems } = fakeScene();
	bagItems.push({ id: 'missile_throwingknife', quantity: 3, identified: false, instanceId: 'm1', sourceClass: 'ThrowingKnife' });
	bagItems.push({ id: 'missile_throwingknife', quantity: 2, identified: false, instanceId: 'm2', sourceClass: 'ThrowingKnife' });
	identifyMissileType(scene, 'ThrowingKnife', false);
	assert.ok(bagItems.every((item) => item.identified !== false || item.sourceClass !== 'ThrowingKnife'), 'all stacks marked');
	assert.ok(isMissileEntry({ id: 'missile_throwingknife', sourceClass: 'ThrowingKnife' }), 'stack predicate');
	assert.equal(isMissileEntry({ id: 'wand' }), false, 'wands are not missiles');
}

// The Shard's Identify names a carried stack only when its class counter is ready.
{
	const { scene, lines, bagItems } = fakeScene({ shardLevel: 0 });
	bagItems.push({ id: 'missile_throwingknife', quantity: 3, identified: false, instanceId: 'm1', sourceClass: 'ThrowingKnife' });
	let picked = false;
	(scene as unknown as { openItemPicker: (...args: unknown[]) => void }).openItemPicker = (_t: unknown, _e: unknown, cb: unknown) => {
		picked = true;
		(cb as (pick: { id: string; instanceId?: string }) => void)({ id: 'missile_throwingknife', instanceId: 'm1' });
	};
	useShardOfOblivion(scene);
	assert.equal(picked, true, 'missile stack listed');
	assert.equal(missileTypesIdentifiedFor(scene).has('ThrowingKnife'), false, 'unready counter refuses');
	assert.ok(lines.length > 0, 'isn’t-ready-yet warns');
	for (let i = 0; i < 5; i++) passiveIdOnThrownUse(scene, 'ThrowingKnife');
	passiveIdGainExperience(scene, 1.0);
	for (let i = 0; i < 5; i++) passiveIdOnThrownUse(scene, 'ThrowingKnife');
	useShardOfOblivion(scene);
	assert.equal(missileTypesIdentifiedFor(scene).has('ThrowingKnife'), true, 'ready counter identifies');
}

// Scroll-of-Identify under the Shard readies (never identifies) a spare stack's class.
{
	const { scene } = fakeScene({ shardLevel: 0 });
	scene.bag.items.push({ id: 'missile_throwingknife', quantity: 3, identified: false, instanceId: 'm9', sourceClass: 'ThrowingKnife' } as never);
	assert.equal(shardMarkReady(scene, { id: 'missile_throwingknife', instanceId: 'm9', sourceClass: 'ThrowingKnife' }), true);
	assert.ok(isReady(idProgressFor(scene).get(missileProgressKey('ThrowingKnife'))!), 'class counter ready');
	assert.equal(missileTypesIdentifiedFor(scene).has('ThrowingKnife'), false, 'readied is not identified');
}

// The tracker counts for the Shard's loot bonus while present.
{
	const noTracker = fakeScene({ shardLevel: 0 }).scene as unknown as Parameters<typeof shardLootBonus>[0];
	(noTracker as unknown as { weaponIdentified: boolean; armorIdentified: boolean }).weaponIdentified = true;
	(noTracker as unknown as { armorIdentified: boolean }).armorIdentified = true;
	assert.equal(shardLootBonus(noTracker), 0);
	noTracker.hero.buffs['thrownUseTracker'] = 50;
	close(shardLootBonus(noTracker), 0.2, 'one tracked use is +20%');
}

console.log('verifyMissileId: all thrown-missile passive-ID pins hold');
