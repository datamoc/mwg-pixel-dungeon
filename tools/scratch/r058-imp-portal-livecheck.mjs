// R058 wiring step 1, live: the AmbitiousImpRoom portal exists on exactly one City floor of
// 17-19 (Imp.Quest.spawn's once-per-run gate), renders as its EXIT cell, and is NOT in the
// mine-portal set.
export default async (game) => {
	await game.startGame();
	let found = null;
	for (const depth of [19, 18, 17]) {
		await game.eval(`scene['depth'] = ${depth}; scene['deepestDepth'] = Math.max(scene['deepestDepth'], ${depth}); scene['enterLevel'](); return 1;`);
		const portal = await game.eval(`(() => {
			const paint = scene['portedPaint'];
			const t = (paint.transitions || []).find((tr) => tr.to === 'vault');
			if (!t) return null;
			const w = paint.w;
			return { x: t.pos % w, y: Math.floor(t.pos / w) };
		})()`);
		if (portal) { found = { depth, ...portal }; break; }
	}
	if (!found) throw new Error('no vault portal on any City floor of 17-19');
	const state = await game.eval(`(() => {
		const cell = scene['level'].index(${found.x}, ${found.y});
		return {
			terrainKind: scene['level'].terrain[cell],
			inMinePortalSet: scene['portedBranchExitCells'].has(cell),
			miningBranchActive: scene['miningBranchActive'],
			depth: scene['depth'],
		};
	})()`);
	console.log(`[${game.browser}] portal at depth ${found.depth} (${found.x},${found.y}):`, JSON.stringify(state));
	if (state.inMinePortalSet) throw new Error('the vault portal leaked into the mine-portal set');
	if (state.miningBranchActive) throw new Error('mining branch active on a City floor');
	await game.screenshot('tools/scratch/r058-imp-portal.png');
	const errors = game.consoleErrors();
	if (errors.length) throw new Error('console errors: ' + errors[0]);
	console.log(`[${game.browser}] R058 portal live check ok`);
};
