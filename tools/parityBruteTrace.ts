/**
 * R001/R013 `brute` parity stage, TypeScript half: compares the
 * `BruteRageHarness` Java dump (real `Brute.triggerEnrage()`,
 * `BruteRage.act()`/`ArmoredRage.act()` and the ascended drains, tag `v3.3.8`)
 * against the production seams - `bruteRevival` (`src/simulation/attackSoaks.ts`),
 * `bruteRageDrain` (`src/simulation/combat.ts`) and the armored 3-tick gate in
 * `takeMonsterTurn` (`src/scenes/dungeon/actorTurnsHazards.ts`).
 *
 * What is gated: revival shield sizes (`HT/2+4`, `HT/2+1`), every per-act
 * drain (4/1 plain, 9/2 ascended) and the 1.0/3.0 `cooldown()` cadence behind
 * the port's 3-tick gate. What is reported but not gated: Java ends the rage
 * when healing crosses above 0 HP (`act()` detaches, clearing the pool), which
 * the port's HP-held shield pool cannot distinguish - healing a raged brute
 * here feeds the pool instead of ending the rage. That residual is stated in
 * the Brute coverage row, not silently passed.
 *
 * Usage (wired into `tools/parity/run-parity.mjs --stage brute`):
 *   node tools/scratch/parityBruteTrace.mjs --java <dump>
 */
import { readFileSync } from 'node:fs';
import { bruteRevival } from '../src/simulation/attackSoaks';
import { bruteRageDrain, setAscensionActive } from '../src/simulation/combat';

interface DumpCase {
	kind: string;
	armored?: boolean;
	ascended?: boolean;
	ht?: number;
	shield?: number;
	hasRaged?: boolean;
	alive?: boolean;
	start?: number;
	drains?: number[];
	perAct?: number;
	cooldownPerAct?: number;
	shieldLeft?: number;
	detached?: boolean;
	shielding?: number;
}

const javaPath = process.argv[process.argv.indexOf('--java') + 1];
if (!javaPath) {
	console.error('usage: parityBruteTrace.mjs --java <dump>');
	process.exit(2);
}
const lines = readFileSync(javaPath, 'utf8').split('\n').filter((line) => line.trim().length > 0);
const header = JSON.parse(lines[0] as string) as { tool: string };
if (header.tool !== 'parityBruteTrace-java') {
	console.error(`not a brute dump: ${javaPath}`);
	process.exit(2);
}
const cases = lines.slice(1).map((line) => JSON.parse(line) as DumpCase);

let failed = 0;
const gate = (name: string, ok: boolean, detail = ''): void => {
	console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`);
	if (!ok) failed++;
};

// The 3-tick gate behind the port's armored cadence (`ArmoredRage.act()` spends
// `3*TICK`, tag `v3.3.8`): the decay body runs only every third monster turn.
// `tsBundle` always emits this file into `tools/scratch/`, so the scene source
// sits two levels up from the running bundle.
const hazards = readFileSync(new URL('../../src/scenes/dungeon/actorTurnsHazards.ts', import.meta.url), 'utf8');
gate('armored decay runs every third monster turn like spend(3*TICK)',
	/armoredRageTicks >= 3/.test(hazards));

for (const c of cases) {
	if (c.kind === 'revive') {
		const revived = bruteRevival({
			kind: c.armored === true ? 'armoredBrute' : 'brute',
			maxHp: c.ht ?? 0, hp: 0, hasRaged: false, heroExecuted: false,
		});
		gate(`${c.armored === true ? 'armored' : 'brute'} revival shield is HT/2${c.armored === true ? '+1' : '+4'}`,
			revived.revive && revived.hp === c.shield, `java=${c.shield} ts=${revived.hp}`);
		gate(`${c.armored === true ? 'armored' : 'brute'} revival sets hasRaged and stays alive`,
			c.hasRaged === true && c.alive === true);
	} else if (c.kind === 'decay') {
		setAscensionActive(c.ascended === true);
		const drain = bruteRageDrain({ kind: c.armored === true ? 'armoredBrute' : 'brute', ascensionBuffBlocked: false });
		const drains = c.drains ?? [];
		gate(`${c.armored === true ? 'armored' : 'brute'}${c.ascended === true ? ' ascended' : ''} per-act drain is ${drain}`,
			drains.length > 0 && drains.every((d) => d === drain) && c.perAct === drain,
			`java=[${drains.join(',')}] ts=${drain}`);
		// The loop stops while one more drain still fits (the fatal act is
		// `die(null)`, never executed by the harness): the leftover must be the
		// start minus whole drains, still positive but at most one drain.
		const start = c.start ?? 0;
		const left = c.shieldLeft ?? -1;
		gate(`${c.armored === true ? 'armored' : 'brute'}${c.ascended === true ? ' ascended' : ''} decay empties in ceil(start/drain) acts`,
			left > 0 && left <= drain && start - left === drain * drains.length,
			`start=${start} acts=${drains.length} left=${left}`);
		gate(`${c.armored === true ? 'armored' : 'brute'} act cadence is ${c.armored === true ? '3x (spend 3*TICK)' : '1x (spend TICK)'}`,
			c.cooldownPerAct === (c.armored === true ? 3 : 1), `cooldown=${c.cooldownPerAct}`);
	} else if (c.kind === 'heal-detach') {
		// Stated residual, reported not gated: Java detaches the rage on a heal
		// above 0 HP; the port's HP-held pool feeds the heal into the shield.
		console.log(`INFO ${c.armored === true ? 'armored' : 'brute'} heal-detach: java detached=${c.detached} shielding=${c.shielding} (port residual, see the Brute row)`);
	}
}
setAscensionActive(false);

if (failed > 0) {
	console.error(`brute parity: ${failed} gate(s) failed`);
	process.exit(1);
}
console.log('brute parity: all gates pass');
