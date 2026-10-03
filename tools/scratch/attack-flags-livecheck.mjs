// Live check: surprise (a sleeping target) and forced hits resolve through the runtime-dispatched attackFlags (BACKLOG B6).
export default async (game) => {
	await game.startGame();
	const r = await game.eval(`
		const s = window.__MWG__.currentScene; const h = s.hero;
		const free = () => [[1,0],[0,1],[-1,0],[0,-1]].map(([dx,dy]) => ({ x: h.x+dx, y: h.y+dy })).find((c) => s.level.passable(c.x, c.y) && !s.creatureAt(c.x, c.y));
		let sleepingHits = 0, trials = 12, spinHits = 0;
		for (let i = 0; i < trials; i++) {
			const rat = s.spawnMonster('rat', free()); rat.maxHp = rat.hp = 500; rat.sleeping = true; rat.evasion = 1000;
			const hp = rat.hp; s.attack(h, rat); if (rat.hp < hp) sleepingHits++; s.kill(rat);
		}
		s.spinSpins = 3;
		for (let i = 0; i < trials; i++) {
			const rat = s.spawnMonster('rat', free()); rat.maxHp = rat.hp = 500; rat.sleeping = false; rat.evasion = 1000;
			const hp = rat.hp; s.attack(h, rat); if (rat.hp < hp) spinHits++; s.kill(rat);
		}
		s.spinSpins = 0;
		return { trials, sleepingHits, spinHits };
	`);
	console.log(JSON.stringify(r));
	if (game.consoleErrors().length) throw new Error(game.consoleErrors()[0]);
};
