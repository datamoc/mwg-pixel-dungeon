// Commit the classes/structures/philosophy extension of the mwg API audit through a
// PRIVATE index (AGENTS.md "committing - prompt, not batched" + the shared-worktree rule):
// the shared index carries peers' staged edits, so whole-file blobs are taken only for
// files whose `git diff HEAD` I reviewed hunk-by-hunk and found to be mine alone, and the
// one mixed file (coverage rows) is rebuilt as HEAD-bytes + my rows.
//
// Node, git plumbing only. Run from the repo root after verification passes.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const args = (a, opts = {}) =>
	execFileSync('git', a, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...opts }).trim();
const blob = (spec) => execFileSync('git', ['cat-file', 'blob', spec], { encoding: 'buffer' });
const norm = (s) => s.replace(/\r\n/g, '\n');

const index = 'tools/scratch/mwg-philosophy-private.index';
const env = { ...process.env, GIT_INDEX_FILE: index };
args(['read-tree', 'HEAD'], { env });

const add = (path, buffer) => {
	// --path keeps CRLF/LF handling identical to what git would do with the worktree file.
	const sha = execFileSync('git', ['hash-object', '-w', '--path', path, '--stdin'], {
		input: buffer,
		encoding: 'utf8',
	}).trim();
	args(['update-index', '--add', '--cacheinfo', `100644,${sha},${path}`], { env });
	return sha;
};

// 1. Files whose full worktree-vs-HEAD diff I reviewed above: every hunk is mine.
for (const path of [
	'tools/audit-mwg-api.mjs',
	'tools/mwg-api-audit.mjs',
	'src/simulation/combatState.ts',
]) {
	const work = readFileSync(path);
	if (norm(work.toString('utf8')) === norm(blob(`HEAD:${path}`).toString('utf8'))) {
		throw new Error(`${path}: worktree still equals HEAD - my edit is missing`);
	}
	add(path, work);
}

// 2. New file, mine outright: the settled-dungeon screenshot script used for the visual
//    verification this commit claims. It must be untracked (the new-file assumption).
const fresh = 'tools/scratch/bt-settled.mjs';
if (args(['ls-files', fresh], { env })) throw new Error(`${fresh}: already tracked - new-file assumption broken`);
add(fresh, readFileSync(fresh));

// 3. The shared coverage row file: HEAD's bytes with my previous audit row REPLACED by
//    the amended row plus the new ADR-inventory row. Peers' staged and unstaged rows in
//    this file stay uncommitted - only my two rows enter the commit.
const coverage = 'coverage/rows-architecture-mwg-and-simulation.md';
const headCoverage = blob(`HEAD:${coverage}`);
const headLines = headCoverage.toString('utf8').split(/\r?\n/);
const oldIdx = headLines.findLastIndex((l) => l.startsWith('| MWG API audit:'));
if (oldIdx === -1) throw new Error('HEAD has no audit row to amend - re-plan the coverage edit');
const workLines = readFileSync(coverage, 'utf8').split(/\r?\n/);
const pick = (prefix) => {
	const rows = workLines.filter((l) => l.startsWith(prefix));
	if (!rows.length) throw new Error(`my coverage row not found: ${prefix}`);
	return rows[rows.length - 1];
};
const auditRow = pick('| MWG API audit:');
const adrRow = pick('| MWG architecture philosophy');
if (auditRow === headLines[oldIdx]) throw new Error('audit row is byte-identical to HEAD - the amendment did not land');
const before = headLines.slice(0, oldIdx);
while (before.length && before[before.length - 1] === '') before.pop();
const combined = Buffer.from(`${before.join('\n')}\n${auditRow}\n${adrRow}\n`);
add(coverage, combined);

const tree = args(['write-tree'], { env });
const message = [
	'extend the mwg API audit to classes, structures and framework philosophy',
	'',
	'The gate now scans local interface/type/class declarations as well as functions',
	'and numeric constants: a framework structure copied into a port duplicates the',
	'capability just as a copied function does. mwg exports 1440 unique names across',
	'the 27 subpaths (572 interfaces, 159 types, 210 classes, 452 functions, 47',
	'values), and the added scan found 6 new collisions, each recorded with its',
	'reason: Direction (SPD room wall sides vs i18n ltr/rtl), LogLevel (alias of the',
	'adopted MessageLevel vs core/Log console levels), Rect (edge rect vs x/y/width/',
	'height), Stats (Java Mob stat row vs Record<string, number>), Creature (SPD Char',
	'interface vs the species-based battle class), World (puzzle fixture vs the map/',
	'entity class).',
	'',
	'One real copy was adopted: combatState.ts re-exports mwg/roguelike Step',
	'(identical {x,y}) type-only, so the temp-tree harnesses erase it before any',
	'module resolution - unlike the chebyshevDistance value beside it.',
	'',
	'The gate also enforces three Best Practices invariants: src/simulation takes',
	'mwg types only (self-tested inline against 6 import shapes so a regex edit',
	'cannot disarm it), three-d is never imported, and the two-d/pixi-interop escape',
	'hatch stays within its budget of 38 files - it may fall, and rises only with a',
	'reason beside the number. The audit files are excluded from the adoption scan so',
	'a reason string naming an export cannot count as adoption. Result: 345 adopted /',
	'1984 classified / 16 collisions / 0 undecided.',
	'',
	'Coverage: the audit row is amended in place and a new row inventories the',
	'framework ADRs 001-008 against the port import by import, naming what is',
	'adopted (SimulationRuntime+Scheduler, createHandles/EntityId, ReactionTable,',
	'SaveSystem, I18n.t) and what is decided-not-adopted with its reason',
	'(PresentationQueue, GameEvent/Signal, SemanticMessage).',
].join('\n');

const head1 = args(['rev-parse', 'HEAD']);
const commit = execFileSync('git', ['commit-tree', tree, '-p', head1, '-m', message], {
	encoding: 'utf8',
}).trim();
args(['update-ref', 'HEAD', commit, head1]);
console.log(`committed ${commit} on top of ${head1}`);
console.log(args(['show', '--stat', '--oneline', commit]));
