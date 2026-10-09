import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * R124's framework half, with mwg 0.25.0: the `SimulationRuntime` facade shares the scene's real
 * random stream (`Random.active()`) and turn queue instead of a numeric handle to
 * `simulationRandom` and a private empty `Scheduler`.
 * Pins `adapters/simulationStreams.ts` and the stream/scheduler binding in `adapters/gameSimulation.ts`.
 */
export function verifySimulationStreams(require, check) {
	const { Random, Generator } = require('mwg');
	const { Scheduler, validateSimulationReplay } = require('mwg/simulation');
	const { simulationRandom } = require('./adapters/mwgRandom');
	const { generatorRandom, liveRandomLeases } = require('./adapters/simulationStreams');
	const sim = require('./adapters/gameSimulation');
	const { dartTrapDamage } = require('./simulation/trapDamage');
	const { heroFallLanding } = require('./simulation/chasmJump');

	/** Draw from `random` in a fixed interleaving of all five methods. */
	const drawAll = (random) => [random.float(7), random.normalRange(2, 9), random.range(1, 6), random.int(3, 11), random.chance(0.4), random.range(0, 99), random.int(0, 5)];

	check('generatorRandom(g) draws are the free Random.* functions, draw for draw, on every method', () => {
		for (const seed of [1, 20260917, 123456789]) {
			Random.push(seed);
			const viaFree = [drawAll(simulationRandom), drawAll(simulationRandom)];
			const afterFree = Random.active().getState();
			Random.pop();
			const g = new Generator(seed);
			const viaGen = [drawAll(generatorRandom(g)), drawAll(generatorRandom(g))];
			assert.deepEqual(viaGen, viaFree, `seed ${seed}`);
			assert.deepEqual(g.getState(), afterFree, `seed ${seed}: same number of 32-bit words consumed`);
		}
	});

	check('an ambient command draws from Random.active() itself: result and consumed stream match calling the rule directly', () => {
		const armor = [1, 3];
		Random.push(777);
		const expected = [dartTrapDamage(armor, simulationRandom), heroFallLanding(30, 40, simulationRandom)];
		const expectedState = Random.active().getState();
		const expectedNext = Random.int(1000);
		Random.pop();
		Random.push(777);
		const got = [sim.runDartTrapDamage(armor, simulationRandom), sim.runFallLanding(30, 40, simulationRandom)];
		assert.deepEqual(got, expected);
		assert.deepEqual(Random.active().getState(), expectedState, 'the very generator the scene draws from was consumed, by the same number of words');
		assert.equal(Random.int(1000), expectedNext, 'the scene stream continues exactly where the rule left it');
		Random.pop();
	});

	check('trap-hit-damage (ExplosiveTrap / Rockfall): the trap roll then the armor roll off the ambient stream, same as the pure rule; sources are the scene call sites', () => {
		const { trapHitDamage } = require('./simulation/trapDamage');
		Random.push(31);
		const expected = [trapHitDamage(5, 12, [1, 6], simulationRandom), trapHitDamage(9, 20, [0, 0], simulationRandom)];
		const expectedNext = Random.int(1000);
		Random.pop();
		Random.push(31);
		const got = [sim.runTrapHitDamage(5, 12, [1, 6], simulationRandom), sim.runTrapHitDamage(9, 20, [0, 0], simulationRandom)];
		assert.deepEqual(got, expected);
		assert.equal(Random.int(1000), expectedNext, 'exactly two normalRange draws per hit, none extra');
		Random.pop();
		const traps = readFileSync(new URL('../src/scenes/dungeon/environmentFireTraps.ts', import.meta.url), 'utf8');
		assert.equal((traps.match(/runTrapHitDamage\(/g) ?? []).length, 4, 'both explosive-trap hits, rockfall and the mob blast route through the runtime');
		assert.ok(!/[^n]trapHitDamage\(/.test(traps), 'no direct pure-rule call left in the scene');
	});

	check('trap-bleed (Gripping / Flashing): one armor draw off the ambient stream, same value and stream position as the pure rule; both scene call sites route', () => {
		const { grippingTrapBleed, flashingTrapBleed } = require('./simulation/trapDamage');
		Random.push(59);
		const expected = [grippingTrapBleed(7, [0, 8], simulationRandom), flashingTrapBleed(9, [2, 10], simulationRandom)];
		const expectedNext = Random.int(1000);
		Random.pop();
		Random.push(59);
		const got = [sim.runTrapBleed('gripping', 7, [0, 8], simulationRandom), sim.runTrapBleed('flashing', 9, [2, 10], simulationRandom)];
		assert.deepEqual(got, expected);
		assert.equal(Random.int(1000), expectedNext, 'one normalRange (two floats) per bleed');
		Random.pop();
		assert.match(readFileSync(new URL('../src/scenes/dungeon/environmentFireTraps.ts', import.meta.url), 'utf8'), /runTrapBleed\('gripping', this\.depth/);
		assert.match(readFileSync(new URL('../src/scenes/dungeon/cityHallsTraps.ts', import.meta.url), 'utf8'), /runTrapBleed\('flashing', scene\.depth/);
	});

	check('proc-roll fireImbue / shieldOfLightCut: integer draws (int(2), int(6)) off the ambient stream, not chance(); the seam keeps no inline Random.int', () => {
		const { procRoll } = require('./simulation/attackProcRolls');
		Random.push(88);
		const expected = [Random.int(0, 2) === 0, Random.int(0, 6) < 1 + 2, Random.int(0, 2) === 0];
		const expectedNext = Random.int(1000);
		Random.pop();
		Random.push(88);
		const got = [sim.runProcRoll({ proc: 'fireImbue' }, simulationRandom), sim.runProcRoll({ proc: 'shieldOfLightCut', rank: 2 }, simulationRandom), sim.runProcRoll({ proc: 'fireImbue' }, simulationRandom)];
		assert.deepEqual(got, expected);
		assert.equal(Random.int(1000), expectedNext, 'one draw each');
		Random.pop();
		const scripted = (v) => ({ ...simulationRandom, int: () => v });
		assert.equal(procRoll({ proc: 'shieldOfLightCut', rank: 1 }, scripted(1)), true);
		assert.equal(procRoll({ proc: 'shieldOfLightCut', rank: 1 }, scripted(2)), false, 'rank 1 cuts on 0 and 1 only (33%)');
		assert.equal(procRoll({ proc: 'fireImbue' }, scripted(1)), false);
		const seams = readFileSync(new URL('../src/scenes/dungeon/attackSeams.ts', import.meta.url), 'utf8');
		assert.ok(!/Random\.int\(2\) === 0\) reigniteBuff\(defender, 'burning'\)/.test(seams) && !/Random\.int\(0, 6\) < 1 \+ this\.talentRank\('shield_of_light'\)/.test(seams));
	});

	check('dm200-vent-roll: one Random.Int(100/distance) draw only when distance >= 1, bound clamped to 1, ambient stream, called before canVent', () => {
		const { dm200VentRoll } = require('./simulation/dm200Vent');
		const bounds = [];
		const spy = { ...simulationRandom, int: (min, max) => { bounds.push([min, max]); return 0; } };
		assert.equal(dm200VentRoll(0, spy), false);
		assert.deepEqual(bounds, [], 'distance < 1 short-circuits before any draw');
		assert.equal(dm200VentRoll(4, spy), true);
		assert.equal(dm200VentRoll(250, spy), true);
		assert.deepEqual(bounds, [[0, 25], [0, 1]], 'floor(100 / distance), never below 1 (Java would throw past 100)');
		Random.push(404);
		const expected = [1, 2, 7, 30].map((d) => Random.int(0, Math.max(1, Math.floor(100 / d))) === 0);
		const expectedNext = Random.int(1000);
		Random.pop();
		Random.push(404);
		const got = [1, 2, 7, 30].map((d) => sim.runDm200VentRoll(d, simulationRandom));
		assert.deepEqual(got, expected);
		assert.equal(Random.int(1000), expectedNext);
		Random.pop();
		const ai = readFileSync(new URL('../src/scenes/dungeon/monsters/monsterAi.ts', import.meta.url), 'utf8');
		assert.match(ai, /if \(runDm200VentRoll\(distance, simulationRandom\)\s*&& this\.dm200CanVent\(monster, enemy\)\)/);
		assert.ok(!/Random\.int\(Math\.max\(1, Math\.floor\(100 \/ distance\)\)\)/.test(ai));
	});

	check('ai-roll: debuff coin, Eye beam cooldown and Random.element pick draw exactly what the scene drew (int(0,2), 4+int(0,3), int(0,len)), ambient stream, empty list draws nothing', () => {
		Random.push(515);
		const expected = [Random.int(2) === 0, Random.int(2) === 0, 4 + Random.int(3), 4 + Random.int(3)];
		const items = ['a', 'b', 'c', 'd', 'e'];
		const picks = [Random.element(items), Random.element(items), Random.element(items)];
		const expectedNext = Random.int(1000);
		Random.pop();
		Random.push(515);
		const got = [
			sim.runAiRoll({ roll: 'debuffCoin' }, simulationRandom).hit,
			sim.runAiRoll({ roll: 'debuffCoin' }, simulationRandom).hit,
			sim.runAiRoll({ roll: 'eyeBeamCooldown' }, simulationRandom).cooldown,
			sim.runAiRoll({ roll: 'eyeBeamCooldown' }, simulationRandom).cooldown,
		];
		assert.deepEqual(got, expected);
		assert.deepEqual([sim.runPickElement(items, simulationRandom), sim.runPickElement(items, simulationRandom), sim.runPickElement(items, simulationRandom)], picks);
		assert.equal(Random.int(1000), expectedNext, 'one draw each, nothing extra');
		const stateBefore = Random.active().getState();
		assert.equal(sim.runPickElement([], simulationRandom), null);
		assert.deepEqual(Random.active().getState(), stateBefore, 'an empty list draws nothing (mwg element)');
		Random.pop();
		for (const f of ['monsterAi.ts']) {
			const ai = readFileSync(new URL('../src/scenes/dungeon/monsters/' + f, import.meta.url), 'utf8');
			assert.ok(!/Random\.int\(0, 2\) === 0/.test(ai) && !/4 \+ Random\.int\(3\)/.test(ai) && !/Random\.element\(UNSTABLE_DELEGATES|Random\.element\(candidates\) \?\? null/.test(ai), 'monster AI rolls go through the runtime');
		}
		for (const f of ['attackSeams.ts', 'hero/armorAbilityUse.ts', 'hero/elementalStrikeAbility.ts']) {
			assert.ok(!/Random\.element\(UNSTABLE_DELEGATES\)/.test(readFileSync(new URL('../src/scenes/dungeon/' + f, import.meta.url), 'utf8')), f);
		}
	});

	check('ai-roll tenguAbility: one pick-loop iteration of Tengu.useAbility draws exactly the scene\'s old Random.int(2)*2 / int(3) pick plus the int(10) repeat check only on a repeat; scripted first two casts draw nothing', () => {
		const old = (used, last, stronger) => {
			let a;
			if (used === 0) a = 0; else if (used === 1) a = 2; else if (stronger) a = Random.int(2) * 2; else a = Random.int(3);
			return { ability: a, rerolled: a === last && Random.int(10) !== 0 };
		};
		for (const stronger of [false, true]) for (const used of [0, 1, 2, 5]) for (const last of [-1, 0, 1, 2]) for (const seed of [11, 12, 13, 14, 15, 16]) {
			Random.push(seed);
			const expected = old(used, last, stronger);
			const expectedState = Random.active().getState();
			Random.pop();
			Random.push(seed);
			const got = sim.runAiRoll({ roll: 'tenguAbility', used, last, stronger }, simulationRandom);
			assert.deepEqual({ ability: got.ability, rerolled: got.rerolled }, expected, `used=${used} last=${last} stronger=${stronger} seed=${seed}`);
			assert.deepEqual(Random.active().getState(), expectedState, 'same number of words consumed');
			Random.pop();
		}
		Random.push(3);
		const before = Random.active().getState();
		sim.runAiRoll({ roll: 'tenguAbility', used: 0, last: -1, stronger: false }, simulationRandom);
		sim.runAiRoll({ roll: 'tenguAbility', used: 1, last: -1, stronger: true }, simulationRandom);
		assert.deepEqual(Random.active().getState(), before, 'the scripted first two casts draw nothing');
		Random.pop();
		const ai = readFileSync(new URL('../src/scenes/dungeon/monsters/monsterAi.ts', import.meta.url), 'utf8');
		assert.ok(ai.includes("runAiRoll({ roll: 'tenguAbility'") && !/Random\.int\(2\) \* 2/.test(ai), 'tenguUseAbility rolls through the runtime');
	});

	check('pick-element sweep: the bee wander step, the Newborn target, the mimic steal sample, the Tengu cell spawn and the AI-world pickElement all go through runPickElement; one int(length) draw each, none on an empty list', () => {
		for (const length of [1, 2, 7, 8]) for (const seed of [21, 22, 23, 24]) {
			const items = Array.from({ length }, (_, i) => `c${i}`);
			Random.push(seed);
			const expected = [Random.element(items), Random.element(items)];
			const expectedState = Random.active().getState();
			Random.pop();
			Random.push(seed);
			assert.deepEqual([sim.runPickElement(items, simulationRandom), sim.runPickElement(items, simulationRandom)], expected);
			assert.deepEqual(Random.active().getState(), expectedState, 'same number of words consumed');
			Random.pop();
		}
		const ai = readFileSync(new URL('../src/scenes/dungeon/monsters/monsterAi.ts', import.meta.url), 'utf8');
		assert.ok(!/Random\.element\(/.test(ai) && !/Random\.int\(steps\.length\)/.test(ai), 'monsterAi.ts has no inline Random.element left');
		assert.equal((ai.match(/runPickElement\(/g) ?? []).length >= 7, true, 'the delegate, wraith, bee, newborn, mimic, Tengu spawn and AI-world picks');
	});

	check('ai-roll chance: a statue enchantment proc coin is one Random.chance(p) draw (result and consumed words), p of 0 and 1 included; statueEnchantProc has no inline Random.chance left', () => {
		for (const p of [0, 0.05, 0.25, 0.5, 0.9, 1]) for (const seed of [31, 32, 33]) {
			Random.push(seed);
			const expected = [Random.chance(p), Random.chance(p), Random.chance(p)];
			const expectedState = Random.active().getState();
			Random.pop();
			Random.push(seed);
			const got = [1, 2, 3].map(() => sim.runAiRoll({ roll: 'chance', probability: p }, simulationRandom).hit);
			assert.deepEqual(got, expected, `p=${p} seed=${seed}`);
			assert.deepEqual(Random.active().getState(), expectedState, 'same number of words consumed');
			Random.pop();
		}
		const ai = readFileSync(new URL('../src/scenes/dungeon/monsters/monsterAi.ts', import.meta.url), 'utf8');
		assert.ok(!/Random\.chance\(/.test(ai.replace(/`Random\.chance\(p\)`/g, '')), 'monsterAi.ts draws its coins through the runtime');
		assert.equal((ai.match(/chanceRoll\(/g) ?? []).length, 8, 'the eight enchantment coins');
	});

	check('ai-roll cooldowns: the succubus blink reset is Random.IntRange(4, 6) and the ripper leap reset Random.NormalIntRange(2, 4), draw for draw on the ambient stream; the call sites no longer reach the pure functions directly', () => {
		for (const seed of [41, 42, 43, 44, 45]) {
			Random.push(seed);
			const expected = [Random.range(4, 6), Random.normalRange(2, 4), Random.range(4, 6)];
			const expectedState = Random.active().getState();
			Random.pop();
			Random.push(seed);
			const got = [
				sim.runAiRoll({ roll: 'succubusBlinkCooldown' }, simulationRandom).cooldown,
				sim.runAiRoll({ roll: 'ripperLeapCooldown' }, simulationRandom).cooldown,
				sim.runAiRoll({ roll: 'succubusBlinkCooldown' }, simulationRandom).cooldown,
			];
			assert.deepEqual(got, expected, `seed ${seed}`);
			assert.deepEqual(Random.active().getState(), expectedState, 'same number of words consumed');
			assert.ok(got.slice(0, 1).every((c) => c >= 4 && c <= 6) && got[1] >= 2 && got[1] <= 4);
			Random.pop();
		}
		const ai = readFileSync(new URL('../src/scenes/dungeon/monsters/monsterAi.ts', import.meta.url), 'utf8');
		assert.ok(!/succubusBlinkCooldown\(|ripperLeapCooldown\(/.test(ai) && ai.includes("cooldownRoll('succubusBlinkCooldown')") && ai.includes("cooldownRoll('ripperLeapCooldown')"));
	});

	check('cursed-wand-roll: tier, every tier\'s valid()-gated effect loop, coins, catalogs, slot and disguise pick and consume exactly what the scene\'s inline Random.int(bound) calls did, and the scene no longer draws them inline', () => {
		const cw = require('./simulation/cursedWand');
		const bound = (b) => Random.int(b);
		const classes = ['warrior', 'mage', 'rogue', 'huntress', 'duelist', 'cleric'];
		// The old inline loops, verbatim: pick while a live predicate rejects. The predicates are stateful so a rejection actually happens.
		const rejecting = () => { let n = 0; return (e) => (n++ % 3) !== 0 || e === 'x'; };
		const old = {
			tier: () => cw.pickCursedTier(bound),
			common: (v) => { let e; do e = cw.pickCursedCommonEffect(bound); while (!v(e)); return e; },
			uncommon: (v, plant) => { let e; do e = cw.pickCursedUncommonEffect(bound, plant); while (!v(e)); return e; },
			rare: (v) => { let e; do e = cw.pickCursedRareEffect(bound); while (!v(e)); return e; },
			veryRare: (v) => { let e; do e = cw.pickCursedVeryRareEffect(bound); while (!v(e)); return e; },
		};
		for (const seed of [11, 12, 13, 14, 15, 16, 17, 18]) {
			Random.push(seed);
			const expected = [old.tier(), old.common(rejecting()), old.uncommon(rejecting(), seed % 2 === 0), old.rare(rejecting()), old.veryRare(rejecting()),
				Random.int(5) === 0, Random.int(2) === 0, cw.pickCursedRandomAreaEffect(bound), cw.pickConeOfColorsStatus(bound),
				cw.pickCursedEquipmentSlot(true, false, true, true, bound), cw.pickCursedEquipmentSlot(false, true, true, false, bound),
				(() => { let c; do c = Random.element(classes); while (c === 'mage'); return c; })(),
				old.common((e) => e !== undefined)];
			const expectedState = Random.active().getState();
			Random.pop();
			Random.push(seed);
			const got = [sim.runCursedTier(simulationRandom), sim.runCursedEffect('common', simulationRandom, rejecting()),
				sim.runCursedEffect('uncommon', simulationRandom, rejecting(), seed % 2 === 0), sim.runCursedEffect('rare', simulationRandom, rejecting()),
				sim.runCursedEffect('veryRare', simulationRandom, rejecting()),
				sim.runCursedOneIn(5, simulationRandom), sim.runCursedOneIn(2, simulationRandom), sim.runCursedCatalogPick('area', simulationRandom),
				sim.runCursedCatalogPick('cone', simulationRandom),
				sim.runCursedSlot(true, false, true, true, simulationRandom), sim.runCursedSlot(false, true, true, false, simulationRandom),
				sim.runCursedDisguise(classes, 'mage', simulationRandom), sim.runCursedEffect('common', simulationRandom)];
			assert.deepEqual(got, expected, `seed ${seed}`);
			assert.deepEqual(Random.active().getState(), expectedState, `seed ${seed}: same number of words consumed`);
			Random.pop();
		}
		const src = readFileSync(new URL('../src/scenes/dungeon/hero/cursedWandCast.ts', import.meta.url), 'utf8');
		assert.ok(!/pickCursed\w+\(\(bound\)|pickConeOfColorsStatus\(\(bound\)|Random\.element\(classes\)/.test(src), 'no inline cursed-wand pick left');
		assert.ok(src.includes('runCursedTier(') && src.includes("runCursedEffect<CursedRareEffectId>('rare'") && src.includes('runCursedDisguise('));
	});

	check('draw rolls: bare int / range / normalRange / chance draws through the runtime consume exactly the words of the old inline Random calls, and hero ability files keep no inline draw', () => {
		for (const seed of [21, 22, 23, 24, 25, 26]) {
			Random.push(seed);
			const expected = [Random.int(0, 7), Random.int(4), Random.range(2, 9), Random.normalRange(10, 25), Random.chance(0.3), Random.normalRange(3, 3), Random.int(0, 12) < 4];
			const expectedState = Random.active().getState();
			Random.pop();
			Random.push(seed);
			const got = [sim.runDrawInt(0, 7), sim.runDrawInt(0, 4), sim.runDrawRange(2, 9), sim.runDrawNormal(10, 25), sim.runDrawChance(0.3), sim.runDrawNormal(3, 3), sim.runDrawInt(0, 12) < 4];
			assert.deepEqual(got, expected, `seed ${seed}`);
			assert.deepEqual(Random.active().getState(), expectedState, 'same number of words consumed');
			Random.pop();
		}
		const inline = /\bRandom\.(int|range|normalRange|chance|element)\(/;
		for (const f of ['cursedWandCast', 'armorAbilityUse', 'elementalStrikeAbility', 'comboMoves', 'clericSpellFlows', 'weaponSpellsGear', 'spiritBow', 'tippedDartEffects']) {
			const lines = readFileSync(new URL(`../src/scenes/dungeon/hero/${f}.ts`, import.meta.url), 'utf8').split(/\r?\n/).filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l));
			assert.deepEqual(lines.filter((l) => inline.test(l)), [], `${f} draws through the runtime`);
		}
	});

	check('draw rolls, bucket 5: float / float(a, b) / weighted / shuffle through the runtime consume exactly the words of mwg Random, and src/scenes keeps only the generator-scoping draws inline', () => {
		for (const seed of [31, 32, 33, 34, 35, 36, 37]) {
			const weights = [3, 0, 5, 2, 7];
			Random.push(seed);
			const items = [1, 2, 3, 4, 5, 6, 7, 8];
			const expected = [Random.float(), Random.float(4), Random.float(2, 9), Random.weighted(weights), Random.weighted([0, 0]), Random.shuffle(items.slice()), Random.int(100)];
			const expectedState = Random.active().getState();
			Random.pop();
			Random.push(seed);
			const got = [sim.runDrawFloat(1), sim.runDrawFloat(4), 2 + sim.runDrawFloat(9 - 2), sim.runWeighted(weights), sim.runWeighted([0, 0]), sim.runShuffle(items.slice()), Random.int(100)];
			assert.deepEqual(got, expected, `seed ${seed}`);
			assert.deepEqual(Random.active().getState(), expectedState, 'same number of words consumed');
			Random.pop();
		}
		const inline = /(^|[^.\w])Random\.(int|range|normalRange|chance|float|element|weighted|shuffle)\(/;
		const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(`${dir}/${e.name}`) : e.name.endsWith('.ts') ? [`${dir}/${e.name}`] : []);
		for (const file of walk(fileURLToPath(new URL('../src/scenes', import.meta.url)))) {
			const lines = readFileSync(file, 'utf8').split(/\r?\n/).filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l));
			assert.deepEqual(lines.filter((l) => inline.test(l)), [], `${file.split('src/')[1]} draws through the runtime`);
		}
	});

	check('the wielded wand pool runs the Charger tick on mwg Charges own fields, in float32, and survives toJSON/fromJSON', () => {
		const { WandCharges } = require('./items/wandChargePool');
		const open = { scalingFactor: 0.875, multiplier: 1, regenOn: true, magicImmune: false, rechargingBonus: 0 };
		const pool = new WandCharges({ max: 2, current: 0, regenRate: 1 });
		pool.tick({ ...open, regenOn: false, rechargingBonus: 1.25 });
		assert.deepEqual([pool.current, pool.toJSON().progress], [1, 0.25]);
		pool.advance(0.5);
		assert.equal(pool.toJSON().progress, 0.75);
		const restored = WandCharges.fromJSON({ max: 2, regenRate: 1 }, pool.toJSON());
		assert.deepEqual(restored.toJSON(), pool.toJSON());
		assert.ok(restored instanceof WandCharges, 'fromJSON keeps the float32 pool class');
		const full = new WandCharges({ max: 2, regenRate: 1 });
		full.advance(5);
		assert.deepEqual([full.current, full.toJSON().progress], [2, 0], 'progress past a full pool is dropped, like Charges');
	});

	check('trap-cell-effects: the gas/fire/electricity plan of Toxic, Confusion, Corrosion, Burning, Shocking and Storm traps, one rule for the hero, mob and unattended triggers, no draws', () => {
		const open = new Set(['5,5', '4,5', '6,5', '5,4', '5,6', '4,4', '7,5', '3,5']);
		const world = {
			inside: (x, y) => x >= 0 && y >= 0 && x < 20 && y < 20,
			passable: (x, y) => open.has(x + ',' + y),
			floodWithin: (x, y, r) => [[x, y], [x + 1, y], [x + 2, y], [x - 1, y], [x - 2, y]].map(([fx, fy]) => ({ x: fx, y: fy })),
		};
		const state = Random.active().getState ? Random.active().getState() : null;
		const plan = (kind, depth = 7) => sim.runTrapCellEffects(kind, depth, 5, 5, world);
		assert.deepEqual(plan('toxic').seeds, [{ layer: 'toxicGas', x: 5, y: 5, amount: 440 }], '300 + 20 * depth');
		assert.deepEqual(plan('confusionGas').seeds, [{ layer: 'confusionGas', x: 5, y: 5, amount: 440 }]);
		const corrosion = plan('corrosionGas');
		assert.deepEqual(corrosion.seeds, [{ layer: 'corrosiveGas', x: 5, y: 5, amount: 115 }], '80 + 5 * depth');
		assert.equal(corrosion.corrosiveStrength, 2, '1 + depth / 4 (integer division)');
		assert.equal(plan('corrosionGas', 3).corrosiveStrength, 1);
		const fire = plan('burning');
		assert.ok(fire.seeds.every((s) => s.layer === 'fire' && s.amount === 2 && open.has(s.x + ',' + s.y)));
		assert.equal(fire.seeds.length, 6, 'NEIGHBOURS9 minus the solid cells ((4,4),(5,4),(5,5),(4,5),(6,5),(5,6) are open here)');
		const shock = plan('shockingTrap');
		assert.ok(shock.seeds.every((s) => s.layer === 'electricity' && s.amount === 10));
		assert.equal(shock.seeds.length, 6);
		const storm = plan('stormTrap');
		assert.deepEqual(storm.seeds.map((s) => [s.x, s.y, s.amount]), [[5, 5, 20], [6, 5, 20], [7, 5, 20], [4, 5, 20], [3, 5, 20]].filter(([x, y]) => open.has(x + ',' + y)), 'only the passable flood cells get Electricity 20');
		assert.equal(storm.markCells.length, 5, 'every flooded cell is marked, solid or not');
		for (const kind of ['poisonDart', 'wornDart', 'grim', 'explosive', 'alarm', 'pitfall']) assert.equal(plan(kind), null, kind + ' has no cell plan');
		if (state) assert.deepEqual(Random.active().getState(), state, 'the rule draws nothing');
		const traps = readFileSync(new URL('../src/scenes/dungeon/environmentFireTraps.ts', import.meta.url), 'utf8');
		assert.ok(!/300 \+ 20 \* this\.depth|80 \+ 5 \* this\.depth|electricity\.seed\(\w+, \w+, (10|20)\)|fire\.seed\(nx, ny, 2\)/.test(traps), 'no inline trap seeding is left in the scene');
		assert.equal((traps.match(/seedTrapCellEffects\(kind/g) ?? []).length >= 12, true, 'hero, mob and unattended triggers all use the shared helper');
	});

	check('the facade follows Random.push/pop: a new generator on top is the one the command draws from', () => {
		const run = (seed) => { Random.push(seed); const v = [1, 2, 3, 4, 5, 6].map(() => sim.runDartTrapDamage([0, 0], simulationRandom)); Random.pop(); return v; };
		const a = run(5);
		const b = run(5);
		const c = run(6);
		assert.deepEqual(a, b, 'same seed, same stream, however many facades were built in between');
		assert.notDeepEqual(a, c, 'a different seed gives a different stream');
	});

	check('a non-ambient source is leased for the dispatch only: scripted draws, ambient stream untouched, lease dropped even on throw', () => {
		Random.push(42);
		const before = Random.active().getState();
		const scripted = { ...simulationRandom, range: (min) => min, int: (min) => min, normalRange: (min) => min, chance: () => true, float: () => 0.5 };
		const damage = sim.runDartTrapDamage([0, 0], scripted);
		assert.equal(typeof damage, 'number');
		assert.deepEqual(Random.active().getState(), before, 'the ambient generator was not consumed');
		assert.equal(liveRandomLeases(), 0);
		const boom = { ...simulationRandom, range: () => { throw new Error('boom'); }, int: () => { throw new Error('boom'); }, normalRange: () => { throw new Error('boom'); } };
		assert.throws(() => sim.runDartTrapDamage([0, 0], boom), /boom/);
		assert.equal(liveRandomLeases(), 0, 'Handles.with drops the lease when the rule throws');
		Random.pop();
	});

	check('ambient random commands are journal-replayable: validateSimulationReplay reproduces every event from the initial snapshot', () => {
		Random.push(2026);
		const runtime = sim.createSimulationRuntime({ random: Random.active() });
		const initial = runtime.snapshot();
		const commands = [
			{ kind: 'dart-trap-damage', armor: [0, 2], randomId: 0 },
			{ kind: 'fall-landing', hp: 25, maxHp: 30, randomId: 0 },
			{ kind: 'repulsion-decision', level: 3, procMultiplier: 1, randomId: 0 },
			{ kind: 'dart-trap-damage', armor: [1, 4], randomId: 0 },
			{ kind: 'trap-hit-damage', min: 5, max: 12, armor: [1, 6], randomId: 0 },
			{ kind: 'trap-bleed', trap: 'flashing', depth: 6, armor: [0, 4], randomId: 0 },
			{ kind: 'proc-roll', inputs: { proc: 'shieldOfLightCut', rank: 2 }, randomId: 0 },
			{ kind: 'dm200-vent-roll', distance: 9, randomId: 0 },
			{ kind: 'ai-roll', inputs: { roll: 'pickIndex', length: 7 }, randomId: 0 },
			{ kind: 'ai-roll', inputs: { roll: 'eyeBeamCooldown' }, randomId: 0 },
		];
		for (const command of commands) runtime.dispatch(command);
		const journal = runtime.snapshot().journal;
		assert.equal(journal.length, commands.length);
		// The scene keeps drawing from the same generator afterwards: replay must not depend on that.
		Random.int(100);
		const result = validateSimulationReplay(initial, journal, { rule: sim.simulationRule, actorOf: (id) => ({ id }), actorId: (a) => a.id });
		assert.equal(result.valid, true, JSON.stringify(result.mismatch));
		assert.equal(result.checked, commands.length);
		Random.pop();
	});

	check('the production facade is journal-free (no structuredClone per command) and a journal:null runtime snapshots an empty journal', () => {
		const rt = sim.createSimulationRuntime({ random: new Generator(1), journal: null });
		rt.dispatch({ kind: 'dart-trap-damage', armor: [0, 0], randomId: 0 });
		assert.equal(rt.snapshot().journal.length, 0);
		const src = readFileSync(new URL('../src/adapters/gameSimulation.ts', import.meta.url), 'utf8');
		assert.ok(src.includes('createSimulationRuntime({ random, scheduler, journal: null })'));
		assert.ok(!src.includes('randomSources') && !src.includes('journal.truncate'), 'no handle map for randoms, no per-dispatch truncate');
	});

	check('the runtime shares the scene scheduler without double-charging: monster-turn reports its cost, only the turn loop spends', () => {
		const scheduler = new Scheduler();
		const monster = { id: 'm', speed: 1 };
		scheduler.add(monster, 0);
		scheduler.peek();
		sim.bindSimulationScheduler(scheduler);
		try {
			const cost = sim.runMonsterTurn({ act: () => {}, cost: () => 2 });
			assert.equal(cost, 2, 'the cost still comes back to the caller');
			assert.equal(scheduler.timeOf(monster), 0, 'the runtime did not spend on the shared scheduler');
			scheduler.spend(cost);
			assert.equal(scheduler.timeOf(monster), 2, 'the single spend is the loop\'s');
		} finally { sim.bindSimulationScheduler(null); }
	});
}
