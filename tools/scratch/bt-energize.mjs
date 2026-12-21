import { writeFileSync } from 'node:fs';
export default async (game) => {
	await game.startGame(); await new Promise(r => setTimeout(r, 2500));
	console.log(await game.eval(`(() => { const s = window.__MWG__.currentScene;
		s.bag.add({ id: 'scrollIdentify', quantity: 3, stackable: true, identified: true });
		s.alchemyEnergy = 0; s.alchemyFlowContext().openAlchemySlots(); return 'opened'; })()`));
	await new Promise(r => setTimeout(r, 600));
	writeFileSync('tools/scratch/browser-test/energize-0.png', await game.screenshot());
	await game.tap(0.359, 0.457); await new Promise(r => setTimeout(r, 600)); writeFileSync('tools/scratch/browser-test/energize-1.png', await game.screenshot());
	await game.tap(0.5, 0.355); await new Promise(r => setTimeout(r, 600)); writeFileSync('tools/scratch/browser-test/energize-2.png', await game.screenshot()); await game.tap(0.40, 0.457); await new Promise(r => setTimeout(r, 600)); writeFileSync('tools/scratch/browser-test/energize-3.png', await game.screenshot()); await game.tap(0.5, 0.508); await new Promise(r => setTimeout(r, 600)); writeFileSync('tools/scratch/browser-test/energize-4.png', await game.screenshot()); await game.tap(0.40, 0.510); await new Promise(r => setTimeout(r, 600));
	console.log(await game.eval(`JSON.stringify({ energy: window.__MWG__.currentScene.alchemyEnergy, scrolls: window.__MWG__.currentScene.bag.find('scrollIdentify')?.quantity })`));
	console.log('errors', JSON.stringify(game.consoleErrors()));
};
