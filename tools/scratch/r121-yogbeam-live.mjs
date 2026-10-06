export default async (game) => {
	await game.startGame();
	await new Promise((r) => setTimeout(r, 2500));
	const r = await game.eval(`(() => {
		const s = window.__MWG__.currentScene;
		const h = s.hero;
		let spot = null;
		for (let dx = 3; dx <= 5 && !spot; dx++) for (const sx of [1, -1]) { const x = h.x + sx * dx; if (s.level.passable(x, h.y) && !s.creatureAt(x, h.y)) { spot = { x, y: h.y }; break; } }
		const yog = s.spawnMonster('yog', spot);
		yog.yogPhase = 1;
		s.refresh && s.refresh();
		const cell = s.level.index(h.x, h.y);
		const before = s.zapBeams.length;
		h.maxHp = h.hp = 300; const hpBefore = h.hp;
		s.fireYogDeathGaze(yog, [cell]);
		return { spot, beams: s.zapBeams.length - before, hpBefore, hpAfter: h.hp, beam: s.zapBeams[s.zapBeams.length - 1] };
	})()`);
	console.log(JSON.stringify(r));
	await game.screenshot('C:/Users/miche/AppData/Local/Temp/claude/C--Users-miche-dev-mwg-pixel-dungeon/b96cab36-f1a3-4f6d-a328-5e805198d9a7/scratchpad/yog-beam.png');
	console.log('errors', JSON.stringify(game.consoleErrors()));
};

