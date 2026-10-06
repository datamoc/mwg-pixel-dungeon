import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import ts from 'typescript';

/**
 * Shared actor taxonomy (ROADMAP R128 prototype): `charState.ts` owns the kind discriminator,
 * the shared state shape, and the procs that apply to every kind - the 8-neighbourhood every
 * kind steps on and the fear recovery that runs from `Char.damage()` for any victim.
 */
export function verifyCharState(require, check) {
	const { NEIGHBOURS8, FEAR_RECOVERY, recoverFromFear } = require('./charState');

	check('every kind steps on the same 8-neighbourhood', () => {
		assert.deepEqual(NEIGHBOURS8, [
			[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1],
		]);
		assert.ok(NEIGHBOURS8.every(([dx, dy]) => Math.max(Math.abs(dx), Math.abs(dy)) === 1));
	});

	check('fear recovery lowers terror and dread by 5, ending at 0', () => {
		assert.equal(FEAR_RECOVERY, 5);
		const fear = { terror: 20, dread: 5, other: 3 };
		recoverFromFear(fear);
		assert.deepEqual(fear, { terror: 15, other: 3 });
		const exact = { terror: 5, dread: 1 };
		recoverFromFear(exact);
		assert.deepEqual(exact, {});
		recoverFromFear({});
	});

	check('fear.ts stays as the import path over the charState core', () => {
		const shim = readFileSync(new URL('../src/simulation/fear.ts', import.meta.url), 'utf8');
		assert.ok(/from '\.\/charState'/.test(shim), 'fear re-exports from charState');
		assert.ok(!/export function recoverFromFear/.test(shim), 'no second implementation in fear');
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
