// Live check: skeleton / remains heaps (BACKLOG R009) - open on pickup, haunted remains spawn a Wraith, explode() breaks a skeleton but not remains.
export default async (game) => {
	await game.startGame();
	const r = await game.eval(`
		const s = window.__MWG__.currentScene; const h = s.hero;
		const free = () => { for (let d = 1; d < 6; d++) for (const [dx,dy] of [[d,0],[0,d],[-d,0],[0,-d]]) { const c = { x: h.x+dx, y: h.y+dy }; if (s.level.passable(c.x, c.y) && !s.creatureAt(c.x, c.y) && !s.groundItemAt(c.x, c.y)) return c; } };
		const out = {};
		// 1. skeleton opens on pickup
		let c = free(); const sk = s.spawnGroundItem('gold', c.x, c.y, { id: 'gold', quantity: 7, identified: true }, 'skeleton');
		out.skeletonChest = sk.chest;
		const gold0 = s.gold; s.hero.x = c.x; s.hero.y = c.y; s.pickupGroundItemAt(c.x, c.y);
		out.skeletonOpened = s.groundItemAt(c.x, c.y) === null; out.goldDelta = s.gold - gold0; out.chestAfter = sk.chest ?? null;
		// 2. haunted remains spawn a wraith
		c = free(); const rem = s.spawnGroundItem('gold', c.x, c.y, { id: 'gold', quantity: 3, identified: true, cursed: true }, undefined);
		s.markRemainsHeap(rem);
		out.remainsMarked = { chest: rem.chest, haunted: rem.haunted };
		const wraiths0 = s.creatures.filter((m) => m.kind === 'wraith').length;
		s.hero.x = c.x; s.hero.y = c.y; s.pickupGroundItemAt(c.x, c.y);
		out.wraithSpawned = s.creatures.filter((m) => m.kind === 'wraith').length - wraiths0;
		// 3. explode(): skeleton -> plain heap, remains untouched
		h.x = h.x; c = free(); const sk2 = s.spawnGroundItem('gold', c.x, c.y, { id: 'gold', quantity: 1, identified: true }, 'skeleton');
		s.explodeHeapEntry(sk2, new Set()); out.skeletonAfterBlast = sk2.chest ?? null;
		c = free(); const rem2 = s.spawnGroundItem('gold', c.x, c.y, { id: 'gold', quantity: 1, identified: true }, undefined); s.markRemainsHeap(rem2);
		s.explodeHeapEntry(rem2, new Set()); out.remainsAfterBlast = rem2.chest ?? null;
		return out;
	`);
	console.log(JSON.stringify(r));
	if (game.consoleErrors().length) throw new Error(game.consoleErrors()[0]);
};
