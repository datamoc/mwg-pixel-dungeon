/**
 * Visual half of the 2026-10-09 fix check: land on a floor, stand the hero on the arrival
 * cell, and screenshot the entrance area so the pixels (not just the logic probe) can be read.
 * Run: node tools/browserTest.mjs --script tools/scratch/qp-visual.mjs
 */
export default async (game) => {
	await game.startGame();
	await new Promise((r) => setTimeout(r, 500));
	// A mid-run floor (depth 12 is where the 2026-10-09 traces put leaked keys/gold).
	await game.eval(`(() => { const s = window.__MWG__.currentScene; s.depth = 12; s.deepestDepth = Math.max(s.deepestDepth, 12); s.enterLevel(); return s.depth; })()`);
	await new Promise((r) => setTimeout(r, 2500));
	const info = await game.eval(`(() => {
		const s = window.__MWG__.currentScene;
		const rooms = Array.isArray(s.level.rooms) ? s.level.rooms : [];
		const e = s.entranceCell;
		const inside = (x, y, r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
		const er = e ? rooms.find((r) => inside(e.x, e.y, r)) : null;
		const items = Array.isArray(s.groundItems) ? s.groundItems : [];
		return {
			depth: s.depth,
			hero: { x: s.hero.x, y: s.hero.y },
			entrance: e,
			entranceRoom: er ? { left: er.left, top: er.top, right: er.right, bottom: er.bottom, label: er.label } : null,
			itemsInEntranceRoom: er ? items.filter((i) => inside(i.x, i.y, er)).map((g) => ({ kind: g.kind, x: g.x, y: g.y })) : [],
			itemsOnHero: items.filter((i) => i.x === s.hero.x && i.y === s.hero.y).map((g) => g.kind),
			nearbyItems: items.filter((i) => Math.abs(i.x - s.hero.x) <= 8 && Math.abs(i.y - s.hero.y) <= 8)
				.map((g) => ({ kind: g.kind, x: g.x, y: g.y, inEntranceRoom: er ? inside(g.x, g.y, er) : null })),
			heroRoom: rooms.filter((r) => inside(s.hero.x, s.hero.y, r)).map((r) => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom, label: r.label })),
			roomCells: er ? (() => {
				const out = [];
				for (let y = er.top; y <= er.bottom; y++) for (let x = er.left; x <= er.right; x++) {
					const g = s.groundItemAt(x, y);
					const terrain = s.level.get(x, y);
					const ported = s.portedPaint ? s.portedPaint.map[s.level.index(x, y)] : null;
					if (g || (ported !== null && ported !== undefined)) out.push({ x, y, item: g ? g.kind : null, terrain, ported });
				}
				return out;
			})() : [],
			exploredHeroFOV: s.fov.isVisible(s.hero.x, s.hero.y),
		};
	})()`);
	console.log('state: ' + JSON.stringify(info));
	const shot = await game.screenshot('tools/scratch/browser-test/qp-entrance.png');
	console.log('screenshot bytes: ' + shot.length);
	if (info.itemsOnHero.length) throw new Error('an item is under the hero: ' + info.itemsOnHero.join(','));
};
