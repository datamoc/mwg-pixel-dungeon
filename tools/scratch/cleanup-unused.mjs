/**
 * Codemod: remove every symbol tsc flags under --noUnusedLocals --noUnusedParameters.
 * - unused import specifiers / fully-unused import declarations: removed
 * - unused parameters: renamed with the house `_` prefix (TS exempts those)
 * - unused locals with provably side-effect-free initializers: removed
 * - unused locals with effectful initializers: reported, left for manual review
 * - destructured bindings that are unused: `_`-renamed in place (pattern left intact)
 * Iterates to a fixed point (removals can cascade). Never touches src/generated
 * or the SKIP list (files claimed by a concurrent session).
 */
import ts from 'typescript';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ONLY = process.env.ONLY; // when set, process just this repo-relative file
const SKIP = new Set([
	'src/scenes/dungeon/panelsSingleUse.ts',
	'src/simulation/subclassPassives.ts',
	'src/ui/effectBursts.ts',
	'src/scenes/dungeon/cityHallsTraps.ts',
	'src/items/groundPickup.ts',
]);

function loadConfig(root) {
	const cfg = ts.readConfigFile(join(root, 'tsconfig.json'), ts.sys.readFile);
	const parsed = ts.parseJsonConfigFileContent(cfg.config, ts.sys, root);
	return { options: parsed.options, fileNames: parsed.fileNames };
}

/** node containing [pos, pos+len] — smallest match wins. */
function nodeAt(sourceFile, pos, end) {
	let found;
	const visit = (node) => {
		const s = node.getStart(sourceFile);
		if (s > pos) return;
		if (node.getEnd() < end) return;
		found = node;
		node.forEachChild(visit);
	};
	sourceFile.forEachChild(visit);
	return found;
}

const ASSIGN_OPS = new Set([
	ts.SyntaxKind.EqualsToken, ts.SyntaxKind.PlusEqualsToken, ts.SyntaxKind.MinusEqualsToken,
	ts.SyntaxKind.AsteriskEqualsToken, ts.SlashEqualsToken, ts.PercentEqualsToken,
	ts.SyntaxKind.AmpersandEqualsToken, ts.BarEqualsToken, ts.CaretEqualsToken,
	ts.SyntaxKind.LessThanLessThanEqualsToken, ts.GreaterThanGreaterThanEqualsToken,
	ts.SyntaxKind.CommaToken, ts.SyntaxKind.OfKeyword, ts.SyntaxKind.InKeyword,
	ts.SyntaxKind.PlusPlusToken, ts.SyntaxKind.MinusMinusToken,
]);

function isPure(node) {
	if (!node) return true;
	switch (node.kind) {
		case ts.SyntaxKind.NumericLiteral:
		case ts.SyntaxKind.StringLiteral:
		case ts.SyntaxKind.BigIntLiteral:
		case ts.SyntaxKind.TrueKeyword:
		case ts.SyntaxKind.FalseKeyword:
		case ts.SyntaxKind.NullKeyword:
		case ts.SyntaxKind.UndefinedKeyword:
		case ts.SyntaxKind.Identifier:
		case ts.SyntaxKind.ThisKeyword:
		case ts.SyntaxKind.ArrowFunction:
		case ts.SyntaxKind.FunctionExpression:
			return true;
		case ts.SyntaxKind.PropertyAccessExpression:
			return isPure(node.expression);
		case ts.SyntaxKind.BinaryExpression:
			return !ASSIGN_OPS.has(node.operatorToken.kind) && isPure(node.left) && isPure(node.right);
		case ts.SyntaxKind.PrefixUnaryExpression:
		case ts.SyntaxKind.PostfixUnaryExpression:
			return !ASSIGN_OPS.has(node.operator) && isPure(node.operand);
		case ts.SyntaxKind.ConditionalExpression:
			return isPure(node.condition) && isPure(node.whenTrue) && isPure(node.whenFalse);
		case ts.SyntaxKind.TemplateExpression:
			return isPure(node.template);
		case ts.SyntaxKind.ArrayLiteralExpression:
			return node.elements.every(isPure);
		case ts.SyntaxKind.ObjectLiteralExpression:
			return node.properties.every((p) =>
				p.kind === ts.SyntaxKind.PropertyAssignment ? isPure(p.initializer)
					: p.kind === ts.SyntaxKind.ShorthandPropertyAssignment ? isPure(p.name)
						: p.kind === ts.SyntaxKind.SpreadAssignment ? isPure(p.expression) : false);
		case ts.SyntaxKind.ParenthesizedExpression:
		case ts.SyntaxKind.AsExpression:
		case ts.SyntaxKind.TypeAssertionExpression:
		case ts.SyntaxKind.NonNullExpression:
		case ts.SyntaxKind.SatisfiesExpression:
		case ts.SyntaxKind.TemplateSpan:
			return isPure(node.expression ?? node.getChildAt(1));
		default:
			return false;
	}
}

class Pass {
	constructor(program) {
		this.program = program;
		this.edits = new Map(); // file -> [{start, end, text}]
		this.leftovers = [];
		this.applied = 0;
		this.removedDecls = new Set();
	}

	add(file, edit) {
		if (!this.edits.has(file)) this.edits.set(file, []);
		this.edits.get(file).push(edit);
		this.applied++;
	}

	removeNode(file, sourceFile, node) {
		this.add(file, { start: node.getStart(sourceFile), end: node.getEnd(), text: '' });
	}

