export default async (game) => {
	await game.startGame();
	const res = await game.eval(`(async () => {
		const s = scene; const TILE = 16;
		const calls = [];
		const orig = s.handleMapHover.bind(s);
		s.handleMapHover = (x, y) => { const w = s.camera.toWorld(x, y); calls.push([Math.floor(w.x/TILE), Math.floor(w.y/TILE)]); return orig(x, y); };
		const c = document.querySelector('canvas'); const r = c.getBoundingClientRect();
		const out = [];
		for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
			const p = s.camera.toScreen ? s.camera.toScreen((s.hero.x+dx+0.5)*TILE, (s.hero.y+dy+0.5)*TILE) : null;
			calls.length = 0;
			// map screen (stage) px -> client px
			const k = r.width / c.width;
			const o = { clientX: r.left + p.x*k, clientY: r.top + p.y*k, bubbles: true, pointerId: 1, pointerType: 'mouse', isPrimary: true };
			c.dispatchEvent(new PointerEvent('pointermove', o));
			out.push({dx, dy, got: calls.length ? calls[calls.length-1].join(',') : null, want: (s.hero.x+dx)+','+(s.hero.y+dy), passable: s.level.passable ? s.level.passable(s.hero.x+dx, s.hero.y+dy) : '?'});
		}
		return out;
	})()`);
	for (const o of res) console.log(JSON.stringify(o));
};
