import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const env = { ...process.env, GIT_INDEX_FILE: resolve(`tools/scratch/mwg035-normalize-${process.pid}.idx`) };
function git(args, input) {
  const result = spawnSync('git', args, { env, input });
  if (result.status !== 0) throw new Error(result.stderr.toString());
  return result.stdout;
}
const old = git(['rev-parse', 'HEAD']).toString().trim();
if (!old.startsWith('29f7e5a8')) throw new Error('HEAD changed; refuse to rewrite a peer commit');
const parent = git(['rev-parse', `${old}^`]).toString().trim();
const base = git(['show', `${parent}:agents_talking.md`]);
const bytes = Buffer.concat([base, Buffer.from('\n## 2026-10-11 MWG latest adoption (Codex)\nCoord unreachable; fallback log used. Adopted MWG 0.35.1 in both dependencies and device-pixel camera snapping; Lua limit checks and API reasons updated. Full verify, extra placement suites and Chrome/Firefox camera checks passed; screenshots inspected. Unrelated edits preserved.\n')]);
writeFileSync('agents_talking.md', bytes);
git(['read-tree', old]);
const blob = git(['hash-object', '-w', '--stdin'], bytes).toString().trim();
git(['update-index', '--cacheinfo', `100644,${blob},agents_talking.md`]);
const tree = git(['write-tree']).toString().trim();
console.log(git(['diff', '--cached', parent, '--stat']).toString());
const commit = git(['commit-tree', tree, '-p', parent], Buffer.from('Update MWG to 0.35.1 and adopt device-pixel camera snapping\n')).toString().trim();
git(['update-ref', 'HEAD', commit, old]);
console.log(git(['show', '--stat', '--oneline', commit]).toString());
