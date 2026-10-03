// Live check: a worn Repulsion glyph shoves an adjacent attacker away after a landed hit, through the runtime-dispatched repulsion decision (ROADMAP R122).
export default async (game) => {
	await game.startGame();
	const r = await game.eval(`
		const s = window.__MWG__.currentScene; const h = s.hero;
		// a spot with an open row of 5 cells east of the hero
		let ok = false;
		for (let y = 1; y < s.level.height - 1 && !ok; y++) for (let x = 1; x < s.level.width - 7 && !ok; x++) {
			let free = true; for (let n = 0; n <= 5 && free; n++) free = s.level.passable(x + n, y) && !s.creatureAt(x + n, y);
			if (free) { h.x = x; h.y = y; ok = true; }
		}
		if (!ok) return { skipped: 'no open row' };
		h.maxHp = h.hp = 500;
		const rat = s.spawnMonster('rat', { x: h.x + 1, y: h.y }); rat.sleeping = false; rat.evasion = 0; rat.accuracy = 1000;
		s.armorGlyph = 'repulsion'; s.armorGlyphActive = () => true; s.armorProcMultiplier = () => 100;
		let tries = 0; while (tries++ < 40 && Math.abs(rat.x - h.x) <= 1 && rat.hp > 0) s.attack(rat, h);
		return { tries, distance: Math.max(Math.abs(rat.x - h.x), Math.abs(rat.y - h.y)) };
	`);
	console.log(JSON.stringify(r));
	if (game.consoleErrors().length) throw new Error(game.consoleErrors()[0]);
};
