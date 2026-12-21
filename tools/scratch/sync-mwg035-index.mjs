import { spawnSync } from 'node:child_process';
function git(args) {
  const result = spawnSync('git', args, { encoding: 'utf8' });
  if (result.status !== 0) throw new Error(result.stderr);
  return result.stdout.trim();
}
const paths = git(['diff-tree', '--no-commit-id', '--name-only', '-r', 'HEAD']).split('\n');
for (const path of paths) {
  const original = git(['ls-tree', 'HEAD^', '--', path]);
  const current = git(['ls-files', '-s', '--', path]);
  const oldBlob = original ? original.split(/\s+/)[2] : '';
  const indexedBlob = current ? current.split(/\s+/)[1] : '';
  if (oldBlob !== indexedBlob) throw new Error(`Peer staged change in ${path}; leave shared index alone`);
}
for (const path of paths) {
  const [mode, , blob] = git(['ls-tree', 'HEAD', '--', path]).split(/\s+/);
  git(['update-index', '--add', '--cacheinfo', `${mode},${blob},${path}`]);
}
console.log(git(['diff', 'HEAD', '--', ...paths]) || 'Own committed paths match HEAD; other index entries preserved.');
