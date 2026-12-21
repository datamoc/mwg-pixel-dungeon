import { collect } from './mwg-audit-lib.mjs';
const rows = collect();
for (const r of rows) {
	if (r.error) { console.log(`# ${r.subpath} ERROR ${r.error}`); continue; }
	console.log(`# ${r.subpath} exported=${r.exported} imported=${r.importedNames.length} mentioned-not-imported=${r.mentionedNames.filter((n) => !r.importedNames.includes(n)).length} unused=${r.unusedNames.length}`);
	if (process.argv.includes('--list') && r.unusedNames.length) console.log(r.unusedNames.join(' '));
}
