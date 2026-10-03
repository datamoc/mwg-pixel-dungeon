// Live check for BACKLOG B7: a real hero melee hit spends the one-shot talent trackers through the extracted chain.
export default async (game) => {
	await game.startGame();
	const r = await game.eval(`
		const s = window.__MWG__.currentScene; const out = {};
		const rat = s.spawnMonster('rat', (() => { const h = s.hero; return [[1,0],[0,1],[-1,0],[0,-1]].map(([dx,dy]) => ({ x: h.x+dx, y: h.y+dy })).find((c) => s.level.passable(c.x, c.y) && !s.creatureAt(c.x, c.y)); })());
		rat.maxHp = rat.hp = 500; rat.sleeping = false;
		s.talentRanks = { ...(s.talentRanks ?? {}), patient_strike: 2, deadly_followup: 2 };
		s.patientStrikeReady = true; s.followupTarget = rat; s.followupDamage = 3; s.deadlyFollowupTarget = rat;
		s.physicalBonusAttacks = 1; s.physicalBonusDamage = 2;
		const hpBefore = rat.hp; let landed = false;
		for (let i = 0; i < 12 && !landed; i++) { s.patientStrikeReady = true; s.followupTarget = rat; s.followupDamage = 3; s.deadlyFollowupTarget = rat; s.physicalBonusAttacks = 1; s.attack(s.hero, rat); landed = rat.hp < hpBefore; }
		out.landed = landed; out.damage = hpBefore - rat.hp;
		out.spent = { patient: s.patientStrikeReady, followup: s.followupTarget === null, followupDamage: s.followupDamage, deadly: s.deadlyFollowupTarget === null, physical: s.physicalBonusAttacks };
		return out;
	`);
	console.log(JSON.stringify(r));
	if (game.consoleErrors().length) throw new Error(game.consoleErrors()[0]);
};
