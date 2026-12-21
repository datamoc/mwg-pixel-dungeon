import { writeFileSync } from 'node:fs';
export default async (game) => {
	await game.startGame(); await new Promise(r => setTimeout(r, 2500));
	console.log(await game.eval(`(() => { const s = window.__MWG__.currentScene;
		const p = [1,2,-1,-2].map(d => ({x: s.hero.x + d, y: s.hero.y})).find(c => s.level.passable(c.x, c.y) && !s.creatureAt(c.x, c.y));
		const m = s.spawnMonster('rat', p, false); m.hp = 1; s.kill(m, 'foe');
		const c = s.level.index(s.hero.x, s.hero.y); s.trapKinds.set(c, 'weakening'); s.spentTrapCells.delete(c); s.triggerTrapAt(s.hero.x, s.hero.y);
		s.openJournal(); return 'ok'; })()`));
	await new Promise(r => setTimeout(r, 600));
	await game.tap(0.651, 0.548); await new Promise(r => setTimeout(r, 500));
	writeFileSync('tools/scratch/browser-test/bestiary-0.png', await game.screenshot());
	console.log('errors', JSON.stringify(game.consoleErrors()));
};
