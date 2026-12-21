import { writeFileSync } from 'node:fs';
export default async (game) => {
	await game.startGame(); await new Promise(r => setTimeout(r, 2500));
	console.log(await game.eval(`(() => { const s = window.__MWG__.currentScene; s.depth = 5; s.enterLevel(); return 1; })()`));
	await new Promise(r => setTimeout(r, 3500));
	console.log(await game.eval(`(() => { const s = window.__MWG__.currentScene; s.refreshHealthBars(); s.bossHealthBar.emit('pointerdown'); return JSON.stringify({ boss: s.currentBoss?.kind, seen: localStorage.getItem('spd-bestiary') !== null }); })()`));
	await new Promise(r => setTimeout(r, 500));
	writeFileSync('tools/scratch/browser-test/bossinfo.png', await game.screenshot());
	console.log('errors', JSON.stringify(game.consoleErrors()));
};
