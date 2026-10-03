// Live check for ROADMAP R009: Honeypot.ShatteredPot - the pot a shattered honeypot leaves, and the bee's pot tracking
// (pickup -> holder, drop -> cell, blast -> none).
export default async (game) => {
	await game.startGame();
	const r = await game.eval(`
		const out = {};
		const hero = scene.hero;
		const free = [[2,0],[3,0],[2,1],[3,1],[-2,0],[0,2],[0,-2]].map(([dx,dy]) => ({ x: hero.x + dx, y: hero.y + dy })).find((c) => scene.level.passable(c.x, c.y) && !scene.creatureAt(c.x, c.y));
		out.cell = free;
		scene.bag.add({ id: 'honeypot', quantity: 1, stackable: true, identified: true });
		scene.honeypotTarget = free;
		scene.useHoneypot();
		const bee = scene.creatures.find((c) => c.kind === 'bee');
		const potHeap = () => scene.groundItems.find((g) => g.item?.id === 'shatteredPot' || g.kind === 'shatteredPot');
		out.afterShatter = { bee: !!bee, potPos: bee?.potPos, holder: bee?.potHolderId ?? null, potKind: potHeap()?.kind ?? null, honeypotLeft: scene.bag.find('honeypot')?.quantity ?? 0 };
		//pick it up: the hero steps onto the pot cell
		hero.x = free.x; hero.y = free.y;
		scene.pickupGroundItemAt(free.x, free.y);
		out.afterPickup = { potPos: bee.potPos ?? null, holderIsHero: bee.potHolderId === hero.id, inBag: scene.bag.find('shatteredPot')?.quantity ?? 0, ground: !!potHeap() };
		//drop it: the bee guards the hero's cell again
		scene.dropBagItem('shatteredPot');
		out.afterDrop = { potPos: bee.potPos ?? null, holder: bee.potHolderId ?? null, ground: !!potHeap(), expected: { x: hero.x, y: hero.y } };
		//blast the pot: the bee loses it
		const heap = potHeap();
		scene.explodeHeapEntry(heap, new Set());
		out.afterBlast = { potPos: bee.potPos ?? null, holder: bee.potHolderId ?? null, ground: !!potHeap() };
		return out;
	`);
	console.log(JSON.stringify(r, null, 1));
	if (game.consoleErrors().length) throw new Error(game.consoleErrors()[0]);
};
