import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const F = 'src/scenes/dungeon/deathSaveRefresh.ts';
const L = execSync(`git show HEAD:${F}`, { encoding: 'utf8', maxBuffer: 1 << 28 }).split('\n');
const startIdx = L.findIndex((l, i) => l === '\t\tif (creature.kind && !creature.isNPC) {' && L.slice(i - 6, i).some((x) => x.includes('Mob.rollToDropLoot, simplified to one-item')));
const wraithIdx = L.findIndex((l, i) => i > startIdx && l.includes('`Mob.die()` (tag `v3.3.8`): a SoulMarked mob that is not itself a Wraith'));
if (startIdx < 0 || wraithIdx < 0) throw new Error('anchors');
if (L[wraithIdx - 2] !== '\t\t}') throw new Error('unexpected close: ' + JSON.stringify(L[wraithIdx - 2]));
const killEnd = L.findIndex((l, i) => i > wraithIdx && l === '\t},');
const body = L.slice(startIdx, wraithIdx);
const method = ['',
	'\t/** `Mob.rollToDropLoot()` (tag `v3.3.8`): the loot, wealth-ring and Soul Eater rolls of one defeated enemy. Split out of `kill()` so a Wand of',
	'\t * Corruption conversion (`AllyBuff.affectAndLoot`) can pay out the same loot the enemy would have dropped dying; `kill()` still calls it for every death. */',
	"\trollToDropLoot(this: DungeonScene, creature: Creature, cause: 'foe' | 'trap' | 'fire' | 'poison' | 'hunger' | 'falling' | 'friendlyMagic' = 'foe'): void {",
	...body, '\t},'];
const out = [...L.slice(0, startIdx), '\t\tthis.rollToDropLoot(creature, cause);', ...L.slice(wraithIdx, killEnd + 1), ...method, ...L.slice(killEnd + 1)].join('\n');
writeFileSync('tools/scratch/override/src__scenes__dungeon__deathSaveRefresh.ts', out);
