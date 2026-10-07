/**
 * R013 `dot` parity stage, TypeScript half: compares the `DotTickHarness` Java
 * dump (real `Burning.act()` / `Poison.act()` / `Bleeding.act()` loops, tag
 * `v3.3.8`) against `advanceBuffs` (`src/simulation/buffs.ts`).
 *
 * What is gated: every per-tick damage figure plus the detach tick, for Burning
 * at three depths (the `3 + scalingDepth/4` bound), Poison's duration-shaped
 * ticks, and Bleeding's redrawn intensity - each under fixed seeds driven
 * through the same MX3 scramble `pushGenerator(seed)` applies, via
 * `SpdJavaRandom`. What is reported but not gated: the Bleeding splash (an
 * off-screen presentation branch, pinned separately) and hero-side item burning
 * (the harness runs mobs, like the brute stage's recording-sprite reduction).
 *
 * Usage (wired into `tools/parity/run-parity.mjs --stage dot`):
 *   node tools/scratch/parityDotTrace.mjs --java <dump>
 */
import { readFileSync } from 'node:fs';
import { advanceBuffs, type BuffId, type BuffState } from '../src/simulation/buffs';
import type { SimulationRandom } from '../src/simulation/random';
import { SpdJavaRandom, spdScramble } from '../src/spdRng';

interface DumpCase {
	buff: string;
	start?: number;
	depth?: number;
	seed?: string;
	ticks?: number[];
	detached?: boolean;
	hp?: number;
}

const javaPath = process.argv[process.argv.indexOf('--java') + 1];
if (!javaPath) {
	console.error('usage: parityDotTrace.mjs --java <dump>');
	process.exit(2);
}
const lines = readFileSync(javaPath, 'utf8').split('\n').filter((line) => line.trim().length > 0);
const header = JSON.parse(lines[0] as string) as { tool: string };
if (header.tool !== 'parityDotTrace-java') {
	console.error(`not a DoT dump: ${javaPath}`);
	process.exit(2);
}
const cases = lines.slice(1).map((line) => JSON.parse(line) as DumpCase);

let failed = 0;
const gate = (name: string, ok: boolean, detail = ''): void => {
	console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`);
	if (!ok) failed++;
};

for (const c of cases) {
	const seed = BigInt(c.seed ?? '1');
	const rng = new SpdJavaRandom(spdScramble(seed));
	//Burning/Bleeding tick through `float()` only (Poison draws nothing), so the
	//adapter maps just that one draw onto the seeded LCG exactly the way Java's
	//`Random.Float(max)` does (`Float() * max`, tag `v3.3.8`); anything else throws
	//instead of silently inventing draws, the verifyCombat doom-stub precedent.
	const unused = (name: string): never => { throw new Error(`DoT trace: SimulationRandom.${name} has no draw here`); };
	const random: SimulationRandom = {
		float: (max) => rng.nextFloat() * max,
		normalRange: () => unused('normalRange'),
		range: () => unused('range'),
		int: () => unused('int'),
		chance: () => unused('chance'),
	};
	const id: BuffId | null = c.buff === 'burning' || c.buff === 'poison' || c.buff === 'bleeding' ? c.buff : null;
	if (id === null) { gate(`${c.buff} case known`, false, 'unknown buff'); continue; }
	let buffs: BuffState;
	if (id === 'burning') buffs = { burning: c.start ?? 8 };
	else if (id === 'poison') buffs = { poison: c.start ?? 6 };
	else buffs = { bleeding: c.start ?? 12 };
	const ticks: number[] = [];
	for (let i = 0; i < 120 && buffs[id] !== undefined; i++) {
		const result = advanceBuffs(buffs, random, c.depth ?? 0);
		ticks.push(result.damage);
		buffs = result.buffs;
	}
	const want = c.ticks ?? [];
	const same = ticks.length === want.length && ticks.every((tick, i) => tick === want[i]);
	gate(`${c.buff} start=${c.start} depth=${c.depth} seed=${c.seed}: ${ticks.length} ticks match Java`,
		same, same ? `total=${ticks.reduce((a, b) => a + b, 0)}` : `java=[${want.join(',')}] ts=[${ticks.join(',')}]`);
	gate(`${c.buff} start=${c.start} depth=${c.depth} seed=${c.seed}: detach matches`,
		(buffs[id] === undefined) === (c.detached === true));
}

if (failed > 0) { console.error(`${failed} DoT check(s) failed`); process.exit(1); }
console.log('DoT ticks: all checks pass');
