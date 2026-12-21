import { writeFileSync } from 'node:fs';
export default async (game) => {
	await game.startGame(); await new Promise(r => setTimeout(r, 2500));
	console.log(await game.eval(`(() => { const s = window.__MWG__.currentScene; const out = {};
		s.qualifiedForRandomVictory = true;
		s.subclassChoiceOpen = true; const opts = ['berserker','gladiator']; s.chooseSubclass('berserker', true); out.afterRandomSub = s.qualifiedForRandomVictory; out.sub = s.subclass();
		s.talentPoints[0] = 2; s.talentOpen = true; s.refreshTalentPanel?.();
		s.awardBadge('victory_random'); out.badge = s.badges.unlocked('victory_random');
		s.subclassChoiceOpen = true; s.advancement.choose?.call; 
		return JSON.stringify(out); })()`));
	await game.eval(`(() => { const s = window.__MWG__.currentScene; s.subclassChoiceOpen = true; s.talentOpen = true; s.refreshTalentPanel(); return 1; })()`);
	await new Promise(r => setTimeout(r, 500));
	writeFileSync('tools/scratch/browser-test/random-panel.png', await game.screenshot());
	console.log('errors', JSON.stringify(game.consoleErrors()));
};
