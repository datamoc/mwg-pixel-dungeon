export default async (game) => {
	await game.startGame(); await new Promise(r => setTimeout(r, 3000));
	const shot = async (name) => { await new Promise(r => setTimeout(r, 400)); await game.screenshot(`tools/scratch/browser-test/r125c2-hero-${name}.png`); };
	await game.eval(`(() => { scene.hero.buffs.burning = 3; scene.hero.buffs.poison = 5; scene.showHeroWindow(); return 1; })()`);
	await shot('stats');
	await game.tap(0.507, 0.30); await shot('talents');
	await game.tap(0.572, 0.30); await shot('buffs'); await game.tap(0.45, 0.345); await shot('buffinfo');
	console.log(JSON.stringify(game.consoleErrors()));
};
