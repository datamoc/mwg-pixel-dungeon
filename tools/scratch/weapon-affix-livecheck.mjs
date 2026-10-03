// Live check: a Polarized weapon coin-flips every landed hit between 1.5x and zero through the runtime-dispatched weapon-affix rolls (BACKLOG B6).
export default async (game) => {
	await game.startGame();
	const r = await game.eval(`
		const s = window.__MWG__.currentScene; const h = s.hero;
		const free = () => [[1,0],[0,1],[-1,0],[0,-1]].map(([dx,dy]) => ({ x: h.x+dx, y: h.y+dy })).find((c) => s.level.passable(c.x, c.y) && !s.creatureAt(c.x, c.y));
		s.weaponAffix = 'polarized'; s.weaponId = 'sword'; s.weaponInstanceId = 'inst-polar';
		let zero = 0, boosted = 0; const dmg = [];
		for (let i = 0; i < 60; i++) {
			const rat = s.spawnMonster('rat', free()); rat.maxHp = rat.hp = 500; rat.sleeping = true;
			const hp = rat.hp; s.attack(h, rat); const d = hp - rat.hp; dmg.push(d); if (d === 0) zero++; else boosted++; s.kill(rat);
		}
		return { zero, boosted, max: Math.max(...dmg) };
	`);
	console.log(JSON.stringify(r));
	if (game.consoleErrors().length) throw new Error(game.consoleErrors()[0]);
};
