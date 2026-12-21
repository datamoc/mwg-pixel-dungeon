import { readFileSync, writeFileSync } from 'node:fs';
const spec = JSON.parse(readFileSync('tools/scratch/spec_corr.json', 'utf8'));
spec['src/scenes/dungeon/actorTurnsHazards.ts'] = [
	["\t\tconst turns = target.corrosionTurns ?? 0;\n\t\tif (turns <= 0 || target.hp <= 0) {\n\t\t\tdelete target.corrosionTurns;\n\t\t\tdelete target.corrosionDamage;\n",
	 "\t\tconst turns = target.corrosionTurns ?? 0;\n\t\tconst fromWand = target.corrosionSource === 'wand';\n\t\tif (turns <= 0 || target.hp <= 0) {\n\t\t\tdelete target.corrosionTurns;\n\t\t\tdelete target.corrosionDamage;\n\t\t\tdelete target.corrosionSource;\n"],
	["\t\tif (target.corrosionTurns <= 0) {\n\t\t\tdelete target.corrosionTurns;\n\t\t\tdelete target.corrosionDamage;\n\t\t}\n\t\tif (target.hp <= 0) {\n\t\t\tthis.kill(target, 'poison');",
	 "\t\tif (target.corrosionTurns <= 0) {\n\t\t\tdelete target.corrosionTurns;\n\t\t\tdelete target.corrosionDamage;\n\t\t\tdelete target.corrosionSource;\n\t\t}\n\t\tif (target.hp <= 0) {\n\t\t\t//`Corrosion.onDeath()`: a hero killed by corrosion from their own Wand of Corrosion books DEATH_FROM_FRIENDLY_MAGIC.\n\t\t\tthis.kill(target, target.isHero && fromWand ? 'friendlyMagic' : 'poison');"]
];
writeFileSync('tools/scratch/spec_corr.json', JSON.stringify(spec));
