// R051 live check: MissileSprite orientation, default 720 spin, flip on a leftward flight, 240 px/s base speed.
// node tools/browserTest.mjs --script tools/scratch/r051-flight-livecheck.mjs
import assert from 'node:assert/strict';

export default async (game) => {
	const ev = (body) => game.eval(body);
	const ok = (cond, label, detail) => { assert.ok(cond, `${label} ${detail === undefined ? '' : JSON.stringify(detail)}`); console.log('ok -', label); };
	await game.startGame();
	await game.waitFor('scene.awaitingInput');
	const r = await ev(`
		const h = scene.hero;
		const cell = (dx, dy) => ({ x: h.x + dx, y: h.y + dy });
		scene.projectiles.length = 0;
		// javelin (no spin) to the right, stone (720) to the left, up-flying knife
		scene.spawnBoltFromCell({ x: h.x, y: h.y }, cell(8, 0), 0xffffff, undefined, { frame: 154, spin: 0 });
		scene.spawnBoltFromCell({ x: h.x, y: h.y }, cell(-8, 0), 0xffffff, undefined, { frame: 147, spin: 720 });
		scene.spawnBoltFromCell({ x: h.x, y: h.y }, cell(0, -8), 0xffffff, undefined, { frame: 146, spin: 0 });
		scene.spawnBoltFromCell({ x: h.x, y: h.y }, cell(0, 8), 0xffffff, undefined, { frame: 146, spin: 0 });
		return scene.projectiles.map((p) => ({ angle: p.sprite.angle, scaleX: p.sprite.scale.x, spin: p.spin, anchor: p.sprite.anchor.x }));`);
	console.log(JSON.stringify(r));
	ok(Math.abs(r[0].angle - 45) < 1e-6 && r[0].spin === 0 && r[0].scaleX > 0, 'rightward javelin points east (45 deg), no spin', r[0]);
	ok(Math.abs(r[1].angle - 315) < 1e-6 && r[1].scaleX < 0 && r[1].spin === -720, 'leftward stone is flipped, +90, spin negated', r[1]);
	ok(Math.abs(r[2].angle - (-45)) < 1e-6, 'upward knife points north (-45 deg)', r[2]);
	ok(Math.abs(r[3].angle - 135) < 1e-6, 'downward knife points south (135 deg)', r[3]);
	ok(r.every((p) => p.anchor === 0.5), 'art is centred on its path', r);
	await game.screenshot('tools/scratch/browser-test/r051-flight.png');
	// speed: 8 tiles at 240 px/s = 0.533 s
	const t = await ev(`
		scene.projectiles.length = 0;
		scene.spawnBoltFromCell({ x: scene.hero.x, y: scene.hero.y }, { x: scene.hero.x + 8, y: scene.hero.y }, 0xffffff, undefined, { frame: 154, spin: 0 });
		const p = scene.projectiles[0];
		let t = 0; while (!p.flight.update(1 / 60) && t < 600) t++;
		return t / 60;`);
	ok(Math.abs(t - (8 * 16 / 240)) < 0.03, '8 tiles take 128/240 s', t);
	if (game.consoleErrors().length) throw new Error(`console errors: ${game.consoleErrors()[0]}`);
};
