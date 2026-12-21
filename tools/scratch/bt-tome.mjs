import { writeFileSync } from 'node:fs';
export default async (game) => {
	await game.startGame(); await new Promise(r => setTimeout(r, 2500));
	console.log(await game.eval(`(() => { const s = window.__MWG__.currentScene; s.heroClass = 'cleric'; s.bag.add({ id: 'holyTome', quantity: 1, identified: true, instanceId: 'tome1' }); const r = s.useSpecial(); return JSON.stringify({ cls: s.heroClass, ret: r, hp: s.hero.hp, tome: !!s.bag.find('holyTome') }); })()`));
	await new Promise(r => setTimeout(r, 600));
	writeFileSync('tools/scratch/browser-test/tome-0.png', await game.screenshot());
	console.log('errors', JSON.stringify(game.consoleErrors()));
};
