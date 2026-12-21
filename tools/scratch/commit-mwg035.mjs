import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const files = [
  'package.json', 'package-lock.json', 'src/scenes/dungeonScene.ts',
  'tools/mwg-api-audit.mjs', 'tools/verifyLua.mjs', 'tools/verifyMwgCompatibility.mjs',
  'tools/verifyMwgCamera.mjs', 'coverage/rows-ui-visual-audio-and-i18n.md',
  'coverage/rows-architecture-mwg-and-simulation.md', 'agents_talking.md',
];
const env = { ...process.env, GIT_INDEX_FILE: resolve(`tools/scratch/mwg035-private-${process.pid}.idx`) };
function git(args, input) {
  const result = spawnSync('git', args, { env, input, encoding: 'utf8' });
  if (result.status !== 0) throw new Error(`${args.join(' ')}: ${result.stderr}`);
  return result.stdout.trim();
}
const parent = git(['rev-parse', 'HEAD']);
git(['read-tree', parent]);
for (const file of files) {
  const entry = git(['ls-files', '-s', '--', file]);
  const mode = entry ? entry.split(' ')[0] : '100644';
  const blob = git(['hash-object', '-w', '--', file]);
  git(['update-index', '--add', '--cacheinfo', `${mode},${blob},${file}`]);
}
console.log(git(['diff', '--cached', '--stat']));
const tree = git(['write-tree']);
const commit = git(['commit-tree', tree, '-p', parent], 'Update MWG to 0.35.1 and adopt device-pixel camera snapping\n');
git(['update-ref', 'HEAD', commit, parent]);
console.log(commit);
console.log(git(['show', '--stat', '--oneline', commit]));
console.log(git(['diff', 'HEAD', '--', ...files]));
