// Living Earth EarthParticle burst probe: node tools/browserTest.mjs --script tools/scratch/bt-earth-particles.mjs
// Checks the three scene seams added for ROADMAP R037's last residual:
//   A) victim BURST (WandOfLivingEarth.java:127,173)
//   B) guardian ATTRACT when the bolt lands on the guardian (`:107`)
//   C) hero ATTRACT when the guardian reforms (`:472`)
export default async (game) => {
	await game.startGame();
	await new Promise((r) => setTimeout(r, 4000));

	const probe = await game.eval(`(()=>{
		const s = scene;
		const h = s.hero;
		const spotNear = () => {
			for (let d = 1; d < 6; d++)
				for (const [dx, dy] of [[d,0],[-d,0],[0,d],[0,-d]]) {
					const p = { x: h.x + dx, y: h.y + dy };
					if (s.level.passable(p.x, p.y) && !s.creatureAt(p.x, p.y)) return p;
				}
			return null;
		};
		const out = {};

		// A) plain hit -> outward BURST on the victim
		const victim = s.spawnMonster('rat', spotNear());
		const a0 = s.effectBursts.length;
		out.A = { ok: s.fireWandShot('livingEarth', 3, victim, 1), delta: s.effectBursts.length - a0 };

		// B) bolt lands on the guardian -> ATTRACT gather on it
		s.livingEarthWandLevel = 3;
		s.livingEarthArmor = 20;
		s.maybeSummonEarthGuardian(spotNear());
		const g = s.creatures.find((c) => c.allyKind === 'earthGuardian');
		out.B0 = { guardian: !!g };
		if (g) {
			g.hp = g.maxHp - 1;
			const b0 = s.effectBursts.length;
			s.fireWandShot('livingEarth', 3, g, 1);
			out.B = { delta: s.effectBursts.length - b0, healed: g.hp > 0 };
		}

		// C) no visible hostile -> reform banks armor and gathers at the hero
		if (g) {
			for (const c of s.creatures) if (c !== g && c !== h) c.isAlly = true;
			const c0 = s.effectBursts.length;
			s.takeEarthGuardianTurn(g);
			out.C = { delta: s.effectBursts.length - c0, guardianGone: !s.creatures.includes(g) };
		}
		return JSON.stringify(out);
	})()`);
	console.log(`[${game.browser}] earth particles ${probe}`);
	await new Promise((r) => setTimeout(r, 120));
	await game.screenshot('earth-particles');
	if (game.consoleErrors().length) throw new Error(`console errors: ${game.consoleErrors()[0]}`);
};
