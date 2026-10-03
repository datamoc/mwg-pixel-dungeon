// Live check: a death-marked target that dies splashes blood (DeathMark.detach's bloodBurstA) - the effect layer gains particles (ROADMAP R026).
export default async (game) => {
	await game.startGame();
	const r = await game.eval(`
		const s = window.__MWG__.currentScene; const h = s.hero;
		const free = () => { for (let d = 1; d < 5; d++) for (const [dx,dy] of [[d,0],[0,d],[-d,0],[0,-d]]) { const c = { x: h.x+dx, y: h.y+dy }; if (s.level.passable(c.x, c.y) && !s.creatureAt(c.x, c.y)) return c; } };
		const rat = s.spawnMonster('rat', free()); rat.sleeping = false; rat.hp = 0; rat.deathMarkTurns = 1; rat.deathMarkInitialHp = 6;
		s.fov.update ? s.fov.update(h.x, h.y, 12) : null;
		const count = () => (s.effectLayer?.children?.length ?? s.effectLayer?.container?.children?.length ?? 0);
		const before = count();
		s.tickDeathMark(rat);
		return { visible: s.fov.isVisible(rat.x, rat.y), before, after: count(), ratAlive: rat.hp > 0 };
	`);
	console.log(JSON.stringify(r));
	if (game.consoleErrors().length) throw new Error(game.consoleErrors()[0]);
};
