export default async (game) => {
	await game.startGame();
	await game.eval('scene.runSeedLong = 4n; scene.depth = 3; scene.enterLevel()');
	await new Promise((resolve) => setTimeout(resolve, 2800));
	const state = await game.eval(`({
		depth: scene.depth,
		queuedCatalyst: scene.portedPaint.itemsToSpawn.some(k => k.toLowerCase() === 'trinketcatalyst'),
		paintedCatalystPrize: scene.portedPaint.groundItems.some(i => i.kind.toLowerCase().includes('trinketcatalyst')),
		liveCatalyst: scene.groundItems.some(i => i.item?.id === 'trinketCatalyst'),
	})`);
	console.log(`[${game.browser}] R120 live floor: ${JSON.stringify(state)}`);
	if (state.depth !== 3 || state.queuedCatalyst || !state.paintedCatalystPrize || !state.liveCatalyst) {
		throw new Error(`expected seed 4 depth 3 room to claim and spawn its catalyst: ${JSON.stringify(state)}`);
	}
	await game.screenshot('C:/Users/miche/dev/mwg-pixel-dungeon/tools/scratch/browser-test/r120-catalyst.png');
	const errors = game.consoleErrors();
	if (errors.length) throw new Error(`console errors: ${errors.join(' | ')}`);
};
