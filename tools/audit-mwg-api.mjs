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
 *   3. duplicates no repo file defines a local function/const/class/interface/type with
 *                  the same name as an MWG export it never imports (the hand-rolled-copy
 *                  detector, covering structures and classes as well as functions);
 *   4. philosophy the framework's own "MWG - Best Practices.md" invariants that are
 *                  checkable from source (renderer-free simulation, no `three-d`, the
 *                  pixi-interop escape-hatch budget);
 *   5. counters   adopted/classified totals per declaration kind are printed so a reader
 *                  can see the split between functions, classes and structures.
 *
 * Usage: `node tools/audit-mwg-api.mjs` (exit 0 = every export decided).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { classification, collisions, interopBudget } from './mwg-api-audit.mjs';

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

/** name -> kind, for the per-kind counters; first declaration seen wins. */
const kinds = new Map();
const kindOf = (sym) => {
	const f = sym.getFlags();
	if (f & ts.SymbolFlags.Class) return 'classes';
	if (f & ts.SymbolFlags.Interface) return 'interfaces';
	if (f & ts.SymbolFlags.TypeAlias) return 'types';
	if (f & ts.SymbolFlags.Enum) return 'enums';
	if (f & ts.SymbolFlags.Function) return 'functions';
	return 'values';
};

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
			if (!kinds.has(e.getName())) kinds.set(e.getName(), kindOf(target));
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

/** The audit's own files: they describe the API, they do not use it. */
const DECISION_FILES = new Set(['tools/audit-mwg-api.mjs', 'tools/mwg-api-audit.mjs']);

