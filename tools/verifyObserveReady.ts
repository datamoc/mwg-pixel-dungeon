import assert from 'node:assert/strict';
import { isReady } from '../src/items/passiveId';
import {
	idProgressFor, observeWornGear, wandProgressKey,
} from '../src/scenes/dungeon/passiveId';
import type { DungeonScene } from '../src/scenes/dungeonScene';

// Pins `Belongings.observe()`'s worn-gear half at the Well of Awareness
// (`WaterOfAwareness.affectHero()`, `Belongings.java:338-390`, tag `v3.3.8`):
// unidentified worn weapon/armor/ring identify silently without the Shard,
// and only reach "ready" (with the single `identify_ready_worn` line) under it.
//
// Run: esbuild tools/verifyObserveReady.ts --bundle --platform=node --format=esm \
//   --define:__APP_VERSION__="'test'" --outfile=tools/scratch/verifyObserveReady.mjs && node tools/scratch/verifyObserveReady.mjs

interface BagItem {
	id: string;
	quantity: number;
	level?: number;
	identified?: boolean;
	instanceId?: string;
	sourceClass?: string;
}

// Minimal scene: unidentified worn weapon/armor/ring plus a wielded unidentified
// wand, no talents, no shard unless noted.
function fakeScene(opts: { shardLevel?: number; lines?: string[] } = {}) {
	const lines = opts.lines ?? [];
	const bagItems: BagItem[] = [];
	if (opts.shardLevel !== undefined) bagItems.push({ id: 'trinketShardOfOblivion', quantity: 1, level: opts.shardLevel });
	const ring = { id: 'ring_accuracy', instanceId: 'r1', identified: false };
	const scene = {
		weaponId: 'weaponReward',
		weaponInstanceId: 'w1',
		weaponIdentified: false,
		armorId: 'armorReward',
		armorInstanceId: 'a1',
		armorIdentified: false,
		equippedRing: ring,
		//The two-rings refactor reads `scene.wornRings()` (`passiveId.ts`'s
		//`wornRingGears`/`observeWornGear`); this fake wears exactly the one ring above,
		//matching the single-`equippedRing` shape this verifier has always exercised.
		wornRings: () => [ring],
		wandType: 'fireblast',
		talentRank: () => 0,
		itemDisplayName: () => 'gear',
		say: (line: string) => { lines.push(line); },
		procIdentifyTalents: () => {},
		syncHeroFromStats: () => {},
		refreshInventoryPanel: () => {},
		bag: { items: bagItems },
		openItemPicker: () => {},
	} as unknown as DungeonScene;
	return { scene, lines, bagItems, ring };
}

// Without the Shard every worn piece identifies, silently - `Item.identify()`
// prints nothing - and no passive-ID counters are opened for them.
{
	const { scene, lines } = fakeScene();
	observeWornGear(scene);
	assert.equal(scene.weaponIdentified, true, 'weapon identifies');
	assert.equal(scene.armorIdentified, true, 'armor identifies');
	assert.equal(scene.equippedRing?.identified, true, 'ring identifies');
	assert.equal(lines.length, 0, 'observe identify is silent');
	assert.equal(idProgressFor(scene).size, 0, 'no counters opened');
}

// Under the Shard nothing identifies: each worn counter goes ready instead,
// with exactly one shared line and no per-item ready lines.
{
	const { scene, lines } = fakeScene({ shardLevel: 0 });
	observeWornGear(scene);
	assert.equal(scene.weaponIdentified, false, 'weapon stays unidentified');
	assert.equal(scene.armorIdentified, false, 'armor stays unidentified');
	assert.equal(scene.equippedRing?.identified, false, 'ring stays unidentified');
	assert.ok(isReady(idProgressFor(scene).get('w1')!), 'weapon counter ready');
	assert.ok(isReady(idProgressFor(scene).get('a1')!), 'armor counter ready');
	assert.ok(isReady(idProgressFor(scene).get('r1')!), 'ring counter ready');
	assert.equal(lines.length, 1, 'exactly the shared identify_ready_worn line');
}

// The shared line fires even with nothing left to mark, like Java's
// unconditional `GLog.p(identify_ready_worn)` under the Shard.
{
	const { scene, lines } = fakeScene({ shardLevel: 0 });
	scene.weaponIdentified = true;
	scene.armorIdentified = true;
	if (scene.equippedRing) scene.equippedRing.identified = true;
	observeWornGear(scene);
	assert.equal(lines.length, 1, 'unconditional under the Shard');
	assert.equal(idProgressFor(scene).size, 0, 'identified gear opens nothing');
}

// Already-identified gear without the Shard: fully silent, nothing opens.
{
	const { scene, lines } = fakeScene();
	scene.weaponIdentified = true;
	scene.armorIdentified = true;
	if (scene.equippedRing) scene.equippedRing.identified = true;
	observeWornGear(scene);
	assert.equal(lines.length, 0);
	assert.equal(idProgressFor(scene).size, 0);
}

// The wielded wand is untouched either way: `Belongings` has no wand slot,
// so `observe()` never reaches wand ID state.
{
	const plain = fakeScene();
	observeWornGear(plain.scene);
	assert.equal(idProgressFor(plain.scene).get(wandProgressKey('fireblast')), undefined, 'no wand counter without Shard');
	const { scene, lines } = fakeScene({ shardLevel: 0 });
	observeWornGear(scene);
	assert.equal(idProgressFor(scene).get(wandProgressKey('fireblast')), undefined, 'no wand counter under Shard');
	assert.equal(lines.length, 1, 'only the shared line');
}

console.log('verifyObserveReady: all awareness-well observe pins hold');
