/**
 * Full MWG API audit: every export of every `@datamoc/mw_games` subpath this repo can
 * import is accounted for exactly once - either **adopted** (named by `src/` or `tools/`)
 * or **classified** in `tools/mwg-api-audit.mjs` with the reason it is not adopted.
 *
 * Why a gate rather than a one-off report: MWG adds exports between releases, and a
 * port file can stop naming one. Either event leaves a function nobody has decided
 * about, which is how a framework capability silently stays un-implemented for a year.
 * This script fails in both cases, so the decision has to be made in the same commit as
 * the change that provoked it.
 *
 * Checks (all offline, `typescript` only - no network, no renderer):
 *   1. coverage   every unused export's declaring module matches an audit entry;
 *   2. staleness  every audit entry still covers at least one unused export;
 *   3. duplicates no repo file defines a local function/const/class with the same name
 *                  as an MWG export it never imports (the hand-rolled-copy detector);
 *   4. counters   adopted/classified totals are printed so a reader can see the split.
 *
 * Usage: `node tools/audit-mwg-api.mjs` (exit 0 = every function decided).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { classification, collisions } from './mwg-api-audit.mjs';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const mwgRoot = join(repoRoot, 'node_modules', '@datamoc', 'mw_games');
const pkg = JSON.parse(readFileSync(join(mwgRoot, 'package.json'), 'utf8'));

const subpaths = Object.entries(pkg.exports)
	.filter(([, v]) => typeof v === 'object' && v.types)
	.map(([key, v]) => ({ key, types: v.types }));

const program = ts.createProgram(
	subpaths.map((s) => join(mwgRoot, s.types)),
	{ moduleResolution: ts.ModuleResolutionKind.Bundler, target: ts.ScriptTarget.ES2022, skipLibCheck: true, noEmit: true },
);
const checker = program.getTypeChecker();

/** subpath -> Map<exportName, declaring file relative to dist/ with / separators> */
const exportsBySubpath = new Map();
for (const s of subpaths) {
	const file = program.getSourceFile(join(mwgRoot, s.types));
	const moduleSymbol = file ? checker.getSymbolAtLocation(file) : undefined;
	const homes = new Map();
	if (moduleSymbol) {
		for (const e of checker.getExportsOfModule(moduleSymbol)) {
			let target = e;
			if (target.flags & ts.SymbolFlags.Alias) {
				try {
					target = checker.getAliasedSymbol(target);
				} catch {
					/* keep the alias */
				}
			}
			const decl = target.declarations?.[0] ?? target.valueDeclaration;
			const home = decl ? decl.getSourceFile().fileName : '';
			// TypeScript reports file names with `/` on every platform; audit entries are
			// written relative to the package's `dist/`.
			const root = `${mwgRoot.replace(/\\/g, '/')}/dist/`;
			const nm = `${repoRoot.replace(/\\/g, '/')}/node_modules/`;
			let key = home || '?';
			if (home.startsWith(root)) key = home.slice(root.length);
			else if (home.startsWith(nm)) key = `external/${home.slice(nm.length)}`;
			homes.set(e.getName(), key);
		}
	}
	exportsBySubpath.set(s.key, homes);
}

/** Every source file this repo owns: `src/**` and `tools/**` outside `tools/scratch`. */
function repoSources() {
	const out = [];
	const walk = (dir) => {
		for (const entry of readdirSync(dir)) {
			if (entry === 'node_modules' || entry === 'dist' || entry === '.git' || entry === 'scratch') continue;
			const p = join(dir, entry);
			if (statSync(p).isDirectory()) walk(p);
			else if (/\.(ts|mts|mjs|js)$/.test(entry)) out.push(p);
		}
	};
	walk(join(repoRoot, 'src'));
	walk(join(repoRoot, 'tools'));
	return out;
}

const files = repoSources();
const sources = new Map();
for (const f of files) {
	sources.set(
		f.slice(repoRoot.length + 1).replace(/\\/g, '/'),
		readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, ''),
	);
}

/** `mwg` -> `.`, `mwg/two-d/ui` -> `two-d/ui/index.d.ts`-style key `./two-d/ui`. */
const specToKey = (spec) => (spec === 'mwg' ? '.' : `.${spec.slice(3)}`);

const failures = [];
let adopted = 0;
let classified = 0;
const byEntry = new Map(classification.map((e) => [e, 0]));

const matches = (entry, home) =>
	entry.modules.some((m) => (m.endsWith('/*') ? home.startsWith(m.slice(0, -1)) : home === m));

const unimportedDefinitions = new Map();
let totalExports = 0;

