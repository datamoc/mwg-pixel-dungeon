/**
 * R013 `artifacts` parity stage, TypeScript half: compares the `ArtifactRechargeHarness`
 * Java dump (the real `EtherealChains.chainsRecharge.act()`, `LloydsBeacon.beaconRecharge.act()`
 * and `TimekeepersHourglass.hourglassRecharge.act()` loops on a bare hero, tag `v3.3.8`)
 * against the port's pure recharge seams in `src/items/artifactPassiveRecharge.ts`
 * (`chainsPassiveRecharge`, `beaconPassiveRecharge`, `hourglassPassiveRecharge`), the rules
 * the scene's turn-end artifact tick calls.
 *
 * What is gated: every per-turn (charge, partialCharge) pair of every case - each artifact at
 * every level from an empty bar, one mid-bar start each, and the MagicImmune gate (chains and
 * hourglass stop, the beacon does not check it). Charges are compared exactly; the partial
 * charge is compared at 1e-6 and, separately, bit for bit as float32 (Java's printed value
 * rounded back with `Math.fround`), because Java accumulates in float32 and a turn on which a
 * whole charge lands is exactly what a float64 accumulator can move.
 *
 * What is reported but not gated: the cursed branches (they draw `Random`: Cripple for the
 * chains, an extra hero turn for the hourglass) and the Ring of Energy multiplier (needs an
 * equipped ring) stay unit-pinned; the harness does not enter `regenOn()`'s lock/vault gates.
 *
 * Usage (wired into `tools/parity/run-parity.mjs --stage artifacts`):
 *   node tools/scratch/parityArtifactTrace.mjs --java <dump>
 */
import { readFileSync } from 'node:fs';
import { ringEnergyMultiplier } from '../src/items/ringModifiers';
import { beaconPassiveRecharge, chainsPassiveRecharge, hourglassPassiveRecharge, type PassiveCharge, type PassiveRechargeGates } from '../src/items/artifactPassiveRecharge';

interface DumpCase {
	case: 'chains' | 'beacon' | 'hourglass';
	level: number;
	start: number;
	immune: boolean;
	ring?: number;
	chargeCap: number;
	rows: [number, number, number][];
}

const javaPath = process.argv[process.argv.indexOf('--java') + 1];
if (!javaPath) {
	console.error('usage: parityArtifactTrace.mjs --java <dump>');
	process.exit(2);
}
const lines = readFileSync(javaPath, 'utf8').split('\n').filter((line) => line.trim().length > 0);
const header = JSON.parse(lines[0] as string) as { tool: string };
if (header.tool !== 'parityArtifactRecharge-java') {
	console.error(`not an artifact-recharge dump: ${javaPath}`);
	process.exit(2);
}
const cases = lines.slice(1).map((line) => JSON.parse(line) as DumpCase);

let failed = 0;
let checked = 0;
const gate = (name: string, ok: boolean, detail = ''): void => {
	console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`);
	if (!ok) failed++;
};
const near = (a: number, b: number, eps = 1e-6): boolean => Math.abs(a - b) <= eps * Math.max(1, Math.abs(a), Math.abs(b));

for (const c of cases) {
	// the port's own `ringEnergyMultiplier` (Java's `RingOfEnergy.artifactChargeMultiplier`, no Light Cloak talent), so the ring's level-to-bonus translation is gated too
	const ringMultiplier = c.ring ? ringEnergyMultiplier({ id: 'energy', level: c.ring, identified: true }, c.immune) : 1;
	const gates: PassiveRechargeGates = { cursed: false, magicImmune: c.immune, regenOn: true, artifactChargeMultiplier: ringMultiplier };
	let state: PassiveCharge = { charge: c.start, partialCharge: 0 };
	let firstChargeMismatch = -1;
	let firstPartialMismatch = -1;
	let float32Drift = 0;
	for (const [turn, javaCharge, javaPartial] of c.rows) {
		state = c.case === 'chains' ? chainsPassiveRecharge(c.level, state, gates)
			: c.case === 'beacon' ? beaconPassiveRecharge(c.chargeCap, state, gates)
				: hourglassPassiveRecharge(c.chargeCap, state, gates);
		checked++;
		if (state.charge !== javaCharge && firstChargeMismatch < 0) firstChargeMismatch = turn;
		if (!near(state.partialCharge, javaPartial) && firstPartialMismatch < 0) firstPartialMismatch = turn;
		// Java prints the float32 as its shortest decimal; rounding that back to float32 recovers the exact value the port must hold
		if (state.partialCharge !== Math.fround(javaPartial)) float32Drift++;
	}
	const label = `${c.case} level ${c.level} start ${c.start}${c.ring ? ` ring +${c.ring}` : ''}${c.immune ? ' MagicImmune' : ''}`;
	gate(`${label}: charge matches Java every turn`, firstChargeMismatch < 0, firstChargeMismatch < 0 ? `${c.rows.length} turns` : `first mismatch on turn ${firstChargeMismatch}`);
	gate(`${label}: partialCharge matches Java (1e-6)`, firstPartialMismatch < 0, firstPartialMismatch < 0 ? '' : `first mismatch on turn ${firstPartialMismatch}`);
	gate(`${label}: partialCharge is Java's float32 bit for bit`, float32Drift === 0, float32Drift === 0 ? '' : `${float32Drift}/${c.rows.length} turns differ`);
}

console.log(`${checked} per-turn figures compared across ${cases.length} cases`);
if (failed > 0) {
	console.log(`artifacts parity: ${failed} FAILED`);
	process.exit(1);
}
console.log('artifacts parity: OK');
