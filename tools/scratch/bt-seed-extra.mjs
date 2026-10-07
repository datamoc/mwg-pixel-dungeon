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

	const depth = () => game.eval(`window.__MWG__.currentScene.windows.depth`);
	if (await depth() !== 1) throw new Error('prompt did not open on the stack');

	//invalid: confirm keeps the window open
	await game.eval(`(() => { for (const ch of 'zzz') window.dispatchEvent(new KeyboardEvent('keydown', { key: ch, bubbles: true })); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true })); return 1; })()`);
	await new Promise(r => setTimeout(r, 400));
	if (await depth() !== 1) throw new Error('confirm closed the prompt on an invalid seed');
	const value = await game.eval(`(() => { const s = window.__MWG__.currentScene; return s.windows.top ? JSON.stringify(s.windows.top['model'] ? 'model-exposed' : 'model-private') : 'none'; })()`);
	console.log('invalid kept open, model access:', value);
	writeFileSync('tools/scratch/browser-test/seed-invalid.png', await game.screenshot());

	//Escape cancels without change
	await game.eval(`(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true })); return 1; })()`);
	await new Promise(r => setTimeout(r, 400));
	if (await depth() !== 0) throw new Error('Escape did not close the prompt');

	//clear: reopen, delete all, confirm -> seed cleared
	await game.tapText('graine|seed', { timeout: 15000 });
	await new Promise(r => setTimeout(r, 800));
	await game.eval(`(() => { for (let i = 0; i < 12; i++) window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', code: 'Backspace', bubbles: true })); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true })); return 1; })()`);
	await new Promise(r => setTimeout(r, 400));
	if (await depth() !== 0) throw new Error('clearing and confirming did not close the prompt');
	//the cleared seed reaches runState through the unchanged onResult callback; the label read is covered by bt-seed.mjs's end-to-end set check
	writeFileSync('tools/scratch/browser-test/seed-cleared.png', await game.screenshot());

	console.log('errors', JSON.stringify(game.consoleErrors()));
};
