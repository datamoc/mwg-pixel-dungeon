export default async (game) => {
	await game.startGame();
	const out = await game.eval(`(() => {
		const s = window.__MWG__.currentScene;
		const res = {};
		const hx = s.hero.x, hy = s.hero.y;
		for (const kind of ['weakening','flashing','blazing','disintegration']) {
			const cell = s.level.index(hx, hy);
			s.trapKinds.set(cell, kind);
			s.spentTrapCells.delete(cell);
			const hp0 = s.hero.hp;
			s.triggerTrapAt(hx, hy);
			res[kind] = { hp: [hp0, s.hero.hp], buffs: JSON.stringify(s.hero.buffs), fire: s.fire.total ? s.fire.total() : null };
			s.hero.hp = s.hero.maxHp; s.hero.buffs = {};
		}
		return res;
	})()`);
	console.log(JSON.stringify(out, null, 1));
	await game.screenshot('traps-r007');
	if (game.consoleErrors().length) throw new Error('console errors: ' + game.consoleErrors()[0]);
};
