import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { shimHeadlessMwg } from './headlessShims.mjs';
import { readSceneSource } from './sceneSource.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const elementalCastSource = readFileSync(join(root, 'src/scenes/dungeon/hero/inventoryQuickslot.ts'), 'utf8');
const dropThrowSource = readFileSync(join(root, 'src/scenes/dungeon/hero/dropThrowScene.ts'), 'utf8');
assert.match(dropThrowSource,
	/applyLiquidWillpower\(this\.consumableContext\(\), id === 'potionStrength' \|\| id === 'potionExperience' \? 2 : 1\);[\s\S]*?return;/,
	'Potion.onThrow\'s Talent.onPotionUsed tail (Liquid Willpower) must fire on the effect branch too');
assert.equal(dropThrowSource.split('applyLiquidWillpower(this.consumableContext()').length - 1, 2, 'both shatter branches hook Liquid Willpower');
assert.match(elementalCastSource,
	/const existing = this\.creatures\.find\(\(c\) => c\.summonedByElementalSpell === true[\s\S]*?c\.kind === 'newbornElemental' \|\| c\.kind === 'elemental'[\s\S]*?c\.hp > 0\)/,
	'SummonElemental recall must select its own summoned newborn and mature elementals');
const dist = fileURLToPath(new URL('../node_modules/mwg/dist/', import.meta.url));
const out = mkdtempSync(join(tmpdir(), 'spd-items-'));
// NOTE: this file used to shadow the import above with a hand-rolled helper that rewrote
// every path to Windows backslashes - it worked on dev machines and broke the release
// workflow's ubuntu gate (v0.2.0) with ENOENT. Always use the real `node:url` helper.
function compile(source, destination) {
	const target = join(out, destination);
	mkdirSync(dirname(target), { recursive: true });
	writeFileSync(target, ts.transpileModule(readFileSync(source, 'utf8'), {
		compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, rewriteRelativeImportExtensions: true },
	}).outputText);
}
try {
	writeFileSync(join(out, 'package.json'), '{"type":"commonjs"}');
	compile(join(root, 'src/generated/mwlContent.ts'), 'generated/mwlContent.js');
	compile(join(root, 'src/generated/mwlTableTypes.ts'), 'generated/mwlTableTypes.js');
	compile(join(root, 'src/mwlContent.ts'), 'mwlContent.js');
	// Compiled under items/, preserving the real src/items/ nesting - ringModifiers.ts's own
	// `../mwlContent` import needs its true relative depth to resolve to the mwlContent.js above.
	compile(join(root, 'src/items/catalog.ts'), 'items/catalog.js');
	compile(join(root, 'src/items/formula.ts'), 'items/formula.js');
	compile(join(root, 'src/items/itemWorkflows.ts'), 'items/workflows.js');
	compile(join(root, 'src/items/ringModifiers.ts'), 'items/ringModifiers.js');
	compile(join(root, 'src/items/transmutation.ts'), 'items/transmutation.js');
	compile(join(root, 'src/talentEffects.ts'), 'talentEffects.js');
	compile(join(root, 'src/items/missiles.ts'), 'items/missiles.js');
	compile(join(root, 'src/items/itemCurses.ts'), 'items/itemCurses.js');
	compile(join(root, 'src/items/itemKinds.ts'), 'items/itemKinds.js');
// `bruteLootArmor` (ArmoredBrute.createLoot) reads only the RNG seam plus the trait table -
// no scene, no level stream - so the brute plate/scale split is pinned here.
	compile(join(root, 'src/spdRng.ts'), 'spdRng.js');
	compile(join(root, 'src/items/generator.ts'), 'items/generator.js');
// `ChooseBag()`'s pick and the bag `canHold` gates - scene-free, tested below.
compile(join(root, 'src/items/bags.ts'), 'items/bags.js');
// Spare-wand identity/charges and the per-wand WildMagic model - likewise scene-free.
compile(join(root, 'src/simulation/trinkets.ts'), 'simulation/trinkets.js');
compile(join(root, 'src/simulation/disintegration.ts'), 'simulation/disintegration.js');
compile(join(root, 'src/simulation/spareWands.ts'), 'simulation/spareWands.js');
compile(join(root, 'src/simulation/wandCharger.ts'), 'simulation/wandCharger.js');
compile(join(root, 'src/items/wandChargePool.ts'), 'items/wandChargePool.js');
compile(join(root, 'src/items/wands.ts'), 'items/wands.js');
compile(join(root, 'src/items/weaponAbilities.ts'), 'items/weaponAbilities.js');
	compile(join(root, 'src/items/resurrect.ts'), 'items/resurrect.js');
	compile(join(root, 'src/items/remainsUse.ts'), 'items/remainsUse.js');
	compile(join(root, 'src/items/itemActions.ts'), 'items/itemActions.js');
	compile(join(root, 'src/items/equipment.ts'), 'items/equipment.js');
	compile(join(root, 'src/simulation/shopValue.ts'), 'simulation/shopValue.js');
	compile(join(root, 'src/items/shopPricing.ts'), 'items/shopPricing.js');
	compile(join(root, 'src/items/statueWeapons.ts'), 'items/statueWeapons.js');
	compile(join(root, 'src/items/shopActions.ts'), 'items/shopActions.js');
	compile(join(root, 'src/items/blacksmith.ts'), 'items/blacksmith.js');
	// simulation/buffs.ts is framework-free (its mwg/random import is type-only), so the
	// monster-immunity gate is unit-tested here directly against the generated table.
	compile(join(root, 'src/simulation/mwlMonsterImmunities.ts'), 'simulation/mwlMonsterImmunities.js');
	compile(join(root, 'src/simulation/mwlBuffDurations.ts'), 'simulation/mwlBuffDurations.js');
	compile(join(root, 'src/simulation/buffs.ts'), 'simulation/buffs.js');
compile(join(root, 'src/simulation/combatState.ts'), 'simulation/combatState.js');
// `simulation/buffs.ts` reads the Char kind-flag atoms (`charState.ts`, R128); its only
// value import besides the tables above is `NEGATIVE_BUFF_DATA`, already compiled here.
compile(join(root, 'src/simulation/charState.ts'), 'simulation/charState.js');
// The journal Document model behind `groundPickup.ts`'s page heaps (R132) - scene-free,
// no imports of its own, so it compiles straight into the harness tree.
compile(join(root, 'src/journal/document.ts'), 'journal/document.js');
compile(join(root, 'src/journal/pageItems.ts'), 'journal/pageItems.js');
compile(join(root, 'src/journal/pageDrops.ts'), 'journal/pageDrops.js');
	// The meal chain value-imports `addBuff`/`reigniteBuff` from `../combat`, and the scroll drive
	// below needs `doomDamage` from it (`wands.js`'s combat import is type-only now, so
	// `consumables.js` is the first loader - it reads the meal-site write below, and this
	// early write stays as the backstop. Re-export the
	// pure helpers from the already-compiled real buffs module; keep `addCalls` for the
	// meal assertions, and leave `addBuff`/`reigniteBuff`/`buffBlocked` as observation
	// stubs (this drive still never observes real buff application).
	writeFileSync(join(out, 'combat.js'), `const buffs = require('./simulation/buffs.js');
exports.BUFF_DURATION = buffs.BUFF_DURATION;
exports.NEGATIVE_BUFFS = buffs.NEGATIVE_BUFFS;
exports.doomDamage = buffs.doomDamage;
exports.absorbShield = buffs.absorbShield;
exports.addCalls = [];
exports.addBuff = (target, id, duration) => exports.addCalls.push({ target, id, duration });
exports.reigniteBuff = () => {};
exports.buffBlocked = () => false;
`);
	// `consumables.ts` reads challenge gates at action time. The item workflow harness tests its
	// default unchallenged path, so a tiny stub avoids loading the full message catalogue; the
	// actual challenge predicate is compiled separately below and tested against explicit masks.
	writeFileSync(join(out, 'challenges.js'), 'exports.isChallengeEnabled = () => false;\n');
	mkdirSync(join(out, 'i18n'), { recursive: true });
	writeFileSync(join(out, 'i18n', 'index.js'), 'exports.t = (key, params) => key + (params ? "[" + Object.values(params).join(",") + "]" : "");\n');
	//`src/challenges.ts` reads custom challenges through `./playerSettings` (a browser
	//`Settings` singleton); the harness pins fresh-install defaults, so a stub with the
	//same shape stands in - mirroring the `i18n` stub above rather than loading storage.
	writeFileSync(join(out, 'playerSettings.js'), 'exports.playerSettings = { getCustom: () => "", setCustom: () => {} };\n');
	compile(join(root, 'src/challenges.ts'), 'challenges-real.js');
	const realChallengeRequire = createRequire(join(out, 'challenge-test.cjs'));
	const realChallenges = realChallengeRequire(join(out, 'challenges-real.js'));
	assert.equal(realChallenges.isItemBlocked('dewdrop'), false, 'Dewdrop is allowed without No Herbalism');
	const noHerbalism = new Set(['no_herbalism']);
	assert.equal(realChallenges.isItemBlocked('dewdrop', noHerbalism), true, 'No Herbalism blocks Dewdrops');
	assert.equal(realChallenges.isItemBlocked('seed', noHerbalism), false, 'Java blocks Dewdrops, not seeds, at Level.drop');
	assert.equal(realChallenges.isItemBlocked('potion', noHerbalism), false, 'other item kinds remain allowed');
	assert.equal(realChallenges.isPlantBlocked(), false, 'plants remain allowed without No Herbalism');
	assert.equal(realChallenges.isPlantBlocked(noHerbalism), true, 'No Herbalism blocks plant registration');
	const sharedDropSource = readFileSync(join(root, 'src/scenes/dungeon/npcShopBlacksmith.ts'), 'utf8');
	assert.match(sharedDropSource, /if \(isItemBlocked\(kind\)\) return null;/, 'the shared Level.drop seam rejects blocked item kinds');
	const monsterLootSource = readFileSync(join(root, 'src/scenes/dungeon/deathSaveRefresh.ts'), 'utf8');
	assert.match(monsterLootSource, /if \(isItemBlocked\(kind\)\) break;[\s\S]*?this\.spawnGroundItem\(kind, creature\.x, creature\.y, payload\);[\s\S]*?port\.log\.drops/,
		'blocked monster Dewdrops do not announce a drop that never reaches the floor');
	const plantSource = readFileSync(join(root, 'src/scenes/dungeon/environmentFireTraps.ts'), 'utf8');
	assert.match(plantSource, /monster\.allyKind !== 'shadowClone'[\s\S]*?runDrawInt\(0, 4\)[\s\S]*?auraProtection[\s\S]*?armorProcMultiplier\(monster\)/,
		'ShadowClone Camouflage must use the clone glyph-level roll, aura share, and defender glyph multiplier');
	assert.match(plantSource, /hero: \{ buffs: monster\.buffs \}[\s\S]*?announceCamouflage: false/,
		'non-hero Camouflage must prolong the moving actor without a player-facing log');
	assert.match(plantSource, /placePlant: \(cell, kind\) => \{[\s\S]*?applyPlantChallengeTerrain\(this,[\s\S]*?this\.manualPlants\.set\(cell, kind\)/,
		'Wand of Regrowth applies Java terrain changes and suppresses blocked plant registration');
	assert.match(plantSource, /for \(const plant of floor\.paint\.plants\)[\s\S]*?else if \(!applyPlantChallengeTerrain\(this,[\s\S]*?this\.placePortedFeature\(plant\.pos, plant\.kind\)/,
		'generated room plants obey No Herbalism while well water remains unaffected');
	const plantChallengeSource = readFileSync(join(root, 'src/scenes/dungeon/plantChallenge.ts'), 'utf8');
	assert.match(plantChallengeSource, /Level\.plant\(seed,pos\).*NO_HERBALISM/,
		'the challenge terrain helper documents Java plant semantics');
	const regrowthBombSource = readFileSync(join(root, 'src/scenes/dungeon/regrowthBomb.ts'), 'utf8');
	assert.match(regrowthBombSource, /mwlItemEffectValue\('regrowthBomb', 'bloomRadius'\)/,
		'RegrowthBomb uses its authored Java radius');
	assert.match(regrowthBombSource, /scene\.regrowth\.seed\(cx, cy, 10\)/,
		'RegrowthBomb seeds its persistent Regrowth blob over the flood');
	assert.match(regrowthBombSource, /SpdRandom\.chances\(\[0, 0, 2, 1\]\)[\s\S]*?randomUsingDefaults\(Cat\.SEED\)/,
		'RegrowthBomb keeps Java\'s two-or-three generated seed rolls');
	assert.match(regrowthBombSource, /SpdRandom\.chances\(\[0, 6, 3, 1\]\)[\s\S]*?'Dewcatcher'[\s\S]*?'Seedpod'[\s\S]*?'Starflower'|SpdRandom\.chances\(\[0, 6, 3, 1\]\)[\s\S]*?'Seedpod'[\s\S]*?'Starflower'[\s\S]*?'Dewcatcher'/,
		'RegrowthBomb keeps Java\'s final seed choice weights');
	assert.match(regrowthBombSource, /sourceClass === 'Dewcatcher'[\s\S]*?sourceClass === 'Seedpod'[\s\S]*?sourceClass === 'Starflower'/,
		'the final special plants do not fall through the carried-seed-only mapper');
	assert.match(regrowthBombSource, /applyPlantChallengeTerrain\(scene, cx, cy, activeChallenges\)/,
		'RegrowthBomb uses Level.plant terrain semantics under No Herbalism');
	const bombSource = readFileSync(join(root, 'src/items/bombEffects.ts'), 'utf8');
	assert.match(bombSource, /payload === 'regrowthBomb'[\s\S]*?growRegrowthBomb\(at\.x, at\.y\)/,
		'RegrowthBomb routes into its plant and blob effect, rather than instant grass painting');
	// shopActions.ts calls `t()` for the sell labels, which would pull the whole message catalogue
	// (all 19 locales) into this narrow tree. The stub keeps the key and its substituted values
	// visible, so the assertions below prove *which* SPD string each sell button uses and with what
	// price. The wording itself is the real catalogue's job, and `npm run i18n:verify` already
	// asserts every `{0}` a key declares is supplied.
	mkdirSync(join(out, 'i18n'), { recursive: true });
	writeFileSync(join(out, 'i18n', 'index.js'),
		'exports.t = (key, params) => key + (params ? "[" + Object.values(params).join(",") + "]" : "");\n');
	compile(join(root, 'src/items/blandfruit.ts'), 'items/blandfruit.js');
	compile(join(root, 'src/items/alchemy.ts'), 'items/alchemy.js');
	compile(join(root, 'src/items/alchemyFind.ts'), 'items/alchemyFind.js');
	compile(join(root, 'src/items/alchemySlots.ts'), 'items/alchemySlots.js');
	// R112's run-wide potion class store (the potion twin of `simulation/ringKnow.ts`,
	// scene-keyed the same way; exotic ids normalize through `potionRegularCounterpart`).
	compile(join(root, 'src/items/potionKnow.ts'), 'items/potionKnow.js');
	compile(join(root, 'src/items/alchemyRules.ts'), 'items/alchemyRules.js');
	compile(join(root, 'src/simulation/capeOfThorns.ts'), 'simulation/capeOfThorns.js');
	compile(join(root, 'src/adapters/mwgRandom.ts'), 'adapters/mwgRandom.js');
	compile(join(root, 'src/items/artifactActions.ts'), 'items/artifactActions.js');
	compile(join(root, 'src/items/cloak.ts'), 'items/cloak.js');
	compile(join(root, 'src/items/groundPickup.ts'), 'items/groundPickup.js');
	compile(join(root, 'src/items/fireContent.ts'), 'items/fireContent.js');
	// The Sandals of Nature's rules are scene-free (only the authored MWL rows feed them), so the
	// artifact's charge economy, seed list and root cost are checked here rather than only live.
	compile(join(root, 'src/items/sandals.ts'), 'items/sandals.js');
	// The Talisman of Foresight's scry formulas (cone arc, charge cost, exp curve, per-turn trickle)
	// are scene-free in the same way, so they are pinned here against Java's own numbers.
	compile(join(root, 'src/items/talisman.ts'), 'items/talisman.js');
compile(join(root, 'src/items/chains.ts'), 'items/chains.js');
compile(join(root, 'src/items/horn.ts'), 'items/horn.js');
compile(join(root, 'src/items/armband.ts'), 'items/armband.js');
compile(join(root, 'src/simulation/hunger.ts'), 'simulation/hunger.js');
compile(join(root, 'src/mechanics/cone.ts'), 'mechanics/cone.js');
//`talisman.js` reads `WALL` off `dungeonConstants.js`, which the suite otherwise only compiles
//much later (line ~2110) - recompiling it here is the same idempotent write.
compile(join(root, 'src/dungeonConstants.ts'), 'dungeonConstants.js');
	// The Dried Rose's ghost stats, recharge clock and petal economy are scene-free the same way.
	compile(join(root, 'src/items/rose.ts'), 'items/rose.js');
	//`beacon.js` reads `isOpenSpace` off `simulation/crystalSpire.js` (itself just
	//`gnollGeomancer.js` offsets) since the recall push learned the LARGE/open-space
	//gate. The LARGE read itself stays behind the flow context's `isLargeKind`, so
	//`monsters.js` (whose `simulation/combat` re-export this harness never loads)
	//stays out of this tree.
	compile(join(root, 'src/simulation/gnollGeomancer.ts'), 'simulation/gnollGeomancer.js');
	compile(join(root, 'src/simulation/crystalSpire.ts'), 'simulation/crystalSpire.js');
compile(join(root, 'src/items/beacon.ts'), 'items/beacon.js');
compile(join(root, 'src/items/spells.ts'), 'items/spells.js');
compile(join(root, 'src/items/honeypot.ts'), 'items/honeypot.js');
compile(join(root, 'src/items/bombs.ts'), 'items/bombs.js');
compile(join(root, 'src/items/selfUse.ts'), 'items/selfUse.js');
//`readScrollFlow` pulls `selectScrollId`, the prismatic max-HP table and the real
//talent/curse helpers; `../combat` stays stubbed (this drive never observes addBuff).
//`upgradeGearFlow` adds the ammo-class set, which needs only the generated table.
compile(join(root, 'src/classes.ts'), 'classes.js');
compile(join(root, 'src/items/scrolls.ts'), 'items/scrolls.js');
compile(join(root, 'src/simulation/prismatic.ts'), 'simulation/prismatic.js');
// Rage's CrystalGuardian beckon exception reads the shared Crystal mine rule; compile its
// renderer-free geometry dependency too so this temporary tree resolves the real helper.
compile(join(root, 'src/simulation/gnollGeomancer.ts'), 'simulation/gnollGeomancer.js');
compile(join(root, 'src/simulation/crystalSpire.ts'), 'simulation/crystalSpire.js');
compile(join(root, 'src/items/scrollEffects.ts'), 'items/scrollEffects.js');
compile(join(root, 'src/items/brokenSeal.ts'), 'items/brokenSeal.js');
compile(join(root, 'src/items/enchantScroll.ts'), 'items/enchantScroll.js');
compile(join(root, 'src/items/divination.ts'), 'items/divination.js');
compile(join(root, 'src/items/enchantScroll.ts'), 'items/enchantScroll.js');
compile(join(root, 'src/simulation/fear.ts'), 'simulation/fear.js');
compile(join(root, 'src/items/passiveId.ts'), 'items/passiveId.js');
compile(join(root, 'src/items/metamorphosis.ts'), 'items/metamorphosis.js');
compile(join(root, 'src/items/divineInspiration.ts'), 'items/divineInspiration.js');
compile(join(root, 'src/items/stones.ts'), 'items/stones.js');
//The blink family adds `Roguelike` (barrelled) and `../i18n` (stubbed); `../combat`
//is type-only there, so nothing else new resolves at runtime.
compile(join(root, 'src/simulation/preparation.ts'), 'simulation/preparation.js');
//Zero-import like its neighbour: creature views and key-passing say only.
compile(join(root, 'src/simulation/ratmogrify.ts'), 'simulation/ratmogrify.js');
//The grass apply half is zero-import too: terrain ids as values, scripted rolls.
//Targeting's only runtime seam is the sibling roguelike interface (type-only here).
compile(join(root, 'src/simulation/highGrass.ts'), 'simulation/highGrass.js');
compile(join(root, 'src/simulation/targeting.ts'), 'simulation/targeting.js');
//The blob module is type-only at runtime too (terrain ids as values on contexts).
compile(join(root, 'src/simulation/environmentalBlobs.ts'), 'simulation/environmentalBlobs.js');
//The wandering trio is the same shape: creature views, terrain ids as values, scripted pick.
compile(join(root, 'src/simulation/wandering.ts'), 'simulation/wandering.js');
//`spells.js` upgrades through `itemWorkflows.js` by its real name, while the suite otherwise
//only compiles that module as `workflows.js` (line 26) - recompiling it here under its own
//name is the same idempotent write.
compile(join(root, 'src/items/itemWorkflows.ts'), 'items/itemWorkflows.js');
	// The Ring of Wealth's bonus-drop counters and drop catalogue are scene-free in the same way.
	compile(join(root, 'src/items/shopStock.ts'), 'items/shopStock.js');
	compile(join(root, 'src/items/wealthDrops.ts'), 'items/wealthDrops.js');
	// `ArtifactRecharge`'s per-artifact charge table and banking, the same way.
	compile(join(root, 'src/items/artifactRecharge.ts'), 'items/artifactRecharge.js');
	// Strength requirements are pure and scene-free, pinned against Java's numbers below.
	compile(join(root, 'src/items/strReq.ts'), 'items/strReq.js');
compile(join(root, 'src/items/appearanceFrames.ts'), 'items/appearanceFrames.js');
	// The framework side is the installed `@datamoc/mw_games` build the game itself ships,
	// shimmed rather than compiled from a sibling checkout of the framework's sources - the two
	// are different versions in general, so compiling a checkout would test something this port
	// does not depend on. mwg's dist is ESM and this temporary tree is CommonJS, which `require()`
	// bridges directly on Node >= 22.12.
	function shim(destination, source) {
		const target = join(out, destination);
		mkdirSync(dirname(target), { recursive: true });
		writeFileSync(target, `module.exports = require(${JSON.stringify(source)});\n`);
	}
	shim(join('actors', 'Inventory.js'), join(dist, 'actors', 'Inventory.js'));
	shim(join('actors', 'Appearances.js'), join(dist, 'actors', 'Appearances.js'));
	//P29: the mwg subpath shims derive from the headless entry's own membership
	shimHeadlessMwg(out, dist);
	//The workflow module imports only actors and Random from the package, so provide a tiny local barrel.
	mkdirSync(join(out, 'node_modules/mwg'), { recursive: true });
	writeFileSync(join(out, 'node_modules/mwg/index.js'),
		`exports.Actors = require(${JSON.stringify(join(dist, 'actors', 'index.js'))}); exports.Random = require(${JSON.stringify(join(dist, 'core', 'Random.js'))}); exports.Roguelike = require(${JSON.stringify(join(dist, 'roguelike', 'index.js'))});\n`);
	const require = createRequire(join(out, 'check.cjs'));
	const { Inventory } = require('./actors/Inventory.js');
	const { Appearances } = require('./actors/Appearances.js');
	const { transferEnhancement, upgradeItem, reverseCurseInfusion, curseInfusionLevelBonus } = require('./items/workflows.js');
	const { transferClassArmor } = require('./items/equipment.js');
	const { transmuteItem, isTransmutableForScroll, missileTierForClass } = require('./items/transmutation.js');
	const { missileDamageRange, missileStrengthRequirement, missileMasteryKey, missilePickupValid, recordMissileUpgrade, missileAdjacentAccFactor, missileBaseUses, bolasCrippleTurns, tomahawkBleedRange, BOOMERANG_RETURN_TURNS, BOOMERANG_RETURN_ACC_FACTOR, tippedDartUseDivisor, TIPPED_DART_BY_SEED } = require('./items/missiles.js');
	const { blacksmithTurnInFavor, BLACKSMITH_FAVOR_CAP, BLACKSMITH_QUEST_BOSS_BONUS } = require('./items/blacksmith.js');
	// R112 `Potion`'s static `ItemStatusHandler` (tag v3.3.8): the run-wide known set is
	// per-scene, exotic ids normalize to their regular counterpart on write AND read
	// (`ExoticPotion.setKnown()` / `ExoticPotion.isKnown()`), and one learned class reveals
	// the exotic sibling that shares its entry.
	const { potionKindsKnownFor, markPotionKindsKnown, potionKindKnown } = require('./items/potionKnow.js');
	const potionSceneA = {};
	const potionSceneB = {};
	markPotionKindsKnown(potionSceneA, ['potionHealing']);
	const potionKnownA = potionKindsKnownFor(potionSceneA);
	assert.equal(potionKindKnown(potionKnownA, 'potionHealing'), true, 'a quaffed potion class reads as known');
	assert.equal(potionKindKnown(potionKnownA, 'potionStrength'), false, 'a class never learned stays unknown');
	assert.equal(potionKindKnown(potionKnownA, 'potionShielding'), true, 'the exotic sibling answers through its regular counterpart');
	assert.equal(potionKindKnown(potionKnownA, 'potionShrouding'), false, 'the unrelated exotic pair stays unknown');
	assert.equal(potionKindsKnownFor(potionSceneA), potionKnownA, 'the set is stable per scene');
	markPotionKindsKnown(potionSceneB, ['potionShrouding']);
	const potionKnownB = potionKindsKnownFor(potionSceneB);
	assert.equal(potionKnownB.has('potionInvis'), true, 'ExoticPotion.setKnown() stores the regular entry');
	assert.equal(potionKnownB.has('potionShrouding'), false, 'the exotic id itself never enters the store');
	assert.notEqual(potionKnownA, potionKnownB, 'each scene owns its own set');
	assert.equal(potionKindKnown(potionKnownA, 'potionInvis'), false, "scene B's knowledge never leaks into scene A");
	// `MissileWeapon.baseUses` (tag `v3.3.8`): Java's field defaults to 8, and each class overrides
	// it. It is a property of the *wielded missile class*, not the hero class - this port used to
	// derive it as `duelist ? 12 : 5`, which was wrong for every other class's missile.
	assert.deepEqual(
		['ThrowingStone', 'ThrowingKnife', 'ThrowingSpike', 'ThrowingSpear', 'Kunai', 'ThrowingClub',
			'ThrowingHammer', 'Bolas', 'Tomahawk', 'HeavyBoomerang', 'Shuriken', 'ForceCube', 'Javelin',
			'Trident', 'FishingSpear'].map(missileBaseUses),
		[5, 5, 12, 8, 8, 12, 12, 5, 5, 5, 5, 5, 8, 8, 8],
		'per-class baseUses match MissileWeapon.baseUses and its overrides',
	);
	// The same authored table now decides what a *wielded* missile deals - damage the port could not
	// reach at all while only the hero class's own missile was throwable.
	assert.deepEqual(missileDamageRange('Bolas', 0), [4, 9], "Bolas keeps Java's own min/max overrides");
	assert.deepEqual(missileDamageRange('Bolas', 3), [4, 9 + 2 * 3], 'Bolas min never scales; max scales (tier-1)*lvl');
	assert.deepEqual(missileDamageRange('Tomahawk', 0), [6, 16], "Tomahawk keeps Java's round(1.5*tier)/round(4*tier) bases");
	assert.deepEqual(missileDamageRange('ThrowingKnife', 1), [3, 8], "knives keep Java's 6*tier max base and 2*lvl scaling");
	assert.deepEqual(missileDamageRange('ThrowingStone', 1), [3, 6], "stones keep Java's 5*tier max base and tier*lvl scaling");
	assert.equal(missileStrengthRequirement('ThrowingStone', 0), 9, 'a tier-1 missile requires one less STR than its weapon tier');
	assert.equal(missileStrengthRequirement('ThrowingStone', 3), 7, 'missile STRReq follows the thrown stack level');
	assert.equal(missileStrengthRequirement('ThrowingStone', 0, true), 7, 'PotionOfMastery subtracts two from missile STRReq');
	assert.equal(missileMasteryKey('stable-set'), 'missile-set:stable-set', 'missile mastery keys survive display instance-id changes');
	const aiming = readFileSync(join(root, 'src/scenes/dungeon/turnLoopAiming.ts'), 'utf8');
	assert.match(aiming, /const thrownStrReq = missileSTRReq\(missile\.tier, thrownLevel\);[\s\S]*?attackMode: 'throw', damage: thrownDamage, thrownStrReq,/,
		'ordinary throws pass the missile stack level and its own STRReq into combat');
	assert.match(aiming, /damageRollMultiplier: this\.projectileMomentumDmgFactor\(\) }, target, thrownAccFactor\);/,
		'ordinary throws preserve their missile class through combat resolution');
	const masteryPick = readFileSync(join(root, 'src/scenes/dungeon/masteryPotion.ts'), 'utf8');
	assert.match(masteryPick, /MWL_MISSILE_BY_CLASS\.has\(missile\.sourceClass\)/,
		'PotionOfMastery offers carried missile stacks');
	const missilePickerSource = readFileSync(join(root, 'src/scenes/dungeon/panelsSingleUse.ts'), 'utf8');
	assert.match(missilePickerSource, /missileFlightArt\(missile\?\.sourceClass \?\? activeClass \?\? '', tippedSeed\)\?\.frame/,
		'mastery picker rows use their missile class and tipped seed for the Java sprite frame');
	assert.deepEqual(missileDamageRange('ForceCube', 3), [13, 40], 'tier-5 min scales lvl and max scales tier*lvl');
	// `Bolas.proc()` / `Tomahawk.proc()` (tag `v3.3.8`): `Cripple.DURATION/2` and a bleed roll of
	// `NormalFloat(minBleed(lvl), maxBleed(lvl))` with `minBleed = 3 + lvl/2f`, `maxBleed = 6 + lvl`.
	assert.equal(bolasCrippleTurns(), 5, 'Bolas cripples for half of Cripple.DURATION (10f)');
	assert.deepEqual(tomahawkBleedRange(0), [3, 6]);
	assert.deepEqual(tomahawkBleedRange(6), [6, 12]);
	// `MissileWeapon.adjacentAccFactor` (tag `v3.3.8`): the ranged accuracy factor carried by every
	// thrown weapon and the spirit bow - `0.5f` adjacent (a hero gets `0.5 + 0.25*POINT_BLANK`
	// instead), `1.5f` at any distance. Point Blank is accuracy-only and hero-only.
	assert.equal(missileAdjacentAccFactor(true, true, 0), 0.5, 'a thrown weapon at melee range is -50% accurate');
	assert.equal(missileAdjacentAccFactor(true, true, 1), 0.75, 'Point Blank 1 is 0.5 + 0.25*1');
	assert.equal(missileAdjacentAccFactor(true, true, 3), 1.25, 'Point Blank 3 is 0.5 + 0.25*3, a +10% bonus over baseline');
	assert.equal(missileAdjacentAccFactor(true, false, 3), 0.5, 'Point Blank is the *hero* talent - a monster throwing at melee range stays at a flat 0.5');
	// `TippedDart.durabilityPerUse()` with `Talent.DURABLE_TIPS` (tag `v3.3.8`):
	// `use /= (1 + points)` while a Warden throws tipped darts (2x/3x/4x total durability).
	assert.equal(tippedDartUseDivisor('firebloom', 1, true), 2, 'Warden rank 1 doubles tipped-dart durability');
	assert.equal(tippedDartUseDivisor('firebloom', 3, true), 4, 'Warden rank 3 quadruples it');
	assert.equal(tippedDartUseDivisor('firebloom', 0, true), 1, 'unranked Warden throws at full cost');
	assert.equal(tippedDartUseDivisor('firebloom', 3, false), 1, 'a non-Warden gets no divisor');
	assert.equal(tippedDartUseDivisor('rotberry', 3, true), 1, 'rot darts are exempt per their desc');
	compile(join(root, 'src/items/candles.ts'), 'items/candles.js');
	const { candleRitualSlots, placeCandleAtSlot, aimCandleFlow } = require('./items/candles.js');
	// `CeremonialCandle.checkCandles()` slots: the four cardinal neighbours of ritualPos.
	assert.deepEqual(candleRitualSlots(117, 32), [{ x: 21, y: 2 }, { x: 22, y: 3 }, { x: 21, y: 4 }, { x: 20, y: 3 }]);
	{
		// Aimed placement consumes one candle onto the validated slot; the fourth
		// completes the ritual (slots cleared, newborn elemental spawned at ritualPos).
		let carried = 4;
		const said = [];
		let spawnedAt = null;
		const scene = {
			bag: { find: () => (carried > 0 ? {} : undefined), remove: () => { carried--; } },
			ritualPos: 117,
			level: { width: 32, height: 32, passable: () => true },
			hero: { x: 0, y: 0 },
			ritualCandles: [false, false, false, false],
			isChasmCell: () => false,
			creatureAt: () => null,
			spawnNewbornElemental: (at) => { spawnedAt = at; return {}; },
			say: (line) => { said.push(line); },
		};
		placeCandleAtSlot(scene, 0);
		assert.equal(carried, 3);
		assert.deepEqual(scene.ritualCandles, [true, false, false, false]);
		placeCandleAtSlot(scene, 0);
		assert.equal(carried, 3, 'an already-filled slot consumes nothing');
		placeCandleAtSlot(scene, 9);
		assert.equal(carried, 3, 'an out-of-range slot consumes nothing');
		placeCandleAtSlot(scene, 1);
		placeCandleAtSlot(scene, 2);
		placeCandleAtSlot(scene, 3);
		assert.equal(carried, 0);
		assert.deepEqual(scene.ritualCandles, [false, false, false, false], 'completion clears the placements first');
		assert.deepEqual(spawnedAt, { x: 21, y: 3 }, 'elemental rises at ritualPos when free');
		assert.ok(said.some((line) => String(line).includes('port.log.ritualfire')), 'completion says the ritual line');
	}
	{
	// The moved aim half (`aimCandleFlow`, the file-size refactor's twenty-fifth
	// extraction): no candle or no ritual never aims; confirms place validated slots.
	let aimed = null;
	const placed = [];
	let turns = 0;
	const said = [];
	const free = [true, false, true, true];
	const ctx = {
		hasCandle: () => true,
		ritualPos: 117,
		levelWidth: 32,
		isSlotFree: (slot) => free[slot],
		beginAim: (opts) => { aimed = opts; },
		placeCandle: (slot, instanceId) => { placed.push([slot, instanceId]); },
		spendTurn: () => { turns++; },
		say: (line, level) => { said.push(`${level}:${line}`); },
		t: (key) => key,
	};
	aimCandleFlow(ctx, 'c1');
	assert.equal(aimed.range, 6, 'the throw aims at six cells');
	assert.equal(aimed.validate({ x: 21, y: 2 }), true, 'an empty slot validates');
	assert.equal(aimed.validate({ x: 22, y: 3 }), false, 'a filled slot does not');
	assert.equal(aimed.validate({ x: 0, y: 0 }), false, 'a non-slot does not');
	aimed.onConfirm({ x: 21, y: 2 });
	assert.deepEqual(placed, [[0, 'c1']], 'confirms place the validated slot');
	assert.equal(turns, 1, 'and spend the throw turn');
	let aimed2 = null;
	aimCandleFlow({ ...ctx, hasCandle: () => false, beginAim: (opts) => { aimed2 = opts; } });
	assert.equal(aimed2, null, 'no candle, no aim');
	let aimed3 = 'unset';
	const said3 = [];
	aimCandleFlow({ ...ctx, ritualPos: -1, beginAim: (opts) => { aimed3 = opts; }, say: (line) => { said3.push(line); } });
	assert.equal(aimed3, 'unset', 'no ritual, no aim');
	assert.ok(said3.some((line) => String(line).includes('candleneeded')), 'just the needed line');
}
// `HolyTome.execute()`'s `AC_CAST` and `GuidingLight.onCast()` (tag `v3.3.8`): the
// purse/row decisions and the pre-aim gates, driven headlessly. Resolution (damage,
// press, turn, charge) is scene presentation and covered live instead.
compile(join(root, 'src/simulation/clericSpells.ts'), 'simulation/clericSpells.js');
compile(join(root, 'src/items/holyTome.ts'), 'items/holyTome.js');
const { findHolyTome, useHolyTomeFlow, castGuidingLightFlow, castHolyIntuitionFlow, castShieldOfLightFlow, castRecallFlow, castSunrayFlow, castDivineSenseFlow, castBlessFlow, castCleanseFlow, directTomeCharge, tomePickerCost, tomeSpellKey, isHolyIntuitionCandidate } = require('./items/holyTome.js');
const tomeCtx = (tome, overrides = {}) => ({
	bag: { find: () => tome, items: [] },
	heroLevel: 5,
	magicImmune: false,
	talentRank: () => 0,
	openSpellPicker: (rows, onPick) => { tomeCtx.picked = [rows, onPick]; },
	beginSpellAim: (onConfirm) => { tomeCtx.aimed = onConfirm; },
	openBagPicker: (title, entries, onPick) => { tomeCtx.bagged = [title, entries, onPick]; },
	resolveGuidingLight: () => {},
	castHolyBuff: (spell) => { tomeCtx.buffed = spell; },
	resolveHolyIntuition: (pick) => { tomeCtx.intuited = pick; },
	resolveShieldOfLight: () => {},
	recallTrackedClass: () => undefined,
	resolveRecall: () => { tomeCtx.recalled = true; },
	resolveSunray: () => { tomeCtx.sunrayed = true; },
	resolveDivineSense: () => { tomeCtx.sensed = true; },
	resolveBless: () => { tomeCtx.blessed = true; },
	resolveCleanse: () => { tomeCtx.cleansed = true; },
	subclass: () => '',
	hasBuff: () => false,
	wallActive: () => false,
	ascendedActive: () => false,
	ascendedFlashCasts: () => 0,
	levelSpan: () => 40,
	resolveRadiance: () => { tomeCtx.radianced = true; },
	resolveHolyLance: () => { tomeCtx.lanced = true; },
	resolvePrayer: () => { tomeCtx.prayed = true; },
	resolveSmite: () => { tomeCtx.smitten = true; },
	resolveLayOnHands: () => { tomeCtx.laidOnHands = true; },
	resolveAura: () => { tomeCtx.aura = true; },
	resolveHallowedGround: () => { tomeCtx.hallowed = true; },
	resolveWallOfLight: () => { tomeCtx.walled = true; },
	resolveJudgement: () => { tomeCtx.judged = true; },
	resolveFlash: () => { tomeCtx.flashed = true; },
	say: (line, level) => { (tomeCtx.said = tomeCtx.said || []).push(`${level}:${line}`); },
	t: (key) => key,
	...overrides,
});
assert.equal(findHolyTome({ find: (id) => (id === 'holyTome' ? { id } : undefined) }).id, 'holyTome');
assert.equal(findHolyTome({ find: () => undefined }), undefined, 'no tome, no cast');
{
	// A full tome opens the three tier-1 rows, all affordable.
	tomeCtx.picked = null;
	useHolyTomeFlow(tomeCtx({ charge: 3, partialCharge: 0, level: 0, exp: 0 }));
	const [rows, onPick] = tomeCtx.picked;
	assert.deepEqual(rows.map((r) => [r.spell, r.affordable]),
		[['guidingLight', true], ['holyWeapon', true], ['holyWard', true]]);
	// Picking a buff casts it; picking the bolt opens the aim.
	tomeCtx.buffed = null;
	tomeCtx.aimed = null;
	onPick('holyWeapon');
	assert.equal(tomeCtx.buffed, 'holyWeapon');
	onPick('guidingLight');
	assert.equal(typeof tomeCtx.aimed, 'function', 'the bolt aims before it spends');
}
{
	// One charge: the bolt and HolyWard (cost 1, no Java chargeUse override) are
	// affordable, HolyWeapon (cost 2) is not; the purse is re-checked at cast.
	tomeCtx.picked = null;
	useHolyTomeFlow(tomeCtx({ charge: 1 }));
	const [rows] = tomeCtx.picked;
	assert.deepEqual(rows.map((r) => r.affordable), [true, false, true]);
	tomeCtx.said = [];
	castGuidingLightFlow(tomeCtx({ charge: 0 }));
	assert.ok(tomeCtx.said.some((l) => l.includes('port.log.tomenospell')), 'broke casters refuse');
	tomeCtx.said = [];
	useHolyTomeFlow(tomeCtx({ charge: 3, cursed: true }));
	assert.ok(tomeCtx.said.some((l) => l.includes('port.log.tomecursed')), 'cursed refuses with its own line');
	tomeCtx.picked = null;
	useHolyTomeFlow(tomeCtx({ charge: 3 }, { magicImmune: true }));
	assert.equal(tomeCtx.picked, null, 'MagicImmune offers no cast at all');
}
{
	// Talent ranks add HolyIntuition (cost 4-points) and ShieldOfLight (cost 1)
	// after the base three, per ClericSpell.getSpellList tier 1.
	const ranks = { holy_intuition: 1, shield_of_light: 2 };
	const ctx = tomeCtx({ charge: 3, partialCharge: 0, level: 0, exp: 0 },
		{ talentRank: (id) => ranks[id] ?? 0 });
	tomeCtx.picked = null;
	useHolyTomeFlow(ctx);
	const [rows, onPick] = tomeCtx.picked;
	assert.deepEqual(rows.map((r) => [r.spell, r.affordable]),
		[['guidingLight', true], ['holyWeapon', true], ['holyWard', true],
		['holyIntuition', true], ['shieldOfLight', true]]);
	// Picking intuition opens the bag selector; picking the shield aims.
	tomeCtx.bagged = null;
	tomeCtx.aimed = null;
	onPick('holyIntuition');
	assert.equal(tomeCtx.bagged[0], 'port.spell.holyintuition.prompt', 'intuition asks for an item');
	onPick('shieldOfLight');
	assert.equal(typeof tomeCtx.aimed, 'function', 'the shield aims before it spends');
	// The purse is re-checked at cast: intuition rank 1 needs 3, the shield 1.
	tomeCtx.said = [];
	castHolyIntuitionFlow(tomeCtx({ charge: 2 }, { talentRank: (id) => ranks[id] ?? 0 }));
	assert.ok(tomeCtx.said.some((l) => l.includes('port.log.tomenospell')), 'short purses refuse intuition');
	tomeCtx.said = [];
	castShieldOfLightFlow(tomeCtx({ charge: 0 }, { talentRank: (id) => ranks[id] ?? 0 }));
	assert.ok(tomeCtx.said.some((l) => l.includes('port.log.tomenospell')), 'short purses refuse the shield');
	tomeCtx.said = [];
	castShieldOfLightFlow(tomeCtx({ charge: 3 }));
	assert.ok(tomeCtx.said.some((l) => l.includes('port.log.tomenospell')), 'no talent, no shield');
}
{
	// HolyIntuition.usableOnItem: unidentified gear with an unknown curse only.
	assert.equal(isHolyIntuitionCandidate({ id: 'weaponReward', quantity: 1 }), true);
	assert.equal(isHolyIntuitionCandidate({ id: 'armorReward', quantity: 1 }), true);
	assert.equal(isHolyIntuitionCandidate({ id: 'ring_garnet', quantity: 1 }), true);
	assert.equal(isHolyIntuitionCandidate({ id: 'wand', quantity: 1 }), true);
	assert.equal(isHolyIntuitionCandidate({ id: 'wand', quantity: 1, identified: true }), false, 'known items are out');
	assert.equal(isHolyIntuitionCandidate({ id: 'wand', quantity: 1, cursedKnown: true }), false, 'known curses are out');
	assert.equal(isHolyIntuitionCandidate({ id: 'potion_heal', quantity: 1 }), false, 'consumables are out');
	assert.equal(isHolyIntuitionCandidate({ id: 'wand', quantity: 0 }), false, 'empty stacks are out');
}
{
	// Tier-2 rows join in ClericSpell.getSpellList tier-2 order, each gated on its
	// talent; Recall's affordability reads the live tracker, the rest a flat purse.
	const ranks = { recall_inscription: 2, sunray: 1, divine_sense: 1, bless: 2 };
	const tracked = { cls: 'StoneOfFlock' };
	const ctx = tomeCtx({ charge: 3, partialCharge: 0, level: 0, exp: 0 },
		{ talentRank: (id) => ranks[id] ?? 0, recallTrackedClass: () => tracked.cls });
	tomeCtx.picked = null;
	useHolyTomeFlow(ctx);
	const [rows, onPick] = tomeCtx.picked;
	assert.deepEqual(rows.map((r) => [r.spell, r.affordable]),
		[['guidingLight', true], ['holyWeapon', true], ['holyWard', true],
			['recallInscription', true], ['sunray', true], ['divineSense', true], ['bless', true]]);
	// Sunray and Bless aim; DivineSense and Recall resolve at once.
	tomeCtx.aimed = null;
	tomeCtx.sensed = false;
	tomeCtx.recalled = false;
	onPick('sunray');
	assert.equal(typeof tomeCtx.aimed, 'function', 'sunray aims before it spends');
	tomeCtx.aimed = null;
	onPick('bless');
	assert.equal(typeof tomeCtx.aimed, 'function', 'bless aims before it spends');
	onPick('divineSense');
	assert.equal(tomeCtx.sensed, true, 'divine sense resolves at once');
	onPick('recallInscription');
	assert.equal(tomeCtx.recalled, true, 'recall resolves at once');
	// The purse is re-checked at cast: the tracked flock stone costs 2.
	tomeCtx.said = [];
	castRecallFlow(tomeCtx({ charge: 1 }, { talentRank: (id) => ranks[id] ?? 0, recallTrackedClass: () => tracked.cls }));
	assert.ok(tomeCtx.said.some((l) => l.includes('port.log.tomenospell')), 'short purses refuse recall');
	tomeCtx.said = [];
	castSunrayFlow(tomeCtx({ charge: 0 }, { talentRank: (id) => ranks[id] ?? 0 }));
	assert.ok(tomeCtx.said.some((l) => l.includes('port.log.tomenospell')), 'short purses refuse sunray');
	tomeCtx.said = [];
	castDivineSenseFlow(tomeCtx({ charge: 1 }, { talentRank: (id) => ranks[id] ?? 0 }));
	assert.ok(tomeCtx.said.some((l) => l.includes('port.log.tomenospell')), 'divine sense needs its 2 charges');
	tomeCtx.said = [];
	castBlessFlow(tomeCtx({ charge: 0 }, { talentRank: (id) => ranks[id] ?? 0 }));
	assert.ok(tomeCtx.said.some((l) => l.includes('port.log.tomenospell')), 'short purses refuse bless');
	// No tracker, no recall row math: unaffordable and uncastable.
	tomeCtx.picked = null;
	useHolyTomeFlow(tomeCtx({ charge: 9 }, { talentRank: (id) => ranks[id] ?? 0 }));
	const [untracked] = tomeCtx.picked;
	assert.equal(untracked.find((r) => r.spell === 'recallInscription').affordable, false, 'untracked recall stays tappable but poor');
	tomeCtx.said = [];
	castRecallFlow(tomeCtx({ charge: 9 }, { talentRank: (id) => ranks[id] ?? 0 }));
	assert.ok(tomeCtx.said.some((l) => l.includes('port.log.tomenospell')), 'a lapsed tracker spends nothing');
	// No talents, no tier-2 rows at all.
	tomeCtx.picked = null;
	useHolyTomeFlow(tomeCtx({ charge: 9 }));
	assert.deepEqual(tomeCtx.picked[0].map((r) => r.spell), ['guidingLight', 'holyWeapon', 'holyWard']);
}
{
	// The tier-3 Cleanse row joins after Bless, gated on its talent, priced at
	// the flat 2; it resolves at once (no aim - hero plus visible allies).
	tomeCtx.picked = null;
	useHolyTomeFlow(tomeCtx({ charge: 3, partialCharge: 0, level: 0, exp: 0 },
		{ talentRank: (id) => (id === 'cleanse' ? 2 : 0) }));
	const [rows, onPick] = tomeCtx.picked;
	assert.deepEqual(rows.map((r) => [r.spell, r.affordable]),
		[['guidingLight', true], ['holyWeapon', true], ['holyWard', true], ['cleanse', true]]);
	tomeCtx.cleansed = false;
	onPick('cleanse');
	assert.equal(tomeCtx.cleansed, true, 'cleanse resolves at once');
	// A short purse refuses before resolving.
	tomeCtx.said = [];
	tomeCtx.cleansed = false;
	castCleanseFlow(tomeCtx({ charge: 1, partialCharge: 0, level: 0, exp: 0 },
		{ talentRank: (id) => (id === 'cleanse' ? 2 : 0) }));
	assert.equal(tomeCtx.cleansed, false, 'one charge cannot pay cleanse');
	assert.ok(tomeCtx.said.some((l) => l.includes('port.log.tomenospell')), 'short purses refuse cleanse');
	// No talent, no cleanse row.
	tomeCtx.picked = null;
	useHolyTomeFlow(tomeCtx({ charge: 9 }));
	assert.deepEqual(tomeCtx.picked[0].map((r) => r.spell), ['guidingLight', 'holyWeapon', 'holyWard']);
}
{
	// directCharge banks partial charges with the cap and no exp; the picker costs
	// read the gating rank (intuition 4-points) and the live recall price.
	assert.deepEqual(directTomeCharge(2, 0, 0, 2 / 3), { charge: 2, partialCharge: 2 / 3 });
	assert.deepEqual(directTomeCharge(2, 0.5, 0, 0.5), { charge: 3, partialCharge: 0 });
	assert.deepEqual(directTomeCharge(3, 0, 0, 5), { charge: 3, partialCharge: 0 }, 'capped tomes bank nothing');
	assert.equal(tomePickerCost('holyIntuition', 1), 3);
	assert.equal(tomePickerCost('shieldOfLight', 0), 1);
	assert.equal(tomePickerCost('recallInscription', 0, 6), 6, 'recall passes the tracked price through');
	assert.equal(tomePickerCost('sunray', 0), 1);
	assert.equal(tomePickerCost('divineSense', 0), 2);
	assert.equal(tomePickerCost('bless', 0), 1);
	assert.equal(tomePickerCost('cleanse', 0), 2);
	assert.equal(tomeSpellKey('recallInscription'), 'recallinscription');
	assert.equal(tomeSpellKey('divineSense'), 'divinesense');
	assert.equal(tomeSpellKey('cleanse'), 'cleanse');
}
assert.equal(missileAdjacentAccFactor(false, true, 3), 1.5, 'thrown weapons and the bow always have +50% accuracy at a distance');
	assert.equal(missileAdjacentAccFactor(false, false, 0), 1.5, 'the +50% at distance is not hero-gated');
	// `HeavyBoomerang` (tag `v3.3.8`): `CircleBack.setup` sets `left = 5`, and the return flight's
	// own `hero.shoot` runs with `circlingBack` up, which the class's `adjacentAccFactor` override
	// turns into a flat 1.5 rather than the melee-range penalty.
	assert.equal(BOOMERANG_RETURN_TURNS, 5, 'CircleBack counts down from 5 hero turns');
	assert.equal(BOOMERANG_RETURN_ACC_FACTOR, 1.5, 'the return throw is a flat 1.5, adjacency or not');
	const { ALCHEMY_RECIPE_MANIFEST, canCraftPotionSeed, craftPotionSeed, canCraftAlchemy, craftAlchemy, canCraftMeatPie, craftMeatPie, craftScrollToStone, craftAlchemize, craftScrollToExotic, canCraftScrollToExotic, scrollExoticResult, craftPotionToExotic, canCraftPotionToExotic, potionExoticResult, alchemyRecipe, alchemyEnergyFor, canCraftCookFruit, craftCookFruit, seedPotionId } = require('./items/alchemy.js');
	const { SpdRandom } = require('./spdRng.js');
	const identifiedGateBag = new Inventory();
	identifiedGateBag.add({ id: 'scrollUpgrade', quantity: 1, stackable: true, identified: false });
	assert.equal(canCraftAlchemy(identifiedGateBag, 'magicalInfusion'), false, 'an unidentified scroll cannot enable the spell recipe');
	assert.equal(craftAlchemy(identifiedGateBag, 'magicalInfusion'), false, 'the craft path independently rejects unidentified ingredients');
	assert.equal(identifiedGateBag.find('scrollUpgrade')?.quantity, 1, 'a rejected unidentified craft consumes nothing');
	identifiedGateBag.items[0].identified = true;
	assert.equal(canCraftAlchemy(identifiedGateBag, 'magicalInfusion'), true, 'identifying the scroll enables the recipe');
	assert.equal(craftAlchemy(identifiedGateBag, 'magicalInfusion'), true, 'the identified spell recipe crafts');

	// R012: `Recipe.findRecipes` over the slot window's units (`items/alchemyFind.ts`, `Recipe.java` findRecipes, tag `v3.3.8`) - order-independent,
	// every satisfied recipe listed, and the same unit gates the picker flows used.
	{
		const { findAlchemyRecipes, selectionFor } = require('./items/alchemyFind.js');
		const ids = (units) => findAlchemyRecipes(units).map((match) => match.recipe.id);
		assert.deepEqual(ids([]), [], 'no slotted unit finds no recipe');
		assert.deepEqual(ids([{ id: 'potionLevitation', identified: false }]), ['potionToExotic'], 'an unidentified Levitation potion satisfies only the category recipe (Java gates the exact elixirs on identification)');
		assert.ok(ids([{ id: 'potionLevitation', identified: true }]).includes('featherFall'), 'an identified Levitation potion finds Feather Fall');
		// a plain scroll satisfies both ScrollToStone and ScrollToExotic, each its own result row (Java lists every match)
		const mirror = ids([{ id: 'scrollMirror', identified: false }]);
		assert.ok(mirror.includes('scrollToStone') && mirror.includes('scrollToExotic'), 'one scroll lists both of its recipes');
		// slot order never matters
		const meatPie = [{ id: 'meat' }, { id: 'pasty' }, { id: 'food' }];
		assert.ok(ids(meatPie).includes('meatPie'), 'MeatPie accepts its three categories in any order');
		assert.deepEqual(ids([{ id: 'meat' }, { id: 'food' }, { id: 'food' }]).includes('meatPie'), false, 'two rations are not a pasty');
		const found = findAlchemyRecipes(meatPie).find((match) => match.recipe.id === 'meatPie');
		assert.deepEqual(selectionFor(found), { kind: 'meatPie', ingredients: { pasty: { id: 'pasty', instanceId: undefined }, ration: { id: 'food', instanceId: undefined }, meat: { id: 'meat', instanceId: undefined } } }, 'the selection names each unit by its category slot, not its slot position');
		// three seeds brew a potion; two seeds do not, and a seed plus a runestone is Alchemize
		const seed = { id: 'seedSungrass' };
		assert.ok(ids([seed, seed, seed]).includes('potionSeed'), 'three seeds find SeedToPotion');
		assert.equal(ids([seed, seed]).includes('potionSeed'), false, 'two seeds are not enough');
		assert.ok(ids([seed, { id: 'stoneOfBlink' }]).includes('alchemize'), 'a seed and a runestone find Alchemize');
		assert.ok(ids([{ id: 'scrollUpgrade' }, { id: 'stoneOfBlink' }]).includes('unstableSpell'), 'a scroll and a stone find UnstableSpell');
		assert.equal(ids([seed, seed, seed, seed]).length, 0, 'more than three slotted units never match');
	}
	// R082: `ElixirOfHoneyedHealing.Recipe` (`ElixirOfHoneyedHealing.java:79-91`, tag `v3.3.8`) - one identified Healing potion plus one ShatteredPot, cost 2.
	{
		const honey = alchemyRecipe('elixirHoneyedHealing');
		assert.deepEqual([honey.ingredients, honey.energyCost, honey.result.id, honey.result.quantity], [[{ id: 'potionHealing', quantity: 1 }, { id: 'shatteredPot', quantity: 1 }], 2, 'elixirHoneyedHealing', 1], 'the recipe has the Java inputs, cost and output');
		const pot = new Inventory();
		pot.add({ id: 'potionHealing', quantity: 1, stackable: true, identified: true });
		assert.equal(canCraftAlchemy(pot, 'elixirHoneyedHealing'), false, 'a Healing potion alone is not enough');
		pot.add({ id: 'shatteredPot', quantity: 1, stackable: true, identified: true });
		assert.equal(craftAlchemy(pot, 'elixirHoneyedHealing'), true, 'Healing + ShatteredPot brews the elixir');
		assert.deepEqual(pot.items.map((item) => `${item.id}x${item.quantity}`), ['elixirHoneyedHealing' + 'x1'], 'both inputs are consumed and one elixir results');
		const unknown = new Inventory();
		unknown.add({ id: 'potionHealing', quantity: 1, stackable: true, identified: false });
		unknown.add({ id: 'shatteredPot', quantity: 1, stackable: true, identified: true });
		assert.equal(canCraftAlchemy(unknown, 'elixirHoneyedHealing'), false, 'an unidentified Healing potion cannot brew it (SimpleRecipe.testIngredients)');
	}
	const featherRecipe = alchemyRecipe('featherFall');
	assert.deepEqual(ALCHEMY_RECIPE_MANIFEST.find((entry) => entry.id === 'featherFall'), {
		id: 'featherFall', group: 'one', javaRecipe: 'ElixirOfFeatherFall.Recipe',
	}, 'the manifest matches Java Recipe.findRecipes one-ingredient registration');
	assert.deepEqual([featherRecipe.ingredients, featherRecipe.energyCost, featherRecipe.result], [
		[{ id: 'potionLevitation', quantity: 1 }], 10, { id: 'featherFall', quantity: 1, stackable: true },
	], 'v3.3.8 registers Feather Fall as the one-ingredient elixir recipe');
	const featherBag = new Inventory();
	featherBag.add({ id: 'potionLevitation', quantity: 1, stackable: true, identified: false });
	assert.equal(canCraftAlchemy(featherBag, 'featherFall'), false, 'an unidentified Levitation potion cannot brew the elixir');
	featherBag.items[0].identified = true;
	assert.equal(craftAlchemy(featherBag, 'featherFall'), true, 'an identified Levitation potion brews Feather Fall');
	assert.equal(featherBag.find('featherFall')?.quantity, 1);

	// `Item.isUpgradable()` (tag `v3.3.8`) and the two infusion selectors that read it. Java's
	// default is true with 42 classes overriding it false, so the assertions below are built from
	// that false-list rather than from a list of upgradables: an id this port mints that is missing
	// from the predicate's own false-set shows up here as a wrong `true`.
	const { isUpgradableItem, isEquipableItem, usableForMagicalInfusion, usableForCurseInfusion } = require('./items/itemKinds.js');
	const upgradable = (item) => isUpgradableItem(item);
	// every equipment family, authored and port-minted
	for (const id of ['weapon_dagger_t1', 'armor_clotharmor_t1_cloth', 'wand_wandfrost_t1', 'missile_bolas',
		'weaponReward', 'armorReward', 'wand', 'ring_garnet', 'ring_might', 'ring_haste']) {
		assert.equal(upgradable({ id }), true, `${id} is upgradable`);
	}
	// artifacts: `artifacts/Artifact.isUpgradable()` is false, DriedRose and TimekeepersHourglass included
	for (const id of ['artifact_chalice', 'artifact_rose', 'artifact_hourglass', 'toolkit', 'rose', 'chains',
		'horn', 'beacon', 'armband', 'sandals', 'talisman', 'spellbook', 'cloak', 'hourglass', 'chalice', 'cape']) {
		assert.equal(upgradable({ id }), false, `${id} is an artifact and not upgradable`);
	}
	// consumables and props, each a Java class that overrides isUpgradable false
	for (const id of ['potionHealing', 'exoticPotion', 'blizzardBrew', 'elixirMight', 'scrollUpgrade', 'exoticScroll',
		'seedFirebloom', 'seed', 'stoneOfBlast', 'stoneOfAugmentation', 'food', 'meat', 'pasty', 'bomb', 'doubleBomb',
		'fireBomb', 'noisemaker', 'flashbang', 'crystalKey', 'ironKey', 'goldenKey', 'gooBlob', 'metalShard',
		'energyCrystal', 'candle', 'embers', 'corpseDust', 'sandBag', 'alchemize', 'torch', 'curseInfusion', 'magicalInfusion',
		'featherFall',
		//`bags/Bag.isUpgradable()` is false: the starting pouch and the three shop bags.
		'velvetPouch', 'scrollHolder', 'potionBandolier', 'magicalHolster']) {
		assert.equal(upgradable({ id }), false, `${id} is not upgradable`);
	}
	// the one ambiguous id: 'stone' is a missile stack *or* a runestone, decided by sourceClass
	assert.equal(upgradable({ id: 'stone', sourceClass: 'Bolas' }), true, 'a picked-up missile stack is upgradable');
	assert.equal(upgradable({ id: 'stone', sourceClass: 'StoneOfBlast' }), false, 'a picked-up runestone is not');
	assert.equal(upgradable({ id: 'stone' }), false, 'a stone with no class is not assumed to be a missile');
	// `EquipableItem`: Ring/Artifact come in through KindofMisc, Wand does **not**, which is why
	// `CurseInfusion` needs its explicit wand clause
	assert.equal(isEquipableItem({ id: 'ring_might' }), true, 'a ring is an EquipableItem');
	assert.equal(isEquipableItem({ id: 'wand_wandfrost_t1' }), false, 'a wand is not an EquipableItem');
	assert.equal(isEquipableItem({ id: 'artifact_chalice' }), true, 'an artifact *is* an EquipableItem (and still excluded, below)');
	// the two selectors: MagicalInfusion takes every upgradable, CurseInfusion takes upgradable
	// equipables plus wands - which over this port's ids is the same set
	for (const item of [{ id: 'wand_wandfrost_t1' }, { id: 'weapon_dagger_t1' }, { id: 'ring_might' }, { id: 'stone', sourceClass: 'Bolas' }]) {
		assert.equal(usableForMagicalInfusion(item), true, `${item.id} is a MagicalInfusion target`);
		assert.equal(usableForCurseInfusion(item), true, `${item.id} is a CurseInfusion target`);
	}
	for (const item of [{ id: 'artifact_chalice' }, { id: 'potionHealing' }, { id: 'scrollUpgrade' }, { id: 'bomb' },
		{ id: 'velvetPouch' }, { id: 'scrollHolder' }, { id: 'potionBandolier' }, { id: 'magicalHolster' }]) {
		assert.equal(usableForMagicalInfusion(item), false, `${item.id} is not a MagicalInfusion target`);
		assert.equal(usableForCurseInfusion(item), false, `${item.id} is not a CurseInfusion target`);
	}

	// `WndTradeItem`'s selling half: a lone item gets one button, a real stack gets `sell_1` at
	// `value/quantity()` beside `sell_all` at `value()` - and an *upgradable missile stack* gets
	// the single button too, because Java's condition is
	// `quantity() == 1 || (item instanceof MissileWeapon && item.isUpgradable())`. What this
	// replaced sold one unit for every item, so a stack of twelve took twelve picks to clear.
	const { sellFood } = require('./items/shopActions.js');
	const sellRun = (carried) => {
		const pickerCalls = [];
		const choiceCalls = [];
		const bag = new Inventory();
		for (const item of carried) bag.add({ stackable: true, identified: true, ...item });
		const buyback = [];
		sellFood({
			heroStats: { base: (key) => (key === 'gold' ? 100 : 0), setBase: () => {} },
			bag, stock: new Inventory(), buyback, depth: 6,
			openItemPicker: (title, entries, onPick) => pickerCalls.push({ title, entries, onPick }),
			itemDisplayName: (id) => id,
			say: () => {},
			showSellOptions: (itemName, options, onPick) => choiceCalls.push({ itemName, options, onPick }),
		});
		/** pick the only candidate, then hand back the sell window the pick opened */
		const choose = (entry) => { pickerCalls[0].onPick(entry); return choiceCalls[0]; };
		return { pickerCalls, choiceCalls, choose, bag, buyback };
	};
	// a stack: two options, priced as Java prices them
	const stack = sellRun([{ id: 'potionHealing', quantity: 5, stackable: true }]);
	const stackChoice = stack.choose({ id: 'potionHealing', quantity: 1 });
	assert.equal(stack.pickerCalls.length, 1, 'a sellable stack is offered by the picker');
	assert.equal(stack.choiceCalls.length, 1, 'picking it opens the sell window');
	assert.equal(stackChoice.itemName, 'potionHealing', 'the window is titled with the item');
	assert.equal(stackChoice.options.length, 2, 'a stack offers exactly Sell 1 and Sell all');
	assert.match(stackChoice.options[0].label, /^windows\.wndtradeitem\.sell_1\[\d+\]$/, "the first button uses SPD's sell_1 string");
	assert.match(stackChoice.options[1].label, /^windows\.wndtradeitem\.sell_all\[\d+\]$/, "the second uses sell_all");
	assert.equal(stackChoice.options[0].units, 1);
	assert.equal(stackChoice.options[1].units, 5, 'Sell all sells the whole stack');
	// selling one unit really moves one unit and shelves one
	stackChoice.onPick(1);
	assert.equal(stack.bag.find('potionHealing')?.quantity ?? 0, 4, 'Sell 1 removes one unit');
	assert.deepEqual(stack.buyback.map((entry) => entry.quantity), [1], 'and shelves one unit');
	// and Sell all empties it
	const all = sellRun([{ id: 'potionHealing', quantity: 5, stackable: true }]);
	all.choose({ id: 'potionHealing', quantity: 1 }).onPick(5);
	assert.equal(all.bag.find('potionHealing'), undefined, 'Sell all empties the stack');
	assert.deepEqual(all.buyback.map((entry) => entry.quantity), [5], 'and shelves the whole stack');
	// a lone item: one button, SPD's plain sell wording
	const lone = sellRun([{ id: 'potionHealing', quantity: 1, stackable: true }]);
	const loneChoice = lone.choose({ id: 'potionHealing', quantity: 1 });
	assert.equal(loneChoice.options.length, 1, 'a lone item gets a single button');
	assert.match(loneChoice.options[0].label, /^windows\.wndtradeitem\.sell\[\d+\]$/, "using SPD's plain sell string");
	loneChoice.onPick(1);
	assert.equal(lone.bag.find('potionHealing'), undefined, 'which sells it');
	// an upgradable missile stack takes the same single-button branch as a lone item
	const missiles = sellRun([{ id: 'stone', quantity: 8, stackable: true, sourceClass: 'Bolas' }]);
	const missileChoice = missiles.choose({ id: 'stone', quantity: 1 });
	assert.equal(missileChoice.options.length, 1,
		"Java's `item instanceof MissileWeapon && item.isUpgradable()` branch sells the stack whole");
	missileChoice.onPick(8);
	assert.equal(missiles.bag.find('stone'), undefined, 'the missile stack left the bag');
	// `Shopkeeper.canSell()`: `unique && !stackable` is refused - bags are `unique`
	// (`Bag.java`), so a priced bag is still never a sell candidate. The price assertion
	// first proves the exclusion does the work (the holder is worth 40), not pricelessness.
	{
		const { getSellPrice } = require('./items/shopPricing.js');
		assert.ok(getSellPrice('scrollHolder', 6, 1, true, { id: 'scrollHolder', quantity: 1 }) > 0,
			'the holder has a real sell price');
		const bags = sellRun([{ id: 'scrollHolder', quantity: 1 }]);
		assert.equal(bags.pickerCalls.length, 0, 'a bag is never offered by the sell picker');
	}
	assert.deepEqual(missiles.buyback.map((entry) => entry.quantity), [8], 'whole, in one shelf entry');
	const { pickupGroundItem } = require('./items/groundPickup.js');
	const { burnFireContents } = require('./items/fireContent.js');
	const meatHeap = { kind: 'meat', item: { id: 'meat', quantity: 3 } };
	const removedCells = [];
	burnFireContents({
		cellIndex: () => 12,
		groundItemAt: () => meatHeap,
		removeGroundItem: () => removedCells.push(true),
		detonateBomb: () => { throw new Error('meat must not detonate'); },
		removePortedPlant: () => {},
	}, 2, 1);
	assert.equal(meatHeap.item.id, 'chargrilledMeat', 'fire cooks mystery meat');
	assert.equal(meatHeap.item.quantity, 3, 'fire preserves the whole cooked meat stack');
	assert.equal(removedCells.length, 0, 'cooked meat remains on its heap');
	const { MWL_CONSUMABLE_DESCRIPTION_KEYS, MWL_MISSILE_DESCRIPTION_KEYS, MWL_MISSILE_NAME_KEYS, MWL_GROUND_ITEM_NAME_KEYS, MWL_ITEM_GROUND_KIND_ALIASES, MWL_ITEM_NAME_KEYS, mwlItemEffectValue } = require('./mwlContent.js');
	const bag = new Inventory();
	bag.add({ id: 'sword', quantity: 1, stackable: true, instanceId: 'flame', level: 2, affix: 'blazing' });
	bag.add({ id: 'sword', quantity: 1, stackable: true, instanceId: 'frost', level: 1, affix: 'chilling' });
	assert.equal(bag.items.length, 2);
	const source = bag.take('sword', 1, 'flame');
	const target = bag.take('sword', 1, 'frost');
	assert.ok(source && target);
	transferEnhancement(source, target);
	assert.equal(target.instanceId, 'frost');
	assert.equal(target.affix, 'blazing');
	upgradeItem(target, 1);
	assert.equal(target.level, 3);
	// `Weapon.enchant()` (`Weapon.java` 316-321) / `Armor.inscribe()` (`Armor.java` 596-601):
	// cleansing drops the curse-infusion marker with the curse - and nothing else, because the
	// bonus Java applies is the *virtual* `1 + level/6` in `level()` (`curseInfusionLevelBonus`),
	// never a stored level. This assertion used to pin the old "+1 persistent level" model, which
	// took a real level back off the item on cleanse.
	const infused = { id: 'sword', quantity: 1, level: 3, affix: 'wayward', cursed: true, curseInfusionBonus: true };
	assert.equal(reverseCurseInfusion(infused), true);
	assert.equal(infused.curseInfusionBonus, false);
	assert.equal(infused.level, 3, 'a cleanse must not change the stored level');
	const floored = { id: 'sword', quantity: 1, level: 0, curseInfusionBonus: true };
	assert.equal(reverseCurseInfusion(floored), true);
	assert.equal(floored.level, 0);
	// `Weapon.level()`/`Armor.level()`: `level += 1 + level/6` in Java's integer arithmetic, so the
	// bonus is 1 at +0, 2 from +6 and 3 from +12.
	assert.deepEqual([0, 1, 3, 5, 6, 11, 12, 18].map(curseInfusionLevelBonus), [1, 2, 4, 6, 8, 13, 15, 22], 'curse-infusion level bonus matches Java');
	assert.equal(reverseCurseInfusion({ id: 'sword', quantity: 1, level: 2 }), false);
	{
		const target = { id: 'armor', quantity: 1, instanceId: 'new-armor', level: 3, tier: 4, identified: true,
			affix: 'viscosity', curseInfusionBonus: true, hardened: true };
		const removed = [];
		const ctx = {
			bag: { find: () => target, remove: (...args) => removed.push(args) },
			state: { armorInstanceId: 'old-armor', armorLevel: 0, armorTier: 2, armorGlyph: null,
				armorHardened: false, armorIdentified: true, armorCurseInfusionBonus: false, armorSealed: true },
			readArmor() { return this.state; }, writeArmor: (state) => { ctx.state = state; },
			syncHeroFromStats: () => { ctx.synced = true; }, say: (line, level) => { ctx.message = [line, level]; }, spendTurn: () => { ctx.spent = true; },
		};
		assert.equal(transferClassArmor(ctx, 'armor', 'new-armor'), true);
		assert.deepEqual(removed, [['armor', 1, 'new-armor']]);
		assert.deepEqual({ instance: ctx.state.armorInstanceId, level: ctx.state.armorLevel, tier: ctx.state.armorTier, glyph: ctx.state.armorGlyph,
			hardened: ctx.state.armorHardened, identified: ctx.state.armorIdentified, infusion: ctx.state.armorCurseInfusionBonus, sealed: ctx.state.armorSealed },
			{ instance: 'new-armor', level: 3, tier: 4, glyph: 'viscosity', hardened: true, identified: true, infusion: true, sealed: true });
		assert.equal(ctx.synced, true); assert.deepEqual(ctx.message, ['items.armor.classarmor.transfer_complete', 'positive']); assert.equal(ctx.spent, true);
	}
	const looks = new Appearances({ potion: { kinds: ['a', 'b'], labels: ['red', 'blue'] } });
	const first = looks.appearanceOf('potion', 'a');
	const restored = Appearances.fromJSON({ potion: { kinds: ['a', 'b'], labels: ['red', 'blue'] } }, looks.toJSON());
	assert.equal(restored.appearanceOf('potion', 'a'), first);
// Java's shuffled look (`Potion.reset()`/`Scroll.reset()`): the sprite is the dealt
// appearance's own, known or not - pinned here against `appearanceItemFrame`.
const { appearanceItemFrame, POTION_SHEET_BASE, SCROLL_SHEET_BASE } = require('./items/appearanceFrames.js');
{
	assert.equal(POTION_SHEET_BASE, 336, 'potions row is ItemSpriteSheet POTIONS = xy(1,22)');
	assert.equal(SCROLL_SHEET_BASE, 288, 'scrolls row is ItemSpriteSheet SCROLLS = xy(1,19)');
	assert.equal(appearanceItemFrame('potion', 'items.potions.potion.crimson'), 336, 'crimson wears the first cell');
	assert.equal(appearanceItemFrame('potion', 'items.potions.potion.turquoise'), 340, 'turquoise wears the fifth cell');
	assert.equal(appearanceItemFrame('potion', 'items.potions.potion.ivory'), 347, 'ivory wears the last cell');
	assert.equal(appearanceItemFrame('scroll', 'items.scrolls.scroll.kaunan'), 288, 'kaunan wears the first cell');
	assert.equal(appearanceItemFrame('scroll', 'items.scrolls.scroll.tiwaz'), 299, 'tiwaz wears the last cell');
	assert.equal(appearanceItemFrame('potion', 'crimson'), 336, 'a bare label resolves the same way');
	assert.equal(appearanceItemFrame('potion', 'items.potions.potion.placeholder'), undefined, 'an unknown label keeps the family frame');
	assert.equal(appearanceItemFrame('scroll', 'items.scrolls.scroll.placeholder'), undefined, 'an unknown rune keeps the family frame');
}
// Java heaps render the item sprite, so a ground potion/scroll wears its dealt
// appearance, not the family frame - pinned at source level (the scene needs Pixi).
{
	const scene = readSceneSource();
	assert.match(scene, /let groundFrame = chest === 'crystal' \? CRYSTAL_CHEST_FRAME[\s\S]*chest === 'locked' \? LOCKED_CHEST_FRAME[\s\S]*chest === 'normal' \? CHEST_FRAME[\s\S]*ITEM_FRAME\[kind\];/,
		'unopened heaps use Java container frames and opened items use their kind frame');
	assert.match(scene, /appearanceItemFrame\(groundCategory, this\.appearances\.appearanceOf\(groundCategory, appearanceKindOf\(item\.id\)\)\) \?\? groundFrame/,
		'ground potions/scrolls resolve their dealt appearance, falling back to the family frame');
}
	const ring = transmuteItem({ id: 'ring_might', quantity: 1, identified: true, level: 4, cursed: false }, (kind) => `test-${kind}`);
	assert.ok(ring);
	assert.equal(ring.level, 4);
	// `ScrollOfTransmutation.changeWeapon()`'s missile half, `changeTippedDart` and `changeWand`
	// (tag `v3.3.8`): carried missiles, tipped darts, classed wands and the pickaxe transmute.
	assert.equal(isTransmutableForScroll({ id: 'missile_bolas' }), true);
	assert.equal(isTransmutableForScroll({ id: 'missile_tippeddart' }), true);
	assert.equal(isTransmutableForScroll({ id: 'wand', sourceClass: 'WandOfFireblast' }), true);
	assert.equal(isTransmutableForScroll({ id: 'wand' }), false, 'the classless shared wand entry has no class to change');
	assert.equal(isTransmutableForScroll({ id: 'pickaxe' }), true);
	const bolas = transmuteItem({ id: 'missile_bolas', quantity: 7, stackable: true, identified: true, sourceClass: 'Bolas', level: 3, durability: 50, maxDurability: 100, missileSet: 'm-1', instanceId: 'm-1:3' }, (kind) => `test-${kind}`);
	assert.ok(bolas);
	assert.notEqual(bolas.sourceClass, 'Bolas', 'a missile rerolls to a different class in its tier');
	assert.equal(missileTierForClass(bolas.sourceClass), 3, 'the new class stays in the old tier');
	assert.equal(bolas.quantity, 7, 'Java detaches the whole stack and the result keeps its quantity');
	assert.equal(bolas.level, 3);
	assert.equal(bolas.durability, 50, 'wear carries over on the shared 100-point scale');
	assert.ok(bolas.missileSet && bolas.missileSet !== 'm-1', 'the reroll mints a new set');
	const dart = transmuteItem({ id: 'missile_tippeddart', quantity: 5, stackable: true, identified: true, sourceClass: 'TippedDart', tippedSeed: 'firebloom', level: 2, durability: 40, maxDurability: 100, missileSet: 'm-2', instanceId: 'm-2:2' }, (kind) => `test-${kind}`);
	assert.ok(dart);
	assert.equal(dart.id, 'missile_tippeddart');
	assert.notEqual(dart.tippedSeed, 'firebloom', '`changeTippedDart` picks a different tip');
	assert.ok(dart.tippedSeed && TIPPED_DART_BY_SEED[dart.tippedSeed] !== undefined, 'the new tip is a real seed');
	assert.equal(dart.quantity, 1, 'a tipped reroll is one fresh unit (`randomTipped(1)`)');
	assert.equal(dart.level, 0);
	assert.equal(dart.durability, 100, 'a fresh dart has full wear');
	const transmuteWand = transmuteItem({ id: 'wand', quantity: 1, stackable: true, identified: true, sourceClass: 'WandOfFireblast' }, (kind) => `test-${kind}`);
	assert.ok(transmuteWand);
	assert.equal(transmuteWand.id, 'wand');
	assert.notEqual((transmuteWand.sourceClass ?? '').toLowerCase(), 'wandoffireblast', '`changeWand` picks a different class');
	const pick = transmuteItem({ id: 'pickaxe', quantity: 1, identified: true }, (kind) => `test-${kind}`);
	assert.ok(pick);
	assert.equal(pick.id, 'weaponReward', 'the tier-2 pickaxe rerolls like any tier-2 weapon');
	assert.equal(pick.level, 0);
	assert.notEqual(pick.sourceClass, 'MagesStaff');
	// `MissileWeapon.UpgradedSetTracker.pickupValid`: no tracker, no entry, or a level at/above
	// the recorded threshold merges; anything below the threshold crumbles to dust instead.
	assert.equal(missilePickupValid(undefined, 1, 0), true);
	assert.equal(missilePickupValid(new Map(), 1, 0), true);
	assert.equal(missilePickupValid(new Map([[1, 2]]), undefined, 0), true);
	assert.equal(missilePickupValid(new Map([[1, 2]]), 2, 0), true);
	assert.equal(missilePickupValid(new Map([[1, 2]]), 1, 2), true);
	assert.equal(missilePickupValid(new Map([[1, 2]]), 1, 3), true);
	assert.equal(missilePickupValid(new Map([[1, 2]]), 1, 1), false);
	assert.equal(missilePickupValid(new Map([[1, 2]]), 1, 0), false);
	// `MissileWeapon.upgrade()`: the upgraded set records trueLevel()+1, immutably.
	const recorded = recordMissileUpgrade(new Map(), 1, 2);
	assert.deepEqual([...recorded], [[1, 2]]);
	assert.equal(recordMissileUpgrade(recorded, 1, 5).get(1), 5);

	// A carried missile stack's own identity (2026-09-16; see `src/missiles.ts`'s header). The
	// framework's merge key is `(id, instanceId)` and every missile class shares a bag id, so the
	// identity has to carry both the set and the level - which is exactly `MissileWeapon.isSimilar`
	// (`trueLevel() == trueLevel() && getClass() == getClass() && setID == setID`).
	const { missileStackId, missileStackFields, MISSILE_MAX_DURABILITY } = require('./items/missiles.js');
	assert.equal(MISSILE_MAX_DURABILITY, 100, "Java's `MissileWeapon.MAX_DURABILITY`");
	assert.equal(missileStackId('m-1', 0), 'm-1:0', 'the identity is "<set>:<level>"');
	const fields = missileStackFields('m-7', 2);
	assert.deepEqual(fields, { missileSet: 'm-7', instanceId: 'm-7:2', level: 2, durability: 100, maxDurability: 100 },
		'a freshly minted stack carries its set, its own level and full wear');

	// `MissileSprite` flight art (`items/missiles.ts`): every thrown pile flies its own
	// `ItemSpriteSheet` frame (`MISSILE_WEP` = `xy(1,10)` = slot 144 - `xy` is 1-based,
// so 161 was one row too low and stones flew as darts - darts at 160), spinning at the
	// class's `ANGULAR_SPEEDS` rate. Unknown classes keep the dot fallback (null).
	const { MISSILE_ITEM_FRAMES, TIPPED_DART_FRAMES, missileFlightArt } = require('./items/missiles.js');
	assert.equal(MISSILE_ITEM_FRAMES.SpiritArrow, 144, 'the spirit arrow is MISSILE_WEP itself');
	assert.equal(MISSILE_ITEM_FRAMES.ThrowingKnife, 146, 'knives sit at +2');
	assert.equal(MISSILE_ITEM_FRAMES.HeavyBoomerang, 156, 'the boomerang at +12');
	assert.equal(MISSILE_ITEM_FRAMES.ForceCube, 159, 'the cube closes the row at +15');
	assert.equal(TIPPED_DART_FRAMES.blindweed, 172, 'blinding darts are DARTS+12');
	assert.equal(TIPPED_DART_FRAMES.rotberry, 161, 'rot darts are DARTS+1');
	assert.equal(Object.keys(TIPPED_DART_FRAMES).length, 12, 'all twelve dart seeds have art');
	assert.deepEqual(missileFlightArt('ThrowingKnife'), { frame: 146, spin: 0 }, 'knives fly straight');
	assert.deepEqual(missileFlightArt('HeavyBoomerang'), { frame: 156, spin: 1440 }, 'boomerangs spin');
	assert.deepEqual(missileFlightArt('Bolas'), { frame: 152, spin: 1440 }, 'bolas spin');
	assert.deepEqual(missileFlightArt('Shuriken'), { frame: 149, spin: 2160 }, 'shurikens spin fastest');
	assert.deepEqual(missileFlightArt('TippedDart', 'blindweed'), { frame: 172, spin: 0 }, 'tipped darts fly their own tip art');
	assert.equal(missileFlightArt('NoSuchClass'), null, 'unknown classes keep the dot fallback');
	assert.equal(missileFlightArt('TippedDart', 'nosuchseed'), null, 'unknown seeds keep the dot fallback');
	// `applyTippedDartEffect` (`darts/*.java`, tag `v3.3.8`) is scene-bound, so its
	// branches are pinned at source level: the ally/enemy splits (cleansing strips
	// negatives + 10-turn immunity on allies, positives on enemies; adrenaline 10 on
	// allies, cripple 5 on enemies), holy's bless-30 plus the depth-scaled smite,
	// shocking's status-free depth-scaled damage, rot's boss-split corrosion clock,
	// poison's pooled clock, chilling's water/dry split, paralysis 5, and healing's
	// cure plus the pooled heal with the hero-pool max rule. The method lives in its
	// own `tippedDartEffects` group (a file-budget extraction from
	// `inventoryQuickslot`, behavior-identical), so the pins read that file.
	{
		const quickslot = readFileSync(join(root, 'src/scenes/dungeon/hero/tippedDartEffects.ts'), 'utf8');
		assert.match(quickslot, /case 'mageroyal'[\s\S]*?removeNegativeBuffs/);
		assert.match(quickslot, /reigniteBuff\(target, 'cleanseImmunity', 10\)/);
		assert.match(quickslot, /addBuff\(target, 'adrenalineSurge', 10\)/);
		assert.match(quickslot, /addBuff\(target, 'cripple', 5\)/);
		assert.match(quickslot, /addBuff\(target, 'bless', BUFF_DURATION\.bless\)/);
		assert.match(quickslot, /runDrawNormal\(10 \+ Math\.floor\(this\.depth \/ 3\), 20 \+ Math\.floor\(this\.depth \/ 3\)\)/);
		assert.match(quickslot, /runDrawNormal\(5 \+ Math\.floor\(this\.depth \/ 4\), 10 \+ Math\.floor\(this\.depth \/ 4\)\)/);
		assert.match(quickslot, /target\.corrosionTurns = resistedBuffDuration\(target, 'corrosion', 5\)/);
		assert.match(quickslot, /target\.corrosionDamage = Math\.floor\(this\.depth \/ 3\)/);
		assert.match(quickslot, /target\.corrosionTurns = resistedBuffDuration\(target, 'corrosion', 10\)/);
		assert.match(quickslot, /target\.corrosionDamage = this\.depth/);
		assert.match(quickslot, /const pool = 3 \+ Math\.floor\(this\.depth \/ 2\)/);
		assert.match(quickslot, /reigniteBuff\(target, 'paralysis', 5\)/);
		assert.match(quickslot, /this\.level\.get\(target\.x, target\.y\) === WATER \? BUFF_DURATION\.chill : 6/);
		assert.match(quickslot, /cureHeroBuffs\(target\)/);
		assert.match(quickslot, /Math\.max\(this\.healingLeft/);
	}
	{
		// `PowerOfMany.LightAlly` is immune to `AllyBuff` (`PowerOfMany.java`, tag
		// `v3.3.8`). Java's Doom fallback checks Corruption immunity, not AllyBuff
		// immunity; keep the port from clearing LightAlly/PowerBuff state instead.
		const aiming = readFileSync(join(root, 'src/scenes/dungeon/turnLoopAiming.ts'), 'utf8');
		assert.match(aiming, /wandType === 'corruption'[\s\S]*?corruptionImmune: corruptionImmune\(victim\)/);
		assert.match(aiming, /LightAlly keeps PowerBuff through it/);
		assert.match(aiming, /outcome\.kind === 'doom'\) \{\s*addBuff\(victim, 'doom', 9999\)/);
		const cursedWand = readFileSync(join(root, 'src/scenes/dungeon/hero/cursedWandCast.ts'), 'utf8');
		assert.match(cursedWand, /status === 'poison'[\s\S]*?if \(!buffBlocked\(victim, 'poison'\)\)/);
		const combat = readFileSync(join(root, 'src/combat.ts'), 'utf8');
		assert.match(combat, /c\.allyKind === 'lightAlly' && \(id === 'bleeding' \|\| id === 'poison'\)/);
		const hazards = readFileSync(join(root, 'src/scenes/dungeon/environmentFireTraps.ts'), 'utf8');
		assert.match(hazards, /isToxicImmune:[\s\S]*?target\.allyKind === 'lightAlly'/);
	}

	/** What `bag.add` does to a stack carrying this identity - the *only* merge decision the port
	 * makes, and therefore the one that has to reproduce `isSimilar`. */
	const merged = (a, b) => {
		const bag = new Inventory();
		bag.add({ id: 'stone', quantity: 1, stackable: true, identified: true, ...a });
		bag.add({ id: 'stone', quantity: 1, stackable: true, identified: true, ...b });
		return bag.items.map((item) => `${item.instanceId ?? '-'}x${item.quantity}`);
	};
	// same class, same set, same level -> one pile, the way Java merges them
	assert.deepEqual(merged(missileStackFields('m-1', 0), missileStackFields('m-1', 0)), ['m-1:0x2'],
		'one set at one level is a single stack');
	// an upgraded stack of that set no longer merges with its un-upgraded twin (`trueLevel()` differs)
	assert.deepEqual(merged(missileStackFields('m-1', 0), missileStackFields('m-1', 1)), ['m-1:0x1', 'm-1:1x1'],
		'a level-differing stack of the same set stays its own stack');
	// two separately-minted stacks of one class never merge, whatever their levels (`setID` differs)
	assert.deepEqual(merged(missileStackFields('m-1', 0), missileStackFields('m-2', 0)), ['m-1:0x1', 'm-2:0x1'],
		'two sets never merge, even at the same level and class');

	// The two places a floor's missile payloads are minted both go through that identity, so two
	// stacks of one class dropped separately arrive as two stacks rather than one fungible pile.
	const { sourceInventoryItem } = require('./items/itemKinds.js');
	let minted = 0;
	const instanceId = (kind) => `${kind}-seed-${minted++}`;
	const knife = sourceInventoryItem('missile', 'ThrowingKnife', instanceId);
	const knife2 = sourceInventoryItem('missile', 'ThrowingKnife', instanceId);
	assert.equal(knife.id, 'missile_throwingknife', 'the stack keeps the authored bag id for its class');
	assert.equal(knife.missileSet, 'missile-seed-0', 'a floor missile payload is minted with its own set');
	assert.equal(knife.instanceId, 'missile-seed-0:0', 'and its identity names that set and level');
	assert.equal(knife.durability, 100, 'and starts unworn');
	assert.notEqual(knife2.missileSet, knife.missileSet, 'a second stack of the same class gets its own set');
	assert.deepEqual(merged(knife, knife2), ['missile-seed-0:0x1', 'missile-seed-1:0x1'],
		'so two same-class stacks never collapse into one pile');
	// a runestone shares the `stone` bag id and must not be given a missile identity
	const runestone = sourceInventoryItem('missile', 'StoneOfBlast', instanceId);
	assert.equal(runestone.missileSet, undefined, 'a runestone payload carries no missile set');
	assert.equal(runestone.durability, undefined, 'and no missile wear');

	// A scattered heap's set and level survive the pickup as the stack they belong to - Java's heap
	// *is* the stack, and this port's heaps carry no class, so this is what is left of it.
	const picked = new Inventory();
	pickupGroundItem({
		item: { id: 'g1', kind: 'stone', x: 0, y: 0, missileLevel: 3, missileSet: 'm-9' },
		depth: 6, heroClass: 'mage', gold: 0,
		hasItem: () => false, removeItem: () => {}, setGold: () => {}, shopPrice: () => 0,
		itemName: (id) => id, offerPurchase: () => {}, missilePickupValid: () => true,
		removeGround: () => {}, playSound: () => {}, addItem: (item, stackable) => picked.add(stackable ? { ...item, stackable: true } : item),
		identify: () => {}, say: () => {}, showStatus: () => {}, collectDewdrop: () => true,
		collectPetal: () => 'levelup', addSand: () => {}, addEnergy: () => {}, addLooseGold: () => {},
		recoverStone: () => {}, bagFitsPickup: () => true, pickupArmor: () => true, pickupWeapon: () => true, pickupWand: () => true, pickupAmulet: () => true,
		pickupRing: () => true, pickupCrystalKey: () => true, addSimpleGroundKind: () => {},
		messages: { pickup: (name) => name, missileDust: 'dust' },
	});
	assert.equal(picked.items.length, 1);
	assert.equal(picked.items[0].missileSet, 'm-9', 'the picked heap keeps the set it was thrown at');
	assert.equal(picked.items[0].instanceId, 'm-9:3', 'and the identity its level belongs to');
// `Item.collect()`'s routing and capacity over the flat bag (tag `v3.3.8`): owned
// sub-bags take what their gate matches up to 19 stacks, the rest counts toward the
// backpack's own 20 (sub-bag contents excluded), merges and bag items always fit, and
// a refused pickup is silent with the heap kept - no sound, no ground removal, no line.
{
	const { bagFitsPickup: fits, bagCanHold, BACKPACK_CAPACITY, BAG_CAPACITY } = require('./items/bags.js');
	assert.equal(BACKPACK_CAPACITY, 20, 'the backpack holds 20 stacks');
	assert.equal(BAG_CAPACITY, 19, 'each shop bag holds 19');
	const loose = (n) => Array.from({ length: n }, (_, i) => ({ id: `loose${i}`, quantity: 1, stackable: true }));
	const potions = (n) => Array.from({ length: n }, (_, i) => ({ id: `potion${i}`, quantity: 1, stackable: true }));
	assert.equal(fits(loose(20), [], { id: 'loose0', quantity: 1, stackable: true }), true, 'a mergeable stack adds no stack, even overfull');
	assert.equal(fits(loose(19), [], { id: 'brandNew', quantity: 1, stackable: true }), true, '19 loose stacks still take one more');
	assert.equal(fits(loose(20), [], { id: 'brandNew', quantity: 1, stackable: true }), false, '20 loose stacks refuse a new one');
	assert.equal(fits(loose(20), [], { id: 'scrollHolder', quantity: 1 }), true, 'a bag item itself always fits');
	assert.equal(bagCanHold('scrollHolder', { id: 'scrollHolder' }), false, '...but no sub-bag holds bags');
	assert.equal(fits([...potions(18), ...loose(20)], ['potionBandolier'], { id: 'potion18', quantity: 1, stackable: true }), true, 'a bag with room takes its kind past a full backpack');
	assert.equal(fits([...potions(19), ...loose(19)], ['potionBandolier'], { id: 'potion19', quantity: 1, stackable: true }), true, 'overflow past a full bag still lands while the backpack has room');
	assert.equal(fits([...potions(19), ...loose(20)], ['potionBandolier'], { id: 'potion19', quantity: 1, stackable: true }), false, 'a full bag plus a full backpack refuses');
	// End to end through the real pickup: refusal keeps the heap silently, merges land.
	const fullBag = new Inventory();
	for (let i = 0; i < 20; i++) fullBag.add({ id: `loose${i}`, quantity: 1, stackable: true });
	let removed = 0;
	const said = [];
	const gateScene = {
		item: { id: 'g2', kind: 'seed', x: 0, y: 0 }, depth: 1, heroClass: 'mage', gold: 0,
		hasItem: () => false, removeItem: () => {}, setGold: () => {}, shopPrice: () => 0,
		itemName: (id) => id, offerPurchase: () => {}, missilePickupValid: () => true,
		removeGround: () => { removed++; }, playSound: () => {},
		addItem: (item, stackable) => fullBag.add(stackable ? { ...item, stackable: true } : item),
		bagFitsPickup: (incoming) => fits(fullBag.items, [], incoming),
		identify: () => {}, say: (line) => { said.push(line); }, showStatus: () => {}, collectDewdrop: () => true,
		collectPetal: () => 'levelup', addSand: () => {}, addEnergy: () => {}, addLooseGold: () => {},
		recoverStone: () => {}, pickupArmor: () => true, pickupWeapon: () => true, pickupWand: () => true,
		pickupAmulet: () => true, pickupRing: () => true, pickupCrystalKey: () => true, addSimpleGroundKind: () => {},
		messages: { pickup: (name) => name, missileDust: 'dust' },
	};
	pickupGroundItem(gateScene);
	assert.equal(removed, 0, 'refusal removes no ground');
	assert.equal(said.length, 0, '...and stays silent');
	assert.equal(fullBag.find('seed'), undefined, '...and adds nothing');
	fullBag.add({ id: 'seed', quantity: 1, stackable: true });
	pickupGroundItem(gateScene);
	assert.equal(fullBag.find('seed')?.quantity, 2, 'a mergeable heap still lands when full');
// `Key.depth`/`isSimilar()` spend semantics (tag `v3.3.8`): a locked chest only
// opens on a depth match, and spending removes the matched entry - never the
// first stack of the kind - matching `Notes.remove(Key)`'s similar-record
// removal. Key pickups stamp finding depth plus a per-key identity so two
// same-kind keys of different depths stay distinguishable in the bag.
{
	const keyed = new Inventory();
	const said = [];
	let removedGround = 0;
	let serial = 0;
	let wealthOpens = 0;
	const keySceneFor = (heap, depth) => ({
		item: heap, depth, heroClass: 'warrior', gold: 0,
		hasItem: () => false, removeItem: () => {}, setGold: () => {}, shopPrice: () => 0,
		itemName: (id) => id, offerPurchase: () => {}, missilePickupValid: () => true,
		removeGround: () => { removedGround++; }, playSound: () => {},
		addItem: (item, stackable) => keyed.add(stackable ? { ...item, stackable: true } : item),
		identify: () => {}, say: (line) => { said.push(line); }, showStatus: () => {},
		collectDewdrop: () => true, collectPetal: () => 'levelup', addSand: () => {}, addEnergy: () => {},
		addLooseGold: () => {}, recoverStone: () => {}, bagFitsPickup: () => true,
		pickupArmor: () => true, pickupWeapon: () => true, pickupWand: () => true, pickupAmulet: () => true,
		pickupRing: () => true, pickupCrystalKey: () => true, addSimpleGroundKind: () => {},
		//`Heap.open()` rolls the Wealth bonus into every opened chest - refusals roll nothing.
		rollWealthBonusOnOpen: () => { wealthOpens++; },
		hasKeyForDepth: (id) => keyed.items.some((it) => it.id === id && it.depth === depth),
		removeKeyForDepth: (id) => {
			const entry = keyed.items.find((it) => it.id === id && it.depth === depth);
			if (entry) keyed.remove(id, 1, entry.instanceId);
		},
		mintKeyInstanceId: () => `key-${serial++}`,
		messages: {
			pickup: (name) => name, missileDust: 'dust',
			crystalChestLocked: 'locked', unlockCrystalChest: 'open',
			lockedChestNeedsGoldenKey: 'locked', unlockChest: 'open',
		},
	});
	const lockedHeap = () => ({ id: 'c1', kind: 'potion', x: 0, y: 0, chest: 'locked' });
	keyed.add({ id: 'goldenKey', quantity: 1, instanceId: 'k-old', depth: 5 });
	pickupGroundItem(keySceneFor(lockedHeap(), 6));
	assert.ok(said.includes('locked'), 'a stale-only key does not open the chest');
	assert.equal(removedGround, 0, '...and the heap stays');
	assert.equal(keyed.items.length, 1, '...and the stale key is untouched');
	assert.equal(wealthOpens, 0, '...and a refused chest rolls no Wealth bonus');
	keyed.add({ id: 'goldenKey', quantity: 1, instanceId: 'k-new', depth: 6 });
	pickupGroundItem(keySceneFor(lockedHeap(), 6));
	assert.ok(said.includes('open'), 'a depth-matched key opens it');
	assert.equal(removedGround, 1, '...and the heap is taken');
	assert.equal(wealthOpens, 1, '...and the opened chest rolls the Wealth bonus once');
	const crystalHeap = () => ({ id: 'c2', kind: 'potion', x: 0, y: 0, chest: 'crystal' });
	keyed.add({ id: 'crystalKey', quantity: 1, instanceId: 'k-c', depth: 6 });
	pickupGroundItem(keySceneFor(crystalHeap(), 6));
	assert.equal(wealthOpens, 2, '...and so does an opened crystal chest');
	const goldens = keyed.items.filter((it) => it.id === 'goldenKey');
	assert.equal(goldens.length, 1, '...spending one of two key entries');
	assert.equal(goldens[0].depth, 5, '...spends the depth-matched entry, not the first stack');
	assert.equal(goldens[0].instanceId, 'k-old', '...leaving the stale key behind');
	const ironHeap = () => ({ id: 'k1', kind: 'ironKey', x: 0, y: 0, item: { id: 'ironKey', quantity: 1 } });
	pickupGroundItem(keySceneFor(ironHeap(), 6));
	pickupGroundItem(keySceneFor(ironHeap(), 6));
	const irons = keyed.items.filter((it) => it.id === 'ironKey');
	assert.equal(irons.length, 2, 'two pickups stay two entries, never one merged stack');
	assert.ok(irons.every((it) => it.depth === 6), '...both stamped with the finding depth');
	assert.ok(irons[0].instanceId !== undefined && irons[0].instanceId !== irons[1].instanceId,
		'...with distinct per-key identities');
}
// The six equipment callbacks gate themselves scene-side (Pixi, not loadable here),
// so their wiring is pinned at source level: five gated stash adds plus the always-true
// victory, and the adapter that reports refusals back to the pickup.
{
	const sceneSource = readSceneSource();
	for (const gated of ['armor', 'wand', 'crystalKey']) {
		assert.ok(sceneSource.includes(`this.bagFitsPickup({ id: '${gated}'`), `the ${gated} stash gates itself`);
	}
	assert.ok(sceneSource.includes('this.bagFitsPickup({ id, quantity: 1, instanceId: weaponInstance })'), 'the weapon stash gates itself');
	assert.ok(sceneSource.includes('this.bagFitsPickup({ id: ringId, quantity: 1, instanceId: ringInstance })'), 'the ring stash gates itself');
	assert.ok(sceneSource.includes('bagFitsPickup: (incoming) => this.bagFitsPickup(incoming)'), 'the pickup context exposes the gate');
}
// A chasm fall plays Java's FALLING cue and a lethal landing books the falling badge:
// `Chasm.heroFall()` / `Badges.DEATH_FROM_FALLING` (image 21, tag `v3.3.8`). The cue asset
// was bundled but never played; the badge is a new `badgeCatalogue` row mapped in `kill()`.
{
	const sceneSource = readSceneSource();
	assert.ok(sceneSource.includes("runState.audio.cue('falling')"), 'the chasm fall cues FALLING');
	assert.ok(sceneSource.includes("cause === 'falling' ? 'death_falling' : 'death_foe'"),
		'a falling death maps to the falling badge, everything else keeps its bucket');
	assert.ok(sceneSource.includes("this.kill(this.hero, 'falling')"), 'a lethal chasm landing passes the falling cause');
	const badgesMwl = readFileSync(join(root, 'src/content/badges.mwl'), 'utf8');
	assert.ok(badgesMwl.includes('id: "death_falling"'), 'the falling badge has a catalogue row');
	//The tag's enum says image 21, but this port's `ui_badges.png` is the older sheet layout where the falling
	//figure is cell 20 (21 is the "games played" chest) - verified by rendering both sheets, 2026-10-02.
	assert.ok(/id: "death_falling"[\s\S]*?icon: 20,/.test(badgesMwl), '...cut at the falling figure cell on this port sheet');
	assert.ok(/id: "death_friendly_magic"[\s\S]*?icon: 52,/.test(badgesMwl), 'a fatal Sacrificial bleed has its own DEATH_FROM_FRIENDLY_MAGIC badge row');
	assert.ok(sceneSource.includes("creature.bleedSource === 'sacrificial'") && sceneSource.includes("'death_friendly_magic'"),
		'the hero-death site maps a Sacrificial bleed death to the friendly-magic badge');
	// A delayed kill from the chasm fall's own lingering Bleeding also books the falling badge,
	// not the generic DoT bucket (`Bleeding.act()`'s `source == Chasm.class` branch, tag
	// `v3.3.8`) - `bleedSource` tracks which producer set the active bleed (see `combat.ts`).
	assert.ok(sceneSource.includes("bleedingFatal ? 'falling' : 'poison'"),
		'a fatal bleed sourced from the chasm fall books the falling cause too');
	assert.ok(sceneSource.includes("this.hero.bleedSource === 'chasm'"),
		'the chasm-bleed death check reads the tracked source, not just any active bleed');
}
// The surface win awards Java's `Badges.validateHappyEnd()` trio (`Badges.java:1138`, tag
// `v3.3.8`): HAPPY_END always, HAPPY_END_REMAINS with a remains item, PACIFIST_ASCENT with an
// unlowered challenge. The awards live in `showVictoryPanel` - its only caller is
// `beginAscendOneFloor`'s depth-1 win, the port's `SewerLevel` SURFACE branch.
{
	const sceneSource = readSceneSource();
	assert.ok(sceneSource.includes("this.awardBadge('happy_end')"), 'the surface win books the happy-end badge');
	assert.ok(sceneSource.includes("PORTED_REMAINS_IDS.some((id) => this.bag.find(id) !== undefined)) this.awardBadge('happy_end_remains')"),
		'the remains badge gates on a carried remains item');
	assert.ok(sceneSource.includes("this.ascensionChallengeActive && !this.ascensionStacksLowered) this.awardBadge('pacifist_ascent')"),
		'the pacifist badge gates on an active, never-lowered challenge');
	const badgesMwl = readFileSync(join(root, 'src/content/badges.mwl'), 'utf8');
	assert.ok(badgesMwl.includes('id: "happy_end"'), 'the happy-end badge has a catalogue row');
	assert.ok(badgesMwl.includes('icon: 99'), '...cut at Java\'s own HAPPY_END cell');
	assert.ok(badgesMwl.includes('id: "happy_end_remains"'), 'the remains badge has a catalogue row');
	assert.ok(badgesMwl.includes('icon: 101'), '...cut at Java\'s own HAPPY_END_REMAINS cell');
	assert.ok(badgesMwl.includes('id: "pacifist_ascent"'), 'the pacifist badge has a catalogue row');
	assert.ok(badgesMwl.includes('icon: 120'), '...cut at Java\'s own PACIFIST_ASCENT cell');
}
	// Per-carried-wand charges (`Wand.java`): a pickup of the wielded class (or of
	// unknown class) absorbs as before; any other class lands as a spare entry with
	// its own identity and full charge state instead of being silently destroyed.
	{
	const { wandInitialCharges, resolveWandPickup, imbueStaffLevel, staffImbueFor, setStaffImbue, isWandType } = require('./items/wands.js');
	const { newSpareWandCharges, gainSpareWandCharge } = require('./simulation/spareWands.js');
	const sceneSource = readSceneSource();
	assert.equal(staffImbueFor({}), 'magicMissile', 'the staff starts on Magic Missile');
	{
		const scene = {};
		setStaffImbue(scene, 'fireblast');
		assert.equal(staffImbueFor(scene), 'fireblast', 'the imbue class sticks to the scene');
	}
	assert.equal(isWandType('fireblast'), true);
	assert.equal(isWandType('nope'), false);
	assert.equal(isWandType(undefined), false);
	assert.equal(imbueStaffLevel(0, 0), 0, 'a level-0 staff takes no bonus');
	assert.equal(imbueStaffLevel(1, 0), 1, 'a weaker wand leaves the staff level');
	assert.equal(imbueStaffLevel(1, 2), 3, 'a stronger wand syncs plus one');
	assert.equal(imbueStaffLevel(2, 2), 3, 'an equal wand on a positive staff syncs plus one');
	assert.ok(sceneSource.includes('chooseWandUse(this: DungeonScene, instanceId?: string)'), 'tapping a wand routes through the wield/imbue choice');
	assert.ok(sceneSource.includes("t('items.weapon.melee.magesstaff.ac_imbue')"), 'the choice offers the imbue action');
	assert.ok(sceneSource.includes("t('items.weapon.melee.magesstaff.id_first')"), 'unidentified spares refuse with id_first');
	assert.ok(sceneSource.includes("t('items.weapon.melee.magesstaff.cursed')"), 'cursed spares refuse with the cursed line');
	assert.ok(sceneSource.includes("this.bag.remove('wand', 1, spare.instanceId);"), 'the imbued spare detaches into the staff');
	assert.ok(sceneSource.includes('this.wandType = spareType;'), 'imbuing re-points the staff zap at the new class');
	assert.ok(sceneSource.includes("this.frostWand = spareType === 'frost';"), 'imbuing syncs the frost flag with the new class');
	assert.ok(sceneSource.includes('staffImbue: staffImbueFor(this)'), 'the imbue class persists through save/load');
	assert.equal(wandInitialCharges('magicMissile'), 3, 'Magic Missile starts on 3');
	assert.equal(wandInitialCharges('frost'), 2, 'every other class starts on 2');
	assert.equal(resolveWandPickup('frost', 'frost'), 'absorb', 'same class absorbs');
	assert.equal(resolveWandPickup('frost', null), 'absorb', 'unknown class absorbs');
	assert.equal(resolveWandPickup('frost', 'fireblast'), 'spare', 'another class spares');
	assert.equal(resolveWandPickup(null, 'fireblast'), 'spare', 'no wielded wand spares');
	const spareBag = new Inventory();
	const spare = newSpareWandCharges(wandInitialCharges('fireblast'));
	const partial = { cur: 1, partial: 0.5, max: 3 };
	gainSpareWandCharge(partial, 1);
	assert.deepEqual(partial, { cur: 2, partial: 0.5, max: 3 }, 'Belongings.charge adds to each wand own partial bank');
	const capped = { cur: 2, partial: 0.75, max: 3 };
	gainSpareWandCharge(capped, 1.5);
	assert.deepEqual(capped, { cur: 3, partial: 0, max: 3 }, 'a grant clamps at max and drops leftover partial charge');
	const full = { cur: 3, partial: 0, max: 3 };
	gainSpareWandCharge(full, 1);
	assert.deepEqual(full, { cur: 3, partial: 0, max: 3 }, 'a full wand ignores an immediate grant');
	spareBag.add({ id: 'wand', quantity: 1, instanceId: 'wand:1', identified: true, ...{ sourceClass: 'WandOfFireblast', wandCur: spare.cur, wandPartial: spare.partial, wandMax: spare.max } });
	assert.equal(spareBag.items.length, 1, 'the spare keeps its own entry');
	spareBag.add({ id: 'wand', quantity: 1, stackable: true, identified: true });
	assert.equal(spareBag.items.length, 2, '...and never merges with the absorb pile');
	assert.ok(sceneSource.includes("resolveWandPickup(this.wandType, groundType) === 'spare'"), 'the scene stashes other-class pickups as spares');
	assert.ok(sceneSource.includes('wandChargerTick(state, gates)'), 'each spare takes its own Charger tick on the shared gates every hero turn');
	assert.ok(sceneSource.includes('gainSpareWandCharge(state, amount)'), 'Wild Energy applies its immediate gain to each spare charger');
	}
	assert.equal(removed, 1, '...with sound and removal as usual');
}
	// `Potion.SeedToPotion`: generic seed payloads retain their concrete source class in the
	// stack key, and one distinct source maps deterministically to its regular potion.
	const seedBag = new Inventory();
	seedBag.add({ id: 'seed', quantity: 1, stackable: true, identified: true, sourceClass: 'Sungrass', instanceId: 'seed:sungrass' });
	seedBag.add({ id: 'seed', quantity: 1, stackable: true, identified: true, sourceClass: 'Sungrass', instanceId: 'seed:sungrass' });
	seedBag.add({ id: 'seed', quantity: 1, stackable: true, identified: true, sourceClass: 'Sungrass', instanceId: 'seed:sungrass' });
	assert.equal(seedBag.items.length, 1);
	assert.equal(seedBag.items[0].quantity, 3);
	assert.equal(canCraftPotionSeed(seedBag), true);
	const cookingHp = { cookingHpCount: 0 };
	assert.deepEqual(craftPotionSeed(seedBag, undefined, cookingHp), { id: 'potionHealing', identified: true });
	assert.equal(cookingHp.cookingHpCount, 1, 'a brewed Healing potion increments the run counter');
	assert.equal(seedBag.items.length, 0);
	// Explicit ingredient selection for the category recipes: chosen units brew, and a bad
	// selection (wrong count, a non-ingredient, an uncovered unit, the same unit twice)
	// fails whole with nothing consumed.
	const selectBag = new Inventory();
	selectBag.add({ id: 'seedSungrass', quantity: 3, stackable: true, identified: true });
	const selectCookingHp = { cookingHpCount: 0 };
	assert.deepEqual(craftPotionSeed(selectBag, [{ id: 'seedSungrass' }, { id: 'seedSungrass' }], selectCookingHp), undefined, 'two units cannot brew');
	assert.equal(selectBag.items[0].quantity, 3, '...and nothing is consumed');
	assert.deepEqual(craftPotionSeed(selectBag, [{ id: 'potionHealing' }, { id: 'seedSungrass' }, { id: 'seedSungrass' }], selectCookingHp), undefined, 'a non-seed fails the selection');
	assert.equal(selectBag.items[0].quantity, 3, '...still nothing consumed');
	assert.deepEqual(craftPotionSeed(selectBag, [{ id: 'seedSungrass' }, { id: 'seedSungrass' }, { id: 'seedSungrass' }], selectCookingHp), { id: 'potionHealing', identified: true }, 'three chosen sungrass brew healing');
	// `Blandfruit.CookFruit` (R008): one plain fruit plus any one seed brews the
	// seed's potion into the fruit for 2 energy - the two units consumed, the brew
	// minted under its own per-potion instance id so different brews never stack.
	const { FRUIT_NAME_KEYS, FRUIT_GLOW_COLORS, fruitGlowColor, THROW_DESC_POTION_IDS, VOLATILE_FRUIT_POTION_IDS, DEFAULT_THROW_FRUIT_POTION_IDS, CAN_CHOOSE_THROW_FRUIT_POTION_IDS, cookedFruitInstanceId, isPlainFruit, isCookedFruit, fruitDescBody, findFruitStack, removeFruitUnits } = require('./items/blandfruit.js');
	const cookBag = new Inventory();
	cookBag.add({ id: 'blandfruit', quantity: 1, stackable: true, identified: true, sourceClass: 'Blandfruit' });
	cookBag.add({ id: 'seed', quantity: 1, stackable: true, identified: true, sourceClass: 'Sungrass', instanceId: 'seed:sungrass' });
	assert.equal(canCraftCookFruit(cookBag), true, 'a plain fruit and a seed can cook');
	const brewed = craftCookFruit(cookBag, undefined);
	assert.deepEqual(brewed, { potionId: 'potionHealing', instanceId: 'blandfruit:potionHealing' }, 'sungrass cooks a healing brew');
	assert.equal(cookBag.items.length, 0, 'the fruit and the seed are both consumed');
	assert.equal(alchemyRecipe('blandfruit').energyCost, 2, 'the pot charges Java cost 2');
	const mixedFruitBag = new Inventory();
	mixedFruitBag.add({ id: 'blandfruit', instanceId: cookedFruitInstanceId('potionFrost'), potionAttrib: 'potionFrost', quantity: 1, stackable: true });
	mixedFruitBag.add({ id: 'blandfruit', quantity: 2, stackable: true });
	mixedFruitBag.add({ id: 'seedSungrass', quantity: 1, stackable: true });
	assert.equal(craftCookFruit(mixedFruitBag)?.potionId, 'potionHealing', 'cooking selects a plain fruit even when a cooked stack comes first');
	assert.equal(mixedFruitBag.find('blandfruit', cookedFruitInstanceId('potionFrost'))?.quantity, 1, 'cooking preserves the earlier cooked stack');
	const plainStack = findFruitStack(mixedFruitBag);
	assert.equal(plainStack?.quantity, 1, 'exactly one plain fruit was consumed');
	assert.equal(plainStack?.instanceId, undefined, 'the remaining plain stack retains its merge identity');
	mixedFruitBag.add({ id: 'blandfruit', quantity: 1, stackable: true });
	assert.equal(plainStack.quantity, 2, 'a future plain pickup merges into the surviving stack');
	assert.equal(removeFruitUnits(mixedFruitBag, plainStack, 1), true, 'throwing detaches one unit from the exact id-less stack');
	assert.equal(plainStack.quantity, 1);
	assert.equal(removeFruitUnits(mixedFruitBag, plainStack, 1), true, 'dropping removes the final plain unit');
	assert.equal(findFruitStack(mixedFruitBag), undefined);
	assert.equal(mixedFruitBag.find('blandfruit', cookedFruitInstanceId('potionFrost'))?.quantity, 1, 'plain removal never consumes the cooked stack');
	assert.equal(removeFruitUnits(mixedFruitBag, plainStack, 1), false, 'a stale selected object cannot remove another stack');

	// The scene mints the cooked entry the craft returns (completeAlchemyRecipe).
	const mintCooked = (bag, potionId, instanceId) => bag.add({ id: 'blandfruit', quantity: 1, stackable: true, identified: true, ...(potionId ? { potionAttrib: potionId } : {}), instanceId });
	mintCooked(cookBag, brewed.potionId, brewed.instanceId);
	const cookedEntry = cookBag.items[0];
	assert.equal(isCookedFruit(cookedEntry), true, 'the minted fruit reads cooked');
	assert.equal(isPlainFruit(cookedEntry), false, '...and no longer plain');
	assert.equal(isPlainFruit({ id: 'blandfruit' }), true, 'a payload-less fruit stays plain');
	mintCooked(cookBag, 'potionHealing', 'blandfruit:potionHealing');
	assert.equal(cookBag.items.length, 1, 'the same brew stacks');
	assert.equal(cookBag.items[0].quantity, 2, '...to quantity 2');
	mintCooked(cookBag, 'potionFlame', 'blandfruit:potionFlame');
	assert.equal(cookBag.items.length, 2, 'a different brew keeps its own stack');
	assert.equal(cookedFruitInstanceId('potionFlame'), 'blandfruit:potionFlame', 'one stack per potion class');
	assert.equal(require('./items/shopPricing.js').itemValue('blandfruit', 1), 20, 'a fruit is worth 20, plain or cooked');
	assert.equal(require('./items/shopPricing.js').itemValue('blandfruit', 3), 60, '...times quantity');
	assert.equal(require('./items/shopPricing.js').itemValue('chunks', 1), 0, 'Chunks keeps the default 0');
	// Selection failures consume nothing: a cooked fruit cannot cook again, and a
	// non-seed is not an ingredient (Java's testIngredients, both orders).
	const recook = craftCookFruit(cookBag, { fruit: { id: 'blandfruit', instanceId: 'blandfruit:potionHealing' }, seed: { id: 'seed', instanceId: 'seed:sungrass' } });
	assert.equal(recook, undefined, 'a cooked fruit refuses the pot');
	assert.deepEqual(cookBag.items.map((i) => i.quantity), [2, 1], '...and nothing is consumed');
	assert.equal(canCraftCookFruit({ items: [{ id: 'seed', quantity: 1, sourceClass: 'Sungrass' }] }), false, 'a seed alone cannot cook');
	assert.equal(seedPotionId({ id: 'seed', sourceClass: 'Firebloom' }), 'potionFlame', 'the seed maps to its potion');
	// Names, descs and throw sets: the twelve brews, the four desc_throw forms,
	// the six volatile onThrow forms (levitation and purity shatter but read desc_eat).
	assert.equal(FRUIT_NAME_KEYS.potionHealing, 'items.food.blandfruit.sunfruit', 'healing cooks sunfruit');
	assert.equal(FRUIT_NAME_KEYS.potionPurity, 'items.food.blandfruit.dreamfruit', 'purity cooks dreamfruit');
	assert.equal(Object.keys(FRUIT_NAME_KEYS).length, 12, 'all twelve brews named');
	assert.deepEqual(FRUIT_GLOW_COLORS, {
		potionHealing: 0x2ee62e, potionStrength: 0xcc0022, potionParalyticGas: 0x67583d,
		potionInvis: 0xd9d9d9, potionFlame: 0xff7f00, potionFrost: 0x66b3ff,
		potionMindVision: 0x919999, potionToxicGas: 0xa15ce5, potionLevitation: 0x1b5f79,
		potionPurity: 0xc152aa, potionExperience: 0x404040, potionHaste: 0xccbb00,
	}, 'all 12 Java Blandfruit glow colors');
	assert.equal(fruitGlowColor('potionHealing'), 0x2ee62e, 'healing fruit carries its glow into the inventory');
	assert.equal(fruitGlowColor(undefined), undefined, 'plain fruit has no glow');
	assert.equal(fruitDescBody('potionHealing'), 'items.food.blandfruit.desc_cooked\n\nitems.food.blandfruit.desc_eat', 'an eaten brew reads desc_eat');
	assert.equal(fruitDescBody('potionFlame'), 'items.food.blandfruit.desc_cooked\n\nitems.food.blandfruit.desc_throw', 'a volatile brew reads desc_throw');
	assert.deepEqual([...THROW_DESC_POTION_IDS].sort(), ['potionFlame', 'potionFrost', 'potionParalyticGas', 'potionToxicGas'], 'four desc_throw forms');
	assert.deepEqual([...VOLATILE_FRUIT_POTION_IDS].sort(), ['potionFlame', 'potionFrost', 'potionLevitation', 'potionParalyticGas', 'potionPurity', 'potionToxicGas'], 'six shattering forms');
	assert.deepEqual([...DEFAULT_THROW_FRUIT_POTION_IDS].sort(), ['potionFlame', 'potionFrost', 'potionParalyticGas', 'potionToxicGas'], 'only must-throw brews default to throwing');
	assert.deepEqual([...CAN_CHOOSE_THROW_FRUIT_POTION_IDS].sort(), ['potionLevitation', 'potionPurity'], 'can-throw brews open the action chooser');
	const fruitActionCalls = [];
	const fruitActionScene = { awaitingInput: true, setRequestedItem: () => {}, findHeld: () => ({ potionAttrib: 'potionFrost' }), throwBagItem: (...args) => fruitActionCalls.push(args), chooseFruitAction: (...args) => fruitActionCalls.push(['choose', ...args]), onAction: (action) => fruitActionCalls.push(action) };
	require('./items/itemActions.js').useItemById(fruitActionScene, 'blandfruit', 'blandfruit:potionFrost');
	assert.deepEqual(fruitActionCalls, [['blandfruit', 'blandfruit:potionFrost']], 'must-throw cooked fruit uses its exact stack');
	for (const potionAttrib of ['potionLevitation', 'potionPurity']) {
		const chooserCalls = [];
		const chooserScene = {
			awaitingInput: true, setRequestedItem: () => {}, findHeld: () => ({ potionAttrib }),
			throwBagItem: () => assert.fail('AC_CHOOSE must open the action picker first'),
			chooseFruitAction: (...args) => chooserCalls.push(args),
			onAction: (action) => chooserCalls.push(action),
		};
		require('./items/itemActions.js').useItemById(chooserScene, 'blandfruit', `blandfruit:${potionAttrib}`);
		assert.deepEqual(chooserCalls, [['blandfruit', `blandfruit:${potionAttrib}`]], `${potionAttrib} dispatches AC_CHOOSE to the picker without spending or choosing early`);
	}
	// The scene-heavy surfaces stay source-pinned (the displayName/desc branches,
	// the anonymous eat dispatch, the fruit throw, the bagSources round-trip).
	const cookDisplaySource = readFileSync(join(root, 'src/items/displayName.ts'), 'utf8');
	assert.match(cookDisplaySource, /FRUIT_NAME_KEYS\[/, 'cooked fruits name through the brew table');
	assert.match(cookDisplaySource, /fruitDescBody\(opts\.potionAttrib\)/, 'cooked descs read through the brew');
	const cookEatSource = readFileSync(join(root, 'src/items/consumables.ts'), 'utf8');
	assert.match(cookEatSource, /applyPotionEffect\(fruitBrew, \{ anonymous: true \}\)/, 'the meal applies its brew anonymously');
	const cookThrowSource = readFileSync(join(root, 'src/scenes/dungeon/hero/dropThrowScene.ts'), 'utf8');
	assert.match(cookThrowSource, /shatterThrownFruit\(payload, landing\)/, 'thrown fruit routes through its onThrow');
	assert.match(cookThrowSource, /VOLATILE_FRUIT_POTION_IDS\.has\(brewed\)/, 'only volatile brews shatter');
	assert.match(cookThrowSource, /id: 'chunks'/, 'the shatter leaves Chunks');
	const fruitChooserSource = readFileSync(join(root, 'src/scenes/dungeon/hero/dropThrowScene.ts'), 'utf8');
	assert.match(fruitChooserSource, /chooseFruitAction\(this: DungeonScene/, 'AC_CHOOSE uses the fruit action picker');
	assert.ok(fruitChooserSource.includes('items.food.food.ac_eat'), 'fruit action picker offers Eat');
	assert.ok(fruitChooserSource.includes('items.item.ac_throw'), 'fruit action picker offers Throw');
	assert.ok(fruitChooserSource.includes('items.item.ac_drop'), 'fruit action picker offers Drop');
	const cookSaveSource = readFileSync(join(root, 'src/scenes/dungeon/deathSaveRefresh.ts'), 'utf8');
	assert.match(cookSaveSource, /potionAttrib: \(item as typeof item & \{ potionAttrib\?: string \}\)\.potionAttrib/, 'the brew is saved');
	const cookLoadSource = readFileSync(join(root, 'src/scenes/dungeon/panelsSingleUse.ts'), 'utf8');
	assert.match(cookLoadSource, /source\?\.potionAttrib !== undefined/, 'the brew is restored');
	const fruitPanelSource = readFileSync(join(root, 'src/ui/inventoryPanel.ts'), 'utf8');
	assert.match(fruitPanelSource, /id === 'blandfruit' && fruitGlowColor\(item\.potionAttrib\)/, 'only cooked fruit adds its brew glow to the inventory entry');
	const fruitWindowSource = readFileSync(join(root, 'src/ui/inventoryWindow.ts'), 'utf8');
	assert.match(fruitWindowSource, /sprite\.lerpTint\(glowColor, 0\.3\)/, 'the bag icon renders its cooked-fruit glow hue');
	assert.equal(selectCookingHp.cookingHpCount, 1, 'successful selected healing is counted');
	assert.equal(selectBag.items.length, 0, 'the chosen units are consumed');
	// Force the three-distinct-seed random branch, then prove its weighted generator cannot
	// produce Strength and the COOKING_HP reroll suppresses Healing when its count is high.
	const randomSeedBag = new Inventory();
	for (const id of ['seedSungrass', 'seedFirebloom', 'seedIcecap']) randomSeedBag.add({ id, quantity: 1, stackable: true });
	const highCookingHp = { cookingHpCount: 100 };
	const originalSpdInt = SpdRandom.int;
	const originalSpdFloat = SpdRandom.float;
	const generatorModule = require('./items/generator.js');
	const originalRandomUsingDefaults = generatorModule.randomUsingDefaults;
	let defaultPotionGenerations = 0;
	let potionGeneratorFloatDraws = 0;
	let cookingRerollChecks = 0;
	let forceRandomPotionBranch = true;
	SpdRandom.pushGenerator(338n);
	SpdRandom.int = function (bound) {
		if (forceRandomPotionBranch) { forceRandomPotionBranch = false; return 0; }
		if (bound === 10) cookingRerollChecks++;
		return originalSpdInt.call(this, bound);
	};
	SpdRandom.float = function () { potionGeneratorFloatDraws++; return originalSpdFloat.call(this); };
	generatorModule.randomUsingDefaults = function (...args) {
		const result = originalRandomUsingDefaults.apply(this, args);
		defaultPotionGenerations++;
		return result;
	};
	let weightedSeedPotion;
	try {
		weightedSeedPotion = craftPotionSeed(randomSeedBag, undefined, highCookingHp);
	} finally {
		SpdRandom.int = originalSpdInt;
		SpdRandom.float = originalSpdFloat;
		generatorModule.randomUsingDefaults = originalRandomUsingDefaults;
		SpdRandom.popGenerator();
	}
	assert.ok(weightedSeedPotion && weightedSeedPotion.id !== 'potionStrength', 'Generator.randomUsingDefaults(POTION) excludes Strength');
	assert.notEqual(weightedSeedPotion.id, 'potionHealing', 'COOKING_HP rerolls a Healing result when Int(10) < count');
	assert.equal(highCookingHp.cookingHpCount, 100, 'rerolled Healing does not increment the accepted-result counter');
	assert.equal(defaultPotionGenerations, cookingRerollChecks + 1, 'every rejected Healing result triggers one new default-potion generation');
	assert.equal(potionGeneratorFloatDraws, defaultPotionGenerations, 'the two-deck default-potion branch consumes one weighted-choice float and returns before the exotic-swap check');
	assert.match(readFileSync(join(root, 'src/scenes/dungeon/deathSaveRefresh.ts'), 'utf8'),
		/cookingHpCount:\s*this\.cookingHpCount/, 'run saves serialize the COOKING_HP count');
	assert.match(readFileSync(join(root, 'src/scenes/dungeon/panelsSingleUse.ts'), 'utf8'),
		/this\.cookingHpCount\s*=\s*s\.cookingHpCount\s*\?\?\s*0/, 'run loads restore the count and default pre-counter saves to zero');
	const selectScroll = new Inventory();
	selectScroll.add({ id: 'scrollRage', quantity: 2, stackable: true, identified: false });
	assert.equal(craftScrollToStone(selectScroll, { id: 'potionHealing' }), false, 'a non-scroll cannot transmute');
	assert.equal(selectScroll.items[0].quantity, 2, '...unconsumed');
	assert.equal(craftScrollToStone(selectScroll, { id: 'scrollRage' }), true, 'the chosen rage scroll transmutes');
	assert.equal(selectScroll.find('stoneOfAggression')?.quantity, 2, 'into two aggression stones');
	assert.equal(selectScroll.find('scrollRage')?.quantity, 1, 'one scroll is consumed');
	assert.equal(selectScroll.find('scrollRage')?.identified, true, 'and the remaining scroll of that kind is identified');
	// `ExoticScroll.ScrollToExotic` (tag `v3.3.8`): one regular scroll, cost 6, into its
	// exotic - MirrorImage -> PrismaticImage and Teleportation -> Passage are represented.
	assert.equal(scrollExoticResult('scrollMirror'), 'scrollPrismatic');
	assert.equal(scrollExoticResult('scrollTeleportation'), 'scrollPassage');
	assert.equal(scrollExoticResult('scrollRage'), 'scrollChallenge', 'Rage -> Challenge (all twelve pairs are registered now)');
	assert.equal(scrollExoticResult('scrollNotAScroll'), undefined, 'an unknown id maps to nothing');
	const exoticBag = new Inventory();
	exoticBag.add({ id: 'scrollMirror', quantity: 1, stackable: true, identified: true });
	exoticBag.add({ id: 'scrollRage', quantity: 1, stackable: true });
	assert.equal(canCraftScrollToExotic(exoticBag), true, 'a carried mirror scroll offers the brew');
	assert.equal(alchemyRecipe('scrollToExotic')?.energyCost, 6, 'the MWL recipe carries Java\'s cost');
	assert.equal(alchemyEnergyFor('scrollPrismatic', false), 12, 'exotic energy is regular + 6');
	assert.equal(craftScrollToExotic(exoticBag, { id: 'scrollRage' }), true, 'a rage scroll brews its Challenge now');
	assert.equal(exoticBag.find('scrollChallenge')?.id, 'scrollChallenge', '...into scrollChallenge');
	assert.equal(exoticBag.find('scrollRage'), undefined, '...consuming it');
	assert.equal(craftScrollToExotic(exoticBag), true, 'the mirror scroll brews');
	assert.deepEqual(
		{ id: exoticBag.find('scrollPrismatic')?.id, identified: exoticBag.find('scrollPrismatic')?.identified },
		{ id: 'scrollPrismatic', identified: true },
		'the brewed exotic inherits the consumed scroll\'s identified state (ExoticScroll.isKnown)',
	);
	assert.equal(exoticBag.find('scrollMirror'), undefined, 'and the mirror scroll is consumed');
	const passageBag = new Inventory();
	passageBag.add({ id: 'scrollTeleportation', quantity: 1, stackable: true, identified: true });
	assert.equal(craftScrollToExotic(passageBag), true, 'a teleportation scroll brews the Passage stand-in');
	assert.equal(passageBag.find('scrollPassage')?.identified, true, 'the Passage stand-in inherits identified state');
	assert.deepEqual(alchemyRecipe('beaconOfReturning')?.ingredients, [{ id: 'scrollPassage', quantity: 1 }]);
	assert.equal(alchemyRecipe('beaconOfReturning')?.energyCost, 12);
	assert.equal(alchemyRecipe('beaconOfReturning')?.result.quantity, 5);
	assert.equal(craftAlchemy(passageBag, 'beaconOfReturning'), true, 'an identified Passage crafts BeaconOfReturning');
	assert.equal(passageBag.find('beaconOfReturning')?.quantity, 5, 'the recipe yields five BeaconOfReturning spells');
	const unknownPassageBag = new Inventory();
	unknownPassageBag.add({ id: 'scrollPassage', quantity: 1, stackable: true, identified: false });
	assert.equal(craftAlchemy(unknownPassageBag, 'beaconOfReturning'), false, 'the Java SimpleRecipe identification gate applies');
	assert.equal(unknownPassageBag.find('scrollPassage')?.quantity, 1, 'a rejected unidentified ingredient stays carried');
	// `changeScroll`: an exotic flips to its own regular counterpart (`exoToReg`).
	assert.equal(isTransmutableForScroll({ id: 'scrollPrismatic' }), true, 'exotics are transmutable like regulars');
	const flipped = transmuteItem({ id: 'scrollPrismatic', quantity: 1, stackable: true, identified: false }, (kind) => `test-${kind}`);
	assert.deepEqual(
		{ id: flipped?.id, identified: flipped?.identified, quantity: flipped?.quantity },
		{ id: 'scrollMirror', identified: false, quantity: 1 },
		'the prismatic scroll flips to its mirror counterpart, identified state carried',
	);
	// The transmutation-scroll window flow moved to `items/transmutation.ts` (file-size
	// refactor, behavior-identical): drive it headlessly through a scripted picker - the
	// picked potion rerolls, the read scroll is consumed, and a mage with EMPOWERING_SCROLLS
	// arms zaps on the successful read; empties and stale picks consume nothing.
	{
		const { startTransmutationPick, completeTransmutation, transmuteCandidates } = require('./items/transmutation.js');
		const { empoweringScrollsCharges } = require('./talentEffects.js');
		const transmuteBag = new Inventory();
		transmuteBag.add({ id: 'potionHealing', quantity: 1, stackable: true, identified: true });
		transmuteBag.add({ id: 'scrollTransmutation', quantity: 1, stackable: true, identified: true });
		const transmuteSaid = [];
		let transmutePicks = 0;
		let paidTransmutationReads = 0;
		const transmuteScene = {
			bag: transmuteBag, heroClass: 'mage', miningBranchActive: false,
			hero: { maxHp: 100, hp: 100, magicImmune: false },
			talentRank: (id) => (id === 'empowering_scrolls' ? 2 : 0),
			newItemInstanceId: (kind) => `test-${kind}-0`,
			syncHeroFromStats: () => {}, onScrollUsed: () => { paidTransmutationReads++; }, say: (line, level) => { transmuteSaid.push({ line, level }); },
			openItemPicker: (title, entries, onPick) => { transmutePicks++; onPick({ id: entries[0].id, instanceId: entries[0].instanceId }); },
			equippedRing: null, ringHtBonus: 0, missileThresholds: new Map(), empoweredZaps: 0,
			recalled: [], armRecallInscription(sourceClass) { this.recalled.push(sourceClass); },
		};
		assert.equal(transmuteCandidates(transmuteScene).length, 1, 'the lone healing potion is the only candidate (one transmutation scroll cannot target itself)');
		assert.equal(startTransmutationPick(transmuteScene), true, 'the picker takes over');
		assert.equal(transmutePicks, 1, '...exactly once');
		assert.equal(paidTransmutationReads, 1, 'a paid transmutation runs the shared scroll talent hook exactly once');
		assert.equal(transmuteBag.find('scrollTransmutation'), undefined, 'the read scroll is consumed');
		assert.equal(transmuteBag.find('potionHealing'), undefined, '...and the picked potion is gone');
		assert.equal(transmuteBag.items.filter((i) => i.id.startsWith('potion')).length, 1, '...rerolled into one potion');
		assert.equal(transmuteScene.empoweredZaps, empoweringScrollsCharges(2), 'a mage with EMPOWERING_SCROLLS arms zaps on success');
		assert.deepEqual(transmuteScene.recalled, ['ScrollOfTransmutation'], 'a paid reroll arms its class');
		assert.ok(transmuteSaid.some((s) => s.line === 'items.scrolls.scrolloftransmutation.morph'), 'the reroll is announced');
		const emptyBag = new Inventory();
		emptyBag.add({ id: 'scrollTransmutation', quantity: 1, stackable: true, identified: true });
		const emptyScene = { ...transmuteScene, bag: emptyBag };
		let emptyPicks = 0;
		emptyScene.openItemPicker = () => { emptyPicks++; };
		assert.equal(startTransmutationPick(emptyScene), false, 'no candidates, no picker');
		assert.equal(emptyPicks, 0, '...the picker never opens');
		assert.equal(emptyBag.find('scrollTransmutation')?.quantity, 1, '...and the scroll is kept');
		completeTransmutation(transmuteScene, { id: 'noSuchItem' });
		assert.equal(transmuteBag.items.length, 1, 'a stale pick consumes nothing');
		assert.equal(paidTransmutationReads, 1, 'empty and stale picks do not run the scroll talent hook');
	}
	{
		// A free re-read (recall): the read scroll is kept and nothing arms, but the
		// picked target still rerolls - Java detaches the real target either way.
		const { completeTransmutation: completeFreeTransmutation } = require('./items/transmutation.js');
		const freeBag = new Inventory();
		freeBag.add({ id: 'potionHealing', quantity: 1, stackable: true, identified: true });
		freeBag.add({ id: 'scrollTransmutation', quantity: 1, stackable: true, identified: true });
		const freeScene = {
			bag: freeBag, heroClass: 'cleric', miningBranchActive: false,
			hero: { maxHp: 100, hp: 100, magicImmune: false },
			talentRank: () => 0,
			newItemInstanceId: (kind) => `test-${kind}-0`,
			syncHeroFromStats: () => {}, say: () => {},
			openItemPicker: () => {},
			equippedRing: null, ringHtBonus: 0, missileThresholds: new Map(), empoweredZaps: 0,
			recalled: [], armRecallInscription(sourceClass) { this.recalled.push(sourceClass); },
		};
		completeFreeTransmutation(freeScene, { id: 'potionHealing' }, undefined, { freeRecast: true });
		assert.equal(freeBag.find('scrollTransmutation')?.quantity ?? 0, 1, 'the recalled scroll is kept');
		assert.equal(freeBag.find('potionHealing'), undefined, '...while the picked target still rerolls');
		assert.deepEqual(freeScene.recalled, [], '...arming nothing back');
		assert.equal(freeScene.empoweredZaps, 0, '...not even mage zaps');
	}
	{
		// `ScrollOfTransmutation.changeTippedDart()` detaches one dart, unlike the
		// ordinary missile `detachAll` path. A stack of five therefore leaves four.
		const { completeTransmutation: completeDartTransmutation } = require('./items/transmutation.js');
		const dartBag = new Inventory();
		dartBag.add({ id: 'missile_tippeddart', quantity: 5, stackable: true, identified: true,
			sourceClass: 'TippedDart', tippedSeed: 'firebloom', level: 2, durability: 40, maxDurability: 100,
			missileSet: 'm-5', instanceId: 'm-5:2' });
		dartBag.add({ id: 'scrollTransmutation', quantity: 1, stackable: true, identified: true });
		const dartScene = {
			bag: dartBag, heroClass: 'cleric', miningBranchActive: false,
			hero: { maxHp: 100, hp: 100, magicImmune: false }, talentRank: () => 0,
			newItemInstanceId: (kind) => `test-${kind}-dart`, syncHeroFromStats: () => {}, onScrollUsed: () => {}, say: () => {},
			equippedRing: null, ringHtBonus: 0, missileThresholds: new Map(), empoweredZaps: 0,
			armRecallInscription: () => {},
		};
		completeDartTransmutation(dartScene, { id: 'missile_tippeddart', instanceId: 'm-5:2' });
		assert.equal(dartBag.find('missile_tippeddart')?.quantity, 4,
			'transmuting one tipped dart preserves the rest of its stack');
		assert.equal(dartBag.items.filter((item) => item.id === 'missile_tippeddart').length, 2,
			'the fresh rerolled tipped dart is added beside the remaining stack');
	}
	// `ExoticPotion.PotionToExotic` (tag `v3.3.8`): one regular potion, cost 4, into its
	// exotic - Invisibility -> ShroudingFog and Healing -> Shielding are represented.
	assert.equal(potionExoticResult('potionInvis'), 'potionShrouding');
	assert.equal(potionExoticResult('potionHealing'), 'potionShielding');
	assert.equal(potionExoticResult('potionStrength'), 'potionMastery', 'Strength -> Mastery');
	assert.equal(potionExoticResult('potionExperience'), 'potionDivineInspiration', 'Experience -> Divine Inspiration');
	assert.equal(potionExoticResult('potionNotAPotion'), undefined, 'unknown ids map to nothing');
	const fogBag = new Inventory();
	fogBag.add({ id: 'potionInvis', quantity: 1, stackable: true, identified: true });
	fogBag.add({ id: 'potionHealing', quantity: 1, stackable: true });
	assert.equal(canCraftPotionToExotic(fogBag), true, 'a carried invisibility potion offers the brew');
	assert.equal(alchemyRecipe('potionToExotic')?.energyCost, 4, 'the MWL recipe carries Java\'s cost');
	assert.equal(alchemyEnergyFor('potionShrouding', false), 10, 'exotic energy is regular + 4');
	assert.equal(craftPotionToExotic(fogBag, { id: 'potionStrength' }), false, 'an absent or unsupported potion cannot brew');
	assert.equal(fogBag.find('potionHealing')?.quantity, 1, '...unconsumed');
	assert.equal(craftPotionToExotic(fogBag), true, 'the invisibility potion brews');
	assert.deepEqual(
		{ id: fogBag.find('potionShrouding')?.id, identified: fogBag.find('potionShrouding')?.identified },
		{ id: 'potionShrouding', identified: true },
		'the brewed exotic inherits the consumed potion\'s identified state (ExoticPotion.isKnown)',
	);
	assert.equal(fogBag.find('potionInvis'), undefined, 'and the invisibility potion is consumed');
	assert.equal(craftPotionToExotic(fogBag, { id: 'potionHealing' }), true, 'the selected healing potion brews into Shielding');
	assert.equal(fogBag.find('potionHealing'), undefined, 'exactly the selected healing unit is consumed');
	assert.equal(fogBag.find('potionShielding')?.identified, false, 'unknown Healing produces unknown Shielding');
	assert.equal(alchemyEnergyFor('potionShielding', false), 10, 'Shielding scraps for the exotic 6+4 energy');
	assert.equal(isTransmutableForScroll({ id: 'potionShielding' }), true);
	assert.equal(transmuteItem({ id: 'potionShielding', quantity: 1, identified: true }, () => 'unused')?.id, 'potionHealing', 'Shielding transmutes back to Healing');
	// `changePotion`: an exotic flips to its own regular counterpart (`exoToReg`).
	assert.equal(isTransmutableForScroll({ id: 'potionShrouding' }), true, 'exotics are transmutable like regulars');
	const flippedFog = transmuteItem({ id: 'potionShrouding', quantity: 1, stackable: true, identified: false }, (kind) => `test-${kind}`);
	assert.deepEqual(
		{ id: flippedFog?.id, identified: flippedFog?.identified, quantity: flippedFog?.quantity },
		{ id: 'potionInvis', identified: false, quantity: 1 },
		'the shrouding potion flips to its invisibility counterpart, identified state carried',
	);
	const selectAlchemize = new Inventory();
	selectAlchemize.add({ id: 'seedFirebloom', quantity: 1, stackable: true });
	selectAlchemize.add({ id: 'stoneOfBlast', quantity: 1, stackable: true });
	assert.equal(craftAlchemize(selectAlchemize, { seed: { id: 'seedFirebloom' }, stone: { id: 'potionFlame' } }), false, 'a non-stone cannot brew alchemize');
	assert.equal(craftAlchemize(selectAlchemize, { seed: { id: 'seedFirebloom' }, stone: { id: 'stoneOfBlast' } }), true, 'the chosen pair brews');
	assert.equal(selectAlchemize.find('alchemize')?.quantity, 8, 'eight alchemize');
	// Brew recipes (tag `v3.3.8`): one input potion (plus a goo blob for caustic),
	// Java's own energy costs, one brew out.
	assert.deepEqual(alchemyRecipe('shockingBrew')?.ingredients, [{ id: 'potionParalyticGas', quantity: 1 }]);
	assert.equal(alchemyRecipe('shockingBrew')?.energyCost, 10);
	assert.deepEqual(alchemyRecipe('infernalBrew')?.ingredients, [{ id: 'potionFlame', quantity: 1 }]);
	assert.equal(alchemyRecipe('infernalBrew')?.energyCost, 12);
	assert.deepEqual(alchemyRecipe('blizzardBrew')?.ingredients, [{ id: 'potionFrost', quantity: 1 }]);
	assert.equal(alchemyRecipe('blizzardBrew')?.energyCost, 8);
	assert.deepEqual(alchemyRecipe('causticBrew')?.ingredients, [{ id: 'potionToxicGas', quantity: 1 }, { id: 'gooBlob', quantity: 1 }]);
	assert.equal(alchemyRecipe('causticBrew')?.energyCost, 1);
	const brewBag = new Inventory();
	brewBag.add({ id: 'potionParalyticGas', quantity: 1, stackable: true, identified: true });
	assert.equal(craftAlchemy(brewBag, 'shockingBrew'), true, 'a paralytic gas brews');
	assert.equal(brewBag.find('shockingBrew')?.quantity, 1, 'one shocking brew');
	assert.equal(brewBag.find('potionParalyticGas'), undefined, 'and the gas is consumed');
	assert.equal(craftAlchemy(brewBag, 'shockingBrew'), false, 'no gas left means no second brew');
	// `Brew.energyVal()` is 12 a unit, like the brewed exotic scroll.
	assert.equal(alchemyEnergyFor('shockingBrew', true), 12, 'a scrapped shocking brew yields 12 energy');
	assert.equal(alchemyEnergyFor('causticBrew', true), 12, 'a scrapped caustic brew yields 12 energy');
	assert.equal(alchemyEnergyFor('food', true), 0, 'base Food has no energy value');
	assert.equal(alchemyEnergyFor('chargrilledMeat', true), 0, 'Food subclasses without an override retain the zero default');
	assert.equal(alchemyEnergyFor('stoneOfAugmentation', true), 5, 'augmentation stones override the runestone base');
	assert.equal(alchemyEnergyFor('stoneOfEnchantment', true), 5, 'enchantment stones override the runestone base');
	assert.equal(alchemyEnergyFor('seedRotberry', true), 3, 'Rotberry seeds override the seed base');
	assert.equal(alchemyEnergyFor('seedStarflower', true), 3, 'Starflower seeds override the seed base');
	assert.equal(alchemyEnergyFor('gooBlob', true), 3, 'Goo blobs have their own energy value');
	assert.equal(alchemyEnergyFor('metalShard', true), 3, 'metal shards have their own energy value');
	assert.equal(alchemyEnergyFor('elixirMight', true), 12, 'elixirs use Elixir.energyVal');
	assert.equal(alchemyEnergyFor('featherFall', true), 12, 'the Java ElixirOfFeatherFall class has Elixir.energyVal');
	assert.equal(alchemyEnergyFor('magicalInfusion', true), 12, 'MagicalInfusion returns 12 per spell');
	assert.equal(alchemyEnergyFor('phaseShift', true), 2, 'PhaseShift scales 12 energy across six recipe outputs');
	assert.equal(alchemyEnergyFor('reclaimTrap', true), 2, 'ReclaimTrap scales 12 energy across five recipe outputs');
	assert.equal(alchemyEnergyFor('recycle', true), 1, 'Recycle scales 12 energy across twelve recipe outputs');
	assert.equal(alchemyEnergyFor('wildEnergy', true), 2, 'WildEnergy scales 12 energy across five recipe outputs');
	assert.equal(alchemyEnergyFor('telekineticGrab', true), 1, 'TelekineticGrab scales 10 energy across eight recipe outputs');
	assert.equal(alchemyEnergyFor('curseInfusion', true), 3, 'CurseInfusion scales 12 energy across four recipe outputs');
	assert.equal(alchemyEnergyFor('beaconOfReturning', true), 2, 'BeaconOfReturning scales 12 energy across five recipe outputs');
	assert.equal(alchemyEnergyFor('unstableBrew', true), 8, 'UnstableBrew retains its Java value for when the item is ported');
	assert.equal(alchemyEnergyFor('unstableSpell', true), 8, 'UnstableSpell retains its Java value for when the item is ported');
	// `Bomb.EnhanceBomb` (tag `v3.3.8`): invisibility brews a smoke bomb and recharging
	// a flashbang, 2 energy each - the port's old invisibility-flashbang /
	// recharging-shockbomb pairing matched a pre-v3.3.8 tree whose ShockBomb Java dropped.
	assert.deepEqual(alchemyRecipe('enhanceBombSmoke')?.ingredients, [{ id: 'bomb', quantity: 1 }, { id: 'potionInvis', quantity: 1 }]);
	assert.equal(alchemyRecipe('enhanceBombSmoke')?.result.id, 'smokeBomb');
	assert.equal(alchemyRecipe('enhanceBombSmoke')?.energyCost, 2);
	assert.deepEqual(alchemyRecipe('enhanceBombFlashbang')?.ingredients, [{ id: 'bomb', quantity: 1 }, { id: 'scrollRecharging', quantity: 1 }]);
	assert.equal(alchemyRecipe('enhanceBombShock'), undefined, 'the ShockBomb recipe is gone with its class');
	const smokeBag = new Inventory();
	smokeBag.add({ id: 'bomb', quantity: 1, stackable: true });
	smokeBag.add({ id: 'potionInvis', quantity: 1, stackable: true, identified: true });
	assert.equal(craftAlchemy(smokeBag, 'enhanceBombSmoke'), true, 'a bomb and an invisibility brew smoke');
	assert.equal(smokeBag.find('smokeBomb')?.quantity, 1, 'one smoke bomb');
	// R076-R081 (2026-09-29): toolkit wiring, identified gate, SeedToPotion weights + COOKING_HP,
	// MeatPie families, scrap table and the spell recipes.
	{
		const rules = require('./items/alchemyRules.js');
		const { openAlchemyRecipes: openPot } = require('./items/alchemy.js');
		// R081: the eight spell recipes carry Java's inputs/outputs/costs and brew from identified scrolls.
		const spells = { magicalInfusion: [12, 1], phaseShift: [10, 6], recycle: [12, 12], telekineticGrab: [10, 8], summonElemental: [10, 6], curseInfusion: [6, 4], reclaimTrap: [8, 5], wildEnergy: [4, 5] };
		for (const [id, [cost, qty]] of Object.entries(spells)) {
			assert.equal(alchemyRecipe(id)?.energyCost, cost, `${id} cost`);
			assert.equal(alchemyRecipe(id)?.result.quantity, qty, `${id} output quantity`);
		}
		const spellBag = new Inventory();
		spellBag.add({ id: 'scrollTeleportation', quantity: 1, stackable: true, identified: true });
		assert.equal(craftAlchemy(spellBag, 'phaseShift'), true, 'teleportation brews phase shift');
		assert.equal(spellBag.find('phaseShift')?.quantity, 6);
		const shardBag = new Inventory();
		shardBag.add({ id: 'scrollRecharging', quantity: 1, stackable: true, identified: true });
		assert.equal(craftAlchemy(shardBag, 'wildEnergy'), false, 'wild energy needs the metal shard too');
		shardBag.add({ id: 'metalShard', quantity: 1, stackable: true });
		assert.equal(craftAlchemy(shardBag, 'wildEnergy'), true);
		assert.equal(shardBag.find('wildEnergy')?.quantity, 5);
		const embersBag = new Inventory();
		embersBag.add({ id: 'embers', quantity: 1, stackable: true, identified: true });
		assert.equal(craftAlchemy(embersBag, 'summonElemental'), true, 'embers brew summon elemental');
		// R079: MeatPie slots take the Java class families; a small ration is not `Food` exactly.
		const pieBag = new Inventory();
		pieBag.add({ id: 'phantomMeat', quantity: 1, stackable: true });
		pieBag.add({ id: 'food', quantity: 1, stackable: true });
		pieBag.add({ id: 'frozenCarpaccio', quantity: 1, stackable: true });
		assert.equal(craftAlchemy(pieBag, 'meatPie'), true, 'phantom meat + ration + carpaccio bake a pie');
		const badPie = new Inventory();
		badPie.add({ id: 'pasty', quantity: 1, stackable: true });
		badPie.add({ id: 'smallRation', quantity: 1, stackable: true });
		badPie.add({ id: 'meat', quantity: 1, stackable: true });
		assert.equal(craftAlchemy(badPie, 'meatPie'), false, 'a small ration is not the plain Food class');
		// R078: the random branch is weighted (never Strength) and the COOKING_HP limiter re-rolls Healing.
		const tally = {};
		for (let n = 0; n < 6000; n++) { const p = rules.randomDefaultPotion(); tally[p] = (tally[p] ?? 0) + 1; }
		assert.equal(tally.potionStrength, undefined, 'Generator defaultProbs give Strength weight 0');
		assert.ok(tally.potionHealing > 6000 * 3 / 15 * 0.8 && tally.potionHealing < 6000 * 3 / 15 * 1.2, 'Healing is 3/15');
		const capped = { count: 10 };
		for (let n = 0; n < 200; n++) assert.notEqual(rules.rollSeedToPotion(['potionHealing', 'potionHealing', 'potionHealing'], capped), 'potionHealing', 'Random.Int(10) < 10 always re-rolls');
		assert.equal(capped.count, 10, 'a re-rolled result does not advance the counter');
		const fresh = { count: 0 };
		assert.equal(rules.rollSeedToPotion(['potionHealing', 'potionHealing', 'potionHealing'], fresh), 'potionHealing');
		assert.equal(fresh.count, 1, 'a surviving Healing increments COOKING_HP');
		// R080: scrap table.
		assert.equal(alchemyEnergyFor('food', true), 0, 'Food has no energyVal');
		assert.equal(alchemyEnergyFor('meat', true), 0);
		assert.equal(alchemyEnergyFor('stoneOfAugmentation', false), 5);
		assert.equal(alchemyEnergyFor('stoneOfBlast', false), 3);
		assert.equal(alchemyEnergyFor('seedRotberry', false), 3);
		assert.equal(alchemyEnergyFor('seedSungrass', false), 2);
		assert.equal(alchemyEnergyFor('gooBlob', false), 3);
		assert.equal(alchemyEnergyFor('elixirMight', true), 12);
		assert.equal(alchemyEnergyFor('elixirHoneyedHealing', true), 8);
		assert.equal(alchemyEnergyFor('phaseShift', true), 2, '(int)(12*1/6)');
		assert.equal(alchemyEnergyFor('phaseShift', true, 6), 12);
		assert.equal(alchemyEnergyFor('telekineticGrab', true), 1, '(int)(10*1/8)');
		assert.equal(alchemyEnergyFor('curseInfusion', true), 3);
		assert.equal(alchemyEnergyFor('summonElemental', true), 0, 'no override in Java');
		// R077: unidentified brew ingredients are refused, and the pot list hides the recipe.
		const gate = new Inventory();
		gate.add({ id: 'potionFrost', quantity: 1, stackable: true, identified: false });
		assert.equal(craftAlchemy(gate, 'blizzardBrew'), false, 'an unknown Frost potion cannot be brewed');
		assert.equal(rules.canResolveRecipe(gate, alchemyRecipe('blizzardBrew')), false);
		// R076: a toolkit session pays banked charge first, fires onArtifactUsed, and counts toward affordability.
		const toolkitBag = new Inventory();
		toolkitBag.add({ id: 'toolkit', quantity: 1, level: 0, charge: 3 });
		toolkitBag.add({ id: 'meat', quantity: 1, stackable: true });
		let armed = 0;
		const mkPot = (viaToolkit, energy, pick) => {
			const said = [];
			return { said, scene: {
				bag: toolkitBag, alchemyEnergy: energy, viaToolkit, onArtifactUsed: () => { armed++; },
				say: (line) => said.push(line),
				openItemPicker: (title, entries, onPick) => { const e = entries.find((x) => pick(x)); if (e) onPick({ id: e.id, instanceId: e.instanceId }); },
				itemDisplayName: (id) => id, refreshInventoryPanel: () => {},
			} };
		};
		const plain = mkPot(false, 0, (e) => e.instanceId === 'stewedMeat1');
		openPot(plain.scene);
		assert.equal(toolkitBag.find('stewedMeat'), undefined, 'a physical pot ignores the toolkit charge');
		const session = mkPot(true, 0, (e) => e.instanceId === 'stewedMeat1');
		openPot(session.scene);
		assert.equal(toolkitBag.find('stewedMeat')?.quantity, 1, 'the toolkit charge paid for the brew');
		assert.equal(toolkitBag.find('toolkit').charge, 2, 'one charge spent');
		assert.equal(session.scene.alchemyEnergy, 0, 'no carried energy was needed');
		assert.equal(armed, 1, 'Talent.onArtifactUsed fires on the toolkit spend');
		// AC_ENERGIZE: 6 energy per level, choose all.
		const en = mkPot(false, 13, (e) => e.instanceId === 'toolkit-energize' || (e.instanceId ?? '').startsWith('toolkit-energize-all'));
		openPot(en.scene);
		assert.equal(toolkitBag.find('toolkit').level, 2, 'energize_all spends 12 energy for two levels');
		assert.equal(en.scene.alchemyEnergy, 1);
	}
	assert.deepEqual(missileDamageRange('ThrowingStone', 0), [2, 5]);
	assert.deepEqual(missileDamageRange('ThrowingStone', 3), [5, 8]);
	//R128: Sharpshooting +2 joins the LEVEL (Java min(buffedLvl()+bonus)): knife min 2+lvl, max 6+2*lvl at lvl 5 = [7, 16]
	assert.deepEqual(missileDamageRange('ThrowingKnife', 3 + 2), [7, 16]);
	assert.deepEqual(missileDamageRange('ThrowingSpike', 2), [4, 7]);
	// `Blacksmith.Quest.complete()` favor: 50 per ore capped at 2000, +1000 for the beaten
	// quest-branch boss. 15 ore is the minimum turn-in (750), 40 ore hits the cap exactly.
	assert.equal(BLACKSMITH_FAVOR_CAP, 2000);
	assert.equal(BLACKSMITH_QUEST_BOSS_BONUS, 1000);
	assert.equal(blacksmithTurnInFavor(15, false), 750);
	assert.equal(blacksmithTurnInFavor(40, false), 2000);
	assert.equal(blacksmithTurnInFavor(99, false), 2000);
	assert.equal(blacksmithTurnInFavor(15, true), 1750);
	assert.equal(blacksmithTurnInFavor(40, true), 3000);
	// `WndBlacksmith.WndUpgrade`'s `itemSelectable`: `isUpgradable() && isIdentified() && !cursed &&
	// level() < 2`. The one exclusion below is this port's own - a real Java target whose upgrade
	// would be a silent no-op here (a wand's level is read by nothing; wands run off `weaponLevel`) -
	// so it is asserted explicitly rather than left to the shared predicate. A carried missile stack
	// used to be excluded on the same grounds and is offered now that stacks carry their own level.
	const { selectBlacksmithUpgradeItems } = require('./items/blacksmith.js');
	const upgradeCandidates = (items) => selectBlacksmithUpgradeItems(items, new Set()).map((item) => item.id);
	assert.deepEqual(
		upgradeCandidates([
			{ id: 'weaponReward', quantity: 1, identified: true, level: 1 },
			{ id: 'armorReward', quantity: 1, identified: true, level: 0 },
			{ id: 'ring_garnet', quantity: 1, identified: true, level: 1 },
			{ id: 'wand', quantity: 1, identified: true, sourceClass: 'WandOfFireblast', level: 0 },
			{ id: 'stone', quantity: 5, identified: true, sourceClass: 'ThrowingKnife', level: 0 },
			{ id: 'stone', quantity: 1, identified: true, sourceClass: 'StoneOfBlast' },
			{ id: 'potionHealing', quantity: 1, identified: true },
			{ id: 'ring_garnet', quantity: 1, identified: true, level: 2 },
			{ id: 'armorReward', quantity: 1, identified: true, level: 1, cursed: true },
			{ id: 'weaponReward', quantity: 1, identified: false, level: 1 },
			{ id: 'hourglass', quantity: 1, identified: true, level: 1 },
		]),
		['weaponReward', 'armorReward', 'ring_garnet', 'stone'],
		'Java\'s upgrade selector, minus the one wand this port cannot upgrade meaningfully',
	);
	// `WndBlacksmith.WndReforge`'s own selector and pair rule. Java's `itemSelectable` is the *same*
	// predicate as the upgrade window's (identified, uncursed, upgradable, no level cap), so this now
	// offers rings too - and the pair rule is the class test the old bag-id pairing got wrong, which
	// is what let a handaxe be reforged with a shortsword here.
	const { blacksmithItemClass, blacksmithReforgePairValid, selectBlacksmithReforgeItems } = require('./items/blacksmith.js');
	const reforgeCandidates = (items) => selectBlacksmithReforgeItems(items).map((item) => `${item.id}:${item.sourceClass ?? ''}`);
	const shortsword = { id: 'weaponReward', quantity: 1, identified: true, level: 1, sourceClass: 'Shortsword', instanceId: 'w1' };
	const handaxe = { id: 'weaponReward', quantity: 1, identified: true, level: 2, sourceClass: 'Handaxe', instanceId: 'w2' };
	const otherSword = { id: 'weaponReward', quantity: 1, identified: true, level: 0, sourceClass: 'Shortsword', instanceId: 'w3' };
	const garnet = { id: 'ring_garnet', quantity: 1, identified: true, level: 1 };
	const wand = { id: 'wand', quantity: 1, identified: true, level: 0, sourceClass: 'WandOfFireblast' };
	const reforgeMissiles = { id: 'stone', quantity: 5, identified: true, sourceClass: 'ThrowingKnife', level: 0 };
	const potion = { id: 'potionHealing', quantity: 1, identified: true };
	assert.deepEqual(
		reforgeCandidates([shortsword, garnet, wand, reforgeMissiles, potion]),
		['weaponReward:Shortsword', 'ring_garnet:', 'stone:ThrowingKnife'],
		"Java's reforge predicate, including carried missile stacks; only the wand remains model-blocked",
	);
	assert.equal(blacksmithItemClass(shortsword), 'Shortsword', 'the class, not the minted bag id');
	assert.equal(blacksmithItemClass(garnet), 'ring_garnet', 'ids that name their own class fall back to it');
	assert.equal(blacksmithReforgePairValid(shortsword, otherSword), true, 'same class, different entry');
	assert.equal(blacksmithReforgePairValid(shortsword, handaxe), false, 'two different weapon classes never pair');
	assert.equal(blacksmithReforgePairValid(shortsword, shortsword), false, 'nor does an item pair with itself');
	assert.equal(blacksmithReforgePairValid(garnet, { id: 'ring_garnet', quantity: 1, identified: true, level: 1 }), true);
	assert.equal(blacksmithReforgePairValid(garnet, shortsword), false, 'a ring never pairs with a weapon');
	assert.equal(Object.keys(MWL_MISSILE_DESCRIPTION_KEYS).length, 16);
	assert.equal(MWL_MISSILE_DESCRIPTION_KEYS.missile_forcecube, 'items.weapon.missiles.forcecube.desc');
	assert.equal(MWL_MISSILE_DESCRIPTION_KEYS.missile_tippeddart, 'items.weapon.missiles.darts.dart.desc');
	// `HeavyBoomerang`'s return logs Java's real `hero.you_now_have` pickup line, which needs the
	// missile's display name - the mechanical `missileDefinitions` table has no name column, so it
	// comes from the authored item node instead.
	assert.equal(MWL_MISSILE_NAME_KEYS.missile_heavyboomerang, 'items.weapon.missiles.heavyboomerang.name');
	//73 + the seven exotic potions of batches 1-2 + the seventeen trinkets and the catalyst + the ten exotic scrolls , Mastery, Dragon's Breath and Divine Inspiration (2026-10-02).
	assert.equal(Object.keys(MWL_CONSUMABLE_DESCRIPTION_KEYS).length, 111);
	assert.equal(MWL_CONSUMABLE_DESCRIPTION_KEYS.chunks, 'items.food.blandfruit$chunks.desc');
	assert.equal(MWL_CONSUMABLE_DESCRIPTION_KEYS.potionShielding, 'items.potions.exotic.potionofshielding.desc');
	assert.equal(MWL_CONSUMABLE_DESCRIPTION_KEYS.seedStarflower, 'plants.starflower.desc');
	assert.equal(mwlItemEffectValue('scrollMirror', 'imageCount'), 2);
	assert.equal(mwlItemEffectValue('scrollRetribution', 'maxPower'), 4);
	assert.equal(mwlItemEffectValue('potionFrost', 'radius'), 2);
	assert.equal(mwlItemEffectValue('runestones', 'targetRange'), 8);
	assert.equal(mwlItemEffectValue('runestones', 'blastMaxPerDepth'), 3);
	assert.equal(mwlItemEffectValue('bombs', 'targetRange'), 8);
	assert.equal(mwlItemEffectValue('waterskin', 'healFractionPerDrop'), 0.05);
	assert.equal(mwlItemEffectValue('wandTransfusion', 'healingPerLevel'), 3);
	// `Food.energy` at tag `v3.3.8`: ration `Hunger.HUNGRY` (300), SmallRation 150, Berry 100,
	// PhantomMeat and Blandfruit `Hunger.STARVING` (450), MysteryMeat and
	// ChargrilledMeat `HUNGRY/2` (150), StewedMeat `HUNGRY/2` (150), MeatPie
	// `STARVING*2` (900), Pasty `STARVING` (450). PhantomMeat heals HT/4 dynamically.
	{
		const { MWL_CONSUMABLE_STATS } = require('./mwlContent.js');
		for (const [id, hunger] of [['food', 300], ['smallRation', 150], ['berry', 100], ['supplyRation', 200], ['phantomMeat', 450], ['blandfruit', 450], ['meat', 150], ['chargrilledMeat', 150], ['stewedMeat', 150], ['meatPie', 900], ['pasty', 450]]) {
			assert.equal(MWL_CONSUMABLE_STATS[id]?.hunger, hunger, `${id} carries Food.energy`);
			assert.equal(MWL_CONSUMABLE_STATS[id]?.heal, id === 'supplyRation' ? 5 : 0, `${id} carries Food.heal`);
		}
		const scene = readSceneSource();
		const berrySource = readFileSync(join(root, 'src/items/berry.ts'), 'utf8');
		assert.match(berrySource, /berryCounter\+\+/);
		assert.match(berrySource, /berryCounter = 0/);
		assert.match(berrySource, /sourceInventoryItem\('seed', seedClass/);
		assert.match(scene, /eatBerrySeed\(scene\)/);
		assert.match(scene, /berryCounter: this\.berryCounter/);
		assert.match(scene, /this\.berryCounter = s\.berryCounter \?\? 0/);
		const consumables = readFileSync(join(root, 'src/items/consumables.ts'), 'utf8');
		assert.match(consumables, /food\.id === 'supplyRation'/);
		assert.match(consumables, /addBuff\(scene\.hero, 'recharging'/);
		assert.match(consumables, /food\.id === 'phantomMeat'/);
		assert.match(consumables, /PotionOfHealing\.cure/);
		assert.match(consumables, /POTION_OF_HEALING_CURED_BUFFS[\s\S]*?'vertigo'/);
		assert.match(consumables, /POTION_OF_HEALING_CURED_BUFFS[\s\S]*?'blindness'/);
		assert.doesNotMatch(consumables, /POTION_OF_HEALING_CURED_BUFFS[\s\S]*?'slow'/);
		// `MysteryMeat.effect()` rolls Java's full `Random.Int(5)` (`MysteryMeat.java`,
		// tag `v3.3.8`): the unmodeled slow case and Java's own no-op share the nothing
		// outcome, so each modeled effect holds its real 20% instead of 25%.
		assert.match(consumables, /function applyMysteryMeatEffect[\s\S]*?switch \(Random\.int\(0, 5\)\)/);
		assert.match(readFileSync(join(root, 'src/items/itemKinds.ts'), 'utf8'), /id: 'phantomMeat'/);
	}
	// Java's Dewdrop.doPickUp removes the heap only after consumeDew accepts it. A full,
	// fully-healed Waterskin refuses ordinary floor pickups, while the entrance/exit force
	// path consumes one anyway. Pin the transaction ordering here so a UI refactor cannot
	// silently lose a dewdrop before its refusal is known.
	for (const force of [false, true]) {
		let removed = 0;
		let collected = 0;
		pickupGroundItem({
			item: { id: `dew-${force}`, kind: 'dewdrop', x: 4, y: 4 }, depth: 1, heroClass: 'warrior', gold: 0,
			hasItem: () => false, removeItem: () => {}, setGold: () => {}, shopPrice: () => 0,
			itemName: () => 'Dewdrop', missilePickupValid: () => true, removeGround: () => { removed++; },
			playSound: () => {}, addItem: () => {}, identify: () => {}, say: () => {}, showStatus: () => {},
			forceDewdropPickup: () => force,
			collectDewdrop: () => { collected++; return force; }, addSand: () => {}, bagFitsPickup: () => true,
			addEnergy: () => {}, addLooseGold: () => {}, recoverStone: () => {}, pickupArmor: () => {},
			pickupArmor: () => true, pickupWeapon: () => true, pickupWand: () => true, pickupAmulet: () => true, pickupRing: () => true, pickupCrystalKey: () => true,
			addSimpleGroundKind: () => {}, messages: {
				crystalChestLocked: '', unlockCrystalChest: '', lockedChestNeedsGoldenKey: '', unlockChest: '',
				cannotAfford: () => '', buy: () => '', missileDust: '', noHourglassSand: '', snuffFuse: '',
				freeDoubleBomb: '', pickup: () => '', pickupGold: () => '', recoverStone: '', pickUpRing: () => '',
			},
		});
		assert.equal(collected, 1);
		assert.equal(removed, force ? 1 : 0);
	}
	assert.equal(MWL_ITEM_GROUND_KIND_ALIASES.weaponReward, 'armor');
	assert.equal(MWL_ITEM_GROUND_KIND_ALIASES.doubleBomb, 'bomb');
	assert.equal(MWL_ITEM_GROUND_KIND_ALIASES.brokenSeal, 'brokenSeal');
	// The six `RemainsItem` ids alias one-to-one and carry their own name keys (see the
	// RemainsItem-use row in coverage/rows-items-consumables-and-crafting.md; R031 is the
	// unrelated Warrior seal-transfer item).
	assert.equal(MWL_ITEM_GROUND_KIND_ALIASES.sealShard, 'sealShard');
	assert.equal(MWL_ITEM_GROUND_KIND_ALIASES.tornPage, 'tornPage');
	assert.equal(MWL_ITEM_NAME_KEYS.bowFragment, 'items.remains.bowfragment.name');
	assert.equal(Object.keys(MWL_ITEM_GROUND_KIND_ALIASES).length, 58, 'ground-kind alias count (torch, skeletonkey and ShatteredPot have authored rows; +18 for the seventeen trinkets and the catalyst; +6 for the six remains ids; +2 for the EscapeCrystal sourceClass and itemId rows)');
	assert.equal(MWL_ITEM_NAME_KEYS.weaponReward, 'port.name.questweapon');
	assert.equal(MWL_ITEM_NAME_KEYS.sandBag, 'items.artifacts.timekeepershourglass$sandbag.name');
	assert.equal(MWL_GROUND_ITEM_NAME_KEYS.bomb, 'items.bombs.bomb.name');
	assert.equal(MWL_GROUND_ITEM_NAME_KEYS.seed, 'plants.plant$seed$placeholder.name');
	assert.equal(recorded.get(1), 2);
	// `Unstable.randomEnchants` (`items/weapon/enchantments/Unstable.java`, tag `v3.3.8`): the
	// eleven enchantments its proc may delegate a swing to, in Java's own array order - the port
	// picks a delegate from a single draw, so the index each one sits at has to be Java's for that
	// draw to mean the same thing. Projecting is Java's deliberate omission ("no on-hit effect")
	// and Unstable never delegates to itself; the check fails both ways, on a missing delegate and
	// on one Java does not list.
	const { gameData } = require('./generated/mwlContent');
	const tableRows = (id, field = 'enchant') => {
		const tables = [];
		const walk = (node) => {
			if (node.tag === 'table' && node.attributes?.id === id) tables.push(node);
			for (const child of node.children ?? []) walk(child);
		};
		for (const rootNode of gameData.roots) walk(rootNode);
		assert.equal(tables.length, 1, `exactly one ${id} table`);
		return tables[0].children.filter((child) => child.tag === 'row').map((row) => row.attributes[field]);
	};
	assert.deepEqual(tableRows('unstableEnchants'), [
		'blazing', 'blocking', 'blooming', 'chilling', 'kinetic', 'corrupting', 'elastic',
		'grim', 'lucky', 'shocking', 'vampiric',
	], 'Unstable delegates to exactly Java\'s list, in Java\'s order');
	//Eight: livingEarth carries its level-scaled `4..6+2*lvl` zap roll (the depth-scaled roll belongs to the guardian).
	assert.equal(tableRows('wandDamageRules').length, 8, 'wand damage rule count');
	assert.equal(tableRows('wandFireblastRules').length, 3, 'Fireblast charge rule count');
	assert.equal(tableRows('wandRegrowthRules').length, 3, 'Regrowth charge rule count');
	assert.deepEqual(tableRows('monsterDepthStats', 'monster'), [
		'mimic', 'crystalMimic', 'piranha', 'phantomPiranha', 'bee', 'statue', 'armoredStatue', 'sentry',
	], 'depth-scaled monster formulas stay authored in actor-rules.mwl');
	assert.deepEqual(tableRows('heroBaseStats', 'id'), ['spdHero'], 'hero base stats stay authored in actor-rules.mwl');
	assert.deepEqual(tableRows('heroLevelGrowth', 'id'), ['spdHeroLevelGrowth'], 'hero level growth stays authored in actor-rules.mwl');
	assert.deepEqual(tableRows('monsterSpriteOverrides', 'monster'), [
		'sheep', 'ninjaLog', 'spiritHawk', 'ward', 'vaultSentry', 'vaultLaser', 'earthGuardian', 'sentry', 'ratKing', 'rotHeart', 'rotLasher',
		'fetidRat', 'impShopkeeper', 'gnollTrickster', 'gnollExile', 'greatCrab', 'hermitCrab', 'gnollGuard', 'gnollSapper', 'gnollGeomancer', 'crystalWisp', 'crystalGuardian', 'crystalSpire', 'necroSkeleton', 'newbornElemental',
		'mimic', 'piranha', 'bee', 'statue',
	], 'monster sprite-source overrides stay authored in asset-references.mwl');
	assert.equal(tableRows('monsterSpriteFrames', 'monster').length, 82, 'all monster sprite frame metadata stays authored in asset-references.mwl');
	//`loadSpdSprites` reads its textures through two positionally-paired lists: the `const [a, b, ...]`
	//destructuring and the `Promise.all([loadImage(aUrl), ...])` array. They were transposed once
	//(`sheep`/`ninjaLog`) and nothing failed - the Smoke Bomb decoy simply rendered the sheep
	//sprite - so the two orders are pinned together here. Only three names legitimately differ,
	//because two Java classes share a sheet and one entry is the item atlas itself.
	{
		const source = readFileSync(new URL('../src/images.ts', import.meta.url), 'utf8');
		const destructureStart = source.indexOf('const [');
		const loadStart = source.indexOf('] = await Promise.all([');
		const names = source.slice(destructureStart, loadStart)
			.split('\n').map((line) => line.trim().replace(/,$/, ''))
			.filter((line) => line && !line.startsWith('//') && line !== 'const [');
		const loads = source.slice(loadStart, source.indexOf(']);', loadStart))
			.split('\n').map((line) => (/loadImage\((\w+)\)/.exec(line.trim()) ?? [])[1]).filter(Boolean);
		const ALIASES = { spawnerUrl: 'demonSpawner', ripperUrl: 'ripperDemon', itemAtlasUrl: 'items', uiIconsJavaUrl: 'uiIconsSpd338' };
		assert.equal(names.length, loads.length, 'images.ts texture lists are the same length');
		names.forEach((name, index) => {
			const url = loads[index];
			const expected = ALIASES[url] ?? url.replace(/Url$/, '');
			assert.equal(name, expected, `images.ts texture ${index} is ${name}, loaded from ${url}`);
		});
	}
	assert.deepEqual(tableRows('specialItemInventoryRules', 'sourceClass'), [
		//The seventeen trinkets in `Generator.java`'s deck order, then their catalyst (`items/trinkets`, tag `v3.3.8`).
		'RatSkull', 'ParchmentScrap', 'PetrifiedSeed', 'ExoticCrystals', 'MossyClump', 'DimensionalSundial', 'ThirteenLeafClover',
		'TrapMechanism', 'MimicTooth', 'WondrousResin', 'EyeOfNewt', 'SaltCube', 'VialOfBlood', 'ShardOfOblivion', 'ChaoticCenser',
		'FerretTuft', 'CrackedSpyglass', 'TrinketCatalyst',
		'Bomb', 'DoubleBomb', 'CorpseDust', 'CeremonialCandle', 'Embers', 'Ankh', 'Stylus',
		'BrokenSeal', 'Honeypot', 'ShatteredPot', 'Alchemize', 'Bag', 'SandBag', 'Torch', 'EscapeCrystal',
	], 'special inventory identities stay authored in MWL');
	// ringModifiers.ts derives RING_DEFS from rings.mwl's authored add: level/multiply: BASE^level
	// effects rather than hand-copying their numbers - this pins the resulting formulas to the
	// exact values every ring's Java citation names, so a future rings.mwl edit that silently
	// changes a base, or renames an apply_to the lookup depends on, fails loudly here instead of
	// only at runtime. Caught a real bug during that refactor: ringHaste's effect is authored as
	// apply_to: "haste", not speed (this port's own internal stat name for the same ring).
	const { RING_DEFS } = require('./items/ringModifiers.js');
	const ringPower = (key, base) => { for (const level of [0, 1, 3, 7]) assert.equal(RING_DEFS[key].at(level), Math.pow(base, level), `${key} at level ${level}`); };
	ringPower('accuracy', 1.3);
	ringPower('evasion', 1.125);
	ringPower('haste', 1.175);
	ringPower('energy', 1.175);
	ringPower('wealth', 1.2);
	ringPower('arcana', 1.175);
	ringPower('elements', 0.825);
	ringPower('furor', 1.09051);
	for (const key of ['might', 'force', 'sharpshooting']) {
		for (const level of [0, 1, 3, 7]) assert.equal(RING_DEFS[key].at(level), level, `${key} at level ${level}`);
	}
	// itemKinds.ts/generatedItems.ts read weapon/armor tiers from catalog.ts's MWL-sourced
	// WEAPON_TIER_BY_CLASS/ARMOR_TIER_BY_CLASS rather than each hand-typing its own copy of the
	// same 31+5 class-to-tier assignments (three independent copies existed before this pass).
	const { WEAPON_TIER_BY_CLASS, ARMOR_TIER_BY_CLASS } = require('./items/catalog.js');
	const expectedWeaponTiers = {
		wornshortsword: 1, magesstaff: 1, dagger: 1, gloves: 1, rapier: 1, cudgel: 1,
		shortsword: 2, handaxe: 2, spear: 2, quarterstaff: 2, dirk: 2, sickle: 2,
		sword: 3, mace: 3, scimitar: 3, roundshield: 3, sai: 3, whip: 3,
		longsword: 4, battleaxe: 4, flail: 4, runicblade: 4, assassinsblade: 4, crossbow: 4, katana: 4,
		greatsword: 5, warhammer: 5, glaive: 5, greataxe: 5, greatshield: 5, gauntlet: 5, warscythe: 5,
	};
	for (const [id, tier] of Object.entries(expectedWeaponTiers)) assert.equal(WEAPON_TIER_BY_CLASS[id], tier, `weapon ${id}`);
	// The same index's *name* half, which is what a minted payload id needs: one id (`weaponReward`,
	// `armorReward`, the ammo `stone`) covers every class, and its own node's name key is generic, so
	// before this resolution every generated weapon read as "quest weapon", a carried wand as the
	// *wielded* one, and a stack of throwing knives as a stack of stones.
	const { ARMOR_NAME_BY_CLASS, WEAPON_NAME_BY_CLASS } = require('./items/catalog.js');
	assert.equal(WEAPON_NAME_BY_CLASS.shortsword, 'items.weapon.melee.shortsword.name');
	assert.equal(WEAPON_NAME_BY_CLASS.handaxe, 'items.weapon.melee.handaxe.name');
	assert.equal(ARMOR_NAME_BY_CLASS.leatherarmor, 'items.armor.leatherarmor.name');
	// (a *wand*'s name resolves through `WAND_KEYS` by class instead - see `itemDisplayName` -
	// because a wand's authored node and its Java class are spelled differently: `wand_wandfirebolt_t1`
	// carries `items.wands.wandoffireblast.name`.)
	assert.equal(WEAPON_NAME_BY_CLASS.wornshortsword, 'items.weapon.melee.wornshortsword.name');
	assert.equal(WEAPON_NAME_BY_CLASS.nonexistentclass, undefined, 'an unknown class has no name key');
	assert.equal(Object.keys(WEAPON_TIER_BY_CLASS).length, Object.keys(expectedWeaponTiers).length, 'weapon tier count');
	const expectedArmorTiers = { clotharmor: 1, leatherarmor: 2, mailarmor: 3, scalearmor: 4, platearmor: 5 };
	for (const [id, tier] of Object.entries(expectedArmorTiers)) assert.equal(ARMOR_TIER_BY_CLASS[id], tier, `armor ${id}`);
	assert.equal(Object.keys(ARMOR_TIER_BY_CLASS).length, Object.keys(expectedArmorTiers).length, 'armor tier count');
// `ClassArmor`'s six per-class subclasses (`ClassArmor.java`, plus tag-`v3.3.8`'s `ClericArmor`):
// the crown/rat-king transform swaps the worn id to the hero's own, so every one needs a
// catalogue id here and armor treatment in the flows that switch on armor ids.
const { CLASS_ARMOR_ID_BY_CLASS, isClassArmorId } = require('./items/catalog.js');
assert.deepEqual(CLASS_ARMOR_ID_BY_CLASS, {
	warrior: 'warriorarmor', mage: 'magearmor', rogue: 'roguearmor',
	huntress: 'huntressarmor', duelist: 'duelistarmor', cleric: 'clericarmor',
});
for (const id of Object.values(CLASS_ARMOR_ID_BY_CLASS)) assert.ok(isClassArmorId(id), `${id} is class armor`);
for (const id of ['clothArmor', 'platearmor', 'armorReward', 'armor']) assert.ok(!isClassArmorId(id), `${id} is not class armor`);
// A swapped-out class armor hardens like any armor (`isBlacksmithGear`); the upgrade/reforge
// pickers take it through the shared `isUpgradableItem` predicate, which needs no id list.
const { isBlacksmithGear } = require('./items/blacksmith.js');
for (const id of Object.values(CLASS_ARMOR_ID_BY_CLASS)) assert.ok(isBlacksmithGear({ id, quantity: 1 }), `${id} hardens`);
	// `Generator.java`'s static deck tables (v2.1.4 baseline, except potion/scroll
	// starting weights updated to the target v3.3.8 two-deck system): every tier/category's class order and starting weights are authored data, so
	// a typo'd class or weight would compile clean and only surface as wrong loot at runtime -
	// the same silent-failure shape the loot-kind validators in tools/compile-mwl.mjs close at
	// compile time. This pins all seventeen decks to Java's values so MWL drift fails loudly
	// here instead. Class order matters as much as the weights: `Random.chances()` resolves a
	// draw to an index, and the index maps to a class.
	const { MWL_TRAIT_NODES, MWL_TABLE_ROWS } = require('./mwlContent.js');
	const mwlDeck = (id) => {
		const deck = MWL_TRAIT_NODES.find((node) => node.attributes?.id === id);
		assert.ok(deck, `MWL generator deck is present: ${id}`);
		const value = (key) => {
			const effect = deck.children.find((child) => child.tag === 'effect' && child.attributes?.apply_to === key);
			assert.ok(effect?.attributes?.set !== undefined, `MWL generator deck ${id} carries ${key}`);
			return String(effect.attributes.set);
		};
		return {
			classes: value('classes').split(',').map((entry) => entry.trim()).filter(Boolean),
			probs: value('default_probs').split(',').map(Number),
		};
	};
	const EXPECTED_GENERATOR_DECKS = {
		weaponDeckT1: { classes: ['WornShortsword', 'MagesStaff', 'Dagger', 'Gloves', 'Rapier', 'Cudgel'], probs: [2, 0, 2, 2, 2, 2] },
		weaponDeckT2: { classes: ['Shortsword', 'HandAxe', 'Spear', 'Quarterstaff', 'Dirk', 'Sickle'], probs: [2, 2, 2, 2, 2, 2] },
		// Deliberate divergence (see PORT_COVERAGE.md's Generator row and src/items/generator.ts):
		// Java's static init has `WEP_T3.probs = WEP_T1.defaultProbs.clone()` at every tag checked
		// (v2.1.4 through v3.3.8), so tier 3's live deck copies tier 1 instead of its own
		// table. The port authors tier 3's own six weights instead - which is what upstream's
		// real 4.0.0-beta does too (`WEP_T3.probs = WEP_T3.defaultProbs.clone()`). On current Java (six tier-1
		// weights) only Mace at index 1 is observably affected; the five-weight v2.1.4 table
		// additionally stranded Whip past the end of the cloned array.
		weaponDeckT3: { classes: ['Sword', 'Mace', 'Scimitar', 'RoundShield', 'Sai', 'Whip'], probs: [2, 2, 2, 2, 2, 2] },
		weaponDeckT4: { classes: ['Longsword', 'BattleAxe', 'Flail', 'RunicBlade', 'AssassinsBlade', 'Crossbow', 'Katana'], probs: [2, 2, 2, 2, 2, 2, 2] },
		weaponDeckT5: { classes: ['Greatsword', 'WarHammer', 'Glaive', 'Greataxe', 'Greatshield', 'Gauntlet', 'WarScythe'], probs: [2, 2, 2, 2, 2, 2, 2] },
		missileDeckT1: { classes: ['ThrowingStone', 'ThrowingKnife', 'ThrowingSpike'], probs: [3, 3, 3] },
		missileDeckT2: { classes: ['FishingSpear', 'ThrowingClub', 'Shuriken'], probs: [3, 3, 3] },
		missileDeckT3: { classes: ['ThrowingSpear', 'Kunai', 'Bolas'], probs: [3, 3, 3] },
		missileDeckT4: { classes: ['Javelin', 'Tomahawk', 'HeavyBoomerang'], probs: [3, 3, 3] },
		missileDeckT5: { classes: ['Trident', 'ThrowingHammer', 'ForceCube'], probs: [3, 3, 3] },
		potionDeck: { classes: ['PotionOfStrength', 'PotionOfHealing', 'PotionOfMindVision', 'PotionOfFrost', 'PotionOfLiquidFlame', 'PotionOfToxicGas', 'PotionOfHaste', 'PotionOfInvisibility', 'PotionOfLevitation', 'PotionOfParalyticGas', 'PotionOfPurity', 'PotionOfExperience'], probs: [0, 3, 2, 1, 2, 1, 1, 1, 1, 1, 1, 1] },
		scrollDeck: { classes: ['ScrollOfUpgrade', 'ScrollOfIdentify', 'ScrollOfRemoveCurse', 'ScrollOfMirrorImage', 'ScrollOfRecharging', 'ScrollOfTeleportation', 'ScrollOfLullaby', 'ScrollOfMagicMapping', 'ScrollOfRage', 'ScrollOfRetribution', 'ScrollOfTerror', 'ScrollOfTransmutation'], probs: [0, 3, 2, 1, 2, 1, 1, 1, 1, 1, 1, 1] },
		// Java v2.1.4 names StoneOfDisarming at index 2; the port authors StoneOfDetectMagic
		// there instead (that class does not exist in real SPD - see the runestone row - so the
		// implemented detect-magic stone would otherwise be unreachable through floor generation).
		runestoneDeck: { classes: ['StoneOfEnchantment', 'StoneOfIntuition', 'StoneOfDetectMagic', 'StoneOfFlock', 'StoneOfShock', 'StoneOfBlink', 'StoneOfDeepSleep', 'StoneOfClairvoyance', 'StoneOfAggression', 'StoneOfBlast', 'StoneOfFear', 'StoneOfAugmentation'], probs: [0, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 0] },
		// MWL spells seeds lowercase; Java names the same twelve in the same order as
		// Rotberry.Seed (quest item, weight 0) through Starflower.Seed.
		seedDeck: { classes: ['rotberry', 'sungrass', 'fadeleaf', 'icecap', 'firebloom', 'sorrowmoss', 'swiftthistle', 'blindweed', 'stormvine', 'earthroot', 'mageroyal', 'starflower'], probs: [0, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 1] },
		wandGeneratorDeck: { classes: ['WandOfMagicMissile', 'WandOfLightning', 'WandOfDisintegration', 'WandOfFireblast', 'WandOfCorrosion', 'WandOfBlastWave', 'WandOfLivingEarth', 'WandOfFrost', 'WandOfPrismaticLight', 'WandOfWarding', 'WandOfTransfusion', 'WandOfCorruption', 'WandOfRegrowth'], probs: [3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3] },
		ringGeneratorDeck: { classes: ['RingOfAccuracy', 'RingOfArcana', 'RingOfElements', 'RingOfEnergy', 'RingOfEvasion', 'RingOfForce', 'RingOfFuror', 'RingOfHaste', 'RingOfMight', 'RingOfSharpshooting', 'RingOfTenacity', 'RingOfWealth'], probs: [3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3] },
		artifactGeneratorDeck: { classes: ['AlchemistsToolkit', 'ChaliceOfBlood', 'CloakOfShadows', 'DriedRose', 'EtherealChains', 'HornOfPlenty', 'MasterThievesArmband', 'SandalsOfNature', 'SkeletonKey', 'TalismanOfForesight', 'TimekeepersHourglass', 'UnstableSpellbook'], probs: [1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
		foodGeneratorDeck: { classes: ['Food', 'Pasty', 'MysteryMeat'], probs: [4, 1, 0] },
		armorGeneratorDeck: { classes: ['ClothArmor', 'LeatherArmor', 'MailArmor', 'ScaleArmor', 'PlateArmor', 'WarriorArmor', 'MageArmor', 'RogueArmor', 'HuntressArmor', 'DuelistArmor'], probs: [1, 1, 1, 1, 1, 0, 0, 0, 0, 0] },
	};
	for (const [id, expected] of Object.entries(EXPECTED_GENERATOR_DECKS)) {
		const deck = mwlDeck(id);
		assert.deepEqual(deck.classes.map((entry) => entry.toLowerCase()), expected.classes.map((entry) => entry.toLowerCase()), `${id} class order matches Generator.java`);
		assert.deepEqual(deck.probs, expected.probs, `${id} starting weights match Generator.java`);
	}
	// `Generator.floorSetTierProbs` (Generator.java, tag `v2.1.4`): the depth-bracket tier roll
	// `randomWeapon`/`randomArmor`/`randomMissile` make before touching a tier deck.
	assert.deepEqual(
		MWL_TABLE_ROWS('floorSetTierProbs').map((row) => (Array.isArray(row.chances) ? row.chances.map(Number) : [])),
	 [[0, 75, 20, 4, 1], [0, 25, 50, 20, 5], [0, 0, 40, 50, 10], [0, 0, 20, 40, 40], [0, 0, 0, 20, 80]],
		'floorSetTierProbs matches Generator.java',
	);
	// `Weapon.Enchantment`/`Armor.Glyph` pool shapes (Weapon.java/Armor.java, tag `v2.1.4`):
	// identical `{50,40,10}` rarity splits over 4-common/6-uncommon/3-rare pools with 8 curses
	// each. Only the lengths reach the level stream (`Random.chances` + `Random.element`), which
	// is why the authored pools are pinned by size here and by membership in affix-rules.mwl.
	const mwlTraitSet = (id, key) => {
		const trait = MWL_TRAIT_NODES.find((node) => node.attributes?.id === id);
		assert.ok(trait, `MWL generator rule is present: ${id}`);
		const effect = trait.children.find((child) => child.tag === 'effect' && child.attributes?.apply_to === key);
		assert.ok(effect?.attributes?.set !== undefined, `MWL generator rule ${id} carries ${key}`);
		return String(effect.attributes.set).split(',').map((entry) => entry.trim()).filter(Boolean);
	};
	assert.deepEqual(mwlTraitSet('affixPools', 'type_chances').map(Number), [50, 40, 10], 'enchant/glyph rarity split matches Weapon.java/Armor.java');
	assert.deepEqual(mwlTraitSet('affixPools', 'pool_sizes').map(Number), [4, 6, 3], 'enchant/glyph pool sizes match Weapon.java/Armor.java');
	assert.equal(Number(mwlTraitSet('affixPools', 'curse_pool_size')[0]), 8, 'curse pool size matches Weapon.java/Armor.java');
	// `Ghost.Quest.spawn` (Ghost.java, tag `v2.1.4`): fixed 50/30/15/5 tier weights for tiers
	// 2-5, shared by the armor switch and the weapon-tier roll.
	assert.deepEqual(mwlTraitSet('ghostQuestReward', 'tier_weights').map(Number), [0, 0, 10, 6, 3, 1], 'ghost reward tier weights match Ghost.java');
	assert.deepEqual(mwlTraitSet('ghostQuestReward', 'armor_classes'), ['ClothArmor', 'LeatherArmor', 'MailArmor', 'ScaleArmor', 'PlateArmor'], 'ghost reward armor classes match Ghost.java');
	// `ArmoredBrute.createLoot()` (ArmoredBrute.java, tag `v3.3.8`): 1-in-4 PlateArmor,
	// else ScaleArmor, each `.random()`ed (+0 at 3/4, +1 at 4/20, +2 at 1/20; 30%
	// cursed; 15% inscribed) on the kill-time stream. Scripted RNG doubles pin the
	// branches without touching any live stream.
	const { bruteLootArmor } = require('./items/generator.js');
	const plate = bruteLootArmor({ int: () => 0, float: () => 0, weighted: () => 0 });
	assert.equal(plate.cls, 'PlateArmor', 'Int(4)==0 deals plate');
	assert.equal(plate.level, 2, 'Int(4)+Int(5) zeroes upgrade twice');
	assert.equal(plate.cursed, true, 'effectRoll 0 curses');
	assert.equal(plate.quantity, 1, 'single armor piece');
	const scale = bruteLootArmor({ int: () => 3, float: () => 0.5, weighted: () => 0 });
	assert.equal(scale.cls, 'ScaleArmor', 'anything else deals scale');
	assert.equal(scale.level, 0, 'no upgrade without the Int(4) hit');
	assert.equal(scale.cursed, false, 'effectRoll 0.5 is clean');
	assert.equal(scale.hasGoodEnchant, false, 'effectRoll 0.5 inscribes nothing');
	const glyph = bruteLootArmor({ int: () => 3, float: () => 0.9, weighted: () => 1 });
	assert.equal(glyph.hasGoodEnchant, true, 'effectRoll past 0.85 inscribes');
	assert.equal(glyph.cursed, false, 'inscribed is not cursed');
	// Hero shared stats (Hero.java, tag `v3.3.8`): HT 20, STR 10 (`STARTING_STR`), attackSkill 10,
	// defenseSkill 5, and the level-up `updateHT` (+5) with `attackSkill++`/`defenseSkill++`.
	// Base evasion equals the starting defense skill (`Hero.evasion()` builds on defenseSkill);
	// heroes start with no gold.
	const { MWL_MONSTERS, MWL_MONSTER_DEPTH_STATS, MWL_HERO_BASE_STATS, MWL_HERO_LEVEL_GROWTH, MWL_MONSTER_NODES } = require('./mwlContent.js');
	// Monster display names are authored on the nodes (`name` message key) with `MOB_KEYS`
	// derived in `spdKeys.ts` - including the two kinds that had no key at all (larva,
	// armoredStatue) and rendered as bare ids. Resolution itself is gated by `i18n:verify`.
	assert.equal(MWL_MONSTER_NODES.length, 82, 'monster roster size');
	for (const node of MWL_MONSTER_NODES) assert.ok(node.attributes?.name, `monster has a display-name key: ${node.attributes?.id}`);
	assert.equal(MWL_MONSTER_NODES.find((node) => node.attributes?.id === 'larva')?.attributes?.name, 'actors.mobs.yogdzewa$larva.name', 'larva name key');
	assert.equal(MWL_MONSTER_NODES.find((node) => node.attributes?.id === 'armoredStatue')?.attributes?.name, 'actors.mobs.armoredstatue.name', 'armoredStatue name key');
	assert.deepEqual(MWL_HERO_BASE_STATS, { hp: 20, maxHp: 20, strength: 10, attackSkill: 10, defenseSkill: 5, baseEvasion: 5, baseGold: 0 }, 'hero base stats match Hero.java');
	assert.deepEqual(MWL_HERO_LEVEL_GROWTH, { hpPerLevel: 5, attackSkillPerLevel: 1, defenseSkillPerLevel: 1 }, 'hero level growth matches Hero.java');
	// Monster base stats (actors/mobs/*.java, tag `v3.3.8`): every authored row below was checked
	// field-by-field against its Java class on 2026-09-15, resolving `extends` chains (variants
	// inherit everything their file does not override) and `Mob`/`Char` defaults (EXP 1,
	// maxLvl 29, no drRoll override means 0-0). That audit fixed nine real errors in the same
	// pass (skeleton/necroSkeleton armor, armoredBrute armor, fetidRat armor, albino HP, and the
	// King/Yog/fists' experience gate - see PORT_COVERAGE.md's new row), so this pins the fixed
	// values rather than merely restating the file. Format per mob:
	// [hp, accuracy, evasion, dmgMin, dmgMax, armorMin, armorMax, exp, maxLvl].
	const EXPECTED_MONSTER_STATS = {
		rat: [8, 8, 2, 1, 4, 0, 1, 1, 5],
		snake: [4, 10, 25, 1, 4, 0, 0, 2, 7],
		gnoll: [12, 10, 4, 1, 6, 0, 2, 2, 8],
		swarm: [50, 10, 5, 1, 4, 0, 0, 3, 9],
		crab: [15, 12, 5, 1, 7, 0, 4, 4, 9],
		slime: [20, 12, 5, 2, 5, 0, 0, 4, 9],
		goo: [100, 10, 8, 1, 8, 0, 2, 10, 29],
		skeleton: [25, 12, 9, 2, 10, 0, 5, 5, 10],
		thief: [20, 12, 12, 1, 10, 0, 3, 5, 11],
		bandit: [20, 12, 12, 1, 10, 0, 3, 5, 11],
		dm100: [20, 11, 8, 2, 8, 0, 4, 6, 13],
		guard: [40, 12, 10, 4, 12, 0, 7, 7, 14],
		necroSkeleton: [20, 12, 9, 2, 10, 0, 5, 0, -5],
		tengu: [200, 10, 15, 6, 12, 0, 5, 20, 29],
		fetidRat: [20, 12, 5, 1, 4, 0, 3, 4, 5],
		gnollTrickster: [20, 16, 5, 1, 6, 0, 2, 5, 8],
		greatCrab: [25, 12, 0, 1, 7, 0, 4, 6, 9],
		bat: [30, 16, 15, 5, 18, 0, 4, 7, 15],
		brute: [40, 20, 15, 5, 25, 0, 8, 8, 16],
		armoredBrute: [40, 20, 15, 5, 25, 4, 12, 8, 16],
		shaman: [35, 18, 15, 5, 10, 0, 6, 8, 16],
		spinner: [50, 22, 17, 10, 20, 0, 6, 9, 17],
		dm200: [80, 20, 12, 10, 25, 0, 8, 9, 17],
		dm201: [120, 20, 12, 15, 25, 0, 8, 9, 17],
		dm300: [300, 20, 15, 15, 25, 0, 10, 30, 29],
		ghoul: [45, 24, 20, 16, 22, 0, 4, 5, 20],
		elemental: [60, 25, 20, 20, 25, 0, 5, 10, 20],
		// The summoned-ally branch numbers (`attackSkill` 15, damage 10-12 when the ally flag is
		// set) with the newborn's own evasion-12 override (Elemental.java) - see PORT_COVERAGE.md's
		// wandmaker row, which walks the whole ritual kit.
		newbornElemental: [60, 15, 12, 10, 12, 0, 5, 10, 20],
		warlock: [70, 25, 18, 12, 18, 0, 8, 11, 21],
		monk: [70, 30, 30, 12, 25, 0, 2, 11, 21],
		senior: [70, 30, 30, 16, 25, 0, 2, 11, 21],
		golem: [120, 28, 15, 25, 30, 0, 12, 12, 22],
		succubus: [80, 40, 25, 25, 30, 0, 10, 12, 25],
		eye: [100, 30, 20, 20, 30, 0, 10, 13, 26],
		scorpio: [110, 36, 24, 30, 40, 0, 16, 14, 27],
		acidic: [110, 36, 24, 30, 40, 0, 16, 14, 27],
		// `maxLvl = -2` (DwarfKing.java): through `exp = hero.lvl <= maxLvl ? EXP : 0` the King
		// grants no experience - the authored 29 used to pay 40 EXP per kill.
		king: [300, 26, 22, 15, 25, 0, 10, 40, -2],
		// HP 400 is the port's deliberate balance scaling (Java: flat 1000); accuracy keeps
		// Java's INFINITE_ACCURACY, and the melee line plus the -2 experience gate are Java's own
		// (the beam uses its own 30-50/20-30 constants, never this row).
		yog: [400, 1000000, 12, 15, 25, 0, 4, 50, -2],
		// Template row only (`summonFist` overwrites every number with Java's verbatim line -
		// HP 300, acc 36, eva 20, dmg 18-36, armor 0-15, EXP 25 - and only the abilities differ
		// per subclass). The -2 experience gate is Java's own (fists grant nothing), and the 25
		// mirrors Java's EXP number, corrected 2026-09-19 (the old 10 matched no Java value).
		yogFist: [60, 20, 10, 6, 12, 0, 5, 25, -2],
		larva: [20, 30, 12, 15, 25, 0, 4, 5, -2],
		// Never attacks in either version, so damage is the port's no-melee modeling (Char's own
		// default would be 1); everything else is Java's, including the 0-12 armor roll.
		demonSpawner: [120, 0, 0, 0, 0, 0, 12, 15, 29],
		ripperDemon: [60, 30, 22, 15, 25, 0, 4, 9, -2],
		// Albino HP is v3.3.8's 12 (v2.1.4 had 15); everything else inherits Rat in both tags.
		albino: [12, 8, 2, 1, 4, 0, 1, 2, 5],
		causticSlime: [20, 12, 5, 2, 5, 0, 0, 4, 9],
		// Non-challenge HP (Java splits 80 challenged / 50 otherwise; this port has no
		// challenges); damage/exp never land - no melee path and maxLvl -2 zeroes experience.
		pylon: [50, 0, 0, 0, 0, 0, 0, 0, -2],
		// `Wraith.java` level-0 values (`HP = 1`, `EXP = 0`, `maxLvl = -2`, `10 + 0` accuracy,
		// `(10 + 0) * 5` evasion, `1 + 0/2 .. 2 + 0` damage); `DustWraith` inherits them all.
		wraith: [1, 10, 50, 1, 2, 0, 0, 0, -2],
		dustWraith: [1, 10, 50, 1, 2, 0, 0, 0, -2],
		rotHeart: [80, 0, 0, 0, 0, 0, 5, 4, 29],
		// `RotLasher.drRoll()` = `super.drRoll() + NormalIntRange(0, 8)` (RotLasher.java 116-119, same in v3.3.0/v3.3.8/4.0.0-beta/v4.0.0).
		// The tenth matrix's "no Java behind the old 8" was wrong; the parity kit's mob-data stage (tools/parity) read 0-8 out of the class.
		rotLasher: [80, 25, 0, 10, 20, 0, 8, 1, 29],
		// The GNOLL mine roster (`GnollGuard`/`GnollSapper`/`GnollGeomancer.java`, tag `v3.3.8`):
		// `HP`, `attackSkill()`, `defenseSkill`, adjacent `damageRoll()`, `drRoll()`'s added
		// 0-6, `EXP`, `maxLvl` (-2 on both minions; the geomancer keeps the Mob default 29).
		gnollGuard: [35, 20, 15, 6, 12, 0, 6, 7, -2],
		gnollSapper: [45, 18, 15, 1, 6, 0, 6, 10, -2],
		gnollGeomancer: [150, 20, 0, 3, 6, 0, 6, 20, 29],
		//`CrystalWisp`/`CrystalGuardian`/`CrystalSpire.java` (the spire keeps `Char`'s 0/0/1 defaults).
		crystalWisp: [30, 18, 16, 5, 10, 0, 5, 7, -2],
		crystalGuardian: [100, 20, 14, 10, 16, 0, 10, 10, -2],
		crystalSpire: [300, 0, 0, 1, 1, 0, 0, 20, 29],
	};
	const mwlMonsterById = new Map(MWL_MONSTERS.map((monster) => [String(monster.id), monster]));
	// `DM200`/`Golem` roll equipment at a real 0.2 base (`lootChance = 0.2f`), and `DM201`
	// inherits `DM200.lootChance()` wholesale - same 0.2 base, same shared `DM200_EQUIP`
	// counter (the counter sharing itself lives in `kill()`, next to the decay read).
	const lootByMonster = new Map(MWL_TABLE_ROWS('monsterLoot', 'monster').map((row) => [String(row.monster), row]));
	for (const [kind, chance] of [['dm200', 0.2], ['dm201', 0.2], ['golem', 0.2]]) {
		assert.equal(Number(lootByMonster.get(kind).chance), chance, kind + ' equipment base chance');
		assert.equal(String(lootByMonster.get(kind).kind), 'armor', kind + ' weapon-or-armor folds to armor');
	}
	//`Monk.lootChance` is 0.083f (`Monk.java`, tag `v3.3.8`), not the round 0.1 the
	//row carried (ACP #306).
	assert.equal(Number(lootByMonster.get('monk').chance), 0.083, 'monk food base chance');
	for (const [id, expected] of Object.entries(EXPECTED_MONSTER_STATS)) {
		const monster = mwlMonsterById.get(id);
		assert.ok(monster, `MWL monster is present: ${id}`);
		assert.deepEqual(
			[monster.hp, monster.accuracy, monster.evasion, monster.damage?.[0], monster.damage?.[1], monster.armor?.[0], monster.armor?.[1], monster.experience, monster.maxLevel],
			expected, `monster ${id} matches its Java stats`,
		);
	}
	// The still-unported mining-quest actors (37th matrix, `MONSTER_ANALYSIS_UNPORTED_QUEST_MOBS.md`;
	// Wisp/Guardian/Spire and the GNOLL trio are ported now, with their AI in
	// `scenes/dungeon/monsters/crystalMine.ts` and `gnollMine.ts`) spawn at weight 0
	// from quest rooms, so no MWL row may exist for the remaining fungal actors -
	// a half-added kind (stats without AI, sprites, or quest wiring) would be worse than
	// the documented absence. Same for the 38th matrix's (`MONSTER_ANALYSIS_RARE_SPAWNS.md`)
	// unported rare spawns: the mimic tiers,
	// and the quest-branch spinner (`MobSpawner`/`DelayedRockFall` are a respawn
	// actor and a buff, not monster ids, so they have no row to forbid).
	for (const id of ['fungalSentry', 'fungalCore',
		'goldenMimic', 'ebonyMimic', 'fungalSpinner']) {
		assert.equal(mwlMonsterById.get(id), undefined, `unported mob stays out of the MWL roster: ${id}`);
	}
	// The necromancer's authored accuracy/damage carry its ranged bolt (`Normal(2,10)` via
	// `zapHero`), not a melee line - Necromancer.java defines neither `attackSkill` nor
	// `damageRoll` (Char defaults would be 0/1). Everything else in both rows is Java's own.
	for (const id of ['necromancer', 'spectralNecromancer']) {
		const monster = mwlMonsterById.get(id);
		assert.ok(monster, `MWL monster is present: ${id}`);
		assert.deepEqual(
			[monster.hp, monster.evasion, monster.armor?.[0], monster.armor?.[1], monster.experience, monster.maxLevel],
			[40, 14, 0, 5, 7, 14], `monster ${id} matches its Java stats (accuracy/damage carry the zap)`,
		);
	}
	// Deliberately outside the pin, each with the row that documents it: quest/shop NPCs and the
	// Rat King use unkillable modeling (huge HP/evasion) for Java's untargetable/damage-immune
	// NPCs; wards/earthGuardians/sheep are scene-driven allies/summons with dynamic stats; the
	// sentry's accuracy runs through the depth rule below and its beam through scene code (see
	// PORT_COVERAGE.md's sentry row); depth-scaled mobs compose the base row's experience/level
	// cap with the formula rules pinned next.
	for (const id of ['ghost', 'wandmaker', 'shopkeeper', 'blacksmith', 'imp', 'ratKing', 'sheep', 'ward', 'earthGuardian', 'sentry', 'mimic', 'crystalMimic', 'piranha', 'bee', 'statue', 'armoredStatue']) {
		assert.ok(mwlMonsterById.get(id), `MWL special monster is present: ${id}`);
	}
	// Depth-scaled formulas (Mimic/Piranha/Bee/Statue/CrystalMimic, tag `v3.3.8`): coefficients of
	// the closed shapes in actor-rules.mwl - `HP = (1+level)*6`, `20+2*depth` accuracy,
	// `HT/10..HT/4` damage with `HT = (2+level)*4`, and the statue's generated-weapon terms
	// (accuracy `(9+depth)*factor`, armor `0..depth+defenseFactor`) folded to the fixed
	// coefficients the 2026-09-13 audit authored. [base, perDepth, divisor, floor] per field.
	const EXPECTED_DEPTH_RULES = {
		mimic: { hp: [6, 6], accuracy: [6, 1], evasion: [4, 1, 2], damageMin: [1, 1, 0, 0], damageMax: [2, 2, 0, 0], armorMin: [0, 0, 0], armorMax: [2, 1, 2] },
		crystalMimic: { hp: [6, 6], accuracy: [6, 1], evasion: [4, 1, 2], damageMin: [1, 1, 0, 0], damageMax: [2, 2, 0, 0], armorMin: [0, 0, 0], armorMax: [2, 1, 2] },
		piranha: { hp: [10, 5], accuracy: [20, 2], evasion: [10, 2, 0], damageMin: [0, 1, 0, 0], damageMax: [4, 2, 0, 0], armorMin: [0, 0, 0], armorMax: [0, 1, 0] },
		phantomPiranha: { hp: [10, 5], accuracy: [20, 2], evasion: [10, 2, 0], damageMin: [0, 1, 0, 0], damageMax: [4, 2, 0, 0], armorMin: [0, 0, 0], armorMax: [0, 1, 0] },
		bee: { hp: [8, 4], accuracy: [9, 1], evasion: [9, 1, 0], damageMin: [8, 4, 10, 1], damageMax: [8, 4, 4, 1], armorMin: [0, 0, 0], armorMax: [0, 0, 0] },
		statue: { hp: [15, 5], accuracy: [9, 1], evasion: [4, 1, 0], damageMin: [2, 0, 0, 0], damageMax: [8, 1, 0, 0], armorMin: [0, 0, 0], armorMax: [2, 1, 0] },
		armoredStatue: { hp: [30, 10], accuracy: [9, 1], evasion: [4, 1, 0], damageMin: [2, 0, 0, 0], damageMax: [8, 1, 0, 0], armorMin: [0, 0, 0], armorMax: [4, 1, 0] },
		sentry: { hp: [1, 0], accuracy: [20, 2], evasion: [1000000, 0, 0], damageMin: [0, 0, 0, 0], damageMax: [0, 0, 0, 0], armorMin: [0, 0, 0], armorMax: [0, 0, 0] },
	};
	for (const [id, expected] of Object.entries(EXPECTED_DEPTH_RULES)) {
		const rule = MWL_MONSTER_DEPTH_STATS[id];
		assert.ok(rule, `MWL depth rule is present: ${id}`);
		assert.deepEqual(
			{
				hp: [rule.hpBase, rule.hpPerDepth],
				accuracy: [rule.accuracyBase, rule.accuracyPerDepth],
				evasion: [rule.evasionBase, rule.evasionPerDepth, rule.evasionDivisor],
				damageMin: [rule.damageMinBase, rule.damageMinPerDepth, rule.damageMinDivisor, rule.damageMinFloor],
				damageMax: [rule.damageMaxBase, rule.damageMaxPerDepth, rule.damageMaxDivisor, rule.damageMaxFloor],
				armorMin: [rule.armorMinBase, rule.armorMinPerDepth, rule.armorMinDivisor],
				armorMax: [rule.armorMaxBase, rule.armorMaxPerDepth, rule.armorMaxDivisor],
			},
			expected, `depth rule ${id} matches its Java formula`,
		);
	}
	// Buff durations (buff-rules.mwl): durations with a Java `DURATION` constant match it
	// verbatim here (Bless/Hex 30, Daze 5, Chill/Frost 10, Drowsy 5, Weakness/Vulnerable 20,
	// Burning 8, Levitation 20, FeatherFall 50, Invisibility 20, Recharging 30, WellFed 450,
	// AdrenalineSurge
	// 200, MindVision 20, ToxicImbue 15 (50 * 0.3 from Sorrowmoss), BlobImmunity 10 (20 * 0.5 from Mageroyal), Terror 20, Amok 5 via ScrollOfRage, Aggression 20, Awareness 2, Haste
	// 20, Degrade 30, Ooze 20, Wayward 10, Charm 10, Light 250, Invulnerability 3, HazardAssistTracker 50,
	// SpectatorFreeze/DuelParticipant 10, EliminationMatchTracker 3, Cripple 10 (`Cripple.DURATION`; the explicit-4 sites pass their own duration at the call site) - all tag `v3.3.8`). The rest are the
	// HolyWeapon.HolyWepBuff/HolyWard.HolyArmBuff 50 are both classes' real DURATIONs;
	// Illuminated/WasIlluminatedTracker 9999 are the effectively-permanent stand-in
	// (duration-less Java buffs). All tag `v3.3.8`.
	// port's own documented conventions, not Java values: Momentum's 9999 is only a no-clock
	// sentinel for scene-owned stack/run/cooldown counters (the buff UI reads those counters);
	// paralysis 10 / roots 5 each are the real `Paralysis.DURATION` / `Roots.DURATION` (R013 duration parity); previously
	// equal a real Java application site (see PORT_COVERAGE.md's BUFF_DURATION row), poison 6
	// and bleeding 0 have no Java DURATION to match, magicalSleep 0 lasts until woken,
	// fury/berserk/cloak/focus/monkEnergy 9999 are state markers, combo 5 is Combo.comboTime, frostImbue/fireImbue 15 (each imbue's class DURATION 50, granted at 0.3 by its plant) and lethalHasteCooldown 100
	// are port-side cooldowns (see simulation/buffs.ts). Two more differ from their Java
	// `affect()` argument for the same reason cripple/paralysis/roots do - a real Java
	// application site, adjusted to this port's decrement-before-read tick order: feintConfusion
	// 2 (Java applies `FeintConfusion` for 1 turn; the port's `advanceBuffs` decrements before
	// the skip-turn gate reads it) and counterAbility 3 (`Talent.CounterAbilityTacker`'s own 3),
	// both authored in buff-rules.mwl with their citations. Pinning the whole table so drift fails.
	const buffRows = MWL_TABLE_ROWS('buffDurations', 'buff');
	assert.deepEqual(
		Object.fromEntries(buffRows.map((row) => [String(row.buff), Number(row.duration)])),
		{
			bless: 30, hex: 30, daze: 5, blindness: 10, monkEnergy: 9999, combo: 5, vertigo: 10, chill: 10, frost: 10, drowsy: 5, magicalSleep: 0, fury: 9999,
			berserk: 9999, doom: 9999, weakness: 20, vulnerable: 20, burning: 8, poison: 6, bleeding: 0, cripple: 10,
			paralysis: 10, roots: 5, levitation: 20, featherFall: 50, invisibility: 20, cloak: 9999, timeStasis: 100,
			focus: 9999, recharging: 30, artifactRecharge: 30, wellFed: 450, frostImbue: 15, fireImbue: 15, toxicImbue: 15, blobImmunity: 10, adrenalineSurge: 200, mindvision: 20,
			terror: 20, amok: 5, aggression: 20, awareness: 2, haste: 20, stamina: 100, magicalSight: 50, foresight: 400, magicImmune: 20, challengeArena: 100, dread: 20, degrade: 30, ooze: 20,
		wayward: 10, soulmark: 10, charm: 10, lethalHasteCooldown: 100, light: 250, invulnerability: 3,
			feintConfusion: 2, counterAbility: 3, hazardAssist: 50,
			spectatorFreeze: 10, duelParticipant: 10, eliminationMatch: 3, luckyTracker: 9999,
			prismaticGuard: 9999, holyWeapon: 50, holyWard: 50, powerOfMany: 100, illuminated: 9999, wasIlluminated: 9999,
			satiatedSpells: 9999, shieldOfLight: 5, divineSense: 50, recallUsed: 10,
			sunrayUsed: 9999, sunrayRecent: 4, cleanseImmunity: 5,
			scrollEmpower: 9999, rejuvenatingStepsCooldown: 10, rejuvenatingStepsFurrow: 9999,
			burningActed: 9999, oozeActed: 9999, beamingRayBoost: 10, lifeLink: 10, lifeLinkSpellBuff: 10, stasisBuff: 60, hourglassStasis: 10,
			//`HolyLance.LanceCooldown` 30, `AuraOfProtection.AuraBuff.DURATION` 20 and
			//`GuidingLight.GuidingLightPriestCooldown` 50 are all real Java `FlavourBuff`
			//DURATIONs; `Smite.SmiteTracker` 1 only satisfies the table's shape (a
			//duration-less marker, like `sunrayUsed`). `lightWallActive` is port-only (no
			//Java DURATION - stated at `resolveWallOfLight`), tracking the 20-turn
			//`WallOfLight` terrain clock it stands in for.
			lanceCooldown: 30, auraProtection: 20, smiteTracker: 1, guidingPriestCooldown: 50, searingLightCooldown: 20,
			lightWallActive: 20, momentum: 9999,
		},
		'buff durations match the authored table',
	);
	// The shop shelf: `ShopRoom.generateItems()` is now a real generator (see
	// `src/items/shopStock.ts`), so what is checked here is its *decisions* - the tier-matched
	// weapon and missile, the fixed catalogue, the randomised slots and the rare roll - with the
	// draws injected rather than taken off the live stream.
	{
		const { planShopStock, shopSandBags } = require('./items/shopStock');
		/** A scripted `ShopStockSources`: the RNG queue is consumed in call order (so each draw can
		 *  be aimed), and the category/draw sources are fakes that echo back an identifiable marker
		 *  so assertions can tell which category or draw kind produced a given plan entry. */
		const scripted = (ints) => {
			const queue = [...ints];
			const rng = {
				int: () => (queue.length ? queue.shift() : 0),
				intRange: (min) => min,
				long: () => 1,
				pushGenerator: () => {},
				popGenerator: () => {},
			};
			return {
				rng,
				weaponTier: (tier) => ({ cat: 2, tier }),
				missileTier: (tier) => ({ cat: 3, tier }),
				potion: { cat: 4 },
				scroll: { cat: 5 },
				seed: { cat: 8 },
				wand: { cat: 6 },
				ring: { cat: 7 },
				randomCategory: (deck) => ({ cls: `deck-${deck.cat}`, cat: deck.cat, level: 0 }),
				randomUsingDefaults: (deck) => ({ cls: `deck-${deck.cat}`, cat: deck.cat, level: 0 }),
				randomArtifact: () => null,
			};
		};
		const ids = (plans) => plans.map((p) => (p.kind === 'item' ? p.id : p.kind === 'sandBag' ? 'sandBag' : p.kind === 'tippedDart' ? `tippedDart:${p.seedClass}` : p.generated.cls));
		// `rng.int()` draws happen in this order inside `planShopStock`: the two potion-or-scroll
		// loop picks, the bomb-slot `Random.Int(4)`, the rare-slot `Random.Int(10)`, then the
		// post-shuffle draws (which the mock resolves to 0 once the queue is spent - a deterministic
		// reorder, not a functional draw, so it doesn't affect which items ended up on the shelf).
		// Every one of Java's fixed entries is on the shelf at depth 6, plus the tier-matched pair.
		const six = planShopStock(6, null, scripted([0, 0, 0, 0]));
		const sixIds = ids(six);
		for (const fixed of ['potionHealing', 'scrollIdentify', 'scrollCleanse', 'scrollMapping',
			'alchemize', 'smallRation', 'stoneOfAugmentation']) {
			assert.ok(sixIds.includes(fixed), `depth 6 stocks ${fixed}`);
		}
		assert.equal(six.filter((p) => p.kind === 'item' && p.id === 'smallRation').length, 2, 'two SmallRations');
		assert.ok(six.some((p) => p.kind === 'item' && p.id === 'armorReward' && p.tier === 2), 'depth 6 stocks tier-2 armor');
		assert.ok(six.some((p) => p.kind === 'generated' && p.generated.cat === 2), 'the weapon draw is on the shelf');
		assert.ok(six.some((p) => p.kind === 'tippedDart' && p.quantity === 2), 'a stack of two tipped darts is on the shelf');
		// The rare slot is `Random.Int(10)`: a stylus on 7 of 10, and the three 1-in-10s. The bomb
		// slot's own draw (index 2) is set to 0/bomb here since it isn't what's under test.
		assert.ok(ids(planShopStock(6, null, scripted([0, 0, 0, 7]))).includes('stylus'), 'rare roll 7 -> stylus');
		// The Bomb slot is `Random.Int(4)` over Bomb/DoubleBomb/DoubleBomb/Honeypot.
		assert.ok(ids(planShopStock(6, null, scripted([0, 0, 0, 0]))).includes('bomb'), 'bomb roll 0 -> bomb');
		assert.ok(ids(planShopStock(6, null, scripted([0, 0, 1, 0]))).includes('doubleBomb'), 'bomb roll 1 -> doubleBomb');
		assert.ok(ids(planShopStock(6, null, scripted([0, 0, 3, 0]))).includes('honeypot'), 'bomb roll 3 -> honeypot');
		// Alchemize is `Random.IntRange(2, 3)`.
		assert.ok(six.some((p) => p.kind === 'item' && p.id === 'alchemize' && p.quantity >= 2 && p.quantity <= 3));
				// Deeper shops stock the next tier up. The TippedDart stack, the depth-20/21 torches,
		// the Ankh and now the `ChooseBag` pick are all stocked - no Java entry is absent.
		// The torches are three separate one-unit identified heaps, Java's own `ShopRoom`
		// depth-20/21 branch, at the real `Torch.value()` unit price of 8.
		assert.ok(planShopStock(16, null, scripted([0, 0, 0, 0])).some((p) => p.kind === 'item' && p.id === 'armorReward' && p.tier === 4));
		assert.ok(planShopStock(21, null, scripted([0, 0, 0, 0])).some((p) => p.kind === 'item' && p.id === 'armorReward' && p.tier === 5));
		const torchesAt = (depth) => planShopStock(depth, null, scripted([0, 0, 0, 0]))
			.filter((p) => p.kind === 'item' && p.id === 'torch');
		for (const depth of [6, 11, 16]) assert.equal(torchesAt(depth).length, 0, `no torches on a depth-${depth} shelf`);
		for (const depth of [20, 21]) {
			const torches = torchesAt(depth);
			assert.equal(torches.length, 3, `three torches on a depth-${depth} shelf`);
			for (const torch of torches) assert.deepEqual([torch.quantity, torch.identify], [1, true], 'each torch is its own identified heap');
		}
		assert.equal(require('./items/shopPricing.js').itemValue('torch', 3), 24, 'torch value() is 8 per unit');
		//`MissileWeapon.value()` = 5 * tier * quantity: every missile used to price at 0 (a free throwing club on the shelf).
		assert.equal(require('./items/shopPricing.js').itemValue('missile_throwingclub', 1), 10, 'tier-2 throwing club is worth 10');
		assert.equal(require('./items/shopPricing.js').itemValue('missile_throwingclub', 3), 30, 'value scales with quantity');
		assert.equal(require('./items/shopPricing.js').getShopPrice('missile_throwingclub', 6), 100, 'depth-6 shelf price is 10 x5 x2 bracket');
		assert.equal(require('./items/shopPricing.js').itemValue('missile_throwingclub', 1, true, { level: 2 }), 30, 'a known +2 missile is worth x3');
		assert.equal(require('./items/shopPricing.js').getShopPrice('torch', 21), 200, 'depth-21 shelf price is 8 x5 wealth bracket');
		// `ShopRoom.generateItems()` stocks one `new Ankh()` in the shared tail every depth takes.
		assert.equal(planShopStock(6, null, scripted([0, 0, 0, 0])).filter((p) => p.kind === 'item' && p.id === 'ankh').length, 1, 'every shop stocks one ankh');
		assert.equal(require('./items/shopPricing.js').itemValue('ankh', 1), 50, 'ankh value() is 50 per unit');
		// Offline pins of the numbers the R013 gear parity stage (`--stage gear`) verified against the real Java classes.
		{
			const { itemValue } = require('./items/shopPricing.js');
			assert.deepEqual(['bomb', 'doubleBomb', 'fireBomb', 'frostBomb', 'woollyBomb', 'regrowthBomb', 'holyBomb', 'arcaneBomb', 'noisemaker', 'smokeBomb', 'flashbang', 'shrapnelBomb'].map((id) => itemValue(id, 1)),
				[15, 15, 50, 50, 50, 50, 50, 50, 60, 60, 50, 70], 'bomb value() per class: 15 plain, quantity * (20 + 30/40/50) for the enhanced ones');
			assert.equal(itemValue('stoneOfAugmentation', 1), 30, 'StoneOfAugmentation.value() is 30');
			assert.deepEqual([0, 1, 2, 3].map((level) => itemValue('missile_throwingstone', 1, true, { level })), [3, 5, 8, 10], 'ThrowingStone.value() is round(super.value()/2)');
			assert.equal(itemValue('missile_throwingstone', 3), 8, 'a stack of three is round(15/2), halved after the quantity');
		}
	// `Brew.value()` is 60 a unit for every brew.
	for (const brew of ['infernalBrew', 'blizzardBrew', 'shockingBrew', 'causticBrew']) {
		assert.equal(require('./items/shopPricing.js').itemValue(brew, 1), 60, `${brew} value() is 60 per unit`);
	}
	// `SmokeBomb.value()` is 60 a unit (`quantity * (20 + 40)`).
	assert.equal(require('./items/shopPricing.js').itemValue('smokeBomb', 1), 60, 'smokeBomb value() is 60 per unit');
	// `FlashBangBomb.value()` is 50 a unit (`quantity * (20 + 30)`).
	assert.equal(require('./items/shopPricing.js').itemValue('flashbang', 1), 50, 'flashbang value() is 50 per unit');
		assert.equal(require('./items/shopPricing.js').getShopPrice('ankh', 6), 500, 'depth-6 shelf price is 50 x2 wealth bracket');
		// Sandbags appear only with a carried hourglass, at the depth's own fraction of the missing
		// ones - and never without it.
		assert.equal(planShopStock(6, null, scripted([0, 3, 0, 0, 7])).filter((p) => p.kind === 'sandBag').length, 0,
			'no hourglass means no sandbags');
		assert.equal(planShopStock(6, 5, scripted([0, 3, 0, 0, 7])).filter((p) => p.kind === 'sandBag').length, 1,
			'ceil(5 * 0.20) at depth 6');
		assert.equal(planShopStock(21, 4, scripted([0, 3, 0, 0, 7])).filter((p) => p.kind === 'sandBag').length, 4,
			'ceil(4 * 0.80) at depth 21');
		assert.equal(shopSandBags(11, 5), 2);
		assert.equal(shopSandBags(16, 5), 3);

		// The `ChooseBag` pick rides the fourth argument: omitted (the older three-argument
		// calls above) stocks no bag, while a pick is stocked as one identified heap in
		// Java's own position - after the alchemize stack, before the healing potion.
		assert.ok(!ids(planShopStock(6, null, scripted([0, 0, 0, 0]))).some((id) => id.endsWith('Holder') || id.endsWith('Bandolier') || id.endsWith('Holster') || id === 'velvetPouch'),
			'no bag state means no bag on the shelf');
		const bagShelf = ids(planShopStock(6, null, scripted([0, 0, 0, 0]), 'scrollHolder'));
		assert.ok(bagShelf.indexOf('scrollHolder') > bagShelf.indexOf('alchemize')
			&& bagShelf.indexOf('scrollHolder') < bagShelf.indexOf('potionHealing'),
			'the bag sits between the alchemize stack and the healing potion');
		const bagPlan = planShopStock(6, null, scripted([0, 0, 0, 0]), 'magicalHolster')
			.find((p) => p.kind === 'item' && p.id === 'magicalHolster');
		assert.deepEqual([bagPlan.quantity, bagPlan.identify], [1, true], 'the bag is one identified heap');
		// The four bag `value()` bodies, and a shelf price off one of them.
		assert.equal(require('./items/shopPricing.js').itemValue('velvetPouch', 1), 30, 'pouch value() is 30');
		assert.equal(require('./items/shopPricing.js').itemValue('scrollHolder', 1), 40, 'holder value() is 40');
		assert.equal(require('./items/shopPricing.js').itemValue('potionBandolier', 1), 40, 'bandolier value() is 40');
		assert.equal(require('./items/shopPricing.js').itemValue('magicalHolster', 1), 60, 'holster value() is 60');
		assert.equal(require('./items/shopPricing.js').getShopPrice('scrollHolder', 6), 400, 'depth-6 shelf price is 40 x2 wealth bracket');
	}
	// `ShopRoom.ChooseBag()` (`items/bags.ts`): the highest scorer among the not-yet-dropped
	// bags - base weight (velvet 1, the rest 0) plus one per holdable backpack entry - with
	// `null` once every flag is dropped. Ties go to the earlier bag id (Java's own tie-break
	// is JVM `HashMap` order and is not reproducible even in principle).
	{
		const { chooseShopBag, bagCanHold, BAG_VALUES, isBagId, ownsBag,
			HOLSTER_RECHARGE_BASE, NORMAL_RECHARGE_BASE, HOLSTER_DURABILITY_FACTOR,
			BAG_BADGE, ALL_BAGS_BADGE } = require('./items/bags.js');
		assert.deepEqual(BAG_VALUES, {
			velvetPouch: 30, scrollHolder: 40, potionBandolier: 40, magicalHolster: 60,
		}, 'bag values match the four value() bodies');
		for (const id of ['velvetPouch', 'scrollHolder', 'potionBandolier', 'magicalHolster']) {
			assert.equal(isBagId(id), true, id + ' is a bag id');
		}
		assert.equal(isBagId('bag'), false, 'the generic ground-kind bag is not a shop bag');
		assert.equal(chooseShopBag([], []), 'velvetPouch', 'an empty field still offers velvet on its base weight');
		assert.equal(chooseShopBag(['velvetPouch'], []), 'scrollHolder', 'ties break to the earlier bag id');
		assert.equal(chooseShopBag(['velvetPouch', 'scrollHolder', 'potionBandolier', 'magicalHolster'], []), null,
			'every flag dropped means no bag');
		assert.equal(chooseShopBag([], [{ id: 'seed' }]), 'velvetPouch', 'a seed scores the pouch');
		assert.equal(chooseShopBag(['velvetPouch'], [{ id: 'scrollIdentify' }, { id: 'scrollUpgrade' }]), 'scrollHolder',
			'scrolls score the holder once velvet is gone');
		assert.equal(chooseShopBag(['velvetPouch', 'scrollHolder'], [{ id: 'potionHealing' }]), 'potionBandolier',
			'a potion scores the bandolier');
		assert.equal(chooseShopBag(['velvetPouch', 'scrollHolder', 'potionBandolier'], [{ id: 'wand' }]), 'magicalHolster',
			'a wand scores the holster');
		// The shared `stone` id is disambiguated by class, the same test `wieldMissile` uses.
		assert.equal(chooseShopBag([], [{ id: 'stone', sourceClass: 'StoneOfBlast' }]), 'velvetPouch',
			'a runestone stone scores the pouch');
		assert.equal(chooseShopBag(['velvetPouch', 'scrollHolder', 'potionBandolier'], [{ id: 'stone', sourceClass: 'Bolas' }]), 'magicalHolster',
			'a missile stone scores the holster');
		// `canHold` spot checks: the honeypot is an `Item`, not a `Bomb`, so the holster
		// refuses it; the spell, the waterskin and the goo shard each land in their own bag.
		assert.equal(bagCanHold('magicalHolster', { id: 'honeypot' }), false, 'the holster refuses the honeypot');
		assert.equal(bagCanHold('magicalHolster', { id: 'doubleBomb' }), true, 'the holster takes a double bomb');
		assert.equal(bagCanHold('scrollHolder', { id: 'alchemize' }), true, 'the holder takes the spell');
		assert.equal(bagCanHold('potionBandolier', { id: 'waterskin' }), true, 'the bandolier takes the waterskin');
		assert.equal(bagCanHold('velvetPouch', { id: 'gooBlob' }), true, 'the pouch takes the goo shard');
		assert.equal(bagCanHold('velvetPouch', { id: 'wand' }), false, 'the pouch refuses a wand');
		// The holster's stat halves (`MagicalHolster.java`, tag `v3.3.8`): 0.85 recharge base
		// against the normal 0.875 (`Wand.java:804`), 1.2x missile-use durability.
		assert.equal(HOLSTER_RECHARGE_BASE, 0.85, 'holster recharge base is 0.85');
		assert.equal(NORMAL_RECHARGE_BASE, 0.875, 'normal recharge base is 0.875');
		assert.equal(HOLSTER_DURABILITY_FACTOR, 1.2, 'holster durability factor is 1.2x');
		assert.equal(ownsBag([{ id: 'scrollHolder' }], 'scrollHolder'), true, 'ownership reads the flat bag');
		assert.equal(ownsBag([{ id: 'scrollHolder' }], 'magicalHolster'), false, 'a missing bag is not owned');
		// `Badges.validateAllBagsBought` (`Badges.java`): one badge per bag plus the meta set.
		assert.deepEqual(BAG_BADGE, {
			velvetPouch: 'bag_velvet', scrollHolder: 'bag_holder',
			potionBandolier: 'bag_bandolier', magicalHolster: 'bag_holster',
		}, 'per-bag badge counters match the four bags');
		assert.equal(ALL_BAGS_BADGE, 'bags_all', 'the meta badge counter is bags_all');
	}
	// The bag open action (`items/bags.ts`'s `bagTab`): using a bag opens the bag window
	// on its own filtered tab. Three mappings are exact; velvet opens the runestone tab
	// because that tab carries the velvet name, with seeds one tap away.
	{
		const { bagTab } = require('./items/bags.js');
		assert.equal(bagTab('scrollHolder'), 'holder_scroll', 'the holder opens its scroll tab');
		assert.equal(bagTab('potionBandolier'), 'bag_potion', 'the bandolier opens its potion tab');
		assert.equal(bagTab('magicalHolster'), 'holster_wand', 'the holster opens its wand tab');
		assert.equal(bagTab('velvetPouch'), 'pouch_stone', 'the pouch opens the velvet-named tab');
	}
	// `MeleeWeapon.ability()` per-weapon table and `Charger` economy
	// (`src/items/weaponAbilities.ts`, tag `v3.3.8`): all 31 real melee classes resolve
	// (Cudgel included), the lookup ignores case and falls back to the bag id, the
	// port-minted stand-ins resolve to nothing, strikes carry Java's flat `dmgBoost`
	// specs (augment-scaled, harvest rounding included), precise assault is 2x/5x/inf,
	// every ability costs exactly 1 charge (free only inside the cleave/spin windows),
	// the cap follows the hero level, accrual is `Charger.act()`'s time rate, spends go
	// partial-first behind the `charges + partial` gate, and `COUNTER_ABILITY` refunds
	// `rank*0.375` after the spend; sneak's blink range is 3/4/5 tiles by weapon
	// (the aim itself runs through the scene's TargetingController).
	{
		const { weaponAbilityFor, weaponAbilityChargeCost, weaponChargeCap, accrueWeaponCharge, spendWeaponCharge, gainWeaponCharge, counterAbilityRefund, abilityFlatBoost, augmentDamageFactor, preciseAssaultAccuracy } = require('./items/weaponAbilities.js');
		const abilityKinds = {
			AssassinsBlade: 'sneak', Dirk: 'sneak', Dagger: 'sneak',
			Cudgel: 'heavyBlow', BattleAxe: 'heavyBlow', HandAxe: 'heavyBlow', Mace: 'heavyBlow', WarHammer: 'heavyBlow',
			Greatsword: 'cleave', Longsword: 'cleave', Sword: 'cleave', Shortsword: 'cleave', WornShortsword: 'cleave',
			Flail: 'spin', Greatshield: 'guard', RoundShield: 'guard',
			Gauntlet: 'comboStrike', Sai: 'comboStrike', Gloves: 'comboStrike',
			Glaive: 'spike', Spear: 'spike', Katana: 'lunge', Rapier: 'lunge',
			Sickle: 'harvest', WarScythe: 'harvest', Scimitar: 'swordDance',
			Quarterstaff: 'defensiveStance', Greataxe: 'retribution', Crossbow: 'chargedShot',
			RunicBlade: 'runicSlash', Whip: 'lash',
		};
		assert.equal(Object.keys(abilityKinds).length, 31, 'all 31 real melee classes have an ability (Cudgel included)');
		for (const [cls, kind] of Object.entries(abilityKinds)) {
			assert.equal(weaponAbilityFor(cls, 'weaponReward')?.kind, kind, `${cls} ability is ${kind}`);
		}
		assert.equal(weaponAbilityFor('SHORTSWORD', 'weaponReward')?.kind, 'cleave', 'lookup ignores case');
		assert.equal(weaponAbilityFor(undefined, 'dagger')?.kind, 'sneak', 'bag id answers when no class is carried');
		assert.equal(weaponAbilityFor(undefined, 'startingWeapon'), null, 'the starting stand-in has no ability');
		assert.equal(weaponAbilityFor(undefined, 'weaponReward'), null, 'the generated stand-in has no ability');
		assert.equal(weaponAbilityFor('PotionOfHealing', 'potionHealing'), null, 'non-weapons have no ability');
		// `Dagger.sneakAbility(hero, target, maxDist, ...)` per-weapon ranges (tag `v3.3.8`).
		assert.equal(weaponAbilityFor('AssassinsBlade', 'weaponReward')?.blinkRange, 3, 'blade blinks 3');
		assert.equal(weaponAbilityFor('Dirk', 'weaponReward')?.blinkRange, 4, 'dirk blinks 4');
		assert.equal(weaponAbilityFor('Dagger', 'weaponReward')?.blinkRange, 5, 'dagger blinks 5');
		// Flat `dmgBoost` specs ride the table (tag `v3.3.8`): the old percent
		// `damageBonus` read percents out of absolute min/max descs and is gone.
		assert.deepEqual(weaponAbilityFor('Cudgel', 'weaponReward')?.flatBoost, { base: 3, perLevel: 1.5, roundSum: false }, 'cudgel heavy blow is 3+1.5/lvl');
		assert.deepEqual(weaponAbilityFor('WarHammer', 'weaponReward')?.flatBoost, { base: 6, perLevel: 1.5, roundSum: false }, 'warhammer heavy blow is 6+1.5/lvl');
		assert.deepEqual(weaponAbilityFor('Greatsword', 'weaponReward')?.flatBoost, { base: 7, perLevel: 1, roundSum: false }, 'greatsword cleave is 7+lvl');
		assert.deepEqual(weaponAbilityFor('Gauntlet', 'weaponReward')?.flatBoost, { base: 5, perLevel: 1, roundSum: false }, 'gauntlet combo is 5+lvl');
		assert.deepEqual(weaponAbilityFor('Glaive', 'weaponReward')?.flatBoost, { base: 12, perLevel: 2.5, roundSum: false }, 'glaive spike is 12+2.5/lvl');
		assert.deepEqual(weaponAbilityFor('Rapier', 'weaponReward')?.flatBoost, { base: 5, perLevel: 1.5, roundSum: false }, 'rapier lunge is 5+1.5/lvl, never +67%');
		assert.deepEqual(weaponAbilityFor('WarScythe', 'weaponReward')?.flatBoost, { base: 30, perLevel: 4.5, roundSum: true }, 'warscythe harvest rounds the whole sum');
		assert.equal(weaponAbilityFor('RunicBlade', 'weaponReward')?.flatBoost, undefined, 'runic slash adds no damage');
		assert.equal(weaponAbilityFor('Cudgel', 'weaponReward')?.kind, 'heavyBlow', 'the tier-1 club has an ability');
		// `augment.damageFactor(int)`: round(dmg*factor), 0.7/1.5/1.0.
		assert.equal(augmentDamageFactor('damage', 10), 15, 'damage augment scales the boost');
		assert.equal(augmentDamageFactor('speed', 10), 7, 'speed augment shrinks the boost');
		assert.equal(augmentDamageFactor(null, 10), 10, 'no augment passes through');
		// R039: `StoneOfAugmentation.apply()` (tag `v3.3.8`) sets the weapon or armor
		// augment and calls `ScrollOfUpgrade.upgrade(hero)` - presentation-only in v3.3.8
		// (`ScrollOfUpgrade.java:149-151`: three `Speck.UP` motes, no level change).
		{
			const shared = readFileSync(join(root, 'src/scenes/dungeon/shared.ts'), 'utf8');
			assert.match(shared, /export const AUGMENT_OPTIONS = \['speed', 'damage', 'evasion', 'defense', 'none'\]/,
				'the choice panel offers weapon, armor and clear options');
			const panels = readFileSync(join(root, 'src/scenes/dungeon/panelsSingleUse.ts'), 'utf8');
			assert.match(panels, /if \(option === 'evasion' \|\| option === 'defense'\) this\.armorAugment = option;/,
				'armor choices land on armorAugment');
			assert.match(panels, /spawnTrapSpecks\(this\.effectLayer, this\.effectBursts, this\.hero\.x, this\.hero\.y, 'up'\)/,
				'every choice plays the ScrollOfUpgrade UP burst');
			const tiles = readFileSync(join(root, 'src/scenes/dungeon/coreSpawnTiles.ts'), 'utf8');
			assert.match(tiles, /augmentTerm: armorAugmentEvasionTerm\(this\.armorAugment, this\.degradedLevel\(this\.effectiveArmorLevel\(\)\)\)/,
				'EVASION feeds evasionFactor');
			assert.match(tiles, /armorAugmentedRange\(this\.armorTier, effArmor, this\.armorAugment\)/,
				'DEFENSE feeds DRMax/DRMin');
			const bursts = readFileSync(join(root, 'src/ui/effectBursts.ts'), 'utf8');
			assert.match(bursts, /up: \{ texture: Texture\.WHITE, max: 3,/,
				'the UP stand-in opens with three white motes');
			assert.match(bursts, /tint: 0xFFFFFF, spawn: \{ shape: 'rect', width: TILE \/ 2, height: TILE \/ 2 \}, count: 3, duration: 0\.6 \},/,
				'the UP stand-in bursts three motes');
		}
		// `abilityFlatBoost`: base + round(scale*lvl), augment-scaled - except harvest,
		// which rounds the whole sum.
		assert.equal(abilityFlatBoost(5, 1.5, 2, null, false), 8, 'mace +2 is 5+round(3)');
		assert.equal(abilityFlatBoost(5, 1.5, 3, 'damage', false), 15, 'augment applies after the level term');
		assert.equal(abilityFlatBoost(15, 2.5, 1, null, true), 18, 'sickle rounds the whole 17.5 up to 18');
		assert.equal(abilityFlatBoost(15, 2.5, 1, null, false), 18, 'term-rounding agrees here: 15+round(2.5)');
		assert.equal(abilityFlatBoost(12, 2.5, 3, null, false), 20, 'glaive at +3 is 12+round(7.5)=20');
		// `Talent.PRECISE_ASSAULT`: 2x/5x/infinite at 1/2/3, never 2^points.
		assert.deepEqual([0, 1, 2, 3, 4].map(preciseAssaultAccuracy), [2, 2, 5, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY], 'precise assault curve');
		// `baseChargeUse`: 1 everywhere, 0 only in the two free windows.
		for (const kind of ['sneak', 'heavyBlow', 'guard', 'comboStrike', 'spike', 'lunge', 'harvest', 'swordDance', 'defensiveStance', 'retribution', 'chargedShot', 'runicSlash', 'lash']) {
			assert.equal(weaponAbilityChargeCost(kind, { cleaveFree: false, spinning: false }), 1, `${kind} costs 1`);
		}
		assert.equal(weaponAbilityChargeCost('cleave', { cleaveFree: false, spinning: false }), 1, 'first cleave costs 1');
		assert.equal(weaponAbilityChargeCost('cleave', { cleaveFree: true, spinning: false }), 0, 're-cleave is free');
		assert.equal(weaponAbilityChargeCost('spin', { cleaveFree: false, spinning: false }), 1, 'first spin costs 1');
		assert.equal(weaponAbilityChargeCost('spin', { cleaveFree: false, spinning: true }), 0, 'mid-spin spins are free');
		assert.equal(weaponAbilityChargeCost('guard', { cleaveFree: true, spinning: true }), 1, 'foreign windows change nothing');
		// `chargeCap()`: 2+(lvl-1)/3 capped at 8, champion 4+(lvl-1)/3 capped at 10.
		assert.deepEqual([1, 2, 4, 7, 19, 20, 30].map((lvl) => weaponChargeCap(lvl, false)), [2, 2, 3, 4, 8, 8, 8], 'non-champion cap curve');
		assert.deepEqual([1, 4, 19, 22, 30].map((lvl) => weaponChargeCap(lvl, true)), [4, 5, 10, 10, 10], 'champion cap curve');
		// `Charger.act()`: 1/(60-1.5*(cap-charges)) per turn, so 1/57 at cap 2 from empty.
		const baseOpts = { cap: 2, champion: false, weaponRechargingRank: 0, recharging: false, artifactRecharge: false };
		let st = accrueWeaponCharge({ charges: 0, partial: 0 }, baseOpts);
		assert.ok(Math.abs(st.partial - 1 / 57) < 1e-12, 'base accrual is 1/57 per turn at cap 2');
		assert.equal(st.charges, 0, 'no whole charge banked yet');
		st = accrueWeaponCharge({ charges: 1, partial: 0 }, baseOpts);
		assert.ok(Math.abs(st.partial - 1 / 58.5) < 1e-12, 'near-cap accrual slows to 1/58.5');
		st = accrueWeaponCharge({ charges: 0, partial: 0 }, { ...baseOpts, champion: true });
		assert.ok(Math.abs(st.partial - 1.5 / 57) < 1e-12, 'champion accrues 1.5x');
		st = accrueWeaponCharge({ charges: 0, partial: 0 }, { ...baseOpts, weaponRechargingRank: 1, recharging: true });
		assert.ok(Math.abs(st.partial - (1 / 57 + 1 / 15)) < 1e-12, 'recharging adds 1/15 at rank 1');
		st = accrueWeaponCharge({ charges: 0, partial: 0 }, { ...baseOpts, weaponRechargingRank: 2, recharging: true });
		assert.ok(Math.abs(st.partial - (1 / 57 + 1 / 10)) < 1e-12, 'recharging adds 1/10 at rank 2');
		st = accrueWeaponCharge({ charges: 0, partial: 0 }, { ...baseOpts, artifactRecharge: true });
		assert.ok(Math.abs(st.partial - (1 / 57 + 1 / 20)) < 1e-12, 'artifact recharge adds 1/20 even unranked');
		st = accrueWeaponCharge({ charges: 0, partial: 0.99 }, baseOpts);
		assert.equal(st.charges, 1, 'crossing 1 banks one charge');
		assert.ok(Math.abs(st.partial - (0.99 + 1 / 57 - 1)) < 1e-12, 'the remainder carries over');
		st = accrueWeaponCharge({ charges: 2, partial: 0.4 }, baseOpts);
		assert.deepEqual([st.charges, st.partial], [2, 0], 'at cap the fraction is dropped, not banked');
		st = accrueWeaponCharge({ charges: 0, partial: 0.03 }, baseOpts, 2);
		assert.ok(Math.abs(st.partial - (0.03 + 2 / 57)) < 1e-12, 'multi-turn ticks scale the gain');
		// `beforeAbilityUsed` / `execute`: partial-first spend behind the float gate.
		assert.equal(spendWeaponCharge({ charges: 0, partial: 0.9 }, 1), null, '0.9 total cannot pay 1');
		assert.deepEqual(spendWeaponCharge({ charges: 2, partial: 0.5 }, 1), { charges: 1, partial: 0.5 }, 'the borrow comes out of whole charges');
		assert.deepEqual(spendWeaponCharge({ charges: 1, partial: 0 }, 1), { charges: 0, partial: 0 }, 'exact whole spend');
		assert.deepEqual(spendWeaponCharge({ charges: 0, partial: 1 }, 1), { charges: 0, partial: 0 }, 'exact partial spend');
		assert.deepEqual(spendWeaponCharge({ charges: 3, partial: 0.2 }, 0), { charges: 3, partial: 0.2 }, 'free windows spend nothing');
		// `gainCharge`: banks whole charges, drops the remainder at the cap.
		st = gainWeaponCharge({ charges: 1, partial: 0.2 }, 0.375, 8);
		assert.equal(st.charges, 1, 'refund banks no whole charge yet');
		assert.ok(Math.abs(st.partial - 0.575) < 1e-12, 'refund lands in the fraction');
		st = gainWeaponCharge({ charges: 1, partial: 0.8 }, 0.5, 8);
		assert.equal(st.charges, 2, 'overflow banks one charge');
		assert.ok(Math.abs(st.partial - 0.3) < 1e-12, 'overflow leaves the remainder');
		assert.deepEqual(gainWeaponCharge({ charges: 7, partial: 0.9 }, 1.5, 8), { charges: 8, partial: 0 }, 'the cap keeps whole charges, drops the rest');
		assert.deepEqual(gainWeaponCharge({ charges: 8, partial: 0 }, 1.5, 8), { charges: 8, partial: 0 }, 'full meter ignores refunds');
		assert.deepEqual([0, 1, 2, 3, 4].map(counterAbilityRefund), [0, 0.375, 0.75, 1.125, 1.5], 'refund is rank*0.375');
		assert.equal(counterAbilityRefund(9), 1.5, 'refund clamps at rank 4');
	}
	// `Torch` (tag `v3.3.8`): single-category registration. The torch is a stackable
	// consumable-slot item (`consumables.mwl`, like `Alchemize`) plus the special-item
	// mappings its Java source class needs - and nothing else: its name is single-sourced
	// from the consumable node (no second `itemNameKeys` row), it is not food
	// (`consumableStats` is `Food.energy`), and its description resolves through the
	// name-key fallback rather than a redundant `consumableDescriptionKeys` row. Both
	// sprite frames are `ItemSpriteSheet.TORCH = MISC_CONSUMABLE + 3 = 51`.
	{
		const { MWL_TABLE_ROWS: torchRows, MWL_CONSUMABLE_ITEMS: torchConsumables } = require('./mwlContent.js');
		const hasRow = (table, key, value) => torchRows(table, key).some((row) => String(row[key]) === value);
		assert.ok(torchConsumables.some((item) => item.id === 'torch'), 'torch has its consumables.mwl node');
		assert.equal(hasRow('itemNameKeys', 'item', 'torch'), false, 'torch name is single-sourced, not duplicated in itemNameKeys');
		assert.equal(hasRow('consumableStats', 'item', 'torch'), false, 'torch is not food');
		assert.equal(hasRow('consumableDescriptionKeys', 'item', 'torch'), false, 'torch desc resolves via the name-key fallback');
		assert.equal(hasRow('groundItemNameKeys', 'groundKind', 'torch'), true, 'ground torch has a name key');
		assert.equal(hasRow('specialItemGroundKinds', 'sourceClass', 'Torch'), true, 'Torch source class maps to the torch ground kind');
		assert.equal(hasRow('specialItemInventoryRules', 'sourceClass', 'Torch'), true, 'Torch source class maps to the torch item id');
		assert.equal(hasRow('itemGroundKindAliases', 'itemId', 'torch'), true, 'torch item id maps to the torch ground kind');
		const frameOf = (table, key, match) => torchRows(table, key).find((row) => String(row[key]) === match)?.frame;
		assert.equal(Number(frameOf('itemFrames', 'kind', 'torch')), 51, 'ground torch uses ItemSpriteSheet.TORCH');
		assert.equal(Number(frameOf('itemSpecificFrames', 'item', 'torch')), 51, 'inventory torch uses ItemSpriteSheet.TORCH');
	assert.equal(Number(frameOf('itemSpecificFrames', 'item', 'blandfruit')), 440, 'inventory blandfruit uses ItemSpriteSheet.BLANDFRUIT');
	assert.equal(Number(frameOf('itemSpecificFrames', 'item', 'chunks')), 441, 'inventory chunks use ItemSpriteSheet.BLAND_CHUNKS');
		assert.equal(torchRows('itemActionKeys', 'item').find((row) => String(row.item) === 'torch')?.actionKey,
			'items.torch.ac_light', 'torch keeps its LIGHT action');
		assert.equal(require('./simulation/mwlBuffDurations.js').BUFF_DURATION_DATA.light, 250, 'Light lasts Light.DURATION');
		const torchCalls = [];
		const torchScene = { awaitingInput: true, setRequestedItem: () => {}, useTorch: (instanceId) => torchCalls.push(instanceId) };
		require('./items/itemActions.js').useItemById(torchScene, 'torch', 'torch:abc');
		assert.deepEqual(torchCalls, ['torch:abc'], 'the LIGHT action routes to useTorch');
		require('./items/itemActions.js').useItemById({ ...torchScene, awaitingInput: false }, 'torch');
		const ankhCalls = [];
		require('./items/itemActions.js').useItemById({ awaitingInput: true, setRequestedItem: () => {}, useAnkh: (instanceId) => ankhCalls.push(instanceId) }, 'ankh', 'ankh:abc');
		assert.deepEqual(ankhCalls, ['ankh:abc'], 'the BLESS action routes to useAnkh');
		const unstableCalls = [];
		require('./items/itemActions.js').useItemById({ awaitingInput: true, setRequestedItem: () => {}, useUnstableBrew: (instanceId) => unstableCalls.push(instanceId) }, 'unstableBrew', 'unstableBrew:abc');
		assert.deepEqual(unstableCalls, ['unstableBrew:abc'], 'the brew tap routes to the drink-or-throw choice');
		// The toolbar quickslots moved next to the router in the file-size refactor
		// (sixth extraction); the 2026-09-30 toolbar port replaced the four auto-filled
		// family slots with Java's six manual ones (`QuickSlot.SIZE`): exact-slot sets,
		// first-free assignment, placeholder refresh, and use-through to the ordinary
		// item-use path.
		const quickslotActions = require('./items/itemActions.js');
		assert.equal(quickslotActions.QUICKSLOT_SIZE, 6, 'six manual slots like Java');
		function driveQuickslots(held) {
			const used = [];
			const ctx = {
				slots: [null, null, null, null, null, null],
				findHeld: (id) => held[id],
				itemFrame: () => 7,
				useItem: (id, instanceId) => { used.push([id, instanceId]); },
			};
			return { ctx, used };
		}
		let q = driveQuickslots({});
		quickslotActions.setQuickslotSlot(q.ctx, 2, 'potionHealing', 'p:1');
		assert.deepEqual(q.ctx.slots[2], { id: 'potionHealing', instanceId: 'p:1' }, 'exact-slot set replaces whatever was there');
		quickslotActions.setQuickslotSlot(q.ctx, 6, 'wand', 'w:1');
		quickslotActions.setQuickslotSlot(q.ctx, -1, 'wand', 'w:1');
		assert.equal(q.ctx.slots.filter(Boolean).length, 1, 'out-of-range sets change nothing');
		quickslotActions.clearQuickslotSlot(q.ctx, 2);
		assert.equal(q.ctx.slots[2], null, 'clear drops the assignment');
		q = driveQuickslots({});
		assert.equal(quickslotActions.assignQuickslotToFree(q.ctx, 'potionHealing', 'p:1'), 0, 'first assignment takes slot 0');
		assert.equal(quickslotActions.assignQuickslotToFree(q.ctx, 'potionHealing', 'p:2'), 0, 'same id refreshes its slot');
		assert.deepEqual(q.ctx.slots[0], { id: 'potionHealing', instanceId: 'p:2' }, 'refresh carries the new instance');
		assert.equal(quickslotActions.assignQuickslotToFree(q.ctx, 'scrollIdentify', 's:1'), 1, 'next item takes the first free slot');
		for (let i = 2; i < 6; i++) quickslotActions.setQuickslotSlot(q.ctx, i, 'bomb', 'b:' + i);
		assert.equal(quickslotActions.assignQuickslotToFree(q.ctx, 'seed', 'd:1'), -1, 'a full bar reports -1');
		q = driveQuickslots({ potionHealing: { instanceId: 'p:1', quantity: 2 } });
		q.ctx.slots[0] = { id: 'potionHealing', instanceId: 'p:9' };
		assert.deepEqual(quickslotActions.readQuickslotStates(q.ctx),
			[{ id: 'potionHealing', instanceId: 'p:1', frame: 7, quantity: 2 }, null, null, null, null, null],
			'refresh reports the held quantity under the held instance');
		q = driveQuickslots({});
		q.ctx.slots[1] = { id: 'scrollIdentify', instanceId: 's:1' };
		assert.deepEqual(quickslotActions.readQuickslotStates(q.ctx),
			[null, { id: 'scrollIdentify', instanceId: 's:1', frame: 7, quantity: 0 }, null, null, null, null],
			'a departed assignment stays a placeholder on refresh');
		assert.deepEqual(q.ctx.slots[1], { id: 'scrollIdentify', instanceId: 's:1' }, 'and the assignment survives for re-linking');
		q = driveQuickslots({ bomb: { instanceId: 'b:1', quantity: 1 } });
		q.ctx.slots[3] = { id: 'bomb', instanceId: 'b:1' };
		quickslotActions.useQuickslot(q.ctx, 3);
		assert.deepEqual(q.used, [['bomb', 'b:1']], 'use fires the assigned id through the use path');
		q = driveQuickslots({});
		q.ctx.slots[3] = { id: 'bomb', instanceId: 'b:1' };
		quickslotActions.useQuickslot(q.ctx, 3);
		assert.deepEqual(q.used, [], 'a stale slot uses nothing');
		assert.equal(q.ctx.slots[3], null, 'and clears itself');
		quickslotActions.useQuickslot(q.ctx, 0);
		quickslotActions.useQuickslot(q.ctx, 6);
		assert.equal(torchRows('itemActionKeys', 'item').find((row) => String(row.item) === 'ankh')?.actionKey,
			'items.ankh.ac_bless', 'ankh keeps its BLESS action');
		// `WndResurrect`: two keeps survive (matched by id plus instance), everything else -
		// including other ankhs - is lost; the selector admits everything but ankhs and bags.
		const resurrectRules = require('./items/resurrect.js');
		assert.equal(resurrectRules.isResurrectKeepCandidate({ id: 'potionHealing', quantity: 1 }), true, 'ordinary goods are keepable');
		assert.equal(resurrectRules.isResurrectKeepCandidate({ id: 'ankh', quantity: 1 }), false, 'ankhs are not keepable');
		for (const id of ['velvetPouch', 'scrollHolder', 'potionBandolier', 'magicalHolster']) {
		assert.equal(resurrectRules.isResurrectKeepCandidate({ id, quantity: 1 }), false, `${id} is not keepable`);
	}
		assert.equal(resurrectRules.isResurrectKeepCandidate({ id: 'food', quantity: 0 }), false, 'empty stacks are not keepable');
		const split = resurrectRules.partitionResurrectKeeps([
			{ id: 'weaponReward', instanceId: 'w:1', quantity: 1 },
			{ id: 'armorReward', instanceId: 'a:1', quantity: 1 },
			{ id: 'ankh', quantity: 1 },
			{ id: 'food', quantity: 2 },
		], { id: 'weaponReward', instanceId: 'w:1' }, { id: 'armorReward', instanceId: 'a:1' });
		assert.deepEqual(split.kept.map((item) => item.id), ['weaponReward', 'armorReward'], 'only the two keeps survive');
		assert.deepEqual(split.lost.map((item) => item.id), ['ankh', 'food'], 'the spare ankh and the rest are lost');
		const sameId = resurrectRules.partitionResurrectKeeps([
			{ id: 'potion', quantity: 1 },
			{ id: 'potion', quantity: 3 },
		], { id: 'potion' }, { id: 'food' });
		assert.equal(sameId.kept.length, 2, 'instance-less same-id stacks both survive');
		assert.deepEqual(torchCalls, ['torch:abc'], 'no item action fires outside input');
	}
	// Per-monster status immunities (`Char.isImmune()`'s mob half, tag `v3.3.8`): the authored
	// `monsterStatusImmunities` table rows, plus the live gate's verdicts through the real
	// `monsterBuffImmune` helper. INORGANIC kinds refuse bleeding/poison, STATIC kinds refuse
	// terror/amok/charm/paralysis, ACIDIC kinds refuse ooze, the burning fist refuses burning,
	// the rusted fist reuses the INORGANIC pair, the succubus
	// refuses charm, Tengu refuses roots/terror, and piranhas refuse burning. The bright fist
	// carries no row (corrected 2026-09-19 - Java's BrightFist declares no immunities).
	// Keyed 'id' (a column this table does not declare) so the reader skips its single-key
	// uniqueness check - uniqueness here is the composite monster+subtype pair, enforced by
	// tools/compile-mwl.mjs, since yogFist legitimately carries three subtype rows.
	const immunityRows = MWL_TABLE_ROWS('monsterStatusImmunities', 'id');
	const immunityByKey = new Map(immunityRows.map((row) => [`${String(row.monster)}:${String(row.subtype ?? '')}`, (Array.isArray(row.immunities) ? row.immunities : []).map(String).sort()]));
	assert.deepEqual([...immunityByKey.keys()].sort(), [
		'acidic:', 'armoredStatue:', 'causticSlime:', 'demonSpawner:', 'dm100:', 'dm200:', 'dm201:',
		'dm300:', 'goo:', 'golem:', 'necroSkeleton:', 'ninjaLog:', 'pylon:', 'piranha:', 'rotHeart:',
		'skeleton:', 'statue:', 'succubus:', 'tengu:', 'ward:', 'yog:', 'yogFist:burning',
		'yogFist:rotting', 'yogFist:rusted',
	].sort(), 'monster immunity table covers exactly the Java-immune kinds');
	assert.deepEqual(immunityByKey.get('ward:'), ['terror', 'vertigo'], 'WandOfWarding.Ward refuses Terror and Vertigo (the other Java immunities have no port buff id)');
	assert.deepEqual(immunityByKey.get('ninjaLog:'), ['amok', 'bleeding', 'charm', 'poison', 'terror'], 'the NinjaLog decoy refuses terror/amok/charm plus the INORGANIC pair');
	//2026-09-22: STATIC rows gained frost+chill, the Frost/Chill immunities
	//Java's STATIC property carries (the table comment always promised them).
	assert.deepEqual(immunityByKey.get('pylon:'), ['amok', 'bleeding', 'charm', 'chill', 'frost', 'paralysis', 'poison', 'terror'], 'pylon carries INORGANIC + STATIC sets');
	assert.deepEqual(immunityByKey.get('yogFist:rotting'), ['ooze'], 'rotting fist carries the ACIDIC set');
	assert.deepEqual(immunityByKey.get('yogFist:rusted'), ['bleeding', 'poison'], 'rusted fist carries the INORGANIC pair');
	const { monsterBuffImmune } = require('./simulation/buffs.js');
	assert.equal(monsterBuffImmune('skeleton', undefined, 'bleeding'), true, 'skeleton refuses bleeding');
	assert.equal(monsterBuffImmune('skeleton', undefined, 'poison'), true, 'skeleton refuses poison');
	assert.equal(monsterBuffImmune('rat', undefined, 'bleeding'), false, 'rat accepts bleeding');
	assert.equal(monsterBuffImmune(undefined, undefined, 'bleeding'), false, 'hero has no monster immunities');
	assert.equal(monsterBuffImmune('yogFist', 'rotting', 'ooze'), true, 'rotting fist refuses ooze');
	assert.equal(monsterBuffImmune('yogFist', 'burning', 'ooze'), false, 'burning fist accepts ooze');
	assert.equal(monsterBuffImmune('yogFist', 'burning', 'burning'), true, 'burning fist refuses burning');
	assert.equal(monsterBuffImmune('yogFist', 'bright', 'frost'), false, 'bright fist accepts frost - no Java immunity');
	assert.equal(monsterBuffImmune('yog', undefined, 'terror'), true, 'yog refuses terror');
	assert.equal(monsterBuffImmune('goo', undefined, 'terror'), false, 'goo accepts terror');
	assert.equal(monsterBuffImmune('tengu', undefined, 'roots'), true, 'tengu refuses roots');
	assert.equal(monsterBuffImmune('dm300', undefined, 'terror'), false, 'dm300 only resists terror for damage, still takes the buff');
	assert.equal(monsterBuffImmune('succubus', undefined, 'charm'), true, 'succubus refuses charm');
	assert.equal(monsterBuffImmune('piranha', undefined, 'burning'), true, 'piranha refuses burning');
	const { sandalsSeedChargeReq, sandalsCanUseSeed, feedSandalsSeed, sandalsRootChargeReq,
		sandalsNaturalismLevel, applySandalsNaturalismCharge, sandalsChargeCap, sandalsLevelCap } = require('./items/sandals.js');
	// `SandalsOfNature.seedChargeReqs`'s static block (tag `v3.3.8`), one row per seed class. This
	// pins the authored MWL table to Java's own numbers: the table drives both the `AC_ROOT` charge
	// gate and the "is this seed feedable at all" filter, so a drifted row would be a silent
	// gameplay change rather than a compile error.
	const sandalsSeedReqs = new Map(MWL_TABLE_ROWS('sandalsSeedReqs', 'seed').map((row) => [row.seed, Number(row.charge)]));
	assert.deepEqual([...sandalsSeedReqs.entries()].sort(), [
		['blindweed', 12], ['earthroot', 40], ['fadeleaf', 12], ['firebloom', 20], ['icecap', 20],
		['mageroyal', 12], ['rotberry', 8], ['sorrowmoss', 20], ['starflower', 40], ['stormvine', 20],
		['sungrass', 80], ['swiftthistle', 20],
	].sort(), 'the authored seed-charge table equals Java\'s seedChargeReqs');
	for (const [seed, charge] of sandalsSeedReqs) assert.equal(sandalsSeedChargeReq(seed), charge, `charge requirement for ${seed}`);
	assert.equal(sandalsSeedChargeReq('blandfruit'), null, 'an unmapped kind has no requirement');
	assert.equal(sandalsChargeCap(), 100);
	assert.equal(sandalsLevelCap(), 3);
	// Java's `naturalismLevel`: 0 with no artifact, -1 for a cursed pair, `itemLevel()+1` otherwise.
	assert.equal(sandalsNaturalismLevel(undefined), 0);
	assert.equal(sandalsNaturalismLevel({ level: 0 }), 1);
	assert.equal(sandalsNaturalismLevel({ level: 3 }), 4);
	assert.equal(sandalsNaturalismLevel({ level: 2, cursed: true }), -1);
	// `ArtifactBuff.isCursed()` is `MagicImmune == null && cursed`, so a cursed pair under AntiMagic
	// is NOT cursed for `HighGrass.trample`'s purposes and keeps the full loot scaling - while still
	// gaining no charge, which is the one case where Java's two checks disagree.
	assert.equal(sandalsNaturalismLevel({ level: 2, cursed: true }, true), 3, 'AntiMagic clears the curse for loot');
	assert.equal(sandalsNaturalismLevel({ level: 2 }, true), 3);
	// `Naturalism.charge()`: `(3+level)/6` per trampled grass, banked in whole units at the cap.
	const grassSandals = { level: 0, charge: 0, partialCharge: 0 };
	applySandalsNaturalismCharge(grassSandals, 1, false);
	assert.equal(grassSandals.charge, 0);
	assert.equal(grassSandals.partialCharge, 0.5, 'half a charge per grass at +0');
	applySandalsNaturalismCharge(grassSandals, 1, false);
	assert.equal(grassSandals.charge, 1, 'two tramples bank one whole charge at +0');
	assert.equal(grassSandals.partialCharge, 0);
	const maxedSandals = { level: 3, charge: 100, partialCharge: 0 };
	applySandalsNaturalismCharge(maxedSandals, 1, false);
	assert.equal(maxedSandals.charge, 100);
	assert.equal(maxedSandals.partialCharge, 0, 'a full pair banks nothing further');
	const cursedSandals = { level: 3, charge: 0, partialCharge: 0, cursed: true };
	applySandalsNaturalismCharge(cursedSandals, 1, false);
	assert.equal(cursedSandals.charge, 0, 'cursed footwear gains no charge');
	const immuneSandals = { level: 3, charge: 0, partialCharge: 0 };
	applySandalsNaturalismCharge(immuneSandals, 1, true);
	assert.equal(immuneSandals.charge, 0, 'AntiMagic gains no charge');
	const ringedSandals = { level: 0, charge: 0, partialCharge: 0 };
	applySandalsNaturalismCharge(ringedSandals, 1.175, false);
	assert.equal(ringedSandals.partialCharge, 0.5 * 1.175, 'the energy-ring multiplier scales the gain');
	// `canUseSeed()`: never a kind the footwear already holds; at the level cap, never the attuned
	// kind either - which is what stops a maxed pair from being fed its own current seed forever.
	assert.equal(sandalsCanUseSeed({ level: 0, seeds: [] }, 'rotberry'), true);
	assert.equal(sandalsCanUseSeed({ level: 0, seeds: ['rotberry'] }, 'rotberry'), false);
	assert.equal(sandalsCanUseSeed({ level: 3, seeds: [], curSeedEffect: 'rotberry' }, 'rotberry'), false);
	assert.equal(sandalsCanUseSeed({ level: 3, seeds: [], curSeedEffect: 'sungrass' }, 'rotberry'), true);
	assert.equal(sandalsCanUseSeed({ level: 0, seeds: [] }, 'blandfruit'), false);
	// `itemSelector.onSelect()`: the third seed at +0 clears the list and levels the artifact.
	const fedSandals = { level: 0, seeds: [] };
	assert.equal(feedSandalsSeed(fedSandals, 'rotberry'), false, 'one seed is not enough at +0');
	assert.equal(feedSandalsSeed(fedSandals, 'firebloom'), false, 'two are not either');
	assert.equal(feedSandalsSeed(fedSandals, 'icecap'), true, 'the third reaches `3 + level()*3`');
	assert.equal(fedSandals.level, 1);
	assert.deepEqual(fedSandals.seeds, [], 'the list empties on the level');
	assert.equal(fedSandals.curSeedEffect, 'icecap', 'the last fed seed stays attuned');
	assert.equal(sandalsRootChargeReq(fedSandals), 20, 'the attuned seed sets the root cost');
	assert.equal(sandalsRootChargeReq({ level: 0, seeds: [] }), null, 'nothing attuned means no root at all');
	// At the cap the list stops growing, so no further level is reachable however much is fed.
	const cappedSandals = { level: 3, seeds: [] };
	for (const seed of sandalsSeedReqs.keys()) {
		assert.equal(feedSandalsSeed(cappedSandals, seed), false, `no further level once capped (${seed})`);
	}
	assert.equal(cappedSandals.level, 3);
// The moved window flow (`SandalsFlowContext`, the file-size refactor's eighth extraction):
// driven headlessly through scripted pickers, with the scene seams stubbed.
const { useSandalsFlow } = require('./items/sandals.js');
function sandalsDrive(overrides = {}, pickScript = []) {
	const log = [];
	const sandals = { level: 0, seeds: [], charge: 100, curSeedEffect: 'firebloom', ...overrides.sandals };
	const seeds = overrides.seeds ?? [{ instanceId: 'seed:1', quantity: 1, sourceClass: 'Firebloom' }];
	const picks = [...pickScript];
	const ctx = {
		magicImmune: false,
		heroPos: { x: 5, y: 5 },
		sandalsOf: () => sandals,
		seedKind: (sourceClass) => (sourceClass ? sourceClass.toLowerCase() : null),
		carriedSeeds: () => seeds,
		findSeed: (instanceId) => seeds.find((s) => (s.instanceId ?? undefined) === (instanceId ?? undefined)),
		consumeSeed: (instanceId) => { const s = seeds.find((x) => (x.instanceId ?? undefined) === (instanceId ?? undefined)); if (s) s.quantity -= 1; },
		openPicker: (title, entries, onPick) => { log.push(`picker:${title}:${entries.map((e) => e.instanceId ?? e.id).join(',')}`); const want = picks.shift(); onPick(entries[want ?? 0]); },
		beginAim: (opts) => { log.push(`aim:${opts.range}`); ctx.aimOpts = opts; },
		isCellVisible: () => true,
		plantRootSeed: (cell, kind) => { log.push(`plant:${cell.x},${cell.y}:${kind}`); },
		dispelInvisibility: () => { log.push('uncloak'); },
		spendTurn: () => { log.push('turn'); },
		say: (line, level) => { log.push(`say:${level}:${line}`); },
		t: (key, params) => (params ? `${key}?${Object.values(params).join(',')}` : key),
		...overrides.ctx,
	};
	return { ctx, log, sandals, seeds };
}
// Feed path: the choice picker offers feed+root, the scripted feed pick opens the seed picker,
// and confirming consumes the seed, attunes it and spends the turn.
{
	const { ctx, log, sandals, seeds } = sandalsDrive({}, [0, 0]);
	useSandalsFlow(ctx);
	assert.ok(log[0].startsWith('picker:items.artifacts.sandalsofnature.name:sandals-feed,sandals-root'), `choice rows, got ${log[0]}`);
	assert.ok(log[1].startsWith('picker:items.artifacts.sandalsofnature.prompt:seed:1'), `seed row, got ${log[1]}`);
	assert.equal(seeds[0].quantity, 0, 'the fed seed is consumed');
	assert.equal(sandals.curSeedEffect, 'firebloom', 'the fed kind stays attuned');
	assert.ok(log.includes('turn'), 'feeding spends the turn');
}
// Root path: the scripted root pick arms the aimer, and confirming a visible in-range cell
// plants the attuned kind, pays its charge, uncloaks and spends the turn.
{
	const { ctx, log, sandals } = sandalsDrive({}, [1]);
	useSandalsFlow(ctx);
	assert.ok(log[0].endsWith('sandals-feed,sandals-root'), `root offered, got ${log[0]}`);
	assert.equal(log[1], 'aim:3', `root aims at the authored range, got ${log[1]}`);
	ctx.aimOpts.onConfirm({ x: 6, y: 5 });
	assert.ok(log.includes('plant:6,5:firebloom'), 'the attuned kind plants');
	assert.equal(sandals.charge, 80, 'firebloom pays its own 20 charge');
	assert.ok(log.includes('uncloak'), 'rooting dispels invisibility');
	assert.ok(log.filter((l) => l === 'turn').length === 1, 'one turn for the whole root');
}
// Refusals: AntiMagic never opens the picker; a cursed pair with no root reports low charge;
// an out-of-range confirm warns and plants nothing.
{
	const immune = sandalsDrive({ ctx: { magicImmune: true } }, [0]);
	useSandalsFlow(immune.ctx);
	assert.ok(!immune.log.some((l) => l.startsWith('picker:')), 'AntiMagic opens nothing');
	const cursed = sandalsDrive({ sandals: { level: 0, seeds: [], charge: 0, curSeedEffect: 'firebloom', cursed: true } }, []);
	useSandalsFlow(cursed.ctx);
	assert.ok(cursed.log.some((l) => l.includes('low_charge')), `cursed+uncharged reports low charge, got ${cursed.log}`);
	const fresh = sandalsDrive({}, [1]);
	useSandalsFlow(fresh.ctx);
	fresh.ctx.aimOpts.onConfirm({ x: 50, y: 50 });
	assert.ok(fresh.log.some((l) => l.includes('out_of_range')), 'a far cell refuses');
	assert.ok(!fresh.log.some((l) => l.startsWith('plant:')), 'refused roots plant nothing');
// The moved chains flow (`ChainsFlowContext`, the file-size refactor's tenth extraction):
// driven headlessly on a stub 10x10 level with a scripted aimer.
const { useChainsFlow } = require('./items/chains.js');
{
	const chainAdapterSource = readFileSync(join(root, 'src/scenes/dungeon/hero/inventoryQuickslot.ts'), 'utf8');
	assert.match(chainAdapterSource, /artifactProc:\s*\(enemy\)\s*=>\s*applyArtifactProc\(scene, enemy as Creature\)/);
}
function chainsDrive(overrides = {}, pickCell = { x: 4, y: 0 }) {
	const log = [];
	const flags = { turns: 0, uncloaked: false, rings: 0, shaken: false, heroAt: { x: 0, y: 0 }, procs: [], order: [] };
	const chains = { level: 0, charge: 10, ...overrides.chains };
	const creatures = overrides.creatures ?? { '4,0': { x: 4, y: 0, kind: 'rat' } };
	const ctx = {
		magicImmune: false,
		heroPos: { x: 0, y: 0 },
		levelSize: { width: 10, height: 10 },
		heroRooted: false,
		chainsOf: () => chains,
		beginAim: (opts) => { log.push(`aim:${opts.range}`); ctx.aimOpts = opts; },
		isCellExploredOrVisible: () => true,
		isCellPassable: (x, y) => x < 9 && y < 9,
		isImmovableKind: (kind) => kind === 'statue',
		reachableFromHero: () => true,
		traceTo: (x, y) => {
			const cells = [];
			const dx = Math.sign(x), dy = Math.sign(y);
			let cx = 0, cy = 0;
			while (cx !== x) { cx += dx; cells.push({ x: cx, y: cy }); }
			while (cy !== y) { cy += dy; cells.push({ x: cx, y: cy }); }
			return cells;
		},
		creatureAt: (x, y) => creatures[`${x},${y}`] ?? null,
		moveHeroTo: (cell) => { flags.heroAt = { ...cell }; },
		pullEnemyTo: (enemy, dest) => { flags.order.push('pull'); log.push(`pull:${enemy.x},${enemy.y}->${dest.x},${dest.y}`); },
		shake: () => { flags.shaken = true; },
		armEnhancedRings: () => { flags.rings++; },
		artifactProc: (...args) => { flags.order.push('proc'); flags.procs.push(args); },
		dispelInvisibility: () => { flags.uncloaked = true; },
		spendTurn: () => { flags.order.push('turn'); flags.turns++; },
		say: (line, level) => { log.push(`say:${level}:${line}`); },
		t: (key) => key,
		...overrides.ctx,
	};
	useChainsFlow(ctx);
	if (ctx.aimOpts) ctx.aimOpts.onConfirm(pickCell);
	return { ctx, log, chains, flags };
}
// Enemy pull: the first free path cell takes the victim, costing its distance in charge.
{
	const d = chainsDrive();
	assert.equal(d.log[0], 'aim:10', `the aimer opens over the whole floor, got ${d.log[0]}`);
	assert.ok(d.log.includes('pull:4,0->2,0'), `the rat slides to the first free cell, got ${d.log}`);
	assert.equal(d.chains.charge, 8, 'a 2-distance pull pays 2 charge');
	assert.ok(d.flags.turns === 1 && d.flags.uncloaked && d.flags.rings === 1, 'one turn, uncloaked, rings armed');
	assert.deepEqual(d.flags.procs, [[d.ctx.creatureAt(4, 0), 0, 2]], 'a successful enemy pull runs Artifact.artifactProc with Java’s charge use');
	assert.deepEqual(d.flags.order, ['pull', 'proc', 'turn'], 'proc the pulled target before the port synchronously advances the turn');
}
// Self-grab: a cell beside the east wall pulls the hero himself there for its distance.
{
	const d = chainsDrive({ creatures: {} }, { x: 8, y: 8 });
	assert.ok(d.flags.heroAt.x === 8 && d.flags.heroAt.y === 8, 'the hero lands on the grabbed cell');
	assert.equal(d.chains.charge, 2, 'an 8-distance grab pays 8 charge');
	assert.equal(d.flags.turns, 1);
	assert.deepEqual(d.flags.procs, [], 'a self-grab does not proc on a creature');
}
// Refusals: rooted shakes, walls and grab-less cells refuse, short charge refuses, statues
// cannot be pulled, the unreachable cannot be reached, and the gates never aim.
{
	const rooted = chainsDrive({ ctx: { heroRooted: true } }, { x: 8, y: 8 });
	assert.ok(rooted.flags.shaken && rooted.log.some((l) => l.includes('rooted')), 'roots shake and refuse');
	const wall = chainsDrive({ creatures: {} }, { x: 9, y: 9 });
	assert.ok(wall.log.some((l) => l.includes('inside_wall')), 'walls refuse');
	const bare = chainsDrive({ creatures: {} }, { x: 2, y: 2 });
	assert.ok(bare.log.some((l) => l.includes('nothing_to_grab')), 'open ground has nothing to grab');
	const poor = chainsDrive({ chains: { charge: 1 }, creatures: {} }, { x: 8, y: 8 });
	assert.ok(poor.log.some((l) => l.includes('no_charge')), 'short charge refuses');
	assert.equal(poor.flags.turns, 0, 'refusals spend nothing');
	const statue = chainsDrive({ creatures: { '4,0': { x: 4, y: 0, kind: 'statue' } } });
	assert.ok(statue.log.some((l) => l.includes('cant_pull')), 'statues cannot be pulled');
	assert.deepEqual(statue.flags.procs, [], 'an immovable target does not proc');
	const far = chainsDrive({ ctx: { reachableFromHero: () => false } });
	assert.ok(far.log.some((l) => l.includes('cant_reach')), 'the unreachable refuses');
	const cursed = chainsDrive({ chains: { charge: 10, cursed: true } });
	assert.ok(cursed.log.some((l) => l.includes('cursed')), 'cursed reports');
	const immune = chainsDrive({ ctx: { magicImmune: true } });
	assert.ok(!immune.log.some((l) => l.startsWith('aim:')), 'AntiMagic opens nothing');
// The moved horn flow (`HornFlowContext`, the file-size refactor's eleventh extraction):
// driven headlessly through scripted pickers, with hunger scripted at 500.
const { useHornFlow, hornChargeCap, hornSatietyPerCharge } = require('./items/horn.js');
assert.equal(hornChargeCap({ level: 0 }), 5, 'the horn holds 5 at +0');
assert.equal(hornChargeCap({ level: 3 }), 6, 'and half a charge per level');
assert.equal(hornSatietyPerCharge(), 90, 'STARVING over the authored divisor of 5');
function hornDrive(overrides = {}, pickScript = [0]) {
	const log = [];
	let hunger = overrides.hunger ?? 500;
	const horn = { level: 0, charge: 10, ...overrides.horn };
	const bag = overrides.bag ?? [{ id: 'meatPie', instanceId: 'food:1', quantity: 1, identified: true }];
	const flags = { turns: [], healed: 0, rings: 0 };
	const picks = [...pickScript];
	const ctx = {
		magicImmune: false,
		hornOf: () => horn,
		openPicker: (title, entries, onPick) => { log.push(`picker:${title}:${entries.map((e) => e.instanceId).join(',')}`); onPick(entries[picks.shift() ?? 0]); },
		carriedFoods: () => bag.map((item) => ({ ...item })),
		findFood: (id, instanceId) => bag.find((item) => item.id === id && (item.instanceId ?? undefined) === (instanceId ?? undefined)),
		consumeFood: (id, instanceId) => { const food = bag.find((item) => item.id === id && (item.instanceId ?? undefined) === (instanceId ?? undefined)); if (food) food.quantity -= 1; },
		get hunger() { return hunger; },
		set hunger(value) { hunger = value; },
		applyMealEaten: () => { log.push('meal'); return 0; },
		showHeal: (amount) => { flags.healed += amount; },
		hasFastEating: () => false,
		armEnhancedRings: () => { flags.rings++; },
		spendTurn: (cost) => { flags.turns.push(cost); },
		say: (line, level) => { log.push(`say:${level}:${line}`); },
		t: (key) => key,
		...overrides.ctx,
	};
	useHornFlow(ctx);
	return { ctx, log, flags, horn, bag, get hunger() { return hunger; } };
}
// Eat: five charges for a 500 hunger pool at 90 a charge, the meal fires, 3 turns.
// Snack: exactly one charge either way.
{
	const eat = hornDrive({}, [0]);
	assert.ok(eat.log[0].endsWith('horn-eat,horn-snack,horn-store'), `all three rows, got ${eat.log[0]}`);
	assert.equal(eat.hunger, 50, 'five charges cover 450 hunger');
	assert.equal(eat.horn.charge, 5, 'the rest stays');
	assert.ok(eat.log.includes('meal'), 'the meal talents fire');
	assert.deepEqual(eat.flags.turns, [3], 'a slow meal costs 3');
	assert.equal(eat.flags.rings, 1);
	const fastMeal = hornDrive({ ctx: { hasFastEating: () => true } }, [0]);
	assert.deepEqual(fastMeal.flags.turns, [1], 'a fast meal talent, including ENLIGHTENING_MEAL, reduces Horn eating to one turn');
	const snack = hornDrive({}, [1]);
	assert.equal(snack.hunger, 410, 'one charge is 90 hunger');
	assert.equal(snack.horn.charge, 9);
	assert.deepEqual(snack.flags.turns, [3]);
}
// The scene adapter deliberately shares ordinary food's complete six-talent gate.
{
	const sceneQuickslotSource = readFileSync(join(root, 'src/scenes/dungeon/hero/inventoryQuickslot.ts'), 'utf8');
	assert.match(sceneQuickslotSource, /hasFastEating:\s*\(\)\s*=>\s*MEAL_TALENTS\.some\(\(id\)\s*=>\s*scene\.talentRank\(id\)\s*>\s*0\)/);
}
// Store: a meat pie banks 900 plus the full-belly bonus, leveling the horn four times.
{
	const store = hornDrive({}, [2, 0]);
	assert.ok(store.log[1].startsWith('picker:items.artifacts.hornofplenty.prompt:food:1'), `the pie is offered, got ${store.log[1]}`);
	assert.equal(store.bag[0].quantity, 0, 'the pie is consumed');
	assert.equal(store.horn.level, 4, '1200 energy is four levels');
	assert.equal(store.horn.storedFoodEnergy, 0, 'nothing banked past the whole levels');
	assert.ok(store.log.some((l) => l.includes('levelup')), 'the levels are announced');
}
// Refusals: an empty capped horn reports no food; AntiMagic never opens the picker;
// a cursed horn keeps eat and snack but loses the store row.
{
	const empty = hornDrive({ horn: { level: 10, charge: 0 } });
	assert.ok(empty.log.some((l) => l.includes('no_food')), `empty and capped reports, got ${empty.log}`);
	const immune = hornDrive({ ctx: { magicImmune: true } });
	assert.ok(!immune.log.some((l) => l.startsWith('picker:')), 'AntiMagic opens nothing');
	const cursed = hornDrive({ horn: { charge: 10, cursed: true } });
	assert.ok(cursed.log[0].endsWith('horn-eat,horn-snack'), `cursed loses only store, got ${cursed.log[0]}`);
// The moved armband flow (`ArmbandFlowContext`, the file-size refactor's twelfth extraction):
// driven headlessly with a scripted aimer and stub loot tables.
const { useArmbandFlow, armbandLootChance, armbandLootPick } = require('./items/armband.js');
function armbandDrive(overrides = {}, confirmCell = { x: 1, y: 0 }) {
	const log = [];
	const spawns = [];
	const buffs = [];
	const armband = { level: 0, charge: 10, exp: 0, ...overrides.armband };
	const victim = overrides.victim !== undefined ? overrides.victim : { x: 1, y: 0, kind: 'rat', seesHero: false };
	const drops = { ...overrides.drops };
	const ctx = {
		armbandOf: () => armband,
		beginAim: (opts) => { log.push(`aim:${opts.range}`); ctx.aimOpts = opts; },
		creatureAt: (x, y) => (victim && x === victim.x && y === victim.y ? victim : null),
		lootMultiplier: () => 1,
		heroLevel: () => 1,
		mobLoot: (kind) => [{ chance: 2, kind: 'gold' }].filter(() => kind === victim?.kind),
		lootDecay: () => undefined,
		monsterMaxLvl: () => 10,
		limitedDropCount: () => 0,
		bumpLimitedDrop: (kind) => { drops[kind] = (drops[kind] ?? 0) + 1; },
		spawnLoot: (kind, x, y, item) => { spawns.push({ kind, x, y, item }); },
		groundKindName: (kind) => kind,
		addCreatureBuff: (creature, id, duration) => { buffs.push([id, duration]); },
		dispelInvisibility: () => { log.push('uncloak'); },
		say: (line, level) => { log.push(`say:${level}:${line}`); },
		t: (key) => key,
		...overrides.ctx,
	};
	useArmbandFlow(ctx);
	if (ctx.aimOpts) ctx.aimOpts.onConfirm(confirmCell);
	return { ctx, log, spawns, buffs, armband, victim, drops };
}
// A surprised steal at double charge chance always lands: the drop spawns, the victim is
// marked and dazed, the charge pays, and 3+2 exp banks short of the 10-exp level.
{
	const d = armbandDrive();
	assert.equal(d.log[0], 'aim:1', `the aimer opens at melee range, got ${d.log[0]}`);
	assert.deepEqual(d.spawns, [{ kind: 'gold', x: 1, y: 0, item: undefined }], 'the loot spawns under the victim');
	assert.equal(d.victim.armbandStolen, true, 'the victim is marked stolen');
	assert.deepEqual(d.buffs, [['daze', 5], ['cripple', 5]], 'surprise stretches the debuffs to 5');
	assert.equal(d.armband.charge, 9, 'the steal costs one charge');
	assert.equal(d.armband.exp, 5, '3 base plus the 2 surprise bonus');
	assert.equal(d.armband.level ?? 0, 0, '5 exp stays below the 10-exp level');
	assert.ok(d.log.some((l) => l.includes('stole_item')), 'the theft is announced');
}
// A robbed victim, an overleveled hero, and an empty cell all refuse the loot - but the
// mark, the debuffs and the charge still apply, exactly like the success path.
{
	const robbed = armbandDrive({ victim: { x: 1, y: 0, kind: 'rat', seesHero: false, armbandStolen: true } });
	assert.ok(robbed.log.some((l) => l.includes('no_steal')), 'the robbed yield no loot');
	assert.equal(robbed.armband.charge, 9, '...yet the attempt still costs a charge');
	assert.deepEqual(robbed.buffs, [['daze', 5], ['cripple', 5]], '...and still dazes');
	const high = armbandDrive({ ctx: { heroLevel: () => 99 } });
	assert.ok(high.log.some((l) => l.includes('no_steal')), 'the overleveled find nothing worth taking');
	const empty = armbandDrive({ victim: null }, { x: 1, y: 0 });
	assert.ok(empty.log.some((l) => l.includes('no_target')), 'thin air refuses');
}
// Gates: cursed and uncharged never aim. The loot tables pick their own shapes.
{
	const cursed = armbandDrive({ armband: { charge: 10, cursed: true } });
	assert.ok(cursed.log.some((l) => l.includes('cursed')), 'cursed reports');
	const flat = armbandDrive({ armband: { charge: 0 } });
	assert.ok(flat.log.some((l) => l.includes('no_charge')), 'uncharged reports');
	const shape = armbandDrive();
	assert.equal(armbandLootChance(shape.ctx, 'warlock'), 0.5, 'warlocks steal at half');
	assert.equal(armbandLootChance(shape.ctx, 'rat'), 2, 'the stub table passes through');
	assert.equal(armbandLootChance(shape.ctx, 'ghost'), 0, 'unknown kinds steal nothing');
	assert.equal(armbandLootChance(shape.ctx, undefined), 0, 'kindless steals nothing');
	const warlockDrop = armbandLootPick(shape.ctx, 'warlock');
	assert.equal(warlockDrop?.kind, 'potion', 'warlocks brew potions');
	assert.ok(warlockDrop?.item && !warlockDrop.item.identified, 'unidentified, as Java leaves them');
	const scorpioDrop = armbandLootPick(shape.ctx, 'scorpio');
	assert.equal(scorpioDrop?.kind, 'potion');
	const succubusDrop = armbandLootPick(shape.ctx, 'succubus');
	assert.equal(succubusDrop?.kind, 'scroll', 'succubi carry scrolls');
// The moved rose flow (`RoseFlowContext`, the file-size refactor's thirteenth extraction):
// driven headlessly with a scripted picker and stub floor.
const { useRoseFlow, openRoseOutfitFlow, applyRoseGhostEquipment } = require('./items/rose.js');
function roseDrive(overrides = {}, pickScript = [0]) {
	const log = [];
	const flags = { turns: 0, uncloaked: false, refreshed: false, orders: [], spawnedAt: null, active: null };
	const rose = { level: 0, charge: 100, ...overrides.rose };
	let firstSummon = overrides.firstSummon ?? false;
	const ghost = overrides.ghost !== undefined ? overrides.ghost : null;
	const free = overrides.free ?? (() => true);
	const picks = [...pickScript];
	const ctx = {
		magicImmune: false,
		heroPos: { x: 5, y: 5 },
		levelSize: { width: 10, height: 10 },
		sadGhostComplete: true,
		roseOf: () => rose,
		roseTitle: () => 'rose',
		openPicker: (title, entries, onPick) => { log.push(`picker:${entries.map((e) => e.instanceId).join(',')}`); onPick(entries[picks.shift() ?? 0]); },
		isGhostAlive: () => ghost !== null && ghost.hp > 0,
		clearDeadGhost: () => { log.push('clearDead'); },
		isCellFree: (x, y) => free(x, y),
		spawnGhostAlly: (at) => { flags.spawnedAt = { ...at }; return ghost; },
		setActiveGhost: (g) => { flags.active = g; },
		activeGhost: () => ghost,
		directAlly: (g, cell, lines) => { flags.orders.push({ cell: { ...cell }, lines }); },
		heroLevel: () => 5,
		get roseFirstSummon() { return firstSummon; },
		set roseFirstSummon(value) { firstSummon = value; },
		beginAim: (opts) => { log.push(`aim:${opts.range}`); ctx.aimOpts = opts; },
		dispelInvisibility: () => { flags.uncloaked = true; },
		refresh: () => { flags.refreshed = true; },
		spendTurn: () => { flags.turns++; },
		say: (line, level) => { log.push(`say:${level}:${line}`); },
		t: (key) => key,
		...overrides.ctx,
	};
	useRoseFlow(ctx);
	return { ctx, log, flags, rose, ghost, get firstSummon() { return firstSummon; } };
}
// Summon: the picker offers summon alone, the ghost raises on a free neighbour with the
// level-0 statline, the charge pays, and the greetings follow Java (hello first, appeared on
// re-summon).
{
	const fresh = { sleeping: true, maxHp: 1, hp: 0, accuracy: 0, evasion: 0, damage: [0, 0], armor: [9, 9], isNPC: true, npcKind: 'ghost' };
	const d = roseDrive({ ghost: fresh });
	assert.ok(d.log[0].endsWith('rose-summon'), `summon alone, got ${d.log[0]}`);
	const at = d.flags.spawnedAt;
	assert.ok(at && Math.abs(at.x - 5) <= 1 && Math.abs(at.y - 5) <= 1 && (at.x !== 5 || at.y !== 5), `a free neighbour, got ${JSON.stringify(at)}`);
	assert.equal(fresh.sleeping, false, 'the ghost wakes');
	assert.equal(fresh.isNPC, false, 'and stops being an NPC');
	assert.equal(fresh.npcKind, undefined, 'with no NPC kind left');
	assert.deepEqual([fresh.maxHp, fresh.hp, fresh.accuracy, fresh.evasion, fresh.damage, fresh.armor],
		[20, 20, 14, 9, [0, 5], [0, 0]], 'the level-0 statline');
	assert.equal(d.flags.active, fresh, 'the scene is told who lives now');
	assert.equal(d.rose.charge, 0, 'the summon spends the charge');
	assert.ok(d.log.some((l) => l.includes('ghosthero.hello')), 'first meetings greet, per Java');
	assert.equal(d.firstSummon, true, 'and latch');
	assert.ok(d.flags.turns === 1 && d.flags.uncloaked && d.flags.refreshed, 'one turn, uncloaked, refreshed');
	const fallen = { sleeping: false, maxHp: 20, hp: 0, accuracy: 14, evasion: 9, damage: [0, 5], armor: [0, 0] };
	const again = roseDrive({ ghost: fallen, firstSummon: true });
	assert.ok(again.log.some((l) => l.includes('ghosthero.appeared')), 'a re-summoned ghost appears');
	assert.equal(fallen.hp, 20, 'and rises at full health');
}
// Direct: a live ghost adds the order row, and confirming scripts all three yell lines.
{
	const ghost = { sleeping: false, maxHp: 20, hp: 20, accuracy: 14, evasion: 9, damage: [0, 5], armor: [0, 0] };
	const d = roseDrive({ ghost }, [0]);
	assert.ok(d.log[0].includes('rose-direct,rose-outfit'), `direct and outfit while summoned, got ${d.log[0]}`);
	assert.equal(d.log[1], 'aim:10', 'orders aim over the whole floor');
	d.ctx.aimOpts.onConfirm({ x: 7, y: 5 });
	assert.equal(d.flags.orders.length, 1, 'one order issued');
	const lines = d.flags.orders[0].lines;
	assert.ok(/^items\.artifacts\.driedrose\$ghosthero\.directed_position_[1-5]$/.test(lines.defend), `a numbered yell, got ${lines.defend}`);
	assert.ok(lines.follow.includes('directed_follow') && lines.attack.includes('directed_attack'), 'all three orders scripted');
	assert.deepEqual(d.flags.orders[0].cell, { x: 7, y: 5 });
	const unidentifiedRose = roseDrive({ ghost, rose: { identified: false } });
	assert.ok(!unidentifiedRose.log[0].includes('rose-outfit'), 'Java hides AC_OUTFIT until the rose is identified');
	const cursedRose = roseDrive({ ghost, rose: { cursed: true } });
	assert.ok(!cursedRose.log[0].includes('rose-outfit'), 'Java hides AC_OUTFIT while the rose is cursed');
}
// Outfit: Java exposes weapon/armor selectors, refuses unique gear with its own message,
// and equips an eligible backpack instance on the ghost without consuming a hero turn.
{
	const gear = [
		{ id: 'weaponReward', instanceId: 'good-sword', sourceClass: 'Sword', tier: 1, level: 0, quantity: 1, slot: 'weapon', identified: true, cursedKnown: true },
		{ id: 'weaponReward', instanceId: 'unique-bow', sourceClass: 'SpiritBow', tier: 1, level: 0, quantity: 1, slot: 'weapon', identified: true, cursedKnown: true },
	];
	const ghost = { hp: 20, maxHp: 20, roseWeapon: undefined, roseArmor: undefined };
	const picks = [];
	const messages = [];
	const equipped = [];
	const ctx = {
		roseOf: () => ({ level: 0 }), activeGhost: () => ghost, bagItems: () => gear,
		openPicker: (title, entries, onPick) => picks.push({ title, entries, onPick }),
		equipGhost: (slot, selected) => equipped.push({ slot, selected }),
		t: (key) => key, say: (line) => messages.push(line),
	};
	openRoseOutfitFlow(ctx);
	picks[0].onPick(picks[0].entries.find((entry) => entry.instanceId === 'rose-outfit-weapon'));
	assert.equal(picks[1].entries.length, 2, 'the picker shows eligible and refused weapons for Java-like feedback');
	picks[1].onPick(picks[1].entries.find((entry) => entry.instanceId === 'unique-bow'));
	assert.ok(messages[0].endsWith('cant_unique'), 'unique rewards get the Java refusal');
	picks[1].onPick(picks[1].entries.find((entry) => entry.instanceId === 'good-sword'));
	assert.deepEqual(equipped[0], { slot: 'weapon', selected: { id: 'weaponReward', instanceId: 'good-sword', sourceClass: 'Sword', tier: 1, level: 0, identified: true, cursedKnown: true } });
	const statGhost = {};
	applyRoseGhostEquipment(statGhost, {
		level: 0,
		ghostWeapon: { id: 'weaponReward', sourceClass: 'sword', tier: 1, level: 0 },
		ghostArmor: { id: 'armor', sourceClass: 'armor', tier: 1, level: 1 },
	}, 5);
	assert.deepEqual({ str: statGhost.str, accuracy: statGhost.accuracy, evasion: statGhost.evasion, damage: statGhost.damage,
		strReq: statGhost.strReq, weaponDefense: statGhost.weaponDefense, reach: statGhost.reach, attackDelay: statGhost.attackDelay,
		armor: statGhost.armor, roseWeapon: statGhost.roseWeapon?.sourceClass, roseArmor: statGhost.roseArmor?.tier },
	{ str: 13, accuracy: 14, evasion: 9, damage: [1, 10], strReq: 10, weaponDefense: 0, reach: 1, attackDelay: 1,
		armor: [1, 3], roseWeapon: 'sword', roseArmor: 1 }, 'GhostHero uses its own stored weapon/armor stats');
}
// Refusals: no quest, no charge, no room, and AntiMagic each name their own line.
{
	const quest = roseDrive({ ctx: { sadGhostComplete: false } });
	assert.ok(quest.log.some((l) => l.includes('desc_no_quest')), `the quest gate names itself, got ${quest.log}`);
	const flat = roseDrive({ rose: { level: 0, charge: 50 } });
	assert.ok(flat.log.some((l) => l.includes('no_charge')), 'half charge refuses');
	const boxed = roseDrive({ free: () => false });
	assert.ok(boxed.log.some((l) => l.includes('no_space')), 'no free neighbour refuses');
	assert.equal(boxed.flags.turns, 0, 'and spends nothing');
	const immune = roseDrive({ ctx: { magicImmune: true } });
	assert.ok(immune.log.some((l) => l.includes('no_charge')), 'AntiMagic undercharges like Java');
}
// The moved beacon flow (`BeaconFlowContext`, the file-size refactor's fourteenth extraction):
// driven headlessly with a scripted picker and stub floor.
const { useBeaconFlow, useReturningBeaconFlow, beaconChargeCap, beaconZapCost, beaconZapRange, beaconTeleportBlocked, beaconAdjacentEnemy } = require('./items/beacon.js');
//The `large` actor-flag set, read off the MWL source so this stub tracks the same
//single source of truth the scene reads through `LARGE_KINDS`.
const beaconLargeKinds = new Set((/apply_to: "large",[\s\S]*?set: "([^"]*)"/.exec(readFileSync(new URL('../src/content/actor-rules.mwl', import.meta.url), 'utf8'))?.[1] ?? '').split(',').map((entry) => entry.trim()).filter(Boolean));
function beaconDrive(overrides = {}, pickScript = [0]) {
	const log = [];
	const flags = { aim: null, moved: [], teleports: [], relocated: null, traveled: null, rootsCleared: false, uncloaked: false, turns: 0, consumed: false };
	const beacon = { level: 0, charge: 10, ...overrides.beacon };
	const spell = overrides.spell !== undefined ? overrides.spell : null;
	// Every anchored spell went through the set path, which always writes `returnBranch: 0`
	// (this port has no branches) - fixtures model post-set spells, so they carry it too.
	if (spell && spell.returnDepth !== undefined && spell.returnBranch === undefined) spell.returnBranch = 0;
	const creatures = overrides.creatures ?? {};
	const picks = [...pickScript];
	const ctx = {
		depth: 5,
		heroPos: { x: 5, y: 5 },
		inBranch: false,
		beaconOf: () => beacon,
		beaconTitle: () => 'beacon',
		openPicker: (title, entries, onPick) => { log.push(`picker:${entries.map((e) => e.instanceId).join(',')}`); onPick(entries[picks.shift() ?? 0]); },
		beginAim: (opts) => { flags.aim = opts; log.push(`aim:${opts.range}`); },
		cellIndex: (x, y) => y * 10 + x,
		gridWidth: () => 10,
		isBossDepth: () => false,
		//The flow context's LARGE read over the MWL set above; the rusted-fist clause
		//mirrors `isLargeCreature`, since this harness never loads `monsters.js`.
		isLargeKind: (kind, yogFistType) => (kind === 'yogFist' && yogFistType === 'rusted') || (kind !== undefined && beaconLargeKinds.has(kind)),
		hasAmulet: () => false,
		creatureAt: (x, y) => creatures[`${x},${y}`] ?? null,
		isImmovableKind: (kind) => kind === 'statue',
		randomFreeCellNear: overrides.freeCell ?? (() => ({ x: 1, y: 1 })),
		moveHeroTo: (cell) => { flags.moved.push({ ...cell }); },
		playHeroTeleport: (from, to) => { flags.teleports.push({ who: 'hero' }); },
		playCreatureTeleport: (from, to, x, y) => { flags.teleports.push({ who: 'mob', at: { x, y } }); },
		moveCreatureTo: (x, y, cell) => { flags.moved.push({ from: { x, y }, to: { ...cell } }); },
		displaceMob: (id, cell) => { flags.moved.push({ id, to: { ...cell } }); },
		passable: overrides.passable ?? (() => true),
		relocateHero: (x, y) => { flags.relocated = { x, y }; },
		travelToDepth: (returnDepth, arrival) => { flags.traveled = { depth: returnDepth, arrival }; },
		returningBeaconOf: () => spell,
		consumeReturningBeacon: () => { flags.consumed = true; },
		onScrollUsed: (factor, chance) => { (flags.spellTalentCalls ??= []).push([factor, chance]); },
		spendTurn: () => { flags.turns++; },
		clearRoots: () => { flags.rootsCleared = true; },
		dispelInvisibility: () => { flags.uncloaked = true; },
		say: (line, level) => { log.push(`say:${level}:${line}`); },
		t: (key) => key,
		...overrides.ctx,
	};
	if (typeof ctx.mobsAt !== 'function') ctx.mobsAt = (x, y) => creatures[`${x},${y}`] ? [creatures[`${x},${y}`]] : [];
	useBeaconFlow(ctx, undefined);
	return { ctx, log, flags, beacon, spell };
}
// Formulas: the cap levels to 10, the zap costs 1 down to depth 20 and 2 deeper.
{
	assert.equal(beaconZapCost(5), 1, 'shallow zaps cost 1');
	assert.equal(beaconZapCost(21), 2, 'past depth 20 they cost 2');
	assert.equal(beaconChargeCap({ level: 99 }), beaconChargeCap({ level: 10 }), 'the cap levels at 10');
	assert.ok(beaconZapRange() > 0, 'the zap has a reach');
}
// Rows: a charged, unanchored beacon offers zap plus set; a flat one offers set alone.
{
	const d = beaconDrive();
	assert.ok(d.log[0].endsWith('beacon-zap,beacon-set'), `zap plus set, got ${d.log[0]}`);
	const flat = beaconDrive({ beacon: { level: 0, charge: 0 } });
	assert.ok(flat.log[0].endsWith('beacon-set') && !flat.log[0].includes('zap'), `set alone when flat, got ${flat.log[0]}`);
	const anchored = beaconDrive({ beacon: { level: 0, charge: 10, returnDepth: 3, returnPos: 55, returnX: 5, returnY: 5 } });
	assert.ok(anchored.log[0].endsWith('beacon-zap,beacon-set,beacon-return'), `the anchor adds return, got ${anchored.log[0]}`);
}
// Set: picking it anchors depth and cell with the return line; the blocks name themselves.
{
	const d = beaconDrive({}, [1]);
	assert.equal(d.beacon.returnDepth, 5, 'the anchor records the depth');
	assert.deepEqual([d.beacon.returnX, d.beacon.returnY, d.beacon.returnPos], [5, 5, 55], 'and the hero cell');
	assert.ok(d.log.some((l) => l.includes('lloydsbeacon.return')), 'with the return line');
	const boss = beaconDrive({ ctx: { isBossDepth: () => true } }, [1]);
	assert.ok(boss.log.some((l) => l.includes('preventing')), 'boss depths refuse');
	assert.equal(boss.beacon.returnDepth, undefined, 'and anchor nothing');
	const guarded = beaconDrive({ creatures: { '6,5': { kind: 'rat' } } }, [1]);
	assert.ok(guarded.log.some((l) => l.includes('creatures')), 'an adjacent enemy refuses');
}
// Zap: picking it aims, and confirming on the hero pays, unroots, moves, and plays the effect.
{
	const d = beaconDrive();
	assert.ok(d.log[1].startsWith('aim:'), `the zap aims, got ${d.log[1]}`);
	d.flags.aim.onConfirm({ x: 5, y: 5 });
	assert.equal(d.beacon.charge, 10 - beaconZapCost(5), 'the confirm pays the price');
	assert.ok(d.flags.rootsCleared && d.flags.uncloaked, 'self-zaps free roots and uncloak');
	assert.deepEqual(d.flags.moved, [{ x: 1, y: 1 }], 'the hero scatters');
	assert.deepEqual(d.flags.teleports, [{ who: 'hero' }], 'with the effect played');
	assert.ok(d.log.some((l) => l.includes('scrollofteleportation.tele')), 'and the tele line');
	const stranded = beaconDrive({ freeCell: () => undefined });
	stranded.flags.aim.onConfirm({ x: 5, y: 5 });
	assert.ok(stranded.log.some((l) => l.includes('no_tele')), 'no free cell refuses');
}
// Zap at others: victims scatter, boss depths and immovables refuse, empties do nothing.
{
	const d = beaconDrive({ creatures: { '7,5': { kind: 'rat' } } });
	d.flags.aim.onConfirm({ x: 7, y: 5 });
	assert.deepEqual(d.flags.moved, [{ from: { x: 7, y: 5 }, to: { x: 1, y: 1 } }], 'the victim scatters');
	assert.deepEqual(d.flags.teleports, [{ who: 'mob', at: { x: 7, y: 5 } }], 'with the effect on the victim');
	const boss = beaconDrive({ creatures: { '7,5': { kind: 'rat' } }, ctx: { isBossDepth: () => true } });
	boss.flags.aim.onConfirm({ x: 7, y: 5 });
	assert.ok(boss.log.some((l) => l.includes('no_tele')), 'boss depths refuse the victim half');
	const statue = beaconDrive({ creatures: { '7,5': { kind: 'statue' } } });
	statue.flags.aim.onConfirm({ x: 7, y: 5 });
	assert.ok(statue.log.some((l) => l.includes('tele_fail')), 'immovables refuse');
	assert.equal(statue.beacon.charge, 10 - beaconZapCost(5), '...but the charge is paid up front');
	const empty = beaconDrive();
	empty.flags.aim.onConfirm({ x: 7, y: 5 });
	assert.equal(empty.flags.moved.length, 0, 'empty cells do nothing');
}
// Return: same depth relocates, another depth travels, and blocked anchors refuse both.
{
	const home = beaconDrive({ beacon: { level: 0, charge: 10, returnDepth: 5, returnPos: 22, returnX: 2, returnY: 2 } }, [2]);
	assert.deepEqual(home.flags.relocated, { x: 2, y: 2 }, 'same depth steps to the anchor');
	assert.ok(home.log.some((l) => l.includes('beaconreturned')), 'with the return line');
	const away = beaconDrive({ beacon: { level: 0, charge: 10, returnDepth: 3, returnPos: 22, returnX: 2, returnY: 2 } }, [2]);
	assert.deepEqual(away.flags.traveled, { depth: 3, arrival: { x: 2, y: 2 } }, 'another depth travels');
	assert.equal(away.flags.relocated, null, 'without stepping');
	const blocked = beaconDrive(
		{ beacon: { level: 0, charge: 10, returnDepth: 3, returnPos: 22, returnX: 2, returnY: 2 }, ctx: { hasAmulet: () => true } }, [2]);
	assert.ok(blocked.log.some((l) => l.includes('preventing')), 'the amulet blocks the return');
	assert.equal(blocked.flags.traveled, null, 'and nothing travels');
	const occupied = beaconDrive(
		{ beacon: { level: 0, charge: 10, returnDepth: 5, returnPos: 22, returnX: 2, returnY: 2 }, creatures: { '2,2': { kind: 'rat' } } }, [2]);
	assert.deepEqual(occupied.flags.relocated, { x: 2, y: 2 }, 'an ordinary mob is displaced before the hero returns');
	assert.equal(occupied.flags.moved.length, 1, 'the anchor occupant is moved out of the landing cell');
	const walled = beaconDrive(
		{ beacon: { level: 0, charge: 10, returnDepth: 5, returnPos: 22, returnX: 2, returnY: 2 }, passable: () => false }, [2]);
	assert.ok(walled.log.some((l) => l.includes('no_tele')), 'a blocked anchor refuses');
	assert.ok(beaconTeleportBlocked({ isBossDepth: () => true, inBranch: false, hasAmulet: () => false }), 'boss depths block');
	assert.ok(!beaconTeleportBlocked({ isBossDepth: () => false, inBranch: false, hasAmulet: () => false }), 'open floors do not');
	const heroCtx = { heroPos: { x: 5, y: 5 }, creatureAt: () => null };
	assert.ok(!beaconAdjacentEnemy(heroCtx), 'empty neighbours pass');
	assert.ok(beaconAdjacentEnemy({ heroPos: { x: 5, y: 5 }, creatureAt: (x, y) => (x === 6 && y === 5 ? { kind: 'rat' } : null) }), 'a hostile neighbour blocks');
}
// BeaconOfReturning (`useReturningBeaconFlow`, the file-size refactor's sixteenth extraction):
// an unanchored cast anchors, an anchored one travels, refusals spend nothing.
{
	const missing = beaconDrive();
	useReturningBeaconFlow(missing.ctx);
	assert.equal(missing.flags.turns, 0, 'no spell, no cast');
	const set = beaconDrive({ spell: {} });
	useReturningBeaconFlow(set.ctx);
	assert.deepEqual([set.spell.returnDepth, set.spell.returnBranch, set.spell.returnPos, set.spell.returnX, set.spell.returnY],
		[5, 0, 55, 5, 5], 'the first cast anchors depth and cell');
	assert.ok(set.log.some((l) => l.includes('beaconofreturning.set')), 'with the set line');
	assert.equal(set.flags.turns, 1, 'anchoring spends the turn');
	assert.equal(set.flags.consumed, false, 'anchoring keeps the BeaconOfReturning spell');
	assert.deepEqual(set.flags.spellTalentCalls ?? [], [], 'anchoring does not run spell talents');
	const branched = beaconDrive({ spell: { returnDepth: 5, returnBranch: 1, returnPos: 55 } });
	useReturningBeaconFlow(branched.ctx);
	assert.ok(branched.log.some((l) => l.includes('preventing')), 'a foreign branch refuses');
	assert.equal(branched.flags.turns, 0, 'and spends nothing');
	const home = beaconDrive({ spell: { returnDepth: 5, returnPos: 22, returnX: 2, returnY: 2 } });
	useReturningBeaconFlow(home.ctx);
	assert.deepEqual(home.flags.relocated, { x: 2, y: 2 }, 'same depth steps to the anchor');
	assert.equal(home.flags.consumed, true, 'consuming the spell');
	assert.deepEqual(home.flags.spellTalentCalls, [[1, 1 / 5]], 'a successful return runs spell talents once at the recipe chance (1/5 over its own 5-output recipe)');
	assert.ok(home.log.some((l) => l.includes('beaconreturned')), 'with the return line');
	assert.equal(home.flags.turns, 1, 'and a spent turn');
	const stayed = beaconDrive({
		spell: { returnDepth: 5, returnPos: 22, returnX: 2, returnY: 2 },
		creatures: { '2,2': { kind: 'rat' } },
		ctx: { heroPos: { x: 2, y: 2 } },
	});
	useReturningBeaconFlow(stayed.ctx);
	assert.deepEqual(stayed.flags.relocated, { x: 2, y: 2 }, 'the hero never left, so the occupant is himself');
	const blocked = beaconDrive({
		spell: { returnDepth: 5, returnPos: 22, returnX: 2, returnY: 2 },
		creatures: { '2,2': { kind: 'rat' } },
	});
	useReturningBeaconFlow(blocked.ctx);
	assert.equal(blocked.flags.moved.length, 1, 'an ordinary stranger is displaced from the return landing');
	assert.equal(blocked.flags.turns, 1, 'a successful same-depth return spends its turn');
	const walled = beaconDrive({ spell: { returnDepth: 5, returnPos: 22, returnX: 2, returnY: 2 }, passable: () => false });
	useReturningBeaconFlow(walled.ctx);
	assert.ok(walled.log.some((l) => l.includes('no_tele')), 'a blocked anchor refuses');
	const away = beaconDrive({ spell: { returnDepth: 3, returnPos: 22, returnX: 2, returnY: 2 } });
	useReturningBeaconFlow(away.ctx);
	assert.deepEqual(away.flags.traveled, { depth: 3, arrival: { x: 2, y: 2 } }, 'another depth travels');
	assert.equal(away.flags.consumed, true, 'consuming the spell');
	const lost = beaconDrive({ spell: { returnDepth: 99, returnPos: 22, returnX: 2, returnY: 2 } });
	useReturningBeaconFlow(lost.ctx);
	assert.ok(lost.log.some((l) => l.includes('preventing')), 'depths outside 1..26 refuse');
	assert.equal(lost.flags.traveled, null, 'travelling nowhere');
}
// The moved targeted spells (`items/spells.ts`, the file-size refactor's seventeenth
// extraction): driven headlessly with a stub floor and scripted aim.
const { useTelekineticGrabFlow, usePhaseShiftFlow, useReclaimTrapFlow, useRecycleFlow, useCurseInfusionFlow, useMagicalInfusionFlow, useFeatherFallFlow, useWildEnergyFlow, useStylusFlow, useAlchemizeFlow } = require('./items/spells.js');
const { BUFF_DURATION } = require('./simulation/buffs.js');
const { wildEnergyRechargeTurns } = require('./items/artifactRecharge.js');
function spellDrive(overrides = {}) {
	const log = [];
	const flags = { aim: null, grabbed: [], moved: [], teleports: [], calmed: [], paralysed: [], turns: 0, consumed: [], refunds: 0, wandChargeGrants: [], restitched: 0, buffs: {}, recharged: [], extended: [] };
	const bag = overrides.bag ?? { telekineticGrab: 1, phaseShift: 1, reclaimTrap: 1 };
	const creatures = overrides.creatures ?? {};
	const heaps = overrides.heaps ?? {};
	const trapState = { carried: overrides.carried ?? null, traps: { ...overrides.traps }, spent: new Set(overrides.spent ?? []), secrets: new Set(overrides.secretCells ?? []) };
	const ctx = {
		hasSpell: (id) => (bag[id] ?? 0) > 0,
		consumeSpell: (id) => { bag[id]--; flags.consumed.push(id); },
		beginAim: (opts) => { flags.aim = opts; },
		spendTurn: () => { flags.turns++; },
		say: (line, level) => { log.push(`say:${level}:${line}`); },
		t: (key) => key,
		groundItemAt: (x, y) => heaps[`${x},${y}`] ?? null,
		grabGroundItem: (x, y) => { flags.grabbed.push({ x, y }); },
		creatureAt: (x, y) => creatures[`${x},${y}`] ?? null,
		randomFreeCellNear: overrides.freeCell ?? (() => ({ x: 1, y: 1 })),
		moveCreatureTo: (x, y, cell) => { flags.moved.push({ from: { x, y }, to: { ...cell } }); },
		playTeleportOn: (creature, from, to) => { flags.teleports.push({ creature, from, to }); },
		calmCreature: (creature) => { flags.calmed.push(creature); },
		isBossOrMiniboss: (kind) => kind === 'goo',
		afflictParalysis: (creature) => { flags.paralysed.push(creature); },
		get carriedTrap() { return trapState.carried; },
		trapAt: (x, y) => {
			const key = `${x},${y}`;
			if (!(key in trapState.traps) || trapState.spent.has(key) || trapState.secrets.has(key)) return null;
			return trapState.traps[key];
		},
		canPlaceTrap: overrides.placeable ?? (() => true),
		takeTrap: (x, y) => {
			const key = `${x},${y}`;
			trapState.carried = trapState.traps[key] ?? null;
			trapState.spent.add(key);
			flags.refunds++;
		},
		placeTrap: (x, y) => {
			trapState.traps[`${x},${y}`] = trapState.carried;
			trapState.spent.delete(`${x},${y}`);
			trapState.carried = null;
		},
		refreshTiles: () => { flags.restitched++; },
		applyFeatherFall: (duration) => { flags.buffs.featherFall = duration; },
		chargeWands: (amount) => { flags.wandChargeGrants.push(amount); },
		grantRecharging: (duration) => { flags.buffs.recharging = duration; },
		rechargeArtifacts: (amount) => { flags.recharged.push(amount); },
		extendRechargeTurns: (turns) => { flags.extended.push(turns); },
		...overrides.ctx,
	};
	return { ctx, log, flags, bag, trapState };
}
// TelekineticGrab: missing spells never aim; confirms grab, refuse, or miss, always spending.
{
	const missing = spellDrive({ bag: {} });
	useTelekineticGrabFlow(missing.ctx);
	assert.equal(missing.flags.aim, null, 'no spell, no aim');
	const d = spellDrive();
	useTelekineticGrabFlow(d.ctx);
	assert.equal(d.flags.aim.range, 6, 'the grab aims at six cells');
	assert.equal(d.flags.aim.validate, undefined, 'with no validate - empties refuse on confirm');
	d.flags.aim.onConfirm({ x: 3, y: 3 });
	assert.ok(d.log.some((l) => l.includes('no_target')), 'empty cells refuse');
	assert.deepEqual(d.flags.consumed, ['telekineticGrab'], '...yet the spell is consumed');
	assert.equal(d.flags.turns, 1, 'and the turn spent');
	const heap = spellDrive({ heaps: { '3,3': {} } });
	useTelekineticGrabFlow(heap.ctx);
	heap.flags.aim.onConfirm({ x: 3, y: 3 });
	assert.deepEqual(heap.flags.grabbed, [{ x: 3, y: 3 }], 'ordinary heaps are pulled');
	const chest = spellDrive({ heaps: { '3,3': { chest: 'normal' } } });
	useTelekineticGrabFlow(chest.ctx);
	chest.flags.aim.onConfirm({ x: 3, y: 3 });
	assert.ok(chest.log.some((l) => l.includes('cant_grab')), 'chests refuse');
	assert.deepEqual(chest.flags.grabbed, [], 'and stay where they are');
	const sale = spellDrive({ heaps: { '3,3': { forSale: true } } });
	useTelekineticGrabFlow(sale.ctx);
	sale.flags.aim.onConfirm({ x: 3, y: 3 });
	assert.ok(sale.log.some((l) => l.includes('cant_grab')), 'shop stands refuse too');
	assert.deepEqual(sale.flags.consumed, ['telekineticGrab'], 'every confirmed path consumes');
}
// PhaseShift: victims scatter, calm, and stiffen; bosses stiffen never; empties just cost.
{
	const missing = spellDrive({ bag: {} });
	usePhaseShiftFlow(missing.ctx);
	assert.equal(missing.flags.aim, null, 'no spell, no aim');
	const rat = { kind: 'rat' };
	const d = spellDrive({ creatures: { '7,5': rat } });
	usePhaseShiftFlow(d.ctx);
	assert.equal(d.flags.aim.validate({ x: 7, y: 5 }), true, 'the validate needs a creature');
	assert.equal(d.flags.aim.validate({ x: 0, y: 0 }), false, 'and refuses empty cells');
	d.flags.aim.onConfirm({ x: 7, y: 5 });
	assert.deepEqual(d.flags.moved, [{ from: { x: 7, y: 5 }, to: { x: 1, y: 1 } }], 'the victim scatters');
	assert.equal(d.flags.teleports.length, 1, 'with the effect played');
	assert.equal(d.flags.teleports[0].creature, rat, 'on the victim itself, after the move');
	assert.deepEqual(d.flags.calmed, [rat], 'mobs lose the hero');
	assert.deepEqual(d.flags.paralysed, [rat], 'and stiffen');
	assert.deepEqual(d.flags.consumed, ['phaseShift'], 'the spell is consumed');
	const boss = spellDrive({ creatures: { '7,5': { kind: 'goo' } } });
	usePhaseShiftFlow(boss.ctx);
	boss.flags.aim.onConfirm({ x: 7, y: 5 });
	assert.equal(boss.flags.moved.length, 1, 'bosses still scatter');
	assert.deepEqual(boss.flags.paralysed, [], 'but never stiffen');
	assert.equal(boss.flags.calmed.length, 1, 'while still losing the hero');
	const empty = spellDrive();
	usePhaseShiftFlow(empty.ctx);
	empty.flags.aim.onConfirm({ x: 0, y: 0 });
	assert.ok(empty.log.some((l) => l.includes('no_target')), 'confirming past the validate refuses');
	assert.deepEqual(empty.flags.consumed, ['phaseShift'], '...yet still consumes');
	const stranded = spellDrive({ creatures: { '7,5': rat }, freeCell: () => undefined });
	usePhaseShiftFlow(stranded.ctx);
	stranded.flags.aim.onConfirm({ x: 7, y: 5 });
	assert.equal(stranded.flags.moved.length, 0, 'no destination moves nothing');
	assert.deepEqual(stranded.flags.consumed, ['phaseShift'], 'but the cast still costs');
}
// ReclaimTrap: store an armed trap (refunding a wand charge, keeping the spell), then
// redeploy it concealed elsewhere (consuming the spell); refusals spend the turn only.
{
	const missing = spellDrive({ bag: {} });
	useReclaimTrapFlow(missing.ctx);
	assert.equal(missing.flags.aim, null, 'no spell, no aim');
	const d = spellDrive({ traps: { '3,3': 'fire' } });
	useReclaimTrapFlow(d.ctx);
	assert.equal(d.flags.aim.range, 6, 'storing aims at six cells');
	assert.equal(d.ctx.carriedTrap, null, 'starting empty-handed');
	assert.equal(d.flags.aim.validate({ x: 3, y: 3 }), true, 'an armed trap validates');
	assert.equal(d.flags.aim.validate({ x: 0, y: 0 }), false, 'bare floor does not');
	d.flags.aim.onConfirm({ x: 3, y: 3 });
	assert.equal(d.trapState.carried, 'fire', 'the class is stored');
	assert.ok(d.trapState.spent.has('3,3'), 'the cell is spent');
	assert.equal(d.flags.refunds, 1, 'the captured trap operation completes once');
	assert.ok(d.log.some((l) => l.includes('stored')), 'with the stored line');
	assert.deepEqual(d.flags.consumed, [], 'storing keeps the spell');
	assert.equal(d.flags.restitched, 1, 'tiles restitch');
	assert.equal(d.flags.turns, 1, 'and the turn is spent');
	const empty = spellDrive();
	useReclaimTrapFlow(empty.ctx);
	empty.flags.aim.onConfirm({ x: 0, y: 0 });
	assert.ok(empty.log.some((l) => l.includes('no_trap')), 'bare floor refuses');
	assert.equal(empty.trapState.carried, null, 'storing nothing');
	const spent = spellDrive({ traps: { '3,3': 'fire' }, spent: ['3,3'] });
	useReclaimTrapFlow(spent.ctx);
	assert.equal(spent.flags.aim.validate({ x: 3, y: 3 }), false, 'spent traps do not validate');
	spent.flags.aim.onConfirm({ x: 3, y: 3 });
	assert.ok(spent.log.some((l) => l.includes('no_trap')), 'nor confirm');
	const hidden = spellDrive({ traps: { '3,3': 'fire' }, secretCells: ['3,3'] });
	useReclaimTrapFlow(hidden.ctx);
	assert.equal(hidden.flags.aim.validate({ x: 3, y: 3 }), false, 'concealed traps stay hidden');
	const place = spellDrive({ carried: 'fire' });
	useReclaimTrapFlow(place.ctx);
	assert.equal(place.flags.aim.validate({ x: 4, y: 4 }), true, 'carrying validates the floor instead');
	place.flags.aim.onConfirm({ x: 4, y: 4 });
	assert.equal(place.trapState.traps['4,4'], 'fire', 'the class redeploys');
	assert.equal(place.trapState.carried, null, 'hands emptied');
	assert.deepEqual(place.flags.consumed, ['reclaimTrap'], 'consuming the spell');
	assert.ok(place.log.some((l) => l.includes('placed')), 'with the placed line');
	const blocked = spellDrive({ carried: 'fire', placeable: () => false });
	useReclaimTrapFlow(blocked.ctx);
	assert.equal(blocked.flags.aim.validate({ x: 4, y: 4 }), false, 'blocked cells do not validate');
}
// Recycle (`useRecycleFlow`, the file-size refactor's nineteenth extraction): the picker
// offers carried potions/scrolls/seeds/stones only, and a pick redraws its own category.
function recycleDrive(overrides = {}, pickIndex = 0) {
	const log = [];
	const flags = { picker: null, draws: [], swapped: null, refreshed: 0 };
	const items = overrides.items ?? [
		{ id: 'potionOfHealing', quantity: 1, instanceId: 'p1' },
		{ id: 'sword', quantity: 1, instanceId: 'w1' },
	];
	const ctx = {
		hasSpell: () => overrides.hasSpell ?? true,
		openPicker: (title, entries, onPick) => {
			flags.picker = { title, entries };
			if (entries.length > 0) onPick(entries[pickIndex] ?? entries[0]);
		},
		recyclables: () => items,
		findRecyclable: (id, instanceId) => items.find((item) => item.quantity > 0
			&& item.id === id && (item.instanceId ?? undefined) === (instanceId ?? undefined)) ?? null,
		drawReplacement: (category, source) => {
			flags.draws.push({ category, source: source.id });
			return overrides.replacement ?? { id: 'potionOfFrost', instanceId: 'n1' };
		},
		replaceRecycled: (source, replacement) => { flags.swapped = { source: source.id, replacement: replacement.id }; },
		replacementName: (replacement) => `name:${replacement.id}`,
		refreshPanels: () => { flags.refreshed++; },
		say: (line, level) => { log.push(`say:${level}:${line}`); },
		t: (key, params) => key + (params ? JSON.stringify(params) : ''),
		...overrides.ctx,
	};
	useRecycleFlow(ctx);
	return { ctx, log, flags, items };
}
{
	const missing = recycleDrive({ hasSpell: false });
	assert.equal(missing.flags.picker, null, 'no spell, no picker');
	const d = recycleDrive();
	assert.deepEqual(d.flags.picker.entries.map((e) => e.id), ['potionOfHealing'], 'only the potion is offered');
	assert.deepEqual(d.flags.draws, [{ category: 'potion', source: 'potionOfHealing' }], 'redrawn from its own deck');
	assert.deepEqual(d.flags.swapped, { source: 'potionOfHealing', replacement: 'potionOfFrost' }, 'one unit swaps');
	assert.ok(d.log.some((l) => l.includes('recycled') && l.includes('name:potionOfFrost')), 'named in the recycled line');
	assert.equal(d.flags.refreshed, 1, 'panels refresh');
	for (const [id, category] of [['scrollOfIdentify', 'scroll'], ['seed', 'seed'], ['stoneOfBlink', 'stone'], ['stone', 'stone']]) {
		const cased = recycleDrive({ items: [{ id, quantity: 2 }] });
		assert.deepEqual(cased.flags.draws, [{ category, source: id }], `${id} redraws ${category}`);
	}
	const empty = recycleDrive({ items: [{ id: 'sword', quantity: 1 }] });
	assert.deepEqual(empty.flags.picker.entries, [], 'the picker still opens with no rows');
	assert.deepEqual(empty.flags.draws, [], 'and draws nothing');
	const stale = recycleDrive({ ctx: { findRecyclable: () => null } });
	assert.deepEqual(stale.flags.swapped, null, 'a pick that vanishes before confirm swaps nothing');
	assert.equal(stale.flags.refreshed, 0, 'and refreshes nothing');
}
// The moved infusion spells (`useCurseInfusionFlow`/`useMagicalInfusionFlow`, the file-size
// refactor's twentieth extraction): driven headlessly with a live-object bag, the real
// predicates, and the real curse pools.
const { getWeaponCurses, getArmorCurses } = require('./items/itemCurses.js');
const { usableForCurseInfusion, usableForMagicalInfusion } = require('./items/itemKinds.js');
function infusionDrive(kind, overrides = {}, pickIndex = 0) {
	const log = [];
	const flags = { picker: null, consumed: [], relabelled: [], bursts: 0, refreshed: 0 };
	const items = overrides.items ?? [
		{ id: 'weapon_dagger_t1', quantity: 1, instanceId: 's1', level: 0 },
		{ id: 'armorReward', quantity: 1, instanceId: 'a1', level: 0 },
		{ id: 'wand', quantity: 1, instanceId: 'w1', level: 0 },
		{ id: 'potionHealing', quantity: 1, instanceId: 'p1' },
	];
	const ctx = {
		hasSpell: () => overrides.hasSpell ?? true,
		consumeSpell: (id) => { flags.consumed.push(id); },
		openPicker: (title, entries, onPick) => {
			flags.picker = { title, entries };
			if (entries.length > 0) onPick(entries[pickIndex] ?? entries[0]);
		},
		infusables: () => items,
		findInfusable: (id, instanceId) => items.find((item) => item.quantity > 0
			&& item.id === id && (item.instanceId ?? undefined) === (instanceId ?? undefined)) ?? null,
		itemName: (item) => `name:${item.id}`,
		refreshPanels: () => { flags.refreshed++; },
		relabelAfterInfusion: (item) => { flags.relabelled.push(item.id); },
		burstShadowUp: () => { flags.bursts++; },
		say: (line, level) => { log.push(`say:${level}:${line}`); },
		t: (key, params) => key + (params ? JSON.stringify(params) : ''),
		...overrides.ctx,
	};
	if (kind === 'curse') useCurseInfusionFlow(ctx);
	else useMagicalInfusionFlow(ctx);
	return { ctx, log, flags, items };
}
{
	const missing = infusionDrive('curse', { hasSpell: false });
	assert.equal(missing.flags.picker, null, 'no spell, no picker');
	const d = infusionDrive('curse');
	const expected = d.items.filter((item) => item.quantity > 0 && usableForCurseInfusion(item)).map((e) => e.id);
	assert.deepEqual(d.flags.picker.entries.map((e) => e.id), expected, 'the picker runs the real usability rule');
	assert.ok(expected.includes('weapon_dagger_t1'), 'a weapon is infusable');
	assert.ok(!expected.includes('potionHealing'), 'a potion is not');
	const picked = d.items.find((item) => item.id === expected[0]);
	// The drive runs the flow on construction, so `picked` is already mutated here - the
	// fixture starts at +0, and cursing stores no level (the bonus is virtual).
	assert.equal(picked.cursed, true, 'the pick is cursed');
	if (picked.id !== 'wand') {
		const pool = (picked.id === 'armorReward' ? getArmorCurses() : getWeaponCurses()).map((c) => c.id);
		assert.ok(pool.includes(picked.affix), `the affix comes from the ${picked.id === 'armorReward' ? 'armor' : 'weapon'} pool`);
	}
	assert.equal(picked.level, 0, 'no stored level lands on the +0 pick - the bonus is virtual');
	assert.equal(picked.curseInfusionBonus, true, 'and latches');
	assert.deepEqual(d.flags.relabelled, [picked.id], 'missile stacks relabel');
	assert.equal(d.flags.bursts, 1, 'the shadow bursts');
	assert.deepEqual(d.flags.consumed, ['curseInfusion'], 'the spell is consumed');
	assert.ok(d.log.some((l) => l.includes('curseinfusion') && l.includes(`name:${picked.id}`)), 'named in the curse line');
	assert.equal(d.flags.refreshed, 1, 'panels refresh');
	const wand = infusionDrive('curse', { items: [{ id: 'wand', quantity: 1, instanceId: 'w1', level: 0 }] });
	assert.equal(wand.items[0].cursed, true, 'wands curse with no pool draw');
	assert.equal(wand.items[0].affix, undefined, 'and no affix');
	assert.equal(wand.items[0].level, 0, 'and no stored level lands on a wand either');
	const marked = infusionDrive('curse', { items: [{ id: 'weapon_dagger_t1', quantity: 1, instanceId: 's1', level: 2, affix: 'wayward', cursed: true, curseInfusionBonus: true }] });
	assert.equal(marked.items[0].level, 2, 'an already-marked pick gains no second level');
	assert.deepEqual(marked.flags.relabelled, [], 'and does not relabel');
	assert.deepEqual(marked.flags.consumed, ['curseInfusion'], 'but still consumes');
	const bare = infusionDrive('curse', { items: [{ id: 'potionHealing', quantity: 1, instanceId: 'p1' }] });
	assert.equal(bare.flags.picker, null, 'no candidates means no picker');
	assert.ok(bare.log.some((l) => l.includes('curseinfusion') && l.startsWith('say:negative')), 'just the refusal line');
	const stale = infusionDrive('curse', { ctx: { findInfusable: () => null } });
	assert.deepEqual(stale.flags.consumed, [], 'a vanished pick consumes nothing');
}
{
	const missing = infusionDrive('magic', { hasSpell: false });
	assert.equal(missing.flags.picker, null, 'no spell, no picker');
	const d = infusionDrive('magic');
	const expected = d.items.filter((item) => item.quantity > 0 && usableForMagicalInfusion(item)).map((e) => e.id);
	assert.deepEqual(d.flags.picker.entries.map((e) => e.id), expected, 'the picker runs the real upgradability rule');
	const picked = d.items.find((item) => item.id === expected[0]);
	assert.equal(picked.level, 1, 'the pick upgrades exactly once from +0');
	assert.deepEqual(d.flags.consumed, ['magicalInfusion'], 'the spell is consumed');
	assert.ok(d.log.some((l) => l.includes('magicalinfusion') && l.includes(`name:${picked.id}`)), 'named in the upgrade line');
	assert.equal(d.flags.refreshed, 1, 'panels refresh');
	const kept = infusionDrive('magic', { items: [{ id: 'weapon_dagger_t1', quantity: 1, instanceId: 's1', level: 0, affix: 'blazing' }] });
	assert.equal(kept.items[0].affix, 'blazing', 'the keep policy preserves the enchant');
	assert.equal(kept.items[0].level, 1, 'while still upgrading');
	const bare = infusionDrive('magic', { items: [{ id: 'potionHealing', quantity: 1, instanceId: 'p1' }] });
	assert.equal(bare.flags.picker, null, 'no candidates means no picker');
	assert.ok(bare.log.some((l) => l.includes('nothing') && l.startsWith('say:negative')), 'just the nothing line');
}
// The moved self-buffs (`useFeatherFallFlow`/`useWildEnergyFlow`, the file-size refactor's
// twenty-first extraction): a missing Feather Fall elixir does nothing; uses consume, grant charges to
// wand chargers, apply buffs/recharge and spend exactly one turn.
{
	const missing = spellDrive({ bag: {} });
	useFeatherFallFlow(missing.ctx);
	useWildEnergyFlow(missing.ctx);
	assert.equal(missing.flags.turns, 0, 'no elixir, no use');
	assert.deepEqual(missing.flags.consumed, [], 'and nothing consumed');
	const feather = spellDrive({ bag: { featherFall: 1 } });
	useFeatherFallFlow(feather.ctx);
	assert.equal(feather.flags.buffs.featherFall, BUFF_DURATION.featherFall, 'the fall is cushioned for the table duration');
	assert.ok(feather.log.includes('say:positive:items.potions.elixirs.elixiroffeatherfall.light'), 'logs Java elixir message key');
	assert.deepEqual(feather.flags.consumed, ['featherFall'], 'consuming the elixir');
	assert.equal(feather.flags.turns, 1, 'and spending the turn');
	const wild = spellDrive({ bag: { wildEnergy: 1 } });
	useWildEnergyFlow(wild.ctx);
	assert.deepEqual(wild.flags.wandChargeGrants, [1], 'Belongings.charge(1f) grants one charge to every active Wand.Charger');
	assert.deepEqual(wild.flags.wandChargeGrants, [1], 'one immediate charge is granted to every active wand charger');
	assert.equal(wild.flags.buffs.recharging, BUFF_DURATION.recharging, 'recharging granted for the table duration');
	assert.deepEqual(wild.flags.recharged, [4], 'four artifact turns banked at once');
	assert.deepEqual(wild.flags.extended, [wildEnergyRechargeTurns()], 'the timer extended by the table turns');
	assert.equal(wild.log.length, 0, 'Java logs nothing on the cast');
	assert.deepEqual(wild.flags.consumed, ['wildEnergy'], 'consuming the spell');
	assert.equal(wild.flags.turns, 1, 'and spending the turn');
}
// The moved honeypot throw (`useHoneypotFlow`, the file-size refactor's twenty-second
// extraction): missing pots never aim; confirms break at the cell, or at a free cardinal
// neighbour with the occupant as suspect; no free cell keeps the pot.
const { useHoneypotFlow } = require('./items/honeypot.js');
function potDrive(overrides = {}) {
	const flags = { aim: null, consumed: 0, bees: [], shatteredPots: [], turns: 0, pending: overrides.pending ?? null };
	const creatures = overrides.creatures ?? {};
	const freeCells = overrides.freeCells;
	const ctx = {
		hasPot: () => overrides.hasPot ?? true,
		consumePot: () => { flags.consumed++; },
		beginAim: (opts) => { flags.aim = opts; },
		canTargetCell: () => true,
		get pendingTarget() { return flags.pending; },
		set pendingTarget(cell) { flags.pending = cell; },
		occupantAt: (x, y) => creatures[`${x},${y}`] ?? null,
		isSpawnFree: (x, y) => freeCells ? freeCells.has(`${x},${y}`) : true,
		releaseBee: (at, potPos, holderId) => { flags.bees.push({ at, potPos, holderId }); },
		leaveShatteredPot: (at, collectedByHero) => { flags.shatteredPots.push({ at, collectedByHero }); },
		spendTurn: () => { flags.turns++; },
		...overrides.ctx,
	};
	useHoneypotFlow(ctx);
	return { ctx, flags };
}
{
	const missing = potDrive({ hasPot: false });
	assert.equal(missing.flags.aim, null, 'no pot, no aim');
	assert.equal(missing.flags.turns, 0, 'and no turn');
	const d = potDrive();
	useHoneypotFlow(d.ctx);
	assert.equal(d.flags.aim.range, 6, 'the throw aims at six cells');
	assert.equal(d.flags.aim.validate({ x: 5, y: 5 }), true, 'the validate delegates to the floor');
	d.flags.aim.onConfirm({ x: 5, y: 5 });
	assert.equal(d.flags.pending, null, 'the pending cell clears');
	assert.deepEqual(d.flags.bees, [{ at: { x: 5, y: 5 }, potPos: { x: 5, y: 5 }, holderId: null }], 'empty cells break ownerless');
	assert.deepEqual(d.flags.shatteredPots, [{ at: { x: 5, y: 5 }, collectedByHero: false }], 'an empty-cell throw leaves a ShatteredPot on the floor');
	assert.equal(d.flags.consumed, 1, 'detaching one pot');
	assert.equal(d.flags.turns, 1, 'and spending the turn');
	const held = potDrive({ creatures: { '5,5': { id: 'r1' } }, freeCells: new Set(['6,5']) });
	useHoneypotFlow(held.ctx);
	held.flags.aim.onConfirm({ x: 5, y: 5 });
	assert.deepEqual(held.flags.bees, [{ at: { x: 6, y: 5 }, potPos: { x: 5, y: 5 }, holderId: 'r1' }], 'the bee sidesteps but anchors at the shattered pot, suspecting the rat');
	assert.deepEqual(held.flags.shatteredPots, [{ at: { x: 5, y: 5 }, collectedByHero: false }], 'a rat-held pot lands at the original target cell');
	const npc = potDrive({ creatures: { '5,5': { id: 'g1', isNPC: true } }, freeCells: new Set(['6,5']) });
	useHoneypotFlow(npc.ctx);
	npc.flags.aim.onConfirm({ x: 5, y: 5 });
	assert.deepEqual(npc.flags.bees, [{ at: { x: 6, y: 5 }, potPos: { x: 5, y: 5 }, holderId: null }], 'NPC occupants pin no holder');
	assert.deepEqual(npc.flags.shatteredPots, [{ at: { x: 5, y: 5 }, collectedByHero: false }], 'NPC-held pots still leave their shattered item at the target');
	const heroHeld = potDrive({ creatures: { '5,5': { id: 'hero', isHero: true } }, freeCells: new Set(['6,5']) });
	useHoneypotFlow(heroHeld.ctx);
	heroHeld.flags.aim.onConfirm({ x: 5, y: 5 });
	assert.deepEqual(heroHeld.flags.shatteredPots, [{ at: { x: 5, y: 5 }, collectedByHero: true }], 'the hero collects the ShatteredPot immediately');
	const stuck = potDrive({ creatures: { '5,5': { id: 'r1' } }, freeCells: new Set() });
	useHoneypotFlow(stuck.ctx);
	stuck.flags.aim.onConfirm({ x: 5, y: 5 });
	assert.deepEqual(stuck.flags.bees, [], 'no free cell means no bee');
	assert.deepEqual(stuck.flags.shatteredPots, [], 'a pot that cannot shatter leaves no ShatteredPot');
	assert.equal(stuck.flags.consumed, 0, 'and the pot stays');
	assert.equal(stuck.flags.turns, 0, 'spending nothing');
	const preset = potDrive({ pending: { x: 5, y: 5 } });
	assert.equal(preset.flags.aim, null, 'a pending aim shatters at once');
	assert.deepEqual(preset.flags.bees, [{ at: { x: 5, y: 5 }, potPos: { x: 5, y: 5 }, holderId: null }], 'breaking where aimed');
}
// The moved bomb aim (`aimBombFlow`, the file-size refactor's twenty-fourth extraction):
// missing bombs never aim; confirms hand the pending cell to the detonate half.
const { aimBombFlow } = require('./items/bombs.js');
function bombAimDrive(overrides = {}) {
	const flags = { aim: null, detonated: [], pending: overrides.pending ?? null };
	const ctx = {
		hasBomb: () => overrides.hasBomb ?? true,
		beginAim: (opts) => { flags.aim = opts; },
		canTargetCell: () => true,
		aimRange: () => overrides.range ?? 6,
		get pendingTarget() { return flags.pending; },
		set pendingTarget(cell) { flags.pending = cell; },
		detonateAt: (target, bombId, instanceId) => { flags.detonated.push({ target, bombId, instanceId }); },
		...overrides.ctx,
	};
	aimBombFlow(ctx, overrides.bombId, overrides.instanceId);
	return { ctx, flags };
}
{
	const missing = bombAimDrive({ hasBomb: false });
	assert.equal(missing.flags.aim, null, 'no bomb, no aim');
	assert.deepEqual(missing.flags.detonated, [], 'and no detonation');
	const d = bombAimDrive({ range: 7 });
	assert.equal(d.flags.aim.range, 7, 'the range comes from the MWL seam');
	assert.equal(d.flags.aim.validate({ x: 5, y: 5 }), true, 'the validate delegates to the floor');
	d.flags.aim.onConfirm({ x: 5, y: 5 });
	assert.equal(d.flags.pending, null, 'the pending cell clears');
	assert.deepEqual(d.flags.detonated, [{ target: { x: 5, y: 5 }, bombId: 'bomb', instanceId: undefined }], 'defaults detonate the plain bomb');
	const fiery = bombAimDrive({ bombId: 'fireBomb', instanceId: 'f1' });
	fiery.flags.aim.onConfirm({ x: 3, y: 3 });
	assert.deepEqual(fiery.flags.detonated, [{ target: { x: 3, y: 3 }, bombId: 'fireBomb', instanceId: 'f1' }], 'ids and instances pass through');
	const preset = bombAimDrive({ pending: { x: 5, y: 5 } });
	assert.equal(preset.flags.aim, null, 'a pending aim detonates at once');
	assert.deepEqual(preset.flags.detonated, [{ target: { x: 5, y: 5 }, bombId: 'bomb', instanceId: undefined }], 'at the pending cell');
}
// The moved ankh/torch uses (`useAnkhFlow`/`useTorchFlow`, the file-size refactor's
// twenty-sixth extraction): missing items do nothing; gates refuse spending nothing.
const { useAnkhFlow, useTorchFlow } = require('./items/selfUse.js');
const { WATERSKIN_MAX } = require('./dungeonConstants.js');
{
	const missing = { findAnkh: () => null, waterskin: WATERSKIN_MAX, drainWaterskin: () => { throw new Error('must not drain'); }, spendTurn: () => { throw new Error('must not spend'); }, say: () => { throw new Error('must not say'); }, t: (key) => key };
	useAnkhFlow(missing);
	assert.ok(true, 'no ankh, no effect');
	let skin = WATERSKIN_MAX;
	let turns = 0;
	const said = [];
	const ankh = { blessed: false };
	const ctx = {
		findAnkh: () => ankh,
		get waterskin() { return skin; },
		drainWaterskin: () => { skin = 0; },
		spendTurn: () => { turns++; },
		say: (line, level) => { said.push(`${level}:${line}`); },
		t: (key) => key,
	};
	useAnkhFlow(ctx);
	assert.equal(ankh.blessed, true, 'a full skin blesses the ankh');
	assert.equal(skin, 0, 'and drains');
	assert.ok(said.some((l) => l.includes('items.ankh.bless')), 'with the bless line');
	assert.equal(turns, 1, 'spending the turn');
	const low = { ...ctx, get waterskin() { return WATERSKIN_MAX - 1; } };
	let lowTurns = 0;
	useAnkhFlow({ ...low, spendTurn: () => { lowTurns++; } });
	assert.ok(lowTurns === 0, 'a short skin spends nothing');
	assert.ok(said.some((l) => l.includes('ankhneedsfull')), 'with the needsfull line');
	assert.ok(ankh.blessed, 'leaving the blessed flag alone');
}
{
	let carried = 1;
	let lit = 0;
	let turns = 0;
	const ctx = {
		hasTorch: () => carried > 0,
		consumeTorch: () => { carried--; },
		grantLight: () => { lit++; },
		spendTurn: () => { turns++; },
	};
	useTorchFlow(ctx);
	assert.equal(carried, 0, 'the torch is consumed');
	assert.equal(lit, 1, 'light granted');
	assert.equal(turns, 1, 'the turn spent');
	useTorchFlow(ctx);
	assert.equal(turns, 1, 'no torch, no second cast');
}
// Random trap generation draws from Java's per-region pools (`SewerLevel`..
// HallsLevel.trapClasses(), tag `v3.3.8`) via the MWL tables the ported painters use,
// filtered to the kinds with a port effect - pinned here so MWL drift fails loudly:
// depth 1 is worn darts only, grim waits for the Halls, explosive never spawns randomly.
// `Statue`'s generated weapon drives its fight (Statue.java + items/weapon/melee/*.java, tag v3.3.8).
{
	const { statueWeaponStats } = require('./items/statueWeapons.js');
	const stats = (cls, tier, lvl = 0) => statueWeaponStats(cls, tier, lvl);
	// the default MeleeWeapon range: min = tier + lvl, max = 5*(tier+1) + lvl*(tier+1)
	assert.deepEqual(stats('Sword', 3), { min: 3, max: 20, accuracyFactor: 1, delayFactor: 1, reach: 1, defense: 0 }, 'a sword rolls the plain tier-3 range');
	assert.equal(stats('Sword', 3, 2).max, 28, 'the default max scales by tier+1 per level');
	// per-class max overrides
	assert.equal(stats('Dagger', 1).max, 8, 'dagger max 8 (4*(tier+1))');
	assert.equal(stats('Greataxe', 5).max, 45, 'greataxe max 5*(tier+4)');
	assert.equal(stats('Flail', 4).max, 35, 'flail max round(7*(tier+1))');
	assert.equal(stats('Gauntlet', 5).max, 15, 'gauntlet max round(2.5*(tier+1))');
	assert.equal(stats('Glaive', 5).max, 40, 'glaive max round(6.67*(tier+1))');
	assert.equal(stats('Whip', 3).max, 15, 'whip max 5*tier');
	assert.equal(stats('RoundShield', 3, 2).max, 16, 'round shield max round(3*(tier+1)) + lvl*(tier-1)');
	// accuracy, delay and reach
	assert.equal(stats('HandAxe', 2).accuracyFactor, 1.32);
	assert.equal(stats('Sickle', 2).accuracyFactor, 0.68);
	assert.equal(stats('Mace', 3).accuracyFactor, 1.28);
	assert.equal(stats('Sai', 3).delayFactor, 0.5, 'a sai swings twice a turn');
	assert.equal(stats('Gloves', 1).delayFactor, 0.5);
	assert.equal(stats('Scimitar', 3).delayFactor, 0.8);
	assert.deepEqual([stats('Spear', 2).reach, stats('Spear', 2).delayFactor], [2, 1.5], 'a spear reaches two but swings slowly');
	assert.equal(stats('Glaive', 5).reach, 2);
	assert.equal(stats('Whip', 3).reach, 3);
	// defence
	assert.equal(stats('Greatshield', 5, 1).defense, 8, 'greatshield 6 + 2*level');
	assert.equal(stats('RoundShield', 3, 2).defense, 6, 'round shield 4 + level');
	assert.equal(stats('Katana', 4).defense, 3, 'Katana.defenseFactor() is 3 (v3.3.8 and v4.0.0; the port read 4 until the R013 gear parity stage)');
	assert.equal(stats('Quarterstaff', 2).defense, 2);
	assert.equal(stats('Rapier', 1).defense, 1);
	assert.equal(stats('Sword', 3).defense, 0, 'an ordinary weapon adds no defence');
	assert.equal(stats('SomethingUnknown', 2).max, 15, 'an unknown class falls back to the default formula');
	// the same numbers come from `weaponCombatRules` in the MWL for the hero's own weapon (`catalog.weaponCombat`)
	const { weaponCombat, weaponDamageRange } = require('./items/catalog.js');
	assert.deepEqual([weaponCombat('dagger', 1, 0).min, weaponCombat('dagger', 1, 0).max], [1, 8], 'a dagger tops out at 8, not the tier-1 default 10');
	assert.deepEqual(weaponDamageRange(1, 0), [1, 10], 'the default range is still what an unlisted class gets');
	assert.deepEqual(weaponCombat('SomeUnlistedThing', 2, 0), { min: 2, max: 15, accuracy: 1, delay: 1, reach: 1, defense: 0 }, 'an unknown class falls back to the default numbers');
	assert.equal(weaponCombat('wornshortsword', 1, 0).max, 10, 'the worn shortsword keeps the default formula');
	assert.equal(weaponCombat('Greataxe', 5, 0).max, 45, 'lookup ignores case');
	assert.equal(weaponCombat('gloves', 1, 0).delay, 0.5, 'gloves swing twice a turn');
	// every authored melee weapon has exactly one combat row, and no row names a weapon that is not authored
	const { MWL_WEAPON_COMBAT_RULES } = require('./mwlContent.js');
	const { WEAPON_TIER_BY_CLASS } = require('./items/catalog.js');
	assert.deepEqual(Object.keys(MWL_WEAPON_COMBAT_RULES).sort(), Object.keys(WEAPON_TIER_BY_CLASS).sort(), 'weaponCombatRules covers exactly the weapons authored in items.mwl');
	// the closed formula evaluator
	const { evaluateFormula } = require('./items/formula.js');
	const ev = (f, tier = 3, level = 2) => evaluateFormula(f, { tier, level });
	assert.equal(ev('5*(tier+1)+level*(tier+1)'), 28); assert.equal(ev('tier+level'), 5); assert.equal(ev('-level+10'), 8);
	assert.equal(ev('round(6.67*(tier+1))'), 27); assert.equal(ev('max(1,min(tier,level))'), 2); assert.equal(ev('(1+2)*3/9'), 1);
	for (const bad of ['tier+', 'foo', 'round(', '1 2', 'evil()', 'tier ** 2', 'process']) {
		assert.throws(() => ev(bad), undefined, `the evaluator refuses ${JSON.stringify(bad)}`);
	}
	// the statue's enchantment: 50/40/10 rarity, then a uniform pick inside the group
	const { rollStatueEnchant, statueEnchantChance, UNSTABLE_DELEGATES } = require('./items/statueWeapons.js');
	const rolled = (roll, index) => rollStatueEnchant(() => roll, (n) => Math.min(index, n - 1));
	assert.equal(rolled(0.0, 0), 'blazing'); assert.equal(rolled(0.49, 3), 'shocking', 'the common group is blazing/chilling/kinetic/shocking');
	assert.equal(rolled(0.5, 0), 'blocking'); assert.equal(rolled(0.89, 5), 'unstable', 'the uncommon group ends with unstable');
	assert.equal(rolled(0.9, 0), 'corrupting'); assert.equal(rolled(0.99, 2), 'vampiric', 'the rare group is corrupting/grim/vampiric');
	const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, msg);
	near(statueEnchantChance('blazing', 0), 1 / 3, 'blazing (l+1)/(l+3)'); near(statueEnchantChance('blazing', 2), 3 / 5);
	near(statueEnchantChance('chilling', 0), 1 / 4, 'chilling (l+1)/(l+4)');
	near(statueEnchantChance('elastic', 0), 1 / 5, 'elastic (l+1)/(l+5)');
	near(statueEnchantChance('shocking', 4), 1 / 3, 'shocking is a flat third');
	near(statueEnchantChance('blocking', 0), 4 / 40, 'blocking (l+4)/(l+40)');
	near(statueEnchantChance('grim', 2), 0.6, 'grim maximum 0.5 + 0.05*level');
	near(statueEnchantChance('blazing', -3), 1 / 3, 'a negative level floors at 0');
	assert.ok(!UNSTABLE_DELEGATES.includes('projecting') && !UNSTABLE_DELEGATES.includes('unstable'), 'unstable never delegates to projecting or itself');
	assert.equal(UNSTABLE_DELEGATES.length, 11);
}
const { modeledTrapTable, sewerTrapTable } = require('./dungeonConstants.js');
{
	const d1 = sewerTrapTable(1);
	assert.deepEqual(d1.classes, ['wornDart'], 'depth 1 is worn darts only');
	assert.deepEqual(modeledTrapTable(d1.classes, d1.chances), { kinds: ['wornDart'], weights: [1] }, 'depth 1 models cleanly');
	const sew = sewerTrapTable(3);
	assert.deepEqual(modeledTrapTable(sew.classes, sew.chances), { kinds: ['chilling', 'shockingTrap', 'toxic', 'wornDart', 'alarm', 'ooze', 'confusionGas', 'flock', 'summoning', 'teleportation', 'gateway'], weights: [4, 4, 4, 4, 2, 2, 1, 1, 1, 1, 1] }, 'the sewers stay gentle (all but the original nine kinds joined 2026-09-20)');
	const asList = (value) => (Array.isArray(value) ? value.map(String) : String(value).split(','));
	const modeledRow = (region) => {
		const row = MWL_TABLE_ROWS('regionTrapTables', 'region').find((r) => r.region === region);
		assert.ok(row, `MWL region trap table is present: ${region}`);
		return modeledTrapTable(asList(row.kinds), asList(row.weights).map(Number));
	};
	assert.deepEqual(modeledRow('prison'), { kinds: ['chilling', 'shockingTrap', 'toxic', 'burning', 'poisonDart', 'alarm', 'ooze', 'gripping', 'confusionGas', 'flock', 'summoning', 'teleportation', 'gateway', 'geyser'], weights: [4, 4, 4, 4, 4, 2, 2, 2, 1, 1, 1, 1, 1, 1] }, 'burning and poison wait for prison');
	assert.deepEqual(modeledRow('caves'), { kinds: ['burning', 'poisonDart', 'frost', 'stormTrap', 'corrosionGas', 'gripping', 'rockfall', 'guardian', 'confusionGas', 'summoning', 'warping', 'pitfall', 'gateway', 'geyser'], weights: [4, 4, 4, 4, 4, 2, 2, 2, 1, 1, 1, 1, 1, 1] }, 'storm and corrosion wait for the caves');
	assert.deepEqual(modeledRow('city'), { kinds: ['frost', 'stormTrap', 'corrosionGas', 'blazing', 'disintegration', 'rockfall', 'flashing', 'guardian', 'weakening', 'disarming', 'summoning', 'warping', 'cursing', 'pitfall', 'distortion', 'gateway', 'geyser'], weights: [4, 4, 4, 4, 4, 2, 2, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1] }, 'the city keeps the icy, stormy, collapsing, weakening, flashing, blazing and disintegration traps');
	assert.deepEqual(modeledRow('halls'), { kinds: ['frost', 'stormTrap', 'corrosionGas', 'blazing', 'disintegration', 'rockfall', 'flashing', 'guardian', 'weakening', 'disarming', 'summoning', 'warping', 'cursing', 'grim', 'pitfall', 'distortion', 'gateway', 'geyser'], weights: [4, 4, 4, 4, 4, 2, 2, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1] }, 'grim waits for the halls');
}
// The moved stylus/alchemize pickers (the file-size refactor's twenty-third extraction):
// driven headlessly with live-object bags, the real armor predicate and energy table.
const { getCurse } = require('./items/itemCurses.js');
const { alchemyEnergyFor } = require('./items/alchemy.js');
function stylusDrive(overrides = {}, pickIndex = 0) {
	const log = [];
	const flags = { picker: null, consumed: 0 };
	const armors = overrides.armors ?? [
		{ id: 'armor', quantity: 1, instanceId: 'a1', identified: true },
		{ id: 'warriorarmor', quantity: 1, instanceId: 'a2', identified: true },
		{ id: 'sword', quantity: 1, instanceId: 'w1', identified: true },
	];
	const ctx = {
		hasStylus: () => overrides.hasStylus ?? true,
		consumeStylus: () => { flags.consumed++; },
		openPicker: (title, entries, onPick) => {
			flags.picker = { title, entries };
			if (entries.length > 0) onPick(entries[pickIndex] ?? entries[0]);
		},
		armors: () => armors,
		findArmor: (id, instanceId) => armors.find((item) => item.quantity > 0
			&& item.id === id && (item.instanceId ?? undefined) === (instanceId ?? undefined)) ?? null,
		rollGlyph: overrides.rollGlyph ?? (() => 'glyphA'),
		say: (line, level) => { log.push(`say:${level}:${line}`); },
		t: (key, params) => key + (params ? JSON.stringify(params) : ''),
		...overrides.ctx,
	};
	useStylusFlow(ctx);
	return { ctx, log, flags, armors };
}
{
	const missing = stylusDrive({ hasStylus: false });
	assert.equal(missing.flags.picker, null, 'no stylus, no picker');
	const d = stylusDrive();
	assert.deepEqual(d.flags.picker.entries.map((e) => e.id), ['armor', 'warriorarmor'], 'tiered and class armors offered, swords not');
	assert.equal(d.armors[0].affix, 'glyphA', 'the pick is inscribed');
	assert.equal(d.flags.consumed, 1, 'consuming the stylus');
	assert.ok(d.log.some((l) => l.includes('inscribed')), 'with the inscribed line');
	const bare = stylusDrive({ armors: [{ id: 'sword', quantity: 1, instanceId: 'w1' }] });
	assert.equal(bare.flags.picker, null, 'no armor means no picker');
	assert.ok(bare.log.some((l) => l.includes('stylus.identify') && l.startsWith('say:negative')), 'just the identify line');
	const blind = stylusDrive({ armors: [{ id: 'armor', quantity: 1, instanceId: 'a1', identified: false }] });
	assert.ok(blind.log.some((l) => l.includes('stylus.identify')), 'unidentified picks refuse');
	assert.equal(blind.flags.consumed, 0, 'keeping the stylus');
	const cursed = stylusDrive({ armors: [{ id: 'armor', quantity: 1, instanceId: 'a1', identified: true, cursed: true }] });
	assert.ok(cursed.log.some((l) => l.includes('stylus.cursed')), 'cursed picks refuse');
	const glyphed = stylusDrive({ armors: [{ id: 'armor', quantity: 1, instanceId: 'a1', identified: true, affix: getWeaponCurses()[0].id }] });
	assert.ok(getCurse(glyphed.armors[0].affix ?? ''), 'the fixture really is curse-affixed');
	assert.ok(glyphed.log.some((l) => l.includes('stylus.cursed')), 'glyphed picks refuse too');
	const dry = stylusDrive({ rollGlyph: () => null });
	assert.equal(dry.flags.consumed, 0, 'a missed roll keeps the stylus');
	assert.equal(dry.armors[0].affix, undefined, 'and writes nothing');
}
function alchemizeDrive(overrides = {}, pickIndex = 0) {
	const log = [];
	const flags = { picker: null, banked: 0, removed: [], refreshed: 0 };
	const items = overrides.items ?? [
		{ id: 'shockingBrew', quantity: 1, instanceId: 'b1', identified: true },
		{ id: 'sword', quantity: 1, instanceId: 'w1', identified: true },
	];
	const ctx = {
		hasSpell: () => overrides.hasSpell ?? true,
		consumeSpell: (id) => { flags.removed.push(id); },
		openPicker: (title, entries, onPick) => {
			flags.picker = { title, entries };
			if (entries.length > 0) onPick(entries[pickIndex] ?? entries[0]);
		},
		energizables: () => items,
		findEnergizable: (id, instanceId) => items.find((item) => item.quantity > 0
			&& item.id === id && (item.instanceId ?? undefined) === (instanceId ?? undefined)) ?? null,
		bankEnergy: (amount) => { flags.banked += amount; },
		consumeTarget: (id, instanceId) => { flags.removed.push(`${id}#${instanceId ?? ''}`); },
		markIdentified: (target) => { target.identified = true; },
		targetName: (target) => `name:${target.id}`,
		refreshPanels: () => { flags.refreshed++; },
		say: (line, level) => { log.push(`say:${level}:${line}`); },
		t: (key, params) => key + (params ? JSON.stringify(params) : ''),
		...overrides.ctx,
	};
	useAlchemizeFlow(ctx);
	return { ctx, log, flags, items };
}
{
	const missing = alchemizeDrive({ hasSpell: false });
	assert.equal(missing.flags.picker, null, 'no spell, no picker');
	const d = alchemizeDrive();
	const expected = d.items.filter((item) => item.quantity > 0 && item.id !== 'alchemize'
		&& alchemyEnergyFor(item.id, item.identified ?? false) > 0).map((e) => e.id);
	assert.deepEqual(d.flags.picker.entries.map((e) => e.id), expected, 'the picker runs the real energy table');
	assert.ok(expected.includes('shockingBrew'), 'a brew is energizable');
	assert.equal(d.flags.banked, alchemyEnergyFor('shockingBrew', true), 'banking the table value');
	assert.equal(d.flags.banked, 12, 'twelve, per the suite pin');
	assert.ok(d.flags.removed.includes('shockingBrew#b1'), 'the brewed unit detached');
	assert.ok(d.flags.removed.includes('alchemize'), 'and the spell consumed');
	assert.equal(d.items[0].identified, true, 'the scrapped unit identified');
	assert.ok(d.log.some((l) => l.includes('energized') && l.includes('name:shockingBrew')), 'named in the energized line');
	assert.equal(d.flags.refreshed, 1, 'panels refresh');
	const bare = alchemizeDrive({ items: [{ id: 'alchemize', quantity: 1, instanceId: 's1' }] });
	assert.equal(bare.flags.picker, null, 'scrapping only itself offers nothing');
	assert.ok(bare.log.some((l) => l.includes('alchemize.nothing')), 'just the nothing line');
	const stale = alchemizeDrive({ ctx: { findEnergizable: () => null } });
	assert.equal(stale.flags.banked, 0, 'a vanished pick banks nothing');
	assert.equal(stale.flags.refreshed, 0, 'and refreshes nothing');
}
}
}
}
}
	const { talismanMaxDist, talismanScryAngle, talismanScryCost, talismanApplyScryCost, talismanApplyExp,
		talismanAwarenessDuration, talismanProcFigure, talismanArtifactProcPlan, talismanScryGate, applyTalismanPerTurnCharge,
		talismanChargeCap, talismanLevelCap } = require('./items/talisman.js');
	// `TalismanOfForesight` (tag `v3.3.8`): the caps, the `maxDist()` pair of bounds, the
	// distance-scaled cone angle and its cost, the per-turn trickle and the exp curve.
	assert.equal(talismanChargeCap(), 100);
	assert.equal(talismanLevelCap(), 10);
	assert.equal(talismanScryGate({ charge: 4 }, false), 'low', 'the scry needs 5 charge');
	assert.equal(talismanScryGate({ charge: 5 }, false), 'ok');
	assert.equal(talismanScryGate({ charge: 5, cursed: true }, false), 'cursed');
	assert.equal(talismanScryGate({ charge: 5 }, true), 'missing', 'AntiMagic blocks the action silently');
	assert.equal(talismanScryGate(undefined, false), 'missing');
	// `min(5 + 2*level, (charge-3)/1.08)`: the charge bound bites for a low charge, the level bound
	// for a high one. At +0/100 charge the level bound wins at 5; at +10/5 charge the charge bound
	// wins at 1.85 (the documented "nearly-empty charge" case).
	assert.equal(talismanMaxDist(0, 100), 5);
	assert.equal(talismanMaxDist(10, 100), 25);
	assert.equal(Math.round(talismanMaxDist(10, 5) * 100) / 100, 1.85);
	// `round(200 * 0.92^dist)`: 200 degrees point-blank, 184 at one tile, 92 at nine.
	assert.equal(talismanScryAngle(0), 200);
	assert.equal(talismanScryAngle(1), 184);
	assert.equal(talismanScryAngle(9), 94);
	// The cost is `3 + dist*1.08`, and Java spends it on an *int* charge, truncating: at dist 2 the
	// cost is 5.16, so a charge of 20 becomes 14 with 0.16 owed back out of `partialCharge`.
	const scried = { charge: 20, partialCharge: 0.5 };
	talismanApplyScryCost(scried, 2);
	assert.equal(scried.charge, 14, 'Java truncates the fractional charge');
	assert.equal(Math.round(scried.partialCharge * 100) / 100, 0.34);
	// An over-spend borrows from `partialCharge` and can leave a negative partial on a zero charge,
	// which is Java's own `while (charge < 0)` branch.
	const broke = { charge: 3, partialCharge: 0 };
	talismanApplyScryCost(broke, 0);
	assert.equal(broke.charge, 0);
	assert.equal(Math.round(broke.partialCharge * 100) / 100, 0);
	assert.equal(talismanScryCost(0), 3);
	assert.equal(Math.round(talismanScryCost(25) * 100) / 100, 30);
	// `5 + 2*level()` awareness, the `(int)(3 + dist*1.08)` proc figure, and the `100 + 50*level`
	// exp curve with its level cap.
	assert.equal(talismanAwarenessDuration(0), 5);
	assert.equal(talismanAwarenessDuration(5), 15);
	assert.equal(talismanProcFigure(0), 3);
	assert.equal(talismanProcFigure(2), 5);
	const priestProc = talismanArtifactProcPlan({ heroClass: 'mage', heroSubclass: 'priest', heroLevel: 12,
		targetIsAlly: false, targetIlluminated: true, searingLightRank: 0, searingLightCooldown: false, sunrayRank: 0 });
	assert.deepEqual(priestProc, { consumeIlluminated: true, illuminatedDamage: 17, applyIlluminated: false,
		armSearingLightCooldown: false, sunrayChance: 0, sunrayBlindTurns: 0 }, 'Priest artifacts detonate Illuminated for 5 + hero level');
	const searingProc = talismanArtifactProcPlan({ heroClass: 'mage', heroLevel: 1, targetIsAlly: false,
		targetIlluminated: false, searingLightRank: 2, searingLightCooldown: false, sunrayRank: 0 });
	assert.equal(searingProc.applyIlluminated, true, 'Searing Light lights an eligible target');
	assert.equal(searingProc.armSearingLightCooldown, true, 'Searing Light arms its shared 20-turn cooldown');
	const clericProc = talismanArtifactProcPlan({ heroClass: 'cleric', heroLevel: 1, targetIsAlly: false,
		targetIlluminated: false, searingLightRank: 2, searingLightCooldown: false, sunrayRank: 2 });
	assert.equal(clericProc.applyIlluminated, false, 'Clerics do not trigger Searing Light');
	assert.equal(clericProc.sunrayChance, 0, 'Clerics do not trigger Sunray from an artifact');
	assert.equal(talismanArtifactProcPlan({ heroClass: 'mage', heroLevel: 1, targetIsAlly: false,
		targetIlluminated: false, searingLightRank: 2, searingLightCooldown: true, sunrayRank: 0 }).applyIlluminated, false,
	'Searing Light waits out its cooldown');
	assert.equal(talismanArtifactProcPlan({ heroClass: 'mage', heroLevel: 1, targetIsAlly: true,
		targetIlluminated: false, searingLightRank: 2, searingLightCooldown: false, sunrayRank: 2 }).sunrayChance, 0,
	'artifact procs do not blind allies');
	const sunray1 = talismanArtifactProcPlan({ heroClass: 'mage', heroLevel: 1, targetIsAlly: false,
		targetIlluminated: false, searingLightRank: 0, searingLightCooldown: false, sunrayRank: 1 });
	assert.equal(sunray1.sunrayChance, 3,
	'Sunray rank 1 uses Random.Int(20) < 3 (15%)');
	assert.equal(sunray1.sunrayBlindTurns, 4);
	assert.equal(talismanArtifactProcPlan({ heroClass: 'mage', heroLevel: 1, targetIsAlly: false,
		targetIlluminated: false, searingLightRank: 0, searingLightCooldown: false, sunrayRank: 2 }).sunrayChance, 5,
	'Sunray rank 2 uses Random.Int(20) < 5 (25%)');
	assert.equal(require('./simulation/buffs.js').BUFF_DURATION.searingLightCooldown, 20, 'Searing Light cooldown duration comes from MWL');
	// `Wand.wandProc()`'s first two lines (tag `v3.3.8`, R036-a): Arcane Vision
	// marks the victim aware for `5+5*points`, and a Warlock marks a non-hero
	// victim for `10+level` when `Random.Float()` beats `0.92^((level*charges)+1)`
	// minus 0.07 (the standard `1 - 0.92^x` chance plus 7%, starting at 15%).
	const { arcaneVisionDuration, soulMarkProcThreshold, soulMarkDuration } = require('./talentEffects.js');
	assert.equal(arcaneVisionDuration(2), 15);
	assert.equal(Math.round(soulMarkProcThreshold(0, 1) * 100) / 100, 0.85, 'level-0 single-charge starts at 15%');
	assert.equal(soulMarkDuration(3), 13);
	const wandAim = readFileSync(join(root, 'src/scenes/dungeon/turnLoopAiming.ts'), 'utf8');
	assert.match(wandAim, /talentRank\('arcane_vision'\) > 0[\s\S]*?awareCreatures\.set\(victim/,
		'fireWandShot marks zapped victims aware');
	assert.match(wandAim, /subclass\(\) === 'warlock'[\s\S]*?runDrawFloat\(1\) > soulMarkProcThreshold\(zapLevel, chargesPerCast\)/,
		'fireWandShot rolls the warlock mark per victim');
	assert.match(wandAim, /addBuff\(targetCreature, 'soulmark', soulMarkDuration\(zapLevel\)\)/,
		'the mark lasts 10 + wand level');
	const leveling = { level: 0, exp: 99 };
	assert.equal(talismanApplyExp(leveling, 1), true, '100 exp levels a +0 talisman');
	assert.equal(leveling.level, 1);
	assert.equal(leveling.exp, 0, 'the threshold is subtracted, not reset');
	assert.equal(talismanApplyExp(leveling, 149), false, 'a +1 talisman needs 150');
	assert.equal(leveling.exp, 149);
	assert.equal(talismanApplyExp({ level: 10, exp: 100000 }, 0), false, 'the cap holds at +10');
	// `Foresight.act()`: 0.05 a turn at +0 (2000 turns to full), doubled at +10, and no gain at all
	// past the cap or under AntiMagic.
	const charging = { level: 0, charge: 0, partialCharge: 0 };
	for (let i = 0; i < 20; i++) applyTalismanPerTurnCharge(charging, 1, false, true);
	assert.equal(charging.charge, 1, '20 turns at +0 = exactly one charge');
	// Not exactly 0: twenty `float` additions of 0.05 leave a residue of ~1.2e-7, which is Java's own
	// arithmetic (`partialCharge` is a float there too), not a port artefact.
	assert.ok(Math.abs(charging.partialCharge) < 1e-6, `float residue stays negligible (${charging.partialCharge})`);
	const fast = { level: 10, charge: 0, partialCharge: 0 };
	for (let i = 0; i < 10; i++) applyTalismanPerTurnCharge(fast, 1, false, true);
	assert.equal(fast.charge, 1, '10 turns at +10 = exactly one charge');
	const immuneCharge = { level: 0, charge: 0, partialCharge: 0 };
	applyTalismanPerTurnCharge(immuneCharge, 1, true, true);
	assert.equal(immuneCharge.partialCharge, 0, 'AntiMagic gains nothing');
	const pausedCharge = { level: 0, charge: 0, partialCharge: 0 };
	applyTalismanPerTurnCharge(pausedCharge, 1, false, false);
	assert.equal(pausedCharge.partialCharge, 0, 'a suppressed regen tick gains nothing');
	const fullCharge = { level: 0, charge: 100, partialCharge: 0.5 };
	applyTalismanPerTurnCharge(fullCharge, 1, false, true);
	assert.equal(fullCharge.partialCharge, 0.5, 'a capped talisman is left entirely alone');
// The moved scry flow (`TalismanFlowContext`, the file-size refactor's ninth extraction):
// driven headlessly on a stub 10x10 level with a scripted aimer.
const { useTalismanFlow, checkTalismanAwarenessFlow } = require('./items/talisman.js');
const { WALL } = require('./dungeonConstants.js');
function talismanDrive(overrides = {}) {
	const log = [];
	const explored = new Set();
	const flags = { travel: false, refreshed: false, turns: 0, uncloaked: false, procs: [] };
	const talisman = { level: 0, charge: 100, partialCharge: 0, exp: 0, ...overrides.talisman };
	const ctx = {
		magicImmune: false,
		heroPos: { x: 0, y: 0 },
		levelSize: { width: 10, height: 10 },
		talismanOf: () => talisman,
		beginAim: (opts) => { log.push(`aim:${opts.range}`); ctx.aimOpts = opts; },
		trueDistanceTo: (cell) => Math.hypot(cell.x, cell.y),
		isCellVisible: () => false,
		isCellExplored: (x, y) => explored.has(y * 10 + x),
		markCellExplored: (x, y) => { explored.add(y * 10 + x); },
		terrainAt: () => WALL + 1,
		isSecretCell: () => false,
		discoverSecret: () => false,
		creatureAt: () => null,
		markCreatureAware: (c, d) => { log.push(`aware:${d}`); },
		artifactProc: (creature, artifactLevel, chargesUsed) => flags.procs.push({ creature, artifactLevel, chargesUsed }),
		hasGroundItem: () => false,
		markHeapAware: (i, d) => { log.push(`heap:${i}:${d}`); },
		cellIndex: (x, y) => y * 10 + x,
		insideLevel: (x, y) => x >= 0 && y >= 0 && x < 10 && y < 10,
		clearTravel: () => { flags.travel = true; },
		dispelInvisibility: () => { flags.uncloaked = true; },
		refresh: () => { flags.refreshed = true; },
		spendTurn: () => { flags.turns++; },
		say: (line, level) => { log.push(`say:${level}:${line}`); },
		t: (key) => key,
		...overrides.ctx,
	};
	return { ctx, log, explored, talisman, flags };
}
// A 3-tile scry maps its cone at 1 exp a cell (no level on this board), pays the scry cost -
// `3 + 3*1.08` truncated with the partial books - uncloaks and spends one turn.
{
	const d = talismanDrive();
	useTalismanFlow(d.ctx);
	assert.equal(d.log[0], 'aim:10', `the aimer opens over the whole floor, got ${d.log[0]}`);
	assert.equal(d.log[1], 'say:positive:items.artifacts.talismanofforesight.prompt');
	d.ctx.aimOpts.onConfirm({ x: 3, y: 0 });
	assert.ok(d.explored.size > 0 && d.explored.size < 100, `the cone maps ground (${d.explored.size})`);
	assert.equal(d.talisman.exp, d.explored.size, 'one exp per mapped cell');
	assert.equal(d.talisman.level ?? 0, 0, 'no level on this board');
	assert.equal(d.talisman.charge, 92, 'a 3-tile scry pays its cost');
	assert.ok(d.talisman.partialCharge > 0.75 && d.talisman.partialCharge < 0.77, `partial books kept (${d.talisman.partialCharge})`);
	assert.ok(d.flags.turns === 1 && d.flags.uncloaked && d.flags.refreshed, 'one turn, uncloaked, refreshed');
}
// Every cone cell with a creature and a heap marks both (5-turn marks at +0) and banks the
// unseen bonuses - one artifact level on this board, with the exact remainder.
{
	const d = talismanDrive({ ctx: { creatureAt: () => ({}), hasGroundItem: () => true } });
	useTalismanFlow(d.ctx);
	d.ctx.aimOpts.onConfirm({ x: 3, y: 0 });
	const cells = d.explored.size;
	assert.ok(cells >= 10, `a 156-degree cone covers real ground (${cells})`);
	assert.equal(d.log.filter((l) => l === 'aware:5').length, cells, 'every cell marks its creature');
	assert.equal(d.flags.procs.length, cells, 'the scry invokes Artifact.artifactProc once for each hostile target');
	assert.equal(d.log.filter((l) => l.startsWith('heap:')).length, cells, 'every cell marks its heap');
	assert.equal(d.talisman.level, 1, 'the unseen bonuses level the artifact');
	assert.equal(d.talisman.exp, 21 * cells - 100, 'mapped + unseen creature + unseen heap, minus the level');
	assert.ok(d.log.some((l) => l.includes('levelup')), 'the level is announced');
}
// The legacy number reaches the hook even though v3.3.8's Artifact.artifactProc ignores both arguments.
{
	const target = { isAlly: false, isNPC: false };
	const d = talismanDrive({ ctx: { creatureAt: (x, y) => x === 1 && y === 0 ? target : null } });
	useTalismanFlow(d.ctx);
	d.ctx.aimOpts.onConfirm({ x: 3, y: 0 });
	assert.deepEqual(d.flags.procs, [{ creature: target, artifactLevel: 0, chargesUsed: 6 }], 'distance 3 passes (int)(3 + dist*1.08) once');
}
// Refusals: aiming at his own cell spends nothing; cursed/low/AntiMagic never reach the aimer.
{
	const own = talismanDrive();
	useTalismanFlow(own.ctx);
	own.ctx.aimOpts.onConfirm({ x: 0, y: 0 });
	assert.equal(own.explored.size, 0, 'his own cell scries nothing');
	assert.equal(own.flags.turns, 0, 'and spends nothing');
	const cursed = talismanDrive({ talisman: { level: 0, charge: 100, cursed: true } });
	useTalismanFlow(cursed.ctx);
	assert.ok(cursed.log.some((l) => l.includes('desc_cursed')), `cursed reports, got ${cursed.log}`);
	const low = talismanDrive({ talisman: { level: 0, charge: 4 } });
	useTalismanFlow(low.ctx);
	assert.ok(low.log.some((l) => l.includes('low_charge')), `uncharged reports, got ${low.log}`);
	const immune = talismanDrive({ ctx: { magicImmune: true } });
	useTalismanFlow(immune.ctx);
	assert.ok(!immune.log.some((l) => l.startsWith('aim:')), 'AntiMagic opens nothing');
}
// The trap warning: one uneasy line per run of secrets in sight, then silence; none, reset.
{
	const d = talismanDrive({ ctx: { isCellVisible: () => true, isSecretCell: (x, y) => x === 1 && y === 0 } });
	checkTalismanAwarenessFlow(d.ctx);
	assert.ok(d.log.some((l) => l.includes('foresight.uneasy')), `the warning fires, got ${d.log}`);
	assert.equal(d.talisman.warn, true);
	assert.ok(d.flags.travel, 'the warning interrupts travel');
	const n = d.log.length;
	checkTalismanAwarenessFlow(d.ctx);
	assert.equal(d.log.length, n, 'no repeat while the run continues');
	const clear = talismanDrive();
	checkTalismanAwarenessFlow(clear.ctx);
	assert.equal(clear.talisman.warn ?? false, false, 'no secrets resets the latch');
}
	const { roseLevelCap, roseChargeCap, roseGhostMaxHp, roseGhostAttackSkill, roseGhostDefenseSkill,
		roseGhostDamageRange, roseGhostStrength, applyRoseRecharge, roseSummonGate, rosePetalsNeeded,
		rosePetalDropCap, rosePetalPickup, randomRosePetalDropCell } = require('./items/rose.js');
	// `DriedRose` (tag `v3.3.8`): the caps and the ghost's whole stat line.
	assert.equal(roseLevelCap(), 10);
	assert.equal(roseChargeCap(), 100);
	assert.equal(roseGhostMaxHp(0), 20, 'a +0 rose raises a 20 HP ghost');
	assert.equal(roseGhostMaxHp(10), 100);
	assert.equal(roseGhostAttackSkill(7), 16, 'hero.lvl + 9');
	assert.equal(roseGhostDefenseSkill(7), 11, 'hero.lvl + 4');
	assert.deepEqual(roseGhostDamageRange(), [0, 5], 'a bare-handed ghost rolls NormalIntRange(0, 5)');
	assert.equal(roseGhostStrength(0), 13);
	assert.equal(roseGhostStrength(9), 17, 'level()/2 is integer division');
	// The `AC_SUMMON` ladder, in Java's own order.
	assert.equal(roseSummonGate(undefined, true, false, false), 'missing');
	assert.equal(roseSummonGate({ charge: 100 }, false, false, false), 'quest', 'the Sad Ghost quest gates it');
	assert.equal(roseSummonGate({ charge: 100 }, true, true, false), 'spawned', 'one ghost at a time');
	assert.equal(roseSummonGate({ charge: 99 }, true, false, false), 'no_charge', 'it must be *full*, not just charged');
	assert.equal(roseSummonGate({ charge: 100, cursed: true }, true, false, false), 'cursed');
	assert.equal(roseSummonGate({ charge: 100 }, true, false, false), 'ok');
	assert.equal(roseSummonGate({ charge: 100 }, true, false, true), 'missing', 'AntiMagic blocks it silently');
	// `roseRecharge.act()` with no ghost: `1/5` a turn, 500 turns to a full charge, and Java's
	// *strict* `> 1` boundary - exactly 1.0 sits without paying out.
	const roseCharging = { charge: 0, partialCharge: 0 };
	for (let i = 0; i < 4; i++) applyRoseRecharge(roseCharging, { ghostAlive: false, ringMultiplier: 1, magicImmune: false, regenOn: true });
	assert.equal(roseCharging.charge, 0, 'four turns of 0.2 is still under a whole charge');
	assert.ok(Math.abs(roseCharging.partialCharge - 0.8) < 1e-9);
	const fifth = applyRoseRecharge(roseCharging, { ghostAlive: false, ringMultiplier: 1, magicImmune: false, regenOn: true });
	assert.ok(!fifth.charged, 'a boundary of exactly 1.0 does not pay out');
	for (let i = 0; i < 4; i++) applyRoseRecharge(roseCharging, { ghostAlive: false, ringMultiplier: 1, magicImmune: false, regenOn: true });
	assert.equal(roseCharging.charge, 1, 'ten turns bank exactly one charge');
	const roseCapped = { charge: 100, partialCharge: 0 };
	const cappedTick = applyRoseRecharge(roseCapped, { ghostAlive: false, ringMultiplier: 1, magicImmune: false, regenOn: true });
	assert.equal(roseCapped.charge, 100, 'a full rose is left alone');
	assert.ok(!cappedTick.charged, 'and does not re-announce itself');
	const roseSuppressed = { charge: 0, partialCharge: 0 };
	applyRoseRecharge(roseSuppressed, { ghostAlive: false, ringMultiplier: 1, magicImmune: true, regenOn: true });
	applyRoseRecharge(roseSuppressed, { ghostAlive: false, ringMultiplier: 1, magicImmune: false, regenOn: false });
	applyRoseRecharge({ charge: 0, partialCharge: 0, cursed: true }, { ghostAlive: false, ringMultiplier: 1, magicImmune: false, regenOn: true });
	assert.equal(roseSuppressed.charge, 0, 'AntiMagic and a paused regen both gain nothing');
	// With a ghost alive the clock heals *instead*: `HT/500` a turn, and the charge never moves.
	const roseHealing = { charge: 0, partialCharge: 0 };
	let healed = 0;
	for (let i = 0; i < 50; i++) {
		healed += applyRoseRecharge(roseHealing, { ghostAlive: true, ghostHp: 0, ghostMaxHp: 100, ringMultiplier: 1, magicImmune: false, regenOn: true }).ghostHealed;
	}
	// Nine, not ten: Java's healing loop is `while (partialCharge > 1)`, *strictly* greater, so the
	// tenth point of a 50-tick tenth sits at exactly 1.0 and waits for the 51st - the loop, not the
	// "heals to full over 500 turns" comment above it, is what this port reproduces.
	assert.equal(healed, 9, '50 turns heals a 100 HP ghost by 9, the strict boundary holding the tenth');
	assert.equal(roseHealing.charge, 0, 'and no charge accrues while the ghost lives');
	const fullGhost = applyRoseRecharge({ charge: 0, partialCharge: 0.5 }, { ghostAlive: true, ghostHp: 100, ghostMaxHp: 100, ringMultiplier: 1, magicImmune: false, regenOn: true });
	assert.equal(fullGhost.ghostHealed, 0);
	// `RegularLevel`'s petal drop: `ceil((depth/2 - dropped)/3)`, integer division inside the ceil.
	assert.equal(rosePetalsNeeded(2, 0), 1, 'depth 2 wants its first petal');
	assert.equal(rosePetalsNeeded(6, 1), 1, 'depth 6, one dropped: (3-1)/3 rounds up to 1');
	assert.equal(rosePetalsNeeded(10, 5), 0, 'on schedule means no extra petals');
	assert.equal(rosePetalsNeeded(12, 0), 2, 'far behind drops two');
	assert.equal(rosePetalDropCap(), 11);
	// `DriedRose.Petal.doPickUp()`'s four outcomes.
	assert.equal(rosePetalPickup(undefined), 'no_rose');
	assert.equal(rosePetalPickup({ level: 0 }), 'levelup');
	assert.equal(rosePetalPickup({ level: 9 }), 'maxlevel', 'the tenth petal tops it out');
	assert.equal(rosePetalPickup({ level: 10 }), 'no_room');
	// `RegularLevel.randomDropCell()` shuffles rooms, samples only StandardRoom interiors,
	// and applies its ordered 100-try placement predicate (tag `v3.3.8`).
	const petalPoints = Array.from({ length: 8 }, (_, i) => ({ x: i + 1, y: i + 1 }));
	let petalPointIndex = 0, petalShuffleCount = 0, entranceSamples = 0;
	const petalRoom = { label: 'standard:plants', left: 0, top: 0, right: 9, bottom: 9,
		random: () => petalPoints[petalPointIndex++] };
	const petalRooms = [
		{ label: 'entrance:plain', left: 0, top: 0, right: 4, bottom: 4, random: () => { entranceSamples++; throw new Error('entrance room sampled'); } },
		{ label: 'special:magicWell', left: 0, top: 0, right: 4, bottom: 4, random: () => { throw new Error('special room sampled'); } },
		petalRoom,
	];
	const petalDrop = randomRosePetalDropCell({
		rooms: petalRooms,
		shuffle: () => { petalShuffleCount++; },
		randomIntRange: () => { throw new Error('room.random() must supply the point'); },
		passable: (at) => at.x !== 1,
		solid: (at) => at.x === 2,
		isExit: (at) => at.x === 3,
		hasHeap: (at) => at.x === 4,
		roomCanPlaceItem: (_room, at) => at.x !== 5,
		hasMob: (at) => at.x === 6,
		trapDestroysItems: (at) => at.x === 7,
	});
	assert.deepEqual(petalDrop, { x: 8, y: 8 }, 'each Java exclusion retries within the selected standard room');
	assert.equal(petalPointIndex, 8);
	assert.equal(petalShuffleCount, 8, 'Java shuffles the room list before each attempt');
	assert.equal(entranceSamples, 0, 'roomEntrance is skipped before sampling');
	let exhaustedPetalAttempts = 0;
	assert.equal(randomRosePetalDropCell({
		rooms: [{ kind: 'standard', left: 1, top: 1, right: 3, bottom: 3, random: () => { exhaustedPetalAttempts++; return { x: 2, y: 2 }; } }],
		shuffle: () => {}, randomIntRange: () => 2, passable: () => true, solid: () => false,
		isExit: () => false, hasHeap: () => false, roomCanPlaceItem: () => true, hasMob: () => false,
		trapDestroysItems: () => true,
	}), null, 'no valid cell after Java’s 100 tries returns no drop cell');
	assert.equal(exhaustedPetalAttempts, 100);
	assert.equal(randomRosePetalDropCell({
		rooms: [{ kind: 'special', left: 1, top: 1, right: 3, bottom: 3 }],
		shuffle: () => {}, randomIntRange: () => 2, passable: () => true, solid: () => false,
		isExit: () => false, hasHeap: () => false, roomCanPlaceItem: () => true, hasMob: () => false,
		trapDestroysItems: () => false,
	}), null, 'without a StandardRoom Java returns no drop cell');
	const { wealthEquipBonus, wealthConsumableTier, wealthDeathRolls, wealthDropFlareColor, initialiseWealthTrackers,
		planWealthDrops } = require('./items/wealthDrops.js');
	// `RingOfWealth.tryForBonusDrop` (tag `v3.3.8`): the capped equip-bonus loop, the consumable
	// tier thresholds and the per-kill roll counts.
	assert.equal(wealthEquipBonus([]), 0);
	assert.equal(wealthEquipBonus([3]), 3, 'one ring contributes its own level');
	assert.equal(wealthEquipBonus([3, 5]), 7, 'a higher second ring adds 5 + min(3, 2)');
	assert.equal(wealthEquipBonus([5, 3]), 7, 'a lower one adds min(3, 2)');
	assert.equal(wealthEquipBonus([3, 3, 3]), 7, 'the cap keeps a third ring from compounding');
	// `genConsumableDrop`: "60% chance - 4% per level" low, "30% + 2% per level" mid.
	assert.equal(wealthConsumableTier(0, 0.5), 1);
	assert.equal(wealthConsumableTier(0, 0.7), 2);
	assert.equal(wealthConsumableTier(0, 0.95), 3);
	assert.equal(wealthConsumableTier(15, 0.5), 2, 'the low tier is gone by +15');
	assert.equal(wealthConsumableTier(15, 0.7), 3, 'and the high tier has grown to 40%');
	assert.deepEqual([1, 2, 3, 4].map(wealthDropFlareColor), [0x00ff00, 0x00aaff, 0xaa00ff, 0xffaa00], 'Java\'s four bonus-drop flare colors');
	assert.equal(wealthDeathRolls(true, false), 15);
	assert.equal(wealthDeathRolls(false, true), 5);
	assert.equal(wealthDeathRolls(false, false), 1);
	// A scripted RNG, so the counter arithmetic and the plan sequence are pinned exactly.
	const scripted = (values) => {
		const queue = [...values];
		const rng = {
			int: () => queue.shift(),
			float: () => queue.shift(),
			normalIntRange: () => queue.shift(),
		};
		return rng;
	};
	const low = (roll) => planWealthDrops({ triesToDrop: 7, dropsToEquip: 6 }, 8, 1, 1, scripted([0.5, roll, 4])).plans[0];
	assert.deepEqual([0, 1, 2, 3].map(low), [{ kind: 'gold' }, { kind: 'stone' }, { kind: 'potion' }, { kind: 'scroll' }],
		'low-tier generator keeps Java\'s gold/stone/potion/scroll order');
	const fresh = initialiseWealthTrackers(scripted([7, 6]));
	assert.deepEqual(fresh, { triesToDrop: 7, dropsToEquip: 6 });
	// One call with `tries = 8` on a {7, 6} counter: the counter goes to -1, so one consumable pays
	// out (`dropsToEquip` 6 -> 5) and the counter refills by the drawn 4, landing at 3.
	// `Random.Float()` 0.5 takes the low tier, whose `Int(4)` of 2 is a potion, and `bonus - 1` = 0.
	// the mid tier's cases 1 and 2 are the exotic halves (R052); the high tier's float decides Divine Inspiration / Metamorphosis
	const mid = (roll, ...tail) => planWealthDrops({ triesToDrop: 7, dropsToEquip: 6 }, 8, 1, 1, scripted([0.7, roll, ...tail, 4])).plans[0];
	assert.deepEqual(mid(1), { kind: 'exoticPotion' });
	assert.deepEqual(mid(2), { kind: 'exoticScroll' });
	// `RingOfWealth.genMidValueConsumable()` case 3 draws `Int(2)` for the usable unstable pair;
	// case 5 is Honeypot (`RingOfWealth.java`, tag `v3.3.8`).
	assert.deepEqual(mid(3, 0), { kind: 'unstableBrew' });
	assert.deepEqual(mid(3, 1), { kind: 'unstableSpell' });
	assert.deepEqual(mid(5), { kind: 'honeypot' });
	const high = (roll, chance, float) => planWealthDrops({ triesToDrop: 7, dropsToEquip: 6 }, 8, 1, 1, scripted([0.95, roll, float, 4]), chance).plans[0];
	assert.deepEqual(high(2, 0.5, 0.2), { kind: 'potionDivineInspiration' });
	assert.deepEqual(high(2, 0, 0.2), { kind: 'potionExperience' }, 'no ExoticCrystals: the chance is 0');
	assert.deepEqual(high(3, 0.5, 0.2), { kind: 'scrollMetamorphosis' });
	assert.deepEqual(high(3, 0.5, 0.9), { kind: 'scrollTransmutation' });
	assert.deepEqual(planWealthDrops({ triesToDrop: 7, dropsToEquip: 6 }, 8, 1, 1, scripted([0.95, 1, 4])).plans[0],
		{ kind: 'stoneOfEnchantment' });
	const one = planWealthDrops({ triesToDrop: 7, dropsToEquip: 6 }, 8, 1, 1, scripted([0.5, 2, 4]));
	assert.deepEqual(one.plans, [{ kind: 'potion' }]);
	assert.deepEqual(one.tiers, [1], 'the consumable plan retains the low-tier flare selection');
	assert.deepEqual(one.trackers, { triesToDrop: 3, dropsToEquip: 5 });
	// Two payouts from one boss-sized call: the consumable first (`dropsToEquip` still had one left),
	// then an equipment drop, then the refill lifts the counter out of the loop. The scripted draws
	// follow Java's own order - `Float()` for the tier, `Int(4)`/`Int(6)`/`Int(4)` down the
	// high/mid/low chain, then the loop's two `NormalIntRange` draws and the equipment `Int(5)`.
	const boss = planWealthDrops({ triesToDrop: 1, dropsToEquip: 1 }, 15, 3, 3, scripted([0.95, 0, 0, 2, 4, 3, 8, 12]));
	// Java nests the doublings (high's `quantity *2` around mid's `quantity *2`), which is four
	// potions in one stack - the nesting is the mechanic, so the plan keeps it.
	assert.deepEqual(boss.plans, [
		{ kind: 'doubled', inner: { kind: 'doubled', inner: { kind: 'potion' } } },
		{ kind: 'equip', slot: 'ring', level: 2 },
	], 'a doubly-doubled potion, then the equip payout at equipBonus - 1');
	assert.deepEqual(boss.tiers, [3, null], 'the high consumable tier is retained and equipment waits for its generated level');
	assert.deepEqual(boss.trackers, { triesToDrop: 2, dropsToEquip: 8 }, 'the equip counter refilled by the drawn 8');
	const equip = (roll) => planWealthDrops({ triesToDrop: 1, dropsToEquip: 0 }, 1, 1, 1, scripted([roll, 1, 1])).plans[0];
	assert.deepEqual([0, 1, 2, 3, 4].map(equip), [
		{ kind: 'equip', slot: 'weapon', level: 0 }, { kind: 'equip', slot: 'weapon', level: 0 },
		{ kind: 'equip', slot: 'armor', level: 0 }, { kind: 'equip', slot: 'ring', level: 0 },
		{ kind: 'equip', slot: 'artifact', level: 0 },
	], 'equipment generator preserves Java\'s weapon/weapon/armor/ring/artifact deck');
	// The mid tier's Bomb case becomes a DoubleBomb when the high tier doubles it, exactly as
	// Java's `if (i instanceof Bomb) return new Bomb.DoubleBomb();` does.
	const doubleBomb = planWealthDrops({ triesToDrop: 0, dropsToEquip: 5 }, 1, 1, 1, scripted([0.95, 0, 4, 7]));
	assert.deepEqual(doubleBomb.plans, [{ kind: 'doubleBomb' }]);
	assert.deepEqual(doubleBomb.tiers, [3]);
	assert.deepEqual(doubleBomb.trackers, { triesToDrop: 6, dropsToEquip: 4 });
	const { artifactRechargeAmount, artifactRechargeEffect, bankArtifactCharge, chaliceRechargeHeal, roseRechargeGhostHeal, weaponRechargeWindow } = require('./items/artifactRecharge.js');
	// `ArtifactRecharge.chargeArtifacts()` (tag `v3.3.8`): every artifact's own `charge()` override,
	// with its rate and its guard set. Java's base `Artifact.charge()` is a no-op, so anything not
	// in the table must be too.
	assert.deepEqual(artifactRechargeEffect('talisman'), { kind: 'charge', rate: 2, capZeroesPartial: true, fullLineKey: 'items.artifacts.talismanofforesight.full_charge', guards: 'cursedAndImmune' });
	assert.deepEqual(artifactRechargeEffect('sandals'), { kind: 'charge', rate: 2, capZeroesPartial: true, guards: 'cursedAndImmune' });
	assert.deepEqual(artifactRechargeEffect('holyTome'), { kind: 'charge', rate: 0.25, capZeroesPartial: true, guards: 'cursedAndImmune' });
	assert.deepEqual(artifactRechargeEffect('toolkit'), { kind: 'charge', rate: 0.25, capZeroesPartial: false, guards: 'immuneOnly' });
	assert.deepEqual(artifactRechargeEffect('cape'), { kind: 'addCharge', rate: 4, procAtCap: true, guards: 'none' });
	assert.deepEqual(artifactRechargeEffect('chains'), { kind: 'charge', rate: 0.5, capZeroesPartial: false, guards: 'cursedAndImmune' });
	assert.equal(artifactRechargeAmount(artifactRechargeEffect('cloak'), 1, true, 3), 1, 'equipped cloak receives the full ArtifactRecharge amount');
	assert.equal(artifactRechargeAmount(artifactRechargeEffect('cloak'), 1, false, 0), 0, 'unequipped cloak without Light Cloak receives no recharge');
	assert.equal(artifactRechargeAmount(artifactRechargeEffect('cloak'), 1, false, 1), 0.25, 'unequipped cloak at Light Cloak I receives 0.75*1/3');
	assert.equal(artifactRechargeAmount(artifactRechargeEffect('cloak'), 1, false, 2), 0.5, 'unequipped cloak at Light Cloak II receives 0.75*2/3');
	assert.equal(artifactRechargeAmount(artifactRechargeEffect('cloak'), 1, false, 3), 0.75, 'unequipped cloak at Light Cloak III receives 0.75*3/3');
	assert.equal(artifactRechargeAmount(artifactRechargeEffect('talisman'), 1, false, 1), 1, 'Light Cloak scaling applies only to the Cloak');
	assert.equal(artifactRechargeEffect('hourglass').kind, 'none', 'the Hourglass never overrides charge()');
	assert.equal(artifactRechargeEffect('not-an-artifact').kind, 'none');
	assert.equal(weaponRechargeWindow(false, 0), false, 'no recharge buff means no Weapon Recharging window');
	assert.equal(weaponRechargeWindow(true, 0), true, 'wand Recharging opens Weapon Recharging');
	assert.equal(weaponRechargeWindow(false, 1), true, 'ArtifactRecharge also opens Weapon Recharging (Hero.damageRoll, v3.3.8)');
	// The bank: whole units onto the integer charge, and the cap's two behaviours (Beacon/Chains/
	// Toolkit keep the fraction they had banked; everything else zeroes it).
	const banking = { charge: 0, partialCharge: 0 };
	assert.equal(bankArtifactCharge(banking, 100, 2, 4, true), false);
	assert.deepEqual(banking, { charge: 8, partialCharge: 0 });
	const capped = { charge: 9, partialCharge: 0 };
	assert.equal(bankArtifactCharge(capped, 10, 2, 4, true), true, 'rate 2 x 4 overflows a cap of 10');
	assert.deepEqual(capped, { charge: 10, partialCharge: 0 });
	const keepsFraction = { charge: 9, partialCharge: 0.5 };
	assert.equal(bankArtifactCharge(keepsFraction, 10, 0.25, 4, false), true);
	assert.deepEqual(keepsFraction, { charge: 10, partialCharge: 0.5 });
	// `ChaliceOfBlood.charge()`: `healDelay = (10 - (1.33 + level*0.667))/amount`, `heal = 5/healDelay`,
	// with Java's `Random.Float() < heal % 1` rounding the fraction up.
	assert.equal(chaliceRechargeHeal(10, 1, 0.9), 2, 'a +10 chalice heals a flat 2 a turn');
	assert.equal(chaliceRechargeHeal(10, 1, 0.1), 3, 'and 3 when the fractional roll lands');
	assert.equal(chaliceRechargeHeal(0, 1, 0.9), 0, 'a +0 chalice usually heals nothing');
	// `DriedRose.charge()`'s ghost half.
	assert.equal(roseRechargeGhostHeal(0, 1), 1);
	assert.equal(roseRechargeGhostHeal(3, 1), 2, '(1 + level/3) * amount');
	assert.equal(roseRechargeGhostHeal(9, 4), 16);
	// `Talent.onFoodEaten()` via `applyMealEatenEffects` (tag `v3.3.8`): the meal talents
	// shared by ordinary food and `HornOfPlenty.doEatEffect()` (horn callers pass base 0 -
	// the horn grants satiety, never HP). combat.ts is stubbed: the helper under test never
	// touches addBuff/reigniteBuff (only the mystery-meat branch does, untested here), and
	// nothing under test reads buffBlocked (the retribution branch does - stubbed open); doomDamage rides along for the later scroll drive's applyDamage
	// the challenges/i18n stubs above already cover this module's other two imports.
	writeFileSync(join(out, 'combat.js'), 'exports.BUFF_DURATION = { aggression: 20 };\nexports.addCalls = [];\nexports.addBuff = (target, id, duration) => exports.addCalls.push({ target, id, duration });\nexports.reigniteBuff = () => {};\nexports.buffBlocked = () => false;\nexports.doomDamage = require("./simulation/buffs.js").doomDamage;\n');
	compile(join(root, 'src/talentEffects.ts'), 'talentEffects.js');
	compile(join(root, 'src/items/consumables.ts'), 'items/consumables.js');
	const { applyMealEatenEffects, eatFood } = require('./items/consumables.js');
	{
		const food = { id: 'meatPie', quantity: 1, identified: true };
		const scene = {
			requestedItemId: 'meatPie', requestedItemInstanceId: undefined,
			bag: { find: (id) => id === 'meatPie' ? food : undefined, remove: () => { food.quantity--; } },
			hero: { hp: 10, maxHp: 20, buffs: {} }, heroClass: 'warrior', hunger: 449,
			waterskin: 0, ammo: 0, freeTurnNext: false, wandBonusDamage: 0,
			physicalBonusDamage: 0, physicalBonusAttacks: 0, heroBarrier: { total: 0, add: () => {} },
			subclass: () => null, talentRank: () => 0, eatBerrySeedPayout: () => {},
			grantHeroShield: () => {}, wandCharges: { refund: () => {} }, showHeal: () => {},
			say: () => {}, applyPotionEffect: () => {},
		};
		assert.equal(eatFood(scene), true, 'MeatPie is consumed through the ordinary food path');
		assert.equal(food.quantity, 0);
		assert.equal(scene.hunger, 0, 'MeatPie subtracts its authored 900 hunger energy');
		assert.equal(scene.hero.buffs.wellFed, 450, 'MeatPie resets WellFed to STARVING');
	}
	{
		//`Blandfruit.execute()` (tag `v3.3.8`): a plain fruit refuses AC_EAT with
		//the `raw` line and is never consumed - only a cooked fruit feeds.
		const fruit = { id: 'blandfruit', quantity: 1, identified: true };
		const said = [];
		const rawScene = {
			requestedItemId: 'blandfruit', requestedItemInstanceId: undefined,
			bag: { items: [fruit], find: (id) => id === 'blandfruit' ? fruit : undefined, remove: () => { fruit.quantity--; } },
			say: (line) => { said.push(line); },
		};
		assert.equal(eatFood(rawScene), false, 'a plain blandfruit refuses to be eaten');
		assert.equal(fruit.quantity, 1, 'the refused fruit is never consumed');
		assert.deepEqual(said, ['items.food.blandfruit.raw'], 'the refusal is the raw line');
	}
	{
		//`Potion.setKnown()`'s `!anonymous` gate at the quaff dispatch: Java's
		//`ElixirOfAquaticRejuvenation.apply()` never calls `identify()`, so its
		//quaff marks nothing, while an ordinary healing quaff still marks.
		const { quaffPotion } = require('./items/consumables.js');
		function quaffDrive(id) {
			const item = { id, quantity: 1, identified: false };
			const calls = [];
			const scene = {
				requestedItemId: id, requestedItemInstanceId: undefined,
				hero: { hp: 10, maxHp: 20, buffs: {} },
				talentRank: () => 0,
				bag: { items: [item], find: (wanted) => wanted === id ? item : undefined, remove: () => { item.quantity--; } },
				applyPotionEffect: (quaffed, opts) => { calls.push([quaffed, opts]); },
				say: () => {},
			};
			return { scene, calls, item };
		}
		const aquaQuaff = quaffDrive('elixirAquaticRejuvenation');
		assert.equal(quaffPotion(aquaQuaff.scene), true);
		assert.deepEqual(aquaQuaff.calls, [['elixirAquaticRejuvenation', { anonymous: true }]], 'the elixir quaff stays anonymous');
		assert.equal(aquaQuaff.item.quantity, 0, 'the quaffed elixir is consumed');
		const healQuaff = quaffDrive('potionHealing');
		assert.equal(quaffPotion(healQuaff.scene), true);
		assert.deepEqual(healQuaff.calls, [['potionHealing', { anonymous: false }]], 'an ordinary quaff still marks');
		//`Talent.onPotionUsed()` (v3.3.8): Liquid Willpower shields on every ordinary quaff,
		//with Strength/Experience at talentFactor 2; rank zero never shields.
		const willpowerQuaff = quaffDrive('potionStrength');
		const shield = { total: 0, add(n) { this.total += n; } };
		willpowerQuaff.scene.talentRank = (id) => id === 'liquid_willpower' ? 1 : 0;
		willpowerQuaff.scene.heroBarrier = shield;
		assert.equal(quaffPotion(willpowerQuaff.scene), true);
		assert.equal(shield.total, 3, 'Liquid Willpower rank 1 shields round(2*HT*0.065) on a strength quaff');
		const noWillpowerQuaff = quaffDrive('potionHealing');
		const flatShield = { total: 0, add() {} };
		noWillpowerQuaff.scene.heroBarrier = flatShield;
		assert.equal(quaffPotion(noWillpowerQuaff.scene), true);
		assert.equal(flatShield.total, 0, 'Liquid Willpower rank zero never shields');
		//The shared hook's own shape (`Potion.onThrow` uses factor 1 for ordinary
		//flasks) and `Barrier.setShield`'s keep-larger semantics: a smaller new
		//shield never lowers an existing one.
		const { applyLiquidWillpower } = require('./items/consumables.js');
		const thrown = quaffDrive('potionToxicGas');
		const thrownShield = { total: 0, add(n) { this.total += n; } };
		thrown.scene.talentRank = (id) => id === 'liquid_willpower' ? 1 : 0;
		thrown.scene.heroBarrier = thrownShield;
		applyLiquidWillpower(thrown.scene, 1);
		assert.equal(thrownShield.total, 1, 'an ordinary thrown flask shields round(HT*0.065)');
		applyLiquidWillpower(thrown.scene, 1);
		assert.equal(thrownShield.total, 1, 'setShield never stacks onto the same shield');
		const kept = quaffDrive('potionHealing');
		const keptShield = { total: 5, add() {} };
		kept.scene.setHeroBarrier = (amount) => { if (keptShield.total <= amount) keptShield.total = amount; };
		kept.scene.heroBarrier = keptShield;
		kept.scene.talentRank = (id) => id === 'liquid_willpower' ? 2 : 0;
		applyLiquidWillpower(kept.scene, 1);
		assert.equal(keptShield.total, 5, 'a smaller new shield never lowers the current one');
		keptShield.total = 1;
		applyLiquidWillpower(kept.scene, 1);
		assert.equal(keptShield.total, 2, 'a larger new shield replaces the current one');
	}
	const mealScene = (heroClass, ranks, hp = 10) => {
		const state = {
			heroClass,
			hero: { hp, maxHp: 20, buffs: {} },
			talentRank: (id) => ranks[id] ?? 0,
			wandBonusDamage: 0,
			refunded: 0,
			wandCharges: { refund: (n) => { state.refunded = n; } },
			ammo: 0,
			freeTurnNext: false,
			physicalBonusDamage: 0,
			physicalBonusAttacks: 0,
			showHeal: () => {},
			say: () => {},
		};
		return state;
	};
	//`Talent.onFoodEaten()` (v3.3.8) gates on hasTalent(HEARTY_MEAL): a warrior
	//without the talent never heals from a meal (the old class-only gate granted the
	//formula's base 2 HP at rank zero).
	let meal = mealScene('warrior', {}, 4);
	assert.equal(applyMealEatenEffects(meal, 0), 0, 'a talentless warrior never hearty-heals');
	assert.equal(meal.hero.hp, 4, 'no base-2 heal at rank zero');
	meal = mealScene('warrior', { hearty_meal: 2 }, 5);
	assert.equal(applyMealEatenEffects(meal, 0), 6, 'a horn meal heals a hurt warrior 2 + 2*rank');
	assert.equal(meal.hero.hp, 11);
	meal = mealScene('warrior', {}, 15);
	assert.equal(applyMealEatenEffects(meal, 0), 0, 'no hearty heal above a third of max HP');
	assert.equal(meal.hero.hp, 15);
	meal = mealScene('mage', { empowering_meal: 1, energizing_meal: 2 });
	meal.wandBonusDamage = 5;
	assert.equal(applyMealEatenEffects(meal, 3), 3, 'food base heal passes through unchanged');
	assert.equal(meal.wandBonusDamage, 5, 'empowering takes the max, never sums');
	assert.equal(meal.refunded, 8, 'energizing rank 2 refunds 8 wand charges');
	meal = mealScene('duelist', { focused_meal: 2, strengthening_meal: 1 });
	assert.equal(applyMealEatenEffects(meal, 0), 0);
	assert.equal(meal.ammo, 2, 'focused rank 2 restores 2 ammo');
	assert.deepEqual([meal.physicalBonusDamage, meal.physicalBonusAttacks], [3, 2], 'strengthening sets 3 damage for rank + 1 attacks');
	meal = mealScene('rogue', { mystical_meal: 1 });
	applyMealEatenEffects(meal, 0);
	assert.equal(meal.hero.buffs.cloak, 9999, 'mystical meal cloaks');
	meal = mealScene('huntress', { invigorating_meal: 2 });
	applyMealEatenEffects(meal, 0);
	assert.equal(meal.freeTurnNext, true, 'invigorating meal grants the free turn');
	const deathSource = readFileSync(join(root, 'src/scenes/dungeon/deathSaveRefresh.ts'), 'utf8');
	assert.match(deathSource, /creature\.buffs\['soulmark'\] !== undefined[\s\S]{0,180}runDrawInt\(0, 10\) < this\.talentRank\('soul_eater'\)[\s\S]{0,180}applyMealEatenEffects\(this\.consumableContext\(\), 0\)/,
		'Soul Eater runs the shared zero-heal meal effects only after a marked mob passes the loot gate');
	assert.doesNotMatch(deathSource, /soulSiphonCharge|const heal = this\.talentRank\('soul_eater'\)/,
		'Warlock kill processing does not substitute flat healing or wand-charge refunds for the Java mechanics');
	// The alchemy-pot window flow moved to `items/alchemy.ts` (file-size refactor,
	// behavior-identical): drive it headlessly through a scripted picker context.
	// `potionSeed` exercises the whole chain - recipe list, three chained unit picks,
	// the craft tail, energy spend and the crafted announcement.
	const { openAlchemyRecipes: openFlowRecipes } = require('./items/alchemy.js');
	const flowBag = new Inventory();
	flowBag.add({ id: 'seedFirebloom', quantity: 3, stackable: true });
	const flowSaid = [];
	let flowArmed = 0;
	let flowRefreshes = 0;
	const flowScene = {
		bag: flowBag,
		alchemyEnergy: 100,
		cookingHpCount: 0,
		viaToolkit: false,
		onArtifactUsed: () => { flowArmed++; },
		say: (line, level) => { flowSaid.push({ line, level }); },
		openItemPicker: (title, entries, onPick) => {
			const seedRow = entries.find((e) => e.instanceId === 'potionSeed') ?? entries[0];
			onPick({ id: seedRow.id, instanceId: seedRow.instanceId });
		},
		itemDisplayName: (id) => id,
		refreshInventoryPanel: () => { flowRefreshes++; },
		magicImmune: false,
		armEnhancedRingsFromArtifact: () => { flowArmed = (flowArmed ?? 0) + 1; },
		toolkitEnergy: () => flowBag.find('toolkit')?.charge ?? 0,
		consumeToolkitEnergy: (cost) => { const kit = flowBag.find('toolkit'); if (!kit) return cost; const charge = kit.charge ?? 0; kit.charge = Math.max(0, charge - cost); return Math.max(0, cost - charge); },
		energizeToolkit: (energy) => { const kit = flowBag.find('toolkit'); if (!kit || kit.cursed || flowScene.magicImmune) return 0; const cost = Math.min(10 - (kit.level ?? 0), Math.floor(energy / 6)) * 6; if (cost > 0) kit.level = (kit.level ?? 0) + cost / 6; return cost; },
	};
	openFlowRecipes(flowScene);
	const seedCost = alchemyRecipe('potionSeed').energyCost;
	assert.equal(flowBag.find('seedFirebloom'), undefined, 'the three picked seeds are consumed');
	assert.equal(flowBag.find('potionFlame')?.quantity, 1, 'three firebloom seeds brew one flame potion');
	assert.equal(flowScene.alchemyEnergy, 100 - seedCost, 'the recipe cost leaves the energy pool');
	assert.ok(flowSaid.some((s) => s.line.startsWith('port.log.alchemy.crafted')), 'the brew is announced');
	assert.equal(flowRefreshes, 1, 'the panel refreshes once');
	const toolkitBag = new Inventory();
	for (const id of ['pasty', 'food', 'meat']) toolkitBag.add({ id, quantity: 1, stackable: true });
	toolkitBag.add({ id: 'toolkit', quantity: 1, stackable: false, charge: 3, level: 0 });
	let toolkitEnergy = 100;
	let toolkitArmed = 0;
	const toolkitScene = { ...flowScene, bag: toolkitBag, get alchemyEnergy() { return toolkitEnergy; }, set alchemyEnergy(v) { toolkitEnergy = v; }, toolkitEnergy: () => toolkitBag.find('toolkit')?.charge ?? 0, consumeToolkitEnergy: (cost) => { const charge = toolkitBag.find('toolkit').charge; toolkitBag.find('toolkit').charge = Math.max(0, charge - cost); return Math.max(0, cost - charge); }, viaToolkit: true, onArtifactUsed: () => { toolkitArmed++; } };
	toolkitScene.openItemPicker = (_title, entries, onPick) => {
		const recipe = entries.find((entry) => entry.instanceId === 'meatPie');
		onPick({ id: (recipe ?? entries[0]).id, instanceId: (recipe ?? entries[0]).instanceId });
	};
	openFlowRecipes(toolkitScene);
	const toolkitRecipeCost = alchemyRecipe('meatPie').energyCost;
	assert.equal(toolkitBag.find('toolkit').charge, 0, 'the toolkit charge pays the recipe cost first');
	assert.equal(toolkitEnergy, 100 - (toolkitRecipeCost - 3), 'only the remaining recipe cost leaves carried energy');
	assert.equal(toolkitBag.find('meatPie')?.quantity, 1, 'the recipe also completes after taking toolkit energy');
	assert.equal(toolkitArmed, 1, 'spending toolkit energy arms EnhancedRings');
	const energizeBag = new Inventory();
	energizeBag.add({ id: 'toolkit', quantity: 1, stackable: false, level: 0, charge: 0 });
	let energizeEnergy = 12;
	const energizeScene = { ...flowScene, bag: energizeBag, get alchemyEnergy() { return energizeEnergy; }, set alchemyEnergy(v) { energizeEnergy = v; }, toolkitEnergy: () => 0, energizeToolkit: (energy) => { const cost = Math.min(10 - (energizeBag.find('toolkit').level ?? 0), Math.floor(energy / 6)) * 6; energizeBag.find('toolkit').level += cost / 6; return cost; }, openItemPicker: (_title, entries, onPick) => {
		const action = entries.find((entry) => entry.instanceId === 'toolkit-energize');
		assert.ok(action, 'eligible toolkit exposes AC_ENERGIZE');
		onPick({ id: action.id, instanceId: action.instanceId });
	} };
	openFlowRecipes(energizeScene);
	assert.equal(energizeBag.find('toolkit').level, 2, 'energizing raises as many levels as the carried energy affords');
	assert.equal(energizeEnergy, 0, 'energizing spends six carried energy per level');
	// `WndEnergizeItem` behind the alchemy window's `+` (tag `v3.3.8`, ROADMAP R062): a scrap
	// pays the pick's `energyVal() x units`, identifies the pick BEFORE the log names it (Java
	// runs `item.identify()` ahead of its `GLog`), plays `createEnergy()`'s LIGHTNING cue, and
	// re-opens the selector (`WndEnergizeItem.onSelect`) so one visit can scrap several stacks.
	const { openAlchemySlots } = require('./items/alchemySlots.js');
	const scrapBag = new Inventory();
	scrapBag.add({ id: 'stoneOfEnchantment', quantity: 1, stackable: true, identified: true });
	scrapBag.add({ id: 'seedRotberry', quantity: 2, stackable: true });
	const seedEnergy = alchemyEnergyFor('seedRotberry', false);
	assert.ok(seedEnergy > 0, 'an unidentified seed still scraps for its base energy');
	assert.equal(alchemyEnergyFor('stoneOfEnchantment', true), 5, 'the enchantment stone scraps for 5');
	const scrapSaid = [];
	const scrapSounds = [];
	const scrapPicks = [];
	let scrapIdentified = 0;
	let scrapView;
	let scrapStep = 0;
	const scrapScene = {
		...flowScene,
		bag: scrapBag,
		alchemyEnergy: 0,
		say: (line) => { scrapSaid.push(line); },
		refreshInventoryPanel: () => {},
		itemDisplayName: (id, identified) => (identified ? 'known:' : 'unknown:') + id,
		showAlchemyWindow: (view) => { scrapView = view; },
		closeAlchemyWindow: () => {},
		itemFrame: () => 0,
		playSound: (cue) => { scrapSounds.push(cue); },
		markIdentified: (target) => { target.identified = true; scrapIdentified++; },
		openItemPicker: (_title, entries, onPick) => {
			scrapPicks.push(entries.map((entry) => `${entry.id}:${entry.instanceId ?? ''}`));
			if (scrapStep === 0) { scrapStep++; onPick({ id: 'stoneOfEnchantment' }); return; }
			if (scrapStep === 1) { scrapStep++; onPick({ id: 'seedRotberry' }); return; }
			const all = entries.find((entry) => (entry.instanceId ?? '').endsWith('|all'));
			assert.ok(all, 'a stack of more than one offers Java\'s energize_all row');
			onPick(all);
		},
	};
	openAlchemySlots(scrapScene);
	assert.equal(scrapPicks.length, 0, 'opening the window opens no picker by itself');
	assert.ok(scrapView.onEnergize, 'the alchemy window offers Java\'s Energize control');
	scrapView.onEnergize();
	assert.equal(scrapPicks.length, 3, 'selector, selector again after the first scrap, then the one/all choice');
	assert.deepEqual(scrapPicks[1], ['seedRotberry:'], 'the selector re-opens with only what is still scrappable');
	assert.equal(scrapScene.alchemyEnergy, 5 + seedEnergy * 2, 'each scrap credits energyVal times the units taken');
	assert.equal(scrapView.energy, 5 + seedEnergy * 2, 'the window redraws with the new pool');
	assert.deepEqual(scrapSounds, ['lightning', 'lightning'], 'createEnergy() plays LIGHTNING on every scrap');
	assert.equal(scrapIdentified, 2, 'each scrapped pick is identified as it goes');
	assert.ok(scrapSaid.some((line) => line.includes('known:seedRotberry')), 'the log names the REVEALED item, Java identifying before it speaks');
	assert.ok(!scrapSaid.some((line) => line.includes('unknown:')), 'no log line still hides what was scrapped');
	assert.equal(scrapBag.find('stoneOfEnchantment'), undefined, 'the stone left the bag');
	assert.equal(scrapBag.find('seedRotberry'), undefined, 'the whole seed stack left the bag');
	// The two seams the headless context above fakes are wired by the real scene, and both
	// energize paths share the identify tail (the class-wide potion half is `identifyEnergized`).
	const panelsSource = readFileSync(join(root, 'src/scenes/dungeon/panelsSingleUse.ts'), 'utf8');
	assert.match(panelsSource, /markIdentified: \(target\) => identifyEnergized\(scene, target\)/,
		'the alchemy window context marks scrapped items identified');
	assert.match(panelsSource, /playSound: \(cue\) => runState\.audio\.cue\(cue\)/,
		'the alchemy window context plays the cue Java plays');
	assert.match(panelsSource, /function identifyEnergized\([\s\S]{0,500}markPotionKindsKnown\(scene, \[target\.id\]\)/,
		'the shared identify tail records the potion CLASS run-wide');
	const spellsSource = readFileSync(join(root, 'src/items/spells.ts'), 'utf8');
	assert.match(spellsSource, /markIdentified\(target\);\s*const name = ctx\.targetName\(target\);/,
		'the Alchemize cast also names the item after it identifies');
	// `MeatPie.Recipe.testIngredients()` (tag `v3.3.8`) accepts Pasty/PhantomMeat,
	// exactly Food, and MysteryMeat/StewedMeat/ChargrilledMeat/FrozenCarpaccio.
	for (const pastyId of ['pasty', 'phantomMeat']) for (const meatId of ['meat', 'stewedMeat', 'chargrilledMeat', 'frozenCarpaccio']) {
		const bag = new Inventory();
		bag.add({ id: pastyId, quantity: 1, stackable: true });
		bag.add({ id: 'food', quantity: 1, stackable: true });
		bag.add({ id: meatId, quantity: 1, stackable: true });
		assert.equal(canCraftMeatPie(bag), true, `${pastyId} and ${meatId} satisfy the Java ingredient categories`);
		assert.equal(craftMeatPie(bag), true, `${pastyId} and ${meatId} brew`);
		assert.equal(bag.find('meatPie')?.quantity, 1);
		assert.equal(bag.items.length, 1, 'one unit from each category is consumed');
	}
	const invalidMeatPie = new Inventory();
	invalidMeatPie.add({ id: 'pasty', quantity: 1, stackable: true });
	invalidMeatPie.add({ id: 'food', quantity: 1, stackable: true });
	invalidMeatPie.add({ id: 'meat', quantity: 1, stackable: true });
	assert.equal(craftMeatPie(invalidMeatPie, {
		pasty: { id: 'meat' }, ration: { id: 'food' }, meat: { id: 'pasty' },
	}), false, 'misclassified picks fail atomically');
	assert.equal(invalidMeatPie.items.length, 3, 'invalid selected ingredients consume nothing');
	const meatPieBag = new Inventory();
	for (const id of ['pasty', 'food', 'frozenCarpaccio']) meatPieBag.add({ id, quantity: 1, stackable: true });
	const meatPiePicks = ['meatPie', 'pasty', 'food', 'frozenCarpaccio'];
	let meatPieEnergy = 6;
	const meatPieScene = {
		bag: meatPieBag,
		get alchemyEnergy() { return meatPieEnergy; },
		set alchemyEnergy(value) { meatPieEnergy = value; },
		say: () => {}, itemDisplayName: (id) => id, refreshInventoryPanel: () => {},
		magicImmune: false, armEnhancedRingsFromArtifact: () => {}, toolkitEnergy: () => 0,
		consumeToolkitEnergy: (cost) => cost, energizeToolkit: () => 0,
		openItemPicker: (_title, entries, onPick) => {
			const id = meatPiePicks.shift();
			const row = entries.find((entry) => entry.id === id && (id !== 'meatPie' || entry.instanceId === 'meatPie'));
			assert.ok(row, `the picker offers the next MeatPie choice: ${id}`);
			onPick({ id: row.id, instanceId: row.instanceId });
		},
	};
	openFlowRecipes(meatPieScene);
	assert.equal(meatPieBag.find('meatPie')?.quantity, 1, 'the alchemy-pot picker flow crafts the pie');
	assert.equal(meatPieEnergy, 0, 'the recipe spends six energy');
	const brokeScene = { ...flowScene, bag: new Inventory(), alchemyEnergy: 0 };
	let brokePicks = 0;
	brokeScene.openItemPicker = () => { brokePicks++; };
	brokeScene.say = (line, level) => { flowSaid.push({ line, level }); };
	openFlowRecipes(brokeScene);
	assert.equal(brokePicks, 0, 'no recipes, no picker');
	assert.ok(flowSaid.some((s) => s.line === 'port.log.alchemy.noingredients'), 'the empty pot says so');
// The scroll-read selection plus dispatch moved to `items/scrollEffects.ts` as
// `readScrollFlow` (the file-size refactor's twenty-seventh extraction,
// behavior-identical): driven headlessly with a real Inventory and scripted scene
// callbacks - selection priority, upgrade refusal, transmute delegation without
// arming, identify consume-and-proc with mage zap-arming, the nothing-new line,
// a registry read, and the unknown-id cleanse fallback.
const { readScrollFlow, recallScrollClass, recallPortScrollId, recallTrackedPortId } = require('./items/scrollEffects.js');
// `ScrollOfDivination.doRead()`'s pick loop (tag `v3.3.8`): four picks, three tickets per category, nothing left -> no picks.
{
	const { rollDivination } = require('./items/divination.js');
	const firstRandom = { chances: (w) => w.findIndex((x) => x > 0), element: (l) => l[0] };
	const four = rollDivination({ potion: ['p1', 'p2', 'p3', 'p4', 'p5'], scroll: [], ring: ['r1', 'r2'] }, firstRandom);
	assert.deepEqual(four.map((p) => p.id), ['p1', 'p2', 'p3', 'r1'], 'three potion tickets, then the first ring once potions are spent');
	assert.deepEqual(rollDivination({ potion: [], scroll: [], ring: [] }, firstRandom), [], 'nothing unknown identifies nothing');
	assert.equal(rollDivination({ potion: ['a'], scroll: [], ring: [] }, firstRandom).length, 1, 'only one candidate exists, so only one pick');
	// `ScrollOfEnchantment`'s three offers: common, uncommon, then any rarity - never the item's own affix nor a repeat.
	const { rollEnchantOffers, ENCHANT_TIERS } = require('./items/enchantScroll.js');
	const lastRandom = { chances: () => 0, element: (l) => l[l.length - 1] };
	assert.deepEqual(rollEnchantOffers('weapon', null, firstRandom), ['blazing', 'blocking', 'chilling'], 'weapon offers skip repeats of the first two');
	assert.deepEqual(rollEnchantOffers('weapon', 'blazing', firstRandom), ['chilling', 'blocking', 'kinetic'], 'the existing enchantment is never offered');
	assert.deepEqual(rollEnchantOffers('armor', null, lastRandom), ['potential', 'flow', 'viscosity'], 'armor offers draw from the glyph lists');
	assert.equal(ENCHANT_TIERS.weapon.common.length + ENCHANT_TIERS.weapon.uncommon.length + ENCHANT_TIERS.weapon.rare.length, 13);
	// `Hero.bonusTalentPoints(tier)`'s window: level >= threshold - 1, tier 3 needs a subclass, tier 4 an armor ability.
	const { divineWindowOpen } = require('./items/divineInspiration.js');
	const tiers = [0, 1, 7, 13, 21, 31];
	assert.equal(divineWindowOpen(1, 1, tiers, false, false), true);
	assert.equal(divineWindowOpen(2, 5, tiers, false, false), false);
	assert.equal(divineWindowOpen(2, 6, tiers, false, false), true, 'a tier opens one level early');
	assert.equal(divineWindowOpen(3, 12, tiers, false, false), false, 'tier 3 needs a subclass');
	assert.equal(divineWindowOpen(3, 12, tiers, true, false), true);
	assert.equal(divineWindowOpen(4, 25, tiers, true, false), false, 'tier 4 needs an armor ability');
	// every exotic scroll with an effect has an explicit branch (an id with none falls through to Remove Curse's default)
	{
		const fx = readFileSync(join(root, 'src/items/scrollEffects.ts'), 'utf8');
		for (const id of ['scrollMysticalEnergy', 'scrollAntiMagic', 'scrollForesight', 'scrollDread', 'scrollPsionicBlast', 'scrollChallenge', 'scrollDivination', 'scrollEnchantment', 'scrollPassage', 'scrollPrismatic']) {
			assert.ok(fx.includes(`id === '${id}'`), `${id} has its own read branch`);
		}
	}
	// `ScrollOfMetamorphosis`: one random talent per other class, skipping held talents before the replaced one; chain bookkeeping.
	{
		const meta = require('./items/metamorphosis.js');
		const tiers = [['hearty_meal', 'veterans_intuition', 'provoked_anger', 'iron_will'], ['empowering_meal', 'scholars_intuition', 'lingering_magic', 'backup_barrier'], ['cached_rations', 'thiefs_intuition', 'sucker_punch', 'protective_shadows']];
		const held = new Set(tiers[0]);
		const opts = meta.metamorphOptions('hearty_meal', held, tiers, { element: (l) => l[0] });
		assert.deepEqual(opts, ['empowering_meal', 'cached_rations'], 'the replaced class offers nothing');
		const map = {};
		meta.recordMetamorph(map, 'a', 'b');
		assert.deepEqual(map, { a: 'b' });
		meta.recordMetamorph(map, 'b', 'c');
		assert.deepEqual(map, { a: 'c' }, 'a -> b -> c simplifies to a -> c');
		meta.recordMetamorph(map, 'c', 'a');
		assert.deepEqual(map, {}, 'a -> c -> a cancels out');
		assert.deepEqual(meta.currentTierIds(['x', 'y'], { x: 'z' }), ['z', 'y']);
	}
	// passive identification by use (R119): a weapon spends 20 uses but only from a pool that starts at 10 and refills with experience
	{
		const pid = require('./items/passiveId.js');
		const none = { adventurers: 0, veterans: 0, thiefs: 0 };
		const w = pid.freshProgress('weapon');
		assert.deepEqual(w, { left: 20, available: 10 });
		let ready = false;
		for (let i = 0; i < 12; i++) ready = pid.spendUse(w, pid.itemIdSpeedFactor('weapon', none));
		assert.deepEqual([w.left, w.available, ready], [10, 0, false], 'ten uses empty the pool, the rest wait for experience');
		pid.gainExperience('weapon', w, 0.25, 1);
		assert.equal(w.available, 5, 'a quarter level refills 0.25 x 20 uses');
		pid.gainExperience('weapon', w, 5, 1);
		assert.equal(w.available, 10, 'the pool is capped at half the total');
		assert.equal(pid.itemIdSpeedFactor('weapon', { adventurers: 2, veterans: 0, thiefs: 0 }), 4, 'Adventurer intuition rank 2 is 1 + 1.5 x 2');
		assert.equal(pid.itemIdSpeedFactor('armor', { adventurers: 0, veterans: 2, thiefs: 0 }), 3);
		const r = pid.freshProgress('ring');
		assert.equal(pid.gainExperience('ring', r, 0.6, 1), false);
		assert.equal(pid.gainExperience('ring', r, 0.6, 1), true, 'a ring identifies after one hero level of experience');
		pid.markReady(r);
		assert.equal(r.left, -1);
		assert.equal(pid.isReady(r), true);
		assert.equal(pid.USES_TO_ID.armor, 10);
	}
	// `Terror.recover()` / `Dread.recover()`: -5 per damaging hit, gone at 0.
	const { recoverFromFear } = require('./simulation/fear.js');
	const fear = { terror: 20, dread: 5, other: 3 };
	recoverFromFear(fear);
	assert.deepEqual(fear, { terror: 15, other: 3 }, 'terror loses 5, a dread of 5 ends, other buffs untouched');
	// STR requirement (`items/strReq.ts`): Greataxe is tier+1, Pickaxe +2, mastery -2, encumbrance penalties.
	const str = require('./items/strReq.js');
	assert.equal(str.meleeWeaponSTRReq('greataxe', 5, 0), 20);
	assert.equal(str.meleeWeaponSTRReq('pickaxe', 3, 0), 14 + 2);
	assert.equal(str.meleeWeaponSTRReq('sword', 3, 0, true), 12, 'mastery lowers the requirement by 2');
	assert.equal(str.weaponSTRReq(3, 1), 13, 'a +1 weapon needs one less strength');
	assert.equal(str.encumbrance(14, 10), 4);
	assert.equal(str.encumbrance(10, 12), 0);
	assert.ok(Math.abs(str.accuracyDivisor(2) - 2.25) < 1e-9 && Math.abs(str.delayMultiplier(2) - 1.44) < 1e-9);
	assert.equal(str.drPenalty(3), 6);
}
const { empoweringScrollsCharges } = require('./talentEffects.js');
const { getWeaponCurses: scrollCurses } = require('./items/itemCurses.js');
function scrollReadDrive(overrides = {}) {
	const said = [];
	const { doomDamage } = require('./combat.js');
	const flags = {
		synced: 0, procIdentify: 0, transmuteCalls: [], recalled: [],
		empowered: 0, weaponAffix: overrides.weaponAffix ?? null, armorGlyph: null,
		potionKnown: [],
	};
	const hero = { hp: overrides.heroHp ?? 20, maxHp: overrides.heroMaxHp ?? 20, buffs: { ...(overrides.heroBuffs ?? {}) } };
	const bag = new Inventory();
	for (const item of overrides.items ?? []) bag.add(item);
	const ring = overrides.ring ?? null;
	const ctx = {
		hero,
		creatures: overrides.creatures ?? [],
		level: { width: 5, height: 5, passable: () => true },
		fov: { isVisible: () => true, revealAll: () => {} },
		secrets: { isSecret: () => false, discover: () => {} },
		isChasmCell: () => false,
		creatureAt: () => undefined,
		spawnMirrorImage: () => {},
		randomFreeCell: () => undefined,
		moveTo: () => {},
		playTeleportAppear: () => {},
		restitchAllTiles: () => {},
		showDamage: () => {},
		applyDamage: (target, amount) => { target.hp -= doomDamage(amount, target); if (target.hp <= 0) ctx.kill(target); },
		showHeal: () => {},
		kill: () => {},
		say: (line, level) => { said.push(`${level}:${line}`); },
		heroLevel: 1,
		grantPrismaticGuard: () => {},
		bag,
		requestedItemId: overrides.requestedItemId ?? null,
		requestedItemInstanceId: undefined,
		heroClass: overrides.heroClass ?? 'warrior',
		talentRank: (id) => (overrides.ranks ?? {})[id] ?? 0,
		get empoweredZaps() { return flags.empowered; },
		set empoweredZaps(zaps) { flags.empowered = zaps; },
		itemDisplayName: (id) => id,
		procIdentifyTalents: () => { flags.procIdentify++; },
		onScrollUsed: () => { flags.scrollTalentCalls = (flags.scrollTalentCalls ?? 0) + 1; },
		armRecallInscription: (sourceClass) => { flags.recalled.push(sourceClass); },
		// R112: `readScrollFlow`'s identify branch marks the potion CLASS and gates its
		// target pick on `Potion.isIdentified() == isKnown()`; the behavior assertions
		// live in `tools/verifyPotionKnowledge.mjs`, these keep the driver complete.
		markPotionKindsKnown: (ids) => { flags.potionKnown.push(...ids); },
		potionKindKnown: (id) => (overrides.potionKindsKnown ?? []).includes(id),
		markMindFormItemDiscovered: () => {}, //the Mind Form discovery seam (`items/mindFormDiscovery.ts`) is covered by its own suite
		startTransmutationPick: (instanceId) => { flags.transmuteCalls.push(instanceId); return overrides.transmuteResult ?? true; },
		get weaponAffix() { return flags.weaponAffix; },
		set weaponAffix(affix) { flags.weaponAffix = affix; },
		get armorGlyph() { return flags.armorGlyph; },
		set armorGlyph(glyph) { flags.armorGlyph = glyph; },
		equippedRing: ring,
		syncHeroFromStats: () => { flags.synced++; },
		...overrides.ctx,
	};
	const result = readScrollFlow(ctx, overrides.flowOpts);
	return { result, ctx, said, flags, hero, bag, ring };
}
{
	const empty = scrollReadDrive();
	assert.equal(empty.result, false, 'no scrolls, no read');
	assert.ok(empty.said.some((l) => l.includes('port.log.noscroll')), 'saying so');
	const forge = scrollReadDrive({ items: [{ id: 'scrollUpgrade', quantity: 1, identified: true }] });
	assert.equal(forge.result, false, 'upgrade reads refuse');
	assert.equal(forge.flags.scrollTalentCalls ?? 0, 0, 'a refused read does not run scroll talents');
	assert.ok(forge.said.some((l) => l.includes('port.log.scrollisforgear')), 'pointing at gear');
	assert.equal(forge.bag.find('scrollUpgrade')?.quantity ?? 0, 1, 'refusing consumes nothing');
	assert.deepEqual(forge.flags.recalled, [], 'refusing arms nothing');
	const transmute = scrollReadDrive({
		items: [{ id: 'scrollTransmutation', quantity: 1, identified: true }],
		heroClass: 'mage', ranks: { empowering_scrolls: 2 }, transmuteResult: false,
	});
	assert.equal(transmute.result, false, 'the transmute verdict passes through');
	assert.deepEqual(transmute.flags.transmuteCalls, [undefined], 'delegating with the instance');
	assert.equal(transmute.flags.empowered, 0, 'delegating arms nothing');
	assert.deepEqual(transmute.flags.recalled, [], 'delegating arms no recall either');
	assert.equal(transmute.bag.find('scrollTransmutation')?.quantity ?? 0, 1, 'and consumes nothing');
	const identify = scrollReadDrive({
		items: [
			{ id: 'scrollIdentify', quantity: 1, identified: true },
			{ id: 'scrollRage', quantity: 1 },
		],
		ranks: { test_subject: 1 },
	});
	assert.equal(identify.result, true, 'identify reads');
	assert.equal(identify.flags.scrollTalentCalls, 1, 'a paid Identify read runs scroll talents exactly once');
	assert.equal(identify.bag.find('scrollIdentify')?.quantity ?? 0, 0, 'consuming the scroll');
	assert.equal(identify.bag.find('scrollRage')?.identified, true, 'identifying the unknown');
	assert.equal(identify.flags.procIdentify, 1, 'proccing the warrior identify talent');
	assert.equal(identify.flags.empowered, 0, 'a warrior arms no zaps');
	assert.deepEqual(identify.flags.recalled, ['ScrollOfIdentify'], 'a paid read arms its Java class');
	assert.ok(identify.said.some((l) => l.includes('port.log.identify')), 'with the identify line');
	const known = scrollReadDrive({
		items: [{ id: 'scrollIdentify', quantity: 1, identified: true }],
		requestedItemId: 'scrollIdentify',
	});
	assert.equal(known.result, true, 'reading with nothing new still reads');
	assert.ok(known.said.some((l) => l.includes('port.log.nothingunidentified')), 'saying so');
	// R112: `Potion.isIdentified()` returns `isKnown()` (tag v3.3.8), so the identify pick
	// skips a potion whose CLASS the run already knows - even with its instance flag unset,
	// whether learned by a earlier quaff or a sibling - and marks the class of the potion
	// it does identify, the same `setKnown()` record the quaff path writes.
	const knownPotionClass = scrollReadDrive({
		items: [
			{ id: 'scrollIdentify', quantity: 1, identified: true },
			{ id: 'potionHealing', quantity: 1, identified: false },
			{ id: 'scrollRage', quantity: 1 },
		],
		potionKindsKnown: ['potionHealing'],
	});
	assert.equal(knownPotionClass.result, true, 'the read still goes through');
	assert.equal(knownPotionClass.bag.find('potionHealing')?.identified ?? false, false, 'a class-known potion is not a target');
	assert.equal(knownPotionClass.bag.find('scrollRage')?.identified, true, 'the unknown scroll behind it is');
	assert.deepEqual(knownPotionClass.flags.potionKnown, [], 'no potion class was marked');
	const unknownPotionClass = scrollReadDrive({
		items: [
			{ id: 'scrollIdentify', quantity: 1, identified: true },
			{ id: 'potionInvis', quantity: 1, identified: false },
			{ id: 'scrollRage', quantity: 1 },
		],
	});
	assert.equal(unknownPotionClass.bag.find('potionInvis')?.identified, true, 'an unknown-class potion is targeted');
	assert.deepEqual(unknownPotionClass.flags.potionKnown, ['potionInvis'], 'and its class is marked known');
	assert.equal(unknownPotionClass.bag.find('scrollRage')?.identified ?? false, false, 'the first valid target wins as before');
	const onlyKnownPotionLeft = scrollReadDrive({
		items: [
			{ id: 'scrollIdentify', quantity: 1, identified: true },
			{ id: 'potionHealing', quantity: 1, identified: false },
		],
		requestedItemId: 'scrollIdentify',
		potionKindsKnown: ['potionHealing'],
	});
	assert.ok(onlyKnownPotionLeft.said.some((l) => l.includes('port.log.nothingunidentified')),
		'with only class-known potions left, nothing unidentified remains');
	const mob = { isHero: false, isNPC: false, isAlly: false, sleeping: true, seesHero: false, x: 1, y: 1 };
	const rage = scrollReadDrive({
		items: [{ id: 'scrollRage', quantity: 1, identified: true }],
		heroClass: 'mage', ranks: { empowering_scrolls: 2 }, creatures: [mob],
	});
	assert.equal(rage.result, true, 'a registry read reads');
	assert.equal(rage.flags.empowered, empoweringScrollsCharges(2), 'a mage arms zaps on the read');
	assert.deepEqual(rage.flags.recalled, ['ScrollOfRage'], 'and the recall tracker');
	assert.equal(mob.sleeping, false, 'rage wakes');
	assert.equal(mob.seesHero, true, 'and beckons');
	assert.ok(rage.said.some((l) => l.includes('port.log.rage')), 'with the rage line');
	const curseId = scrollCurses()[0].id;
	const ring = { id: 'ringMight', level: 0, cursed: true };
	const fallback = scrollReadDrive({
		items: [
			{ id: 'scrollMystery', quantity: 1, identified: true },
			{ id: 'sword', quantity: 1, identified: true, cursed: true },
		],
		heroBuffs: { weakness: 3, poison: 2 },
		weaponAffix: curseId, ring,
	});
	assert.equal(fallback.result, true, 'an unknown scroll still reads');
	assert.deepEqual(fallback.hero.buffs, { poison: 2 }, 'cleansing weakness but not poison');
	assert.equal(fallback.ctx.weaponAffix, null, 'lifting the weapon curse');
	assert.equal(ring.cursed, false, 'and the ring curse');
	assert.equal(fallback.flags.synced, 1, 'resyncing the hero');
	assert.ok(fallback.said.some((l) => l.includes('port.log.cleanse')), 'with the cleanse line');
	assert.deepEqual(fallback.flags.recalled, [], 'unknown ids have no Java class to arm');
	const mapping = scrollReadDrive({ items: [{ id: 'scrollMapping', quantity: 1, identified: true }] });
	assert.deepEqual(mapping.flags.recalled, ['ScrollOfMagicMapping'], 'renamed classes arm exactly');
	const mirror = scrollReadDrive({ items: [{ id: 'scrollMirror', quantity: 1, identified: true }] });
	assert.deepEqual(mirror.flags.recalled, ['ScrollOfMirrorImage'], 'mirror images too');
	const prism = scrollReadDrive({ items: [{ id: 'scrollPrismatic', quantity: 1, identified: true }] });
	assert.deepEqual(prism.flags.recalled, ['ScrollOfPrismaticImage'], 'and the exotic prismatic');
	//`ScrollOfRetribution.doRead()` (`ScrollOfRetribution.java`, tag `v3.3.8`): at 75%
	//missing HP the power is min(4, 4.45*0.75) = 3.3375, so damage is
	//round(maxHp*0.1 + hp*3.3375*0.225) per visible mob; survivors take daze 10
	//(the `Blindness` stand-in) and so does the reader, who also takes weakness.
	const frail = { isHero: false, isNPC: false, hp: 3, maxHp: 100, buffs: {}, x: 1, y: 1 };
	const hearty = { isHero: false, isNPC: false, hp: 60, maxHp: 100, buffs: {}, x: 2, y: 2 };
	const retrib = scrollReadDrive({
		items: [{ id: 'scrollRetribution', quantity: 1, identified: true }],
		heroHp: 5, heroMaxHp: 20, creatures: [frail, hearty],
		ctx: { kill: (c) => { c.dead = true; } },
	});
	assert.equal(retrib.result, true, 'retribution reads');
	assert.equal(frail.hp, 3 - 12, 'the frail mob takes round(10 + 3*3.3375*0.225)');
	assert.equal(frail.dead, true, 'and dies');
	assert.equal(frail.buffs.daze, undefined, 'the dead take no blindness');
	assert.equal(hearty.hp, 60 - 55, 'the hearty mob takes round(10 + 60*3.3375*0.225)');
	assert.equal(hearty.buffs.daze, 10, 'a survivor is blinded');
	assert.equal(retrib.hero.buffs.daze, 10, 'and so is the reader');
	//Weakness rides the stubbed `addBuff` (a no-op in this harness), so its call is
	//pinned at source level instead of behaviorally.
	assert.match(readFileSync(join(root, 'src/items/scrollEffects.ts'), 'utf8'), /addBuff\(hero, 'weakness'\)/);
	assert.match(readFileSync(join(root, 'src/items/scrollEffects.ts'), 'utf8'), /context\.applyDamage\(creature, rawDamage\)/,
		'Retribution delegates its rolled hit to the scene Char.damage dispatcher');
	//`ScrollOfTerror.doRead()` (tag `v3.3.8`) skips ALLY alignment: every visible
	//non-ally takes terror, the hero/NPCs/allies are left alone, and the line
	//counts the scattered. `addBuff` rides the stub here, so the scatter is
	//pinned through its observation calls, not buff maps.
	const { addCalls: terrorCalls } = require('./combat.js');
	const foeA = { isHero: false, isNPC: false, isAlly: false, buffs: {}, x: 1, y: 1, name: 'rat' };
	const foeB = { isHero: false, isNPC: false, isAlly: false, buffs: {}, x: 2, y: 2, name: 'crab' };
	const friend = { isHero: false, isNPC: false, isAlly: true, buffs: {}, x: 3, y: 3, name: 'mirror' };
	const bystander = { isHero: false, isNPC: true, isAlly: false, buffs: {}, x: 4, y: 4, name: 'ghost' };
	const self = { isHero: true, isNPC: false, isAlly: false, buffs: {}, x: 0, y: 0, name: 'hero' };
	const before = terrorCalls.length;
	const terror = scrollReadDrive({
		items: [{ id: 'scrollTerror', quantity: 1, identified: true }],
		creatures: [foeA, foeB, friend, bystander, self],
	});
	assert.equal(terror.result, true, 'terror reads');
	assert.deepEqual(terrorCalls.slice(before).map((c) => c.target), [foeA, foeB], 'only visible enemies take terror');
	assert.ok(terrorCalls.slice(before).every((c) => c.id === 'terror'), 'taking terror itself');
	assert.ok(terror.said.some((l) => l.includes('items.scrolls.scrollofterror.many')), 'counting the scattered');
	assert.deepEqual(terror.flags.recalled, ['ScrollOfTerror'], 'arming its Java class');
	const solo = scrollReadDrive({
		items: [{ id: 'scrollTerror', quantity: 1, identified: true }],
		creatures: [{ isHero: false, isNPC: false, isAlly: false, buffs: {}, x: 1, y: 1, name: 'gnoll' }],
	});
	assert.ok(solo.said.some((l) => l.includes('items.scrolls.scrollofterror.one[gnoll]')), 'naming the lone scattered');
	const calm = scrollReadDrive({
		items: [{ id: 'scrollTerror', quantity: 1, identified: true }],
		creatures: [{ isHero: false, isNPC: false, isAlly: true, buffs: {}, x: 1, y: 1, name: 'mirror' }],
	});
	assert.ok(calm.said.some((l) => l.startsWith('negative:items.scrolls.scrollofterror.none')), 'allies alone mean nothing to scatter');
//`ScrollOfLullaby.doRead()` (tag `v3.3.8`): drowsy has no ally exception, unlike
//terror - every visible non-hero non-NPC creature takes it (allies included),
//plus the reader, with the shared lullaby line. Pinned through the stub's
//observation calls, like terror.
const { addCalls: lullabyCalls } = require('./combat.js');
const awakeA = { isHero: false, isNPC: false, isAlly: false, buffs: {}, x: 1, y: 1 };
const awakeB = { isHero: false, isNPC: false, isAlly: true, buffs: {}, x: 2, y: 2 };
const watcher = { isHero: false, isNPC: true, isAlly: false, buffs: {}, x: 3, y: 3 };
const napStart = lullabyCalls.length;
const lullaby = scrollReadDrive({
	items: [{ id: 'scrollLullaby', quantity: 1, identified: true }],
	creatures: [awakeA, awakeB, watcher],
});
assert.equal(lullaby.result, true, 'lullaby reads');
assert.deepEqual(lullabyCalls.slice(napStart).map((c) => c.target), [awakeA, awakeB, lullaby.hero], 'drowsy reaches foes, allies, and the reader');
assert.ok(lullabyCalls.slice(napStart).every((c) => c.id === 'drowsy'), 'taking drowsy itself');
assert.ok(lullaby.said.some((l) => l.includes('port.log.lullaby')), 'singing the shared line');
assert.deepEqual(lullaby.flags.recalled, ['ScrollOfLullaby'], 'arming its Java class');
//`ScrollOfRage.doRead()` (tag `v3.3.8`): the beckon stand-in wakes every non-hero
//non-NPC creature (sleeping false, seesHero true) while amok itself goes only to
//visible non-allies. A sleeping Crystal Guardian ignores the beckon but still
//takes amok. The beckon is pinned through object flags, amok through the stub's
//observation calls.
const { addCalls: rageCalls } = require('./combat.js');
const raging = { isHero: false, isNPC: false, isAlly: false, buffs: {}, sleeping: true, seesHero: false, x: 1, y: 1 };
const ragingAlly = { isHero: false, isNPC: false, isAlly: true, buffs: {}, sleeping: true, seesHero: false, x: 2, y: 2 };
const ragingWatcher = { isHero: false, isNPC: true, isAlly: false, buffs: {}, sleeping: true, seesHero: false, x: 3, y: 3 };
const ragingGuardian = { isHero: false, isNPC: false, isAlly: false, buffs: {}, sleeping: true, seesHero: false, kind: 'crystalGuardian', x: 4, y: 4 };
const rageStart = rageCalls.length;
const rageMob = scrollReadDrive({
	items: [{ id: 'scrollRage', quantity: 1, identified: true }],
	creatures: [raging, ragingAlly, ragingWatcher, ragingGuardian],
});
assert.equal(rageMob.result, true, 'rage reads enemies and allies alike');
assert.equal(raging.sleeping, false, 'the beckon wakes the foe');
assert.equal(raging.seesHero, true, 'and turns it toward the hero');
assert.equal(ragingAlly.sleeping, false, 'allies hear the beckon too');
assert.equal(ragingAlly.seesHero, true, 'and turn as well');
assert.equal(ragingWatcher.sleeping, true, 'NPCs sleep through it');
assert.equal(ragingGuardian.sleeping, true, 'a sleeping guardian ignores the beckon');
assert.deepEqual(rageCalls.slice(rageStart).map((c) => c.target), [raging, ragingGuardian], 'amok itself is enemies-only, guardian included');
assert.ok(rageCalls.slice(rageStart).every((c) => c.id === 'amok'), 'taking amok itself');
//(read, line, and recall already pinned on the registry drive above; this drive adds targeting.)
//`ScrollOfRecharging.doRead()` (tag `v3.3.8`): the `Recharging` buff lands on the
//reader with the shared recharging line. Only the buff call itself is pinned
//through the stub's observation calls; the 30-turn duration lives in the
//scene-side `BUFF_DURATION` table, out of this drive's reach.
const { addCalls: rechargeCalls } = require('./combat.js');
const rechargeStart = rechargeCalls.length;
const recharging = scrollReadDrive({
	items: [{ id: 'scrollRecharging', quantity: 1, identified: true }],
});
assert.equal(recharging.result, true, 'recharging reads');
assert.deepEqual(rechargeCalls.slice(rechargeStart).map((c) => c.target), [recharging.hero], 'recharging lands on the reader');
assert.ok(rechargeCalls.slice(rechargeStart).every((c) => c.id === 'recharging'), 'taking recharging itself');
assert.ok(recharging.said.some((l) => l.includes('port.log.recharging')), 'sounding the shared line');
assert.deepEqual(recharging.flags.recalled, ['ScrollOfRecharging'], 'arming its Java class');
//`ScrollOfTeleportation.doRead()` (tag `v3.3.8`): roots clear first, then a free
//cell relocates the reader with the tele line; with nowhere to go the no-tele
//line sounds instead (roots still cleared). Both paths pinned through scripted
//scene seams.
const teleMoves = [];
const teleported = scrollReadDrive({
	items: [{ id: 'scrollTeleportation', quantity: 1, identified: true }],
	heroBuffs: { roots: 5 },
	ctx: {
		randomFreeCell: () => ({ x: 3, y: 3 }),
		moveTo: (target, dest) => { teleMoves.push([target, dest]); },
	},
});
assert.equal(teleported.result, true, 'teleportation reads');
assert.equal(teleported.hero.buffs.roots, undefined, 'roots clear first');
assert.deepEqual(teleMoves.map((m) => m[1]), [{ x: 3, y: 3 }], 'the reader relocates to the free cell');
assert.equal(teleMoves[0][0], teleported.hero, 'moving the hero itself');
assert.ok(teleported.said.some((l) => l.includes('items.scrolls.scrollofteleportation.tele')), 'sounding the tele line');
assert.deepEqual(teleported.flags.recalled, ['ScrollOfTeleportation'], 'arming its Java class');
const stranded = scrollReadDrive({
	items: [{ id: 'scrollTeleportation', quantity: 1, identified: true }],
	heroBuffs: { roots: 5 },
});
assert.equal(stranded.result, true, 'no free cell still reads');
assert.equal(stranded.hero.buffs.roots, undefined, 'roots clear even then');
assert.ok(stranded.said.some((l) => l.includes('items.scrolls.scrollofteleportation.no_tele')), 'sounding the no-tele line');
//`ScrollOfMirrorImage.doRead()` (tag `v3.3.8`): the authored `imageCount` (2)
//nearest free neighbours become mirror images; occupied cells are skipped. Both
//pinned through a scripted spawn seam.
const mirrorSpawns = [];
const mirrorRead = scrollReadDrive({
	items: [{ id: 'scrollMirror', quantity: 1, identified: true }],
	ctx: { spawnMirrorImage: (at) => { mirrorSpawns.push(at); } },
});
assert.equal(mirrorRead.result, true, 'mirror reads');
assert.equal(mirrorSpawns.length, 2, 'two free neighbours become images');
assert.ok(mirrorRead.said.some((l) => l.includes('port.log.mirror')), 'sounding the mirror line');
assert.deepEqual(mirrorRead.flags.recalled, ['ScrollOfMirrorImage'], 'arming its Java class');
const crowdedSpawns = [];
const crowded = scrollReadDrive({
	items: [{ id: 'scrollMirror', quantity: 1, identified: true }],
	ctx: {
		creatureAt: () => ({ id: 'rat' }),
		spawnMirrorImage: (at) => { crowdedSpawns.push(at); },
	},
});
assert.equal(crowded.result, true, 'a ring of occupants still reads');
assert.equal(crowdedSpawns.length, 0, 'with nowhere to stand, no image spawns');
//`ScrollOfMagicMapping.doRead()` (tag `v3.3.8`): the whole floor reveals, every
//secret cell is discovered, tiles restitch, and the mapping line sounds. Pinned
//through scripted fov/secret seams on the 5x5 drive floor.
const revealed = [];
const discovered = [];
let restitched = 0;
const mappingRead = scrollReadDrive({
	items: [{ id: 'scrollMapping', quantity: 1, identified: true }],
	ctx: {
		fov: { isVisible: () => true, revealAll: () => { revealed.push(true); } },
		secrets: { isSecret: () => true, discover: (x, y) => { discovered.push([x, y]); } },
		restitchAllTiles: () => { restitched++; },
	},
});
assert.equal(mappingRead.result, true, 'mapping reads');
assert.equal(revealed.length, 1, 'the whole floor reveals at once');
assert.equal(discovered.length, 25, 'every cell of the 5x5 floor is discovered');
assert.equal(restitched, 1, 'tiles restitch once');
assert.ok(mappingRead.said.some((l) => l.includes('port.log.mapping')), 'sounding the mapping line');
assert.deepEqual(mappingRead.flags.recalled, ['ScrollOfMagicMapping'], 'arming its Java class');
//`ScrollOfPrismaticImage.doRead()` (tag `v3.3.8`): a hurt image heals to HT with
//the heal readout and loses its fade counter; with no live image the latent
//guard is granted at full charge instead (a fading image at 0 HP still counts
//as live, an unfaded one does not). No log line on any path. Pinned through
//scripted heal/guard seams.
const healedShown = [];
const guardsGranted = [];
const hurtImage = { isHero: false, isNPC: false, isAlly: true, allyKind: 'prismatic', hp: 3, maxHp: 10, prismaticFade: 2, buffs: {}, x: 1, y: 1 };
const prismaticRead = scrollReadDrive({
	items: [{ id: 'scrollPrismatic', quantity: 1, identified: true }],
	creatures: [hurtImage],
	ctx: {
		showHeal: (target, amount) => { healedShown.push([target, amount]); },
		grantPrismaticGuard: (maxHp) => { guardsGranted.push(maxHp); },
	},
});
assert.equal(prismaticRead.result, true, 'prismatic reads');
assert.equal(hurtImage.hp, 10, 'the hurt image heals to HT');
assert.equal(hurtImage.prismaticFade, undefined, 'losing its fade counter');
assert.deepEqual(healedShown.map((h) => h[1]), [7], 'reading out the restored amount');
assert.equal(guardsGranted.length, 0, 'a live image means no guard');
assert.deepEqual(prismaticRead.flags.recalled, ['ScrollOfPrismaticImage'], 'arming its Java class');
const fadingImage = { isHero: false, isNPC: false, isAlly: true, allyKind: 'prismatic', hp: 0, maxHp: 10, prismaticFade: 1, buffs: {}, x: 1, y: 1 };
const goneImage = { isHero: false, isNPC: false, isAlly: true, allyKind: 'prismatic', hp: 0, maxHp: 10, buffs: {}, x: 2, y: 2 };
const fadingGuards = [];
const fadingRead = scrollReadDrive({
	items: [{ id: 'scrollPrismatic', quantity: 1, identified: true }],
	creatures: [fadingImage, goneImage],
	ctx: { grantPrismaticGuard: (maxHp) => { fadingGuards.push(maxHp); } },
});
assert.equal(fadingImage.hp, 10, 'a fading image at 0 HP is rescued to full');
assert.equal(fadingGuards.length, 0, 'it still counts as live, so no guard');
const lonelyGuards = [];
const lonelyRead = scrollReadDrive({
	items: [{ id: 'scrollPrismatic', quantity: 1, identified: true }],
	ctx: { grantPrismaticGuard: (maxHp) => { lonelyGuards.push(maxHp); } },
});
assert.equal(lonelyRead.result, true, 'with no image the read still succeeds');
assert.equal(lonelyGuards.length, 1, 'granting the latent guard once');
assert.ok(Number.isFinite(lonelyGuards[0]) && lonelyGuards[0] > 0, 'at a positive full charge');
}
{
	// A free re-read (RecallInscription's talentChance = 0): the effect runs, but
	// nothing is consumed, no zaps arm, no identify talent procs, no re-arm.
	const free = scrollReadDrive({
		items: [
			{ id: 'scrollIdentify', quantity: 1, identified: true },
			{ id: 'scrollRage', quantity: 1 },
		],
		heroClass: 'mage', ranks: { empowering_scrolls: 2, tested_hypothesis: 1 },
		flowOpts: { freeRecast: true, forceItemId: 'scrollIdentify' },
	});
	assert.equal(free.result, true, 'a free re-read still reads');
	assert.equal(free.bag.find('scrollIdentify')?.quantity ?? 0, 1, 'consuming nothing');
	assert.deepEqual(free.flags.recalled, [], 're-arming nothing');
	assert.equal(free.flags.empowered, 0, 'arming no zaps');
	assert.equal(free.flags.procIdentify, 0, 'proccing no identify talent');
	assert.equal(free.flags.scrollTalentCalls ?? 0, 0, 'a free Recall read does not rerun paid-scroll talents');
	assert.equal(free.bag.find('scrollRage')?.identified, true, 'still identifying the unknown');
	// The scroll class maps round-trip; exotics and unknown ids arm nothing.
	assert.equal(recallScrollClass('scrollRage'), 'ScrollOfRage');
	assert.equal(recallScrollClass('scrollCleanse'), 'ScrollOfRemoveCurse');
	assert.equal(recallScrollClass('scrollMapping'), 'ScrollOfMagicMapping');
	assert.equal(recallScrollClass('scrollMirror'), 'ScrollOfMirrorImage');
	assert.equal(recallScrollClass('scrollPrismatic'), 'ScrollOfPrismaticImage');
	assert.equal(recallScrollClass('scrollMystery'), undefined);
	assert.equal(recallPortScrollId('ScrollOfRage'), 'scrollRage');
	assert.equal(recallPortScrollId('ScrollOfRemoveCurse'), 'scrollCleanse');
	assert.equal(recallPortScrollId('ScrollOfPrismaticImage'), 'scrollPrismatic');
	assert.equal(recallPortScrollId('ScrollOfTransmutation'), 'scrollTransmutation');
	assert.equal(recallPortScrollId('ScrollOfMetamorphosis'), undefined, 'exotics have no port effect');
	assert.equal(recallTrackedPortId('StoneOfFlock'), 'stoneOfFlock');
	assert.equal(recallTrackedPortId('StoneOfIntuition'), 'stoneOfIntuition');
	assert.equal(recallTrackedPortId('ScrollOfRage'), 'scrollRage');
	assert.equal(recallTrackedPortId('ScrollOfMetamorphosis'), undefined);
	assert.equal(recallTrackedPortId('StoneOfHaste'), undefined, 'unknown stones refuse');
}
// Runestone recall arming (`Talent.onRunestoneUsed()`'s Cleric half): every stone
// reports its Java class on activation - even wasted aims and first-click guesses,
// which is when Java's onThrow/guess-click fires rather than on a hit or a consume.
const { useStoneOfFlock, useStoneOfAggression, useStoneOfFear, useStoneOfIntuition, recastStone } = require('./items/stones.js');
const combatStub = require('./combat.js');
// `StoneOfShock.activate()` (`StoneOfShock.java`, tag `v3.3.8`) prolongs `Paralysis`
// 1 on every `findChar` in the burst - including the hero - not the table-default 3
// on mobs only. Pinned at source level because `combat` is stubbed in this harness.
{
	const stones = readFileSync(join(root, 'src/items/stones.ts'), 'utf8');
	assert.match(stones, /reigniteBuff\(creature, 'paralysis', 1\)/);
	assert.doesNotMatch(stones, /creature\.isHero \|\| creature\.isNPC/);
}
function stoneDrive(overrides = {}) {
	const said = [];
	const armed = [];
	const spawned = [];
	const bag = new Inventory();
	for (const item of overrides.items ?? []) bag.add(item);
	const state = { intuition: false };
	const hero = { x: 2, y: 2, buffs: {}, hp: 20, maxHp: 20, name: 'hero', isHero: true };
	const ctx = {
		bag, hero,
		level: { width: 5, height: 5, passable: () => true },
		creatureAt: overrides.creatureAt ?? (() => undefined),
		nearestVisibleEnemy: () => undefined,
		isChasmCell: () => false,
		spawnSheep: (at) => { spawned.push(at); },
		beginAiming: (opts) => { (overrides.aim ?? (() => {}))(opts); },
		openAugmentChoice: () => {},
		moveHero: () => {},
		playTeleportAppear: () => {},
		revealClairvoyance: () => {},
		creatures: [],
		depth: 1,
		wandCharges: { refund: () => {} },
		absorbHeroDamage: () => 0,
		showDamage: () => {},
		isFlammableTerrain: () => false,
		burnFlammableTerrain: () => {},
		explodeGroundItem: () => {},
		kill: () => {},
		openItemPicker: (title, entries, onPick) => { onPick(entries[0]); },
		rollAffix: () => undefined,
		curseOf: () => undefined,
		identify: (item) => { item.identified = true; },
		potionKinds: ['potionHealing'], scrollKinds: ['scrollIdentify'], ringKinds: ['ringMight'],
		get intuitionTracker() { return state.intuition; },
		set intuitionTracker(v) { state.intuition = v; },
		say: (line, level) => { said.push(`${level}:${line}`); },
		armRecallInscription: (sourceClass) => { armed.push(sourceClass); },
	};
	return { ctx, said, armed, spawned, bag, hero, state };
}
{
	const flock = stoneDrive({ items: [{ id: 'stoneOfFlock', quantity: 1 }] });
	useStoneOfFlock(flock.ctx);
	assert.deepEqual(flock.armed, ['StoneOfFlock'], 'a flock activation arms its class');
	assert.equal(flock.bag.find('stoneOfFlock'), undefined, '...consuming the stone');
	assert.ok(flock.spawned.length > 0, '...and the sheep arrive');
	// `Runestone.onThrow()` selects its cell before consumption; `StoneOfAggression.activate(cell)`
	// affects any occupant, including allies, with Buff.prolong's max-duration semantics.
	combatStub.addCalls.length = 0;
	const ordinary = { x: 4, y: 1, hp: 10, maxHp: 10, name: 'ordinary ally', isAlly: true, buffs: {} };
	const aggression = stoneDrive({
		items: [{ id: 'stoneOfAggression', quantity: 1 }],
		creatureAt: (x, y) => x === 4 && y === 1 ? ordinary : null,
		ctx: { nearestVisibleEnemy: () => { throw new Error('Aggression must use the chosen cell'); } },
	});
	useStoneOfAggression(aggression.ctx);
	assert.equal(aggression.bag.find('stoneOfAggression')?.quantity, 1, 'aim cancellation leaves the stone');
	assert.deepEqual(aggression.armed, [], 'aim cancellation does not report a runestone use');
	// Re-enter with an aim callback so the test controls the exact selected cell.
	const selected = stoneDrive({
		items: [{ id: 'stoneOfAggression', quantity: 1 }],
		creatureAt: (x, y) => x === 4 && y === 1 ? ordinary : null,
		ctx: { nearestVisibleEnemy: () => { throw new Error('Aggression must use the chosen cell'); } },
		 aim: (opts) => { assert.equal(opts.range, 8); opts.onConfirm({ x: 4, y: 1 }); },
	});
	useStoneOfAggression(selected.ctx);
	assert.equal(selected.bag.find('stoneOfAggression'), undefined, 'confirmed cell consumes the stone');
	assert.deepEqual(selected.armed, ['StoneOfAggression'], 'confirmed cell arms its class');
	assert.deepEqual(combatStub.addCalls.splice(0), [{ target: ordinary, id: 'aggression', duration: undefined }], 'ordinary allies get Java’s full default 20-turn mark');
	assert.ok(selected.said.some((l) => l.includes('port.log.stoneaggression')), 'the port reports the affected occupant');
	const boss = { ...ordinary, boss: true, buffs: { aggression: 20 } };
	const bossStone = stoneDrive({
		items: [{ id: 'stoneOfAggression', quantity: 1 }],
		creatureAt: () => boss,
		 aim: (opts) => opts.onConfirm({ x: 1, y: 3 }),
	});
	useStoneOfAggression(bossStone.ctx);
	assert.deepEqual(combatStub.addCalls, [], 'a shorter boss mark does not shorten an existing 20 turns');
	const miniboss = { ...ordinary, miniboss: true, buffs: {} };
	const miniStone = stoneDrive({
		items: [{ id: 'stoneOfAggression', quantity: 1 }],
		creatureAt: () => miniboss,
		 aim: (opts) => opts.onConfirm({ x: 1, y: 3 }),
	});
	useStoneOfAggression(miniStone.ctx);
	assert.deepEqual(combatStub.addCalls.splice(0), [{ target: miniboss, id: 'aggression', duration: 5 }], 'minibosses receive Java’s quarter-duration mark');
	const empty = stoneDrive({
		items: [{ id: 'stoneOfAggression', quantity: 1 }],
		creatureAt: () => null,
		 aim: (opts) => opts.onConfirm({ x: 1, y: 3 }),
	});
	useStoneOfAggression(empty.ctx);
	assert.equal(empty.bag.find('stoneOfAggression'), undefined, 'an empty selected cell still consumes the thrown stone');
	assert.deepEqual(empty.armed, ['StoneOfAggression'], 'empty-cell throws still arm recall');
	assert.deepEqual(combatStub.addCalls, [], 'an empty cell receives no buff');
	assert.ok(empty.said.some((l) => l.includes('port.log.stonewasted')), 'empty-cell feedback stays visible');
	// A wasted fear aim still arms: Java fires onRunestoneUsed in onThrow, before
	// the effect, even when the cell holds nothing hittable.
	const fear = stoneDrive({
		items: [{ id: 'stoneOfFear', quantity: 1 }],
		aim: (opts) => opts.onConfirm({ x: 0, y: 0 }),
	});
	useStoneOfFear(fear.ctx);
	assert.deepEqual(fear.armed, ['StoneOfFear'], 'a wasted aim still arms');
	assert.ok(fear.said.some((l) => l.includes('port.log.stonewasted')), 'saying so');
	assert.equal(fear.bag.find('stoneOfFear')?.quantity ?? 0, 1, 'keeping the wasted stone');
	// A first-click intuition guess arms without consuming: Java arms on every
	// guess click, outside the consume branch.
	const guess = stoneDrive({
		items: [
			{ id: 'stoneOfIntuition', quantity: 1 },
			{ id: 'potionHealing', quantity: 1, stackable: true },
		],
	});
	useStoneOfIntuition(guess.ctx);
	assert.deepEqual(guess.armed, ['StoneOfIntuition'], 'a first guess arms');
	assert.equal(guess.bag.find('stoneOfIntuition')?.quantity ?? 0, 1, '...without consuming');
	assert.equal(guess.state.intuition, true, '...setting the tracker instead');
	// The recall dispatch reactivates known stones for free and refuses the rest.
	const free = stoneDrive({ items: [{ id: 'stoneOfFlock', quantity: 1 }] });
	assert.equal(recastStone(free.ctx, 'StoneOfFlock'), true);
	assert.deepEqual(free.armed, ['StoneOfFlock'], 'reactivating through the same path');
	assert.equal(recastStone(free.ctx, 'ScrollOfMetamorphosis'), false, 'exotics have no stone path');
}
// The `scrollUpgrade` action moved to `items/scrollEffects.ts` as `upgradeGearFlow`
// (the file-size refactor's twenty-eighth extraction, behavior-identical): the two
// `Random` rolls arrive scripted on the context, so every affix-loss branch pins
// exactly - refusal, missile catch-up, weapon/armor picks with their talent riders,
// curse removal, incompatible loss, and the hardening replacer with its later floor.
const { upgradeGearFlow } = require('./items/scrollEffects.js');
const { MISSILE_DEFAULT_QUANTITY } = require('./items/missiles.js');
{
	const saveSource = readFileSync(join(root, 'src/scenes/dungeon/deathSaveRefresh.ts'), 'utf8');
	const restoreSource = readFileSync(join(root, 'src/scenes/dungeon/panelsSingleUse.ts'), 'utf8');
	for (const field of ['weaponCursed', 'weaponCursedKnown', 'armorCursed', 'armorCursedKnown']) {
		assert.ok(saveSource.includes(`${field}: this.${field}`), `${field} persists in the dungeon save`);
		assert.ok(restoreSource.includes(`this.${field} = s.${field} ??`), `${field} restores from the dungeon save`);
	}
}
function upgradeGearDrive(overrides = {}) {
	const said = [];
	const rolls = [...(overrides.rolls ?? [])];
	const takeRoll = () => {
		assert.notEqual(rolls.length, 0, 'no roll beyond the scripted queue');
		return rolls.shift();
	};
	const flags = { synced: 0, refunded: null };
	const state = {
		//Caught-up piles by default; the missile branch is opted into per case.
		missileLevel: overrides.missileLevel ?? 99,
		weaponLevel: overrides.weaponLevel ?? 0,
		armorLevel: overrides.armorLevel ?? 0,
		ammo: overrides.ammo ?? 0,
		durability: 0,
		ammoSetId: overrides.ammoSetId ?? '',
		thresholds: new Map(),
		weaponAffix: overrides.weaponAffix ?? null,
		weaponCursed: overrides.weaponCursed ?? false,
		weaponCursedKnown: overrides.weaponCursedKnown ?? false,
		armorGlyph: overrides.armorGlyph ?? null,
		armorCursed: overrides.armorCursed ?? false,
		armorCursedKnown: overrides.armorCursedKnown ?? false,
		weaponHardened: overrides.weaponHardened ?? false,
		armorHardened: overrides.armorHardened ?? false,
	};
	const hero = { buffs: {}, damage: [1, 2] };
	const bag = new Inventory();
	for (const item of overrides.items ?? [{ id: 'scrollUpgrade', quantity: 1, identified: true }]) bag.add(item);
	const ctx = {
		bag,
		hero,
		heroClass: overrides.heroClass ?? 'warrior',
		subclass: () => overrides.subclass ?? null,
		talentRank: (id) => (overrides.ranks ?? {})[id] ?? 0,
		get missileLevel() { return state.missileLevel; },
		set missileLevel(v) { state.missileLevel = v; },
		get weaponLevel() { return state.weaponLevel; },
		set weaponLevel(v) { state.weaponLevel = v; },
		get armorLevel() { return state.armorLevel; },
		set armorLevel(v) { state.armorLevel = v; },
		get ammo() { return state.ammo; },
		set ammo(v) { state.ammo = v; },
		set ammoDurability(v) { state.durability = v; },
		get ammoSetId() { return state.ammoSetId; },
		set ammoSetId(v) { state.ammoSetId = v; },
		newMissileSetId: () => { flags.setsMinted = (flags.setsMinted ?? 0) + 1; return `set${flags.setsMinted}`; },
		get missileThresholds() { return state.thresholds; },
		set missileThresholds(v) { state.thresholds = v; },
		wandCharges: { refund: (n) => { flags.refunded = n; } },
		get weaponAffix() { return state.weaponAffix; },
		set weaponAffix(v) { state.weaponAffix = v; },
		get weaponCursed() { return state.weaponCursed; },
		set weaponCursed(v) { state.weaponCursed = v; },
		get weaponCursedKnown() { return state.weaponCursedKnown; },
		get armorGlyph() { return state.armorGlyph; },
		set armorGlyph(v) { state.armorGlyph = v; },
		get armorCursed() { return state.armorCursed; },
		set armorCursed(v) { state.armorCursed = v; },
		get armorCursedKnown() { return state.armorCursedKnown; },
		get weaponHardened() { return state.weaponHardened; },
		set weaponHardened(v) { state.weaponHardened = v; },
		get armorHardened() { return state.armorHardened; },
		set armorHardened(v) { state.armorHardened = v; },
		randomInt: takeRoll,
		randomFloat: takeRoll,
		onScrollUsed: () => { flags.scrollTalentCalls = (flags.scrollTalentCalls ?? 0) + 1; },
		say: (line, level) => { said.push(`${level}:${line}`); },
		syncHeroFromStats: () => { flags.synced++; },
		...overrides.ctx,
	};
	const result = upgradeGearFlow(ctx);
	return { result, ctx, said, flags, state, hero, bag, rolls };
}
{
	const bare = upgradeGearDrive({ items: [] });
	assert.equal(bare.result, false, 'no upgrade scroll, no upgrade');
	assert.equal(bare.flags.scrollTalentCalls ?? 0, 0, 'a failed upgrade does not run scroll talents');
	assert.ok(bare.said.some((l) => l.includes('port.log.noupgrade')), 'saying so');
	const missiles = upgradeGearDrive({ heroClass: 'warrior', missileLevel: 0, weaponLevel: 2, armorLevel: 2 });
	assert.equal(missiles.result, true, 'a lagging pile catches up first');
	assert.equal(missiles.flags.scrollTalentCalls, 1, 'a paid upgrade runs scroll talents exactly once');
	assert.equal(missiles.state.missileLevel, 1, 'one level');
	assert.equal(missiles.state.ammo, MISSILE_DEFAULT_QUANTITY, 'refilled to the default pile');
	assert.equal(missiles.state.durability, MISSILE_MAX_DURABILITY, 'at full wear');
	assert.equal(missiles.state.ammoSetId, 'set1', 'minting a set for the empty pile');
	assert.equal(missiles.state.thresholds.get('set1'), 1, 'recording the threshold');
	assert.ok(missiles.said.some((l) => l.includes('port.log.missileupgraded')), 'announced');
	assert.equal(missiles.bag.find('scrollUpgrade')?.quantity ?? 0, 0, 'consuming the scroll');
	const weapon = upgradeGearDrive({ weaponLevel: 1, armorLevel: 2 });
	assert.equal(weapon.result, true, 'the lower slot upgrades');
	assert.equal(weapon.state.weaponLevel, 2, 'weapon +1');
	assert.equal(weapon.state.armorLevel, 2, 'no shared armor without the talent');
	assert.deepEqual(weapon.rolls, [], 'no affix, no roll');
	assert.ok(weapon.said.some((l) => l.includes('port.log.weaponupgraded')), 'announced');
	const mage = upgradeGearDrive({ heroClass: 'mage', weaponLevel: 0, armorLevel: 0, ranks: { energizing_upgrade: 2 } });
	assert.equal(mage.flags.refunded, 6, 'rank-2 energizing refunds 6');
	const cloak = upgradeGearDrive({ heroClass: 'rogue', weaponLevel: 0, armorLevel: 0, ranks: { mystical_upgrade: 1 } });
	assert.equal(cloak.hero.buffs.cloak, 9999, 'mystical upgrade cloaks');
	const armor = upgradeGearDrive({ weaponLevel: 3, armorLevel: 1 });
	assert.equal(armor.state.armorLevel, 2, 'armor +1 when it lags');
	assert.ok(armor.said.some((l) => l.includes('port.log.armorupgraded')), 'announced');
	const curseId = scrollCurses()[0].id;
	const lifted = upgradeGearDrive({ weaponLevel: 0, armorLevel: 0, weaponAffix: curseId, weaponCursed: true, weaponCursedKnown: true, rolls: [0] });
	assert.equal(lifted.state.weaponAffix, null, 'a 1-in-3 roll lifts the curse');
	assert.equal(lifted.state.weaponCursed, false, 'the upgrade clears the separate item curse');
	assert.ok(lifted.said.some((l) => l.includes('scrollofupgrade.remove_curse')), 'with the curse line');
	const kept = upgradeGearDrive({ weaponLevel: 0, armorLevel: 0, weaponAffix: curseId, rolls: [1] });
	assert.equal(kept.state.weaponAffix, curseId, 'other rolls keep it');
	const weakened = upgradeGearDrive({ weaponLevel: 0, armorLevel: 0, weaponAffix: curseId, weaponCursed: true, weaponCursedKnown: true, rolls: [1] });
	assert.equal(weakened.state.weaponAffix, curseId, 'the curse enchantment can survive');
	assert.equal(weakened.state.weaponCursed, false, 'the surviving curse enchantment no longer binds the item');
	assert.ok(weakened.said.some((l) => l.includes('scrollofupgrade.weaken_curse')), 'known surviving affix announces the weakened item curse');
	const lowGood = upgradeGearDrive({ weaponLevel: 4, armorLevel: 3, armorGlyph: 'glyphA', rolls: [] });
	assert.equal(lowGood.state.armorGlyph, 'glyphA', 'below +4 no roll runs');
	assert.deepEqual(lowGood.rolls, [], 'the queue stays full');
	const lost = upgradeGearDrive({ weaponLevel: 6, armorLevel: 5, armorGlyph: 'glyphA', rolls: [0.0] });
	assert.equal(lost.state.armorGlyph, null, 'a lost roll takes the glyph');
	assert.ok(lost.said.some((l) => l.includes('armor.incompatible')), 'with the armor incompatible line');
	const survived = upgradeGearDrive({ weaponLevel: 6, armorLevel: 5, armorGlyph: 'glyphA', rolls: [9.9] });
	assert.equal(survived.state.armorGlyph, 'glyphA', 'a high roll keeps it');
	const wlost = upgradeGearDrive({ weaponLevel: 4, armorLevel: 5, weaponAffix: 'enchantB', rolls: [0.0] });
	assert.equal(wlost.state.weaponAffix, null, 'a lost roll takes the weapon enchant too');
	assert.ok(wlost.said.some((l) => l.includes('weapon.incompatible')), 'with the weapon incompatible line');
	const wkept = upgradeGearDrive({ weaponLevel: 4, armorLevel: 5, weaponAffix: 'enchantB', rolls: [9.9] });
	assert.equal(wkept.state.weaponAffix, 'enchantB', 'a high roll keeps the weapon enchant');
	//`Armor.upgrade()` lossChanceStart (+1+points for a NON-Warrior holding Runic Transference, i.e. metamorphed).
	const rtMageSafe = upgradeGearDrive({ heroClass: 'mage', weaponLevel: 9, armorLevel: 5, armorGlyph: 'glyphA', ranks: { runic_transference: 1 }, rolls: [] });
	assert.equal(rtMageSafe.state.armorGlyph, 'glyphA', 'metamorphed Runic Transference 1: no loss roll at +5 (floor 6)');
	assert.deepEqual(rtMageSafe.rolls, [], 'no roll consumed below the raised floor');
	const rtMageRolls = upgradeGearDrive({ heroClass: 'mage', weaponLevel: 9, armorLevel: 6, armorGlyph: 'glyphA', ranks: { runic_transference: 1 }, rolls: [0.0] });
	assert.equal(rtMageRolls.state.armorGlyph, null, 'at the floor the roll runs and can still lose the glyph');
	const rtMage2 = upgradeGearDrive({ heroClass: 'mage', weaponLevel: 9, armorLevel: 6, armorGlyph: 'glyphA', ranks: { runic_transference: 2 }, rolls: [] });
	assert.equal(rtMage2.state.armorGlyph, 'glyphA', 'rank 2: floor 7, so +6 is safe');
	const rtWarrior = upgradeGearDrive({ heroClass: 'warrior', weaponLevel: 9, armorLevel: 5, armorGlyph: 'glyphA', ranks: { runic_transference: 2 }, rolls: [0.0] });
	assert.equal(rtWarrior.state.armorGlyph, null, 'a Warrior keeps the plain floor of 4 (the talent acts through the seal instead)');
	const hardLow = upgradeGearDrive({ weaponLevel: 5, armorLevel: 5, weaponAffix: 'enchantA', weaponHardened: true, rolls: [] });
	assert.equal(hardLow.state.weaponHardened, true, 'hardening below +6 rolls nothing');
	assert.deepEqual(hardLow.rolls, [], 'the queue stays full');
	assert.equal(hardLow.state.weaponAffix, 'enchantA', 'and the enchant is safe');
	const hardLost = upgradeGearDrive({ weaponLevel: 6, armorLevel: 6, weaponAffix: 'enchantA', weaponHardened: true, rolls: [0.0] });
	assert.equal(hardLost.state.weaponHardened, false, 'a lost roll takes the hardening');
	assert.equal(hardLost.state.weaponAffix, 'enchantA', 'instead of the enchant');
	assert.ok(hardLost.said.some((l) => l.includes('port.log.hardeninggone.weapon')), 'announced');
}
	// `PotionOfShroudingFog.shatter()` (tag `v3.3.8`) through the quaff registry: 180
	// SmokeScreen on every open neighbour, the center taking 180 plus 180 per wall.
	compile(join(root, 'src/dungeonConstants.ts'), 'dungeonConstants.js');
	compile(join(root, 'src/simulation/brews.ts'), 'simulation/brews.js');
	compile(join(root, 'src/simulation/aquaHealing.ts'), 'simulation/aquaHealing.js');
	compile(join(root, 'src/items/potionEffects.ts'), 'items/potionEffects.js');
	const { createPotionEffects } = require('./items/potionEffects.js');
	const smoked = [];
	const fogMarks = [];
	const fogScene = {
		hero: { x: 2, y: 2 },
		creatures: [],
		level: { width: 5, inside: (x, y) => x >= 0 && y >= 0 && x < 5 && y < 5, passable: () => true, get: () => 1 },
		seedSmoke: (x, y, volume) => { smoked.push({ x, y, volume }); },
		say: () => {},
		cellVisible: () => true,
		markPotionKindsKnown: (ids) => { fogMarks.push(...ids); },
	};
	createPotionEffects(fogScene).potionShrouding();
	assert.equal(smoked.length, 9, 'eight neighbours plus the center');
	assert.ok(smoked.every((s) => s.volume === 180), 'every seed is Java\'s 180');
	assert.ok(smoked.some((s) => s.x === 2 && s.y === 2), 'the center seeds too');
	assert.deepEqual(fogMarks, ['potionShrouding'], 'a visible shatter marks the class known (R112, ShroudingFog.java:44)');
	const unseenMarks = [];
	const unseenScene = { ...fogScene, cellVisible: () => false, markPotionKindsKnown: (ids) => { unseenMarks.push(...ids); } };
	createPotionEffects(unseenScene).potionShrouding();
	assert.deepEqual(unseenMarks, [], 'an unseen shatter does not identify (the heroFOV gate)');
	// Cooked fruit retains Blandfruit.imbuePotion().anonymize() through apply -> shatter.
	for (const id of ['potionToxicGas', 'potionParalyticGas', 'potionFrost', 'potionShrouding']) {
		const marks = [], seeds = [];
		const anonymousScene = { ...fogScene, markPotionKindsKnown: (ids) => marks.push(...ids),
			seedToxicGas: (...args) => seeds.push(args), seedParalyticGas: (...args) => seeds.push(args),
			seedFreeze: (...args) => seeds.push(args), seedSmoke: (...args) => seeds.push(args), clearFire: () => {} };
		createPotionEffects(anonymousScene)[id]({ anonymous: true });
		assert.deepEqual(marks, [], id + ' cooked/anonymous quaff does not reveal its class');
		assert.ok(seeds.length > 0, id + ' anonymous quaff still applies its shatter effect');
		createPotionEffects(anonymousScene)[id]();
		assert.deepEqual(marks, [id], id + ' ordinary quaff still reveals its class');
	}
	const fruitThrowSource = readFileSync(join(root, 'src/scenes/dungeon/hero/dropThrowScene.ts'), 'utf8');
	assert.match(fruitThrowSource, /shatterPotionAt\(this\.potionEffectsContext\(\), brewed, at\.x, at\.y, \{ anonymous: true \}\)/,
		'cooked fruit throws keep the imbued potion anonymous');

	const walledScene = { ...fogScene, level: { ...fogScene.level, get: (x, y) => (x === 3 && y === 2 ? 0 : 1) }, markPotionKindsKnown: () => {} };
	const walled = [];
	walledScene.seedSmoke = (x, y, volume) => { walled.push({ x, y, volume }); };
	createPotionEffects(walledScene).potionShrouding();
	assert.equal(walled.length, 8, 'the walled neighbour seeds nothing');
	assert.equal(walled.find((s) => s.x === 2 && s.y === 2)?.volume, 360, 'its share piles onto the center');
// The healing/purity trio moved to `items/potionEffects.ts` (the file-size refactor's
// twenty-ninth extraction, behavior-identical): the registry calls the module functions
// directly now. Driven headlessly with a scripted heal pool - the cure list (burning
// and the daze stand-in deliberately kept), the max-rule pool, the willpower/agility
// riders, purity's nothing-cured quaff plus its `protected` line, and the registry
// wiring itself.
// (`combat` is stubbed here, so the restored_nature roots and the stubbed-off
// no_healing challenge branch stay live-only by construction.)
const { applyPotionHealing, applyPotionShielding, applyPotionPurity, applyAquaHealing, cureHeroBuffs } = require('./items/potionEffects.js');
function healingDrive(overrides = {}) {
	const said = [];
	const pool = { left: overrides.healingLeft ?? 0, percent: 0, evasion: 0 };
	const aqua = { left: overrides.aquaLeft ?? 0 };
	const flags = { synced: 0, shield: null };
	const hero = { hp: 20, maxHp: 20, buffs: { ...(overrides.heroBuffs ?? {}) }, damage: [1, 2] };
	const ctx = {
		hero,
		creatures: overrides.creatures ?? [],
		progression: { level: overrides.level ?? 1 },
		talentRank: (id) => (overrides.ranks ?? {})[id] ?? 0,
		get healingLeft() { return pool.left; },
		set healingLeft(v) { pool.left = v; },
		get healingPercent() { return pool.percent; },
		set healingPercent(v) { pool.percent = v; },
		set healingEvasionTurns(v) { pool.evasion = v; },
		get aquaHealingLeft() { return aqua.left; },
		set aquaHealingLeft(v) { aqua.left = v; },
		grantHeroShield: (amount, cap) => { flags.shield = { amount, cap }; },
		setHeroBarrier: (amount) => { flags.barrier = amount; },
		syncHeroFromStats: () => { flags.synced++; },
		say: (line, level) => { said.push(`${level}:${line}`); },
		...overrides.ctx,
	};
	return { ctx, said, flags, pool, aqua, hero };
}
{
	const cured = { buffs: { poison: 1, bleeding: 1, weakness: 1, vulnerable: 1, cripple: 1, drowsy: 1, blindness: 1, burning: 1, daze: 1 } };
	cureHeroBuffs(cured);
	assert.deepEqual(cured.buffs, { burning: 1, daze: 1 }, 'cure clears the seven modeled debuffs, never burning or the daze stand-in');
	const d = healingDrive({ heroBuffs: { poison: 2 } });
	applyPotionHealing(d.ctx);
	assert.deepEqual(d.hero.buffs, {}, 'quaffing cures first');
	assert.equal(d.pool.left, Math.round(0.8 * 20 + 14), 'banking 0.8*HT+14');
	assert.equal(d.pool.percent, 0.25, 'at the quarter rate');
	assert.ok(d.said.some((l) => l.includes('port.log.quaffhealing')), 'announced');
	const full = healingDrive({ healingLeft: 50 });
	const shield = healingDrive({ heroBuffs: { poison: 3, burning: 2 }, ranks: { restored_willpower: 2, restored_agility: 2 } });
	shield.hero.maxHp = 37;
	applyPotionShielding(shield.ctx);
	assert.equal(shield.flags.barrier, 32, 'Shielding floors 0.6*37+10, rather than rounding or healing');
	assert.deepEqual(shield.hero.buffs, { poison: 3, burning: 2 }, 'Shielding does not run Healing.cure');
	assert.equal(shield.pool.left, 0, 'no healing pool');
	assert.equal(shield.flags.shield, null, 'no Restored Willpower trigger');
	assert.equal(shield.flags.synced, 0, 'no Restored Agility trigger');
	const challenges = require('./challenges.js');
	const originalChallengeGate = challenges.isChallengeEnabled;
	try {
		challenges.isChallengeEnabled = (id) => id === 'no_healing';
		const poisoned = healingDrive({ level: 5 });
		applyPotionShielding(poisoned.ctx);
		assert.equal(poisoned.hero.buffs.poison, 6, 'Pharmacophobia sets 4+floor(level/2) poison');
		assert.equal(poisoned.flags.barrier, undefined, 'challenge grants no Barrier');
	} finally { challenges.isChallengeEnabled = originalChallengeGate; }
	applyPotionHealing(full.ctx);
	assert.equal(full.pool.left, 50, 'a bigger running pool is not stacked onto');
	const will1 = healingDrive({ ranks: { restored_willpower: 1 } });
	applyPotionHealing(will1.ctx);
	assert.deepEqual(will1.flags.shield, { amount: Math.round(20 * 0.67), cap: 20 }, 'rank-1 willpower shields two thirds');
	const will2 = healingDrive({ ranks: { restored_willpower: 2 } });
	applyPotionHealing(will2.ctx);
	assert.deepEqual(will2.flags.shield, { amount: 20, cap: 20 }, 'rank-2 shields the whole bar');
	const agi = healingDrive({ ranks: { restored_agility: 1 } });
	applyPotionHealing(agi.ctx);
	assert.equal(agi.pool.evasion, 1, 'agility arms the evasion turn');
	assert.equal(agi.flags.synced, 1, 'and resyncs');
	const pure = healingDrive({ heroBuffs: { poison: 2, burning: 1, weakness: 1 } });
	applyPotionPurity(pure.hero, pure.ctx.say);
	//`combat` is stubbed to a no-op here, so the prolong itself lands live-only;
	//what this pins is that the quaff cures nothing itself (Java's `apply()` only
	//prolongs `BlobImmunity`) and announces the real `protected` line.
	assert.deepEqual(pure.hero.buffs, { poison: 2, burning: 1, weakness: 1 }, 'purity quaff cures nothing');
	assert.ok(pure.said.some((l) => l.includes('items.potions.potionofpurity.protected')), 'announced');
	const wired = healingDrive();
	createPotionEffects(wired.ctx).potionHealing();
	assert.equal(wired.pool.left, Math.round(0.8 * 20 + 14), 'the registry reaches the moved healer');
	createPotionEffects(wired.ctx).potionPurity();
	assert.ok(wired.said.some((l) => l.includes('items.potions.potionofpurity.protected')), 'and the moved purifier');
	//`ElixirOfAquaticRejuvenation.apply()` (tag `v3.3.8`): banks `round(HT*1.5)`
	//keep-max, with the shared Pharmacophobia poison branch instead under the
	//challenge - and announces nothing either way (Java plays no apply line).
	const aqua = healingDrive();
	applyAquaHealing(aqua.ctx);
	assert.equal(aqua.aqua.left, 30, 'banking round(HT*1.5)');
	assert.deepEqual(aqua.said, [], 'no apply line');
	const aquaMax = healingDrive({ aquaLeft: 40 });
	applyAquaHealing(aquaMax.ctx);
	assert.equal(aquaMax.aqua.left, 40, '`set()` keeps the max, never stacks');
	const aquaPharma = healingDrive({ level: 5 });
	const aquaChallenges = require('./challenges.js');
	const aquaGate = aquaChallenges.isChallengeEnabled;
	try {
		aquaChallenges.isChallengeEnabled = (id) => id === 'no_healing';
		applyAquaHealing(aquaPharma.ctx);
		assert.equal(aquaPharma.hero.buffs.poison, 6, 'Pharmacophobia sets 4+floor(level/2) poison');
		assert.equal(aquaPharma.aqua.left, 0, 'challenge banks no pool');
	} finally { aquaChallenges.isChallengeEnabled = aquaGate; }
	createPotionEffects(wired.ctx).elixirAquaticRejuvenation();
	assert.equal(wired.aqua.left, 30, 'the registry reaches the aqua applier');
}
// `PotionOfPurity.apply()` (`PotionOfPurity.java`, tag `v3.3.8`) prolongs
// `BlobImmunity` for the full `DURATION` (20) and cures nothing - the old
// poison/burning deletion misattributed the shatter path's radius clearing to
// the quaff. Pinned at source level because `combat` is stubbed in this
// harness; the keep-max primitive itself is pinned in `test:simulation`.
{
	const potionSource = readFileSync(join(root, 'src/items/potionEffects.ts'), 'utf8');
	assert.match(potionSource, /function applyPotionPurity[\s\S]*?reigniteBuff\(hero, 'blobImmunity', 20\)/);
	assert.doesNotMatch(potionSource, /function applyPotionPurity[\s\S]*?delete hero\.buffs\[/);
	// `PotionOfFrost.shatter()` must seed persistent Freezing at Java's exact
	// non-solid NEIGHBOURS9 cells; the blob tick owns fire, Chill and heap effects.
	assert.match(potionSource, /case 'potionFrost':[\s\S]*?Roguelike\.neighbourOffsets\(8\)\.concat\(\[\[0, 0\]\]\)[\s\S]*?scene\.seedFreeze\(x, y, 10\)/);
}
// Dew-drop collection moved to `items/consumables.ts` as `collectDewdrop` (the
// file-size refactor's thirtieth extraction, behavior-identical): driven headlessly
// with a scripted skin - top-up, hurt-heal with the warden shield rider, full-and-
// healthy refusal, and the force flag.
const { collectDewdrop } = require('./items/consumables.js');
const { WATERSKIN_MAX: DEW_SKIN_MAX } = require('./dungeonConstants.js');
function dewDrive(overrides = {}) {
	const said = [];
	const heals = [];
	const state = { skin: overrides.waterskin ?? 0 };
	const flags = { shield: null };
	const hero = { hp: overrides.hp ?? 20, maxHp: 20, buffs: {} };
	const ctx = {
		hero,
		get waterskin() { return state.skin; },
		set waterskin(v) { state.skin = v; },
		subclass: () => overrides.subclass ?? null,
		talentRank: (id) => (overrides.ranks ?? {})[id] ?? 0,
		grantHeroShield: (amount, cap) => { flags.shield = { amount, cap }; },
		showHeal: (target, amount) => { heals.push(amount); },
		say: (line, level) => { said.push(`${level}:${line}`); },
		...overrides.ctx,
	};
	const result = collectDewdrop(ctx, overrides.force ?? false);
	return { result, ctx, said, heals, flags, state, hero };
}
{
	const top = dewDrive({ waterskin: 5 });
	assert.equal(top.result, true, 'a drop tops up the skin');
	assert.equal(top.state.skin, 6, 'by exactly one');
	assert.ok(top.said.some((l) => l.includes('port.log.collectdew')), 'announced');
	const hurt = dewDrive({ waterskin: DEW_SKIN_MAX, hp: 10 });
	assert.equal(hurt.result, true, 'a full skin heals instead');
	assert.equal(hurt.hero.hp, 11, 'one drop of 0.05*HT');
	assert.deepEqual(hurt.heals, [1], 'shown');
	assert.deepEqual(hurt.flags.shield, { amount: 0, cap: 20 }, 'no warden talent, no shield');
	assert.ok(hurt.said.some((l) => l.includes('port.log.dewheals')), 'announced');
	const warden = dewDrive({ waterskin: DEW_SKIN_MAX, hp: 10, subclass: 'warden', ranks: { shielding_dew: 2 } });
	assert.deepEqual(warden.flags.shield, { amount: 2, cap: 20 }, 'warden shielding_dew shields its rank');
	const full = dewDrive({ waterskin: DEW_SKIN_MAX, hp: 20 });
	assert.equal(full.result, false, 'full and healthy refuses');
	const forced = dewDrive({ waterskin: DEW_SKIN_MAX, hp: 20, force: true });
	assert.equal(forced.result, true, 'force heals anyway');
	assert.deepEqual(forced.heals, [0], 'for zero');
}
// `Preparation`'s blink-aim family moved to `simulation/preparation.ts` (the file-size
// refactor's thirty-first extraction, behavior-identical): driven headlessly on a 7x7
// fake floor with a BFS flood standing in for the pathfinder - aim range per level and
// reach rank, target validation, adjacent strikes, blink strikes onto the cheapest
// neighbour, and both refusal halves (unreachable vs rooted, shake only when rooted).
const { usePreparationBlink, blinkTarget, blinkDestination, confirmPreparationBlink } = require('./simulation/preparation.js');
function blinkDrive(overrides = {}) {
	const said = [];
	const shakes = [];
	const flags = { aim: null, spent: false, attacks: [], turns: [], refreshed: 0 };
	const grid = { w: 7, h: 7, walls: overrides.walls ?? [] };
	const passable = (x, y) => x >= 0 && y >= 0 && x < grid.w && y < grid.h
		&& !grid.walls.some(([wx, wy]) => wx === x && wy === y);
	const distanceMap = (from) => {
		const dist = new Array(grid.w * grid.h).fill(-1);
		const key = (x, y) => y * grid.w + x;
		if (!passable(from.x, from.y)) return dist;
		dist[key(from.x, from.y)] = 0;
		const queue = [{ x: from.x, y: from.y }];
		while (queue.length > 0) {
			const cur = queue.shift();
			for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
				const x = cur.x + dx, y = cur.y + dy;
				if (!passable(x, y) || dist[key(x, y)] !== -1) continue;
				dist[key(x, y)] = dist[key(cur.x, cur.y)] + 1;
				queue.push({ x, y });
			}
		}
		return dist;
	};
	const hero = {
		x: 1, y: 1, hp: 20, maxHp: 20, buffs: { ...(overrides.heroBuffs ?? {}) },
		prepLevel: 'prepLevel' in overrides ? overrides.prepLevel : 2, damage: [1, 2],
	};
	const creatures = overrides.creatures ?? [];
	const ctx = {
		hero,
		subclass: () => overrides.subclass ?? null,
		talentRank: (id) => (overrides.ranks ?? {})[id] ?? 0,
		beginAiming: (opts) => { flags.aim = opts; },
		creatureAt: (x, y) => [...creatures, hero].find((c) => c.x === x && c.y === y) ?? null,
		fov: { isVisible: overrides.visible ?? (() => true) },
		level: {
			inside: (x, y) => x >= 0 && y >= 0 && x < grid.w && y < grid.h,
			passable,
			index: (x, y) => y * grid.w + x,
		},
		distanceMap,
		moveTo: (c, to) => { c.x = to.x; c.y = to.y; },
		refresh: () => { flags.refreshed++; },
		set actionSpentTurn(v) { flags.spent = v; },
		attack: (a, d) => { flags.attacks.push([a, d]); },
		spendHeroTurn: (cost) => { flags.turns.push(cost); },
		getAttackTurnCostMod: () => 0.5,
		shakeScreen: (m, d) => { shakes.push([m, d]); },
		say: (key, params, level) => { said.push(`${level}:${key}${params ? JSON.stringify(params) : ''}`); },
		...overrides.ctx,
	};
	return { ctx, said, shakes, flags, hero, creatures };
}
{
	const bare = blinkDrive({ prepLevel: undefined });
	usePreparationBlink(bare.ctx);
	assert.equal(bare.flags.aim, null, 'no preparation, no picker');
	assert.deepEqual(bare.said, [], 'and no prompt');
	const aimed = blinkDrive();
	usePreparationBlink(aimed.ctx);
	assert.equal(aimed.flags.aim.range, 3, 'level 2 blinks 2, aiming one further out');
	assert.ok(aimed.said.some((l) => l.includes('actors.buffs.preparation.prompt') && l.includes('"0":2')), 'with the prompt carrying the distance');
	const reach = blinkDrive({ subclass: 'assassin', ranks: { assassins_reach: 1 } });
	usePreparationBlink(reach.ctx);
	assert.equal(reach.flags.aim.range, 4, 'assassin reach 1 blinks 3');
	const mob = { x: 2, y: 1, hp: 10, maxHp: 10, buffs: {} };
	const near = blinkDrive({ creatures: [mob] });
	usePreparationBlink(near.ctx);
	assert.equal(near.flags.aim.validate({ x: 2, y: 1 }), true, 'the adjacent hostile validates');
	assert.equal(near.flags.aim.validate({ x: 5, y: 5 }), false, 'an empty cell does not');
	const blind = blinkDrive({ creatures: [mob], visible: (x, y) => !(x === 2 && y === 1) });
	usePreparationBlink(blind.ctx);
	assert.equal(blind.flags.aim.validate({ x: 2, y: 1 }), false, 'an unseen hostile does not validate');
	assert.equal(blinkTarget(blind.ctx, { x: 2, y: 1 }), null, 'no target in the dark');
	const struck = blinkDrive({ creatures: [{ ...mob }] });
	confirmPreparationBlink(struck.ctx, { x: 2, y: 1 }, 2);
	assert.equal(struck.flags.attacks.length, 1, 'the adjacent strike lands');
	assert.equal(struck.flags.attacks[0][1], struck.creatures[0], 'on the target');
	assert.equal(struck.flags.spent, true, 'spending the turn flag');
	assert.deepEqual(struck.flags.turns, [0.5], 'and the attack turn cost');
	assert.deepEqual([struck.hero.x, struck.hero.y], [1, 1], 'without moving');
	assert.equal(struck.flags.refreshed, 0, 'or refreshing');
	const far = blinkDrive({ creatures: [{ ...mob, x: 4, y: 1 }] });
	confirmPreparationBlink(far.ctx, { x: 4, y: 1 }, 2);
	assert.deepEqual([far.hero.x, far.hero.y], [3, 0], 'blinking onto the cheapest neighbour - (3,0)/(3,1)/(3,2) tie at distance 2, Java keeps the first in NEIGHBOURS8 row-major order');
	assert.equal(far.flags.refreshed, 1, 'refreshing from the new cell');
	assert.equal(far.flags.attacks.length, 1, 'then striking');
	const missing = blinkDrive();
	confirmPreparationBlink(missing.ctx, { x: 4, y: 1 }, 2);
	assert.ok(missing.said.some((l) => l.includes('actors.buffs.preparation.no_target')), 'no target, no strike');
	assert.deepEqual(missing.flags.attacks, [], 'never attacking');
	const ring = [[3, 0], [3, 1], [3, 2], [4, 0], [4, 2], [5, 0], [5, 1], [5, 2]];
	const boxed = blinkDrive({ creatures: [{ ...mob, x: 4, y: 1 }], walls: ring });
	confirmPreparationBlink(boxed.ctx, { x: 4, y: 1 }, 2);
	assert.ok(boxed.said.some((l) => l.includes('actors.buffs.preparation.out_of_reach')), 'walled out');
	assert.deepEqual(boxed.shakes, [], 'without shaking');
	assert.deepEqual(boxed.flags.attacks, [], 'and without striking');
	const rooted = blinkDrive({ creatures: [{ ...mob, x: 4, y: 1 }], heroBuffs: { roots: 1 } });
	confirmPreparationBlink(rooted.ctx, { x: 4, y: 1 }, 2);
	assert.ok(rooted.said.some((l) => l.includes('actors.buffs.preparation.out_of_reach')), 'rooted refuses too');
	assert.deepEqual(rooted.shakes, [[1, 1]], 'shaking only when rooted');
	assert.deepEqual(rooted.flags.attacks, [], 'and never striking');
}
// The `Ratmogrify` armor-ability flow moved to `simulation/ratmogrify.ts` (the file-size
// refactor's thirty-second extraction, behavior-identical): driven headlessly with a
// scripted charge pool - low-charge refusal, nearest-target selection with the
// boss/rat/ally exclusions, the transform, ratlomacy permanence with its adrenaline
// kicker, and the ratforcements self-cast onto free neighbours.
const { useRatmogrifyFlow } = require('./simulation/ratmogrify.js');
function ratmogrifyDrive(overrides = {}) {
	const said = [];
	const flags = { charge: overrides.armorCharge ?? 100, adrenaline: [], rats: [] };
	const hero = { x: 0, y: 0, buffs: { ...(overrides.heroBuffs ?? {}) } };
	const creatures = overrides.creatures ?? [];
	const ctx = {
		hero,
		creatures,
		fov: { isVisible: overrides.visible ?? (() => true) },
		level: { passable: overrides.passable ?? (() => true) },
		creatureAt: (x, y) => [...creatures, hero].find((c) => c.x === x && c.y === y) ?? null,
		isBossKind: (kind) => (overrides.bosses ?? []).includes(kind),
		ratmogrifyChargeUse: () => overrides.cost ?? 50,
		get armorCharge() { return flags.charge; },
		set armorCharge(v) { flags.charge = v; },
		talentRank: (id) => (overrides.ranks ?? {})[id] ?? 0,
		shuffle: (items) => { flags.shuffled = [...items]; },
		spawnAwakeAllyRat: (cell) => { flags.rats.push({ ...cell }); },
		grantAdrenaline: (target, turns) => { flags.adrenaline.push({ target, turns }); },
		say: (key, params, level) => { said.push(`${level}:${key}${params ? JSON.stringify(params) : ''}`); },
		...overrides.ctx,
	};
	const result = useRatmogrifyFlow(ctx);
	return { result, ctx, said, flags, hero, creatures };
}
{
	const broke = ratmogrifyDrive({ armorCharge: 10 });
	assert.equal(broke.result, false, 'low charge refuses');
	assert.ok(broke.said.some((l) => l.includes('items.armor.classarmor.low_charge')), 'saying so');
	assert.equal(broke.flags.charge, 10, 'spending nothing');
	const mob = (extra) => ({ x: 3, y: 0, hp: 5, name: 'Gnoll', kind: 'gnoll', ...extra });
	const picked = ratmogrifyDrive({ creatures: [mob({ x: 5, y: 0 }), mob({})], heroBuffs: { invisibility: 3 } });
	assert.equal(picked.result, true, 'transforming');
	assert.equal(picked.creatures[1].ratmogrifiedTurns, 6, 'the nearer target for six turns');
	assert.equal(picked.creatures[0].ratmogrifiedTurns, undefined, 'leaving the farther one');
	assert.equal(picked.flags.charge, 50, 'spending the charge');
	assert.deepEqual(picked.hero.buffs, {}, 'dropping invisibility');
	assert.ok(picked.said.some((l) => l.includes('transmograt') && l.includes('Gnoll')), 'naming the target');
	const excluded = ratmogrifyDrive({
		creatures: [
			mob({ isAlly: true }), mob({ kind: 'rat', name: 'Rat' }), mob({ kind: 'boss', name: 'Boss' }),
			mob({ isNPC: true }), mob({ hp: 0 }), mob({ ratmogrifiedPermanent: true }),
		],
		bosses: ['boss'],
	});
	assert.equal(excluded.result, false, 'every exclusion leaves no target');
	assert.ok(excluded.said.some((l) => l.includes('cant_transform')), 'with no ratforcements either');
	const fresh = ratmogrifyDrive({ creatures: [mob({ ratmogrifiedTurns: 3 })], ranks: { ratlomacy: 1 } });
	assert.equal(fresh.result, true, 'recasting makes a friend');
	assert.equal(fresh.creatures[0].isAlly, true, 'an ally');
	assert.equal(fresh.creatures[0].ratmogrifiedPermanent, true, 'permanently');
	assert.equal(fresh.creatures[0].ratmogrifiedTurns, undefined, 'no longer counting down');
	assert.deepEqual(fresh.flags.adrenaline, [], 'rank 1 grants no adrenaline');
	const hyped = ratmogrifyDrive({ creatures: [mob({ ratmogrifiedTurns: 3 })], ranks: { ratlomacy: 3 } });
	assert.deepEqual(hyped.flags.adrenaline, [{ target: hyped.creatures[0], turns: 4 }], 'rank 3 grants 4 turns');
	const talentless = ratmogrifyDrive({ creatures: [mob({ ratmogrifiedTurns: 3 })] });
	assert.equal(talentless.result, false, 'no ratlomacy refuses the recast');
	assert.equal(talentless.flags.charge, 100, 'spending nothing');
	const self = ratmogrifyDrive({ ranks: { ratforcements: 2 } });
	assert.equal(self.result, true, 'self-casting with the talent');
	assert.deepEqual(self.flags.rats, [{ x: -1, y: -1 }, { x: 0, y: -1 }], 'two rats on the first free neighbours');
	assert.equal(self.flags.charge, 50, 'spending the charge');
}
// `trampleHighGrass`'s apply half plus `plantBloomingGrass` moved to
// `simulation/highGrass.ts` (the file-size refactor's thirty-third extraction,
// behavior-identical): driven headlessly on a 5x5 fake floor with scripted rolls -
// plain passthrough, huntress furrowing, the warrior clear with camouflage keep-max,
// the cursed-pair drop suppression, scripted seed/dew spawns with the exact plan
// odds, and all four bloom verdicts. (`natures_aid`'s shield and the berry schedule
// need a huntress past the furrow branch, which the plan never emits - live but
// unreachable through this flow, in Java's shape too, so no case here.)
const { applyHighGrassTrample, plantBloomingGrass } = require('./simulation/highGrass.js');
function grassDrive(overrides = {}) {
	const said = [];
	const flags = { charged: 0, shields: [], restitched: [], drops: [], probs: [], berries: overrides.berries ?? 0 };
	const chanceQueue = [...(overrides.chance ?? [])];
	const intQueue = [...(overrides.ints ?? [])];
	const store = new Map(Object.entries(overrides.terrain ?? {}).map(([k, v]) => [Number(k), v]));
	const W = 5, H = 5;
	const defaultTerrain = overrides.defaultTerrain ?? 1;
	const level = {
		width: W, height: H,
		get: (x, y) => store.get(y * W + x) ?? defaultTerrain,
		set: (x, y, v) => { store.set(y * W + x, v); },
		index: (x, y) => y * W + x,
	};
	const hero = { buffs: { ...(overrides.heroBuffs ?? {}) } };
	const ctx = {
		hero,
		heroClass: overrides.heroClass ?? 'warrior',
		talentRank: (id) => (overrides.ranks ?? {})[id] ?? 0,
		furrowedGrass: new Set(overrides.furrowed ?? []),
		level,
		highGrassTerrain: 7,
		grassTerrain: 8,
		naturalismLevel: overrides.naturalism ?? 0,
		grassFeeling: overrides.grassFeeling ?? false,
		lootRules: { seedChanceBase: 25, seedChancePerLevel: 4, dewChanceBase: 6, dewChanceLevelDivisor: 2 },
		chargeNaturalism: () => { flags.charged++; },
		camouflageDuration: overrides.camouflage ?? null,
		resolveCamouflageDuration: overrides.resolveCamouflageDuration,
		announceCamouflage: overrides.announceCamouflage,
		grantShield: (amount, cap) => { flags.shields.push([amount, cap]); },
		afterTerrainChange: (x, y) => { flags.restitched.push([x, y]); },
		depth: overrides.depth ?? 5,
		get natureBerriesDropped() { return flags.berries; },
		set natureBerriesDropped(v) { flags.berries = v; },
		rollChance: (p) => { flags.probs.push(p); return chanceQueue.shift() ?? false; },
		rollInt: (min, max) => intQueue.shift() ?? min,
		drawSeedClass: () => 'firebloom',
		spawnDrop: (kind, x, y, seedClass) => { flags.drops.push({ kind, x, y, seedClass }); },
		say: (key, level) => { said.push(`${level}:${key}`); },
		isBloomGround: (terrain) => terrain === 1 || terrain === 8,
		isPlanted: (cell) => (overrides.planted ?? []).includes(cell),
		...overrides.ctx,
	};
	return { ctx, said, flags, hero, store };
}
{
	const plain = grassDrive({ defaultTerrain: 1 });
	applyHighGrassTrample(plain.ctx, 2, 2);
	assert.equal(plain.flags.charged, 0, 'plain grass is not a trample');
	assert.deepEqual(plain.flags.drops, [], 'dropping nothing');
	assert.deepEqual(plain.flags.probs, [], 'rolling nothing');
	const furrow = grassDrive({ defaultTerrain: 7, heroClass: 'huntress' });
	applyHighGrassTrample(furrow.ctx, 2, 2);
	assert.ok(furrow.ctx.furrowedGrass.has(2 * 5 + 2), 'the furrow banks');
	assert.equal(furrow.store.get(2 * 5 + 2) ?? 7, 7, 'leaving the terrain up');
	assert.equal(furrow.flags.charged, 1, 'charging first');
	assert.deepEqual(furrow.flags.drops, [], 'with no loot rolls');
	const clear = grassDrive({ defaultTerrain: 7, heroBuffs: { invisibility: 2 }, camouflage: 5, chance: [false, false] });
	applyHighGrassTrample(clear.ctx, 2, 2);
	assert.equal(clear.store.get(2 * 5 + 2), 8, 'cleared to plain grass');
	assert.equal(clear.hero.buffs.invisibility, 5, 'camouflage keep-maxes');
	assert.ok(clear.said.some((l) => l.includes('port.log.camouflage')), 'announced');
	assert.deepEqual(clear.flags.restitched, [[2, 2]], 'restitched');
	assert.deepEqual(clear.flags.probs, [1 / 25, 1 / 6], 'the plan odds reach the rolls');
	const cloneBuffs = {};
	const cloneOrder = [];
	const cloneGrass = grassDrive({ defaultTerrain: 7, chance: [true, true], ctx: {
		hero: { buffs: cloneBuffs }, announceCamouflage: false,
		resolveCamouflageDuration: () => { cloneOrder.push('glyphLevel'); return 6; },
		spawnDrop: () => { cloneOrder.push('loot'); },
	} });
	applyHighGrassTrample(cloneGrass.ctx, 2, 2);
	assert.deepEqual(cloneOrder, ['loot', 'loot', 'glyphLevel'], 'Java resolves the clone glyph after seed and dew rolls');
	assert.equal(cloneBuffs.invisibility, 6, 'Camouflage prolongs the clone rather than the hero');
	assert.ok(!cloneGrass.said.some((line) => line.includes('port.log.camouflage')), 'clone Camouflage stays silent to the player');
	const cursed = grassDrive({ defaultTerrain: 7, naturalism: -1, chance: [true, true] });
	applyHighGrassTrample(cursed.ctx, 2, 2);
	assert.equal(cursed.store.get(2 * 5 + 2), 8, 'still clearing');
	assert.deepEqual(cursed.flags.drops, [], 'but suppressing both drops');
	assert.deepEqual(cursed.flags.probs, [], 'without rolling at all');
	const loot = grassDrive({ defaultTerrain: 7, chance: [true, true] });
	applyHighGrassTrample(loot.ctx, 2, 2);
	assert.deepEqual(loot.flags.drops, [
		{ kind: 'seed', x: 2, y: 2, seedClass: 'firebloom' },
		{ kind: 'dewdrop', x: 2, y: 2, seedClass: undefined },
	], 'seed then dew, in Java order');
	const bloom = grassDrive({ defaultTerrain: 1 });
	assert.equal(plantBloomingGrass(bloom.ctx, 2, 2), true, 'floor blooms');
	assert.equal(bloom.store.get(2 * 5 + 2), 7, 'to high grass');
	assert.deepEqual(bloom.flags.restitched, [[2, 2]], 'restitched like a trample');
	assert.equal(plantBloomingGrass(bloom.ctx, 9, 9), false, 'out of bounds refuses');
	assert.equal(plantBloomingGrass(grassDrive({ defaultTerrain: 9 }).ctx, 2, 2), false, 'non-ground refuses');
	assert.equal(plantBloomingGrass(grassDrive({ defaultTerrain: 1, planted: [2 * 5 + 2] }).ctx, 2, 2), false, 'a grown plant holds its cell');
}
// `afterMonsterTurn`'s buff ticks moved to `simulation/buffs.ts` (the file-size
// refactor's thirty-fourth extraction, behavior-identical): the death-mark tick and
// the time-bubble spend stay scene-side. Driven headlessly - rat countdown and
// expiry, monk focus attach with its cooldown, and haste expiry restoring speed.
const { tickMonsterTurnEnd } = require('./simulation/buffs.js');
{
	const focused = [];
	const tick = (monster) => tickMonsterTurnEnd(monster, (m) => { focused.push(m); });
	const rat = { kind: 'rat', buffs: {}, ratmogrifiedTurns: 2, speed: 1 };
	tick(rat);
	assert.equal(rat.ratmogrifiedTurns, 1, 'the rat clock ticks');
	tick(rat);
	assert.equal(rat.ratmogrifiedTurns, undefined, 'expiring at zero');
	const perm = { kind: 'rat', buffs: {}, ratmogrifiedTurns: 4, ratmogrifiedPermanent: true, speed: 1 };
	tick(perm);
	assert.equal(perm.ratmogrifiedTurns, 4, 'permanent allies never count down');
	const monk = { kind: 'monk', buffs: {}, seesHero: true, speed: 1 };
	tick(monk);
	assert.equal(monk.focusCooldown, -1, 'the cooldown loses the turn');
	assert.deepEqual(focused, [monk], 'a hunting monk focuses');
	const calm = { kind: 'senior', buffs: { focus: 5 }, seesHero: true, focusCooldown: 0, speed: 1 };
	tick(calm);
	assert.equal(calm.focusCooldown, -1, 'cooldown ticks regardless');
	assert.equal(focused.length, 1, 'an already-focused senior gains nothing');
	const blind = { kind: 'monk', buffs: {}, seesHero: false, speed: 1 };
	tick(blind);
	assert.equal(focused.length, 1, 'an unseeing monk gains nothing');
	const hasted = { kind: 'bat', buffs: {}, hasteTurns: 1, hasteBaseSpeed: 2, speed: 3 };
	tick(hasted);
	assert.equal(hasted.speed, 2, 'haste expiry restores base speed');
	assert.equal(hasted.hasteTurns, undefined, 'clearing the clock');
	assert.equal(hasted.hasteBaseSpeed, undefined, 'and its base');
	const hasting = { kind: 'bat', buffs: {}, hasteTurns: 3, hasteBaseSpeed: 2, speed: 3 };
	tick(hasting);
	assert.equal(hasting.hasteTurns, 2, 'ticking otherwise');
	assert.equal(hasting.speed, 3, 'keeping the haste speed');
}
// `nearestVisibleEnemy` moved to `simulation/targeting.ts` (the file-size refactor's
// thirty-fifth extraction, behavior-identical): driven headlessly with scripted
// geometry - hero/npc/blind/range exclusions and nearest-wins ordering.
const { nearestVisibleEnemy } = require('./simulation/targeting.js');
{
	const hero = { x: 0, y: 0 };
	const geo = {
		canTarget: (level, origin, target, { range }) =>
			Math.max(Math.abs(target.x - origin.x), Math.abs(target.y - origin.y)) <= range,
		chebyshevDistance: (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)),
	};
	const seen = (x, y) => !(x === 9 && y === 9);
	const mob = (extra) => ({ hp: 5, ...extra });
	const pick = (creatures, range = 6) => nearestVisibleEnemy(null, hero, creatures, seen, range, geo);
	assert.equal(pick([]), null, 'empty floor, no target');
	assert.equal(pick([mob({ x: 2, y: 0, isHero: true })]), null, 'never the hero');
	assert.equal(pick([mob({ x: 2, y: 0, isNPC: true })]), null, 'never an npc');
	assert.equal(pick([mob({ x: 9, y: 9 })]), null, 'never the unseen');
	assert.equal(pick([mob({ x: 7, y: 0 })]), null, 'never out of range');
	const far = mob({ x: 4, y: 0 });
	const near = mob({ x: 1, y: 1 });
	assert.equal(pick([far, near]), near, 'nearest wins regardless of order');
	assert.equal(pick([far], 3), null, 'range gates the farther one');
}
// `aggressionTarget` moved to `simulation/targeting.ts` (the file-size refactor's
// thirty-sixth extraction, behavior-identical): driven headlessly with scripted
// geometry - seeker/npc/dead/unbuffed/range exclusions, enemy and ally carriers
// included, nearest-wins ordering.
const { aggressionTarget } = require('./simulation/targeting.js');
{
	const monster = { x: 0, y: 0 };
	const geo = {
		canTarget: (level, origin, target, { range }) =>
			Math.max(Math.abs(target.x - origin.x), Math.abs(target.y - origin.y)) <= range,
		chebyshevDistance: (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)),
	};
	const carrier = (extra) => ({ hp: 5, buffs: { aggression: 10 }, ...extra });
	const seek = (creatures) => aggressionTarget(null, monster, creatures, geo);
	assert.equal(seek([]), null, 'empty floor, no target');
	assert.equal(seek([monster]), null, 'never the seeker itself');
	assert.equal(seek([carrier({ isNPC: true, x: 1, y: 0 })]), null, 'never an npc');
	assert.equal(seek([carrier({ hp: 0, x: 1, y: 0 })]), null, 'never the dead');
	assert.equal(seek([{ hp: 5, buffs: {}, x: 1, y: 0 }]), null, 'never the unbuffed');
	assert.equal(seek([carrier({ x: 9, y: 0 })]), null, 'never out of range');
	const farCarrier = carrier({ x: 4, y: 0 });
	const nearCarrier = carrier({ x: 1, y: 1, isAlly: true });
	assert.equal(seek([farCarrier]), farCarrier, 'enemy carriers count');
	assert.equal(seek([nearCarrier]), nearCarrier, 'ally carriers count too');
	assert.equal(seek([farCarrier, nearCarrier]), nearCarrier, 'nearest wins regardless of order');
}
// `amokTarget` moved to `simulation/targeting.ts` (the file-size refactor's
// fortieth extraction, behavior-identical): driven headlessly with scripted
// geometry - self/npc/dead/far exclusions, no line-of-sight gate (an unseen
// neighbour counts, unlike the visible-enemy query), nearest-wins ordering.
const { amokTarget } = require('./simulation/targeting.js');
{
	const monster = { x: 0, y: 0 };
	const geo = {
		chebyshevDistance: (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)),
	};
	const folk = (extra) => ({ hp: 5, ...extra });
	const hunt = (creatures) => amokTarget(monster, creatures, geo);
	assert.equal(hunt([]), null, 'empty floor, no target');
	assert.equal(hunt([monster]), null, 'never the seeker itself');
	assert.equal(hunt([folk({ x: 1, y: 0, isNPC: true })]), null, 'never an npc');
	assert.equal(hunt([folk({ x: 1, y: 0, hp: 0 })]), null, 'never the dead');
	assert.equal(hunt([folk({ x: 9, y: 0 })]), null, 'never beyond eight');
	const farFolk = folk({ x: 8, y: 0 });
	const nearFolk = folk({ x: 1, y: 1, isAlly: true });
	assert.equal(hunt([farFolk]), farFolk, 'edge of range counts');
	assert.equal(hunt([nearFolk]), nearFolk, 'allies count too');
	assert.equal(hunt([farFolk, nearFolk]), nearFolk, 'nearest wins regardless of order');
}
// `beeTarget` moved to `simulation/targeting.ts` (the file-size refactor's
// forty-first extraction, behavior-identical): driven headlessly with scripted
// geometry - holder-first at any range, nearest mob near the pot, hero near the
// pot, and the fall-through when a recorded holder is gone.
const { beeTarget } = require('./simulation/targeting.js');
{
	const geo = {
		chebyshevDistance: (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)),
	};
	const hero = { id: 'hero-1', x: 0, y: 0, hp: 20, buffs: {} };
	const mob = { id: 'mob-1', x: 5, y: 5, hp: 10, buffs: {} };
	const folk = [hero, mob];
	const beeAt = (extra) => ({ id: 'bee-1', x: 5, y: 6, hp: 1, ...extra });
	assert.equal(beeTarget(beeAt({ potHolderId: 'hero-1', potPos: { x: 5, y: 5 } }), hero, folk, geo), hero, 'living hero holder first');
	const deadHero = { ...hero, hp: 0 };
	assert.equal(beeTarget(beeAt({ potHolderId: 'hero-1', potPos: { x: 5, y: 5 } }), deadHero, [deadHero, mob], geo), mob, 'dead hero holder falls through to the pot mob');
	assert.equal(beeTarget(beeAt({ potHolderId: 'mob-1', potPos: { x: 0, y: 0 } }), hero, folk, geo), mob, 'mob holder at any range');
	assert.equal(beeTarget(beeAt({ potHolderId: 'gone', potPos: { x: 5, y: 5 } }), hero, folk, geo), mob, 'gone holder falls through to the pot mob');
	assert.equal(beeTarget(beeAt({ potPos: { x: 5, y: 5 } }), hero, folk, geo), mob, 'nearest mob near the pot');
	assert.equal(beeTarget(beeAt({ potPos: { x: 0, y: 0 } }), hero, folk, geo), hero, 'hero near the pot when no mob is');
	assert.equal(beeTarget(beeAt({ potPos: { x: 9, y: 9 } }), hero, folk, geo), null, 'nothing near a far pot');
	assert.equal(beeTarget(beeAt({}), hero, folk, geo), null, 'no pot and no holder, no target');
	// `Char.isInvulnerable()` (`Char.java`'s base override, tag `v3.3.8`): the ground-pot
	// search skips an invulnerable candidate; the pot-holder branch has no such check in
	// Java (`Actor.findById(potHolder)` is unconditional), so an invulnerable holder still
	// wins outright.
	const invulnMob = { ...mob, buffs: { invulnerability: 3 } };
	assert.equal(beeTarget(beeAt({ potPos: { x: 5, y: 5 } }), hero, [hero, invulnMob], geo), null,
		'an invulnerable mob is skipped in the ground-pot search, leaving nothing near it');
	const frozenHero = { ...hero, buffs: { spectatorFreeze: 3 } };
	assert.equal(beeTarget(beeAt({ potPos: { x: 0, y: 0 } }), frozenHero, [frozenHero, { ...mob, x: 9, y: 9 }], geo), null,
		'a spectator-frozen hero is skipped in the ground-pot hero fallback too');
	assert.equal(beeTarget(beeAt({ potHolderId: 'mob-1', potPos: { x: 0, y: 0 } }), hero, [hero, invulnMob], geo), invulnMob,
		'the pot-holder branch has no isInvulnerable check in Java, so an invulnerable holder still wins');
}
// `fleeStep` moved to `simulation/wandering.ts` (the file-size refactor's
// forty-second extraction, behavior-identical, shared by `stepAway` and
// `fleeCrystalMimic`): driven headlessly with scripted terrain and occupants -
// farthest open neighbour wins, occupied/better-or-equal refused, boxed-in
// stays put.
const { fleeStep } = require('./simulation/wandering.js');
{
	const chebyshev = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
	const offsets = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
	const heroAt = { x: 0, y: 0 };
	const ctxWith = (open, occupied, chasm = []) => ({
		passable: (x, y) => open.some(([ox, oy]) => ox === x && oy === y),
		creatureAt: (x, y) => (occupied.some(([ox, oy]) => ox === x && oy === y) ? {} : null),
		neighbourOffsets: offsets,
		chebyshev,
		hero: heroAt,
		isChasm: (x, y) => chasm.some(([cx, cy]) => cx === x && cy === y),
	});
	assert.deepEqual(fleeStep({ x: 2, y: 2 }, ctxWith([[3, 3], [1, 2]], [])), { x: 3, y: 3 }, 'farthest open neighbour wins, nearer-or-equal refused');
	assert.deepEqual(fleeStep({ x: 2, y: 2 }, ctxWith([[3, 3], [2, 3]], [[3, 3]])), { x: 2, y: 3 }, 'occupied best falls to the next');
	assert.equal(fleeStep({ x: 2, y: 2 }, ctxWith([], [])), null, 'boxed-in stays put');
	assert.equal(fleeStep({ x: 2, y: 2 }, ctxWith([[1, 1]], [])), null, 'nearer-only stays put');
	// `Dungeon.flee`'s own passable map excludes chasm cells (tag `v3.3.8`) -
	// a chasm candidate must be skipped exactly like an occupied one, fixed 2026-09-21.
	assert.deepEqual(fleeStep({ x: 2, y: 2 }, ctxWith([[3, 3], [2, 3]], [], [[3, 3]])), { x: 2, y: 3 },
		'a chasm best falls to the next, like an occupied one');
	assert.equal(fleeStep({ x: 2, y: 2 }, ctxWith([[3, 3]], [], [[3, 3]])), null,
		'chasm-only stays put, matching the boxed-in case');
}
// `nearestFreeCell` moved to `simulation/wandering.ts` (the file-size refactor's
// forty-fourth extraction, behavior-identical, shared by the guardian and Yog
// summon placements): driven headlessly with scripted terrain - nearest-to-hero
// wins, center admitted or not per caller, chasm/occupied/outside refusals,
// undefined when nothing is free.
const { nearestFreeCell } = require('./simulation/wandering.js');
{
	const chebyshev = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
	const offsets = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
	const cellCtx = (open, chasms, occupied) => ({
		passable: (x, y) => open.some(([ox, oy]) => ox === x && oy === y),
		creatureAt: (x, y) => (occupied.some(([ox, oy]) => ox === x && oy === y) ? {} : null),
		neighbourOffsets: offsets,
		chebyshev,
		hero: { x: 0, y: 0 },
		inside: (x, y) => x >= 0 && y >= 0 && x < 5 && y < 5,
		isChasm: (x, y) => chasms.some(([ox, oy]) => ox === x && oy === y),
	});
	assert.deepEqual(nearestFreeCell({ x: 2, y: 2 }, false, cellCtx([[3, 3], [1, 2]], [], [])), { x: 1, y: 2 }, 'nearest-to-hero neighbour wins');
	assert.deepEqual(nearestFreeCell({ x: 2, y: 2 }, true, cellCtx([[2, 2]], [], [])), { x: 2, y: 2 }, 'admitted center taken when free');
	assert.deepEqual(nearestFreeCell({ x: 2, y: 2 }, false, cellCtx([[2, 2]], [], [])), undefined, 'excluded center alone is nothing free');
	assert.deepEqual(nearestFreeCell({ x: 2, y: 2 }, false, cellCtx([[3, 3], [2, 3]], [[3, 3]], [])), { x: 2, y: 3 }, 'chasm skipped for the next');
	assert.deepEqual(nearestFreeCell({ x: 2, y: 2 }, false, cellCtx([[3, 3], [2, 3]], [], [[2, 3]])), { x: 3, y: 3 }, 'occupied skipped for the next');
	assert.equal(nearestFreeCell({ x: 2, y: 2 }, false, cellCtx([], [], [])), undefined, 'undefined when nothing is free');
	assert.equal(nearestFreeCell({ x: 0, y: 0 }, false, cellCtx([[-1, -1]], [], [])), undefined, 'outside cells refused');
}
// `findEnemyAlly` moved to `simulation/targeting.ts` (the file-size refactor's
// forty-third extraction, behavior-identical): driven headlessly with scripted
// sight and smoke - allies only, sheep/dead/unseen/smoked exclusions,
// nearest-wins ordering.
const { findEnemyAlly } = require('./simulation/targeting.js');
{
	const monster = { x: 0, y: 0 };
	const geo = {
		chebyshevDistance: (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)),
	};
	const seen = new Set(['1,0', '2,0', '3,0', '1,1']);
	const smoked = new Set(['3,0']);
	const ally = (extra) => ({ hp: 5, isAlly: true, ...extra });
	const stalk = (creatures) => findEnemyAlly(monster, creatures, (x, y) => seen.has(`${x},${y}`),
		(fx, fy, tx, ty) => smoked.has(`${tx},${ty}`), geo);
	assert.equal(stalk([]), null, 'empty floor, no target');
	const near = ally({ x: 1, y: 0 });
	const far = ally({ x: 2, y: 0 });
	assert.equal(stalk([far, near]), near, 'nearest wins regardless of order');
	assert.equal(stalk([{ hp: 5, x: 1, y: 0 }]), null, 'never a non-ally');
	assert.equal(stalk([ally({ x: 1, y: 0, allyKind: 'sheep' })]), null, 'never a sheep');
	assert.equal(stalk([ally({ x: 1, y: 0, hp: 0 })]), null, 'never the dead');
	assert.equal(stalk([ally({ x: 9, y: 9 })]), null, 'never the unseen');
	assert.equal(stalk([ally({ x: 3, y: 0 })]), null, 'never through smoke');
	const side = ally({ x: 1, y: 1 });
	assert.equal(stalk([side]), side, 'off-axis sight counts');
}
// `emitToxicGasVents` moved to `simulation/environmentalBlobs.ts` (the file-size
// refactor's thirty-seventh extraction, behavior-identical): driven headlessly with
// scripted terrain and gas - non-trap/outside cells skipped, re-seed while local
// gas is at most 9x, refusal above that, always when the floor is gas-free.
const { emitToxicGasVents } = require('./simulation/environmentalBlobs.js');
{
	const TRAP_TERRAIN = 7;
	const seeded = [];
	const gas = new Map();
	const ctx = (vents, total) => ({
		vents,
		width: 4,
		inside: (x, y) => x >= 0 && y >= 0 && x < 4 && y < 4,
		terrainAt: (x, y) => (x === 3 && y === 3 ? 1 : TRAP_TERRAIN),
		trapTerrain: TRAP_TERRAIN,
		gasTotal: () => total,
		gasAmountAt: (x, y) => gas.get(x + y * 4) ?? 0,
		seedGas: (x, y, volume) => seeded.push([x, y, volume]),
	});
	emitToxicGasVents(ctx(new Map([[0, 12]]), 5));
	assert.deepEqual(seeded, [[0, 0, 12]], 're-seeds a trap vent while under 9x');
	seeded.length = 0;
	gas.set(0, 200);
	emitToxicGasVents(ctx(new Map([[0, 12]]), 5));
	assert.deepEqual(seeded, [], 'refuses once local gas exceeds 9x');
	gas.set(0, 200);
	emitToxicGasVents(ctx(new Map([[0, 12]]), 0));
	assert.deepEqual(seeded, [[0, 0, 12]], 're-seeds on a gas-free floor regardless');
	seeded.length = 0;
	emitToxicGasVents(ctx(new Map([[15, 12], [16, 12]]), 5));
	assert.deepEqual(seeded, [], 'skips non-trap terrain and outside cells');
}
// The wandering-decision trio moved to `simulation/wandering.ts` (the file-size
// refactor's thirty-eighth extraction, behavior-identical): driven headlessly with
// scripted terrain, occupants and pick - blocked-set membership, patrol-target
// validity, and the destination roll.
const { wanderBlocked, isPatrolTargetValid, randomPatrolDestination } = require('./simulation/wandering.js');
{
	const W = 4, H = 4;
	const waterAt = (x, y) => x === 1 && y === 1;
	const hero = { x: 0, y: 0 };
	const monster = { x: 2, y: 3, kind: 'rat' };
	const other = { x: 3, y: 0 };
	const extraCells = new Set();
	const ctx = {
		width: W, height: H, cellCount: W * H,
		passable: (x, y) => !(x === 3 && y === 3),
		inside: (x, y) => x >= 0 && y >= 0 && x < W && y < H,
		terrainAt: (x, y) => (waterAt(x, y) ? 9 : 1),
		terrainAtCell: (cell) => (waterAt(cell % W, Math.floor(cell / W)) ? 9 : 1),
		waterTerrain: 9,
		cellIndex: (x, y) => x + y * W,
		isChasm: (x, y) => x === 2 && y === 2,
		creatureAt: (x, y) => [hero, monster, other].find((c) => c.x === x && c.y === y) ?? null,
		creatures: [hero, monster, other],
		hero,
		blockExtraInto: (blocked) => { for (const cell of extraCells) blocked.add(cell); },
		pickElement: (candidates) => candidates[0],
	};
	const roam = wanderBlocked(monster, false, ctx);
	assert.ok(!roam.has(2 + 3 * W), 'never blocks the seeker itself');
	assert.ok(roam.has(3 + 0 * W), 'blocks other creatures');
	assert.ok(!roam.has(0), 'patrol steps keep the hero steppable');
	assert.ok(wanderBlocked(monster, true, ctx).has(0), 'pursuit blocks the hero cell too');
	extraCells.add(5);
	assert.ok(wanderBlocked(monster, false, ctx).has(5), 'folds the extra-fire set in');
	extraCells.clear();
	const fish = { x: 1, y: 1, kind: 'piranha' };
	const pond = wanderBlocked(fish, false, { ...ctx, creatures: [hero, fish] });
	assert.ok(!pond.has(1 + 1 * W), 'water stays open to piranhas');
	assert.ok(pond.has(2 + 2 * W), 'dry cells close to piranhas');
	assert.equal(isPatrolTargetValid({ x: 1, y: 0 }, false, ctx), true, 'open floor stays valid');
	assert.equal(isPatrolTargetValid({ x: 3, y: 3 }, false, ctx), false, 'impassable refused');
	assert.equal(isPatrolTargetValid({ x: 2, y: 2 }, false, ctx), false, 'chasm refused');
	assert.equal(isPatrolTargetValid({ x: 3, y: 0 }, false, ctx), false, 'occupied refused');
	assert.equal(isPatrolTargetValid({ x: 9, y: 9 }, false, ctx), false, 'outside refused');
	assert.equal(isPatrolTargetValid({ x: 1, y: 0 }, true, ctx), false, 'dry cells refused to piranhas');
	assert.equal(isPatrolTargetValid({ x: 1, y: 1 }, true, ctx), true, 'water accepted to piranhas');
	assert.deepEqual(randomPatrolDestination(false, ctx), { x: 1, y: 1 }, 'rolls the scripted candidate');
	assert.equal(randomPatrolDestination(false, { ...ctx, passable: () => false }), undefined, 'no candidate stays undefined');
}
	const { weaponSTRReq, armorSTRReq, missileSTRReq, canSurpriseAttack } = require('./items/strReq.js');
	// `Weapon.STRReq`/`Armor.STRReq`/`MissileWeapon.STRReq` (tags `v2.1.4`/`v3.3.8`):
	// `(8 + tier*2) - (int)(sqrt(8*lvl+1)-1)/2`, decreasing at +1/+3/+6/+10.
	assert.equal(weaponSTRReq(1, 0), 10);
	assert.equal(weaponSTRReq(1, 1), 9);
	assert.equal(weaponSTRReq(1, 2), 9);
	assert.equal(weaponSTRReq(1, 3), 8);
	assert.equal(weaponSTRReq(1, 6), 7);
	// `Hero.canSurpriseAttack()` (tag `v3.3.8`): thrown and unarmed always qualify,
	// a swung weapon needs the STR and a non-flail class.
	assert.equal(canSurpriseAttack({ thrown: true, unarmed: false, flail: true, heroStr: 1, weaponTier: 5, weaponLevel: 0 }), true, 'a thrown dart reads the missile, never the melee flail');
	assert.equal(canSurpriseAttack({ thrown: false, unarmed: true, flail: false, heroStr: 1, weaponTier: 1, weaponLevel: 0 }), true);
	assert.equal(canSurpriseAttack({ thrown: false, unarmed: false, flail: false, heroStr: 10, weaponTier: 1, weaponLevel: 0 }), true, '10 STR meets a tier-1 req of exactly 10');
	assert.equal(canSurpriseAttack({ thrown: false, unarmed: false, flail: false, heroStr: 9, weaponTier: 1, weaponLevel: 0 }), false, '9 STR misses it');
	assert.equal(canSurpriseAttack({ thrown: false, unarmed: false, flail: true, heroStr: 30, weaponTier: 1, weaponLevel: 0 }), false, 'a flail never surprises');
	assert.equal(canSurpriseAttack({ thrown: false, unarmed: false, flail: false, heroStr: 17, weaponTier: 5, weaponLevel: 0 }), false, '17 STR misses a tier-5 req of 18');
	assert.equal(canSurpriseAttack({ thrown: false, unarmed: false, flail: false, heroStr: 18, weaponTier: 5, weaponLevel: 0 }), true);
	assert.equal(weaponSTRReq(1, 10), 6);
	assert.equal(weaponSTRReq(5, 0), 18);
	assert.equal(weaponSTRReq(5, 12), 14);
	assert.equal(weaponSTRReq(1, -3), 10, 'negative levels clamp to 0');
	assert.equal(armorSTRReq(1, 0), 10);
	assert.equal(armorSTRReq(2, 6), 9);
	assert.equal(missileSTRReq(1, 0), 9, 'missiles need 1 less STR than their tier');
	assert.equal(missileSTRReq(3, 6), 10);
	// The stats line names Java's real info keys; the wording itself is the catalogue's
	// job (`npm run i18n:verify`), so this pins the key set the stats line uses, not
	// the sentences.
	//**Correction, 2026-09-19**: an earlier pass here (commit fca31cf) pinned
	//`missileweapon.stats_known` on the premise that tag v3.3.8's real `MissileWeapon.info()`
	//splits known/unknown - true of that tag, but not of the checkout `tools/i18n-extract.mjs`
	//actually regenerates the catalogue from (a live, divergent branch that still carries the
	//older unified `stats` key; see that tool's own header comment). The test file's change
	//landed without displayName.ts's matching change, and without confirming the catalogue
	//would ever carry `stats_known` at all - so this assertion has failed unconditionally since
	//that commit. Restored to the key both displayName.ts and the current catalogue actually
	//agree on; see PORT_COVERAGE.md's levelgen section for why blindly regenerating from
	//v3.3.8 to chase `stats_known` is not safe (it regresses unrelated levelgen parity).
	for (const key of ['items.weapon.melee.meleeweapon.stats_known', 'items.armor.armor.curr_absorb', 'items.weapon.missiles.missileweapon.stats', 'items.weapon.weapon.too_heavy', 'items.weapon.weapon.excess_str', 'items.armor.armor.too_heavy']) {
		assert.ok(readFileSync(join(root, 'src/items/displayName.ts'), 'utf8').includes(`'${key}'`), `stats line uses ${key}`);
		assert.ok(readFileSync(join(root, 'src/generated/spdMessages.ts'), 'utf8').includes(`"${key}"`), `${key} exists in the catalogue`);
	}
	// `examineTile`'s decision body moved to `ui/examineText.ts` (`examineTileOutcome`)
	// in the dungeonScene file-size refactor - the scene only precomputes the arena/city
	// key answers and performs the outcome, so the branch table is pinned here instead
	// of live. The harness `t()` stub echoes keys, so these assert key selection, not
	// wording; `npm run i18n:verify` owns the catalogue side.
	compile(join(root, 'src/spdRng.ts'), 'spdRng.js');
	compile(join(root, 'src/items/generator.ts'), 'items/generator.js');
	compile(join(root, 'src/items/shopItems.ts'), 'items/shopItems.js');
	compile(join(root, 'src/spdLevelGen/room.ts'), 'spdLevelGen/room.js');
	compile(join(root, 'src/spdLevelGen/paintLevel.ts'), 'spdLevelGen/paintLevel.js');
	compile(join(root, 'src/spdLevelGen/customTilemapLayer.ts'), 'spdLevelGen/customTilemapLayer.js');
	compile(join(root, 'src/spdLevelGen/ritualMarkerVisuals.ts'), 'spdLevelGen/ritualMarkerVisuals.js');
	compile(join(root, 'src/ui/examineText.ts'), 'ui/examineText.js');
	compile(join(root, 'src/items/plantText.ts'), 'items/plantText.js');
	const { examineTileOutcome, examineRegionDecoName, examineRegionDecoDesc } = require('./ui/examineText.js');
	const { Terrain: javaTerrain } = require('./spdLevelGen/paintLevel.js');
	const { RITUAL_MARKER_NAME_KEY: ritualName, RITUAL_MARKER_DESC_KEY: ritualDesc } = require('./spdLevelGen/ritualMarkerVisuals.js');
	const { WALL: wallTile, WATER: waterTile, DOOR_CLOSED: shutDoorTile, GRASS: grassTile } = require('./dungeonConstants.js');
	const examineBase = {
		region: 'sewers', raw: undefined, inRitualMarker: false,
		arenaName: undefined, arenaDesc: undefined, cityName: undefined, cityDesc: undefined,
		atStairs: false, coarse: 99, isCrystalDoor: false,
	};
	assert.equal(examineTileOutcome({ ...examineBase, atStairs: true }).text, 'levels.level.exit_name. levels.level.exit_desc', 'stairs answer the exit name');
	assert.equal(examineTileOutcome({ ...examineBase, coarse: wallTile }).text, 'levels.level.wall_name', 'a wall names no description');
	assert.equal(examineTileOutcome({ ...examineBase, region: 'halls', coarse: waterTile }).text, 'levels.hallslevel.water_name. levels.hallslevel.water_desc', 'halls water uses its own override');
	assert.equal(examineTileOutcome({ ...examineBase, coarse: shutDoorTile }).text, 'levels.level.locked_door_name. levels.level.locked_door_desc', 'a shut door reads locked');
	assert.equal(examineTileOutcome({ ...examineBase, coarse: shutDoorTile, isCrystalDoor: true }).text, 'levels.level.crystal_door_name. levels.level.crystal_door_desc', 'a crystal door names itself');
	assert.equal(examineTileOutcome({ ...examineBase, coarse: grassTile }).text, 'levels.level.grass_name', 'sewers grass keeps the base name');
	assert.equal(examineTileOutcome({ ...examineBase, coarse: 99 }).text, 'levels.level.floor_name', 'an unknown coarse kind falls back to floor');
	assert.equal(examineTileOutcome({ ...examineBase, raw: javaTerrain.ENTRANCE }).text, 'levels.level.entrace_name. levels.level.entrance_desc', 'raw ported terrain wins over the coarse kind');
	assert.equal(examineTileOutcome({ ...examineBase, raw: javaTerrain.ALCHEMY }).kind, 'alchemy', 'the pot opens recipes instead of saying a line');
	assert.equal(examineTileOutcome({ ...examineBase, raw: javaTerrain.WELL }).text, 'levels.level.well_name', 'a well names no description');
	assert.equal(examineTileOutcome({ ...examineBase, inRitualMarker: true }).text, `${ritualName}. ${ritualDesc}`, 'the ritual marker answers before the terrain');
	assert.equal(examineTileOutcome({ ...examineBase, arenaName: 'a.b', arenaDesc: 'a.c' }).text, 'a.b. a.c', 'arena visuals answer before the terrain');
	assert.equal(examineTileOutcome({ ...examineBase, arenaName: 'a.b' }).text, 'a.b', 'an arena name without a desc says just the name');
	assert.equal(examineTileOutcome({ ...examineBase, cityName: 'c.d', cityDesc: 'c.e' }).text, 'c.d. c.e', 'city ground visuals compose name and desc');
	assert.equal(examineTileOutcome({ ...examineBase, cityDesc: '' }).text, 'levels.level.floor_name', 'the empty-desc suppression says the floor name');
	assert.equal(examineTileOutcome({ ...examineBase, cityName: undefined, cityDesc: 'c.e' }).text, 'levels.level.floor_name', 'an undescribed city cell without suppression falls through to the coarse kind');
	// R113 half 2: `Plant.desc()`/`Seed.info()` and their `warden_desc` halves live in
	// `items/plantText.ts` (scene-free, so pinned live here - the harness `t()` stub echoes
	// keys with substituted values in brackets, as the sell-label comment above notes).
	const { normalizePlantKindName, plantName, plantDesc, seedInfoBody } = require('./items/plantText.js');
	assert.equal(normalizePlantKindName('Firebloom'), 'firebloom', 'a minted seed class normalizes to its plant kind');
	assert.equal(normalizePlantKindName('plants.firebloom$seed'), 'firebloom', 'the inner-class seed suffix strips');
	assert.equal(normalizePlantKindName('blandfruit'), undefined, 'the bush is not a seed kind');
	assert.equal(plantName('firebloom'), 'plants.firebloom.name', 'the plant names itself');
	assert.equal(plantDesc('firebloom', false), 'plants.firebloom.desc', 'a plain plant description');
	assert.equal(plantDesc('firebloom', true), 'plants.firebloom.desc\n\nplants.firebloom.warden_desc', 'a Warden gains the extra paragraph');
	assert.equal(seedInfoBody('firebloom', false), 'plants.plant$seed.info[plants.firebloom.desc]', 'seed info wraps the plant desc');
	assert.equal(seedInfoBody('firebloom', true), 'plants.plant$seed.info[plants.firebloom.desc\n\nplants.firebloom.warden_desc]', 'seed info carries the warden paragraph too');
	assert.equal(examineTileOutcome({ ...examineBase, plantKind: 'firebloom', isWarden: false }).text, 'plants.firebloom.name. plants.firebloom.desc', 'a growing plant answers as itself');
	assert.equal(examineTileOutcome({ ...examineBase, plantKind: 'firebloom', isWarden: true }).text, 'plants.firebloom.name. plants.firebloom.desc\n\nplants.firebloom.warden_desc', 'a Warden reads the extra paragraph on the tile');
	assert.equal(examineTileOutcome({ ...examineBase, plantKind: 'firebloom', isWarden: false, atStairs: true }).text, 'plants.firebloom.name. plants.firebloom.desc', 'the plant beats the stairs terrain');
	assert.equal(examineTileOutcome({ ...examineBase, plantKind: 'blandfruitbush', isWarden: false, coarse: grassTile }).text, 'levels.level.grass_name', 'a kind with no warden text falls through to the terrain');
	// R010: region decorations answer with their own name/desc (each region level's
	// tileName/tileDesc) - only prison splits REGION_DECO_ALT into its own keys.
	assert.equal(examineRegionDecoName('sewers', false), 'levels.sewerlevel.region_deco_name', 'a sewer barrel names itself');
	assert.equal(examineRegionDecoDesc('prison', true), 'levels.prisonlevel.region_deco_alt_desc', 'prison splits the hanging cage');
	assert.equal(examineRegionDecoName('prison', false), 'levels.prisonlevel.region_deco_name', '...from the standing cage');
	assert.equal(examineRegionDecoName('halls', true), 'levels.hallslevel.region_deco_name', 'other regions share one name for both tiles');
	assert.equal(examineTileOutcome({ ...examineBase, raw: javaTerrain.REGION_DECO }).text, 'levels.sewerlevel.region_deco_name. levels.sewerlevel.region_deco_desc', 'a sewer barrel reads as itself');
	assert.equal(examineTileOutcome({ ...examineBase, region: 'prison', raw: javaTerrain.REGION_DECO_ALT }).text, 'levels.prisonlevel.region_deco_alt_name. levels.prisonlevel.region_deco_alt_desc', 'a hanging cage reads as itself');
	assert.equal(examineTileOutcome({ ...examineBase, region: 'caves', raw: javaTerrain.REGION_DECO, coarse: wallTile }).text, 'levels.caveslevel.region_deco_name. levels.caveslevel.region_deco_desc', 'deco beats the wall fallback');
	// `itemDescription` itself is too heavy for this sandbox (catalog/missiles/alchemy
	// imports), so its seed routing and the scene's warden flag are pinned by source, the
	// pattern the displayName key pin above already uses.
	const displayNameSource = readFileSync(join(root, 'src/items/displayName.ts'), 'utf8');
	assert.match(displayNameSource, /id === 'seed'[\s\S]*?seedInfoBody\(kind, opts\.warden === true\)/, 'bag seeds render Seed.info with the warden flag');
	const pickerSource = readFileSync(join(root, 'src/scenes/dungeon/panelsSingleUse.ts'), 'utf8');
	assert.match(pickerSource, /itemDescription\(id, item\?\.sourceClass, \{ warden: this\.subclass\(\) === 'warden', potionAttrib:/, 'the picker description knows the subclass');
	const shopSource = readFileSync(join(root, 'src/scenes/dungeon/npcShopBlacksmith.ts'), 'utf8');
	assert.match(shopSource, /normalizePlantKindName\(sourceClass\) \?\? null/, 'seedPlantKind shares the plant-text normalization');
	const { useSpellbook } = require('./items/artifactActions.js');
	const spellbook = { id: 'spellbook', instanceId: 'sb1', quantity: 1, charge: 2, level: 0 };
	const spellbookCalls = [];
	useSpellbook({
		bag: { items: [spellbook], find: (id, instanceId) => id === 'spellbook' && instanceId === 'sb1' ? spellbook : undefined },
		hero: { buffs: { blindness: 4 } },
		say: (line, level) => spellbookCalls.push({ line, level }),
		castScrollEffect: () => { spellbookCalls.push('cast'); return true; },
	}, 'sb1');
	assert.equal(spellbook.charge, 2, 'a blinded hero cannot spend a Spellbook read charge');
	assert.deepEqual(spellbookCalls, [{ line: 'items.artifacts.unstablespellbook.blinded', level: 'negative' }], 'the Java blinded refusal is shown without casting');
	// R045: a drawn scroll the book has already been fed offers its exotic counterpart for a second charge
	{
		const book = { id: 'spellbook', instanceId: 'sb2', quantity: 1, charge: 3, level: 0, scrolls: [] };
		const cast = []; let offered = null;
		useSpellbook({
			bag: { items: [book], find: (id, instanceId) => id === 'spellbook' && instanceId === 'sb2' ? book : undefined },
			hero: { buffs: {} }, say: () => {},
			castScrollEffect: (id) => { cast.push(id); return true; },
			chooseSpellbookScroll: (regular, exotic, onPick) => { offered = { regular, exotic }; onPick(true); },
		}, 'sb2');
		assert.ok(offered && offered.exotic !== offered.regular, 'the book offers the regular or the exotic scroll');
		assert.deepEqual(cast, [offered.exotic], 'choosing the exotic reads it');
		assert.equal(book.charge, 1, 'the read costs one charge and the exotic a second');
		const queued = { id: 'spellbook', instanceId: 'sb3', quantity: 1, charge: 3, level: 0, scrolls: ['scrollIdentify', 'scrollCleanse', 'scrollMirror', 'scrollRecharging', 'scrollTeleportation', 'scrollLullaby', 'scrollMapping', 'scrollRage', 'scrollRetribution', 'scrollTerror'] };
		let asked = false;
		useSpellbook({ bag: { items: [queued], find: (id, instanceId) => id === 'spellbook' && instanceId === 'sb3' ? queued : undefined }, hero: { buffs: {} }, say: () => {}, castScrollEffect: () => true, chooseSpellbookScroll: () => { asked = true; } }, 'sb3');
		assert.equal(asked, false, 'a scroll still in the queue reads plainly');
		assert.equal(queued.charge, 2);
	}
	console.log('PASS item-instance separation, enhancement transfer, upgrade policy, appearance restore, missile dust pickup, the Unstable delegate list, rings.mwl-derived ring formulas, items.mwl-derived weapon/armor tiers, Generator.java deck parity, monster/hero/buff Java parity, per-monster status immunities, the Sandals of Nature seed/charge economy, the Talisman of Foresight scry formulas, the Dried Rose ghost/petal economy, the Ring of Wealth bonus-drop counters, the generated shop shelf, and the ArtifactRecharge table, and weapon/armor/missile STR requirements, and ceremonial-candle aimed placement, and the shared food/horn meal-talent effects, and the tile-examine name/description decision');
} finally {
	rmSync(out, { recursive: true, force: true });
}
