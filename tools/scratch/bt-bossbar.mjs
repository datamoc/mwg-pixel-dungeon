import { writeFileSync } from 'node:fs';
export default async (game) => {
	await game.startGame(); await new Promise(r => setTimeout(r, 2500));
	console.log(await game.eval(`(() => { const s = window.__MWG__.currentScene;
		s.depth = 5; s.enterLevel(); const boss = s.creatures.find(c => c.kind === 'goo') ?? s.creatures.find(c => !c.isHero);
		if (!boss) return 'no boss'; boss.kingShield = 30; boss.hp = Math.floor(boss.maxHp * 0.6); s.refreshHealthBars(); return JSON.stringify({ kind: boss.kind, hp: boss.hp, max: boss.maxHp, label: s.bossNameLabel.text, shield: s.bossShieldBar.visible }); })()`));
	await new Promise(r => setTimeout(r, 3500)); await game.eval('window.__MWG__.currentScene.refreshHealthBars()');
	writeFileSync('tools/scratch/browser-test/bossbar.png', await game.screenshot());
	console.log('errors', JSON.stringify(game.consoleErrors()));
};
