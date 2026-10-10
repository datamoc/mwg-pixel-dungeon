// A thrown stone flies as its cropped sprite centred on the flight line (MissileSprite.originToCenter).
export default async (game) => {
	await game.startGame();
	await new Promise(r => setTimeout(r, 2500));
	const r = await game.eval(`(async () => {
		const s = scene, h = s.hero; let cell = null;
		for (let d = 3; d <= 4 && !cell; d++) for (const [dx, dy] of [[d,0],[-d,0],[0,d],[0,-d]]) { const x = h.x+dx, y = h.y+dy; if (s.level.passable(x,y) && !s.creatureAt(x,y) && s.fov.isVisible(x,y)) { cell = {x,y}; break; } }
		if (!cell) return 'no cell';
		for (const c of s.creatures.filter(c => !c.isHero)) c.sleeping = true;
		const rat = s.spawnMonster('rat', cell); rat.sleeping = true; rat.hp = rat.maxHp = 500;
		s.useQuickslot(0); if (!s.aiming) return 'no aim'; s.aiming.controller.moveTo(cell); s.confirmAiming();
		let seen = null;
		for (let i = 0; i < 40 && !seen; i++) {
			await new Promise(r => setTimeout(r, 15));
			const fl = s.creatureLayer.children.filter(c => c.anchor && c.anchor.x === 0.5 && c.texture && c !== s.spriteFor.get(s.hero.id));
			if (fl.length) seen = { flying: fl.length, anchor: fl[0].anchor.x, size: [fl[0].width, fl[0].height], pos: [fl[0].x, fl[0].y], heroPos: [(h.x+0.5)*16, (h.y+0.5)*16] };
		}
		return seen ?? 'never seen';
	})()`);
	console.log(JSON.stringify(r));
	if (game.consoleErrors().length) throw new Error(game.consoleErrors()[0]);
};
