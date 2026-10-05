// R058b live check: node tools/browserTest.mjs --script tools/scratch/imp-room-livecheck.mjs
// Jumps to depth 17 of run seed 7 (its AmbitiousImpRoom floor), screenshots the shrine, steps on the centre.
export default async (game) => {
	await game.startGame();
	const info = await game.eval(`(() => {
		const s = window.__MWG__.currentScene;
		s['runSeedLong'] = 7n;
		s['depth'] = 17;
		s['enterLevel']();
		const imp = s['creatures'].find((c) => c.kind === 'imp');
		const exit = [...s['portedBranchExitCells']][0];
		const w = s['level'].width;
		return JSON.stringify({ impSpawned: s['impSpawned'], impNeed: s['impNeed'], reward: s['impReward'] && s['impReward'].cls,
			imp: imp && [imp.x, imp.y], exit: [exit % w, Math.floor(exit / w)], barrier: !!s['impBarrier'], branch: s['branch'] });
	})()`);
	console.log(`[${game.browser}] ${info}`);
	const parsed = JSON.parse(JSON.parse(JSON.stringify(info)));
	await game.eval(`(() => { const s = window.__MWG__.currentScene; const e = JSON.parse(${JSON.stringify(JSON.stringify(parsed.exit))}); s['hero'].x = e[0]; s['hero'].y = e[1] + 3; s['refresh'](); })()`);
	await new Promise((r) => setTimeout(r, 4500));
	await game.screenshot('tools/scratch/imp-room-17.png');
	const after = await game.eval(`(() => { const s = window.__MWG__.currentScene; const e = [...s['portedBranchExitCells']][0]; const w = s['level'].width;
		s['hero'].x = e % w; s['hero'].y = Math.floor(e / w) + 1; s['takeHeroTurn']({ x: 0, y: -1 }); return JSON.stringify({ branch: s['branch'], depth: s['depth'], hero: [s['hero'].x, s['hero'].y] }); })()`);
	console.log(`[${game.browser}] step onto exit: ${after}`);
	if (game.consoleErrors().length) throw new Error(`console errors: ${game.consoleErrors()[0]}`);
};
