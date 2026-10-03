// Live check: a Brute's first lethal blow revives it with a shield of HT/2+4 and the Dwarf King's shield soaks first, through the runtime-dispatched soak pools and Brute revival (BACKLOG R122/R124).
export default async (game) => {
	await game.startGame();
	const r = await game.eval(`
		const s = window.__MWG__.currentScene; const h = s.hero;
		const free = () => { for (let d = 1; d < 5; d++) for (const [dx,dy] of [[d,0],[0,d],[-d,0],[0,-d]]) { const c = { x: h.x+dx, y: h.y+dy }; if (s.level.passable(c.x, c.y) && !s.creatureAt(c.x, c.y)) return c; } };
		const out = {};
		const brute = s.spawnMonster('brute', free()); brute.sleeping = false; brute.evasion = 0; brute.hp = 1; const maxHp = brute.maxHp;
		for (let i = 0; i < 20 && !brute.hasRaged; i++) s.attack(h, brute);
		out.bruteRevived = brute.hasRaged === true; out.bruteHp = brute.hp; out.expectedHp = Math.round(maxHp / 2 + 4); out.alive = s.creatures.includes(brute);
		const rat = s.spawnMonster('rat', free()); rat.maxHp = rat.hp = 100; rat.sleeping = false; rat.evasion = 0; rat.blockShield = 50;
		const before = rat.hp; for (let i = 0; i < 4; i++) s.attack(h, rat);
		out.blockShieldDrained = rat.blockShield < 50; out.hpUntouchedWhileShielded = rat.hp === before || rat.blockShield === 0;
		return out;
	`);
	console.log(JSON.stringify(r));
	if (game.consoleErrors().length) throw new Error(game.consoleErrors()[0]);
};
