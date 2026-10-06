// Settled-dungeon screenshot: the smoke test's own capture can land on the descend
// curtain that plays right after the level spawns, so this waits it out and shoots
// the level as the player actually sees it, plus the scene facts a curtain would hide.
export default async (game) => {
	await game.startGame();
	await new Promise((r) => setTimeout(r, 2500));
	const state = await game.eval(`({
		hp: scene.hero.hp,
		depth: scene.depth,
		creatures: scene.creatures.length,
		visible: scene.hero.fieldOfView ? scene.hero.fieldOfView.length : null,
	})`);
	console.log(`[${game.browser}] settled state ${JSON.stringify(state)}`);
	await game.screenshot('settled-dungeon.png');
	const errors = game.consoleErrors();
	if (errors.length) throw new Error(`console errors: ${errors[0]}`);
};
