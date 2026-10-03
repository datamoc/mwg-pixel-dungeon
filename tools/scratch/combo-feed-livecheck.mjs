// Live check: ordinary hero melee hits feed the Gladiator Combo buff (BACKLOG B7 regression fix).
export default async (game) => {
	await game.startGame();
	const r = await game.eval(`
		const s = window.__MWG__.currentScene; const h = s.hero;
		s.subclass = () => 'gladiator';
		const at = [[1,0],[0,1],[-1,0],[0,-1]].map(([dx,dy]) => ({ x: h.x+dx, y: h.y+dy })).find((c) => s.level.passable(c.x, c.y) && !s.creatureAt(c.x, c.y));
		const rat = s.spawnMonster('rat', at); rat.maxHp = rat.hp = 500; rat.sleeping = false;
		let hits = 0;
		for (let i = 0; i < 20 && hits < 3; i++) { const hp = rat.hp; s.attack(h, rat); if (rat.hp < hp) hits++; }
		return { hits, combo: h.buffs['combo'] ?? null };
	`);
	console.log(JSON.stringify(r));
	if (game.consoleErrors().length) throw new Error(game.consoleErrors()[0]);
};
