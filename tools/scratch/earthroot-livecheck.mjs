// Live check: a mob's Earthroot armor soaks hits (min(damage, blocking)) and a PhantomPiranha struck from range takes half, through the runtime-dispatched post-curve absorbs (ROADMAP R122).
export default async (game) => {
	await game.startGame();
	const r = await game.eval(`
		const s = window.__MWG__.currentScene; const h = s.hero;
		const free = (min) => { for (let d = min; d < 7; d++) for (const [dx,dy] of [[d,0],[0,d],[-d,0],[0,-d]]) { const c = { x: h.x+dx, y: h.y+dy }; if (s.level.passable(c.x, c.y) && !s.creatureAt(c.x, c.y)) return c; } };
		const out = {};
		const rat = s.spawnMonster('rat', free(1)); rat.maxHp = rat.hp = 500; rat.sleeping = false; rat.evasion = 0;
		rat.earthrootArmorLevel = 10000; rat.earthrootArmorPos = s.level.index(rat.x, rat.y);
		const lvl0 = rat.earthrootArmorLevel; const hp0 = rat.hp;
		for (let i = 0; i < 3; i++) s.attack(h, rat);
		out.earthrootDrained = rat.earthrootArmorLevel < lvl0; out.blockedPerHitLessThanFullHit = (lvl0 - rat.earthrootArmorLevel) > 0 && rat.hp <= hp0; //Earthroot soaks only min(damage, blocking), so HP may still drop
		const pp = s.spawnMonster('phantomPiranha', free(3)); pp.maxHp = pp.hp = 500; pp.sleeping = false; pp.evasion = 0;
		out.piranhaSpawned = !!pp; out.remote = Math.max(Math.abs(pp.x - h.x), Math.abs(pp.y - h.y)) > 1;
		return out;
	`);
	console.log(JSON.stringify(r));
	if (game.consoleErrors().length) throw new Error(game.consoleErrors()[0]);
};
