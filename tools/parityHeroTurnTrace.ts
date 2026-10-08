/**
 * R013 `heroturn` parity stage, TypeScript half: compares the `HeroTurnHarness` Java
 * dump (real `Hunger.act()` / `WellFed.act()` / `Regeneration.act()` loops on a bare
 * hero, tag `v3.3.8`) against the port's pure end-of-turn seams - `advanceHunger` and
 * `advanceWellFed` (`src/simulation/hunger.ts`) and `tickRegeneration`
 * (`src/simulation/regeneration.ts`) - the same rules the scene's hunger step and
 * natural-regeneration turn call.
 *
 * What is gated: every per-turn state figure of every case - the hunger level climb to
 * the HUNGRY/STARVING thresholds (300/450), the crossing turn's immediate 1 damage, the
 * starvation partial-damage accumulation and its `(int)` truncation ticks; WellFed's
 * own clock with its every-18 heal while hurt and its detach turn; and Regeneration's
 * partial-accumulation climb to the cap plus its starving/at-cap/dead gates. Floats are
 * compared at 1e-6: Java accumulates in float32 and the port in float64, so the curves
 * can differ in the last ulps - a gate-level difference (a damage tick landing on a
 * different turn) is exactly the divergence this stage exists to find.
 *
 * What is reported but not gated: nothing - the harness case set is the port's own
 * documented reductions (Shadows' 1.5x hunger delay, the Chalice of Blood's regen delay
 * and the LockedFloor gates need equipped gear or locked levels; both stay unit-pinned,
 * see `verifyHeroTurn`-era pins and `simulation/regeneration.ts`'s own doc comments).
 *
 * Usage (wired into `tools/parity/run-parity.mjs --stage heroturn`):
 *   node tools/scratch/parityHeroTurnTrace.mjs --java <dump>
 */
import { readFileSync } from 'node:fs';
import { advanceWellFed, advanceHunger, type HungerState } from '../src/simulation/hunger';
import { tickRegeneration } from '../src/simulation/regeneration';
import { advanceBuffs, BUFF_DURATION, type BuffState } from '../src/simulation/buffs';
import { burnCookCandidates, burnCookGate } from '../src/simulation/burnCook';
import { SpdJavaRandom, spdScramble } from '../src/spdRng';
import type { SimulationRandom } from '../src/simulation/random';

interface Row { turn: number; level?: number; partial?: number; hp: number }
interface DumpCase {
	case: 'hunger' | 'hunger_starving' | 'hunger_wellfed' | 'wellfed' | 'regen' | 'regen_starving' | 'regen_atcap' | 'regen_dead' | 'burnhero';
	ht: number;
	hp?: number;
	detached?: boolean;
	kind?: 'mixed' | 'meatonly' | 'empty';
	seed?: string;
	rows: [number, number, number, number][];
}

