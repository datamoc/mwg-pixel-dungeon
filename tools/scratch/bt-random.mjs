import { writeFileSync } from 'node:fs';
export default async (game) => {
	// unlock a second class so the Randomize button shows
	await game.startGame(); await new Promise(r => setTimeout(r, 2500));
	await game.eval(`(() => { const s = window.__MWG__.currentScene; s.badges.increment('amulet'); for (const id of ['boss_king','boss_goo','boss_tengu','boss_dm300']) s.badges.increment(id === 'boss_king' ? 'boss_king' : id); s.meta.save('meta', s.badges.toJSON()); setTimeout(() => location.reload(), 50); return 1; })()`);
	await new Promise(r => setTimeout(r, 6000));
	await game.tapText("entrer dans le donjon|enter the dungeon|enter dungeon", { timeout: 30000 });
	await new Promise(r => setTimeout(r, 1500));
	const vis = await game.eval(`(() => { return 1; })()`);
	writeFileSync('tools/scratch/browser-test/random-select.png', await game.screenshot());
	try { await game.tapText('^al.atoire$|^randomize$|hasard', { timeout: 5000 }); } catch (e) { console.log('no randomize button'); }
	await new Promise(r => setTimeout(r, 800));
	writeFileSync('tools/scratch/browser-test/random-picked.png', await game.screenshot());
	await game.tapText('^commencer$|^start$', { timeout: 15000 });
	await new Promise(r => setTimeout(r, 3500));
	console.log(await game.eval(`(() => { const s = window.__MWG__.currentScene; return JSON.stringify({ cls: s.heroClass, q: s.qualifiedForRandomVictory }); })()`));
	console.log('errors', JSON.stringify(game.consoleErrors()));
};
