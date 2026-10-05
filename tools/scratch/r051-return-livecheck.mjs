// R051 live check: HeavyBoomerang.CircleBack's return flight (frame 156, spin, alpha 0 -> 1 over the flight)
// and the pickup after it lands. node tools/browserTest.mjs --script tools/scratch/r051-return-livecheck.mjs
import assert from 'node:assert/strict';

export default async (game) => {
	const ev = (body) => game.eval(body);
	const ok = (cond, label, detail) => { assert.ok(cond, `${label} ${detail === undefined ? '' : JSON.stringify(detail)}`); console.log('ok -', label); };
	await game.startGame();
	await game.waitFor('scene.awaitingInput');
	const setup = await ev(`
		for (const c of scene.creatures) if (!c.isHero && !c.isNPC) c.hp = 0;
		scene.bag.add({ id: 'missile_heavyboomerang', quantity: 1, stackable: true, instanceId: 'bm1', identified: true, sourceClass: 'HeavyBoomerang' });
		scene.wieldMissile('missile_heavyboomerang');
		let from = null;
		for (const d of [[5,0],[-5,0],[0,5],[0,-5],[4,0],[-4,0],[0,4],[0,-4]]) {
			const x = scene.hero.x + d[0], y = scene.hero.y + d[1];
			if (scene.level.inside(x,y) && scene.level.passable(x,y)) { from = { x, y }; break; }
		}
		const before = scene.ammo;
		scene.scheduleBoomerangReturn(from.x, from.y, true);
		return { from, before, after: scene.ammo, pending: scene.boomerangReturns.length };`);
	ok(setup.pending === 1 && setup.after === setup.before - 1, 'throw takes the unit out of the pile and schedules the return', setup);
	await ev(`for (let i = 0; i < 5; i++) scene.tickBoomerangReturn(); return true`);
	const start = await ev(`
		const p = scene.projectiles[0];
		return { flying: scene.projectiles.length, alpha: p?.sprite.alpha ?? null, fadeIn: p?.fadeIn ?? null, spin: p?.spin ?? null, inFlight: scene.boomerangReturns[0]?.inFlight ?? null };`);
	console.log('start', JSON.stringify(start));
	ok(start.flying === 1 && start.fadeIn === true && start.spin === 1440 && start.inFlight === true, 'fifth tick launches the flight: item art, spin 1440, fade-in', start);
	ok(start.alpha < 0.5, 'it starts faded out', start);
	await game.screenshot('tools/scratch/browser-test/r051-return-flight.png');
	await game.waitFor('scene.projectiles.length === 0');
	const end = await ev(`return { ammo: scene.ammo, pending: scene.boomerangReturns.length }`);
	ok(end.ammo === 1 && end.pending === 0, 'it lands on the hero and goes back into the pile', end);
	if (game.consoleErrors().length) throw new Error(`console errors: ${game.consoleErrors()[0]}`);
};
