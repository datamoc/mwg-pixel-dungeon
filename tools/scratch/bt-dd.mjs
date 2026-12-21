export default async (game) => {
	await game.startGame();
	console.log(await game.eval(`(() => {
		const s = window.__MWG__.currentScene;
		const out = {};
		// distortion: count creatures before/after, hero stands on trap
		const c = s.level.index(s.hero.x, s.hero.y);
		s.trapKinds.set(c, 'distortion'); s.spentTrapCells.delete(c);
		const n0 = s.creatures.length;
		s.triggerTrapAt(s.hero.x, s.hero.y);
		out.distortion = { added: s.creatures.length - n0, kinds: s.creatures.slice(n0).map(m => m.kind) };
		// disarming: heap on a neighbour cell, trigger unattended
		const nx = s.hero.x + 1, ny = s.hero.y;
		const heap = s.spawnGroundItem('food', nx, ny, { id: 'food', quantity: 1, identified: true });
		const nc = s.level.index(nx, ny);
		s.trapKinds.set(nc, 'disarming'); s.spentTrapCells.delete(nc);
		s.triggerUnattendedTrapAt(nx, ny);
		out.disarming = { heapStillThere: !!s.groundItemAt(nx, ny), total: s.groundItems.length };
		return JSON.stringify(out);
	})()`));
	if (game.consoleErrors().length) throw new Error('console errors: ' + game.consoleErrors()[0]);
};
