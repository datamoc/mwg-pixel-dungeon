// Union view: declaring module -> every export that is neither imported nor mentioned
// anywhere in src/ or tools/ (the set an audit must classify with a reason).
import { collect } from './mwg-audit-lib.mjs';

const rows = collect();
const byHome = new Map();
for (const r of rows) {
	if (r.error) continue;
	for (const n of r.unusedNames) {
		const h = r.home(n);
		if (!byHome.has(h)) byHome.set(h, new Set());
		byHome.get(h).add(n);
	}
}
const sorted = [...byHome].sort((a, b) => a[0].localeCompare(b[0]));
let total = 0;
for (const [h, set] of sorted) {
	total += set.size;
	console.log(`${set.size}\t${h.replace('two-d/', 'two-d/')}\t${[...set].sort().join(' ')}`);
}
console.log(`\nTOTAL ${total} exports in ${sorted.length} modules`);
