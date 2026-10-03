// Live check: ShieldOfLight's tracked-enemy cut reaches a landed hit through the runtime-dispatched defense cuts (BACKLOG B6).
export default async (game) => {
	await game.startGame();
	const r = await game.eval(`
		const s = window.__MWG__.currentScene; const h = s.hero;
		const free = () => [[1,0],[0,1],[-1,0],[0,-1]].map(([dx,dy]) => ({ x: h.x+dx, y: h.y+dy })).find((c) => s.level.passable(c.x, c.y) && !s.creatureAt(c.x, c.y));
		const mob = s.spawnMonster('gnoll', free()); mob.sleeping = false; h.maxHp = h.hp = 100000;
		s.talentRanks = { ...(s.talentRanks ?? {}), shield_of_light: 2 };
		const sample = (withCut) => {
			if (withCut) { h.buffs.shieldOfLight = 50; h.shieldOfLightTarget = mob.id; } else { delete h.buffs.shieldOfLight; h.shieldOfLightTarget = undefined; }
			let total = 0, hits = 0;
			for (let i = 0; i < 200; i++) { const hp = h.hp; s.attack(mob, h); const d = hp - h.hp; if (d > 0 || withCut) { total += d; hits++; } if (h.hp < 50000) h.hp = 100000; }
			return total / Math.max(1, hits);
		};
		const plain = sample(false), cut = sample(true);
		return { plain: Math.round(plain * 100) / 100, cut: Math.round(cut * 100) / 100, lower: cut < plain };
	`);
	console.log(JSON.stringify(r));
	if (game.consoleErrors().length) throw new Error(game.consoleErrors()[0]);
};
