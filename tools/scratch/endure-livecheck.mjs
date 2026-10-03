// Live check: Endure's banked bonus rides each of the tracker's hits through the runtime-dispatched endure rule, then closes (ROADMAP R122).
export default async (game) => {
	await game.startGame();
	const r = await game.eval(`
		const s = window.__MWG__.currentScene;
		s.endureEnduring = false; s.endureHits = 2; s.endureBanked = 5; s.endureTurns = 9;
		const a = s.consumeEndureBonus(10), b = s.consumeEndureBonus(10), c = s.consumeEndureBonus(10);
		return { a, b, c, hitsLeft: s.endureHits, turns: s.endureTurns };
	`);
	console.log(JSON.stringify(r));
	if (game.consoleErrors().length) throw new Error(game.consoleErrors()[0]);
};
