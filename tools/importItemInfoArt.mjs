import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

// Reproducible metadata translation, not Java code copied into the port. Supply
// the read-only SPD checkout; only this repository's asset/MWL files are written.
const checkout = process.argv[2];
if (!checkout) throw new Error('Usage: node tools/importItemInfoArt.mjs <SPD checkout>');
const tag = 'refs/tags/v3.3.8';
const git = (...args) => execFileSync('git', ['-c', `safe.directory=${checkout.replaceAll('\\', '/')}`, '-C', checkout, ...args], { maxBuffer: 16 * 1024 * 1024 });
const javaRoot = 'core/src/main/java/com/shatteredpixel/shatteredpixeldungeon/';
const source = git('show', `${tag}:${javaRoot}sprites/ItemSpriteSheet.java`).toString();
const outer = source.split('public static class Icons')[0].replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '');
const constants = new Map();
for (const match of outer.matchAll(/(?:public|private)\s+static\s+final\s+int\s+(\w+)\s*=\s*([^;]+);/g)) {
	let expression = match[2].replace(/xy\(\s*(\d+)\s*,\s*(\d+)\s*\)/g, (_, x, y) => String(Number(x) - 1 + 16 * (Number(y) - 1)));
	expression = expression.replace(/\b[A-Z][A-Z_0-9]*\b/g, name => {
		if (!constants.has(name)) throw new Error(`Unresolved image constant ${name}`);
		return String(constants.get(name));
	});
	// Identifiers are resolved first; only whitelisted numeric arithmetic is evaluated.
	if (!/^[\d\s+*/()\-]+$/.test(expression)) throw new Error(`Unsupported image expression: ${match[1]}`);
	const value = Function(`return (${expression});`)();
	if (!Number.isInteger(value)) throw new Error(`Non-integer image constant ${match[1]}`);
	constants.set(match[1], value);
}
const crops = new Map();
const loops = [...outer.matchAll(/for\s*\(int i = (\w+); i < \1\+(\d+); i\+\+\)\s*assignItemRect\(i,\s*(\d+),\s*(\d+)\);/g)];
if (loops.length !== [...outer.matchAll(/assignItemRect\(i,/g)].length) throw new Error('Unsupported item-crop loop');
for (const match of loops) {
	const start = constants.get(match[1]);
	if (start === undefined) throw new Error(`Unknown crop group ${match[1]}`);
	for (let frame = start; frame < start + Number(match[2]); frame++) {
		crops.set(frame, { width: Number(match[3]), height: Number(match[4]) });
	}
}
for (const match of outer.matchAll(/assignItemRect\(\s*([A-Z][A-Z_0-9]+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/g)) {
	if (!constants.has(match[1])) throw new Error(`Unknown crop ${match[1]}`);
	crops.set(constants.get(match[1]), { width: Number(match[2]), height: Number(match[3]) });
}
const paths = [`${javaRoot}items`, `${javaRoot}plants`];
const imageLines = git('grep', '-n', '-E', 'image[[:space:]]*=[[:space:]]*ItemSpriteSheet\\.[A-Z_0-9]+', tag, '--', ...paths).toString();
const classImages = new Map();
for (const line of imageLines.split('\n')) {
	const match = /:([^:]+\/([^/]+)\.java):\d+:.*?image\s*=\s*ItemSpriteSheet\.([A-Z_0-9]+)/.exec(line);
	if (!match || classImages.has(match[2].toLowerCase())) continue;
	if (!constants.has(match[3])) throw new Error(`Unknown class image ${match[2]}:${match[3]}`);
	classImages.set(match[2].toLowerCase(), { image: match[3], source: match[1].slice(javaRoot.length) });
}
const parents = new Map();
const classLines = git('grep', '-n', '-E', 'class[[:space:]]+[A-Za-z0-9_]+[[:space:]]+extends', tag, '--', ...paths).toString();
for (const line of classLines.split('\n')) {
	const match = /:([^:]+\/([^/]+)\.java):\d+:.*?class\s+(\w+)\s+extends\s+(\w+)/.exec(line);
	if (match && match[2] === match[3]) parents.set(match[2].toLowerCase(), { parent: match[4].toLowerCase(), source: match[1].slice(javaRoot.length) });
}
function inheritedImage(name, visited = new Set()) {
	if (classImages.has(name)) return classImages.get(name);
	if (visited.has(name)) throw new Error(`Cyclic item class metadata: ${name}`);
	visited.add(name);
	const own = parents.get(name);
	if (!own) return undefined;
	const inherited = inheritedImage(own.parent, visited);
	if (!inherited) return undefined;
	const data = { image: inherited.image, source: `${own.source} via ${inherited.source}` };
	classImages.set(name, data);
	return data;
}
for (const name of parents.keys()) inheritedImage(name);
const frames = [...constants].filter(([name, frame]) => !['SIZE', 'TX_WIDTH', 'TX_HEIGHT', 'WIDTH'].includes(name) && frame >= 0 && frame < 512);
const frameRows = frames.map(([name, frame]) => {
	const { width, height } = crops.get(frame) ?? { width: 16, height: 16 };
	return `          { tag: "row", id: "item-info-${name.toLowerCase()}", image: "${name}", frame: ${frame}, width: ${width}, height: ${height} },`;
}).join('\n');
const classRows = [...classImages].sort(([a], [b]) => a.localeCompare(b)).map(([name, data]) =>
	`          { tag: "row", id: "item-info-class-${name}", className: "${name}", image: "${data.image}", source: "${data.source}" },`).join('\n');
fs.writeFileSync('src/content/item-info-art.mwl', `// v3.3.8 ItemSpriteSheet outer constants/assignItemRect and each listed class's\n// first image assignment. Supported stateful changes are resolved in ui/itemInfoTexture.ts.\n// Rebuild: node tools/importItemInfoArt.mjs <SPD checkout>\n[\n  { tag: "game", schema: 0.1, children: [\n    { tag: "table", id: "itemInfoFrames", columns: "id:string|image:string|frame:number|width:number|height:number", children: [\n${frameRows}\n    ] },\n    { tag: "table", id: "itemInfoClassImages", columns: "id:string|className:string|image:string|source:string", children: [\n${classRows}\n    ] },\n  ] },\n]\n`);
const png = git('show', `${tag}:core/src/main/assets/sprites/items.png`);
fs.writeFileSync('src/assets/items-v3.3.8.png', png);
console.log(`Imported ${png.length} atlas bytes, ${frames.length} image constants and ${classImages.size} class images from v3.3.8.`);
