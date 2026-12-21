/** Temporary probe: which step (stale FOV, delayed refresh, fog) blacks the world? */
import { join } from 'node:path';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const OUT = process.env.R022_OUT || 'tools/scratch/r022-live';

const STATE = `(() => {
	const s = scene, h = s.hero;
	return { hero: [h.x, h.y], cam: [Math.round(s.camera.x), Math.round(s.camera.y)],
		fovVisible: s.fov.visible.size, fovSeen: s.fov.isVisible(h.x, h.y), fogVisible: s.fog ? s.fog.visible : null };
})()`;

export default async (game) => {
	await game.startGame();
	await sleep(3000);
	await game.screenshot(join(OUT, 'step-00-baseline.png'));
	console.log('BASELINE ' + JSON.stringify(await game.eval(STATE)));

	const tele = await game.eval(`(() => {
		const h = scene.hero;
		const from = { x: h.x, y: h.y };
		const dest = scene.randomFreeCell(h);
		if (!dest) return { ok: false };
		scene.moveTo(h, dest);
		scene.playTeleportAppear(from, dest, h);
		return { ok: true, from, dest };
	})()`);
	console.log('TELEPORT ' + JSON.stringify(tele));

	await sleep(3000);
	console.log('STALE ' + JSON.stringify(await game.eval(STATE)));
	await game.screenshot(join(OUT, 'step-01-stale-fog.png'));

	await game.eval('(() => { scene.refresh(); return 1; })()');
	await sleep(1000);
	console.log('REFRESHED ' + JSON.stringify(await game.eval(STATE)));
	await game.screenshot(join(OUT, 'step-02-after-refresh.png'));

	await game.eval('(() => { scene.fog.visible = false; return 1; })()');
	await sleep(600);
	await game.screenshot(join(OUT, 'step-03-fog-off.png'));

	console.log(game.consoleErrors().length ? `ERRORS ${JSON.stringify(game.consoleErrors().slice(0, 3))}` : 'ERRORS none');
};
