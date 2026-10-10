// Ground item sprites must sit centred in their cell (a key is 8x14, narrower than the 16px cell).
export default async (game) => {
	await game.startGame();
	await new Promise(r => setTimeout(r, 2500));
	console.log(JSON.stringify(await game.eval(`(() => { const s = scene, h = s.hero; const cells = [];
		for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1]]) if (s.level.passable(h.x+dx, h.y+dy) && !s.groundItemAt(h.x+dx, h.y+dy)) cells.push({ x: h.x+dx, y: h.y+dy });
		const kinds = ['ironKey', 'potion', 'stone'];
		return cells.slice(0, kinds.length).map((c, i) => { const g = s.spawnGroundItem(kinds[i], c.x, c.y); const sp = s.spriteFor.get(g.id); return { kind: kinds[i], offset: [sp.x - c.x*16, sp.y - c.y*16], size: [sp.width, sp.height] }; }); })()`)));
	await game.screenshot('tools/scratch/browser-test/ground-centering.png');
	if (game.consoleErrors().length) throw new Error(game.consoleErrors()[0]);
};
