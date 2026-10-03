// Pins `simulation/attackGates.ts` (the extracted pre-roll gates of `Char.attack()`) and that the scene delegates to it. Run through `npm run test:gates`.
import { readFileSync } from 'node:fs';
import { resolveAttackTalentBonuses } from '../src/simulation/attackTalentBonuses';
import { modifyAttackDamage } from '../src/simulation/attackModifiers';
import { attackGate, daggerSurpriseFraction, daggerSurpriseRange, attackFlags, executeDecision, isForcedHit, isSurpriseAttack, powerAllyAttackFactor } from '../src/simulation/attackGates';
import { preparationCanKo } from '../src/simulation/preparation';
import { defenderGlyphDecision } from '../src/simulation/attackGlyphs';
import { defenseCuts } from '../src/simulation/attackDefenseCuts';
import { stoneGlyphReduction } from '../src/simulation/combat';

let failed = 0;
const check = (name: string, ok: boolean): void => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; };
const never = { yogShielded: () => { throw new Error('read too early'); }, fistGuarded: () => { throw new Error('read too early'); } };
const open = { yogShielded: () => false, fistGuarded: () => false };

check('a focused Monk or Senior parries first, before any other gate is even read', attackGate({ kind: 'monk', buffs: { focus: 3 } }, never) === 'monkFocus' && attackGate({ kind: 'senior', buffs: { focus: 1 } }, never) === 'monkFocus');
check('an unfocused Monk is not gated', attackGate({ kind: 'monk', buffs: {} }, never) === null);
check('Yog is gated only while a fist lives, and the fist guard only for a YogFist', attackGate({ kind: 'yog', buffs: {} }, { yogShielded: () => true, fistGuarded: never.fistGuarded }) === 'yogShielded' && attackGate({ kind: 'yog', buffs: {} }, open) === null && attackGate({ kind: 'yogFist', buffs: {} }, { yogShielded: never.yogShielded, fistGuarded: () => true }) === 'fistGuarded' && attackGate({ kind: 'yogFist', buffs: {} }, open) === null);
check('the thunks run lazily: a plain mob reads neither guard', attackGate({ kind: 'rat', buffs: {} }, never) === null);
check('a neutral pylon is inert, an active one is not', attackGate({ kind: 'pylon', buffs: {}, pylonActive: false }, never) === 'pylonInert' && attackGate({ kind: 'pylon', buffs: {}, pylonActive: true }, never) === null);
check('a supercharged DM-300 ignores the attack, an ordinary one does not', attackGate({ kind: 'dm300', buffs: {}, dmSupercharged: true }, never) === 'dm300Supercharged' && attackGate({ kind: 'dm300', buffs: {} }, never) === null);
const base = { attackerIsHero: true, canSurprise: true, defenderSleeping: false, defenderIsHero: false, defenderSeesHero: true, attackerInvisible: false };
check('surprise needs a hero attacker that canSurpriseAttack(), then a sleeping or unaware target or an invisible attacker', !isSurpriseAttack(base)
	&& isSurpriseAttack({ ...base, defenderSleeping: true }) && isSurpriseAttack({ ...base, defenderSeesHero: false }) && isSurpriseAttack({ ...base, attackerInvisible: true })
	&& !isSurpriseAttack({ ...base, defenderSleeping: true, attackerIsHero: false }) && !isSurpriseAttack({ ...base, defenderSleeping: true, canSurprise: false }));
check('a hero target never counts as unaware, only as asleep or via invisibility', !isSurpriseAttack({ ...base, defenderIsHero: true, defenderSeesHero: false }) && isSurpriseAttack({ ...base, defenderIsHero: true, defenderSleeping: true }));
const none = { chargedShotThrow: false, heroSpinning: false, abilityForceHit: false, crossbowMeleeWithShot: false, illuminatedGuaranteed: false };
check('forced hits: each of the five sources alone forces a hit, none forces nothing', !isForcedHit(none) && (Object.keys(none) as (keyof typeof none)[]).every((key) => isForcedHit({ ...none, [key]: true })));
const dag = { attackerIsHero: true, melee: true, surprise: true, weaponKey: 'dagger' };
check('the dagger surprise passive: 75% / 67% / 50% for dagger / dirk / assassins blade, only for a hero melee surprise', daggerSurpriseFraction(dag) === 0.75 && daggerSurpriseFraction({ ...dag, weaponKey: 'dirk' }) === 0.67 && daggerSurpriseFraction({ ...dag, weaponKey: 'assassinsblade' }) === 0.5
	&& daggerSurpriseFraction({ ...dag, weaponKey: 'sword' }) === 0 && daggerSurpriseFraction({ ...dag, melee: false }) === 0 && daggerSurpriseFraction({ ...dag, surprise: false }) === 0 && daggerSurpriseFraction({ ...dag, attackerIsHero: false }) === 0);