const files = repoSources();
const sources = new Map();
for (const f of files) {
	const rel = f.slice(repoRoot.length + 1).replace(/\\/g, '/');
	// Their reason strings name exports freely; counting that as adoption would let a
	// prose edit move an export from "classified" to "adopted" with no code touching it.
	if (DECISION_FILES.has(rel)) continue;
	sources.set(
		rel,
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
	// class name / abstract class name
	[/\b(?:export\s+)?(?:abstract\s+)?class\s+([A-Za-z_$][\w$]*)/g, false],
	// interface name - a structure, and the most-copied kind of MWG's API
	[/\b(?:export\s+)?interface\s+([A-Za-z_$][\w$]*)/g, false],
	// type name = ...
	[/\b(?:export\s+)?type\s+([A-Za-z_$][\w$]*)\s*=/g, false],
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

// 4. Philosophy invariants, from the framework's own `MWG - Best Practices.md` and
//    `MWG - Deep Code and Architecture Review.md`. Prose in a shipped markdown file is
//    honoured only until the next refactor, so the principles checkable from source are
//    enforced here instead. (`tools/verifyCombat.mjs`'s "simulation imports remain
//    confined" check is the stricter AST sibling of the first rule - it demands every
//    non-type import be relative, in the top-level directory only; this one is recursive
//    and runs in `test:mwg`, so a slipped subdirectory still trips the audit.)

/** Does an import clause (`{ A, type B }`, `type { C }`, `X`) erase to nothing? */
const isTypeOnlyClause = (clause) => {
	if (clause.startsWith('type ')) return true;
	const braces = clause.match(/\{([^}]*)\}/s);
	const specifiers = braces ? braces[1].split(',').map((p) => p.trim()).filter(Boolean) : [];
	// `import { type A, type B }` is erased at transpile; one bare value specifier is not.
	return specifiers.length > 0 && specifiers.every((s) => /^type\s/.test(s));
};

// The classifier is the whole rule, so it self-tests first: a regex edit that stopped
// flagging value imports would otherwise silently disarm the check, and a gate that can
// no longer fail is not a gate. (`tools/scratch/philosophy-check-selftest.mjs` was the
// authoring harness for these cases; kept inline so `test:mwg` alone proves the logic.)
const CLASSIFIER_CASES = [
	["import { Scheduler } from 'mwg/simulation';", false, 'value import'],
	["import type { Step } from 'mwg/roguelike';", true, 'import type'],
	["import { type A, type B } from 'mwg/roguelike';", true, 'all-type braces'],
	["import { type A, B } from 'mwg/roguelike';", false, 'mixed braces'],
	["import X from 'mwg/core';", false, 'default value import'],
	["import * as R from 'mwg';", false, 'namespace value import'],
];
for (const [sample, wantTypeOnly, label] of CLASSIFIER_CASES) {
	const clause = sample.match(/^import\s+([^;]*?)\s+from\s+'/s)?.[1]?.trim();
	if (clause === undefined || isTypeOnlyClause(clause) !== wantTypeOnly) {
		failures.push(`philosophy check self-test: classifier misjudged ${label} (${sample})`);
	}
}

// "Keep game logic renderer-free": `src/simulation/**` may import MWG *types*, never
// values - `verifySimulation`/`verifySubclassPassives` transpile those files into a bare
// CommonJS temp tree that shims only a handful of runtime entries, and a type-only import
// is erased before the harness ever sees it.
//The wall exists because the CommonJS temp-tree harnesses shim only a handful of runtime
//entries; these are the documented exceptions - files no temp-tree harness ever requires,
//each with why the wall cannot bite it (the collision pattern: every decision carries its
//reason, and the entry goes the moment the decision changes).
const simulationRuntimeImportExceptions = new Map([
	['src/simulation/wandCorruption.ts',
		'loaded only by the esbuild-bundled test:pins harness (tools/verifyWandCorruption.ts) and the vite build - no CommonJS temp-tree harness requires it, so the MODULE_NOT_FOUND wall cannot bite. MWG 0.26 P33: the corruption zap draws through Random.weighted with the injected RandomSource. Revisit if a temp tree ever adopts this file; the P29 mwg/headless switch would lift the wall outright.'],
]);
for (const [path, text] of sources) {
	if (!path.startsWith('src/simulation/')) continue;
	if (simulationRuntimeImportExceptions.has(path)) continue;
	for (const m of text.matchAll(/\bimport\s+([^;]*?)\s+from\s+'(mwg[^']*)'/gs)) {
		if (isTypeOnlyClause(m[1].trim())) continue;
		failures.push(`philosophy (renderer-free logic): ${path} imports a value from '${m[2]}' - simulation may import MWG types only`);
	}
}
// "Only pull in the renderer you actually use": `three-d` is kept off the root barrel so a
// 2D project never pays for Babylon, and this port must not pull it in either.
for (const [path, text] of sources) {
	if (/from\s+'mwg\/(?:three-d|3d)'/.test(text)) {
		failures.push(`philosophy (one renderer): ${path} imports mwg/three-d - this port is 2D-only`);
	}
}
// "Reach for the typed facade first, the escape hatch second": `two-d/pixi-interop` is
// that escape hatch, budgeted here the way `tools/check-file-budget.mjs` budgets files.
// The count may fall (adopt the facade); growing it needs a reason next to the number in
// `tools/mwg-api-audit.mjs`, in the same commit.
const interopFiles = [...sources].filter(([, t]) => /\bimport\b[^;]*?\bfrom\s+'mwg\/two-d\/pixi-interop'/.test(t));
if (interopFiles.length > interopBudget) {
	failures.push(`philosophy (facade first): ${interopFiles.length} files import mwg/two-d/pixi-interop, over the budget of ${interopBudget} - reach for Sprite2D/Shape2D/Text2D/TiledSprite first, or raise interopBudget with a reason`);
}

const kindCounts = new Map();
for (const [, k] of kinds) kindCounts.set(k, (kindCounts.get(k) ?? 0) + 1);
const kindsLine = ['interfaces', 'types', 'classes', 'functions', 'values', 'enums']
	.filter((k) => kindCounts.has(k))
	.map((k) => `${kindCounts.get(k)} ${k}`)
	.join(' / ');

const out = [
	`MWG API audit: ${totalExports} exports across ${subpaths.length} subpaths`,
	`  ${kinds.size} unique names: ${kindsLine}`,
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
out.push('PASS - every MWG export (function, class or structure) is either adopted or carries an explicit reason.');
console.log(out.join('\n'));
