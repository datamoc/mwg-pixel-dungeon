/**
 * R013 `actors` parity stage, TypeScript half: compares the `ActorSchedulingHarness` Java dump (the
 * real `Actor.process()` selection loop over probe actors, tag `v3.3.8`) against the port's turn
 * queue - mwg's `Roguelike.Scheduler` fed with the actor priorities the scene registers its actors
 * with (`src/simulation/actorPriorities.ts`).
 *
 * What is gated: (1) the priority constants themselves (`HERO_PRIO`/`BLOB_PRIO`/`MOB_PRIO`/`BUFF_PRIO`
 * equal the values Java's `Actor` declares, read from the dump header); (2) the order, and the times,
 * every probe acts at over 160 acts of four scenarios - every priority class tied on whole turns, a
 * mix of half/whole/double-turn costs, a hero with varying action costs, and the "more specific"
 * `MOB_PRIO + 1` priority - so the tie-break `time` then `priority` is exercised at every shared
 * instant. Names must match exactly and times to float32 precision (Java's `time` is a float).
 *
 * What is reported but not gated: Java breaks a tie between two actors of the SAME priority by
 * `HashSet` iteration order (unspecified), so the scenarios never schedule such a pair; and Java's
 * float32 `time` with `spendConstant`'s near-whole rounding differs from mwg's float64 times for
 * non-dyadic costs (a tie that float32 keeps can be a near-miss in float64) - recorded in ROADMAP R164
 * as an `mwg` Scheduler matter, not gated here.
 *
 * Usage (wired into `tools/parity/run-parity.mjs --stage actors`):
 *   node tools/scratch/parityActorSchedulingTrace.mjs --java <dump>
 */
import { readFileSync } from 'node:fs';
import { Roguelike } from 'mwg';
import { BLOB_PRIO, BUFF_PRIO, HERO_PRIO, MOB_PRIO } from '../src/simulation/actorPriorities';

interface Probe { name: string; priority: number; costs: number[]; delay: number }
interface DumpScenario { scenario: string; rows: [string, number][] }

const javaPath = process.argv[process.argv.indexOf('--java') + 1];
if (!javaPath) {
	console.error('usage: parityActorSchedulingTrace.mjs --java <dump>');
	process.exit(2);
}
const lines = readFileSync(javaPath, 'utf8').split('\n').filter((line) => line.trim().length > 0);
const header = JSON.parse(lines[0] as string) as { tool: string; priorities: { hero: number; blob: number; mob: number; buff: number } };
if (header.tool !== 'parityActorScheduling-java') {
	console.error(`not an actor-scheduling dump: ${javaPath}`);
	process.exit(2);
}
const scenarios = lines.slice(1).map((line) => JSON.parse(line) as DumpScenario);

let failed = 0;
const gate = (name: string, ok: boolean, detail = ''): void => {
	console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`);
	if (!ok) failed++;
};

gate('actor priority constants equal Java Actor.HERO_PRIO/BLOB_PRIO/MOB_PRIO/BUFF_PRIO',
	HERO_PRIO === header.priorities.hero && BLOB_PRIO === header.priorities.blob && MOB_PRIO === header.priorities.mob && BUFF_PRIO === header.priorities.buff,
	`port ${HERO_PRIO}/${BLOB_PRIO}/${MOB_PRIO}/${BUFF_PRIO} vs Java ${header.priorities.hero}/${header.priorities.blob}/${header.priorities.mob}/${header.priorities.buff}`);

// The same four scenarios the harness runs (kept in step by name; a drift shows as an order mismatch).
const SCENARIOS: Record<string, Probe[]> = {
	'turn-order': [
		{ name: 'hero', priority: HERO_PRIO, costs: [1], delay: 0 },
		{ name: 'blob', priority: BLOB_PRIO, costs: [1], delay: 0 },
		{ name: 'mobA', priority: MOB_PRIO, costs: [1], delay: 0 },
		{ name: 'buff', priority: BUFF_PRIO, costs: [1], delay: 0 },
	],
	'mixed-speeds': [
		{ name: 'hero', priority: HERO_PRIO, costs: [1], delay: 0 },
		{ name: 'fast', priority: MOB_PRIO, costs: [0.5], delay: 0.25 },
		{ name: 'slow', priority: MOB_PRIO, costs: [2], delay: 0.5 },
		{ name: 'turn', priority: MOB_PRIO, costs: [1], delay: 0 },
	],
	'hero-costs': [
		{ name: 'hero', priority: HERO_PRIO, costs: [1, 2, 0.5, 0.5, 1], delay: 0 },
		{ name: 'mobA', priority: MOB_PRIO, costs: [1], delay: 0.25 },
		{ name: 'mobB', priority: MOB_PRIO, costs: [1.5], delay: 0 },
		{ name: 'buff', priority: BUFF_PRIO, costs: [1], delay: 0 },
	],
	'specific-priority': [
		{ name: 'hero', priority: HERO_PRIO, costs: [1], delay: 0.5 },
		{ name: 'plain', priority: MOB_PRIO, costs: [1], delay: 0.5 },
		{ name: 'special', priority: MOB_PRIO + 1, costs: [1], delay: 0.5 },
		{ name: 'buff', priority: BUFF_PRIO, costs: [1], delay: 0.5 },
	],
};

for (const s of scenarios) {
	const probes = SCENARIOS[s.scenario];
	if (!probes) { gate(`scenario ${s.scenario} is known to the port side`, false); continue; }
	const scheduler = new Roguelike.Scheduler<{ name: string; speed: number; priority: number }>();
	const state = new Map<string, { actor: { name: string; speed: number; priority: number }; costs: number[]; i: number }>();
	for (const p of probes) {
		const actor = { name: p.name, speed: 1, priority: p.priority };
		state.set(p.name, { actor, costs: p.costs, i: 0 });
		scheduler.add(actor, p.delay, p.priority);
	}
	let firstOrder = -1;
	let firstTime = -1;
	s.rows.forEach(([javaName, javaTime], index) => {
		const actor = scheduler.peek();
		const portTime = scheduler.now;
		if (!actor) { if (firstOrder < 0) firstOrder = index; return; }
		const entry = state.get(actor.name)!;
		if (actor.name !== javaName && firstOrder < 0) firstOrder = index;
		if (Math.abs(portTime - javaTime) > 1e-6 * Math.max(1, Math.abs(javaTime)) && firstTime < 0) firstTime = index;
		scheduler.spend(entry.costs[entry.i++ % entry.costs.length] as number);
	});
	gate(`${s.scenario}: the same actor acts at every one of ${s.rows.length} steps`, firstOrder < 0, firstOrder < 0 ? '' : `first order mismatch at act ${firstOrder} (Java ${s.rows[firstOrder]![0]})`);
	gate(`${s.scenario}: every act happens at Java's time (float32 precision)`, firstTime < 0, firstTime < 0 ? '' : `first time mismatch at act ${firstTime}`);
}

if (failed > 0) {
	console.log(`actors parity: ${failed} FAILED`);
	process.exit(1);
}
console.log('actors parity: OK');