check('a surprised dagger rolls from min + round(diff x fraction) to max', daggerSurpriseRange([2, 6], 0.75).join() === '5,6' && daggerSurpriseRange([1, 10], 0.5).join() === '6,10' && daggerSurpriseRange([4, 4], 0.75).join() === '4,4');
check('the powered ally multiplier: 1 when unpowered, the Beaming Ray factor only on the marked victim, else the PowerOfMany factor', powerAllyAttackFactor({ poweredAlly: false, beamingMarkOnVictim: true, beamingFactor: 1.4, powerFactor: 1.25 }) === 1
	&& powerAllyAttackFactor({ poweredAlly: true, beamingMarkOnVictim: true, beamingFactor: 1.4, powerFactor: 1.25 }) === 1.4 && powerAllyAttackFactor({ poweredAlly: true, beamingMarkOnVictim: false, beamingFactor: 1.4, powerFactor: 1.25 }) === 1.25);
const talentBase = { isHero: true, isLiveHero: true, surprise: false, subclass: null, empoweredStrikeRank: 0, suckerPunchRank: 0, suckerPunchAlreadyUsed: false, physicalBonusAttacks: 0, physicalBonusDamage: 0, patientStrikeReady: false, patientStrikeRank: 0, followupReady: false, followupDamage: 0, deadlyFollowupReady: false, deadlyFollowupRank: 0 };
const noRandom = { range: () => { throw new Error('no roll expected'); } } as never;
check('the talent chain adds Patient Strike, Followup and the physical bonus in order, then Deadly Followup multiplies the lot (rounded)', (() => {
	const r = resolveAttackTalentBonuses(10, { ...talentBase, physicalBonusAttacks: 2, physicalBonusDamage: 3, patientStrikeReady: true, patientStrikeRank: 2, followupReady: true, followupDamage: 4, deadlyFollowupReady: true, deadlyFollowupRank: 2 }, noRandom);
	return r.damage === Math.round((10 + 3 + 2 + 4) * 1.16) && r.usedPhysicalBonusAttack && r.usedPatientStrike && r.usedFollowup && r.usedDeadlyFollowup && !r.usedSuckerPunch;
})());
check('Sucker Punch rolls IntRange(rank, 2) only for a surprised hero hit on a target not already punched', (() => {
	let rolled: [number, number] | null = null;
	const random = { range: (lo: number, hi: number) => { rolled = [lo, hi]; return 2; } } as never;
	const hit = resolveAttackTalentBonuses(5, { ...talentBase, surprise: true, suckerPunchRank: 1 }, random);
	const again = resolveAttackTalentBonuses(5, { ...talentBase, surprise: true, suckerPunchRank: 1, suckerPunchAlreadyUsed: true }, noRandom);
	const calm = resolveAttackTalentBonuses(5, { ...talentBase, suckerPunchRank: 1 }, noRandom);
	return hit.damage === 7 && hit.usedSuckerPunch && String(rolled) === '1,2' && again.damage === 5 && calm.damage === 5;
})());
const mod = { charmedTowardDefender: false, defenderSpectatorFrozen: false, attackerIsHero: true, weaponAugment: null, weaponRechargingRank: 0, rechargingWindow: false, ringForceBonus: 0, monkUnarmedAttack: false };
check('pre-armor modifiers: charm or a spectator freeze zeroes the hit, then the augment, Recharging and Ring of Force apply in that order', modifyAttackDamage(9, { ...mod, charmedTowardDefender: true }) === 0 && modifyAttackDamage(9, { ...mod, defenderSpectatorFrozen: true }) === 0
	&& modifyAttackDamage(10, { ...mod, weaponAugment: 'damage', ringForceBonus: 2 }) === 17 && modifyAttackDamage(10, { ...mod, weaponAugment: 'speed' }) === 7 && modifyAttackDamage(10, { ...mod, ringForceBonus: 2, monkUnarmedAttack: true }) === 10 && modifyAttackDamage(10, { ...mod, attackerIsHero: false, weaponAugment: 'damage', ringForceBonus: 5 }) === 10);
