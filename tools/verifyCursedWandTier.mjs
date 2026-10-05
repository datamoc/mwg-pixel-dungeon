import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import ts from 'typescript';

const source = new URL('../src/simulation/cursedWand.ts', import.meta.url);
const output = mkdtempSync(join(tmpdir(), 'spd-cursed-wand-tier-'));
writeFileSync(join(output, 'package.json'), '{"type":"commonjs"}');
writeFileSync(join(output, 'cursedWand.cjs'), ts.transpileModule(readFileSync(source, 'utf8'), {
	compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText);
const { CURSED_COMMON_EFFECT_IDS, CURSED_RANDOM_AREA_EFFECTS, CURSED_RARE_EFFECT_IDS, CURSED_VERY_RARE_EFFECT_IDS, pickCursedCommonEffect,
	pickCursedRandomAreaEffect, pickCursedRareEffect, pickCursedVeryRareEffect, pickCursedUncommonEffect, cursedForestFireSeeds, cursedGoldenMimicSpawnCell, pickCursedEquipmentSlot, pickCursedTier } = createRequire(import.meta.url)(join(output, 'cursedWand.cjs'));
const trinketSource = new URL('../src/simulation/trinkets.ts', import.meta.url);
writeFileSync(join(output, 'trinkets.cjs'), ts.transpileModule(readFileSync(trinketSource, 'utf8'), {
	compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText);
const { resinPositiveCurseChance, resinExtraCurseChance } = createRequire(import.meta.url)(join(output, 'trinkets.cjs'));
assert.deepEqual([-1, 0, 1, 2, 3].map((level) => resinPositiveCurseChance(level)), [0, 0.25, 0.5, 0.75, 1],
	'WondrousResin positive cursed-effect chance follows its Java level formula');
assert.deepEqual([-1, 0, 1, 2, 3].map((level) => resinPositiveCurseChance(level, true)), [1, 1, 1, 1, 1],
	'WondrousResin forcePositive guarantees positive effects even without a carried Resin');
assert.deepEqual([-1, 0, 1, 2, 3].map(resinExtraCurseChance), [0, 0.125, 0.25, 0.375, 0.5],
	'WondrousResin extra cursed-effect chance follows its Java level formula');

const scene = readFileSync(new URL('../src/scenes/dungeon/hero/cursedWandCast.ts', import.meta.url), 'utf8');
assert.match(scene, /const positiveRoll = Random\.float\(\);[\s\S]*?const positiveOnly = forcePositive \|\| positiveRoll < resinPositiveCurseChance\(trinketLevelOf\(this, 'trinketWondrousResin'\)\);[\s\S]*?const tier = pickCursedTier/,
	'the Resin Float draw happens before Java\'s category and effect draws, including when forcePositive is set');
assert.match(scene, /tryResinExtraCursedZap[\s\S]*?Random\.float\(\) >= resinExtraCurseChance\(level\)[\s\S]*?castCursedWandEffect\(target, cell, origin, true\)/,
	'extra Resin callback rolls its chance and forces only its second CursedWand cast positive');
assert.match(scene, /castCursedWandCommonEffect\(target, cell, positiveOnly\)[\s\S]*?castCursedWandUncommonEffect\(target, cell, positiveOnly\)[\s\S]*?castCursedWandRareEffect\(target, cell, positiveOnly\)[\s\S]*?castCursedWandVeryRareEffect\(cell, origin, positiveOnly\)/,
	'each CursedWand tier receives the same positiveOnly result');

const rolls = [];
for (let roll = 0; roll < 100; roll++) {
	const tier = pickCursedTier((bound) => {
		assert.equal(bound, 100, "the draw must retain Java's full 100-outcome weight total");
		return roll;
	});
	rolls.push(tier);
}
assert.deepEqual(rolls.slice(0, 60), Array(60).fill('common'));
assert.deepEqual(rolls.slice(60, 90), Array(30).fill('uncommon'));
assert.deepEqual(rolls.slice(90, 99), Array(9).fill('rare'));
assert.deepEqual(rolls.slice(99), ['veryRare']);
assert.match(readFileSync(new URL('../src/scenes/dungeon/hero/cursedWandCast.ts', import.meta.url), 'utf8'),
	/else if \(tier === 'rare'\) this\.castCursedWandRareEffect\(target, cell, positiveOnly\);[\s\S]*?else this\.castCursedWandVeryRareEffect\(cell, origin, positiveOnly\);/);
console.log('PASS CursedWand keeps Java 60/30/9/1 weights, dispatches VeryRare, and rolls the carried Resin positiveOnly mode first.');
assert.match(scene, /effect === 'spawnGoldenMimic'[\s\S]*?Cat\.WAND[\s\S]*?reward\.level \?\? 0\)[\s\S]*?spawnMonster\('mimic'[\s\S]*?revealMimic/);
assert.match(scene, /effect === 'randomTransmogrify'[\s\S]*?randomUsingDefaults[\s\S]*?this\.bag\.remove\('wand', 1, origin\.instanceId\)[\s\S]*?spawnGroundItem/);
assert.match(scene, /effect === 'randomTransmogrify' && !positiveOnly && !this\.bag\.find\('wand', origin\.instanceId\)/);
assert.match(scene, /effect === 'heroShapeShift'[\s\S]*?heroDisguiseClass[\s\S]*?refreshHeroArmorSprite/);
const deathLoot = readFileSync(new URL('../src/scenes/dungeon/deathSaveRefresh.ts', import.meta.url), 'utf8');
assert.match(deathLoot, /const \[itemSpec, rewardLevelText\] = bonusPayload\.split\(';level:'/);
assert.match(deathLoot, /prize\.level = Number\(rewardLevelText\)/);
const armorAbility = readFileSync(new URL('../src/scenes/dungeon/hero/armorAbilityUse.ts', import.meta.url), 'utf8');
assert.match(armorAbility, /castCursedWandEffect\(aim, cell, spare\.entry\)/);
const turnLoop = readFileSync(new URL('../src/scenes/dungeon/turnLoopAiming.ts', import.meta.url), 'utf8');
assert.match(turnLoop, /hadHeroDisguise[\s\S]*?delete this\.hero\.heroDisguiseClass[\s\S]*?refreshHeroArmorSprite/);
assert.match(turnLoop, /fireWandShot\(this\.wandType, zapLevel, target, chargesPerCast, undefined, \(procTarget\) =>[\s\S]*?tryResinExtraCursedZap\(procTarget, target/,
	'the ordinary Wand callback gates its extra Resin zap on the successful Warlock SoulMark roll');
assert.match(turnLoop, /if \(targetCreature && targetCreature\.hp > 0 && !targetCreature\.isHero && this\.subclass\(\) === 'warlock'[\s\S]*?warlockBonusTarget = targetCreature[\s\S]*?onWarlockProc\?\.\(warlockBonusTarget\)/,
	'the ordinary bonus callback runs after the main zap and only for the live target SoulMark proc');
const armorAbilitySource = readFileSync(new URL('../src/scenes/dungeon/hero/armorAbilityUse.ts', import.meta.url), 'utf8');
assert.match(armorAbilitySource, /fireMindWand:[\s\S]*?if \(fired\)[\s\S]*?tryResinExtraCursedZap\(procTarget, targetCell/,
	'MindForm checks for a Resin bonus only after its ordinary zap');
assert.match(armorAbilitySource, /spare\.entry\.cursed\) this\.castCursedWandEffect[\s\S]*?tryResinExtraCursedZap\(procTarget, cell, spare\.entry\)/,
	'Wild Magic performs the extra Resin check only after a non-cursed spare wand zap');
assert.match(scene, /effect === 'randomTransmogrify'[\s\S]*?if \(positiveOnly\)[\s\S]*?startMetamorphosis\(this, undefined, false, false\)/,
	'positive RandomTransmogrify opens metamorphosis without consuming a scroll or adding a turn');
assert.match(scene, /do disguiseClass = Random\.element\(classes\)!;[\s\S]*?while \(disguiseClass === this\.heroClass\)/,
	'HeroShapeShift rerolls Java’s full HeroClass list when the pick is the active class');
assert.match(scene, /effect === 'sinkHole'[\s\S]*?this\.schedulePitfallCollapse\(cells, positiveOnly\)/,
	'SinkHole queues a radius-five delayed collapse and passes positiveOnly as its ally/heap immunity flag');
//R022: ChaosElemental's two call sites (`Elemental.java`, tag `v3.3.8`) draw from this same
//table with `origin == null`, `positiveOnly == false` and the elemental as `user`, so Java's
//three differing arguments ride the per-effect slots around the pinned tier dispatch above.
const chaosEntry = /castCursedWandChaosEffect\(this: DungeonScene[\s\S]*?\n\t\},/.exec(scene);
assert.ok(chaosEntry, 'ChaosElemental has its own entry point on the scene');
assert.match(chaosEntry[0], /cursedEffectUser = user;\s*cursedProcHasWandOrigin = false;\s*cursedProcWandLevel = 0;\s*cursedEffectFxSkipped = !fx;/,
	'it pins the caster, the null origin, the unused wand level and the FX flag before dispatching');
assert.match(chaosEntry[0], /\} finally \{\s*cursedEffectUser = null;\s*cursedProcHasWandOrigin = true;\s*cursedEffectFxSkipped = false;/,
	'and restores all three in a finally, so one throwing effect cannot leak a mob caster into the hero path');
assert.doesNotMatch(chaosEntry[0], /Random\.float\(/,
	'Java short-circuits positiveOnly on `user == Dungeon.hero` before the Wondrous Resin draw, so a mob caster draws no Resin roll');
assert.match(chaosEntry[0], /if \(tier === 'common'\)[\s\S]*?else this\.castCursedWandVeryRareEffect\(cell, \{ instanceId: '' \}\);/,
	'it dispatches all four tiers through the same handlers, with an origin id no bag entry can match');
assert.match(scene, /if \(!cursedProcHasWandOrigin\) return;/,
	'applyCursedWandProc reproduces tryForWandProc\'s `origin instanceof Wand` guard for a null origin');
assert.match(scene, /while \(user !== this\.hero && effect === 'randomWand'\)/,
	'RandomWand.valid() is `user instanceof Hero`, so a mob caster re-rolls it out of the Common pool');
assert.match(scene, /\|\| \(user !== this\.hero && effect === 'petrify'\)/,
	'Petrify.valid() is `user == Dungeon.hero`, so a mob caster re-rolls it out of the Rare pool');
assert.match(scene, /\|\| \(effect === 'randomTransmogrify' && !cursedProcHasWandOrigin\)/,
	'RandomTransmogrify.valid() fails on a null origin, so a mob caster re-rolls it out of the VeryRare pool');
assert.match(scene, /\|\| \(effect === 'heroShapeShift' && user !== this\.hero && !this\.creatureAt\(cell\.x, cell\.y\)\?\.isHero\)/,
	'HeroShapeShift.valid() needs the hero as caster or collision character, so a non-hero, non-hero-target cast re-rolls it');
assert.match(scene, /const cone = cursedEffectFxSkipped \? null : coneCells\(\{/,
	'ConeOfColors builds its ConeAOE inside FX(), so Java\'s own chaos-melee case (cone == null) hits only the defender');
assert.match(scene, /const affectedCells = cone \? cone\.cells : \(target && target\.hp > 0 \? \[\{ x: target\.x, y: target\.y \}\] : \[\]\);/,
	'and that null-cone shape is exactly Java\'s `findChar(bolt.collisionPos)` fallback');
const chaosMobOnHit = readFileSync(new URL('../src/scenes/mobOnHit.ts', import.meta.url), 'utf8');
assert.match(chaosMobOnHit, /case 'chaos': ctx\.chaosCursedEffect\?\.\(attacker, defender\); break;/,
	'melee fires the table through the scene instead of the invented status rider');
assert.doesNotMatch(chaosMobOnHit, /cripple', 'daze'/,
	'the old Random.element([burning, chill, cripple, daze]) melee stand-in is gone');
const chaosMonsterAi = readFileSync(new URL('../src/scenes/dungeon/monsters/monsterAi.ts', import.meta.url), 'utf8');
assert.match(chaosMonsterAi, /if \(type !== 'chaos' && !rollHit\(monster, target, true\)\)/,
	'ChaosElemental.zap() skips the accuracy check (Java: "//skips accuracy check, always hits")');
assert.match(chaosMonsterAi, /castCursedWandChaosEffect\(monster, target, \{ x: target\.x, y: target\.y \}, true\);/,
	'and its rangedProc runs the same table with the FX step cursedZap does perform');
assert.doesNotMatch(chaosMonsterAi, /cripple', 'daze'/,
	'the old Random.element([burning, chill, cripple, daze]) ranged stand-in is gone');
console.log('PASS ChaosElemental runs the real cursed-wand table from both call sites (R022).');
// Audit every Java positiveOnly branch in CursedWand.java (v3.3.8), including
// branches whose effect is intentionally unchanged between ordinary and positive casts.
assert.match(scene, /effect === 'burnAndFreeze'[\s\S]*?if \(!positiveOnly\)[\s\S]*?userStatus[\s\S]*?targetStatus/,
	'BurnAndFreeze suppresses only the user-facing status in positive mode');
assert.match(scene, /while \(positiveOnly && effect === 'randomTeleport' && !targetCanTeleport\)[\s\S]*?targetEligible && \(positiveOnly \|\| Random\.int\(2\) === 0\)/,
	'positive RandomTeleport requires and always teleports a valid collision target');
assert.match(scene, /dist >= 0 && dist <= 2 && \(!positiveOnly \|\| \(!creature\.isHero && !creature\.isAlly\)\)/,
	'positive SelfOoze spares the Java ALLY alignment');
assert.match(scene, /targetTakesDamage = positiveOnly \|\| Random\.int\(2\) === 0/,
	'positive HealthTransfer heals the caster and damages its target');
assert.match(scene, /!positiveOnly \|\| target\.kind === 'piranha'/,
	'positive Levitate targets Piranhas and otherwise benefits the caster');
assert.match(scene, /if \(positiveOnly\) \{\s*this\.hero\.buffs\['challengeArena'\]/,
	'positive Alarm starts ChallengeArena');
assert.match(scene, /positiveOnly && \(victim\.isHero \|\| victim\.isAlly\)/,
	'positive LightningBolt spares the hero and allies from damage and paralysis');
assert.match(scene, /if \(positiveOnly \|\| user !== this\.hero\) \{\s*if \(target && target\.hp > 0\) addBuff\(target, 'hex'\)/,
	'positive CurseEquipment Hexes the collision target, and so does any non-hero caster (Java: `positiveOnly || !(user instanceof Hero)`), since only the hero\'s own cast may reach the gear-cursing leg');
assert.match(scene, /const allowed = !positiveOnly && this\.depth > 1/,
	'positive InterFloorTeleport uses same-floor travel');
assert.match(scene, /effect === 'summonMonsters'[\s\S]*?if \(positiveOnly\)[\s\S]*?candidates\.slice\(0, 2\)[\s\S]*?spawnMirrorImage\(at\)/,
	'positive SummonMonsters creates MirrorImages');
assert.match(scene, /positiveOnly && \(victim\?\.isHero \|\| victim\?\.isAlly\)\) continue/,
	'positive FireBall and ConeOfColors skip allied victims');
assert.match(scene, /if \(!positiveOnly\) do \{[\s\S]{0,200}?this\.fire\.seed/,
	'positive ForestFire keeps Regrowth and suppresses only the fire seeds');
assert.match(scene, /if \(positiveOnly\) \{[\s\S]{0,300}?mimic\.isAlly = true/,
	'positive Golden Mimic is allied and receives no prize');
assert.match(scene, /harmsAllies: !positiveOnly/,
	'positive SuperNova does not harm allies');
assert.match(scene, /gravity\.positiveOnly && \(ch\.isHero \|\| ch\.isAlly\)/,
	'positive GravityChaos skips the hero and allies');
const pitfall = readFileSync(new URL('../src/scenes/dungeon/pitfallCollapse.ts', import.meta.url), 'utf8');
assert.match(pitfall, /pendingPitfallIgnoreAllies\.push\(ignoreAllies\)[\s\S]*?spareAllies && \(target\.isHero \|\| target\.isAlly\)[\s\S]*?spareAllies \? \[\] : this\.heapItemsAt\(x, y\)/,
	'positive DelayedPit skips allied characters and heaps while ordinary pitfall traps retain their drops');
const metamorphosis = readFileSync(new URL('../src/scenes/dungeon/metamorphScroll.ts', import.meta.url), 'utf8');
assert.match(metamorphosis, /startMetamorphosis\(scene: DungeonScene, scrollInstanceId: string \| undefined, consume = true, spendTurnAfterPick = true\)/,
	'the shared chooser preserves scroll behavior while allowing the cursed effect to be free');
assert.match(metamorphosis, /if \(spendTurnAfterPick\)[\s\S]*?scene\.actionSpentTurn = true;[\s\S]*?scene\.spendHeroTurn\(1\)/,
	'a free CursedWand chooser selection does not spend a second turn');
const saveSource = readFileSync(new URL('../src/scenes/dungeon/deathSaveRefresh.ts', import.meta.url), 'utf8');
const loadSource = readFileSync(new URL('../src/scenes/dungeon/panelsSingleUse.ts', import.meta.url), 'utf8');
assert.match(saveSource, /\.\.\.heroDisguiseSaveState\(this\.hero\)/,
	'HeroShapeShift saves its selected disguise while its Java duration buff is active');
assert.match(loadSource, /this\.hero\.buffs\s*= Object\.fromEntries\(s\.buffs \?\? \[\]\)[\s\S]*?restoreHeroDisguise\(this\.hero, s\)/,
	'HeroShapeShift restores its saved disguise class only while the duration buff remains active');
const disguiseSource = new URL('../src/scenes/dungeon/heroDisguiseSave.ts', import.meta.url);
writeFileSync(join(output, 'heroDisguiseSave.cjs'), ts.transpileModule(readFileSync(disguiseSource, 'utf8'), {
	compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText);
const { heroDisguiseSaveState, restoreHeroDisguise } = createRequire(import.meta.url)(join(output, 'heroDisguiseSave.cjs'));
assert.deepEqual(heroDisguiseSaveState({ buffs: { heroDisguise: 712 }, heroDisguiseClass: 'duelist' }), { heroDisguiseClass: 'duelist' });
const restoredDisguise = { buffs: { heroDisguise: 712 } };
restoreHeroDisguise(restoredDisguise, { heroDisguiseClass: 'duelist' });
assert.equal(restoredDisguise.heroDisguiseClass, 'duelist');
const expiredDisguise = { buffs: {} };
restoreHeroDisguise(expiredDisguise, { heroDisguiseClass: 'duelist' });
assert.equal(expiredDisguise.heroDisguiseClass, undefined, 'an expired disguise does not restore its old sprite');
const oldDisguiseSave = { buffs: { heroDisguise: 712 }, heroDisguiseClass: 'unknown' };
restoreHeroDisguise(oldDisguiseSave, oldDisguiseSave);
assert.equal(oldDisguiseSave.heroDisguiseClass, undefined, 'unknown class ids from old or malformed saves are discarded');

// R061 (closed 2026-10-01): the cursed path runs Java's whole
// `Wand.wandProc(target, origin.buffedLvl(), 1)` tail (`CursedWand.java:135-138`), not just
// the Arcane Vision leg.
assert.match(scene, /cursedProcWandLevel = origin\.level \?\? 0;/,
	'the dispatcher captures the origin wand level that tryForWandProc passes as buffedLvl()');
assert.match(scene, /applyCursedWandProc\(this: DungeonScene, target: Creature \| null \| undefined, wandLevel: number\): void/,
	'the cursed proc entry point takes Java wandProc\'s wand level');
assert.match(scene, /if \(!target \|\| target === this\.hero \|\| target\.hp <= 0\) return;/,
	"Java's tryForWandProc guard (non-null, non-hero target) plus the port's stated corpse gate");
assert.match(scene, /soulMarkProcThreshold\(wandLevel, 1\)/,
	"SoulMark rolls at Java's fixed chargesUsed = 1");
assert.match(scene, /soulMarkDuration\(wandLevel\)/,
	"SoulMark duration carries the wand level (SoulMark.DURATION + wandLevel)");
assert.match(scene, /awareCreatures\.set\(target, Math\.max\(this\.awareCreatures\.get\(target\) \?\? 0, arcaneVisionDuration\(rank\)\)\)/,
	'Arcane Vision marks the victim per-target (Java CharAwareness charID), replacing the all-mobs Mind Vision stand-in');
assert.match(scene, /talismanArtifactProcPlan\(\{[\s\S]*?sunrayRank: this\.talentRank\('sunray'\)/,
	'the Priest-detonate / Searing-Light / Sunray-blind legs ride the shared artifact plan');
assert.doesNotMatch(scene, /applyCursedWandArcaneVision/,
	'the old Arcane-Vision-only entry point is gone');
assert.doesNotMatch(scene, /buffs\['mindvision'\] = Math\.max\(this\.hero\.buffs\['mindvision'\]/,
	'the all-mobs Mind Vision stand-in is gone from the cursed path');
const procCallSites = scene.match(/this\.applyCursedWandProc\(/g)?.length ?? 0;
assert.equal(procCallSites, 14, 'every former tryForWandProc call site now runs the full proc');
const threadedCallSites = scene.match(/this\.applyCursedWandProc\([^\n]*cursedProcWandLevel\)/g)?.length ?? 0;
assert.equal(threadedCallSites, 14, 'every call site passes the dispatcher-captured origin wand level');
console.log('PASS CursedWand cursed path runs the full Wand.wandProc tail (R061).');


assert.deepEqual(CURSED_COMMON_EFFECT_IDS, ['burnAndFreeze', 'spawnRegrowth', 'randomTeleport', 'randomGas', 'randomAreaEffect', 'bubbles', 'randomWand', 'selfOoze']);
assert.equal(pickCursedCommonEffect((bound) => { assert.equal(bound, 8); return 4; }), 'randomAreaEffect');
assert.equal(pickCursedCommonEffect((bound) => { assert.equal(bound, 8); return 1; }), 'spawnRegrowth');
assert.deepEqual(CURSED_RANDOM_AREA_EFFECTS, ['burningTrap', 'chillingTrap', 'shockingTrap']);
for (let i = 0; i < 3; i++) {
	assert.equal(pickCursedRandomAreaEffect((bound) => { assert.equal(bound, 3); return i; }), CURSED_RANDOM_AREA_EFFECTS[i]);
}
assert.match(scene, /castCursedWandForestFire[\s\S]*?cursedForestFireSeeds[\s\S]*?this\.regrowth\.seed/);
assert.deepEqual(CURSED_RARE_EFFECT_IDS, ['sheepPolymorph', 'curseEquipment', 'interFloorTeleport', 'summonMonsters', 'fireBall', 'coneOfColors', 'massInvuln', 'petrify']);
for (let i = 0; i < CURSED_RARE_EFFECT_IDS.length; i++) {
	assert.equal(pickCursedRareEffect((bound) => { assert.equal(bound, 8); return i; }), CURSED_RARE_EFFECT_IDS[i]);
}
assert.deepEqual(CURSED_VERY_RARE_EFFECT_IDS, ['forestFire', 'spawnGoldenMimic', 'abortRetryFail', 'randomTransmogrify', 'heroShapeShift', 'superNova', 'sinkHole', 'gravityChaos']);
for (let i = 0; i < CURSED_VERY_RARE_EFFECT_IDS.length; i++) {
	assert.equal(pickCursedVeryRareEffect((bound) => { assert.equal(bound, 8); return i; }), CURSED_VERY_RARE_EFFECT_IDS[i]);
}
assert.deepEqual(cursedForestFireSeeds(2, 2), [
	{ x: 0, y: 0, volume: 15 }, { x: 1, y: 0, volume: 15 },
	{ x: 0, y: 1, volume: 15 }, { x: 1, y: 1, volume: 15 },
]);
assert.deepEqual(cursedGoldenMimicSpawnCell({ x: 4, y: 4 }, false, () => true, () => false, () => { throw new Error('empty collision cell must not draw'); }), { x: 4, y: 4 });
assert.deepEqual(cursedGoldenMimicSpawnCell({ x: 4, y: 4 }, true, () => true, (x, y) => x === 4 && y === 3, (bound) => { assert.equal(bound, 7); return bound - 1; }), { x: 3, y: 3 });
assert.equal(cursedGoldenMimicSpawnCell({ x: 4, y: 4 }, true, () => false, () => false, () => 0), undefined);
assert.match(scene, /effect === 'petrify'[\s\S]*?paralysis[\s\S]*?timeStasis/);
assert.match(scene, /effect === 'fireBall'[\s\S]*?FieldOfView[\s\S]*?fov\.update\(cell\.x, cell\.y, 3\)/);
assert.match(scene, /this\.isFireFlammableTerrain\(x, y\)\) this\.fire\.seed\(x, y, 4\)/);
const { cursedInterfloorDepthWeights } = createRequire(import.meta.url)(join(output, 'cursedWand.cjs'));
assert.deepEqual(cursedInterfloorDepthWeights(1), []);
assert.deepEqual(cursedInterfloorDepthWeights(2), [1]);
assert.deepEqual(cursedInterfloorDepthWeights(11), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
assert.deepEqual(cursedInterfloorDepthWeights(15), [0, 0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
assert.equal(cursedInterfloorDepthWeights(26).length, 25);
assert.deepEqual(cursedInterfloorDepthWeights(26).slice(-10), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
const uncommonWithoutHerbalism = [];
for (let i = 0; i < 7; i++) {
	const picked = pickCursedUncommonEffect((bound) => { assert.equal(bound, 7); return i; }, false);
	assert.notEqual(picked, 'randomPlant', 'Java RandomPlant.valid rejects No Herbalism');
	uncommonWithoutHerbalism.push(picked);
}
assert.deepEqual(new Set(uncommonWithoutHerbalism).size, 7, 'all other uncommon cursed effects retain equal eligibility');
assert.equal(pickCursedEquipmentSlot(true, false, true, true, (bound) => { assert.equal(bound, 1); return 0; }), 'weapon');
assert.equal(pickCursedEquipmentSlot(true, true, true, true, (bound) => { assert.equal(bound, 2); return 1; }), 'armor');
assert.equal(pickCursedEquipmentSlot(false, false, true, false, (bound) => { assert.equal(bound, 1); return 0; }), 'armor');
assert.equal(pickCursedEquipmentSlot(false, false, false, false, () => { throw new Error('empty pool must not draw'); }), undefined);
assert.match(scene, /effect === 'summonMonsters'[\s\S]*?activateUtilityTrap\('summoning', cell\.x, cell\.y\)/);
assert.match(scene, /effect === 'curseEquipment'[\s\S]*?this\.weaponCursedKnown = true[\s\S]*?getWeaponCurses\(\)[\s\S]*?getArmorCurses\(\)/);
assert.match(scene, /effect === 'interFloorTeleport'[\s\S]*?Random\.weighted\(weights\)[\s\S]*?this\.enterLevel\(\)/);
assert.match(scene, /this\.depth > 1 && !this\.floorLocked\(\)[\s\S]*?this\.miningBranchActive && !this\.bag\.find\('amulet'\)/);
assert.match(scene, /Java returnPos=-1 selects the destination entrance[\s\S]*?this\.beaconArrival = null/);
console.log('PASS CursedWand Rare roster dispatches SummonMonsters and preference-picks a curseable gear slot.');
assert.match(scene, /effect === 'randomAreaEffect'/);
assert.match(scene, /pickCursedUncommonEffect\(\(bound\) => Random\.int\(bound\), !isPlantBlocked\(\)\)/,
	'RandomPlant is excluded from the eligible effect pool under No Herbalism');
assert.match(scene, /this\.fire\.seed\(x, y, 2\)/);
assert.match(scene, /this\.plantFreeze\.seed\(x, y, 10\)/);
assert.match(scene, /this\.electricity\.seed\(x, y, 10\)/);
console.log('PASS CursedWand Common RandomAreaEffect selects and seeds all three trap payloads.');
assert.match(scene, /effect === 'spawnRegrowth'[\s\S]*?this\.regrowth\.seed\(cell\.x, cell\.y, 30\)/);
const regrowth = readFileSync(new URL('../src/simulation/regrowthBlob.ts', import.meta.url), 'utf8');
assert.match(regrowth, /evolveJavaBlob/);
assert.match(regrowth, /before\[cell\]! > 9 && creature === null/);
assert.match(regrowth, /next\[cell\]! > 1 && creature && !context\.isBlobImmune\(creature\)/);
for (const [filename, sourcePath] of [
	['javaBlob.js', '../src/simulation/javaBlob.ts'],
	['regrowthBlob.js', '../src/simulation/regrowthBlob.ts'],
]) {
	writeFileSync(join(output, filename), ts.transpileModule(readFileSync(new URL(sourcePath, import.meta.url), 'utf8'), {
		compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
	}).outputText);
}
const { advanceRegrowth } = createRequire(import.meta.url)(join(output, 'regrowthBlob.js'));
const makeRegrowth = (terrain, creatureAt, roots) => advanceRegrowth({
	width: 5, height: 5,
	before: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 30, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
	isSolid: () => false,
	terrainAt: (cell) => terrain[cell],
	setTerrain: (cell, value) => { terrain[cell] = value; },
	hasPlant: () => false,
	creatureAt,
	isBlobImmune: () => false,
	addRoots: (_creature, turns) => roots.push(turns),
	grass: 5, highGrass: 6, embers: 8, floor: 1,
});
const terrainOccupied = Array(25).fill(1);
const roots = [];
const actor = { kind: 'rat', buffs: {} };
assert.ok(makeRegrowth(terrainOccupied, (x, y) => x === 2 && y === 2 ? actor : null, roots).some((v) => v > 0));
assert.equal(terrainOccupied[12], 5);
assert.deepEqual(roots, [1]);
const terrainOpen = Array(25).fill(1);
makeRegrowth(terrainOpen, () => null, []);
assert.equal(terrainOpen[12], 6);
const floorState = readFileSync(new URL('../src/scenes/floorState.ts', import.meta.url), 'utf8');
const sceneState = readFileSync(new URL('../src/scenes/dungeon/coreSpawnTiles.ts', import.meta.url), 'utf8');
assert.match(floorState, /regrowth\?: FireState/);
assert.match(sceneState, /regrowth: this\.regrowth\.toJSON\(\)/);
assert.match(sceneState, /state\.regrowth \? Blob\.fromJSON\(state\.regrowth\)/);
assert.match(sceneState, /this\.regrowth = new Blob\(this\.level\.width, this\.level\.height\)/);
console.log('PASS CursedWand SpawnRegrowth seeds 30 and models persistent terrain growth and rooting.');
