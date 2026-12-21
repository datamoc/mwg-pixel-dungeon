import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
const F = 'src/scenes/dungeon/deathSaveRefresh.ts';
const xf = (text) => {
	const L = text.split('\n');
	const startIdx = L.findIndex((l, i) => l === '\t\tif (creature.kind && !creature.isNPC) {' && L[i - 1]?.includes('rolls one per table') === false && L.slice(i - 6, i).some((x) => x.includes('Mob.rollToDropLoot, simplified to one-item')));
	if (startIdx < 0) throw new Error('loot start');
	const wraithIdx = L.findIndex((l, i) => i > startIdx && l.includes('`Mob.die()` (tag `v3.3.8`): a SoulMarked mob that is not itself a Wraith'));
	if (wraithIdx < 0) throw new Error('wraith');
	const closeIdx = L.findIndex((l, i) => i > wraithIdx && l === '\t\t}');
	const killEnd = L.findIndex((l, i) => i > closeIdx && l === '\t},');
	const body = L.slice(startIdx + 1, wraithIdx);
	const wraith = L.slice(wraithIdx, closeIdx + 1);
	const method = [
		'',
		'\t/** `Mob.rollToDropLoot()` (tag `v3.3.8`): the loot, wealth-ring and Soul Eater rolls of one defeated enemy. Split out of `kill()` so a Wand of',
		'\t * Corruption conversion (`AllyBuff.affectAndLoot`) can pay out the same loot the enemy would have dropped dying; `kill()` still calls it for every death. */',
		"\trollToDropLoot(this: DungeonScene, creature: Creature, cause: 'foe' | 'trap' | 'fire' | 'poison' | 'hunger' | 'falling' | 'friendlyMagic' = 'foe'): void {",
		'\t\tif (creature.kind && !creature.isNPC) {',
		...body,
		'\t\t}',
		'\t},',
	];
	return [
		...L.slice(0, startIdx),
		'\t\tthis.rollToDropLoot(creature, cause);',
		'\t\tif (creature.kind && !creature.isNPC) {',
		...wraith,
		...L.slice(closeIdx + 1, killEnd + 1),
		...method,
		...L.slice(killEnd + 1),
	].join('\n');
};
const work = readFileSync(F, 'utf8').replace(/\r\n/g, '\n');
writeFileSync(F, xf(work));
const base = execSync(`git show HEAD:${F}`, { encoding: 'utf8', maxBuffer: 1 << 28 });
writeFileSync('tools/scratch/override/' + F.replaceAll('/', '__'), xf(base));
console.log('ok');
