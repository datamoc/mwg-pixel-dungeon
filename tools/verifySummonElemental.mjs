// R003 - the Summon Elemental spell (`items/spells/SummonElemental.java`, tag `v3.3.8`).
// The cast/recall/imbue flows and the shared raise-only ScrollEmpower charge pool live in
// scene glue (Pixi), so like verifyPotionKnowledge.mjs this file pins their shapes at
// source level: spawn filter, no-space refusal, recall (no detach/hook/dispel), fresh
// summon (scale, detach, hook chance), the four-way imbue, and the empower pool seams.
// Recipe, UnstableSpell discovery and scrap energy are already pinned in test:items.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readSceneSource } from './sceneSource.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const scene = readSceneSource();
const beacon = readFileSync(join(root, 'src/items/beacon.ts'), 'utf8').replace(/\r\n/g, '\n');
const saveSource = readFileSync(join(root, 'src/scenes/dungeon/deathSaveRefresh.ts'), 'utf8');
const loadSource = readFileSync(join(root, 'src/scenes/dungeon/panelsSingleUse.ts'), 'utf8');

// Spawn candidates are the eight neighbours that are passable, not chasm and unoccupied.
// Java (`onCast`) filters `passable` and unoccupied only; CHASM carries no PASSABLE flag
// (`Terrain.java`), so the port's explicit chasm refusal is redundant-but-harmless, not a divergence.
assert.match(scene,
	/neighbourOffsets\(8\)[\s\S]{0,400}?level\.passable\(cell\.x, cell\.y\)[\s\S]{0,200}?isChasmCell\(cell\.x, cell\.y\)[\s\S]{0,200}?creatureAt\(cell\.x, cell\.y\)/,
	'cast spawns onto a passable, non-chasm, unoccupied neighbour');

// No room: Java's hawk `no_space` line, and the scroll stays (detach runs only after a summon).
assert.match(scene,
	/spawnPoints\.length === 0[\s\S]{0,300}?spirithawk\.no_space/,
	'no free neighbour refuses with the hawk line');

