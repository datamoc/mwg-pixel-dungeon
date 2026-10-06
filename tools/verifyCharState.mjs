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
		assert.ok(/import \{ NEIGHBOURS8 \} from '\.\.\/simulation\/charState'/.test(key), 'key scans the Char table');
		assert.ok(!/const NEIGHBOURS8/.test(key), 'no second table in key');
		assert.ok(/import \{ NEIGHBOURS8 \} from '\.\/charState'/.test(boss), 'boss derives from the Char table');
		assert.ok(/const NEIGHBOURS8_STEPS: readonly Step\[\] = NEIGHBOURS8\.map/.test(boss), 'boss maps the canonical order to Steps');
		assert.ok(!/\{ x: -1, y: -1 \}, \{ x: 0, y: -1 \}/.test(boss), 'no second literal in boss');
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
