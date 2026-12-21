export default async (game) => {
	await game.startGame(); await new Promise(r => setTimeout(r, 2500));
	console.log(await game.eval(`(() => { const s = window.__MWG__.currentScene;
		const p = [1,2,-1,-2].map(d => ({x: s.hero.x + d, y: s.hero.y})).find(c => s.level.passable(c.x, c.y) && !s.creatureAt(c.x, c.y));
		const m = s.spawnMonster('rat', p, false); m.sleeping = false; m.accuracy = 1000;
		const run = (n) => { let total = 0; for (let i = 0; i < n; i++) { s.hero.hp = s.hero.maxHp; s.hero.armor = [0,0]; s.hero.evasion = 0; const before = s.hero.hp; s.attack(m, s.hero); total += before - s.hero.hp; } return total / n; };
		s.talentRanks.shield_of_light = 2; s.censerTarget = null; const base = run(600);
		s.censerTarget = m; const reduced = run(600);
		return JSON.stringify({ base, reduced, diff: base - reduced }); })()`));
	console.log('errors', JSON.stringify(game.consoleErrors()));
};
