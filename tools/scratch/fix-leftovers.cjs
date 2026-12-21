const fs = require('fs');
const edits = [
	['src/ui/inventoryWindow.ts', [
		['\tprivate selection = 5;', ''],
		['\t\t\tonHighlight: (cell) => { const item = cell.value as InventoryEntry | null; if (item) this.selection = this.entries.indexOf(item); },', ''],
	]],
	['src/ui/wallDecorations.ts', [
		['\tprivate readonly kind: WallDecoKind;', ''],
		['\t\tthis.kind = kind;', ''],
	]],
	['src/spdLevelGen/rooms/special/pitRoom.ts', [
		["const MAIN_LOOT_CATEGORY = ['ring', 'artifact', 'weaponOrArmor'];", ''],
		['\tconst category = MAIN_LOOT_CATEGORY[mainLootRoll];', ''],
	]],
];
for (const [file, pairs] of edits) {
	let text = fs.readFileSync(file, 'utf8');
	for (const [oldS, newS] of pairs) {
		const nl = text.includes('\r\n') ? '\r\n' : '\n';
		const oldNl = oldS + nl;
		const idx = text.indexOf(oldNl);
		if (idx === -1) { console.log('MISS in ' + file + ': ' + JSON.stringify(oldS.slice(0, 50))); process.exitCode = 1; continue; }
		text = text.slice(0, idx) + newS + text.slice(idx + oldNl.length);
	}
	fs.writeFileSync(file, text);
}
console.log('done');
