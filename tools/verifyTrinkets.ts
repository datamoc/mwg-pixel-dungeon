import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
	TRINKETS, canUpgradeTrinket, censerAverageTurnsUntilGas, cloverAlterChance, cloverDamageRoll, ebonyMimicChance, exoticConsumableChance,
	ferretEvasionMultiplier, isTrinketId, mimicChanceMultiplier, mossyOverrideLevelChance, newtMindVisionRange, newtVisionMultiplier,
	parchmentCurseMultiplier, parchmentEnchantMultiplier, petrifiedGrassLootMultiplier, petrifiedStoneInsteadOfSeedChance, ratSkullMultiplier,
	resinExtraCurseChance, resinPositiveCurseChance, saltHealthRegenMultiplier, saltHungerGainMultiplier, shardLootMultiplier,
	spyglassExtraLootChance, sundialSpawnMultiplier, trapMechanismRevealChance, trinketCatalystRollNeeded, trinketClassOf, trinketForClass,
	trinketMessageKey, trinketUpgradeEnergyCost, vialDelaysBurstHealing, vialMaxHealPerTurn, vialTotalHealMultiplier,
} from '../src/simulation/trinkets';
import { TIME_TO_RESPAWN, baseRespawnCooldown, mobCount, respawnMobLimit, respawnStep, spawningWeight } from '../src/simulation/respawner';
import { nextQueuedFeeling } from '../src/spdLevelGen/trinketLevelGen';
import { trinketStatsDescription } from '../src/items/trinketInfo';
import { CENSER_CATEGORY_CHANCES, CENSER_GASES, CENSER_UNSET, censerAdvance, censerAfterGas, censerAimPoint, censerCellWeights, censerRefreshLeft, rollCenserGas } from '../src/simulation/chaoticCenser';

// Pins the trinket rules (`items/trinkets/*.java`, tag `v3.3.8`).
//
// Run: esbuild tools/verifyTrinkets.ts --bundle --platform=node --format=esm \
//   --outfile=tools/scratch/verifyTrinkets.mjs && node tools/scratch/verifyTrinkets.mjs

const close = (a: number, b: number, why: string) => assert.ok(Math.abs(a - b) < 1e-9, `${why}: ${a} vs ${b}`);

// The seventeen trinkets, ids/classes/keys unique and mutually resolvable.
assert.equal(TRINKETS.length, 17);
assert.equal(new Set(TRINKETS.map((t) => t.id)).size, 17);
for (const t of TRINKETS) {
	assert.ok(isTrinketId(t.id), t.id);
	assert.equal(trinketForClass(t.cls)?.id, t.id);
	assert.equal(trinketClassOf(t.id), t.cls);
	assert.equal(trinketMessageKey(t.id), `items.trinkets.${t.key}`);
}
assert.equal(isTrinketId('potionHealing'), false);

// Upgrade energy: 6/8/10/12 for most, 10/15/20 for the three costly ones; +3 is the cap.
for (const id of ['trinketRatSkull', 'trinketPetrifiedSeed', 'trinketExoticCrystals', 'trinketChaoticCenser']) {
	assert.deepEqual([0, 1, 2].map((l) => trinketUpgradeEnergyCost(id, l)), [6, 8, 10], id);
}
for (const id of ['trinketParchmentScrap', 'trinketMossyClump', 'trinketWondrousResin']) {
	assert.deepEqual([0, 1, 2].map((l) => trinketUpgradeEnergyCost(id, l)), [10, 15, 20], id);
}
assert.equal(canUpgradeTrinket(2), true);
assert.equal(canUpgradeTrinket(3), false);

// Catalyst: one on floors 1-3, `Int(4 - depth) == 0`; none from floor 5 or once dropped.
assert.equal(trinketCatalystRollNeeded(3, false, () => 0), true, 'floor 3: Int(1) is always 0');
assert.equal(trinketCatalystRollNeeded(3, false, (bound) => { assert.equal(bound, 1); return 0; }), true);
assert.equal(trinketCatalystRollNeeded(1, false, (bound) => { assert.equal(bound, 3); return 1; }), false);
assert.equal(trinketCatalystRollNeeded(2, true, () => 0), false, 'already dropped this run');
assert.equal(trinketCatalystRollNeeded(5, false, () => 0), false, 'depth < 5');

