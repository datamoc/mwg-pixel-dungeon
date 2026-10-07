// Live-verifies the MWG 0.27 Flights adoption (scenes/dungeonScene.ts `flights` manager):
// a spinning thrown-missile flight and a slow fading bolt both fly, arrive, dispatch and
// leave the manager empty again, with no console errors. Run:
//   node tools/browserTest.mjs --script tools/scratch/flights-livecheck.mjs
export default async (game) => {
	await game.startGame();
	const target = await game.eval('scene.creatures.find(c => c !== scene.hero)');
	if (!target) throw new Error('no creature to throw at');
	// HeavyBoomerang art (frame 156, ANGULAR_SPEEDS 1440 deg/s) exercises the spin path of
	// spawnProjectile; a slow (speed 40) fadeIn bolt exercises spawnBoltFromCell's fade path.
	const inflight = await game.eval(`
		scene.spawnProjectile(scene.hero, scene.creatures.find(c => c !== scene.hero), { frame: 156, spin: 1440 });
		scene.spawnBoltFromCell({ x: scene.hero.x, y: scene.hero.y }, { x: scene.hero.x + 6, y: scene.hero.y + 2 }, 0x88ccff, () => {}, null, 40, true);
		return scene.flights.count;
	`);
	if (inflight !== 2) throw new Error(`expected 2 flights in the air, got ${inflight}`);
	const counts = [];
	for (let i = 0; i < 30; i++) {
		await game.eval('await new Promise(r => setTimeout(r, 100))');
		counts.push(await game.eval('scene.flights.count'));
		if (i === 2) await game.screenshot('tools/scratch/flights-livecheck.png');
	}
	if (counts[0] === 0) throw new Error('flights vanished before the first sample - nothing flew');
	if (counts[counts.length - 1] !== 0) throw new Error(`flights never arrived: ${JSON.stringify(counts)}`);
	console.log(`[${game.browser}] flight count samples: ${JSON.stringify(counts)}`);
	const left = await game.eval('scene.creatureLayer.children.length');
	console.log(`[${game.browser}] creatureLayer children after arrivals: ${left}`);
	const errors = game.consoleErrors();
	if (errors.length) throw new Error(`console errors: ${errors[0]}`);
};
