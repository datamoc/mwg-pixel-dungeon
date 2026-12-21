// R022 commit builder: assemble a private index from HEAD + only my hunks, never touching the shared index.
//  - worktreeFiles: the whole worktree copy is mine (every hunk vs HEAD checked by hand).
//  - lineFiles: take HEAD's file, but swap in the worktree's line whose unique marker is named
//    (used where peers have unrelated hunks in the same file, so a whole-file or whole-hunk take
//    would carry their WIP).
//  - patchFiles: take HEAD's file plus only the diff hunks whose index is listed as mine; every
//    dropped and kept hunk is asserted against its expected content so a hunk can't travel silently.
//
// Usage: node tools/scratch/build-r022.mjs                 -> prints "<tree> <parent>"
//        node tools/scratch/build-r022.mjs --commit "subject" -> commit-tree + update-ref HEAD
import { execFileSync } from 'node:child_process';
import { writeFileSync, readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const cwd = process.cwd();
const git = (args, env = {}) =>
	execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 128e6, env: { ...process.env, ...env } });

const work = mkdtempSync(join(tmpdir(), 'r022-'));
const idx = join(cwd, 'tools', 'scratch', 'r022-index'); // fixed path so a later step can re-inspect it
rmSync(idx, { force: true });
git(['read-tree', 'HEAD'], { GIT_INDEX_FILE: idx });
const I = (args) => git(args, { GIT_INDEX_FILE: idx });
const blobOf = (path) => git(['show', `HEAD:${path}`]);
const workOf = (path) => readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
const stage = (path, text) => {
	const tmp = join(work, path.replace(/[\\/]/g, '_') + '.body');
	writeFileSync(tmp, text, 'utf8');
	const sha = git(['hash-object', '-w', `--path=${path}`, tmp]).trim();
	I(['update-index', '--add', '--cacheinfo', `100644,${sha},${path}`]);
	return sha;
};

const worktreeFiles = [
	'src/scenes/mobOnHit.ts',
	'src/scenes/dungeon/combatResolution.ts',
	'src/scenes/dungeon/monsters/monsterAi.ts',
	'tools/verifyCursedWandTier.mjs',
];

// Files that do not exist at HEAD yet (the live check), staged wholesale.
const newFiles = [
	'tools/scratch/r022-livecheck.mjs',
];

const lineFiles = [
	{
		path: 'ROADMAP.md',
		marker: '**R022**',
		headMustContain: '**Still open:** ChaosElemental\'s cursed-wand effect table;',
		workMustContain: '**Closed 2026-10-05:** ChaosElemental now runs Java\'s real cursed-wand table',
	},
	{
		path: 'coverage/rows-monsters-bosses-and-combat.md',
		marker: 'Four concrete Elemental kits',
		headMustContain: 'Not modelled still: the Chaos cursed-wand table.',
		workMustContain: '**Ported 2026-10-05 (R022):** ChaosElemental\'s cursed-wand table is live',
	},
];

const patchFiles = [
	{
		path: 'src/scenes/dungeon/hero/cursedWandCast.ts',
		mine: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 20, 21],
		peer: { 0: 'cursedTimeStasisDuration', 1: 'spawnBlastWave', 19: 'spawnBlastWave' },
	},
	{
		path: 'tools/verifyArmorAbilities.mjs',
		mine: [0, 1],
		peer: { 2: 'shadowCloneGlyphLevel', 3: 'shadowCloneGlyphLevel', 4: 'shadowCloneViscosityDamage', 5: 'cloneDefenderGate', 6: 'ShadowAlly' },
	},
];

const which = process.argv.includes('--patch-only') ? 'patch' : 'all';

// 1. whole-worktree files
if (which === 'all') {
	for (const path of worktreeFiles) {
		const head = blobOf(path).replace(/\r\n/g, '\n');
		const wt = workOf(path);
		if (head === wt) throw new Error(`${path}: worktree equals HEAD - nothing of mine there`);
		stage(path, wt);
		console.log(`worktree  ${path}`);
	}
}

// 1b. new files that are absent from HEAD, staged whole
if (which === 'all') {
	for (const path of newFiles) {
		let existsAtHead = true;
		try { git(['cat-file', '-e', `HEAD:${path}`]); } catch { existsAtHead = false; }
		if (existsAtHead) throw new Error(`${path}: already exists at HEAD - not a new file`);
		stage(path, workOf(path));
		console.log(`new       ${path}`);
	}
}

// 2. HEAD + one swapped line each
if (which === 'all') {
	for (const spec of lineFiles) {
		const head = blobOf(spec.path).replace(/\r\n/g, '\n');
		const wt = workOf(spec.path);
		const pick = (text, label) => {
			const lines = text.split('\n').filter((l) => l.includes(spec.marker));
			if (lines.length !== 1) throw new Error(`${spec.path}: ${label} has ${lines.length} lines with ${spec.marker}`);
			return lines[0];
		};
		const h = pick(head, 'HEAD');
		const w = pick(wt, 'worktree');
		if (h === w) throw new Error(`${spec.path}: the ${spec.marker} line is unchanged, nothing to swap`);
		if (!h.includes(spec.headMustContain)) throw new Error(`${spec.path}: HEAD line lost its expected text`);
		if (!w.includes(spec.workMustContain)) throw new Error(`${spec.path}: worktree line is not my closed text`);
		const out = head.split('\n').map((l) => (l === h ? w : l)).join('\n');
		stage(spec.path, out);
		console.log(`HEAD+line ${spec.path}`);
	}
}

