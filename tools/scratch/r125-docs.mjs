import fs from 'node:fs';
const path = 'tools/scratch/r125-hunks.json';
const changes = JSON.parse(fs.readFileSync(path, 'utf8'));
function replace(file, before, after) {
 const text=fs.readFileSync(file,'utf8');
 if(!text.includes(before))throw new Error(`Missing ${file}`);
 fs.writeFileSync(file,text.replace(before,after)); changes.push({path:file,before,after});
}
replace('src/scenes/dungeon/deathSaveRefresh.ts', '// Dungeon.observe / Heap.seen (v3.3.8): mapping alone does not reveal a heap.', '// Level.updateFieldOfView / Heap.seen (v3.3.8): mapping alone does not reveal a heap.');
const file='coverage/rows-terrain-traps-and-levelgen.md';
const before='Java\'s object inspection/chooser branch (`GameScene.getObjectsAtCell()`, tag `v3.3.8`) is not ported - Look reports terrain text only; tracked separately in ROADMAP R125.';
const after='**Ported 2026-10-04 (R125 selection):** Look dispatches through the Java-ordered object list (hero or visible mob, seen heap, plant, visible trap), opens a single object directly, and offers the translated chooser for multiple objects. Heap.seen is recorded from hero FOV and round-trips through floor saves; a mapped-only cell does not reveal a heap. Stacked entries expose their top item once per heap. Browser verification exercises hero inspection, four-object ordering, pointer selection, remembered heaps, hidden-trap/mob gates and free-action timing; screenshots inspected. Shared info-window sizing now keeps the close button inside the frame. **Simplified / still open in R125:** hero inspection reuses the existing stat window instead of WndHero tabs; mob/trap/plant windows show descriptions without sprites, dynamic subtype/buff paragraphs or Bestiary/document discovery; item inspection preserves hidden identity and shows identified descriptions/stats plus container descriptions, but lacks full unknown/class-specific paragraphs, quantities, FOR_SALE price titles and heap action buttons. Java Bestiary.setSeen and the Snake guide-page flash are Not ported because the corresponding discovery systems are absent.';
replace(file,before,after);
const roadmap='ROADMAP.md';
const line=fs.readFileSync(roadmap,'utf8').split(/\r?\n/).find(x=>x.startsWith('- [ ] **R125**'));
replace(roadmap,line,'- [ ] **R125** _(Look at a map cell: Java object inspection and chooser)_ **Ported 2026-10-04:** Java-ordered selection and translated chooser, direct single-object inspection, persistent Heap.seen, visibility/concealment gates, existing hero stats and description windows for mobs, heaps, plants and traps. Real-pointer Chrome checks and screenshots verified. **Still open:** complete WndHero tabs; mob subtype/buff info and sprites; item unknown/class-specific paragraphs, quantities, FOR_SALE price titles and heap actions; Bestiary discovery and Snake guide-page flash. See coverage row 48 and `src/ui/cellObjects.ts`.');
const beforeWindow='\tclose.position.set(0, label.height + 6);\r\n\twindow.content.addChild(close);\r\n\twindows.push(window);';
changes.push({path:'src/ui/portWindows.ts',before:beforeWindow,after:beforeWindow.replace('\r\n\twindows.push(window);','\r\n\t// Size from the actual title/content inset: a translated title can wrap, and\r\n\t// the old fixed 48px allowance let the close button extend below the frame.\r\n\tconst missingHeight = close.y + close.height + 6 - window.contentHeight;\r\n\tif (missingHeight > 0) window.resize(width, label.height + 48 + missingHeight);\r\n\twindows.push(window);')});
fs.writeFileSync(path,JSON.stringify(changes));
