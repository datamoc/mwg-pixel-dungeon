export default async (game) => {
	await game.startGame();
	await game.eval(`const s = window.__MWG__.currentScene; s.depth = 15; s.deepestDepth = 15; s.enterLevel(); return 1;`);
	await new Promise((r) => setTimeout(r, 5000));
	const r = await game.eval(`
		const s = window.__MWG__.currentScene; const out = {};
		const pylon = s.cavesBossPylons[0]; s.hero.x = pylon.x; s.hero.y = pylon.y + 1; s.checkCavesBossPylonGate();
		out.hero = { x: s.hero.x, y: s.hero.y }; out.passable = s.level.passable(s.hero.x, s.hero.y); out.occupant = s.creatureAt(s.hero.x, s.hero.y)?.kind ?? null;
		s.saveRun();
		const key = Object.keys(localStorage).find((k) => /spd-mwg/.test(k) && /run/.test(k));
		const save = JSON.parse(localStorage.getItem(key)); out.savedHeroCell = (save.state ?? save).heroCell ?? 'missing';
		s.loadRun();
		out.afterLoad = { x: s.hero.x, y: s.hero.y };
		return out;
	`);
	console.log(JSON.stringify(r));
};
