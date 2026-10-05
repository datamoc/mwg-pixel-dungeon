// Live check for R001 (BruteRage ShieldBuff, kill() enrage backstop, LifeLink in the dispatch):
//   npm run build && node tools/browserTest.mjs --script tools/scratch/r001b-live.mjs
export default async (game) => {
	await game.startGame();
	const result = await game.eval(`
		const s = scene;
		const free = () => {
			const out = [];
			for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) {
				const x = s.hero.x + dx, y = s.hero.y + dy;
				if (s.level.inside(x, y) && s.level.passable(x, y) && !s.creatureAt(x, y) && (dx || dy)) out.push({ x, y });
			}
			return out;
		};
		const cells = free();
		const hit = (c, n, extra) => s.applyCharacterDamage(c, n, Object.assign({ pierceArmor: true, cause: 'foe', skipAura: true }, extra || {}));
		const out = {};
		//1. A fresh Brute killed by a non-melee source enrages (kill() backstop) with a HT/2+4 pool and hp pinned at 1.
		const brute = s.spawnMonster('brute', cells[0]);
		brute.hp = brute.maxHp;
		hit(brute, 500);
		out.enrage = { alive: s.creatures.includes(brute), hp: brute.hp, shield: brute.rageShield, hasRaged: brute.hasRaged, raged: brute.raged };
		//2. The pool absorbs ahead of hp.
		hit(brute, 10);
		out.afterHit = { hp: brute.hp, shield: brute.rageShield, alive: s.creatures.includes(brute) };
		//3. Exactly emptying the pool kills (Brute.isAlive() false at 0 shielding), with hasRaged blocking a second rage.
		hit(brute, brute.rageShield);
		out.emptied = { alive: s.creatures.includes(brute), shield: brute.rageShield ?? null };
		//4. ArmoredBrute: HT/2+1.
		const armored = s.spawnMonster('armoredBrute', cells[1]);
		hit(armored, 900);
		out.armored = { alive: s.creatures.includes(armored), hp: armored.hp, shield: armored.rageShield, maxHp: armored.maxHp, ticks: armored.armoredRageTicks };
		//5. Overkill past the pool kills outright.
		hit(armored, armored.rageShield + 5);
		out.armoredOver = { alive: s.creatures.includes(armored) };
		//6. A second Brute: the monster-turn decay (4 per turn) through the real turn code.
		const b2 = s.spawnMonster('brute', cells[2]);
		hit(b2, 900);
		const shieldBefore = b2.rageShield;
		s.takeMonsterTurn(b2);
		out.decay = { before: shieldBefore, after: b2.rageShield, alive: s.creatures.includes(b2) };
		//7. LifeLink in the dispatch: a bomb-style hit on a linked add splits onto the King; damage to the King splits onto subjects.
		const king = s.spawnMonster('king', cells[3]);
		const add1 = s.spawnMonster('rat', cells[4]);
		const add2 = s.spawnMonster('rat', cells[5]);
		for (const m of [king, add1, add2]) { m.hp = 100; m.maxHp = 100; }
		king.kingPhase = 1;
		s.kingLinkedAdds.add(add1); s.kingLinkedAdds.add(add2);
		const k0 = king.hp;
		hit(add1, 10);
		out.subjectHit = { add1: add1.hp, king: king.hp, lost: k0 - king.hp };
		const a1 = add1.hp, a2 = add2.hp, k1 = king.hp;
		hit(king, 9);
		out.kingHit = { king: k1 - king.hp, add1: a1 - add1.hp, add2: a2 - add2.hp };
		return out;
	`);
	console.log(JSON.stringify(result, null, 1));
	const errs = game.consoleErrors();
	if (errs.length) throw new Error(`console errors: ${errs[0]}`);
};