// 3. HEAD + only my diff hunks
for (const spec of patchFiles) {
	const full = git(['-c', 'core.quotepath=false', 'diff', 'HEAD', '--', spec.path]);
	const parts = full.split(/^diff --git /m);
	if (parts.length !== 2) throw new Error(`${spec.path}: expected one diff header, got ${parts.length - 1}`);
	const body = parts[1];
	const firstAt = body.indexOf('@@');
	const header = body.slice(0, firstAt); // diff --git ... --- ... +++ ...
	const hunks = body.slice(firstAt).split(/^@@/m).slice(1);
	const wantMine = new Set(spec.mine);
	const idxs = [...hunks.keys()];
	if (idxs.length !== spec.mine.length + Object.keys(spec.peer).length)
		throw new Error(`${spec.path}: ${hunks.length} hunks, expected ${spec.mine.length} mine + ${Object.keys(spec.peer).length} peer`);
	for (const [i, must] of Object.entries(spec.peer)) {
		const changed = hunks[i].split('\n').filter((l) => /^[+-]/.test(l)).join('\n');
		if (!changed.includes(must)) throw new Error(`${spec.path}: peer hunk ${i} lacks "${must}" - reclassify`);
	}
	const mine = spec.mine.map((i) => hunks[i]).join('@@');
	const patch = header + '@@' + mine;
	const p = join(work, 'mine.patch');
	writeFileSync(p, patch, 'utf8');
	I(['apply', '--cached', '--whitespace=nowarn', p]);
	const staged = git(['show', `:${spec.path}`], { GIT_INDEX_FILE: idx });
	for (const i of spec.mine) {
		// every kept hunk must now be present in the staged blob
		const add = hunks[i].split('\n').filter((l) => /^\+[^+]/.test(l)).map((l) => l.slice(1));
		for (const line of add) if (!staged.includes(line)) throw new Error(`${spec.path}: hunk ${i} line missing after apply: ${line.slice(0, 80)}`);
	}
	for (const [i, must] of Object.entries(spec.peer)) {
		const add = hunks[i].split('\n').filter((l) => /^\+[^+]/.test(l)).map((l) => l.slice(1));
		for (const line of add) if (staged.includes(line)) throw new Error(`${spec.path}: PEER hunk ${i} leaked into my blob: ${line.slice(0, 80)}`);
	}
	console.log(`HEAD+hunk ${spec.path} (mine ${spec.mine.length}/${hunks.length})`);
}

const tree = git(['write-tree'], { GIT_INDEX_FILE: idx }).trim();
const parent = git(['rev-parse', 'HEAD']).trim();

// Regions of my own kept hunks that also carry peer WIP (same hunk, unrelated change): put the
// region back to HEAD's text so their work does not travel with my commit.
const revertRegions = [
	{
		path: 'src/scenes/dungeon/hero/cursedWandCast.ts',
		from: "if (effect === 'petrify') {",
		to: "spawnTrapSpecks(this.effectLayer, this.effectBursts, this.hero.x, this.hero.y, 'steam');",
		mustContain: 'cursedTimeStasisDuration',
		why: 'peer Petrify/TimeStasis rework shares the teleport user-threading hunk',
	},
];
for (const spec of revertRegions) {
	const head = blobOf(spec.path).replace(/\r\n/g, '\n');
	let text = git(['show', `:${spec.path}`], { GIT_INDEX_FILE: idx });
	const cut = (t, label) => {
		const a = t.indexOf(spec.from);
		if (a < 0) throw new Error(`${spec.path}: ${label}: start marker not found`);
		const b = t.indexOf(spec.to, a);
		if (b < 0) throw new Error(`${spec.path}: ${label}: end marker not found`);
		return [a, b + spec.to.length];
	};
	const [ha, hb] = cut(head, 'HEAD');
	const [ta, tb] = cut(text, 'staged');
	const headRegion = head.slice(ha, hb);
	const myRegion = text.slice(ta, tb);
	if (headRegion === myRegion) throw new Error(`${spec.path}: region already equals HEAD`);
	if (!myRegion.includes(spec.mustContain)) throw new Error(`${spec.path}: region lacks peer marker ${spec.mustContain}`);
	text = text.slice(0, ta) + headRegion + text.slice(tb);
	stage(spec.path, text);
	console.log(`reverted  ${spec.path} region (${spec.why})`);
}

const tree2 = git(['write-tree'], { GIT_INDEX_FILE: idx }).trim();
writeFileSync(join(cwd, 'tools', 'scratch', 'r022-staged.diff'),
	git(['-c', 'core.quotepath=false', 'diff', '--cached', 'HEAD'], { GIT_INDEX_FILE: idx }), 'utf8');
console.log(`${tree2} ${parent}`);

const subjectIdx = process.argv.indexOf('--commit');
if (subjectIdx >= 0) {
	const subject = process.argv[subjectIdx + 1];
	const commit = git(['commit-tree', tree2, '-p', parent, '-m', subject]).trim();
	git(['update-ref', 'HEAD', commit, parent]);
	console.log(`committed ${commit}`);
}
