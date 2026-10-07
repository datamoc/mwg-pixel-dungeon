import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

/**
 * Hero subclass passives, pinned against the real Java source (tag `v3.3.8`):
 * `actors/buffs/Berserk.java`, `Combo.java`, `Momentum.java`,
 * `MonkEnergy.java`, `SoulMark.java`, `SnipersMark.java`,
 * `items/wands/Wand.java#wandProc`, `actors/mobs/Mob.java#defenseProc`,
 * `actors/hero/Hero.java` (SNIPER case, freerun accuracy, combo hooks),
 * `actors/Char.java` (sniper armor pierce, freerun momentum gain),
 * `items/weapon/melee/MagesStaff.java#proc`, and the subclass-relevant
 * `Talent` descs (CLEAVE, SOUL_EATER, SOUL_SIPHON, SHARED_UPGRADES,
 * EVASIVE_ARMOR, PROJECTILE_MOMENTUM, UNENCUMBERED_SPIRIT).
 */
export function verifySubclassPassives(require, check) {
	const {
		berserkMaxPower, berserkAccruePower, berserkDecayPower, berserkDamageFactor,
		berserkShieldBoost, berserkShieldDrain, BERSERK_TURN_RECOVERY_START,
		BERSERK_LEVEL_RECOVERY_START, COMBO_HIT_WINDOW, comboKillWindow,
		COMBO_MOVE_THRESHOLDS, warlockMarkThreshold,
		soulMarkHeal, soulEaterOnEatChance, sniperMarkDuration, sniperMarkBonus,
		SNIPER_MARK_BASE_DURATION, sniperSpecialDamage, sniperSpecialDelay,
		momentumDecay, MOMENTUM_MAX_STACKS,
		freerunTurns, freerunCooldown,
		projectileMomentumAccuracy, monkEnergyBaseGain, monkEnergyCap,
		unencumberedEnergyMultiplier, BATTLEMAGE_STAFF_PARTIAL_CHARGE,
	} = require('./simulation/subclassPassives');
	// R115 moved the two freerun transitions out of `subclassPassives` into the buff's own
	// module (`Momentum.speedMultiplier()`/`evasionBonus()` now gate on the live state).
	const { momentumEvasion, momentumSpeedFactor, NEW_MOMENTUM } = require('./simulation/momentum');
	//`soulMarkDuration` lives only in `talentEffects` (the Warlock mark's live rule): the
	//`subclassPassives` fork was dead duplication with a clamped body, so require the survivor.
	const { soulMarkDuration } = require('./talentEffects');

	check('berserk rage accrues (damage/HT)/4 under the endless-rage cap', () => {
		assert.equal(berserkMaxPower(0), 1);
		assert.ok(Math.abs(berserkMaxPower(3) - 1.5001) < 1e-9);
		//40 damage on 40 max HP: (40/40)/4 = 0.25.
		assert.equal(berserkAccruePower(0, 40, 40, 1), 0.25);
		//Cap holds: 0.9 + 0.25 clamps to 1 without the talent.
		assert.equal(berserkAccruePower(0.9, 40, 40, 1), 1);
		//With endless rage 3 the same hit keeps climbing past 1.
		assert.equal(berserkAccruePower(0.9, 40, 40, berserkMaxPower(3)), 1.15);
	});

	check('berserk rage decays gate(0.1, power, 1) x 0.05 x (HP/HT)^2, slower when hurt', () => {
		//Full HP, power 1: 1 x 0.05 x 1 = 0.05.
		assert.ok(Math.abs(berserkDecayPower(1, 40, 40) - 0.95) < 1e-9);
		//Half HP: 0.05 x 0.25 = 0.0125 - fades four times slower.
		assert.ok(Math.abs(berserkDecayPower(1, 20, 40) - 0.9875) < 1e-9);
		//Below 0.1 power the gate floors the drain rate at 0.1 x 0.05 = 0.005, so 0.05 - 0.005
		//(the pin said 0.0475 - an arithmetic slip in a file that has no caller and was never run;
		//Berserk.java 136 gate(0.1, power, 1) * 0.05 * (HP/HT)^2 gives 0.045, corrected with R115).
		assert.ok(Math.abs(berserkDecayPower(0.05, 40, 40) - 0.045) < 1e-9);
	});

	check('berserk damage factor caps at x1.5 with 50% at full rage', () => {
		assert.equal(berserkDamageFactor(10, 0), 10);
		assert.equal(berserkDamageFactor(10, 1), 15);
		assert.equal(berserkDamageFactor(10, 2), 15);
		assert.equal(berserkDamageFactor(10, 0.5), 12.5);
	});

	check('berserk shield scales 1/1.5/2/2.5/3x at 100/37/20/9/0% HP', () => {
		//Full HP, no armor: round(8 x 1) = 8.
		assert.equal(berserkShieldBoost(40, 40, 0, 1), 8);
		//Empty HP: round(8 x 3) = 24.
		assert.equal(berserkShieldBoost(0, 40, 0, 1), 24);
		//Armor adds 2 per buffed level before the multiplier.
		assert.equal(berserkShieldBoost(0, 40, 3, 1), 42);
		//Endless-rage over-cap multiplies again.
		assert.equal(berserkShieldBoost(0, 40, 0, 1.5), 36);
		//BERSERK-state drain is ceil(2.5% of shielding).
		assert.equal(berserkShieldDrain(40), 1);
		assert.equal(berserkShieldDrain(100), 3);
		assert.equal(BERSERK_TURN_RECOVERY_START, 100);
		assert.equal(BERSERK_LEVEL_RECOVERY_START, 4);
	});

	check('gladiator combo refreshes to 5 per hit, 15/30/45 on a kill', () => {
		assert.equal(COMBO_HIT_WINDOW, 5);
		//15/30/45 = 15 + 15 x Cleave rank (the rank-1 pin said 15, contradicting this check's\n\t\t//own title - an arithmetic slip in a file that has no caller and was never run).\n\t\tassert.equal(comboKillWindow(0), 15);\n\t\tassert.equal(comboKillWindow(1), 30);\n\t\tassert.equal(comboKillWindow(2), 45);
		assert.deepEqual(COMBO_MOVE_THRESHOLDS, [2, 4, 6, 8, 10]);
	});

	check('warlock wand mark is 1 - 0.92^x plus 7%, duration 10 + wand level', () => {
		//Level-0 wand, one charge: 0.92 - 0.07 = 0.85 threshold (15% to mark).
		assert.ok(Math.abs(warlockMarkThreshold(0, 1) - 0.85) < 1e-9);
		//Level-3 wand, one charge: 0.92^4 - 0.07.
		assert.ok(Math.abs(warlockMarkThreshold(3, 1) - (Math.pow(0.92, 4) - 0.07)) < 1e-9);
		assert.equal(soulMarkDuration(0), 10);
		assert.equal(soulMarkDuration(3), 13);
		//Single source: the subclassPassives fork is gone, so its module must not define one.
		const passives = readFileSync(new URL('../src/simulation/subclassPassives.ts', import.meta.url), 'utf8');
		assert.ok(!/export function soulMarkDuration/.test(passives), 'no soulMarkDuration fork in subclassPassives');
	});

	check('soul-marked damage heals ceil(0.4 x restoration), satiety on top', () => {
		//10 damage on a 20-HP mark: ceil(10 x 0.4) = 4, no talent satiety.
		assert.deepEqual(soulMarkHeal(10, 20, 0, true, 0, 0), { heal: 4, satiety: 0 });
		//Overkill clamps to HP + shielding: 100 damage on 6 HP + 4 shield = 4 heal... ceil(10 x 0.4).
		assert.deepEqual(soulMarkHeal(100, 6, 4, true, 0, 0), { heal: 4, satiety: 0 });
		//Allied damage at soul siphon 3: round(10 x 0.4) = 4, heal ceil(4 x 0.4) = 2.
		assert.deepEqual(soulMarkHeal(10, 20, 0, false, 3, 0), { heal: 2, satiety: 0 });
		//Soul eater 2 feeds 10 x 2/3 satiety alongside the same 4 heal.
		const fed = soulMarkHeal(10, 20, 0, true, 0, 2);
		assert.equal(fed.heal, 4);
		assert.ok(Math.abs(fed.satiety - 20 / 3) < 1e-9);
		assert.equal(soulEaterOnEatChance(3), 0.3);
	});

	check('soul-marked hits feed hunger and heal through presentLandedHit (R036-a)', () => {
		//`Mob.defenseProc()`'s SoulMark branch (`Mob.java:745-763`, tag `v3.3.8`):
		//`restoration = min(damage, HP + shielding())`, scaled by `0.4*SOUL_SIPHON/3`
		//for a non-hero attacker; hunger takes `restoration*SOUL_EATER/3` and the hero
		//heals `ceil(restoration*0.4)` capped at HT with the healing floater.
		const seams = readFileSync(new URL('../src/scenes/dungeon/attackSeams.ts', import.meta.url), 'utf8');
		assert.match(seams, /defender\.buffs\['soulmark'\] !== undefined && !.*isHero.*&& damage > 0/,
			'the mark gate keys on a landed hit on a marked non-hero defender');
		assert.match(seams, /soulMarkHeal\(damage, defender\.hp \+ damage, 0,/,
			'pre-blow restoration is reconstructed as hp + damage (damage already applied, shields drained)');
		assert.match(seams, /this\.hunger = Math\.max\(0, this\.hunger - mark\.satiety\)/,
			'the Soul Eater satiety share feeds hunger');
		assert.match(seams, /if \(mark\.heal > 0 && this\.hero\.hp < this\.hero\.maxHp\) \{[\s\S]*?this\.hero\.hp \+= healed;[\s\S]*?this\.showHeal\(this\.hero, healed\);/,
			'the heal caps at max HP and shows the healing floater');
	});

	check("soul-marked deaths raise a Corrupted Wraith ally (R036-b)", () => {
		//`Mob.die()` (`Mob.java:911-927`, tag `v3.3.8`): the mark is snapshotted
		//before `super.die()`; a non-Wraith victim rolls `0.4*NECROMANCERS_MINIONS/3`
		//and on success raises a Wraith with `Corruption` plus the FOV-gated
		//`ShadowParticle.CURSE` burst and the CURSED cue.
		const deaths = readFileSync(new URL('../src/scenes/dungeon/deathSaveRefresh.ts', import.meta.url), 'utf8');
		assert.match(deaths, /creature\.buffs\['soulmark'\] !== undefined && creature\.kind !== 'wraith' && creature\.kind !== 'dustWraith'[\s\S]*?Random\.float\(\) < 0\.4 \* this\.talentRank\('necromancers_minions'\) \/ 3/,
			'the marked-death gate excludes Wraiths and rolls 0.4*NECROMANCERS_MINIONS/3');
		assert.match(deaths, /const wraith = this\.spawnWraithAt\('wraith', creature\.x, creature\.y\)/,
			'the ally rises on the victim cell');
		assert.match(deaths, /wraith\.isAlly = true;[\s\S]*?wraith\.buffs = \{\};[\s\S]*?wraith\.sleeping = false;/,
			'Java Corruption buff rides the wand-conversion ally stand-in, awake with cleared buffs');
		assert.match(deaths, /spawnTrapSpecks\(this\.effectLayer, this\.effectBursts, wraith\.x, wraith\.y, 'ooze'\)/,
			'the dark burst stands in for ShadowParticle.CURSE (no shadow film in the backend)');
		assert.match(deaths, /runState\.audio\.cue\('cursed', 0\.7\)/,
			'the CURSED cue plays for a visible rise');
	});

	check("sniper mark lasts 4 + min(2 x ranks, weapon level), bonus a sixth of it", () => {
		assert.equal(SNIPER_MARK_BASE_DURATION, 4);
		assert.equal(sniperMarkDuration(0, 5), 4);
		assert.equal(sniperMarkBonus(0, 5), 0);
		//Rank 2, +5 weapon: min(4, 5) = 4 -> 8 turns, 4/6 bonus.
		assert.equal(sniperMarkDuration(2, 5), 8);
		assert.ok(Math.abs(sniperMarkBonus(2, 5) - 4 / 6) < 1e-9);
		//Rank 1 caps the bonus at 2 even for a +9 weapon.
		assert.equal(sniperMarkDuration(1, 9), 6);
	});

	check('sniper specials scale (1 + bonus), then 0.667/0.5/distance up to 3x (R051)', () => {
		//`SpiritBow.damageRoll()`'s `sniperSpecial` branch (`SpiritBow.java:222-243`,
		//tag `v3.3.8`): `round(damage * (1 + bonus))`, then NONE `round(x * 0.667)`,
		//SPEED `round(x * 0.5)` (a 3-arrow flurry), DAMAGE `round(x * min(3, 1.2 *
		//1.125^distance))` on the full path length, with delays 0/1/2.
		assert.equal(sniperSpecialDamage(10, 0, 'none', 5), 7);
		assert.equal(sniperSpecialDamage(10, 0, 'speed', 5), 5);
		assert.equal(sniperSpecialDamage(10, 2 / 3, 'none', 5), 11);
		assert.equal(sniperSpecialDamage(10, 0, 'damage', 0), 12);
		assert.equal(sniperSpecialDamage(10, 0, 'damage', 9), 30);
		assert.equal(sniperSpecialDelay('none'), 0);
		assert.equal(sniperSpecialDelay('speed'), 1);
		assert.equal(sniperSpecialDelay('damage'), 2);
	});

	check("sniper mark applies on pile-thrown hits and fires augment specials (R051)", () => {
		//`Hero.attackProc()`'s SNIPER case (`Hero.java:1504-1528`) plus the mark's own
		//clock and `SnipersMark.doAction()` (`SnipersMark.java:110-141`, tag `v3.3.8`).
		const aiming = readFileSync(new URL('../src/scenes/dungeon/turnLoopAiming.ts', import.meta.url), 'utf8');
		const bow = readFileSync(new URL('../src/scenes/dungeon/hero/spiritBow.ts', import.meta.url), 'utf8');
		assert.match(bow, /this\.sniperMark = applySniperMark\(this\.sniperMark, target\.id, this\.talentRank\('shared_upgrades'\)/,
			'a landed pile-thrown hit prolongs the mark with the pile level');
		assert.match(aiming, /this\.sniperMarkTurn\(\);/,
			'the mark ticks in the hero buff phase');
		const mark = readFileSync(new URL('../src/scenes/dungeon/hero/sniperMark.ts', import.meta.url), 'utf8');
		assert.match(mark, /if \(this\.subclass\(\) !== 'sniper' \|\| !carried\) return;/,
			'only the Sniper marks, and only with a real pile (no improvised stones)');
		assert.match(mark, /bonus: sniperMarkBonus\(rank, thrownLevel\),[\s\S]*?turns: sniperMarkDuration\(rank, thrownLevel\),/,
			'the pile level - not the hero level - scales duration and bonus');
		assert.match(mark, /const shots = mode === 'speed' \? 3 : 1;/,
			'the volley fires three arrows');
		assert.match(mark, /sniperSpecialDamage\(base, bonus, mode, pathDistance\)/,
			'the special rides the augment damage curve, not the ordinary curve');
		assert.match(mark, /rollHit\(this\.hero, target, false, false, bowAccFactor\)/,
			'the DAMAGE special forces the hit through the Infinity gate');
		const bar = readFileSync(new URL('../src/ui/toolbar.ts', import.meta.url), 'utf8');
		assert.match(bar, /setSniperMark\(label: string \| null\): boolean/,
			'the action-indicator button shows the augment action name while live');
	});

	check('momentum decays by thirds, freerun spends 2 turns per stack', () => {
		assert.equal(MOMENTUM_MAX_STACKS, 10);
		assert.equal(momentumDecay(10), 7);
		//Momentum.java 81: gate(0, stacks - 1, round(stacks x 0.667)) -> 3 stacks decay to\n\t\t//2 (the pin said 1 - an arithmetic slip in a file that has no caller and was never run).\n\t\tassert.equal(momentumDecay(3), 2);
		assert.equal(momentumDecay(1), 0);
		assert.equal(freerunTurns(7), 14);
		assert.equal(freerunCooldown(7), 38);
		//`Momentum.speedMultiplier()`: x2 while the run is live on an attached buff, else 1.
		assert.equal(momentumSpeedFactor({ ...NEW_MOMENTUM, attached: true, freerunTurns: 2 }, false, 0), 2);
		assert.equal(momentumSpeedFactor(NEW_MOMENTUM, false, 0), 1);
		//Level-20 freerunner: floor(20/2) = 10, plus 3 x 2 excess STR, while freerunning.
		assert.equal(momentumEvasion({ ...NEW_MOMENTUM, attached: true, freerunTurns: 2 }, 20, 2, 3), 16);
		assert.equal(projectileMomentumAccuracy(2), 2);
	});

	check('monk energy pays 5/3/1/0.5 under max(10, 5 + lvl/2)', () => {
		assert.equal(monkEnergyBaseGain({ boss: true, miniboss: false, halfEnergy: false }), 5);
		assert.equal(monkEnergyBaseGain({ boss: false, miniboss: true, halfEnergy: false }), 3);
		assert.equal(monkEnergyBaseGain({ boss: false, miniboss: false, halfEnergy: true }), 0.5);
		assert.equal(monkEnergyBaseGain({ boss: false, miniboss: false, halfEnergy: false }), 1);
		assert.equal(monkEnergyCap(1), 10);
		assert.equal(monkEnergyCap(30), 20);
		//Rank 3, tier-1 armor and weapon: 1 + 1 + 1 = triple energy.
		assert.equal(unencumberedEnergyMultiplier(3, 1, 1, true), 3);
		//Rank 1, tier-4 armor and no melee weapon: no bonus.
		assert.equal(unencumberedEnergyMultiplier(1, 4, 5, false), 1);
		//Rank 2, tier-2 armor only: 1.75x.
		assert.equal(unencumberedEnergyMultiplier(2, 2, 9, false), 1.75);
		assert.equal(BATTLEMAGE_STAFF_PARTIAL_CHARGE, 0.5);
	});
}

// Self-run: `node tools/verifySubclassPassives.mjs` transpiles the three scene-free modules
// into a temp tree (the same compile() scheme as verifyItemWorkflows) and runs every check.
// The file used to only export its function, so the test:pins entry passed without running.
{
	const out = mkdtempSync(join(tmpdir(), 'spd-subclass-'));
	writeFileSync(join(out, 'package.json'), '{"type":"commonjs"}');
	const compileSelf = (source, destination) => {
		const target = join(out, destination);
		mkdirSync(dirname(target), { recursive: true });
		writeFileSync(target, ts.transpileModule(readFileSync(new URL(`../${source}`, import.meta.url), 'utf8'), {
			compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, rewriteRelativeImportExtensions: true },
		}).outputText);
	};
	compileSelf('src/simulation/subclassPassives.ts', 'simulation/subclassPassives.js');
	compileSelf('src/simulation/momentum.ts', 'simulation/momentum.js');
	compileSelf('src/talentEffects.ts', 'talentEffects.js');
	writeFileSync(join(out, 'harness.cjs'), 'module.exports = {};');
	const selfRequire = createRequire(join(out, 'harness.cjs'));
	let failed = 0;
	verifySubclassPassives(selfRequire, (name, fn) => {
		try { fn(); console.log(`PASS ${name}`); }
		catch (error) { failed += 1; console.log(`FAIL ${name}: ${error.message}`); }
	});
	if (failed > 0) { console.log(`verifySubclassPassives: ${failed} FAILED`); process.exit(1); }
	console.log('verifySubclassPassives: OK');
}
