// Full MWG API audit: enumerate every export of every `mwg` subpath this repo can
// import, and diff it against what src/ and tools/ actually import.
// Usage: node tools/scratch/mwg-audit.mjs [--json]
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const pkgPath = join(repoRoot, 'node_modules', '@datamoc', 'mw_games', 'package.json');
const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));

const subpaths = [];
for (const [key, value] of Object.entries(pkg.exports)) {
	if (typeof value === 'object' && value.types) subpaths.push({ key, types: value.types });
}

// --- exports per subpath, via the TypeScript checker ---
const program = ts.createProgram(
	subpaths.map((s) => join(repoRoot, 'node_modules', '@datamoc', 'mw_games', s.types)),
	{ moduleResolution: ts.ModuleResolutionKind.Bundler, target: ts.ScriptTarget.ES2022, skipLibCheck: true, noEmit: true },
);
const checker = program.getTypeChecker();
const exportsBySubpath = new Map();
for (const s of subpaths) {
	const file = program.getSourceFile(join(repoRoot, 'node_modules', '@datamoc', 'mw_games', s.types));
	if (!file) { exportsBySubpath.set(s.key, new Error('no source file')); continue; }
	const sym = checker.getSymbolAtLocation(file);
	if (!sym) { exportsBySubpath.set(s.key, new Error('no module symbol')); continue; }
	const exports = checker.getExportsOfModule(sym);
	exportsBySubpath.set(s.key, new Set(exports.map((e) => e.getName())));
}

// --- imports actually written in this repo ---
const importers = new Map(); // subpath -> Map(name -> [files])
const walk = (dir) => {
	const out = [];
	for (const entry of readdirSync(dir)) {
		const p = join(dir, entry);
		if (entry === 'node_modules' || entry === 'dist' || entry === '.git') continue;
		const st = statSync(p);
		if (st.isDirectory()) out.push(...walk(p));
		else if (/\.(ts|mts|mjs|js)$/.test(entry)) out.push(p);
	}
	return out;
};
const files = [...walk(join(repoRoot, 'src')), ...walk(join(repoRoot, 'tools'))];
const importRe = /import\s+(?:type\s+)?([^;]*?)\s+from\s+'(mwg[^']*)'/gs;
for (const f of files) {
	const text = readFileSync(f, 'utf8')
		// strip comments so an import mentioned inside prose is not counted
		.replace(/\/\*[\s\S]*?\*\//g, '')
		.replace(/^\s*\/\/.*$/gm, '');
	for (const m of text.matchAll(importRe)) {
		const clause = m[1];
		const raw = m[2];
		// 'mwg' -> '.', 'mwg/two-d/ui' -> './two-d/ui'
		const spec = raw === 'mwg' ? '.' : `.${raw.slice(3)}`;
		const names = [];
		const braces = clause.match(/\{([^}]*)\}/s);
		if (braces) {
			for (const part of braces[1].split(',')) {
				const t = part.trim().replace(/^type\s+/, '');
				if (!t) continue;
				const as = t.split(/\s+as\s+/);
				names.push((as[1] ?? as[0]).trim());
			}
		}
		const def = clause.replace(/\{[^}]*\}/s, '').replace(/^\s*,|,\s*$/g, '').trim();
		if (def && !def.startsWith('*')) names.push(def);
		if (!importers.has(spec)) importers.set(spec, new Map());
		const map = importers.get(spec);
		for (const n of names) {
			if (!map.has(n)) map.set(n, []);
			map.get(n).push(f.slice(repoRoot.length + 1));
		}
	}
	// namespace imports: mwg/* used wholesale -> mark as "everything used"
	for (const m of text.matchAll(/import\s+\*\s+as\s+\w+\s+from\s+'(mwg[^']*)'/g)) {
		const raw = m[1];
		const spec = raw === 'mwg' ? '.' : `.${raw.slice(3)}`;
		if (!importers.has(spec)) importers.set(spec, new Map());
		importers.get(spec).set('<namespace>', [f.slice(repoRoot.length + 1)]);
	}
}

// --- diff ---
const rows = [];
for (const s of subpaths) {
	const exp = exportsBySubpath.get(s.key);
	const used = importers.get(s.key) ?? new Map();
	if (exp instanceof Error) { rows.push({ subpath: s.key, error: exp.message }); continue; }
	const usedNames = [...used.keys()].filter((n) => n !== '<namespace>');
	const namespace = used.has('<namespace>');
	const unused = namespace ? [] : [...exp].filter((n) => !used.has(n)).sort();
	const missing = usedNames.filter((n) => !exp.has(n));
	rows.push({
		subpath: s.key,
		exported: exp.size,
		used: usedNames.length,
		namespace,
		missing,
		unusedNames: unused,
	});
}
if (process.argv.includes('--json')) {
	console.log(JSON.stringify(rows, null, 1));
} else if (process.argv.includes('--used')) {
	for (const r of rows) {
		if (r.error) continue;
		const map = importers.get(r.subpath);
		if (!map || map.size === 0) continue;
		const names = [...map.keys()].filter((n) => n !== '<namespace>').sort();
		console.log(`\n== ${r.subpath}  used=${names.length}`);
		for (const n of names) console.log(`   ${n}  <- ${[...new Set(map.get(n))].join(', ')}`);
	}
} else {
	for (const r of rows) {
		if (r.error) { console.log(`\n== ${r.subpath}  ERROR ${r.error}`); continue; }
		console.log(`\n== ${r.subpath}  exported=${r.exported} used=${r.used}${r.namespace ? ' (namespace import)' : ''}${r.missing.length ? ` MISSING:${r.missing.join(',')}` : ''}`);
		if (r.unusedNames.length) console.log(`   unused (${r.unusedNames.length}): ${r.unusedNames.join(', ')}`);
	}
}
