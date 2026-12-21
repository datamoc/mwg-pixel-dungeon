export default async (game) => {
	await game.startGame();
	const r = await game.eval(`
		const s = window.__MWG__.currentScene;
		const out = {};
		const free = [[3,0],[3,1],[2,2],[0,3],[-3,0]].map(([dx,dy]) => ({ x: s.hero.x + dx, y: s.hero.y + dy })).find((c) => s.level.passable(c.x, c.y) && !s.creatureAt(c.x, c.y));
		out.start = { x: s.hero.x, y: s.hero.y }; out.target = free;
		s.hero.x = free.x; s.hero.y = free.y;
		s.saveRun();
		const key = Object.keys(localStorage).find((k) => /spd-mwg/.test(k) && /run/.test(k));
		out.savedHeroCell = JSON.parse(localStorage.getItem(key))?.state?.heroCell ?? JSON.parse(localStorage.getItem(key))?.heroCell ?? 'missing';
		s.hero.x = out.start.x; s.hero.y = out.start.y;
		s.loadRun();
		out.afterLoad = { x: s.hero.x, y: s.hero.y };
		return out;
	`);
	console.log(JSON.stringify(r));
};
