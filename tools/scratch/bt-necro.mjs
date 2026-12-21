export default async (game) => {
	await game.startGame(); await new Promise(r => setTimeout(r, 2500));
	console.log(await game.eval(`(() => { const s = window.__MWG__.currentScene;
		const cells = []; for (let dy=-4;dy<=4;dy++) for (let dx=-4;dx<=4;dx++) { const x=s.hero.x+dx,y=s.hero.y+dy; if ((dx||dy) && s.level.inside(x,y) && s.level.passable(x,y) && !s.creatureAt(x,y)) cells.push({x,y,d:Math.hypot(dx,dy)}); }
		cells.sort((a,b)=>a.d-b.d); const spot = cells.find(c => c.d >= 3) ?? cells[cells.length-1];
		const n = s.spawnMonster('necromancer', spot, false); n.sleeping = false; n.seesHero = true;
		const before = s.creatures.filter(c => c.kind === 'necroSkeleton').length;
		s.pendingMonsterTurnCost = null; s.summonSkeleton(n);
		const a = { summoning: n.necroSummoning, pos: n.necroSummoningPos, skel: s.creatures.filter(c => c.kind === 'necroSkeleton').length - before, cost: s.pendingMonsterTurnCost };
		s.pendingMonsterTurnCost = null; s.summonSkeleton(n);
		const b = { summoning: n.necroSummoning, skel: s.creatures.filter(c => c.kind === 'necroSkeleton').length - before, cost: s.pendingMonsterTurnCost, at: n.skeleton ? {x: n.skeleton.x, y: n.skeleton.y} : null };
		return JSON.stringify({ a, b }); })()`));
	console.log('errors', JSON.stringify(game.consoleErrors()));
};
