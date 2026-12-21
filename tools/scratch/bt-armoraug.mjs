import { writeFileSync } from 'node:fs';
export default async (game) => {
	await game.startGame(); await new Promise(r => setTimeout(r, 2500));
	const stat = `(() => { const s = window.__MWG__.currentScene; return { eva: s.hero.evasion, armor: s.hero.armor, aug: s.armorAugment, lvl: s.armorLevel, tier: s.armorTier }; })()`;
	const before = await game.eval(`JSON.stringify(${stat})`);
	await game.eval(`(() => { const s = window.__MWG__.currentScene; s.armorLevel = 2; s.syncHeroFromStats(); return 1; })()`);
	const lvl2 = await game.eval(`JSON.stringify(${stat})`);
	await game.eval(`(() => { const s = window.__MWG__.currentScene; s.augmentChoiceOpen = true; s.talentOpen = true; s.refreshTalentPanel(); return 1; })()`);
	await new Promise(r => setTimeout(r, 500));
	writeFileSync('tools/scratch/browser-test/armoraug-panel.png', await game.screenshot());
	await game.eval(`(() => { const s = window.__MWG__.currentScene; s.chooseAugment('evasion'); return 1; })()`);
	const eva = await game.eval(`JSON.stringify(${stat})`);
	await game.eval(`(() => { const s = window.__MWG__.currentScene; s.augmentChoiceOpen = true; s.chooseAugment('defense'); return 1; })()`);
	const def = await game.eval(`JSON.stringify(${stat})`);
	await game.eval(`(() => { const s = window.__MWG__.currentScene; s.augmentChoiceOpen = true; s.chooseAugment('none'); return 1; })()`);
	const none = await game.eval(`JSON.stringify(${stat})`);
	console.log(before, lvl2, eva, def, none, '\nerrors', JSON.stringify(game.consoleErrors()));
};
