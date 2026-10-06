// R121: live check of the textured Beam.DeathRay (effects.png 16,16,16x8, additive). node tools/browserTest.mjs --script tools/scratch/r121-deathray-live.mjs
export default async (game) => {
	await game.startGame();
	const n = await game.eval(`(() => { const s = scene; const hx = (s.hero.x + 0.5) * 16, hy = (s.hero.y + 0.5) * 16;
		s.zapBeams.push({ x1: hx, y1: hy, x2: hx + 64, y2: hy + 24, timeLeft: 30, duration: 30, color: 0xff0000, ray: true });
		return 1; })()`);
	await new Promise((r) => setTimeout(r, 2500));
	const kids = await game.eval('scene.zapBeamRays.children.length');
	console.log(`[${game.browser}] pushed ${n}, ray sprites live: ${kids}`);
	await game.screenshot('tools/scratch/r121-deathray.png');
	if (kids !== 1) throw new Error('no textured ray sprite');
	if (game.consoleErrors().length) throw new Error(`console errors: ${game.consoleErrors()[0]}`);
};


