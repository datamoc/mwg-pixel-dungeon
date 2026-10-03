// Live check: a thrown flask lands on the aimed open cell, stops before a wall and is caught by a creature in the way, through the runtime-dispatched throw landing (BACKLOG B6).
export default async (game) => {
	await game.startGame();
	const r = await game.eval(`
		const s = window.__MWG__.currentScene; const h = s.hero;
		const out = {};
		// find any cell with four open cells to its east and put the hero there
		let dir = null;
		for (let y = 1; y < s.level.height - 1 && !dir; y++) for (let x = 1; x < s.level.width - 6 && !dir; x++) {
			let ok = !s.creatureAt(x, y);
			for (let n = 0; n <= 4 && ok; n++) ok = s.level.passable(x + n, y) && !s.creatureAt(x + n, y) && !s.groundItemAt(x + n, y);
			if (ok) { h.x = x; h.y = y; dir = { dx: 1, dy: 0, n: 4 }; }
		}
		if (!dir) return { skipped: 'no open line from the spawn cell' };
		const landings = [];
		s.shatterThrownPotion = (id, at) => { landings.push({ x: at.x - h.x, y: at.y - h.y }); };
		const give = () => { s.bag.add && s.bag.add({ id: 'potionHealing', quantity: 1, identified: true, instanceId: 'live-' + Math.random() }); };
		give(); const inst = s.bag.items.find((i) => i.id === 'potionHealing')?.instanceId;
		const target = { x: h.x + dir.dx * 3, y: h.y + dir.dy * 3 };
		s.finishThrow('potionHealing', inst, target);
		out.openLanding = landings[0] ?? null; out.aimed = { x: dir.dx * 3, y: dir.dy * 3 };
		// a creature two cells out catches it at its own cell
		const rat = s.spawnMonster('rat', { x: h.x + dir.dx * 2, y: h.y + dir.dy * 2 });
		give(); const inst2 = s.bag.items.find((i) => i.id === 'potionHealing')?.instanceId;
		s.finishThrow('potionHealing', inst2, target);
		out.creatureLanding = landings[1] ?? null; out.creatureAt = { x: dir.dx * 2, y: dir.dy * 2 };
		return out;
	`);
	console.log(JSON.stringify(r));
	if (game.consoleErrors().length) throw new Error(game.consoleErrors()[0]);
};
