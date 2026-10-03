// Live check: a worn Displacement glyph teleports the wearer and nulls the hit through the runtime-dispatched glyph decision (BACKLOG B6).
export default async (game) => {
	await game.startGame();
	const r = await game.eval(`
		const s = window.__MWG__.currentScene; const h = s.hero;
		const free = () => [[1,0],[0,1],[-1,0],[0,-1]].map(([dx,dy]) => ({ x: h.x+dx, y: h.y+dy })).find((c) => s.level.passable(c.x, c.y) && !s.creatureAt(c.x, c.y));
		const rat = s.spawnMonster('rat', free()); rat.sleeping = false; h.maxHp = h.hp = 300;
		s.armorGlyph = 'displacement'; s.armorGlyphActive = () => true; s.armorProcMultiplier = () => 40;
		const from = { x: h.x, y: h.y }; const hp = h.hp; let tries = 0;
		while (tries++ < 60 && h.x === from.x && h.y === from.y) { rat.x = rat.x; if (rat.hp <= 0) break; if (Math.max(Math.abs(rat.x - h.x), Math.abs(rat.y - h.y)) > 1) break; s.attack(rat, h); }
		return { moved: h.x !== from.x || h.y !== from.y, hpLost: hp - h.hp, tries };
	`);
	console.log(JSON.stringify(r));
	if (game.consoleErrors().length) throw new Error(game.consoleErrors()[0]);
};
