// Live check: a kill feeds the Monk's energy and the weapon-ability tick runs it (restores the wiring fe659b12 dropped).
export default async (game) => {
	await game.startGame();
	const r = await game.eval(`
		const s = window.__MWG__.currentScene; const h = s.hero;
		s.subclass = () => 'monk_sub';
		const at = [[1,0],[0,1],[-1,0],[0,-1]].map(([dx,dy]) => ({ x: h.x+dx, y: h.y+dy })).find((c) => s.level.passable(c.x, c.y) && !s.creatureAt(c.x, c.y));
		const rat = s.spawnMonster('rat', at); rat.sleeping = false; rat.hp = 1;
		const before = s.monk.energy;
		for (let i = 0; i < 20 && rat.hp > 0; i++) s.attack(h, rat);
		const afterKill = s.monk.energy;
		s.tickMonk(1);
		return { before, afterKill, killed: rat.hp <= 0, hasAbilityHooks: typeof s.openMonkMenu === 'function' && typeof s.openComboMenu === 'function' };
	`);
	console.log(JSON.stringify(r));
	if (game.consoleErrors().length) throw new Error(game.consoleErrors()[0]);
};
