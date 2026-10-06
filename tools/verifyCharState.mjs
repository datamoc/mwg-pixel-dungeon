import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import ts from 'typescript';

/**
 * Shared actor taxonomy (ROADMAP R128): `charState.ts` groups every kind's state and the
 * procs that apply to every kind in the `Char` class - statics for stateless callers,
 * instance methods for per-kind code holding a state. The 8-neighbourhood every kind steps
 * on stays a module table; `fear.ts` keeps the historical import path as aliases.
 * The negative-buff kind list is canonical on `Char` too; `buffs.ts` keeps the
 * historical `NEGATIVE_BUFFS` path as an alias.
 */
export function verifyCharState(require, check) {
	const { NEIGHBOURS8, Char } = require('./charState');

	check('every kind steps on the same 8-neighbourhood', () => {
		assert.deepEqual(NEIGHBOURS8, [
			[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1],
		]);
		assert.ok(NEIGHBOURS8.every(([dx, dy]) => Math.max(Math.abs(dx), Math.abs(dy)) === 1));
	});

	check('Char.damage subtracts and reports without clamping', () => {
		assert.deepEqual(Char.damage({ hp: 20 }, 7), { hp: 13, died: false });
		assert.deepEqual(Char.damage({ hp: 5 }, 5), { hp: 0, died: true });
		assert.deepEqual(Char.damage({ hp: 5 }, 9), { hp: -4, died: true });
	});

	check('Char instances carry their state and act through the same statics', () => {
		const hero = new Char({ id: 'hero-1', kind: 'hero', hp: 20, maxHp: 20, x: 3, y: 4 });
		assert.equal(hero.alive, true);
		assert.deepEqual(hero.damage(7), { hp: 13, died: false });
		assert.equal(hero.state.hp, 13);
		assert.deepEqual(hero.damage(13), { hp: 0, died: true });
		assert.equal(hero.alive, false);
		const fear = { terror: 20, dread: 5, other: 3 };
		hero.recoverFear(fear);
		assert.deepEqual(fear, { terror: 15, other: 3 });
	});

	check('fear recovery lowers terror and dread by 5, ending at 0', () => {
		assert.equal(Char.FEAR_RECOVERY, 5);
		const fear = { terror: 20, dread: 5, other: 3 };
		Char.recoverFear(fear);
		assert.deepEqual(fear, { terror: 15, other: 3 });
		const exact = { terror: 5, dread: 1 };
		Char.recoverFear(exact);
		assert.deepEqual(exact, {});
		Char.recoverFear({});
	});

	check('fear.ts stays as the import path over the Char core', () => {
		const shim = readFileSync(new URL('../src/simulation/fear.ts', import.meta.url), 'utf8');
		assert.ok(/from '\.\/charState'/.test(shim), 'fear re-exports from charState');
		assert.ok(!/export function recoverFromFear/.test(shim), 'no second implementation in fear');
	});

	check('skeletonKey and dm300Boss share the canonical table, with no second literal', () => {
		const key = readFileSync(new URL('../src/items/skeletonKey.ts', import.meta.url), 'utf8');
		const boss = readFileSync(new URL('../src/simulation/dm300Boss.ts', import.meta.url), 'utf8');
		assert.ok(/import \{ CIRCLE8, NEIGHBOURS8 \} from '\.\.\/simulation\/charState'/.test(key), 'key scans the Char tables');
		assert.ok(!/const NEIGHBOURS8/.test(key), 'no second table in key');
		assert.ok(/import \{ Char, NEIGHBOURS8 \} from '\.\/charState'/.test(boss), 'boss derives from the Char table');
		assert.ok(/const NEIGHBOURS8_STEPS: readonly Step\[\] = NEIGHBOURS8\.map/.test(boss), 'boss maps the canonical order to Steps');
		assert.ok(!/\{ x: -1, y: -1 \}, \{ x: 0, y: -1 \}/.test(boss), 'no second literal in boss');
	});

	check('ripperLeap, wandering and skeletonKey share the canonical CIRCLE8, with no second literal', () => {
		const core = readFileSync(new URL('../src/simulation/charState.ts', import.meta.url), 'utf8');
		const ripper = readFileSync(new URL('../src/simulation/ripperLeap.ts', import.meta.url), 'utf8');
		const wander = readFileSync(new URL('../src/simulation/wandering.ts', import.meta.url), 'utf8');
		const keyRings = readFileSync(new URL('../src/items/skeletonKey.ts', import.meta.url), 'utf8');
		assert.ok(/export const CIRCLE8: readonly \(readonly \[number, number\]\)\[\] = \[/.test(core), 'canonical ring lives in charState');
		assert.ok(/\[-1, -1\], \[0, -1\], \[1, -1\], \[1, 0\], \[1, 1\], \[0, 1\], \[-1, 1\], \[-1, 0\]/.test(core), 'canonical ring runs clockwise from the north-west');
		assert.ok(/import \{ Char, CIRCLE8 as RIPPER_CIRCLE8, NEIGHBOURS8 as RIPPER_NEIGHBOURS8 \} from '\.\/charState'/.test(ripper), 'ripper imports both tables');
		assert.ok(/export \{ RIPPER_CIRCLE8 \};/.test(ripper), 'ripper keeps the ring path');
		assert.ok(/export \{ RIPPER_NEIGHBOURS8 \};/.test(ripper), 'ripper keeps the neighbourhood path');
		assert.ok(!/RIPPER_(CIRCLE8|NEIGHBOURS8): ReadonlyArray/.test(ripper), 'no second literal in ripper');
		assert.ok(/import \{ CIRCLE8 as CIRCLE8_OFFSETS \} from '\.\/charState'/.test(wander), 'wandering imports the ring');
		assert.ok(/export \{ CIRCLE8_OFFSETS \};/.test(wander), 'wandering keeps the offsets path');
		assert.ok(!/CIRCLE8_OFFSETS: ReadonlyArray/.test(wander), 'no second literal in wandering');
		assert.ok(/import \{ CIRCLE8, NEIGHBOURS8 \} from '\.\.\/simulation\/charState'/.test(keyRings), 'key imports both tables');
		assert.ok(/export \{ CIRCLE8 \};/.test(keyRings), 'key keeps the ring path');
		assert.ok(!/const CIRCLE8:/.test(keyRings), 'no second ring in key');
	});

	check('Char.trueDistance is the Euclidean ruler with one home', () => {
		assert.equal(Char.trueDistance({ x: 0, y: 0 }, { x: 3, y: 4 }), 5);
		assert.equal(Char.trueDistance({ x: 1, y: 1 }, { x: 1, y: 1 }), 0);
		const censer = readFileSync(new URL('../src/simulation/chaoticCenser.ts', import.meta.url), 'utf8');
		assert.ok(/export const trueDistance: \(a: \{ x: number; y: number \}, b: \{ x: number; y: number \}\) => number = Char\.trueDistance;/.test(censer), 'censer aliases the Char ruler');
		assert.ok(!/Math\.hypot\(a\.x - b\.x/.test(censer), 'no second ruler in censer');
		const ripper = readFileSync(new URL('../src/simulation/ripperLeap.ts', import.meta.url), 'utf8');
		assert.ok(/export const ripperTrueDistance: \(a: LeapStep, b: LeapStep\) => number = Char\.trueDistance;/.test(ripper), 'ripper aliases the Char ruler');
		const dm300 = readFileSync(new URL('../src/simulation/dm300Boss.ts', import.meta.url), 'utf8');
		assert.ok(/Char\.trueDistance\(best, target\) > Char\.trueDistance\(at, target\)/.test(dm300), 'dm300 shares the Char ruler');
		const yog = readFileSync(new URL('../src/simulation/yogBoss.ts', import.meta.url), 'utf8');
		assert.ok(/Char\.trueDistance\(context\.hero, context\.yog\)/.test(yog), 'yog shares the Char ruler');
		assert.ok(/Char\.trueDistance\(\{ x, y \}, context\.yog\)/.test(yog), 'yog sweep shares the Char ruler');
		const keyscene = readFileSync(new URL('../src/scenes/dungeon/hero/skeletonKeyScene.ts', import.meta.url), 'utf8');
		assert.ok(/trueDistance: Char\.trueDistance,/.test(keyscene), 'keyscene injects the Char ruler');
		const bombs = readFileSync(new URL('../src/items/bombs.ts', import.meta.url), 'utf8');
		assert.ok(/Char\.trueDistance\(a, context\.tengu\) - Char\.trueDistance\(b, context\.tengu\)/.test(bombs), 'bomb sort shares the Char ruler');
		const arena = readFileSync(new URL('../src/scenes/dungeon/challengeArena.ts', import.meta.url), 'utf8');
		assert.ok(/Char\.trueDistance\(\{ x, y \}, hero\) <= 8/.test(arena), 'arena census shares the Char ruler');
		const prayer = readFileSync(new URL('../src/scenes/dungeon/hero/clericSpellFlows.ts', import.meta.url), 'utf8');
		assert.ok(/Char\.trueDistance\(\{ x, y \}, ally\)/.test(prayer), 'prayer scans share the Char ruler');
		const necro = readFileSync(new URL('../src/scenes/dungeon/monsters/monsterAi.ts', import.meta.url), 'utf8');
		assert.ok(/Char\.trueDistance\(necro, at\)/.test(necro), 'necro scans share the Char ruler');
		assert.ok(!/Math\.hypot\(necro\.x - at\.x/.test(necro), 'no raw ruler in necro scans');
		const paint = readFileSync(new URL('../src/spdLevelGen/paintLevel.ts', import.meta.url), 'utf8');
		assert.ok(/return Char\.trueDistance\(pa, pb\);/.test(paint), 'levelgen shares the Char ruler');
		const king = readFileSync(new URL('../src/scenes/dungeon/bosses/bossLogic.ts', import.meta.url), 'utf8');
		assert.ok(/Char\.trueDistance\(a, king\) - Char\.trueDistance\(b, king\)/.test(king), 'king scans share the Char ruler');
		assert.ok(!/Math\.hypot\(a\.x - king\.x/.test(king), 'no raw ruler in king scans');
		const prism = readFileSync(new URL('../src/scenes/dungeon/actorTurnsHazards.ts', import.meta.url), 'utf8');
		assert.ok(/distance: Char\.trueDistance\(\{ x, y \}, closest\)/.test(prism), 'prismatic scan shares the Char ruler');
		const chains = readFileSync(new URL('../src/scenes/dungeon/hero/armorAbilityUse.ts', import.meta.url), 'utf8');
		assert.ok(/Char\.trueDistance\(candidate, primary\)/.test(chains), 'chain scan shares the Char ruler');
		assert.ok(/Char\.trueDistance\(\{ x, y \}, this\.hero\)/.test(chains), 'warding tiebreak shares the Char ruler');
	});

	check('negative buffs live on Char with no second set', () => {
		for (const id of ['poison', 'burning', 'bleeding', 'terror', 'dread', 'hex', 'doom', 'chill']) {
			assert.equal(Char.isNegativeBuff(id), true, `${id} is negative`);
			assert.ok(Char.negativeBuffs.has(id), `${id} in the canonical set`);
		}
		for (const id of ['bless', 'timeStasis', 'invisibility', 'wellFed', 'haste']) {
			assert.equal(Char.isNegativeBuff(id), false, `${id} is not negative`);
		}
		const buffs = readFileSync(new URL('../src/simulation/buffs.ts', import.meta.url), 'utf8');
		assert.ok(/export const NEGATIVE_BUFFS: ReadonlySet<BuffId> = Char\.negativeBuffs;/.test(buffs), 'buffs aliases the Char set');
		assert.ok(!/new Set<BuffId>\(NEGATIVE_BUFF_DATA/.test(buffs), 'no second construction in buffs');
		assert.ok(/!Char\.isMob\(\{ isHero \}\) && hasTimeStasis && Char\.isNegativeBuff\(id\)/.test(buffs), 'stasis gate shares both Char predicates');
	});

	check('Char.removeNegativeBuffs clears only the negative set', () => {
		const buffs = { poison: 3, doom: 1, bless: 5, timeStasis: 2 };
		assert.equal(Char.removeNegativeBuffs(buffs), true);
		assert.deepEqual(buffs, { bless: 5, timeStasis: 2 });
		assert.equal(Char.removeNegativeBuffs({}), false);
		assert.equal(Char.removeNegativeBuffs({ bless: 1 }), false);
		assert.equal(Char.hasAnyNegativeBuff({ poison: 3, bless: 5 }), true);
		assert.equal(Char.hasAnyNegativeBuff({ bless: 5 }), false);
		assert.equal(Char.hasAnyNegativeBuff({}), false);
		const resolution = readFileSync(new URL('../src/scenes/dungeon/combatResolution.ts', import.meta.url), 'utf8');
		assert.ok(/Char\.removeNegativeBuffs\(defender\.buffs\);/.test(resolution), 'corrupting conversion shares the Char cleanse');
		assert.ok(!/for \(const buff of NEGATIVE_BUFFS\)/.test(resolution), 'no raw set loop in combatResolution');
		const seams = readFileSync(new URL('../src/scenes/dungeon/attackSeams.ts', import.meta.url), 'utf8');
		assert.ok(/Char\.removeNegativeBuffs\(defender\.buffs\);/.test(seams), 'shockwave mirror shares the Char cleanse');
		assert.ok(!/for \(const buff of NEGATIVE_BUFFS\)/.test(seams), 'no raw set loop in attackSeams');
	});

	check('Char.extendNegativeBuffs re-extends only active negatives', () => {
		const buffs = { poison: 3, bless: 5 };
		Char.extendNegativeBuffs(buffs, 2);
		assert.deepEqual(buffs, { poison: 5, bless: 5 });
		Char.extendNegativeBuffs({}, 2);
		const flows = readFileSync(new URL('../src/scenes/dungeon/hero/clericSpellFlows.ts', import.meta.url), 'utf8');
		assert.ok(/Char\.extendNegativeBuffs\(target\.buffs, extend\);/.test(flows), 'prayer enemy branch shares the Char extend');
		assert.ok(!/NEGATIVE_BUFFS/.test(flows), 'no raw set path in clericSpellFlows');
	});

	check('Char.isFoe gates the enemy side on the two flags', () => {
		assert.equal(Char.isFoe({}), true);
		assert.equal(Char.isFoe({ isHero: true }), false);
		assert.equal(Char.isFoe({ isAlly: true }), false);
		assert.equal(Char.isFoe({ isHero: true, isAlly: true }), false);
		assert.equal(Char.isFoe({ isHero: false, isAlly: false }), true);
		assert.equal(Char.isFoe({ isHero: false }), true);
		const combat = readFileSync(new URL('../src/simulation/combat.ts', import.meta.url), 'utf8');
		assert.ok(/\(defender\.boss \|\| defender\.miniboss\) && Char\.isFoe\(attacker\)/.test(combat), 'aggression shares isFoe');
		const cone = readFileSync(new URL('../src/scenes/dungeon/hero/elementalStrikeAbility.ts', import.meta.url), 'utf8');
		assert.ok(/foeInCone = \(c: Creature\): boolean => Char\.isFoe\(c\)/.test(cone), 'cone filter shares isFoe');
		const gear = readFileSync(new URL('../src/scenes/dungeon/hero/weaponSpellsGear.ts', import.meta.url), 'utf8');
		assert.ok(/Char\.isFoe\(attacker\) && attacker\.ratmogrifiedTurns/.test(gear), 'ratsistance gate shares isFoe');
		assert.ok(/Char\.isMob\(creature\)/.test(gear), 'census triple shares isMob');
		assert.ok(!/!c\.isHero && !c\.isAlly/.test(cone), 'no raw pair in elementalStrikeAbility');
		const eye = readFileSync(new URL('../src/scenes/dungeon/monsters/monsterAi.ts', import.meta.url), 'utf8');
		assert.ok(/\(victim\.boss \|\| victim\.miniboss\) && Char\.isFoe\(monster\)/.test(eye), 'eye-beam aggression shares isFoe');
		const ooze = readFileSync(new URL('../src/scenes/dungeon/hero/cursedWandCast.ts', import.meta.url), 'utf8');
		assert.ok(/\(!positiveOnly \|\| Char\.isFoe\(creature\)\)/.test(ooze), 'ooze gate shares isFoe');
		const ward = readFileSync(new URL('../src/scenes/dungeon/hero/armorAbilityUse.ts', import.meta.url), 'utf8');
		assert.ok(/const isFoe = Char\.isFoe\(mob\);/.test(ward), 'warding local shares isFoe');
		const quick = readFileSync(new URL('../src/scenes/dungeon/hero/inventoryQuickslot.ts', import.meta.url), 'utf8');
		assert.ok(/const removed = Char\.removeNegativeBuffs\(this\.hero\.buffs\);/.test(quick), 'cleanse talent shares the Char remove');
		assert.ok(/Char\.removeNegativeBuffs\(target\.buffs\);/.test(quick), 'potion cleanses share the Char remove');
		assert.ok(!/NEGATIVE_BUFFS/.test(quick), 'no raw set path in inventoryQuickslot');
		const hazards = readFileSync(new URL('../src/scenes/dungeon/actorTurnsHazards.ts', import.meta.url), 'utf8');
		assert.ok(/const debuffed = Char\.hasAnyNegativeBuff\(monster\.buffs\);/.test(hazards), 'wake check shares the Char query');
		const scroll = readFileSync(new URL('../src/items/scrollEffects.ts', import.meta.url), 'utf8');
		assert.ok(/if \(!Char\.isFoe\(creature\) \|\| !fov\.isVisible\(creature\.x, creature\.y\)\) continue;/.test(scroll), 'terror skip shares !isFoe');
		const prayer = readFileSync(new URL('../src/scenes/dungeon/hero/clericSpellFlows.ts', import.meta.url), 'utf8');
		assert.ok(/if \(!Char\.isFoe\(victim\) \|\| victim\.hp <= 0/.test(prayer), 'judgement skip shares !isFoe');
		assert.ok(/\.filter\(\(c\) => Char\.isMob\(c\) && c\.kind !== 'crystalSpire'/.test(hazards), 'ally hostiles share isMob');
		assert.ok(/if \(!Char\.isMob\(mob\)\) continue;/.test(hazards), 'ascension beckon shares isMob');
		assert.ok(/if \(!Char\.isMob\(c\) \|\| c\.hp <= 0\) continue;/.test(hazards), 'vulnerable targeting shares isMob');
		const armor = readFileSync(new URL('../src/scenes/dungeon/combatResolution.ts', import.meta.url), 'utf8');
		assert.ok(/const sameAlignment = !Char\.isMob\(defender\);/.test(armor), 'armor alignment shares isMob');
		assert.ok(/const sameAlignment = !Char\.isMob\(target\);/.test(armor), 'aura alignment shares isMob');
	});

	check('Char.isMob gates ordinary enemies on the three flags', () => {
		assert.equal(Char.isMob({}), true);
		assert.equal(Char.isMob({ isHero: true }), false);
		assert.equal(Char.isMob({ isAlly: true }), false);
		assert.equal(Char.isMob({ isNPC: true }), false);
		assert.equal(Char.isMob({ isHero: true, isAlly: true, isNPC: true }), false);
		assert.equal(Char.isMob({ isHero: false, isAlly: false, isNPC: false }), true);
		assert.equal(Char.isMob({ isAlly: true, isNPC: true }), false);
		assert.equal(Char.isMob({ isHero: false }), true);
	});
}

// Self-run: `node tools/verifyCharState.mjs` transpiles the scene-free core into a temp tree
// (the same compile() scheme as verifyItemWorkflows) and runs every check.
{
	const out = mkdtempSync(join(tmpdir(), 'spd-charstate-'));
	writeFileSync(join(out, 'package.json'), '{"type":"commonjs"}');
	const target = join(out, 'charState.js');
	mkdirSync(dirname(target), { recursive: true });
	writeFileSync(target, ts.transpileModule(readFileSync(new URL('../src/simulation/charState.ts', import.meta.url), 'utf8'), {
		compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, rewriteRelativeImportExtensions: true },
	}).outputText);
	// Char.negativeBuffs is built from the MWL data module (leaf: no imports), so the
	// temp tree needs it beside charState for require('./mwlBuffDurations') to resolve.
	writeFileSync(join(out, 'mwlBuffDurations.js'), ts.transpileModule(readFileSync(new URL('../src/simulation/mwlBuffDurations.ts', import.meta.url), 'utf8'), {
		compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, rewriteRelativeImportExtensions: true },
	}).outputText);
	writeFileSync(join(out, 'harness.cjs'), 'module.exports = {};');
	const selfRequire = createRequire(join(out, 'harness.cjs'));
	let failed = 0;
	verifyCharState(selfRequire, (name, fn) => {
		try { fn(); console.log(`PASS ${name}`); }
		catch (error) { failed += 1; console.log(`FAIL ${name}: ${error.message}`); }
	});
	if (failed > 0) { console.log(`verifyCharState: ${failed} FAILED`); process.exit(1); }
	console.log('verifyCharState: OK');
}
