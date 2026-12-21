// usage: node commit_files.mjs "<message>" <idxname> file1 file2 ... ; files read from worktree unless overridden by tools/scratch/override/<path with __>
import { execSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
const [msg, idx, ...files] = process.argv.slice(2);
const env = { ...process.env, GIT_INDEX_FILE: `${process.cwd()}/tools/scratch/${idx}.idx` };
const sh = (c) => execSync(c, { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const old = sh('git rev-parse HEAD');
sh('git read-tree HEAD');
for (const f of files) {
	const over = `tools/scratch/override/${f.replaceAll('/', '__')}`;
	const path = existsSync(over) ? over : f;
	const hash = sh(`git hash-object -w "${path}"`);
	sh(`git update-index --add --cacheinfo 100644,${hash},${f}`);
}
const tree = sh('git write-tree');
const full = `${msg}\n\nCo-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`;
const neu = execSync(`git commit-tree ${tree} -p ${old} -F -`, { env, encoding: 'utf8', input: full }).trim();
console.log(old, neu);
console.log(sh(`git diff --stat ${old} ${neu}`));