// Identity values with none carried (level -1).
assert.equal(ratSkullMultiplier(-1), 1);
assert.equal(parchmentEnchantMultiplier(-1), 1);
assert.equal(parchmentCurseMultiplier(-1), 1);
assert.equal(petrifiedGrassLootMultiplier(-1), 1);
assert.equal(petrifiedStoneInsteadOfSeedChance(-1), 0);
assert.equal(exoticConsumableChance(-1), 0);
assert.equal(mossyOverrideLevelChance(-1), 0);
assert.equal(cloverAlterChance(-1), 0);
assert.equal(mimicChanceMultiplier(-1), 1);
assert.equal(ebonyMimicChance(-1), 0);
assert.equal(resinPositiveCurseChance(-1), 0);
assert.equal(newtVisionMultiplier(-1), 1);
assert.equal(newtMindVisionRange(-1), 0);
assert.equal(saltHungerGainMultiplier(-1), 1);
assert.equal(saltHealthRegenMultiplier(-1), 1);
assert.equal(vialDelaysBurstHealing(-1), false);
assert.equal(vialTotalHealMultiplier(-1), 1);
assert.equal(vialMaxHealPerTurn(-1, 30), 30, 'no vial: the whole max HP');
assert.equal(shardLootMultiplier(-1, 3), 1);
assert.equal(censerAverageTurnsUntilGas(-1), -1);
assert.equal(ferretEvasionMultiplier(-1), 1);
assert.equal(spyglassExtraLootChance(-1), 0);
assert.equal(sundialSpawnMultiplier(-1, 3), 1);

// Level-indexed tables (level 0..3).
assert.deepEqual([0, 1, 2, 3].map(ratSkullMultiplier), [2, 3, 4, 5]);
assert.deepEqual([0, 1, 2, 3].map(parchmentEnchantMultiplier), [2, 4, 7, 10]);
assert.deepEqual([0, 1, 2, 3].map(parchmentCurseMultiplier), [1.5, 2, 1, 0]);
close(petrifiedGrassLootMultiplier(3), 1.25, 'petrified +3 loot');
assert.deepEqual([0, 1, 2, 3].map(petrifiedStoneInsteadOfSeedChance), [0.25, 0.46, 0.65, 0.8]);
assert.deepEqual([0, 1, 2, 3].map(exoticConsumableChance), [0.125, 0.25, 0.375, 0.5]);
assert.deepEqual([0, 1, 2, 3].map(mossyOverrideLevelChance), [0.25, 0.5, 0.75, 1]);
close(trapMechanismRevealChance(2), 0.3, 'trap mechanism +2 reveal');
assert.deepEqual([0, 1, 2, 3].map(cloverAlterChance), [0.25, 0.5, 0.75, 1]);
assert.equal(cloverDamageRoll(3, 9, 0.59), 9, '60% max');
assert.equal(cloverDamageRoll(3, 9, 0.6), 3, 'else min');
assert.deepEqual([0, 1, 2, 3].map(mimicChanceMultiplier), [1.5, 2, 2.5, 3]);
assert.deepEqual([0, 1, 2, 3].map(ebonyMimicChance), [0.125, 0.25, 0.375, 0.5]);
//Do not pass Array.map's index as the optional forcePositive argument.
assert.deepEqual([0, 1, 2, 3].map((level) => resinPositiveCurseChance(level)), [0.25, 0.5, 0.75, 1]);
assert.deepEqual([0, 1, 2, 3].map(resinExtraCurseChance), [0.125, 0.25, 0.375, 0.5]);
assert.deepEqual([0, 1, 2, 3].map(newtVisionMultiplier), [0.875, 0.75, 0.625, 0.5]);
assert.deepEqual([0, 1, 2, 3].map(newtMindVisionRange), [2, 3, 4, 5]);
close(saltHungerGainMultiplier(0), 1 / 1.25, 'salt +0 hunger');
close(saltHungerGainMultiplier(3), 1 / 2, 'salt +3 hunger');
assert.deepEqual([0, 1, 2, 3].map(saltHealthRegenMultiplier), [0.84, 0.73, 0.66, 0.6]);
assert.equal(vialDelaysBurstHealing(0), true);
assert.deepEqual([0, 1, 2, 3].map(vialTotalHealMultiplier), [1.125, 1.25, 1.375, 1.5]);
assert.deepEqual([0, 1, 2, 3].map((l) => vialMaxHealPerTurn(l, 20)), [4 + 3, 3 + 2, 2 + 1, 1 + 1], 'cap = c + round(pct * HT)');
assert.equal(shardLootMultiplier(1, 5), 1.4, 'capped at level + 1 = 2 items');
assert.equal(shardLootMultiplier(3, 2), 1.4);
assert.deepEqual([0, 1, 2, 3].map(censerAverageTurnsUntilGas), [300, 150, 100, 75]);
assert.deepEqual([0, 1, 2, 3].map(ferretEvasionMultiplier), [1.125, 1.25, 1.375, 1.5]);
assert.deepEqual([0, 1, 2, 3].map(spyglassExtraLootChance), [0.375, 0.75, 1.125, 1.5]);
close(sundialSpawnMultiplier(0, 21), 1.25, 'sundial at night');
close(sundialSpawnMultiplier(2, 12), 0.85, 'sundial by day');
assert.equal(sundialSpawnMultiplier(0, 7), 1.25, 'hour 7 is still night');
close(sundialSpawnMultiplier(0, 8), 0.95, 'hour 8 is day');

