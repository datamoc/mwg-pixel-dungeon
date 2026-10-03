// Live check: Combined Lethality executes through the runtime-dispatched executeDecision (BACKLOG B6/B7).
export default async (game) => {
	await game.startGame();
	const r = await game.eval(`
		const s = window.__MWG__.currentScene; const h = s.hero;
		const at = [[1,0],[0,1],[-1,0],[0,-1]].map(([dx,dy]) => ({ x: h.x+dx, y: h.y+dy })).find((c) => s.level.passable(c.x, c.y) && !s.creatureAt(c.x, c.y));
		const rat = s.spawnMonster('rat', at); rat.sleeping = false; rat.maxHp = 100; rat.hp = 35;
		s.talentRanks = { ...(s.talentRanks ?? {}), combined_lethality: 3 };
		s.clAbilityTurns = 5; s.clAbilityWeaponClass = 'someOtherWeapon'; s.clAbilityWeaponInstanceId = 'zzz-other';
		s.weaponId = 'sword'; s.weaponInstanceId = 'inst-sword'; let hit = false;
		for (let i = 0; i < 12 && !hit && rat.hp > 0; i++) { s.clAbilityTurns = 5; s.clAbilityWeaponClass = 'someOtherWeapon'; s.clAbilityWeaponInstanceId = 'zzz-other'; const hp = rat.hp; s.attack(h, rat); hit = rat.hp < hp || rat.hp <= 0; }
		return { hit, ratHp: rat.hp, trackerCleared: s.clAbilityTurns === 0 };
	`);
	console.log(JSON.stringify(r));
	if (game.consoleErrors().length) throw new Error(game.consoleErrors()[0]);
};
