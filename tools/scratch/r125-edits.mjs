import fs from 'node:fs';
const changes = [];
function replace(path, before, after) {
  const text = fs.readFileSync(path, 'utf8');
  if (!text.includes(before)) throw new Error(`Missing seam: ${path}`);
  fs.writeFileSync(path, text.replace(before, after));
  changes.push({ path, before, after });
}
replace('src/combat.ts', '\tkind: GroundItemKind;', '\tkind: GroundItemKind;\n\t/** Heap.seen (v3.3.8): once observed in hero FOV, remains examinable outside FOV. */\n\tseen?: boolean;');
replace('src/scenes/floorState.ts', 'groundItems: { kind: GroundItemKind;', 'groundItems: { seen?: boolean; kind: GroundItemKind;');
replace('src/scenes/dungeon/coreSpawnTiles.ts', 'tomb, haunted, hidden }) => ({ kind, x, y, item, chest, forSale, missileLevel, missileSet, tippedSeed, autoExplored, tomb, haunted, hidden }))', 'tomb, haunted, hidden, seen }) => ({ kind, x, y, item, chest, forSale, missileLevel, missileSet, tippedSeed, autoExplored, tomb, haunted, hidden, seen }))');
replace('src/scenes/dungeon/coreSpawnTiles.ts', '\t\t\t\theap.haunted = item.haunted;', '\t\t\t\theap.haunted = item.haunted;\n\t\t\t\t// Legacy saves lack Heap.seen; do not infer sight from a mapped cell.\n\t\t\t\theap.seen = item.seen;');
replace('src/scenes/dungeon/deathSaveRefresh.ts', '\t\tfor (const item of this.groundItems) {\r\n\t\t\tthis.sprite(item).visible =', '\t\tfor (const item of this.groundItems) {\r\n\t\t\t// Dungeon.observe / Heap.seen (v3.3.8): mapping alone does not reveal a heap.\r\n\t\t\tif (this.fov.isVisible(item.x, item.y)) item.seen = true;\r\n\t\t\tthis.sprite(item).visible =');
replace('src/scenes/dungeon/turnLoopAiming.ts', "import type { DungeonScene } from '../dungeonScene';", "import type { DungeonScene } from '../dungeonScene';\nimport { examineCell } from '../../ui/cellObjects';");
replace('src/scenes/dungeon/turnLoopAiming.ts', 'onConfirm: (cell) => this.examineTile(cell.x, cell.y),', 'onConfirm: (cell) => examineCell(this, cell.x, cell.y),');
fs.writeFileSync('tools/scratch/r125-hunks.json', JSON.stringify(changes));
