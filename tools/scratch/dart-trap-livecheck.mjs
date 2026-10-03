// Live check: a worn dart trap under the hero hurts for NormalIntRange(4,8) minus armor (0..8) through the runtime-dispatched dart damage (ROADMAP R124).
export default async (game) => {
	await game.startGame();
	const r = await game.eval(`
		const s = window.__MWG__.currentScene; const h = s.hero;
		h.maxHp = h.hp = 200; const losses = [];
		for (let i = 0; i < 12; i++) {
			s.trapKinds.set(s.level.index(h.x, h.y), 'wornDart');
			const hp = h.hp; s.triggerTrapAt(h.x, h.y); losses.push(hp - h.hp); h.hp = 200;
		}
		return { min: Math.min(...losses), max: Math.max(...losses), samples: losses.length };
	`);
	console.log(JSON.stringify(r));
	if (game.consoleErrors().length) throw new Error(game.consoleErrors()[0]);
};
