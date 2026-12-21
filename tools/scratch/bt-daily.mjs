import { writeFileSync } from 'node:fs';
const toClass = async (game) => {
	await game.tapText("entrer dans le donjon|enter the dungeon|enter dungeon", { timeout: 30000 });
	await new Promise(r => setTimeout(r, 1500));
};
export default async (game) => {
	await game.startGame(); await new Promise(r => setTimeout(r, 2500));
	await game.eval(`(() => { localStorage.removeItem('spd-on-mwg.lastDaily'); const s = window.__MWG__.currentScene; s.badges.increment('amulet'); s.meta.save('meta', s.badges.toJSON()); setTimeout(() => location.reload(), 50); return 1; })()`);
	await new Promise(r => setTimeout(r, 6000));
	await toClass(game);
	await game.tapText('journali|daily', { timeout: 15000 });
	await new Promise(r => setTimeout(r, 800));
	writeFileSync('tools/scratch/browser-test/daily-confirm.png', await game.screenshot());
	await game.tapText('^oui$|^yes$', { timeout: 10000 });
	await new Promise(r => setTimeout(r, 3500));
	console.log(await game.eval(`(() => { const s = window.__MWG__.currentScene; return JSON.stringify({ label: s.runSeedLabel, seeded: s.seededRun, seed: String(s.runSeedLong), last: localStorage.getItem('spd-on-mwg.lastDaily') }); })()`));
	// second attempt: replay
	await game.eval(`(() => { setTimeout(() => location.reload(), 50); return 1; })()`);
	await new Promise(r => setTimeout(r, 6000));
	await toClass(game);
	writeFileSync('tools/scratch/browser-test/daily-spent.png', await game.screenshot());
	console.log('errors', JSON.stringify(game.consoleErrors()));
};
