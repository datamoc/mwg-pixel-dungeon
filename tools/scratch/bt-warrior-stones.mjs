// The Warrior starts with 3 stones in the bag, slotted on quickslot 1 (counter shown); a tap or the T key throws from the bag.
export default async (game) => {
	await game.startGame();
	await new Promise(r => setTimeout(r, 2500));
	const r = await game.eval(`(async () => {
		const s = scene, h = s.hero, out = {};
		const stones = () => s.bag.find('missile_throwingstone')?.quantity ?? 0;
		out.start = { ammo: s.ammo, bag: stones(), slot: s.quickslotStates()[0].quantity };
		let cell = null;
		for (let d = 2; d <= 4 && !cell; d++) for (const [dx, dy] of [[d,0],[-d,0],[0,d],[0,-d]]) {
			const x = h.x + dx, y = h.y + dy;
			if (s.level.passable(x, y) && !s.creatureAt(x, y) && s.fov.isVisible(x, y)) { cell = { x, y }; break; }
		}
		if (!cell) return { ...out, error: 'no visible open cell' };
		for (const c of s.creatures.filter(c => !c.isHero)) c.sleeping = true;
		const rat = s.spawnMonster('rat', cell); rat.sleeping = true; rat.hp = rat.maxHp = 500;
		const turn = async () => { for (let i = 0; i < 20 && !s.awaitingInput; i++) await new Promise(r => setTimeout(r, 100)); };
		s.useQuickslot(0); out.aimAfterTap = !!s.aiming; out.dbg = { cell, hero: [h.x,h.y], vis: s.fov.isVisible(cell.x, cell.y), ratPos: [rat.x, rat.y], borrowed: s.borrowedMissile, ammo: s.ammo, bag: stones(), log: (s.gameLog?.lines ?? s.gameLog?.messages ?? []).slice?.(-2) };
		if (s.aiming) { s.aiming.controller.moveTo(cell); s.confirmAiming(); await turn(); }
		out.afterTap = { bag: stones(), slot: s.quickslotStates()[0]?.quantity, ammo: s.ammo, ratHp: rat.hp };
		rat.sleeping = true; cell = { x: rat.x, y: rat.y }; s.onAction('special'); out.aimAfterT = !!s.aiming; 
		if (s.aiming) { s.aiming.controller.moveTo(cell); s.confirmAiming(); await turn(); }
		out.afterT = { bag: stones(), ammo: s.ammo };
		return out;
	})()`);
	console.log(JSON.stringify(r));
	await game.screenshot('tools/scratch/browser-test/warrior-stones.png');
	if (game.consoleErrors().length) throw new Error(game.consoleErrors()[0]);
};