const javaPath = process.argv[process.argv.indexOf('--java') + 1];
if (!javaPath) {
	console.error('usage: parityHeroTurnTrace.mjs --java <dump>');
	process.exit(2);
}
const lines = readFileSync(javaPath, 'utf8').split('\n').filter((line) => line.trim().length > 0);
const header = JSON.parse(lines[0] as string) as { tool: string };
if (header.tool !== 'parityHeroTurn-java') {
	console.error(`not a hero-turn dump: ${javaPath}`);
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
	if (c.case === 'hunger' || c.case === 'hunger_starving' || c.case === 'hunger_wellfed') {
		// Java drives Hunger.act() per turn (the WellFed case never leaves the skip branch;
		// the starving case starts at 450 by bundle preset); the port's `advanceHunger` is
		// one tick, with the scene gating the WellFed skip.
		let state: HungerState = {
			hunger: c.case === 'hunger_starving' ? 450 : 0,
			partialDamage: 0,
			hp: c.ht,
			maxHp: c.ht,
		};
		const portRows: [number, number, number, number][] = [];
		let firstMismatch = '';
		let ok = true;
		for (const [t, level, partial, hp] of c.rows) {
			if (c.case !== 'hunger_wellfed') state = advanceHunger(state).state;
			portRows.push([t, state.hunger, state.partialDamage, state.hp]);
			if (!near(level, state.hunger) || !near(partial, state.partialDamage) || hp !== state.hp) {
				ok = false;
				if (!firstMismatch) firstMismatch = `turn ${t}: java=[${t},${level},${partial},${hp}] port=[${t},${state.hunger},${state.partialDamage},${state.hp}]`;
			}
		}
		checked += c.rows.length;
		gate(`${c.case} ht=${c.ht}: ${c.rows.length} turns of level/partial/hp match Java`, ok, firstMismatch);
	} else if (c.case === 'wellfed') {
		let remaining: number | null = 450;
		let hp = c.hp ?? 15;
		let ok = true;
		let firstMismatch = '';
		let detachedAt = -1;
		for (const [t, left, javaHp] of c.rows) {
			const step = advanceWellFed(remaining ?? 0, hp, c.ht);
			remaining = step.remaining;
			hp += step.heal;
			if (remaining === null && detachedAt === -1) detachedAt = t;
			if ((remaining === null ? -1 : remaining) !== left || hp !== javaHp) {
				ok = false;
				if (!firstMismatch) firstMismatch = `turn ${t}: java=[${left},${javaHp}] port=[${remaining === null ? -1 : remaining},${hp}]`;
			}
		}
		checked += c.rows.length;
		gate(`wellfed ht=${c.ht}: clock/heal/detach match Java (detach at turn ${detachedAt})`, ok, firstMismatch);
	} else if (c.case === 'regen' || c.case === 'regen_starving' || c.case === 'regen_atcap' || c.case === 'regen_dead') {
		const starving = c.case === 'regen_starving';
		let hp = c.hp ?? 1;
		let partial = 0;
		let ok = true;
		let firstMismatch = '';
		for (const [t, javaPartial, javaHp] of c.rows) {
			const step = tickRegeneration(hp, c.ht, partial, { regenOn: true, starving, delay: 10, ticks: 1 });
			hp = step.hp;
			partial = step.partial;
			if (!near(javaPartial, partial) || javaHp !== hp) {
				ok = false;
				if (!firstMismatch) firstMismatch = `turn ${t}: java=[${javaPartial},${javaHp}] port=[${partial},${hp}]`;
			}
		}
		checked += c.rows.length;
		gate(`${c.case} ht=${c.ht}: partial/hp curve matches Java`, ok, firstMismatch);
	} else if (c.case === 'burnhero') {
		// Java's `Burning.act()` hero branch, per tick: the `NormalIntRange` damage (the two
		// averaged float draws of `advanceBuffs`'s burning branch), then `burnIncrement++` and
		// the `Random.Int(3)` cook gate (`burnCookGate`), then on a cook `Random.element`'s
		// `Int(size)` pick over `burnCookCandidates` - one item off the picked stack, meat
		// cooking into one chargrilledMeat. All draws ride one `SpdJavaRandom` seeded like
		// `pushGenerator`, in Java's own order (damage floats, gate, element).
		const rng = new SpdJavaRandom(spdScramble(BigInt(c.seed ?? '1')));
		const unused = (name: string): never => { throw new Error(`burnhero: SimulationRandom.${name} has no draw here`); };
		const random: SimulationRandom = {
			float: (max) => rng.nextFloat() * max,
			normalRange: () => unused('normalRange'),
			range: () => unused('range'),
			int: () => unused('int'),
			chance: () => unused('chance'),
		};
		// The synthetic bag mirrors Java's category-sorted backpack order (Generator.Category.order:
			// weapon < food < scroll, tag v3.3.8): Mace, MysteryMeat, then the two scroll stacks -
			// so the burnable list is [meat, scrollIdentify] once the unique scrollUpgrade is excluded.
			const items: { id: string; quantity: number }[] = c.kind === 'mixed'
			? [{ id: 'mace', quantity: 1 }, { id: 'meat', quantity: 3 }, { id: 'scrollUpgrade', quantity: 1 }, { id: 'scrollIdentify', quantity: 1 }]
			: c.kind === 'meatonly'
				? [{ id: 'meat', quantity: 2 }]
				: [];
		let buffs: BuffState = { burning: BUFF_DURATION.burning };
		let hp = 100;
		let increment = 0;
		let detached = false;
		let ok = true;
		let firstMismatch = '';
		for (const row of c.rows as unknown as [number, number, number, number, number, number, number, number][]) {
			const [t, javaDmg, javaHp, javaInc, upg, idf, meat, grilled] = row;
			const before = hp;
			const step = advanceBuffs(buffs, random, 1);
			hp -= step.damage;
			buffs = step.buffs;
			const cook = burnCookGate(increment, () => rng.nextInt(3));
			increment = cook.next;
			if (cook.cook) {
				const candidates = burnCookCandidates(items);
				//Java rolls `Random.element` only over a non-empty burnable list.
				if (candidates.length > 0) {
					const pick = candidates[rng.nextInt(candidates.length)]!;
					pick.quantity -= 1;
					if (pick.id === 'meat') {
						const steak = items.find((it) => it.id === 'chargrilledMeat');
						if (steak) steak.quantity += 1;
						else items.push({ id: 'chargrilledMeat', quantity: 1 });
					}
				}
			}
			const counts = (['scrollUpgrade', 'scrollIdentify', 'meat', 'chargrilledMeat'] as const)
				.map((id) => items.find((it) => it.id === id)?.quantity ?? 0);
			detached = buffs.burning === undefined;
			if (before - hp !== javaDmg || hp !== javaHp || increment !== javaInc
				|| counts[0] !== upg || counts[1] !== idf || counts[2] !== meat || counts[3] !== grilled) {
				ok = false;
				if (!firstMismatch) firstMismatch = `turn ${t}: java=[${row}] port=[${t},${before - hp},${hp},${increment},${counts.join(',')}]`;
			}
		}
		checked += c.rows.length;
		gate(`burnhero ${String(c.kind)}@${c.seed ?? '1'}: damage/cook gate/item counts match Java (detached ${detached})`, ok && detached === !!c.detached, firstMismatch || (detached !== !!c.detached ? `detached: java=${String(c.detached)} port=${String(detached)}` : ''));
	} else {
		gate(`unknown case ${String((c as DumpCase).case)}`, false);
	}
}

console.log(`heroturn parity: ${checked} per-turn figures compared`);
if (failed > 0) { console.log(`heroturn parity: ${failed} FAILED`); process.exit(1); }
console.log('heroturn parity: OK');
