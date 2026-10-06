// R013: the hero's evasion is Java's rounded defenseSkill and the weapon delay shares heroAttackDelay
export default async (game) => {
	await game.startGame();
	await game.eval(`await new Promise((r) => setTimeout(r, 2000)); return 1;`);
	const out = await game.eval(`
		const res = {};
		res.start = { eva: scene.hero.evasion };
		scene.armorTier = 3; scene.armorLevel = 1; scene.syncHeroFromStats();
		res.mailUnderStr = { str: scene.hero.str, eva: scene.hero.evasion };
		scene.armorAugment = 'evasion'; scene.syncHeroFromStats();
		res.augmented = scene.hero.evasion;
		scene.armorAugment = 'none'; scene.defensiveStanceTurns = 5; scene.syncHeroFromStats();
		res.stance = scene.hero.evasion;
		scene.defensiveStanceTurns = 0;
		scene.weaponSourceClass = 'mace'; scene.weaponTier = 3; scene.weaponAugment = 'speed'; scene.syncHeroFromStats();
		res.cost = scene.getAttackTurnCostMod();
		return res;`);
	console.log(JSON.stringify(out));
	if (game.consoleErrors().length) throw new Error(`console errors: ${game.consoleErrors()[0]}`);
};