const scene = readFileSync('src/scenes/dungeon/combatResolution.ts', 'utf8');
check('the scene resolves these gates through the shared runtime (runAttackGate), with no inline copy of the checks left', /runAttackGate\(defender, \{ yogShielded:/.test(scene) && /runAttackFlags\(\{/.test(scene) && /daggerSurpriseFraction\(\{/.test(scene) && /powerAllyAttackFactor\(\{/.test(scene) && (scene.match(/damage = this\.applyWeaponAffixProcs\(attacker, defender, gearAttacker, damage\)/g) ?? []).length === 2 && !/resolveAttackWeaponAffixes\(/.test(scene) && /const glyphOutcome = this\.applyDefenderGlyphProcs\(attacker, defender, gearAttacker, cloneDefenderGate, damage\)/.test(scene) && !/stoneGlyphReduction\(/.test(scene) && /damage = this\.armStrikeAffix\(attacker, gearAttacker, damage\)/.test(scene) && !/Random\.element\(UNSTABLE_DELEGATES\)/.test(scene) && /damage = this\.scaleAttackDamage\(attacker, defender, damage\)/.test(scene) && !/weaponAugment === 'speed'/.test(scene) && /damage = this\.applyHeroTalentBonuses\(attacker, defender, surprise, damage\)/.test(scene) && !/this\.patientStrikeReady = false/.test(scene) && !/defender\.kind === 'pylon' && !defender\.pylonActive/.test(scene) && !/defender\.kind === 'dm300' && defender\.dmSupercharged\) \{/.test(scene));
const adapter = readFileSync('src/adapters/gameSimulation.ts', 'utf8');
check('the adapter dispatches an attack-gate command whose live guards stay behind a numeric handle', /kind: 'attack-gate'; defender: GateDefender; checksId: number/.test(adapter) && /case 'attack-gate':[\s\S]*?attackGate\(command\.defender, checks\)/.test(adapter) && /gateChecks\.delete\(checksId\)/.test(adapter));

check('attack() presents its swing and misses through the seams', /this\.presentAttackSwing\(attacker, defender\)/.test(scene) && (scene.match(/this\.presentAttackMiss\(attacker, subject, object\)/g) ?? []).length === 3 && !/attackerSprite\.play\('attack'/.test(scene));

check('attack() opens a landed hit through openLandedHit (no inline combo/Corrupting/Searing Light)', /damage = this\.openLandedHit\(attacker, defender, gearAttacker, surprise, damage\)/.test(scene) && !/searingLightBonus\(/.test(scene) && !/port\.log\.gladiatorcombo/.test(scene));

check('attack() routes post-curve absorbs and the hero defense chain through the seams', /damage = this\.applyPostCurveAbsorbs\(attacker, defender, damage\)/.test(scene) && /this\.applyHeroDefense\(attacker, defender, damage\)/.test(scene) && !/absorbEarthrootArmor\(/.test(scene) && !/applyCapeOfThornsProc\(/.test(scene));

check('attack() routes the boss soak pools and fist overrides through applyBossSoaks', /const soaked = this\.applyBossSoaks\(attacker, defender, damage\)/.test(scene) && !/absorbShield\(/.test(scene) && !/rottingBleedConvert\(/.test(scene));

check('attack() applies the executes, shield absorb, HP write and Grim through applyExecutesAndDamage', /this\.applyExecutesAndDamage\(attacker, defender, gearAttacker, phantomRemote, damage\)/.test(scene) && !/combinedLethalityTest\(/.test(scene) && !/absorbCreatureShields\(/.test(scene));

check('attack() runs the boss damage hooks through runBossDamageHooks', /this\.runBossDamageHooks\(defender, preHp\)/.test(scene) && !/dm300SuperchargeEntry\(/.test(scene) && !/this\.yogDamageHook\(/.test(scene));

const seamsSrc = readFileSync('src/scenes/dungeon/attackSeams.ts', 'utf8');
check('attack() resolves death through the seam, which feeds Combo.hit(); a missed blow meets the Parry window; no every-third-hit stand-in', /return this\.resolveAttackDeath\(attacker, defender, damage, preHp, heroExecuted, capeRetaliation\)/.test(scene) && /this\.comboParried\(attacker\)/.test(scene) && /this\.comboHit\(defender\)/.test(seamsSrc) && !/gladiatorcombo/.test(seamsSrc + scene) && !/cleaveComboSeed/.test(seamsSrc + scene));

check('attack() runs the post-hit riders through runHitRiders', /this\.runHitRiders\(attacker, defender, damage, charmedForTarget, cloneDefenderGate\)/.test(scene) && !/statueEnchantProc\(/.test(scene) && !/repulsionProcChance\(/.test(scene));

check('attack() presents the hit and dispatches the on-hit hooks through the seams (Berserker rage builds on the seam path)', /this\.presentLandedHit\(attacker, defender, surprise, subject, object, damage\)/.test(scene) && /this\.runOnHitHooks\(attacker, defender, damage, roseArmorGate, cloneDefenderGate, cloneGearSwing, roseWeaponSwing\)/.test(scene) && /this\.rageOnDamage\(damage\)/.test(seamsSrc) && !/planShockElementalArc\(/.test(scene));
check('Berserker rage and Monk Meditate are wired into the hero damage path (fe659b12 had dropped them)', /rageEnchantFactor\(multi, this\.rageState\.power/.test(scene) && /this\.rageBarrier\.absorb\(/.test(scene) && /this\.rageSurvivesDeath\(\)/.test(scene) && /amount = Math\.round\(amount \* MONK_MEDITATE_DAMAGE_FACTOR\)/.test(scene));

const sceneSrc = readFileSync('src/scenes/dungeonScene.ts', 'utf8');
const ifaceMixins = new Set([...(sceneSrc.match(/Mixed<typeof (\w+)>/g) ?? [])].map((x) => x.replace(/Mixed<typeof (\w+)>/, '$1')));
const assignLine = (sceneSrc.match(/Object\.assign\(DungeonScene\.prototype, ([^)]*)\)/) ?? [, ''])[1];
const assignedMixins = new Set(assignLine.split(',').map((x) => x.trim()).filter(Boolean));
check('every mixin the DungeonScene interface declares is also assigned onto the prototype (a missing assign type-checks but throws at runtime)', ifaceMixins.size > 20 && [...ifaceMixins].every((n) => assignedMixins.has(n)) && [...assignedMixins].every((n) => ifaceMixins.has(n)));

const exec = { trackerTurns: 5, storedWeapon: 'a', swingWeapon: 'b', isHeroMelee: true, targetIsAlly: false, bossOrMiniboss: false, combinedLethalityPoints: 3, prepLevel: undefined as number | undefined, enhancedLethalityRank: 0, predictedHp: 3, maxHp: 10 };
check('executeDecision: Combined Lethality tests on a different melee weapon and executes at or under 0.4 x points/3 of max HP (never a boss, never an ally)', (() => { const r = executeDecision(exec); return r.gate && r.combined && !r.assassin && !executeDecision({ ...exec, predictedHp: 5 }).combined && executeDecision({ ...exec, predictedHp: 5 }).gate && !executeDecision({ ...exec, bossOrMiniboss: true }).combined && executeDecision({ ...exec, bossOrMiniboss: true }).gate && !executeDecision({ ...exec, targetIsAlly: true }).combined && !executeDecision({ ...exec, swingWeapon: 'a' }).gate && !executeDecision({ ...exec, isHeroMelee: false }).gate && !executeDecision({ ...exec, trackerTurns: 0 }).gate; })());
check('executeDecision: the Assassin KO half needs a live Preparation, a surviving hit and follows preparationCanKo exactly', (() => { let ok = true; for (const hp of [1, 2, 3, 5, 9]) for (const level of [1, 2, 3, 4]) for (const boss of [false, true]) { const got = executeDecision({ ...exec, combinedLethalityPoints: 0, predictedHp: hp, prepLevel: level, enhancedLethalityRank: 1, bossOrMiniboss: boss }).assassin; if (got !== preparationCanKo(hp, 10, level, 1, boss)) ok = false; } return ok && !executeDecision({ ...exec, prepLevel: 2, predictedHp: 0 }).assassin && !executeDecision({ ...exec, prepLevel: undefined }).assassin; })());
check('the execute decision is dispatched through the shared runtime and the seam keeps no inline copy', /kind: 'execute-decision'; inputs: ExecuteInputs/.test(adapter) && /case 'execute-decision':[\s\S]*?executeDecision\(command\.inputs\)/.test(adapter) && /runExecuteDecision\(\{/.test(seamsSrc) && !/combinedLethalityTest\(/.test(seamsSrc) && !/preparationCanKo\(/.test(seamsSrc));

check('attackFlags composes isSurpriseAttack and isForcedHit unchanged', (() => { const base = { surprise: { attackerIsHero: true, canSurprise: true, defenderSleeping: false, defenderIsHero: false, defenderSeesHero: false, attackerInvisible: false }, forced: { chargedShotThrow: false, heroSpinning: false, abilityForceHit: false, crossbowMeleeWithShot: false, illuminatedGuaranteed: false } }; const f = (o: Partial<typeof base.surprise>, g: Partial<typeof base.forced>) => attackFlags({ surprise: { ...base.surprise, ...o }, forced: { ...base.forced, ...g } }); return f({}, {}).surprise && !f({}, {}).forced && !f({ defenderSeesHero: true }, {}).surprise && f({ defenderSeesHero: true, attackerInvisible: true }, {}).surprise && f({}, { heroSpinning: true }).forced && f({}, { illuminatedGuaranteed: true }).forced && !f({ canSurprise: false }, {}).surprise; })());
check('the surprise and forced-hit flags are dispatched through the shared runtime from attack()', /kind: 'attack-flags'; inputs: AttackFlagInputs/.test(adapter) && /case 'attack-flags':[\s\S]*?attackFlags\(command\.inputs\)/.test(adapter) && /const flags = runAttackFlags\(\{/.test(scene) && !/isSurpriseAttack\(/.test(scene) && !/isForcedHit\(/.test(scene));

check('the hero talent damage chain is dispatched through the shared runtime (the random source stays behind a handle)', /kind: 'talent-bonuses'; damage: number; state: AttackTalentState; randomId: number/.test(adapter) && /case 'talent-bonuses':[\s\S]*?resolveAttackTalentBonuses\(command\.damage, command\.state, random\)/.test(adapter) && /runTalentBonuses\(damage, \{/.test(seamsSrc) && !/resolveAttackTalentBonuses\(/.test(seamsSrc));

check('the pre-armor damage chain is dispatched through the shared runtime', /kind: 'damage-modifiers'; damage: number; state: AttackModifierState/.test(adapter) && /case 'damage-modifiers':[\s\S]*?modifyAttackDamage\(command\.damage, command\.state\)/.test(adapter) && /return runDamageModifiers\(damage, \{/.test(seamsSrc) && !/modifyAttackDamage\(/.test(seamsSrc));

check('the Polarized / Sacrificial / Displacing rolls are dispatched through the shared runtime', /kind: 'weapon-affixes'; damage: number; state: WeaponAffixState; randomId: number/.test(adapter) && /case 'weapon-affixes':[\s\S]*?resolveAttackWeaponAffixes\(command\.damage, command\.state, random\)/.test(adapter) && /runWeaponAffixes\(damage, \{/.test(seamsSrc) && !/resolveAttackWeaponAffixes\(/.test(seamsSrc));

check('defenderGlyphDecision: Stone cuts by ceil(damage x stoneGlyphReduction) only while worn and the hit is positive; Displacement rolls only while worn, in that order', (() => { const draws: number[] = []; const r = { float: () => 0, normalRange: () => 0, range: () => 0, int: () => 0, chance: (p: number) => { draws.push(p); return true; } }; const base = { stone: true, displacement: false, damage: 10, attackerAccuracy: 10, defenderEvasion: 5, procMultiplier: 1 }; const a = defenderGlyphDecision(base, r); const b = defenderGlyphDecision({ ...base, stone: false, displacement: true }, r); const c = defenderGlyphDecision({ ...base, damage: 0 }, r); const d = defenderGlyphDecision({ ...base, stone: false }, r); return a.damage === Math.ceil(10 * stoneGlyphReduction(10, 5, 1)) && !a.displace && b.damage === 10 && b.displace && draws.length === 1 && Math.abs(draws[0]! - 1 / 20) < 1e-9 && c.damage === 0 && !d.displace && d.damage === 10; })());
check('the defender-glyph decisions are dispatched through the shared runtime and the seam keeps no inline copy', /kind: 'glyph-decision'; inputs: DefenderGlyphInputs; randomId: number/.test(adapter) && /case 'glyph-decision':[\s\S]*?defenderGlyphDecision\(command\.inputs, random\)/.test(adapter) && /runGlyphDecision\(\{/.test(seamsSrc) && !/stoneGlyphReduction\(/.test(seamsSrc) && !/displacementProcChance\(/.test(seamsSrc));

check('the hit cue plays from presentLandedHit, not from a resolution seam', (() => { const i = seamsSrc.indexOf('openLandedHit(this'); const j = seamsSrc.indexOf('applyPostCurveAbsorbs(this'); const k = seamsSrc.indexOf('presentLandedHit(this'); return i > 0 && !/audio\.cue\('hit'/.test(seamsSrc.slice(i, j)) && /audio\.cue\('hit'/.test(seamsSrc.slice(k, k + 700)); })());

check('defenseCuts: the Skeleton ward takes 2 (floored at 0), ShieldOfLight then takes NormalIntRange(1+r, 2+2r), each only while the hit is positive', (() => { const draws: [number, number][] = []; const r = { float: () => 0, normalRange: (a: number, b: number) => { draws.push([a, b]); return 3; }, range: () => 0, int: () => 0, chance: () => true }; const base = { damage: 10, skeletonWard: false, shieldOfLight: false, shieldOfLightRank: 2 }; return defenseCuts({ ...base, skeletonWard: true }, r) === 8 && defenseCuts({ ...base, damage: 1, skeletonWard: true }, r) === 0 && draws.length === 0 && defenseCuts({ ...base, shieldOfLight: true }, r) === 7 && draws.length === 1 && draws[0]![0] === 3 && draws[0]![1] === 6 && defenseCuts({ ...base, damage: 2, skeletonWard: true, shieldOfLight: true }, r) === 0 && draws.length === 1 && defenseCuts(base, r) === 10; })());
check('the hero and ally defense cuts are dispatched through the shared runtime and the seam keeps no inline copy', /kind: 'defense-cuts'; inputs: DefenseCutInputs; randomId: number/.test(adapter) && /case 'defense-cuts':[\s\S]*?defenseCuts\(command\.inputs, random\)/.test(adapter) && (seamsSrc.match(/runDefenseCuts\(\{/g) ?? []).length === 2 && !/shieldOfLightRange\(/.test(seamsSrc));

check('the natural-regeneration tick (heal + LockedFloor clock) is dispatched through the shared runtime and the scene keeps no inline copy', /kind: 'natural-regeneration'; inputs: NaturalRegenerationInput/.test(adapter) && /case 'natural-regeneration':[\s\S]*?naturalRegenerationTurn\(command\.inputs\)/.test(adapter) && (() => { const loop = readFileSync('src/scenes/dungeon/turnLoopAiming.ts', 'utf8'); return /runNaturalRegeneration\(\{/.test(loop) && !/tickLockedFloor\(/.test(loop) && !/regenerationDelay\(/.test(loop); })());

check('where a thrown item lands is dispatched through the shared runtime (the level predicates stay behind a handle)', /kind: 'throw-landing'; path: Cell\[\]; worldId: number/.test(adapter) && /case 'throw-landing':[\s\S]*?throwLanding\(command\.path, world\.blocked, world\.occupied\)/.test(adapter) && (() => { const t = readFileSync('src/scenes/dungeon/hero/dropThrowScene.ts', 'utf8'); return /runThrowLanding\(path, \{/.test(t) && !/throwLanding\(path/.test(t.replace(/runThrowLanding/g, '')); })());

if (failed > 0) { console.log(`verifyAttackGates: ${failed} FAILED`); process.exit(1); }
console.log('verifyAttackGates: OK');
