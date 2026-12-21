const cp = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const run = (args, options = {}) => cp.execFileSync('git', args, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'inherit'], ...options }).trim();
const base = run(['rev-parse', 'HEAD']);
const index = path.resolve('tools/scratch/r009-private.index');
const env = { ...process.env, GIT_INDEX_FILE: index };
run(['read-tree', base], { env });

const files = [
	['src_scenes_dungeon_environmentFireTraps.ts', 'src/scenes/dungeon/environmentFireTraps.ts'],
	['tools_verifyCombat.mjs', 'tools/verifyCombat.mjs'],
	['coverage_rows-items-consumables-and-crafting.md', 'coverage/rows-items-consumables-and-crafting.md'],
	['ROADMAP.md', 'ROADMAP.md'],
];
for (const [source, target] of files) {
	const data = fs.readFileSync(path.join('tools/scratch/r009-pot-commit', source));
	const blob = run(['hash-object', '-w', '--stdin'], { input: data });
	run(['update-index', '--add', '--cacheinfo', `100644,${blob},${target}`], { env });
}
const tree = run(['write-tree'], { env });
const commit = run(['commit-tree', tree, '-p', base, '-m', 'Move ShatteredPot bees with trap heaps']);
run(['update-ref', 'HEAD', commit, base]);
console.log(JSON.stringify({ base, commit, tree, files: files.map(([, target]) => target) }));
