import { readFileSync, writeFileSync } from 'node:fs';
const files = ['src/scenes/dungeon/deathSaveRefresh.ts', 'tools/scratch/override/src__scenes__dungeon__deathSaveRefresh.ts'];
for (const f of files) {
	let t = readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
	const a1 = "\t\t\tlet fraction = boss.hp / boss.maxHp;\n";
	const b1 = "\t\t\tconst hpRatio = boss.hp / boss.maxHp;\n\t\t\tlet fraction = hpRatio;\n";
	if (t.split(a1).length !== 2) throw new Error('a1 ' + f);
	t = t.replace(a1, b1);
	const a2 = "const bleeding = fraction < 0.25 || this.bossBleedLatched;";
	if (t.split(a2).length !== 2) throw new Error('a2 ' + f);
	t = t.replace(a2, "const bleeding = hpRatio < 0.25 || this.bossBleedLatched;");
	writeFileSync(f, t);
}
console.log('ok');