// `MossyClump`/`TrapMechanism.getNextFeeling()`: a seeded, persisted queue - same seed, same order, six per cycle.
{
	const draw = (trues: number, count: number) => {
		const queue = { feels: [] as boolean[], shuffles: 0 };
		const out: boolean[] = [];
		for (let i = 0; i < count; i++) out.push(nextQueuedFeeling(queue, trues, 12345n));
		return { out, queue };
	};
	const a = draw(2, 12), b = draw(2, 12);
	assert.deepEqual(a.out, b.out, 'deterministic for a seed');
	assert.equal(a.out.slice(0, 6).filter(Boolean).length, 2, 'each six-entry cycle holds exactly the two grass entries');
	assert.equal(a.out.slice(6, 12).filter(Boolean).length, 2);
	assert.equal(a.queue.shuffles, 2, 'two refills so far');
	assert.equal(draw(3, 6).out.filter(Boolean).length, 3, 'trap mechanism: three traps in six');
}

// ChaoticCenser: the countdown, the gas table and where it lands (`ChaoticCenser.java`).
{
	const fixed = (ints: number[]) => ({
		intRange: (lo: number, hi: number) => { const v = ints.shift()!; assert.ok(v >= lo && v <= hi, `intRange ${v} in [${lo}, ${hi}]`); return v; },
		chances: () => 0, element: <T>(list: readonly T[]) => list[0]!,
	});
	assert.equal(censerRefreshLeft(CENSER_UNSET, 300, fixed([260])), 260, 'first act rolls IntRange(avg*0.833, avg*1.2) = 249..360');
	assert.equal(censerRefreshLeft(200, 300, fixed([])), 200, 'a live countdown is kept');
	assert.equal(censerAfterGas(-5, 300, fixed([300])), 295, 'after a gas: += IntRange(270, 330)');
	assert.equal(censerAdvance(10, 3, 300), 7);
	assert.equal(censerAdvance(-99, 3, 300), -100, 'floored at -avg/3');
	assert.equal(censerAdvance(-100.5, 0, 300), -100, 'int cast toward zero');
	assert.deepEqual(CENSER_CATEGORY_CHANCES[0], [70, 25, 5]);
	assert.deepEqual(CENSER_CATEGORY_CHANCES[3], [40, 40, 20]);
	assert.deepEqual(CENSER_GASES.map((pool) => pool.map((g) => g.quantity)), [[300, 300, 200], [300, 300, 200], [300, 300, 200]]);
	assert.equal(rollCenserGas(4, true, fixed([])), undefined, 'level out of range');
	assert.equal(rollCenserGas(0, true, { ...fixed([]), chances: () => 2, element: (l) => l[2]! })?.gas, 'corrosiveGas', 'rare category, third entry');
	{
		let calls = 0;
		const picked = rollCenserGas(0, false, { ...fixed([]), chances: () => 0, element: (l) => l[calls++ === 0 ? 2 : 0]! });
		assert.equal(picked?.gas, 'toxicGas', 'Regrowth is rerolled while regeneration is off');
	}
	const open = () => false;
	const eight: ReadonlyArray<readonly [number, number]> = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
	assert.deepEqual(censerAimPoint({ x: 12, y: 10 }, { x: 10, y: 10 }, open, eight), { x: 12, y: 10 }, 'under 4 away: aim at it');
	assert.deepEqual(censerAimPoint({ x: 20, y: 10 }, { x: 10, y: 10 }, open, eight), { x: 19, y: 10 }, 'far: one step toward the hero');
	assert.deepEqual(censerAimPoint({ x: 20, y: 10 }, { x: 10, y: 10 }, (x) => x === 19, eight), { x: 20, y: 10 }, 'a solid neighbour cannot be aimed at');
	assert.deepEqual(censerCellWeights([{ x: 5, y: 5 }, { x: 5, y: 7 }, { x: 5, y: 9 }], { x: 5, y: 5 }), [8, 0, 0]);
	assert.deepEqual(censerCellWeights([{ x: 5, y: 5 }, { x: 5, y: 6 }, { x: 5, y: 8 }], { x: 5, y: 5 }), [8, 1, 0], 'one step further weighs 1');
}

