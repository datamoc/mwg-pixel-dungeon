// Live check for ROADMAP R026: Bleeding.act()'s own per-tick splash on a visible mob (Java: min(10*dmg/HT, 10) blood pixels, upward fan).
export default async (game) => {
	await game.startGame();
	const r = await game.eval(`
		const m = scene.creatures.find((c) => c.kind && !c.isHero && !c.isAlly && !c.isNPC);
		if (!m) return { error: 'no mob' };
		//Put the mob in plain view next to the hero with a lot of bleed against a small max HP so the splash count is > 0.
		m.x = scene.hero.x + 1; m.y = scene.hero.y; m.sleeping = false; m.maxHp = 20; m.hp = 20;
		m.buffs.bleeding = 12;
		const before = scene.effectBursts.length;
		scene.takeMonsterTurn(m);
		const after = scene.effectBursts.length;
		const hidden = scene.creatures.find((c) => c !== m && !c.isHero && !c.isAlly && !c.isNPC);
		return { kind: m.kind, bleedLeft: m.buffs.bleeding, hp: m.hp, burstsAdded: after - before, bleedTickCleared: m.bleedTick === undefined };
	`);
	console.log(JSON.stringify(r));
	if (game.consoleErrors().length) throw new Error(game.consoleErrors()[0]);
};
