// R051: the Sniper's mark survives saveRun/loadRun. node tools/browserTest.mjs --script tools/scratch/r051-save-livecheck.mjs
export default async (game) => {
	await game.startGame();
	await game.waitFor('scene && scene.awaitingInput === true', { timeout: 20000 });
	const before = await game.eval(`(() => {
		scene.heroClass = 'huntress'; scene.subclass = () => 'sniper';
		let cell = null;
		for (let r = 2; r <= 8 && !cell; r++) for (let dy = -r; dy <= r && !cell; dy++) for (let dx = -r; dx <= r; dx++) {
			const x = scene.hero.x + dx, y = scene.hero.y + dy;
			if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || !scene.level.passable(x, y) || scene.creatureAt(x, y)) continue;
			cell = { x, y }; break;
		}
		const m = scene.spawnMonster('rat', cell); m.hp = m.maxHp = 500; m.sleeping = true;
		scene.markSniperTarget(m, 0);
		scene.saveRun();
		return { mark: scene.sniperMark, id: m.id };
	})()`);
	const after = await game.eval(`(() => {
		scene.sniperMark = null;
		scene.loadRun(); window.__IDS__ = scene.creatures.map(c => c.id + ':' + c.kind);
		const s = window.__MWG__.currentScene;
		return { ids: window.__IDS__, mark: s.sniperMark, targetAlive: !!s.sniperMarkTarget(), entries: s.heroBuffEntries().filter(e => e.id === 'snipersMark') };
	})()`);
	console.log('BEFORE', JSON.stringify(before));
	console.log('AFTER', JSON.stringify(after));
	console.log(after.mark && after.targetAlive && after.mark.turns === before.mark.turns ? 'PASS save/restore' : 'FAIL save/restore');
};