// The stats text composes the real messages with the level's own numbers.
for (const t of TRINKETS) {
	const text = trinketStatsDescription(t.id, 0, 20);
	assert.ok(text === undefined || (typeof text === 'string' && !text.includes('{0}')), `${t.id} stats text resolved: ${text}`);
}
assert.equal(trinketStatsDescription('potionHealing', 0, 20), undefined);

// Wiring pins: each consumer reads the pure rule rather than keeping its own copy.
const read = (rel: string) => readFileSync(join(process.cwd(), rel), 'utf8');
assert.ok(read('src/simulation/combat.ts').includes('cloverDamageRoll('), 'hero damage rolls go through the clover');
assert.ok(read('src/scenes/dungeon/trinkets.ts').includes('ferretEvasionMultiplier(trinketLevelOf(scene'), 'ferret tuft scales the hero evasion');
assert.ok(read('src/scenes/dungeon/combatResolution.ts').includes('newtVisionMultiplier('), 'eye of newt scales the view radius');
assert.ok(read('src/scenes/dungeon/turnLoopAiming.ts').includes('saltRegenDelayDivisor('), 'salt cube divides the regeneration delay');
assert.ok(read('src/items/groundPlacement.ts').includes('trinketCatalystRollNeeded('), 'the catalyst roll runs at floor creation');
assert.ok(read('src/items/alchemy.ts').includes('trinketUpgradeEnergyCost('), 'the upgrade recipe charges the trinket cost');

// `Level.respawner` (R116): the cooldown table, the mob count and the limit.
assert.equal(TIME_TO_RESPAWN, 50);
assert.equal(baseRespawnCooldown({ amuletObtained: false, depth: 5, mobCount: 3, dark: false }), 50);
assert.ok(Math.abs(baseRespawnCooldown({ amuletObtained: false, depth: 5, mobCount: 3, dark: true }) - 100 / 3) < 1e-9, 'a DARK floor respawns in 2/3 of the time');
assert.equal(baseRespawnCooldown({ amuletObtained: true, depth: 1, mobCount: 3, dark: false }), 6, 'floor 1 after the Amulet: 2 per mob');
assert.deepEqual([0, 1, 2, 3, 6, 9].map((count) => baseRespawnCooldown({ amuletObtained: true, depth: 4, mobCount: count, dark: false })), [5, 5, 10, 15, 25, 25], 'after the Amulet: 5/5/10/15/25/25');
assert.equal(respawnMobLimit({ depth: 1, amuletObtained: false, large: false, roll: 2 }), 0, 'floor 1 never respawns before the Amulet');
assert.equal(respawnMobLimit({ depth: 1, amuletObtained: true, large: false, roll: 2 }), 10);
assert.equal(respawnMobLimit({ depth: 7, amuletObtained: false, large: false, roll: 2 }), 7);
assert.equal(respawnMobLimit({ depth: 7, amuletObtained: false, large: true, roll: 2 }), 10, 'a LARGE floor takes ceil(1.33x)');
assert.equal(mobCount([{ kind: 'rat', hp: 5 }, { kind: 'ghoul', hp: 5 }, { kind: 'ghoul', hp: 5 }, { kind: 'wraith', hp: 5 }, { kind: 'rat', hp: 5, isAlly: true }, { kind: 'gnoll', hp: 5, miniboss: true }]), 2, 'weights: rat 1, ghoul 0.5 each, wraith 0, allies and minibosses skipped');
assert.equal(spawningWeight('piranha'), 0);
assert.equal(respawnStep(2, 5, 50, () => true), 50, 'a placed mob restarts the full cooldown');
assert.equal(respawnStep(2, 5, 50, () => false), 1, 'a failed placement retries in one turn');
assert.equal(respawnStep(5, 5, 50, () => { throw new Error('over the limit must not spawn'); }), 50);
assert.ok(read('src/scenes/dungeon/trinkets.ts').includes('tickRespawner(scene, turnCost)'), 'the respawn clock ticks with the heros turns');

console.log('trinkets: all checks pass');
