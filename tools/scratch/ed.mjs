// usage: node ed.mjs spec.json  ; spec = { "file": [ ["anchor","replacement"], ... ], ... }  - applies to the worktree AND writes HEAD-based override blobs
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const spec = JSON.parse(readFileSync(process.argv[2], 'utf8'));
mkdirSync('tools/scratch/override', { recursive: true });
const apply = (text, edits, file) => {
	let t = text;
	for (const [a, b] of edits) {
		if (t.split(a).length !== 2) throw new Error(`anchor not unique/found in ${file}: ${a.slice(0, 60)}`);
		t = t.replace(a, () => b);
	}
	return t;
};
for (const [file, edits] of Object.entries(spec)) {
	const work = readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
	writeFileSync(file, apply(work, edits, file));
	const base = execSync(`git show HEAD:${file}`, { encoding: 'utf8', maxBuffer: 1 << 28 });
	writeFileSync('tools/scratch/override/' + file.replaceAll('/', '__'), apply(base, edits, file + ' (HEAD)'));
	console.log('edited', file);
}
