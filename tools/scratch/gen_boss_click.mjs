import { writeFileSync } from 'node:fs';
const a = "\t\t\tif (!this.currentBoss) return;\n\t\t\tthis.say(\n\t\t\t\tt('port.log.bossinfo', {\n\t\t\t\t\tname: capitalize(this.currentBoss.name),\n\t\t\t\t\thp: Math.max(0, this.currentBoss.hp),\n\t\t\t\t\tmaxHp: this.currentBoss.maxHp,\n\t\t\t\t})\n\t\t\t);\n";
const b = "\t\t\tif (!this.currentBoss) return;\n\t\t\t//`bossInfo`'s click -> `WndInfoMob(boss)`: the same mob-info window the Look action opens.\n\t\t\tinspectObject(this, { kind: 'mob', mob: this.currentBoss });\n";
const imp = "import { createJournalWindow";
writeFileSync('tools/scratch/spec_bossclick.json', JSON.stringify({ 'src/scenes/dungeon/panelsSingleUse.ts': [[a, b]] }));
