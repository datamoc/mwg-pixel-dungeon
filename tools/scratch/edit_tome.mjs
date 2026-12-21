import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const P = 'src/scenes/dungeon/turnLoopAiming.ts';
const oldBlock = `			//HolyTome: heal 5+2*lvl through slow charges, standing in for the SP economy
			if (!this.tomeCharges.spend(1)) {
				this.say(t('port.log.tomecharging'));
				return false;
			}
			const heal = Math.min(this.hero.maxHp - this.hero.hp, 5 + 2 * this.progression.level);
			this.hero.hp += heal;
			this.say(t('port.log.tomeheal', { heal }), 'positive');
			return true;
`;
const newBlock = `			//The Cleric's special key opens the real HolyTome cast window (\`HolyTome.execute()\`'s \`AC_CAST\`, tag \`v3.3.8\`). It used
			//to heal \`5 + 2 * lvl\` through slow charges - a stand-in with no Java equivalent, removed 2026-10-04 (fidelity policy: do not keep
			//invented mechanics). Opening the window is free; each cast pays its own charges and turn.
			const tome = this.bag.find('holyTome');
			if (!tome) {
				this.say(t('port.log.tomecharging'));
				return false;
			}
			this.useHolyTome(tome.instanceId);
			return false;
`;
const edit = (t) => { if (!t.includes(oldBlock)) throw new Error('anchor'); return t.replace(oldBlock, newBlock); };
writeFileSync(P, edit(readFileSync(P, 'utf8').replace(/\r\n/g, '\n')));
mkdirSync('tools/scratch/override', { recursive: true });
writeFileSync('tools/scratch/override/' + P.replaceAll('/', '__'), edit(execSync(`git show HEAD:${P}`, { encoding: 'utf8', maxBuffer: 1 << 28 })));
console.log('ok');