	/** remove a declarator/specifier plus one adjacent separator comma */
	removeListElement(file, sourceFile, node) {
		const text = sourceFile.text;
		const end = node.getEnd();
		if (text[end] === ',') this.add(file, { start: node.getStart(sourceFile), end: end + 1, text: '' });
		else {
			const start = node.getStart(sourceFile);
			const before = text.lastIndexOf(',', start);
			const lineStart = text.lastIndexOf('\n', start) + 1;
			if (before > lineStart) this.add(file, { start: before, end, text: '' });
			else this.removeNode(file, sourceFile, node);
		}
	}

	/** remove a whole statement (import/variable/function) including its leading trivia and trailing newline */
	removeStatement(file, sourceFile, node) {
		const text = sourceFile.text;
		let end = node.getEnd();
		if (text[end] === '\r') end += text[end + 1] === '\n' ? 2 : 1;
		else if (text[end] === '\n') end += 1;
		this.add(file, { start: node.getFullStart(), end, text: '' });
	}

	visit(diag) {
		const sf = diag.file;
		const rel = sf.fileName.replace(/\\/g, '/');
		if (rel.includes('/src/generated/')) return;
		const repoRel = rel.replace(/^.*\/src\//, 'src/');
		if (ONLY ? repoRel !== ONLY : SKIP.has(repoRel)) return;
		const node = nodeAt(sf, diag.start, diag.start + diag.length);
		if (!node) return;
		// climb to the meaningful node
		let n = node;
		while (n && n.kind !== ts.SyntaxKind.Identifier && n.kind !== ts.SyntaxKind.ImportDeclaration) n = n.parent;
		if (!n) return;
		if (n.kind === ts.SyntaxKind.ImportDeclaration) { this.removedDecls.add(n); this.removeStatement(rel, sf, n); return; }
		const name = n;
		const parent = name.parent;
		if (!parent) return;
		switch (parent.kind) {
			case ts.SyntaxKind.ImportSpecifier: {
				let d = parent;
				while (d && d.kind !== ts.SyntaxKind.ImportDeclaration) d = d.parent;
				if (d && this.removedDecls.has(d)) return; // whole declaration already removed (TS6192 alongside TS6133)
				this.removeListElement(rel, sf, parent);
				return;
			}
			case ts.SyntaxKind.Parameter: {
				const nm = name.text;
				this.add(rel, { start: name.getStart(sf), end: name.getEnd(), text: '_' + nm });
				return;
			}
			case ts.SyntaxKind.BindingElement:
				this.add(rel, { start: name.getStart(sf), end: name.getEnd(), text: '_' + name.text });
				return;
			case ts.SyntaxKind.VariableDeclaration: {
				const decl = parent;
				const init = decl.initializer;
				if (!isPure(init)) {
					this.leftovers.push(`${rel}:${sf.getLineAndCharacterOfPosition(diag.start).line + 1} ${name.text} :: ${(init && ts.SyntaxKind[init.kind]) || 'no-initializer'}`);
					return;
				}
				const list = decl.parent;
				if (list.declarations.length === 1) this.removeStatement(rel, sf, list.parent);
				else this.removeListElement(rel, sf, decl);
				return;
			}
			case ts.SyntaxKind.FunctionDeclaration:
			case ts.SyntaxKind.TypeAliasDeclaration:
			case ts.SyntaxKind.InterfaceDeclaration:
			case ts.SyntaxKind.EnumDeclaration:
				this.removeStatement(rel, sf, parent);
				return;
			default:
				this.leftovers.push(`${rel}:${sf.getLineAndCharacterOfPosition(diag.start).line + 1} ${name.text} :: parent ${ts.SyntaxKind[parent.kind]}`);
		}
	}
}

function runPass(config, root) {
	const program = ts.createProgram(config.fileNames, { ...config.options, noEmit: true, noUnusedLocals: true, noUnusedParameters: true });
	const pass = new Pass(program);
	const diags = program.getSemanticDiagnostics().filter((d) => d.file && (d.code === 6133 || d.code === 6192 || d.code === 6196));
	// pre-pass: every fully-unused import declaration is removed as a whole, so its per-specifier
	// TS6133 diagnostics must not produce overlapping edits
	for (const d of diags) {
		if (d.code !== 6192) continue;
		const sf = d.file;
		const node = nodeAt(sf, d.start, d.start + d.length);
		if (node && node.kind === ts.SyntaxKind.ImportDeclaration) pass.removedDecls.add(node);
	}
	for (const d of diags) pass.visit(d);
	// apply per file as a proper patch: sort ascending, merge overlapping ranges
	// (adjacent statement removals share the boundary newline - getFullStart() of one equals
	// getEnd() of the previous - so in-place descending slicing corrupts text), then rebuild
	for (const [file, edits] of pass.edits) {
		const text = readFileSync(file, 'utf8');
		const sorted = [...edits].sort((a, b) => a.start - b.start);
		const ranges = [];
		for (const e of sorted) {
			const last = ranges[ranges.length - 1];
			if (last && e.start <= last.end) {
				// overlap: a removal swallows any rename inside it; two removals stay empty
				if (!e.text) last.text = '';
				last.end = Math.max(last.end, e.end);
			} else ranges.push({ start: e.start, end: e.end, text: e.text ?? '' });
		}
		let out = '';
		let pos = 0;
		for (const r of ranges) { out += text.slice(pos, r.start) + r.text; pos = r.end; }
		out += text.slice(pos);
		writeFileSync(file, out);
	}
	return pass;
}

const root = process.argv[2] ?? process.cwd();
const config = loadConfig(root);
for (let i = 1; i <= 12; i++) {
	const pass = runPass(config, root);
	console.log(`pass ${i}: ${pass.applied} edits, ${pass.leftovers.length} leftovers`);
	if (pass.leftovers.length) pass.leftovers.forEach((l) => console.log('  LEFT ' + l));
	if (pass.applied === 0) break;
}
