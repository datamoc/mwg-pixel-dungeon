/**
 * R013 `wands` parity stage, TypeScript half: compares the `WandChargerHarness` Java dump (the real
 * `Wand.Charger.act()` on a bare hero, tag `v3.3.8`) against the port's pure wand recharge rule
 * `wandChargerTick` (`src/simulation/wandCharger.ts`), the one rule the wielded pool and every spare
 * wand tick through (`turnLoopAiming.ts`'s `recoverWandCharge`).
 *
 * What is gated: every per-turn (curCharges, partialCharge) pair of every case - wands at levels 0-8
 * from an empty bar, the Magical Holster's 0.85f scale factor, two mid-bar starts, a real Ring of
 * Energy at three levels (the multiplier is the port's own `ringEnergyMultiplier`, so the ring's
 * level-to-bonus translation is gated too) and MagicImmune (which stops the recharge and zeroes the
 * ring bonus). Charges are compared exactly and the partial charge bit for bit as float32.
 *
 * What is reported but not gated: the Recharging buff's flat `0.25 * remainder()` bonus and the Light
 * Reading talent multiplier (both need buffs/talents the bare harness hero does not carry; they stay
 * unit-pinned in `verifySimulation`), and `regenOn()`'s lock/vault gates (an unlocked anonymous level).
 *
 * Usage (wired into `tools/parity/run-parity.mjs --stage wands`):
 *   node tools/scratch/parityWandChargerTrace.mjs --java <dump>
 */
import { readFileSync } from 'node:fs';
import { ringEnergyMultiplier } from '../src/items/ringModifiers';
import { wandChargeMultiplier, wandChargerTick, type WandChargerState } from '../src/simulation/wandCharger';

interface DumpCase {
	case: 'wand';
	level: number;
	start: number;
	scale: number;
	ring: number;
	immune: boolean;
	max: number;
	rows: [number, number, number][];
}

const javaPath = process.argv[process.argv.indexOf('--java') + 1];
if (!javaPath) {
	console.error('usage: parityWandChargerTrace.mjs --java <dump>');
	process.exit(2);
}
const lines = readFileSync(javaPath, 'utf8').split('\n').filter((line) => line.trim().length > 0);
const header = JSON.parse(lines[0] as string) as { tool: string };
if (header.tool !== 'parityWandCharger-java') {
	console.error(`not a wand-charger dump: ${javaPath}`);
	process.exit(2);
}
const cases = lines.slice(1).map((line) => JSON.parse(line) as DumpCase);

let failed = 0;
let checked = 0;
const gate = (name: string, ok: boolean, detail = ''): void => {
	console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`);
	if (!ok) failed++;
};

for (const c of cases) {
	const ringMultiplier = c.ring > 0 ? ringEnergyMultiplier({ id: 'energy', level: c.ring, identified: true }, c.immune) : 1;
	const gates = {
		scalingFactor: c.scale,
		multiplier: wandChargeMultiplier(ringMultiplier, false, 0),
		regenOn: true,
		magicImmune: c.immune,
		rechargingBonus: 0,
	};
	const state: WandChargerState = { cur: Math.min(c.start, c.max), partial: 0, max: c.max };
	let firstCharge = -1;
	let firstPartial = -1;
	for (const [turn, javaCur, javaPartial] of c.rows) {
		wandChargerTick(state, gates);
		checked++;
		if (state.cur !== javaCur && firstCharge < 0) firstCharge = turn;
		// Java prints the float32 as its shortest decimal; rounding that back to float32 recovers the exact value the port must hold
		if (state.partial !== Math.fround(javaPartial) && firstPartial < 0) firstPartial = turn;
	}
	const label = `wand level ${c.level} (max ${c.max}) start ${c.start} scale ${c.scale}${c.ring ? ` ring +${c.ring}` : ''}${c.immune ? ' MagicImmune' : ''}`;
	gate(`${label}: curCharges matches Java every turn`, firstCharge < 0, firstCharge < 0 ? `${c.rows.length} turns` : `first mismatch on turn ${firstCharge}`);
	gate(`${label}: partialCharge is Java's float32 bit for bit`, firstPartial < 0, firstPartial < 0 ? '' : `first mismatch on turn ${firstPartial}`);
}

console.log(`${checked} per-turn figures compared across ${cases.length} cases`);
if (failed > 0) {
	console.log(`wands parity: ${failed} FAILED`);
	process.exit(1);
}
console.log('wands parity: OK');
