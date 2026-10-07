// R121: boss-bar bleeding blood emitter. node tools/browserTest.mjs --script tools/scratch/bt-bossblood.mjs
export default async (game) => {
	await game.startGame();
	await game.eval('scene.depth = 5; scene.enterLevel();');
	await new Promise((r) => setTimeout(r, 1500));
	const info = await game.eval(`(() => { const g = scene.creatures.find(c => c.kind === 'goo'); if (!g) return 'no goo'; g.hp = 10; scene.refreshHealthBars(); return {bleeding: scene.bossBleeding, hp: g.hp, max: g.maxHp}; })()`);
	console.log(JSON.stringify(info));
	await new Promise((r) => setTimeout(r, 1200));
	console.log(await game.eval(`scene.stage.children.filter(c => typeof c.activeCount === 'number').map(e => ({n: e.activeCount, x: e.x, y: e.y, vis: e.visible}))`).then(JSON.stringify));
	await game.eval('scene.creatures.find(c => c.kind === "goo").hp = 90; scene.refreshHealthBars();');
	await new Promise((r) => setTimeout(r, 1500));
	console.log(await game.eval(`scene.stage.children.filter(c => typeof c.activeCount === 'number').map(e => e.activeCount)`).then(JSON.stringify));
	if (game.consoleErrors().length) throw new Error(game.consoleErrors()[0]);
};
