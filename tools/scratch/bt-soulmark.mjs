export default async (game) => {
	await game.startGame(); await new Promise(r => setTimeout(r, 2500));
	console.log(await game.eval(`(() => { const s = window.__MWG__.currentScene;
		s.talentRanks.soul_eater = 3; s.talentRanks.soul_siphon = 3; s.talentRanks.necromancers_minions = 3;
		const at = (dx) => ({ x: s.hero.x + dx, y: s.hero.y });
		const res = { heal: null, wraiths: 0, trials: 200 };
		// heal/hunger
		let p = [1,2,-1,-2,3].map(at).find(c => s.level.passable(c.x, c.y) && !s.creatureAt(c.x, c.y));
		const m = s.spawnMonster('rat', p, false); m.buffs.soulmark = 10; m.hp = m.maxHp = 40;
		s.hero.hp = s.hero.maxHp - 10; s.hunger = 100;
		const hp0 = s.hero.hp, h0 = s.hunger;
		m.hp -= 8; s.presentLandedHit(s.hero, m, false, 'You', 'rat', 8);
		res.heal = { hpGain: s.hero.hp - hp0, hungerDrop: h0 - s.hunger };
		// raise-wraith trials
		for (let i = 0; i < 200; i++) {
			const q = [1,2,-1,-2,3].map(at).find(c => s.level.passable(c.x, c.y) && !s.creatureAt(c.x, c.y)); if (!q) break;
			const v = s.spawnMonster('rat', q, false); v.buffs.soulmark = 10; v.hp = 1; s.kill(v, 'foe');
			for (const c of s.creatures) if (c.kind === 'wraith' && c.isAlly) { res.wraiths++; c.hp = 0; s.destroyAlly?.(c); }
		}
		return JSON.stringify(res); })()`));
	console.log('errors', JSON.stringify(game.consoleErrors()));
};
