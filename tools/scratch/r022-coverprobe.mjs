/** Temporary probe: what covers the world after a forced teleport? */
import { join } from 'node:path';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const OUT = process.env.R022_OUT || 'tools/scratch/r022-live';

export default async (game) => {
	await game.startGame();
	await sleep(3500);

	const tele = await game.eval(`(() => {
		const h = scene.hero;
		const from = { x: h.x, y: h.y };
		const dest = scene.randomFreeCell(h);
		if (!dest) return { ok: false };
		scene.moveTo(h, dest);
		scene.playTeleportAppear(from, dest, h);
		scene.refresh();
		return { ok: true, from, dest };
	})()`);
	console.log('TELEPORT ' + JSON.stringify(tele));
	await sleep(2500);
	await game.screenshot(join(OUT, 'cov-00-base.png'));

	console.log('CHAIN ' + JSON.stringify(await game.eval(`(() => {
		let n = scene.sprite(scene.hero), out = [];
		while (n && out.length < 12) {
			out.push({ name: n.name || n.constructor.name, visible: n.visible, alpha: Math.round((n.alpha ?? 1) * 100) / 100,
				pos: [Math.round(n.x ?? 0), Math.round(n.y ?? 0)], scale: n.scale ? [Math.round(n.scale.x * 100) / 100, Math.round(n.scale.y * 100) / 100] : null });
			n = n.parent;
		}
		return out;
	})()`)));
	console.log('FOG ' + JSON.stringify(await game.eval(`(() => {
		const f = scene.fog;
		return f ? { name: f.name || f.constructor.name, visible: f.visible, alpha: Math.round((f.alpha ?? 1) * 100) / 100,
			pos: [Math.round(f.x ?? 0), Math.round(f.y ?? 0)], size: [Math.round(f.width ?? -1), Math.round(f.height ?? -1)],
			tint: f.tint, children: f.children ? f.children.length : 'n/a',
			isLightmask: /light|fog/i.test(f.constructor.name) } : 'no fog';
	})()`)));

	await game.eval('(() => { scene.fog && (scene.fog.visible = false); return 1; })()');
	await sleep(400);
	await game.screenshot(join(OUT, 'cov-01-nofog.png'));

	await game.eval('(() => { scene.fog && (scene.fog.visible = true); scene.map && (scene.map.visible = false); scene.wallsMap && (scene.wallsMap.visible = false); return 1; })()');
	await sleep(400);
	await game.screenshot(join(OUT, 'cov-02-nomap.png'));

	console.log(game.consoleErrors().length ? `ERRORS ${JSON.stringify(game.consoleErrors().slice(0, 3))}` : 'ERRORS none');
};
