// Click-to-move must walk around a chasm for a floor target, and cross it for a chasm target.
export default async (game) => {
	await game.startGame();
	console.log(JSON.stringify(await game.eval(`(() => {
		const s = scene, h = s.hero, lv = s.level;
		for (const d of [1, -1, 0]) for (const e of [1, -1]) {
			const horiz = d !== 0; const step = (i, o = 0) => horiz ? [h.x + d*i, h.y + o] : [h.x + o, h.y + e*i];
			if (![1,2,3].every(i => lv.passable(...step(i))) || ![1,2,3].every(i => lv.passable(...step(i, e)))) continue;
			const gap = new Set([step(2).join(',')]);
			s.isChasmCell = (x, y) => gap.has(x + ',' + y);
			const to = { x: step(3)[0], y: step(3)[1] }, from = { x: h.x, y: h.y };
			const walk = s.pathfinder.find(from, to, { blocked: s.travelBlocked(to) }).map(p => p.x+','+p.y);
			const jump = s.pathfinder.find(from, { x: step(2)[0], y: step(2)[1] }, { blocked: s.travelBlocked({ x: step(2)[0], y: step(2)[1] }) }).map(p => p.x+','+p.y);
			return { gap: [...gap], walk, crossesGap: walk.includes([...gap][0]), jump };
		}
		return 'no open corridor found';
	})()`)));
};
