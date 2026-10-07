export default async (game) => {
	await game.startGame();
	const wait = (ms) => new Promise((r) => setTimeout(r, ms));
	await game.eval("window.__MWG__.currentScene.flashForGuidePage('Surprise_Attacks')");
	await wait(400);
	await game.screenshot('tools/scratch/bt-out/guide-flash.png');
	console.log('flash', await game.eval('window.__MWG__.currentScene.dungeonHud.flashingPage'));
	await game.eval('window.__MWG__.currentScene.openJournal()');
	await wait(300);
	await game.screenshot('tools/scratch/bt-out/guide-story.png');
	console.log('flash after', await game.eval('window.__MWG__.currentScene.dungeonHud.flashingPage'));
	await game.eval('window.__MWG__.currentScene.openJournal()');
	await wait(300);
	await game.screenshot('tools/scratch/bt-out/guide-journal.png');
	console.log('errors', JSON.stringify(game.consoleErrors()));
};
