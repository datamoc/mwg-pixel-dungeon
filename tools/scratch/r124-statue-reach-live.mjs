// Live check: the extracted statue reach rule answers on the live level (ROADMAP R124, row
// coverage/rows-architecture-mwg-and-simulation.md). Drives the scene's own turn entry
// (`takeStatueTurn`, the exact method dungeonScene dispatches for statue/armoredStatue) with a
// real spawned statue, the real hero and the real `traceRayToTarget` ray:
//   A reach 2, clear line, distance 2  -> can reach, the turn attacks (hero hp drops)
//   B reach 2, distance 3              -> out of reach, the turn does not attack
//   B2 no reach, distance 2            -> reach <= 1 refuses without tracing
//   C no reach, adjacent               -> the adjacency half attacks anyway
//   D reach 2, distance 2, rat on line -> the straight ray truncates at the blocker, no attack
//     (the rowed Simplified reduction: Java's PathFinder distance map bends around it instead)
export default async (game) => {
	await game.startGame();
	const r = await game.eval(`
		const s = window.__MWG__.currentScene; const h = s.hero;
		h.maxHp = h.hp = 500;
		const pass = (x, y) => s.level.inside(x, y) && s.level.passable(x, y);
		let dir = null;
		for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]) {
			if ([1,2,3].every(d => pass(h.x+dx*d, h.y+dy*d) && !s.creatureAt(h.x+dx*d, h.y+dy*d))) { dir = [dx, dy]; break; }
		}
		if (!dir) return { error: 'no clear 3-cell run from the hero' };
		const [dx, dy] = dir;
		const cell = d => ({ x: h.x + dx*d, y: h.y + dy*d });
		const statue = s.spawnMonster('statue', cell(2));
		statue.sleeping = false; statue.accuracy = 1000;
		const out = { dir: [dx, dy] };
		// A: reach 2, clear line at distance 2
		statue.reach = 2; statue.x = cell(2).x; statue.y = cell(2).y;
		out.A_canReach = s['statueCanReach'](statue);
		const hp0 = h.hp;
		out.A_turn = s['takeStatueTurn'](statue);
		out.A_hpDrop = hp0 - h.hp;
		// B: reach 2, distance 3
		statue.x = cell(3).x; statue.y = cell(3).y;
		out.B_canReach = s['statueCanReach'](statue);
		const hp1 = h.hp;
		out.B_turn = s['takeStatueTurn'](statue);
		out.B_hpDrop = hp1 - h.hp;
		// B2: no reach at distance 2
		statue.reach = undefined; statue.x = cell(2).x; statue.y = cell(2).y;
		out.B2_canReach = s['statueCanReach'](statue);
		// C: adjacent, no reach
		statue.x = cell(1).x; statue.y = cell(1).y;
		out.C_canReach = s['statueCanReach'](statue);
		const hp2 = h.hp;
		out.C_turn = s['takeStatueTurn'](statue);
		out.C_hpDrop = hp2 - h.hp;
		// D: reach 2 at distance 2 with a rat holding the line
		statue.reach = 2; statue.x = cell(2).x; statue.y = cell(2).y;
		const rat = s.spawnMonster('rat', cell(1)); rat.sleeping = true;
		out.D_canReach = s['statueCanReach'](statue);
		const hp3 = h.hp;
		out.D_turn = s['takeStatueTurn'](statue);
		out.D_hpDrop = hp3 - h.hp;
		return out;
	`);
	console.log(JSON.stringify(r));
	const want = {
		A_canReach: true, A_turn: true,
		B_canReach: false, B_turn: false, B_hpDrop: 0,
		B2_canReach: false,
		C_canReach: true, C_turn: true,
		D_canReach: false, D_turn: false, D_hpDrop: 0,
	};
	if (r.error) throw new Error(r.error);
	for (const [k, v] of Object.entries(want)) {
		if (r[k] !== v) throw new Error(`${k}: expected ${v}, got ${JSON.stringify(r[k])}`);
	}
	if (!(r.A_hpDrop > 0 && r.C_hpDrop > 0)) throw new Error(`attacks did not land: A=${r.A_hpDrop} C=${r.C_hpDrop}`);
	// let the floor-name banner fade so the screenshot shows the actual scene
	await new Promise((resolve) => setTimeout(resolve, 3000));
	const at = await game.eval(`({ depth: scene.depth, hero: { x: scene.hero.x, y: scene.hero.y }, statues: scene.creatures.filter((c) => c.kind === 'statue' || c.kind === 'rat').map((c) => ({ kind: c.kind, x: c.x, y: c.y, hp: c.hp, sleeping: c.sleeping })) })`);
	console.log(JSON.stringify(at));
	await game.screenshot('statue-reach.png');
	if (game.consoleErrors().length) throw new Error(game.consoleErrors()[0]);
	console.log('statue reach live: all cases hold');
};
