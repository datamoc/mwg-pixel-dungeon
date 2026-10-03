// Live check: at Lethal Momentum rank 2 the free-turn roll is certain, so a kill grants it through the runtime-dispatched proc roll (ROADMAP R124).
export default async (game) => {
	await game.startGame();
	const r = await game.eval(`
		const s = window.__MWG__.currentScene; const h = s.hero;
		const free = () => { for (let d = 1; d < 5; d++) for (const [dx,dy] of [[d,0],[0,d],[-d,0],[0,-d]]) { const c = { x: h.x+dx, y: h.y+dy }; if (s.level.passable(c.x, c.y) && !s.creatureAt(c.x, c.y)) return c; } };
		s.talentRanks = { ...(s.talentRanks ?? {}), lethal_momentum: 2 };
		s.freeTurnNext = false;
		const rat = s.spawnMonster('rat', free()); rat.sleeping = false; rat.evasion = 0; rat.hp = 1;
		for (let i = 0; i < 20 && rat.hp > 0; i++) s.attack(h, rat);
		return { killed: rat.hp <= 0, freeTurnNext: s.freeTurnNext };
	`);
	console.log(JSON.stringify(r));
	if (game.consoleErrors().length) throw new Error(game.consoleErrors()[0]);
};