// Recall finds this spell's own summon - the `InvisAlly` marker stand-in
// (`summonedByElementalSpell`), newborn or mature - moves it over, spends the turn,
// and neither detaches, nor rolls the scroll hook, nor dispels invisibility (Java returns early).
assert.match(scene,
	/creatures\.find\(\(c\) => c\.summonedByElementalSpell === true[\s\S]{0,200}?newbornElemental[\s\S]{0,80}?elemental[\s\S]{0,400}?moveTo\(existing, at\)/,
	'cast recalls a live InvisAlly-marked elemental of either kind');
assert.match(scene,
	/this\.moveTo\(existing, at\);\n\t\t\t\t\/\/Java logs nothing for the recall[\s\S]{0,300}?spendHeroTurn\(1\);\n\t\t\t\treturn;/,
	'recall spends the turn and returns before detach, hook and dispel');

// Fresh summon: imbued spells mature to their element, plain ones are born regional -
// `regionScale = max(2, 1 + floor(depth/5))` with damage 5s..5+5s, attack 5+5s,
// defense 5s, HT 15s (`Elemental.setSummonedALly`) - at full HP, awake, marked,
// with invisibility dispelled, the scroll detached and the turn spent.
assert.match(scene,
	/imbued\s*\?\s*this\.spawnMonster\('elemental'[\s\S]{0,80}?spawnMonster\('newbornElemental'/,
	'imbued casts mature, plain casts are born');
assert.match(scene,
	/regionScale = Math\.max\(2, 1 \+ Math\.floor\(this\.depth \/ 5\)\)/,
	'newborn region scale is max(2, 1 + floor(depth/5))');
assert.match(scene,
	/elemental\.accuracy = 5 \+ 5 \* regionScale;[\s\S]{0,80}?elemental\.evasion = 5 \* regionScale;[\s\S]{0,80}?elemental\.damage = \[5 \* regionScale, 5 \+ 5 \* regionScale\];[\s\S]{0,80}?elemental\.maxHp = 15 \* regionScale;/,
	'newborn stats follow setSummonedALly');
assert.match(scene,
	/delete this\.hero\.buffs\['invisibility'\];[\s\S]{0,200}?bag\.remove\('summonElemental', 1, instanceId\)/,
	'fresh summon dispels invisibility and detaches the scroll');

// The scroll hook runs only after a successful summon, on Java's `talentChance` -
// `1/Recipe.OUT_QUANTITY` over the spell's OWN nested recipe class, whose OUT_QUANTITY
// is 6 (not the 1/3 a generic-Recipe reading gives).
assert.match(scene,
	/this\.onScrollUsed\(1, 1 \/ 6\);/,
	'summon rolls the hook at 1/6');
// Same root cause in BeaconOfReturning: its nested OUT_QUANTITY is 5, so 1/5.
assert.match(beacon,
	/ctx\.onScrollUsed\?\.\(1, 1 \/ 5\);/,
	'beacon return rolls the hook at 1/5');

// Imbue offers exactly the four identified Java inputs and maps them fire/frost/shock/chaos,
// consuming the picked unit and writing the spell's element (persisted as SUMMON_CLASS in
// Java; the save/load round-trip is pinned once its envelope lines land).
assert.match(scene,
	/\['potionFlame', 'potionFrost', 'scrollRecharging', 'scrollTransmutation'\]/,
	'imbue lists Java’s four inputs');
assert.match(scene,
	/item\.identified !== false[\s\S]{0,200}?potionFlame/,
	'imbue needs identified inputs');
assert.match(scene,
	/pick\.id === 'potionFlame' \? 'fire' : pick\.id === 'potionFrost' \? 'frost'[\s\S]{0,120}?pick\.id === 'scrollRecharging' \? 'shock' : pick\.id === 'scrollTransmutation' \? 'chaos'/,
	'imbue maps all four inputs onto fire/frost/shock/chaos');
assert.match(scene,
	/bag\.remove\(pick\.id, 1, pick\.instanceId\);[\s\S]{0,80}?spell\.imbuedElement = type;/,
	'imbue consumes the picked unit into the spell');
assert.match(saveSource,
	/imbuedElement: item\.id === 'summonElemental'[\s\S]{0,220}?\)\.imbuedElement : undefined,/,
	'run saves the imbued element on each SummonElemental spell instance');
assert.match(loadSource,
	/item\.id === 'summonElemental' && source\?\.imbuedElement !== undefined[\s\S]{0,180}?\.imbuedElement = source\.imbuedElement;/,
	'run load restores the saved element onto its SummonElemental spell instance');

// `Talent.onScrollUsed`: the chance roll gates everything; a Mage with Inscribed Power
// resets the shared pool raise-only to factor*(1+rank); a Rogue with Inscribed Stealth
// prolongs invisibility instead (`Talent.java`).
assert.match(scene,
	/onScrollUsed\(this: DungeonScene, factor = 1, chance = 1\): void \{\n\t+if \(runDrawFloat\(1\) >= chance\) return;/,
	'the hook chance roll gates the effects');
assert.match(scene,
	/talentRank\('inscribed_power'\)[\s\S]{0,200}?inscribedPowerZaps = Math\.max\(this\.inscribedPowerZaps, Math\.trunc\(factor \* \(1 \+ rank\)\)\)/,
	'Inscribed Power resets the shared pool raise-only');
assert.match(scene,
	/talentRank\('inscribed_stealth'\)[\s\S]{0,200}?addBuff\(this\.hero, 'invisibility', factor \* \(1 \+ 2 \* rank\)\)/,
	'Inscribed Stealth prolongs invisibility instead');

// The pool itself is Java's `ScrollEmpower`: raise-only `reset` (max), one charge per
// empowered zap, both talent bonuses gated on a remaining charge.
assert.match(scene,
	/set empoweredZaps\(value: number\) \{ this\.scrollEmpowerCharges = Math\.max\(this\.scrollEmpowerCharges, Math\.max\(0, Math\.trunc\(value\)\)\); \}/,
	'the pool setter is raise-only like ScrollEmpower.reset');
assert.match(scene,
	/scrollEmpowerCharges > 0 \? EMPOWERING_SCROLLS_BONUS : 0[\s\S]{0,200}?scrollEmpowerCharges > 0 \? 2 : 0[\s\S]{0,400}?if \(this\.scrollEmpowerCharges > 0\) this\.scrollEmpowerCharges--;/,
	'empowered zaps spend one charge with both talent bonuses gated on it');

// Persistence: Java keeps `summonClass` on the spell across save/load (`SUMMON_CLASS`).
// The imbue rides the `bagSources` side channel like the spare-wand trio: the envelope
// declares it, the save writes it for the spell only, the load restores it onto the spell.
assert.match(scene,
	/imbuedElement\?: 'fire' \| 'frost' \| 'shock' \| 'chaos'/,
	'the envelope declares the imbue');
assert.match(scene,
	/imbuedElement: item\.id === 'summonElemental' \?/,
	'the save writes the imbue for the spell');
assert.match(scene,
	/if \(item\.id === 'summonElemental' && source\?\.imbuedElement !== undefined\)/,
	'the load restores the imbue onto the spell');

console.log('verifySummonElemental: all R003 flow pins hold');
