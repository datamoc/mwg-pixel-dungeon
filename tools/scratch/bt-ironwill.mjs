import { writeFileSync } from 'node:fs';
export default async (game) => {
	await game.startGame(); await new Promise(r => setTimeout(r, 2500));
	console.log(await game.eval(`(() => { const s = window.__MWG__.currentScene; s.talentRanks.iron_will = 2; s.armorSealed = false; s.heroClass = 'mage'; const hc = s.heroClass; const before = s.sealBarrier.total; s.hero.hp = s.hero.maxHp; s.applyCharacterDamage(s.hero, 11, { cause: 'trap', pierceArmor: true, skipAura: true }); s.refreshPanels?.(); s.refreshStatus?.(); return JSON.stringify({hc, hp: s.hero.hp, maxHp: s.hero.maxHp, before, shield: s.sealBarrier.total, cooldown: s.sealState.cooldown, icon: s.sealIconState(), buffs: s.hero.buffs}); })()`));
	await new Promise(r => setTimeout(r, 800));
	writeFileSync('tools/scratch/browser-test/ironwill-live.png', await game.screenshot());
	console.log('errors', JSON.stringify(game.consoleErrors()));
};
