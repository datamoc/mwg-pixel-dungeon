// node tools/browserTest.mjs --hero 5 --script tools/scratch/r001-lifelink-live.mjs
export default async (game) => {
	await game.startGame();
	const result = await game.eval(`(() => {
		const s = scene;
		const orig = s.talentRank.bind(s);
		s.talentRank = (id) => (id === 'life_link' ? 2 : orig(id));
		const free = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1]].map(([dx,dy]) => ({ x: s.hero.x + dx, y: s.hero.y + dy })).find((c) => s.level.passable(c.x, c.y) && !s.creatureAt(c.x, c.y));
		const ally = s.spawnLightAlly(free);
		ally.buffs.powerOfMany = 100;
		delete ally.powerOfManyBarrier;
		s.bag.add({ id: 'holyTome', quantity: 1, identified: true }); const tome = s.bag.find('holyTome'); tome.charge = 6; tome.level = 0;
		const out = { tome: !!tome, charge: tome && tome.charge };
		s.resolveLifeLink(tome && tome.instanceId);
		out.heroLink = s.hero.buffs.lifeLink; out.allyLink = ally.buffs.lifeLink; out.allyProt = ally.buffs.lifeLinkSpellBuff;
		const hh = s.hero.hp, ah = ally.hp;
		s.applyCharacterDamage(ally, 10, { pierceArmor: true, cause: 'foe', skipAura: true });
		out.allyLoss = ah - ally.hp; out.heroLoss = hh - s.hero.hp;
		const hh2 = s.hero.hp, ah2 = ally.hp;
		s.applyCharacterDamage(s.hero, 8, { pierceArmor: true, cause: 'foe', skipAura: true });
		out.heroLoss2 = hh2 - s.hero.hp; out.allyLoss2 = ah2 - ally.hp;
		for (let i = 0; i < 12; i++) { s.hero.buffs.lifeLink && (s.hero.buffs.lifeLink = Math.max(0, s.hero.buffs.lifeLink - 1)); }
		out.chargeAfter = tome && tome.charge;
		return out;
	})()`);
	console.log(JSON.stringify(result));
	await game.screenshot('tools/scratch/browser-test/r001-lifelink.png');
	if (game.consoleErrors().length) throw new Error(`console errors: ${game.consoleErrors()[0]}`);
};
