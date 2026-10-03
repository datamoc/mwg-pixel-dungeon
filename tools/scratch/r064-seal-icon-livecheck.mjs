// Live check for ROADMAP R064: the Warrior seal shield's SEAL_SHIELD status icon (cooldown dim + number, shield number, info window text).
export default async (game) => {
	await game.startGame();
	const settle = async (n) => { await game.screenshot('tools/scratch/browser-test/' + n + '-a.png'); await game.screenshot('tools/scratch/browser-test/' + n + '.png'); };
	const r = await game.eval(`
		scene.armorSealed = true;
		scene.sealState = { cooldown: 100, turnsSinceEnemies: 0, initialShield: 9 };
		const idleIcon = scene.sealIconState();
		scene.refresh();
		const cooling = scene.sealIconState();
		scene.sealBarrier.add?.(6);
		const shielded = scene.sealIconState();
		return { idleIcon, cooling, shielded, barrierTotal: scene.sealBarrier.total };
	`);
	console.log(JSON.stringify(r));
	await settle('r064-seal');
	await game.eval(`scene.showBuffInfo('sealShield'); return true;`);
	await settle('r064-seal-info');
	if (game.consoleErrors().length) throw new Error(game.consoleErrors()[0]);
};
