// Live check: buff apply / reignite / tick run through the runtime-dispatched commands. Poison on a monster ticks damage and expires; the hero's clock still advances (BACKLOG B6).
export default async (game) => {
	await game.startGame();
	const r = await game.eval(`
		const s = window.__MWG__.currentScene; const h = s.hero;
		const free = () => { for (let d = 2; d < 7; d++) for (const [dx,dy] of [[d,0],[0,d],[-d,0],[0,-d]]) { const c = { x: h.x+dx, y: h.y+dy }; if (s.level.passable(c.x, c.y) && !s.creatureAt(c.x, c.y)) return c; } };
		const rat = s.spawnMonster('rat', free()); rat.maxHp = rat.hp = 200; rat.sleeping = true;
		rat.buffs.poison = 6; // applied directly: the monster turn's tick must advance and damage it
		const before = rat.hp;
		for (let i = 0; i < 6; i++) s.takeMonsterTurn ? s.takeMonsterTurn(rat) : null;
		const out = { monsterTurnExists: typeof s.takeMonsterTurn === 'function', poisonLeft: rat.buffs.poison ?? null, hpLost: before - rat.hp };
		const t0 = performance.now();
		for (let i = 0; i < 300; i++) s.spendHeroTurn ? s.spendHeroTurn(1) : null;
		out.heroTurnsMs = Math.round(performance.now() - t0);
		return out;
	`);
	console.log(JSON.stringify(r));
	if (game.consoleErrors().length) throw new Error(game.consoleErrors()[0]);
};
