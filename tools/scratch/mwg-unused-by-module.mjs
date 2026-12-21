import { collect } from './mwg-audit-lib.mjs';
const rows = collect();
for (const r of rows) {
	if (r.error) { console.log(`# ${r.subpath} ERROR ${r.error}`); continue; }
	if (!r.unusedNames.length) continue;
	console.log(`\n# ${r.subpath} (${r.unusedNames.length} unused of ${r.exported.length})`);
	const byHome = new Map();
	for (const n of r.unusedNames) {
		const h = r.home(n);
		if (!byHome.has(h)) byHome.set(h, []);
		byHome.get(h).push(n);
	}
	for (const [h, list] of [...byHome].sort((a, b) => b[1].length - a[1].length)) {
		console.log(`${h} :: ${list.join(' ')}`);
	}
}