for (const s of subpaths) {
	const homes = exportsBySubpath.get(s.key);
	if (!homes.size) continue;
	const imported = new Set();
	let namespaceImport = false;
	for (const [, text] of sources) {
		for (const m of text.matchAll(/\bimport\s+(?:type\s+)?([^;]*?)\s+from\s+'(mwg[^']*)'/gs)) {
			if (specToKey(m[2]) !== s.key) continue;
			if (/\*\s+as\s+[\w$]+/.test(m[1])) namespaceImport = true;
			const braces = m[1].match(/\{([^}]*)\}/s);
			if (!braces) continue;
			for (const part of braces[1].split(',')) {
				const t = part.trim().replace(/^type\s+/, '');
				if (!t) continue;
				const as = t.split(/\s+as\s+/);
				imported.add((as[1] ?? as[0]).trim());
				// `import { has as hasAssetPath }` still adopts the export `has`.
				if (as[1]) imported.add(as[0].trim());
			}
		}
	}
	for (const [name, home] of homes) {
		totalExports++;
		const re = new RegExp(`\\b${name.replace(/[$]/g, '\\$')}\\b`);
		const named = [...sources.values()].some((text) => re.test(text));
		// Never imported under this name: either unused, or reached through a namespace
		// object (`Roguelike.chebyshevDistance`) - the duplicate detector sorts that out.
		if (!imported.has(name) && !unimportedDefinitions.has(name)) unimportedDefinitions.set(name, home);
		if (named) {
			adopted++;
			continue;
		}
		const entry = classification.find((e) => matches(e, home));
		if (!entry) failures.push(`unclassified: ${s.key} ${name} (${home})`);
		else {
			classified++;
			byEntry.set(entry, byEntry.get(entry) + 1);
		}
	}
}

// 2. stale entries: an audit reason that no longer covers anything would hide a decision.
for (const [entry, count] of byEntry) {
	if (count === 0) failures.push(`stale audit entry (${count} unused exports): ${entry.modules.join(', ')}`);
}

// 3. hand-rolled copies: a local *implementation* whose name is an MWG export never
//    imported here. Only function-like definitions and literal constants are scanned -
//    a `const x = ...` plain binding (a loop variable, a widget, a label) can share a
//    name by accident and says nothing about copying. A flagged name must be replaced
//    by the MWG function or listed in `collisions` with why it is not a copy.
/**
 * `const name = <function value>`? True only when the arrow sits at paren depth 0 right
 * at the head of the statement, so `const direction = arr.findIndex(([dx]) => dx)` and
 * `const reset = new Button({ onClick: () => ... })` - values whose statement merely
 * *contains* a callback - are not mistaken for implementations.
 */
function isFunctionValue(code, equalsEnd) {
	const stop = code.indexOf(';', equalsEnd);
	const statement = code.slice(equalsEnd, stop === -1 ? equalsEnd + 400 : stop);
	let depth = 0;
	for (let i = 0; i < statement.length; i++) {
		const c = statement[i];
		if (c === '(' || c === '[' || c === '{') depth++;
		else if (c === ')' || c === ']' || c === '}') depth--;
		else if (c === '=' && statement[i + 1] === '>' && depth === 0) return true;
	}
	return /^\s*function\b/.test(statement);
}
const DEFINITION = [
	// function name(...) {} / async function name(...) {}
	[/\b(?:export\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/g, false],
	// class name
	[/\b(?:export\s+)?class\s+([A-Za-z_$][\w$]*)/g, false],
	// const name = (...) => ... (verified by isFunctionValue)
	[/\b(?:export\s+)?const\s+([A-Za-z_$][\w$]*)\s*=\s*/g, true],
	// const NAME = 1; - a copied constant, worth deciding about as much as a copied function
	[/\b(?:export\s+)?const\s+([A-Za-z_$][\w$]*)\s*=\s*[\d.]+\s*;/g, false],
];
/** String literals blanked first: `tools/verifyMwgCompatibility.mjs` rewrites source text in strings. */
const stripLiterals = (text) => text.replace(/'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`/g, '""');
const defined = new Map(); // name -> file, any local implementation at all
const flagged = new Map(); // name -> file, one whose MWG export is never imported here
for (const [path, text] of sources) {
	const code = stripLiterals(text);
	for (const [re, mustBeFunction] of DEFINITION) {
		for (const m of code.matchAll(re)) {
			const name = m[1];
			if (mustBeFunction && !isFunctionValue(code, m.index + m[0].length)) continue;
			if (!defined.has(name)) defined.set(name, path);
			if (!unimportedDefinitions.has(name)) continue;
			// Reached through a namespace object in the very file that defines it
			// (e.g. a re-export shim like `const t = I18n.t`) is adoption, not a copy.
			if (new RegExp(`\\.${name.replace(/[$]/g, '\\$')}\\b`).test(text)) continue;
			if (!flagged.has(name)) flagged.set(name, path);
		}
	}
}
for (const [name, path] of flagged) {
	if (collisions.some((c) => c.name === name)) continue;
	failures.push(`hand-rolled duplicate: "${name}" is MWG's ${unimportedDefinitions.get(name)} but is redefined in ${path} and never imported`);
}
// A collision entry whose local copy has since disappeared (or been adopted) is dead
// documentation: it must go the moment the decision changes.
for (const c of collisions) {
	if (!defined.has(c.name)) failures.push(`stale collision entry: "${c.name}" is no longer defined locally anywhere`);
}

const out = [
	`MWG API audit: ${totalExports} exports across ${subpaths.length} subpaths`,
	`  adopted (named by src/ or tools/): ${adopted}`,
	`  classified (decided, not adopted): ${classified}`,
	`  audit entries:                    ${classification.length}`,
];
if (failures.length) {
	out.push('', `FAIL - ${failures.length} decision(s) missing:`);
	for (const f of failures.slice(0, 60)) out.push(`  ${f}`);
	if (failures.length > 60) out.push(`  ... and ${failures.length - 60} more`);
	console.log(out.join('\n'));
	process.exit(1);
}
out.push('PASS - every MWG function is either adopted or carries an explicit reason.');
console.log(out.join('\n'));
