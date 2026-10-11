//Build first, then: node tools/browserTest.mjs --browser both --script tools/verifyMwgCamera.mjs
//P42 camera adoption: exercise the real renderer, tile transform and map picking
//at fractional resolution, including a mid-run QualityScaler-style resolution change.
export default async function verifyMwgCamera(game) {
	await game.startGame();
	await game.waitFor('window.__MWG__.currentScene.awaitingInput && !window.__MWG__.currentScene.interlevel');
	//The live scaler otherwise restores its own ratio every frame. Park it for this
	//probe so each explicit renderer ratio persists long enough to render and inspect.
	await game.eval('mwg.scaler = null; mwg.options.qualityScaling = null');
	for (const resolution of [1.1, 1.25, 1.5, 1.75, 2, 1.375]) {
		const result = await game.eval(`
			mwg.app.renderer.resolution = ${resolution};
			scene.camera.snapTo(scene.hero.x * 16 + 8.25, scene.hero.y * 16 + 8.75);
			await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
			const camera = scene.camera;
			const ratio = mwg.app.renderer.resolution;
			const aligned = value => Math.abs(value - Math.round(value)) < 1e-8;
			const screen = camera.toScreen(scene.hero.x * 16 + 8, scene.hero.y * 16 + 8);
			const world = camera.toWorld(screen.x, screen.y);
			return {
				resolution: ratio, zoom: camera.zoom,
				aligned: aligned(camera.world.x * ratio) && aligned(camera.world.y * ratio) && aligned(16 * camera.zoom * ratio),
				picking: Math.abs(world.x - (scene.hero.x * 16 + 8)) < 1e-8 && Math.abs(world.y - (scene.hero.y * 16 + 8)) < 1e-8,
				heroAlive: scene.hero.hp > 0,
			};
		`);
		if (result.resolution !== resolution || !result.aligned || !result.picking || !result.heroAlive) {
			throw new Error(`camera resolution ${resolution}: ${JSON.stringify(result)}`);
		}
		await game.screenshot(`tools/scratch/browser-test/mwg035-${game.browser}-${resolution}.png`);
		console.log(`PASS [${game.browser}] live camera ${JSON.stringify(result)}`);
	}
	const errors = game.consoleErrors();
	if (errors.length) throw new Error(errors.join('\n'));
}
