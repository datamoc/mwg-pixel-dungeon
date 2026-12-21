import { writeFileSync } from 'node:fs';
export default async (game) => {
	await game.startGame(); await new Promise(r => setTimeout(r, 2500));
	await game.eval(`(() => { const s = window.__MWG__.currentScene; s.subclassChoiceOpen = true; s.chooseSubclass('berserker'); s.subclassChoiceOpen = false; s.rageState.power = 1; s.rageSync(); s.hero.hp = Math.floor(s.hero.maxHp/2); s.refresh?.(); return 1; })()`);
	await new Promise(r => setTimeout(r, 800));
	writeFileSync('tools/scratch/browser-test/berserk-live.png', await game.screenshot());
	console.log(await game.eval(`(() => { const s = window.__MWG__.currentScene; return JSON.stringify({sub: s.subclass(), buffs: s.hero.buffs, btn: s.actionBar?.berserkButton?.visible}); })()`));
	console.log('errors', JSON.stringify(game.consoleErrors()));
};
