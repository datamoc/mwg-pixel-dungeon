/** Temporary probe: does the camera follow a teleport built exactly like cursedWandCast's
 * `randomTeleport` (moveTo + playTeleportAppear)? */
import { join } from 'node:path';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const OUT = process.env.R022_OUT || 'tools/scratch/r022-live';

const VIEW = `(() => {
	const s = scene, h = s.hero, sp = s.sprite(h);
	const cam = s.camera;
	return {
		hero: [h.x, h.y], cam: [Math.round(cam.x), Math.round(cam.y)], view: [Math.round(cam.view.width), Math.round(cam.view.height)],
		sprite: sp ? { x: Math.round(sp.x), y: Math.round(sp.y), visible: sp.visible, alpha: sp.alpha } : null,
		world: s.worldOf(h).map(Math.round),
	};
})()`;

export default async (game) => {
	await game.startGame();
	await sleep(3500);
	console.log('BEFORE ' + JSON.stringify(await game.eval(VIEW)));

	const tele = await game.eval(`(() => {
		const h = scene.hero;
		const from = { x: h.x, y: h.y };
		const dest = scene.randomFreeCell(h);
		if (!dest) return { ok: false, why: 'no free cell' };
		scene.moveTo(h, dest);
		scene.playTeleportAppear(from, dest, h);
		return { ok: true, from, dest, after: [h.x, h.y] };
	})()`);
	console.log('TELEPORT ' + JSON.stringify(tele));

	let prev = 0;
	for (const ms of [0, 150, 400, 800, 1600, 3000]) {
		if (ms - prev > 0) await sleep(ms - prev);
		prev = ms;
		console.log(`T+${ms} ` + JSON.stringify(await game.eval(VIEW)));
	}
	await game.screenshot(join(OUT, 'cam-01-before-refresh.png'));

	// the turn loop calls refresh() after every action; this probe called moveTo directly
	await game.eval('(() => { scene.refresh(); return 1; })()');
	await sleep(700);
	console.log('AFTER REFRESH ' + JSON.stringify(await game.eval(VIEW)));
	console.log('RENDER ' + JSON.stringify(await game.eval(`(() => {
		const s = scene, h = s.hero, sp = s.sprite(h);
		const kids = (container) => container ? container.children.filter((c) => c.visible).length + '/' + container.children.length : 'none';
		const stage = mwg.app.stage;
		return {
			fovVisible: s.fov.visible.size, fovExplored: s.fov.explored.size,
			heroVisible: s.fov.isVisible(h.x, h.y), heroExplored: s.fov.isExplored(h.x, h.y),
			inside: s.level.inside(h.x, h.y), terrain: s.level.get(h.x, h.y), passable: s.level.passable(h.x, h.y),
			spriteGlobal: sp ? [Math.round(sp.getGlobalPosition().x), Math.round(sp.getGlobalPosition().y)] : null,
			spriteParent: sp && sp.parent ? { name: sp.parent.name, visible: sp.parent.visible, alpha: sp.parent.alpha,
				grand: sp.parent.parent ? { name: sp.parent.parent.name, visible: sp.parent.parent.visible, alpha: Math.round(sp.parent.parent.alpha * 100) / 100 } : null } : null,
			stageKids: stage.children.map((c) => [c.name || c.constructor.name, c.visible, Math.round(c.alpha * 100) / 100, Math.round(c.x), Math.round(c.y)]),
			stageDims: [stage.x, stage.y, Math.round(stage.scale.x * 100) / 100, Math.round(stage.alpha * 100) / 100],
			camera: { x: Math.round(s.camera.x), y: Math.round(s.camera.y), zoom: s.camera.zoom, visible: s.camera.visible ?? 'n/a' },
		};
	})()`)));
	await game.screenshot(join(OUT, 'cam-00-settled.png'));

	await game.eval('(() => { scene.fog && (scene.fog.visible = false); return 1; })()');
	await sleep(500);
	await game.screenshot(join(OUT, 'cam-02-nofog.png'));
	console.log(game.consoleErrors().length ? `ERRORS ${JSON.stringify(game.consoleErrors().slice(0, 3))}` : 'ERRORS none');
};
