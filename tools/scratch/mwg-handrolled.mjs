// Find mwg exports the repo does not import but defines locally under the same name:
// these are the hand-rolled duplicates an adoption pass should target.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const audit = await import('./mwg-audit-lib.mjs');

const rows = await audit.collect();
const files = audit.repoFiles();
const defs = new Map(); // name -> [files]
for (const f of files) {
	const text = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
	for (const m of text.matchAll(/\b(?:function|const|let|class|export function|export const|export class)\s+([A-Za-z_$][\w$]*)/g)) {
		const n = m[1];
		if (!defs.has(n)) defs.set(n, []);
		defs.get(n).push(f.slice(repoRoot.length + 1));
	}
}
const out = [];
for (const r of rows) {
	if (r.error || r.namespace) continue;
	for (const n of r.unimportedNames) {
		if (!/^[A-Za-z_$][\w$]*$/.test(n)) continue;
		if (defs.has(n)) out.push({ subpath: r.subpath, name: n, local: defs.get(n) });
	}
}
for (const o of out) console.log(`${o.subpath}\t${o.name}\t${[...new Set(o.local)].join(', ')}`);
