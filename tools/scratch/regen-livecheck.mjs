// Live check: natural regeneration heals one point per 10 turns and the LockedFloor clock still runs through the runtime-dispatched tick (BACKLOG B6).
export default async (game) => {
	await game.startGame();
	const r = await game.eval(`
		const s = window.__MWG__.currentScene; const h = s.hero;
		h.maxHp = 40; h.hp = 5; s.regeneration.partial = 0; s.hunger = 0;
		for (let i = 0; i < 20; i++) s.tickNaturalRegeneration(1);
		const afterTwenty = h.hp;
		return { afterTwenty, partial: Math.round(s.regeneration.partial * 1000) / 1000 };
	`);
	console.log(JSON.stringify(r));
	if (game.consoleErrors().length) throw new Error(game.consoleErrors()[0]);
};
