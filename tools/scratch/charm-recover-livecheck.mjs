// Live check: a charmed attacker striking its charm target loses five charm turns through the runtime-dispatched Charm.recover (ROADMAP R122).
export default async (game) => {
	await game.startGame();
	const r = await game.eval(`
		const s = window.__MWG__.currentScene; const h = s.hero;
		const free = () => { for (let d = 1; d < 5; d++) for (const [dx,dy] of [[d,0],[0,d],[-d,0],[0,-d]]) { const c = { x: h.x+dx, y: h.y+dy }; if (s.level.passable(c.x, c.y) && !s.creatureAt(c.x, c.y)) return c; } };
		h.maxHp = h.hp = 500;
		const rat = s.spawnMonster('rat', free()); rat.sleeping = false; rat.accuracy = 1000; rat.buffs.charm = 8; s.charmTargets.set(rat.id, h.id);
		let tries = 0; while (tries++ < 20 && rat.buffs.charm === 8) s.attack(rat, h);
		const first = rat.buffs.charm ?? null;
		tries = 0; while (tries++ < 20 && rat.buffs.charm !== undefined) s.attack(rat, h);
		return { afterFirst: first, afterSecond: rat.buffs.charm ?? null, targetCleared: !s.charmTargets.has(rat.id) };
	`);
	console.log(JSON.stringify(r));
	if (game.consoleErrors().length) throw new Error(game.consoleErrors()[0]);
};
