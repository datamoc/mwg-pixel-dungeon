// Shared MWG API-audit library: enumerates every export of every `mwg` subpath the
// package exposes, the module that declares it, and every reference to it in this
// repo's own sources.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

export const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const mwgRoot = join(repoRoot, 'node_modules', '@datamoc', 'mw_games');
const pkg = JSON.parse(readFileSync(join(mwgRoot, 'package.json'), 'utf8'));

export const subpaths = Object.entries(pkg.exports)
	.filter(([, v]) => typeof v === 'object' && v.types)
	.map(([key, v]) => ({ key, types: v.types }));

let program = null;
let checker = null;
const moduleSymbols = new Map();
const exportSymbols = new Map(); // subpath -> Map<name, Symbol>

function ensureProgram() {
	if (program) return;
	program = ts.createProgram(
		subpaths.map((s) => join(mwgRoot, s.types)),
		{ moduleResolution: ts.ModuleResolutionKind.Bundler, target: ts.ScriptTarget.ES2022, skipLibCheck: true, noEmit: true },
	);
	checker = program.getTypeChecker();
	for (const s of subpaths) {
		const file = program.getSourceFile(join(mwgRoot, s.types));
		const sym = file ? checker.getSymbolAtLocation(file) : undefined;
		if (!sym) { moduleSymbols.set(s.key, null); exportSymbols.set(s.key, new Map()); continue; }
		moduleSymbols.set(s.key, sym);
		const map = new Map();
		for (const e of checker.getExportsOfModule(sym)) map.set(e.getName(), e);
		exportSymbols.set(s.key, map);
	}
}

/** `dist/`-relative, forward-slashed declaring file for an export. */
function homeOf(subpath, name) {
	let sym = exportSymbols.get(subpath)?.get(name);
	if (sym && sym.flags & ts.SymbolFlags.Alias) {
		try { sym = checker.getAliasedSymbol(sym); } catch { /* keep the alias */ }
	}
	const decl = sym?.declarations?.[0] ?? sym?.valueDeclaration;
	if (!decl) return '?';
	const file = decl.getSourceFile().fileName;
	return file.startsWith(mwgRoot) ? file.slice(mwgRoot.length + 1).replace(/\\/g, '/') : file;
}

/** This repo's own sources: src/** and tools/** (never tools/scratch, never node_modules). */
export function repoFiles() {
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

/** Comment-stripped source text of every repo file, as a Map of repo-relative path -> text. */
export function repoSources() {
	const map = new Map();
	for (const f of repoFiles()) {
		map.set(f.slice(repoRoot.length + 1).replace(/\\/g, '/'), readFileSync(f, 'utf8')
			.replace(/\/\*[\s\S]*?\*\//g, '')
			.replace(/^\s*\/\/.*$/gm, ''));
	}
	return map;
}

/** specifier ('mwg', 'mwg/core', ...) -> package export key ('.', './core', ...) */
export function specToKey(spec) {
	return spec === 'mwg' ? '.' : `.${spec.slice(3)}`;
}

/**
 * Per subpath: exported names, which are imported by name, which are mentioned
 * anywhere in the repo's sources, and which are neither.
 */
export function collect() {
	ensureProgram();
	const sources = repoSources();
	const rows = [];
	for (const s of subpaths) {
		const exps = exportSymbols.get(s.key);
		if (!exps) { rows.push({ subpath: s.key, error: 'no module symbol' }); continue; }
		const names = [...exps.keys()];
		const imported = new Map();
		let namespace = false;
		for (const [f, text] of sources) {
			for (const m of text.matchAll(/\bimport\s+(?:type\s+)?([^;]*?)\s+from\s+'(mwg[^']*)'/gs)) {
				if (specToKey(m[2]) !== s.key) continue;
				if (/\*\s+as\s+[\w$]+/.test(m[1])) namespace = true;
				const braces = m[1].match(/\{([^}]*)\}/s);
				if (!braces) continue;
				for (const part of braces[1].split(',')) {
					const t = part.trim().replace(/^type\s+/, '');
					if (!t) continue;
					const as = t.split(/\s+as\s+/);
					const name = (as[1] ?? as[0]).trim();
					if (!imported.has(name)) imported.set(name, []);
					imported.get(name).push(f);
				}
			}
		}
		const mentionFiles = new Map();
		for (const name of names) {
			const re = new RegExp(`\\b${name.replace(/[$]/g, '\\$')}\\b`);
			for (const [f, text] of sources) {
				if (re.test(text)) {
					mentionFiles.set(name, f);
					break;
				}
			}
		}
		rows.push({
			subpath: s.key,
			exported: names,
			imported,
			mentionFiles,
			namespace,
			unimportedNames: names.filter((n) => !imported.has(n)).sort(),
			unusedNames: names.filter((n) => !imported.has(n) && !mentionFiles.has(n)).sort(),
			home: (n) => homeOf(s.key, n),
		});
	}
	return rows;
}
