import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
const P = 'src/scenes/dungeon/attackSeams.ts';
const anchor = "\t\t\t\tshieldOfLightRank: this.talentRank('shield_of_light'),\n\t\t\t}, simulationRandom);\n";
const add = "\t\t\t//`Char.defenseProc()`'s else branch (tag `v3.3.8`): a non-Cleric hero with SHIELD_OF_LIGHT (a Metamorphosed talent) whose current\n\t\t\t//target (`TargetHealthIndicator`, here `censerTarget`) is the attacker takes 1 less on a `Random.Int(6) < 1 + rank` roll (33% / 50%),\n\t\t\t//only when the Cleric's own tracker cut above did not apply.\n\t\t\tif (this.heroClass !== 'cleric' && this.talentRank('shield_of_light') > 0 && this.censerTarget === attacker\n\t\t\t\t&& !(this.hero.buffs['shieldOfLight'] !== undefined && this.hero.shieldOfLightTarget === attacker.id)\n\t\t\t\t&& Random.int(0, 6) < 1 + this.talentRank('shield_of_light')) damage = Math.max(0, damage - 1);\n";
const edit = (t) => { if (t.split(anchor).length !== 2) throw new Error('anchor'); return t.replace(anchor, () => anchor + add); };
writeFileSync(P, edit(readFileSync(P, 'utf8').replace(/\r\n/g, '\n')));
writeFileSync('tools/scratch/override/' + P.replaceAll('/', '__'), edit(execSync(`git show HEAD:${P}`, { encoding: 'utf8', maxBuffer: 1 << 28 })));
console.log('ok');
