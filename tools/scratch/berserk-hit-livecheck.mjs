// Live check: a landed blow on a Berserker builds rage (BACKLOG B7 / fe659b12 regression fix).
export default async (game) => {
	await game.startGame();
	const r = await game.eval(`
		const s = window.__MWG__.currentScene; const h = s.hero;
		s.subclass = () => 'berserker';
		const at = [[1,0],[0,1],[-1,0],[0,-1]].map(([dx,dy]) => ({ x: h.x+dx, y: h.y+dy })).find((c) => s.level.passable(c.x, c.y) && !s.creatureAt(c.x, c.y));
		const rat = s.spawnMonster('rat', at); rat.sleeping = false; h.maxHp = h.hp = 200;
		const before = s.rageState.power; let hits = 0;
		for (let i = 0; i < 20 && hits < 3; i++) { const hp = h.hp; s.attack(rat, h); if (h.hp < hp) hits++; }
		return { hits, before, after: s.rageState.power };
	`);
	console.log(JSON.stringify(r));
	if (game.consoleErrors().length) throw new Error(game.consoleErrors()[0]);
};
