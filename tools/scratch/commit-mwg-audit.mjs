// Commit the MWG API-audit work through a PRIVATE index (AGENTS.md "committing" rule):
// the shared index and worktree carry peers' staged and unstaged edits, so whole-file
// blobs are taken only for files that were clean before I touched them, and the two
// shared files I changed are rebuilt as HEAD-bytes + my hunk.
//
// Node, git plumbing only. Run from the repo root after verification passes.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const args = (a, opts = {}) =>
	execFileSync('git', a, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...opts }).trim();
const blob = (spec) => execFileSync('git', ['cat-file', 'blob', spec], { encoding: 'buffer' });
const norm = (s) => s.replace(/\r\n/g, '\n');

const index = 'tools/scratch/mwg-audit-private.index';
const env = { ...process.env, GIT_INDEX_FILE: index };
try {
	args(['read-tree', 'HEAD'], { env });
} catch (error) {
	console.error('read-tree failed - delete the stale private index and retry');
	throw error;
}

const add = (path, buffer) => {
	// --path keeps CRLF/LF handling identical to what git would do with the worktree file.
	const sha = execFileSync('git', ['hash-object', '-w', '--path', path, '--stdin'], {
		input: buffer,
		encoding: 'utf8',
	}).trim();
	args(['update-index', '--add', '--cacheinfo', `100644,${sha},${path}`], { env });
	return sha;
};

// 1. New files: mine outright, nothing to filter.
for (const path of ['tools/audit-mwg-api.mjs', 'tools/mwg-api-audit.mjs']) {
	add(path, readFileSync(path));
}

// 2. Files I edited that were clean against HEAD first (checked with `git diff HEAD`).
for (const path of ['src/ui/inventoryDock.ts', 'src/simulation/combatState.ts']) {
	const work = readFileSync(path, 'utf8');
	if (norm(work) === norm(blob(`HEAD:${path}`).toString('utf8'))) {
		throw new Error(`${path}: worktree still equals HEAD - my edit is missing`);
	}
	add(path, Buffer.from(work, 'utf8'));
}

// 3. package.json: HEAD plus exactly one line - `test:mwg` gains the audit. Prove it by
//    reverting that line and requiring HEAD back, so no peer edit can ride along.
const pkg = 'package.json';
const headPkg = norm(blob(`HEAD:${pkg}`).toString('utf8'));
const workPkg = norm(readFileSync(pkg, 'utf8'));
const mine = '"test:mwg": "node tools/verifyMwgCompatibility.mjs && node tools/audit-mwg-api.mjs"';
const original = '"test:mwg": "node tools/verifyMwgCompatibility.mjs"';
if (!workPkg.includes(mine)) throw new Error('package.json: my test:mwg edit is missing');
if (workPkg.replace(mine, original) !== headPkg) {
	throw new Error('package.json: reverting my one line does not yield HEAD - someone else is mixed in');
}
add(pkg, Buffer.from(workPkg, 'utf8'));

// 4. The shared coverage row file: HEAD's bytes (peers' edits stay uncommitted) plus my row.
const coverage = 'coverage/rows-architecture-mwg-and-simulation.md';
const headCoverage = blob(`HEAD:${coverage}`);
const row = readFileSync(coverage, 'utf8')
	.split(/\r?\n/)
	.filter((l) => l.startsWith('| MWG API audit:'))
	.pop();
if (!row) throw new Error('my coverage row was not found at the tail of the worktree file');
const combined = Buffer.concat([
	headCoverage,
	Buffer.from(headCoverage.toString('utf8').endsWith('\n') ? '' : '\n'),
	Buffer.from(`${row}\n`),
]);
add(coverage, combined);

const tree = args(['write-tree'], { env });
const message = [
	"audit every mwg export; adopt mwg/core's clamp in inventoryDock",
	'',
	'tools/audit-mwg-api.mjs (wired into test:mwg alongside the 46 compatibility',
	'checks) walks all 2329 exports of the 27 importable @datamoc/mw_games subpaths',
	'through the TS checker and fails on an export that is neither named by src/ nor',
	'covered by one of the 85 entries in tools/mwg-api-audit.mjs, on an entry that no',
	'longer covers anything, or on an unreviewed local function whose name is an MWG',
	'export it never imports: 346 adopted / 1983 classified / 8 documented',
	'collisions / 0 undecided.',
	'',
	'The pass found one adoptable copy: inventoryDock.ts now calls the clamp from',
	'mwg/core instead of its own 0-255 tint closure (same arithmetic). The two copies',
	'in src/simulation stay local on purpose and now say why - subclassPassives.ts',
	'and combatState.ts cannot follow because verifySimulation/verifySubclassPassives',
	'transpile those files into a bare CommonJS tree whose node_modules/mwg shims',
	'only mwg/core, mwg/simulation, mwg/mwl and the barrel, so a runtime',
	'mwg/roguelike import there dies with MODULE_NOT_FOUND. The other 8 flagged',
	'names are name collisions rather than copies, each with its reason recorded.',
].join('\n');

const head1 = args(['rev-parse', 'HEAD']);
const commit = execFileSync('git', ['commit-tree', tree, '-p', head1, '-m', message], {
	encoding: 'utf8',
}).trim();
args(['update-ref', 'HEAD', commit, head1]);
console.log(`committed ${commit} on top of ${head1}`);
console.log(args(['show', '--stat', '--oneline', commit]));
