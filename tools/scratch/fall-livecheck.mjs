// Live check: landing from a chasm costs max(HP/2, NormalIntRange(HP/2, HT/4)), leaves Cripple and a Bleeding, through the runtime-dispatched fall landing (ROADMAP R124).
export default async (game) => {
	await game.startGame();
	const r = await game.eval(`
		const s = window.__MWG__.currentScene; const h = s.hero;
		h.maxHp = 40; h.hp = 40; delete h.buffs.bleeding; delete h.buffs.cripple;
		s.consumeFeatherFall = () => false;
		const before = h.hp;
		s.landFromChasm();
		return { lost: before - h.hp, bleeding: h.buffs.bleeding ?? null, cripple: h.buffs.cripple ?? null, alive: h.hp > 0 };
	`);
	console.log(JSON.stringify(r));
	if (game.consoleErrors().length) throw new Error(game.consoleErrors()[0]);
};
