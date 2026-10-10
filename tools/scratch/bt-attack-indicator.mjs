export default async (game) => {
	await game.startGame();
	for (let i = 0; i < 40 && (await game.eval('scene.interlevel ? 1 : 0')); i++) await new Promise((r) => setTimeout(r, 250));
	console.log(await game.eval(`(() => { const h = scene.hero; for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) { if (scene.level.passable(h.x+dx,h.y+dy) && !scene.creatureAt(h.x+dx,h.y+dy)) { scene.spawnMonster('rat',{x:h.x+dx,y:h.y+dy}); break; } } scene.refresh(); const r = scene.creatureAt(h.x+1,h.y)||scene.creatureAt(h.x-1,h.y)||scene.creatureAt(h.x,h.y+1)||scene.creatureAt(h.x,h.y-1); window.__r = r; return {rat: r && [r.kind, r.x, r.y, r.hp], hero:[h.x,h.y]}; })()`));
	for (let k = 0; k < 3; k++) {
		console.log(await game.eval(`(() => { const t = scene.stage.children.find(c => c.children?.[0]?.tint === 0xc03838); t.emit('pointertap', { stopPropagation(){} }); return [window.__r.hp, scene.awaitingInput, scene.hero.x, scene.hero.y]; })()`));
		await new Promise((r) => setTimeout(r, 800));
	}
	await game.screenshot('tools/scratch/browser-test/attack-indicator.png');
	if (game.consoleErrors().length) throw new Error(game.consoleErrors()[0]);
};
