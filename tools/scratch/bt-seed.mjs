import { writeFileSync } from 'node:fs';
export default async (game) => {
	await game.startGame(); await new Promise(r => setTimeout(r, 2500));
	await game.eval(`(() => { const s = window.__MWG__.currentScene; s.badges.increment('amulet'); s.meta.save('meta', s.badges.toJSON()); return 1; })()`);
	await game.eval(`(() => { setTimeout(() => location.reload(), 50); return 1; })()`);
	await new Promise(r => setTimeout(r, 6000));
	await game.tapText("entrer dans le donjon|enter the dungeon|enter dungeon", { timeout: 30000 });
	await new Promise(r => setTimeout(r, 1500));
	await game.tapText('graine|seed', { timeout: 15000 });
	await new Promise(r => setTimeout(r, 800));
	//P37: the custom-seed prompt is a canvas window over mwg's TextModel - no DOM field anywhere
	const domField = await game.eval(`document.querySelector('input, textarea, button') !== null ? 1 : 0`);
	if (domField) throw new Error('the custom-seed prompt still renders DOM form elements');
	writeFileSync('tools/scratch/browser-test/seed-prompt.png', await game.screenshot());
	//type through real keydown events: core.Input's onText feeds the TextModel, Enter confirms it
	await game.eval(`(() => { for (const ch of 'abc-def-ghi') window.dispatchEvent(new KeyboardEvent('keydown', { key: ch, bubbles: true })); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true })); return 1; })()`);
	await new Promise(r => setTimeout(r, 600));
	writeFileSync('tools/scratch/browser-test/seed-set.png', await game.screenshot());
	await game.tapText('^commencer$|^start$', { timeout: 15000 });
	await new Promise(r => setTimeout(r, 3500));
	const result = JSON.parse(await game.eval(`JSON.stringify(window.__MWG__.currentScene ? { label: window.__MWG__.currentScene.runSeedLabel, seeded: window.__MWG__.currentScene.seededRun, seed: String(window.__MWG__.currentScene.runSeedLong) } : {})`));
	console.log('seed result:', JSON.stringify(result));
	if (!result.seeded || !/abc-def-ghi/i.test(String(result.label ?? ''))) throw new Error('the typed seed did not reach the run: ' + JSON.stringify(result));
	console.log('errors', JSON.stringify(game.consoleErrors()));
};
