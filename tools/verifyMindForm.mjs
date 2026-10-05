import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import ts from 'typescript';

// MindForm's synthetic item cast (`MindForm.targetSelector`, tag `v3.3.8`): the pure
// planner (`src/simulation/mindFormCast.ts`) plus the scene flow (`src/items/mindForm.ts`).
// Both are import-free at runtime, so this transpiles just the two files into a private
// CommonJS tree and drives the whole pick-aim-fire flow through a stub context - no DOM,
// Pixi or `mwg`, same house pattern as `verifyDisplaySettings.mjs`. Wired into
// `test:simulation` via `package.json`.
const output = mkdtempSync(join(tmpdir(), 'spd-mindform-'));
let passed = 0;
function check(name, run) {
	run();
	passed++;
	console.log(`PASS ${name}`);
}
function compile(source, destination) {
	const file = join(output, destination);
	mkdirSync(dirname(file), { recursive: true });
	writeFileSync(file, ts.transpileModule(readFileSync(source, 'utf8'), {
		compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
	}).outputText);
}

try {
	writeFileSync(join(output, 'package.json'), '{"type":"commonjs"}');
	for (const file of ['simulation/mindFormCast', 'items/mindFormDiscovery', 'items/mindForm']) {
		compile(new URL(`../src/${file}.ts`, import.meta.url), `${file}.js`);
	}
	writeFileSync(join(output, 'mwlContent.js'), "exports.MWL_MISSILE_BY_CLASS = new Map([['Javelin', {}], ['TippedDart', {}]]);\n");
	writeFileSync(join(output, 'items', 'missiles.js'), "exports.TIPPED_DART_BY_SEED = { sungrass: 'healingdart', blindweed: 'blindingdart' };\n");
	writeFileSync(join(output, 'items', 'wands.js'), "exports.wandTypeFromSource = (source) => source === 'WandOfFrost' ? 'frost' : null;\n");
	const require = createRequire(join(output, 'tests.cjs'));
	const { mindFormCastGate, resolveMindFormAim } = require('./simulation/mindFormCast');
	const { mindFormDiscoveryKey, mindFormDiscoveriesFor, markMindFormItemDiscovered, restoreMindFormDiscoveries } = require('./items/mindFormDiscovery');
	const { serializeMindEffect, parseMindEffect,
		startMindFormFlow, confirmMindFormAim, reaimStoredMindForm } = require('./items/mindForm');

	check('the Mind button gate refuses wands under MagicImmune and short charge', () => {
		assert.equal(mindFormCastGate(true, true, 99, 25), 'warded');
		assert.equal(mindFormCastGate(false, true, 99, 25), 'ok');
		assert.equal(mindFormCastGate(true, false, 10, 25), 'charges');
		assert.equal(mindFormCastGate(false, false, 25, 25), 'ok');
	});

	check('aiming at yourself refuses, occupants win over bare cells', () => {
		const hero = { x: 0, y: 0 };
		assert.deepEqual(resolveMindFormAim({ heroCell: hero, aimCell: { x: 0, y: 0 }, collisionCell: { x: 3, y: 0 }, aimOccupied: true, collisionOccupied: true }),
			{ status: 'refused', reason: 'self' });
		assert.deepEqual(resolveMindFormAim({ heroCell: hero, aimCell: { x: 5, y: 0 }, collisionCell: { x: 0, y: 0 }, aimOccupied: false, collisionOccupied: true }),
			{ status: 'refused', reason: 'self' });
		assert.deepEqual(resolveMindFormAim({ heroCell: hero, aimCell: { x: 2, y: 0 }, collisionCell: { x: 4, y: 0 }, aimOccupied: true, collisionOccupied: true }),
			{ status: 'ok', target: 'aim' });
		assert.deepEqual(resolveMindFormAim({ heroCell: hero, aimCell: { x: 2, y: 0 }, collisionCell: { x: 4, y: 0 }, aimOccupied: false, collisionOccupied: true }),
			{ status: 'ok', target: 'collision' });
		assert.deepEqual(resolveMindFormAim({ heroCell: hero, aimCell: { x: 2, y: 0 }, collisionCell: { x: 4, y: 0 }, aimOccupied: false, collisionOccupied: false }),
			{ status: 'ok', target: 'cell' });
	});

	check('the Trinity slot round-trips, and rejects foreign ids', () => {
		const wand = { kind: 'wand', wandType: 'fireblast', isMultiCharge: true };
		assert.equal(serializeMindEffect(wand), 'mind:wand:fireblast');
		assert.deepEqual(parseMindEffect('mind:wand:fireblast'), wand);
		assert.deepEqual(parseMindEffect('mind:wand:frost'), { kind: 'wand', wandType: 'frost', isMultiCharge: false });
		assert.deepEqual(parseMindEffect('mind:thrown:javelin'), { kind: 'thrown', missileClass: 'javelin' });
		const tipped = { kind: 'thrown', missileClass: 'TippedDart', tippedSeed: 'sungrass' };
		assert.equal(serializeMindEffect(tipped), 'mind:thrown:TippedDart:sungrass');
		assert.deepEqual(parseMindEffect('mind:thrown:TippedDart:Sungrass'), tipped);
		assert.equal(parseMindEffect(null), null);
		assert.equal(parseMindEffect('mind:wand:'), null);
		assert.equal(parseMindEffect('mind:charm:fireblast'), null);
		assert.equal(parseMindEffect('body:wand:fireblast'), null);
		assert.equal(parseMindEffect('garbage'), null);
	});

	check('MindForm catalogs only identified item types and preserves discoveries after consumption', () => {
		const scene = {};
		markMindFormItemDiscovered(scene, { id: 'wand', sourceClass: 'WandOfFrost', identified: false, quantity: 1 });
		assert.equal(mindFormDiscoveriesFor(scene).size, 0);
		markMindFormItemDiscovered(scene, { id: 'wand', sourceClass: 'WandOfFrost', identified: true, quantity: 1 });
		markMindFormItemDiscovered(scene, { id: 'missile_javelin', sourceClass: 'Javelin', identified: true, quantity: 2 });
		markMindFormItemDiscovered(scene, { id: 'missile_tippeddart', sourceClass: 'TippedDart', tippedSeed: 'Sungrass', identified: true, quantity: 1 });
		assert.deepEqual([...mindFormDiscoveriesFor(scene)].sort(), ['thrown:Javelin', 'thrown:TippedDart:sungrass', 'wand:frost']);
		const restored = {};
		restoreMindFormDiscoveries(restored, [...mindFormDiscoveriesFor(scene)]);
		assert.equal(mindFormDiscoveriesFor(restored).has(mindFormDiscoveryKey({ kind: 'thrown', missileClass: 'TippedDart', tippedSeed: 'sungrass' })), true);
	});

	/** A stub Trinity scene: armor holds 100 charge, one rat at (2,0), rays stop at (4,0). */
	const stub = () => {
		const said = [];
		const state = {
			said, armor: 100, turns: 0, stored: null, fired: [],
			picked: null, aimed: false,
		};
		const ctx = {
			mindItemLevel: () => 5,
			mindEffectCost: () => 25,
			armorCharge: () => state.armor,
			spendArmor: (amount) => { state.armor -= amount; },
			isMagicImmune: () => false,
			heroCell: () => ({ x: 0, y: 0 }),
			rayCollision: () => ({ x: 4, y: 0 }),
			occupantAt: (cell) => (cell.x === 2 && cell.y === 0 ? { id: 'rat-1' } : null),
			pickMindEffect: (options, onPick) => { state.picked = options.length; onPick(options[0].value); },
			aimMindEffect: (effect, onConfirm) => { state.aimed = true; onConfirm({ x: 2, y: 0 }); },
			fireMindWand: (wandType, level, targetCell, targetId) => { state.fired.push(['wand', wandType, level, targetCell, targetId]); return true; },
			fireMindThrown: (missileClass, level, targetCell, targetId, tippedSeed) => { state.fired.push(['thrown', missileClass, level, targetCell, targetId, ...(tippedSeed ? [tippedSeed] : [])]); return true; },
			spendTurn: () => { state.turns += 1; },
			say: (key, level) => { said.push([key, level]); },
			storeMindEffect: (id) => { state.stored = id; },
			readMindEffect: () => state.stored,
		};
		return { state, ctx };
	};
	const catalog = {
		wands: [{ value: { kind: 'wand', wandType: 'fireblast', isMultiCharge: true }, label: 'fireblast' }],
		thrown: [{ value: { kind: 'thrown', missileClass: 'javelin' }, label: 'javelin' }],
	};

	check('a wand pick stores, aims, fires at the conjured level, spends armor but no turn', () => {
		const { state, ctx } = stub();
		startMindFormFlow(ctx, catalog);
		assert.equal(state.stored, 'mind:wand:fireblast');
		assert.equal(state.aimed, true);
		assert.deepEqual(state.fired, [['wand', 'fireblast', 5, { x: 2, y: 0 }, 'rat-1']]);
		assert.equal(state.armor, 75);
		assert.equal(state.turns, 0);
		assert.deepEqual(state.said, []);
	});

	check('an empty wand aim fires at the Java collision cell and spends the cast cost', () => {
		const { state, ctx } = stub();
		ctx.aimMindEffect = (_effect, onConfirm) => onConfirm({ x: 6, y: 0 });
		assert.equal(confirmMindFormAim(ctx, catalog.wands[0].value, { x: 6, y: 0 }), true);
		assert.deepEqual(state.fired, [['wand', 'fireblast', 5, { x: 4, y: 0 }, null]]);
		assert.equal(state.armor, 75);
		assert.equal(state.turns, 0);
	});

	check('a thrown pick spends a turn, a failed fire spends nothing', () => {
		const onlyThrown = { wands: [], thrown: catalog.thrown };
		const first = stub();
		startMindFormFlow(first.ctx, onlyThrown);
		assert.deepEqual(first.state.fired, [['thrown', 'javelin', 5, { x: 2, y: 0 }, 'rat-1']]);
		assert.equal(first.state.armor, 75);
		assert.equal(first.state.turns, 1);
		const fizzle = stub();
		fizzle.ctx.fireMindThrown = () => false;
		startMindFormFlow(fizzle.ctx, onlyThrown);
		assert.equal(fizzle.state.armor, 100);
		assert.equal(fizzle.state.turns, 0);
	});

	check('a tipped-dart pick keeps its seed through the conjured throw', () => {
		const { ctx, state } = stub();
		const effect = { kind: 'thrown', missileClass: 'TippedDart', tippedSeed: 'sungrass' };
		assert.equal(confirmMindFormAim(ctx, effect, { x: 2, y: 0 }), true);
		assert.deepEqual(state.fired, [['thrown', 'TippedDart', 5, { x: 2, y: 0 }, 'rat-1', 'sungrass']]);
		assert.equal(state.turns, 1);
	});

	check('an effect-spawned thrown missile flies to an empty collision cell without dropping', () => {
		const { state, ctx } = stub();
		ctx.occupantAt = () => null;
		ctx.aimMindEffect = (_effect, onConfirm) => onConfirm({ x: 6, y: 0 });
		assert.equal(confirmMindFormAim(ctx, catalog.thrown[0].value, { x: 6, y: 0 }), true);
		assert.deepEqual(state.fired, [['thrown', 'javelin', 5, { x: 4, y: 0 }, null]]);
		assert.equal(state.armor, 75);
		assert.equal(state.turns, 1);
		assert.deepEqual(state.said, []);
	});

	check('short charge and self aim refuse with Java-shaped lines and spend nothing', () => {
		const poor = stub();
		poor.state.armor = 10;
		startMindFormFlow(poor.ctx, catalog);
		assert.deepEqual(poor.state.said, [['items.armor.classarmor.low_charge', 'negative']]);
		assert.equal(poor.state.armor, 10);
		assert.deepEqual(poor.state.fired, []);
		const vain = stub();
		vain.ctx.aimMindEffect = (effect, onConfirm) => onConfirm({ x: 0, y: 0 });
		startMindFormFlow(vain.ctx, catalog);
		assert.deepEqual(vain.state.said, [['items.wands.wand.self_target', 'negative']]);
		assert.equal(vain.state.armor, 100);
	});

	check('a stored pick re-aims, a stale slot stays silent', () => {		const { state, ctx } = stub();
		ctx.storeMindEffect('mind:thrown:javelin');
		reaimStoredMindForm(ctx, catalog);
		assert.equal(state.aimed, true);
		assert.deepEqual(state.fired, [['thrown', 'javelin', 5, { x: 2, y: 0 }, 'rat-1']]);
		const stale = stub();
		stale.ctx.storeMindEffect('mind:wand:');
		reaimStoredMindForm(stale.ctx, catalog);
		assert.equal(stale.state.aimed, false);
		assert.deepEqual(stale.state.fired, []);
		const retired = stub();
		retired.ctx.storeMindEffect('mind:wand:retiredwand');
		reaimStoredMindForm(retired.ctx, catalog);
		assert.equal(retired.state.aimed, false);
	});

	check('the scene binds the flow with conjured levels and no bag reads', () => {
		//The builder lives in Pixi-bound scene code, so this pins its wiring at
		//source level the way verifyCombat's champion check does.
		const scene = readFileSync(new URL('../src/scenes/dungeon/hero/armorAbilityUse.ts', import.meta.url), 'utf8');
		assert.match(scene, /chooseTrinityMindEffect\(this: DungeonScene, cost: number\)/,
			'the Trinity ability offers a Mind picker');
		assert.match(scene, /const storedKnown = stored !== null\s*&& \(stored\.kind === 'wand'/,
			'the stored MindForm item remains available independently of timed Body/Spirit windows');
		assert.doesNotMatch(scene, /this\.trinityTurns = 20;[\s\S]{0,80}onPick\(option\.value\)/,
			'selecting MindForm does not start the port-only 20-turn expiry');
		assert.doesNotMatch(scene, /this\.trinityMindEffect = null/,
			'other form transitions and timed expiry do not erase Java’s separately stored MindForm item');
		assert.match(scene, /mindFormFlowContext\(this: DungeonScene, baseCost: number\)/,
			'the flow context is bound scene-side');
		assert.match(scene, /wandChargesPerCast\(type, fullCharges\)/,
			'conjured wands compute charge-scaled effects from their own full charge count');
		assert.match(scene, /this\.fireWandShot\(type, level, target \?\? targetCell, wandChargesPerCast\(type, fullCharges\)\)/,
			'conjured zaps retain bare cell targets without spending bag charges');
		assert.match(scene, /fireMindThrown: \(missileClass, level, targetCell, targetId, tippedSeed\)[\s\S]{0,420}spawnBoltTo\(this\.hero, targetCell, 0xffffff, undefined, missileFlightArt\(missileClass, tippedSeed\)\)/,
			'effect-spawned thrown misses fly to the selected cell without entering item-drop handling');
		assert.match(scene, /Object\.keys\(TIPPED_DART_BY_SEED\)\.map\(\(tippedSeed\)[\s\S]{0,180}missileClass: 'TippedDart', tippedSeed/,
			'the Mind picker offers every seed-specific TippedDart catalog class');
		assert.match(scene, /markMindFormItemsDiscovered\(this, this\.bag\.items\)/,
			'the picker captures identified stacks still in the bag');
		assert.match(scene, /wands: allCatalog\.wands\.filter\(\(option\) => discovered\.has\(mindFormDiscoveryKey\(option\.value\)\)\)/,
			'the picker gates each modeled class against persistent run discovery');
		assert.match(scene, /if \(missileClass === 'TippedDart'\) this\.applyTippedDartEffect\(target, tippedSeed\)/,
			'a conjured TippedDart routes its hit through the established seed effect');
		assert.match(scene, /this\.attack\(\{ \.\.\.this\.hero, kind: undefined, attackMode: 'throw', damage: \[lo, hi\], thrownStrReq,\s+damageRollMultiplier: this\.projectileMomentumDmgFactor\(\) \}, target, acc, 1, missileClass\)/,
			'thrown MindForm attacks pass their conjured source class into class-specific proc gates');
		//R123: a conjured missile reads Sharpshooting on its LEVEL, the Freerunner momentum factors and its own STRReq().
		assert.match(scene, /missileDamageRange\(missileClass, level \+ sharpshooting\)/,
			'the Sharpshooting bonus joins the conjured missile level (tier-N max gains N per bonus level)');
		assert.match(scene, /missileAdjacentAccFactor\(adjacent, true, this\.talentRank\('point_blank'\)\) \* this\.projectileMomentumAccFactor\(\)/,
			'the conjured throw takes the Projectile Momentum accuracy factor');
		assert.match(scene, /const thrownStrReq = missileSTRReq\(MWL_MISSILE_BY_CLASS\.get\(missileClass\)\?\.tier \?\? 1, level\)/,
			'the conjured missile carries its own STRReq() (the individual level), not the wielded weapon level');
		const ordinaryThrow = readFileSync(new URL('../src/scenes/dungeon/turnLoopAiming.ts', import.meta.url), 'utf8');
		assert.match(ordinaryThrow, /const thrownStrReq = missileSTRReq\(missile\.tier, thrownLevel\)/,
			'the ordinary throw also carries the individual missile level into STRReq() (R123)');
		assert.match(scene, /missileClass === 'HeavyBoomerang'\) this\.scheduleBoomerangReturn\(targetCell\.x, targetCell\.y, false,[\s\S]{0,100}spawnedForEffect: true, level/,
			'MindForm schedules Java CircleBack for a bare-cell HeavyBoomerang cast');
		assert.match(scene, /missileClass === 'HeavyBoomerang'\) this\.scheduleBoomerangReturn\(target\.x, target\.y, false,[\s\S]{0,100}spawnedForEffect: true, level/,
			'MindForm schedules Java CircleBack after a HeavyBoomerang hit or miss');
		const boomerang = readFileSync(new URL('../src/scenes/dungeon/hero/inventoryQuickslot.ts', import.meta.url), 'utf8');
		assert.match(boomerang, /pending\.left--[\s\S]*?spawnBoltFromCell\(\{ x: pending\.fromX, y: pending\.fromY \}, \{ x: pending\.returnX, y: pending\.returnY \}/,
			'the five-turn return animates from the landing cell to the original hero cell');
		assert.match(boomerang, /for \(const pending of \[\.\.\.this\.boomerangReturns\]\)[\s\S]{0,120}pending\.inFlight[\s\S]{0,180}pending\.left--/,
			'each appended CircleBack has an independent five-turn counter and return flight');
		assert.match(boomerang, /this\.boomerangReturns\.push\(/,
			'multiple Java CircleBack instances can coexist without replacing earlier returns');
		assert.match(boomerang, /if \(pending\.spawnedForEffect\) return;[\s\S]{0,300}this\.spawnGroundItem\('stone', pending\.returnX, pending\.returnY\)/,
			'spawnedForEffect returns exit before the ordinary boomerang drop path');
		const save = readFileSync(new URL('../src/scenes/dungeon/deathSaveRefresh.ts', import.meta.url), 'utf8');
		const load = readFileSync(new URL('../src/scenes/dungeon/panelsSingleUse.ts', import.meta.url), 'utf8');
		assert.match(save, /boomerangReturns: this\.boomerangReturns\.map\(/,
			'all pending CircleBack states are saved');
		assert.match(load, /s\.boomerangReturns \?\? \(s\.boomerangReturn \? \[s\.boomerangReturn\] : \[\]\)/,
			'all pending CircleBack states are restored, including legacy single-return saves');
		assert.match(scene, /trinityChargeUsePerEffect\(baseCost,[\s\S]{0,200}'mind'\)/,
			'conjured fires spend the Trinity armor charge per effect class');
		assert.doesNotMatch(scene, /commitTrinityForm\(this: DungeonScene/,
			'the cosmetic form-commit is gone once Mind fires for real');
		const traps = readFileSync(new URL('../src/scenes/dungeon/environmentFireTraps.ts', import.meta.url), 'utf8');
		assert.match(traps, /useRegrowthWand\(this: DungeonScene, target: Step, charges: number, levelOverride\?: number\)/,
			'regrowth accepts a conjured level override and bare cell');
		assert.match(traps, /useFireblastWand\(this: DungeonScene, target: Step, chargesPerCast: number, levelOverride\?: number\)/,
			'fireblast accepts a conjured level override and bare cell');
		assert.match(traps, /weaponLevel: levelOverride \?\? this\.effectiveZapLevel\(\)/,
			'fireblast runs a conjured cast at its own level');
	});

	console.log(`\nAll ${passed} mindform checks passed.`);
} catch (error) {
	console.error(`FAIL after ${passed} passed:`, error);
	process.exit(1);
}
