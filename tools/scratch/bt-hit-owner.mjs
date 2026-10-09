export default async (game) => {
	await game.startGame();
	const res = await game.eval(`(() => {
		const s = scene, TILE = 16, out = [];
		const app = window.__MWG__ && (window.__MWG__.app || window.__MWG__.pixi);
		const keys = Object.keys(window.__MWG__ || {});
		const rb = app && app.renderer && app.renderer.events && app.renderer.events.rootBoundary;
		if (!rb) return { keys };
		for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
			const p = s.camera.toScreen((s.hero.x+dx+0.5)*TILE, (s.hero.y+dy+0.5)*TILE);
			const h = rb.hitTest(p.x, p.y);
			out.push({dx, dy, hit: h ? (h.constructor.name + ':' + (h.label||'') + (h === s.map ? ' MAP' : '')) : null});
		}
		return out;
	})()`);
	console.log(JSON.stringify(res));
};
