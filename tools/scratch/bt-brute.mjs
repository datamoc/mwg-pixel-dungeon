// R001: Brute.triggerEnrage()'s spend(TICK) - the enraged Brute loses its next turn
export default async (game) => {
	await game.startGame();
	await game.eval(`await new Promise((r) => setTimeout(r, 2000)); return 1;`);
	const out = await game.eval(`
		const s = scene;
		const free = [];
		for (let dx = 3; dx < 8 && !free.length; dx++) for (let dy = -3; dy <= 3; dy++) {
			const x = s.hero.x + dx, y = s.hero.y + dy;
			if (s.level.passable(x, y) && !s.creatureAt(x, y)) { free.push({ x, y }); break; }
		}
		const brute = s.spawnMonster('brute', free[0], false);
		brute.hp = 0; brute.sleeping = false;
		const killed = s.enrageBrute(brute);
		const flagged = brute.rageSpendDebt === true;
		const pos = { x: brute.x, y: brute.y };
		s.takeMonsterTurn(brute);
		const afterFirst = { debt: brute.rageSpendDebt === true, moved: brute.x !== pos.x || brute.y !== pos.y };
		return { killed, flagged, afterFirst, raged: brute.raged, shield: brute.rageShield };`);
	console.log(JSON.stringify(out));
	if (game.consoleErrors().length) throw new Error(`console errors: ${game.consoleErrors()[0]}`);
};
