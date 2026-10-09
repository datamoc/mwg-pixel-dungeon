// The Warrior starts with 3 stones on quickslot 1 (counter shown); tapping it opens the throw aim.
export default async (game) => {
	await game.startGame();
	await new Promise(r => setTimeout(r, 2500));
	console.log(JSON.stringify(await game.eval(`(() => { const s = scene; return { ammo: s.ammo, states: s.quickslotStates().slice(0, 1) }; })()`)));
	await game.screenshot('tools/scratch/browser-test/warrior-stones.png');
	console.log(JSON.stringify(await game.eval(`(() => { const s = scene; s.useQuickslot(0); return { aiming: !!s.aiming, ammo: s.ammo, errors: 0 }; })()`)));
	if (game.consoleErrors().length) throw new Error(game.consoleErrors()[0]);
};
