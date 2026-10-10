// Ground heaps sit 5px above the cell bottom, thrown items fly from their centre, and picking a heap up
// flies its sprite to the backpack button (Toolbar.PickedUpItem, 0.5s).
export default async (game) => {
	await game.startGame();
	await new Promise(r => setTimeout(r, 2500));
	const setup = await game.eval(`(() => { const s = scene, h = s.hero; let c = null, dir = null;
		for (const [dx, dy, a] of [[1,0,'right'],[-1,0,'left'],[0,1,'down'],[0,-1,'up']]) if (s.level.passable(h.x+dx, h.y+dy) && !s.groundItemAt(h.x+dx, h.y+dy)) { c = { x: h.x+dx, y: h.y+dy }; dir = a; break; }
		const g = s.spawnGroundItem('ironKey', c.x, c.y); const sp = s.spriteFor.get(g.id);
		return { dir, offset: [sp.x - c.x*16, sp.y - c.y*16], size: [sp.width, sp.height], end: s.actionBar.inventoryCenter() }; })()`);
	console.log(JSON.stringify(setup));
	console.log(JSON.stringify(await game.eval(`(() => { const h = scene.hero; const b = [h.x, h.y]; scene.onAction(${JSON.stringify(setup.dir)}); return { b, a: [h.x, h.y], pu: scene.pickedUp.active }; })()`)));
	let mid = null;
	for (let i = 0; i < 40 && !mid; i++) {
		await new Promise(r => setTimeout(r, 50));
		mid = await game.eval(`(() => { const p = scene.pickedUp; const c = p.children[0]; return p.active ? { active: p.active, pos: [c.x, c.y], scale: c.scale.x, keys: scene.bag.items.filter(i => /Key/.test(i.id)).length } : null; })()`);
	}
	console.log(JSON.stringify(mid));
	await game.screenshot('tools/scratch/browser-test/pickup-fly.png');
	await new Promise(r => setTimeout(r, 800));
	console.log(JSON.stringify(await game.eval(`scene.pickedUp.active`)));
	if (game.consoleErrors().length) throw new Error(game.consoleErrors()[0]);
};
