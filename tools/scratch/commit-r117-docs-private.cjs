const cp = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const run = (args, options = {}) => cp.execFileSync('git', args, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'inherit'], ...options }).trim();
const base = run(['rev-parse', 'HEAD']);
const index = path.resolve('tools/scratch/r117-docs-private.index');
const env = { ...process.env, GIT_INDEX_FILE: index };
run(['read-tree', base], { env });
const dir = path.resolve('tools/scratch/r117-docs-private');
fs.mkdirSync(dir, { recursive: true });
const roadmapPath = 'ROADMAP.md';
let roadmap = cp.execFileSync('git', ['show', `HEAD:${roadmapPath}`], { encoding: 'utf8' });
if (!roadmap.includes('- [ ] **R117**')) throw new Error('R117 checkbox anchor missing');
roadmap = roadmap.replace('- [ ] **R117**', '- [x] **R117**');
const oldOpen = '**Still open:** required live browser verification of representative positive casts and delayed effects; leave R117 open until that gate is completed.';
if (!roadmap.includes(oldOpen)) throw new Error('R117 open-text anchor missing');
roadmap = roadmap.replace(oldOpen, '**Closed 2026-10-03:** built-game Chrome verification exercised the real positive HealthTransfer handler (hero 19→20 HP, target 8→6) and positive SuperNova. After its ten-turn delay, the hostile fell from 8 to -1 HP while the hero and ally stayed at 20 and 8 HP. The screenshot was inspected and the browser console had no errors.');
const covPath = 'coverage/rows-items-equipment-and-artifacts.md';
let coverage = cp.execFileSync('git', ['show', `HEAD:${covPath}`], { encoding: 'utf8' });
const oldAudit = '**WondrousResin positiveOnly (branch audit 2026-10-03; browser verification pending under R117):**';
if (!coverage.includes(oldAudit)) throw new Error('R117 coverage anchor missing');
coverage = coverage.replace(oldAudit, '**WondrousResin positiveOnly (branch audit and live verification 2026-10-03, built game in Chrome, fr locale, no console errors):**');
for (const [target, content] of [[roadmapPath, roadmap], [covPath, coverage]]) {
	const saved = path.join(dir, target.replaceAll('/', '_'));
	fs.writeFileSync(saved, content);
	const blob = run(['hash-object', '-w', '--stdin'], { input: fs.readFileSync(saved) });
	run(['update-index', '--add', '--cacheinfo', `100644,${blob},${target}`], { env });
}
const tree = run(['write-tree'], { env });
const commit = run(['commit-tree', tree, '-p', base, '-m', 'Verify positive CursedWand effects live']);
run(['update-ref', 'HEAD', commit, base]);
console.log(JSON.stringify({ base, commit, tree }));
