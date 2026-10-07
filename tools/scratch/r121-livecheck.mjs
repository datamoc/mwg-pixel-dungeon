// R121 live check: boss-bar buff row overlays + click-to-WndInfoBuff, and the animated WndInfoMob sprite.
// node tools/browserTest.mjs --script tools/scratch/r121-livecheck.mjs
import assert from 'node:assert/strict';

export default async (game) => {
	const ev = (body) => game.eval(body);
	const ok = (cond, label, detail) => { assert.ok(cond, `${label} ${detail === undefined ? '' : JSON.stringify(detail)}`); console.log('ok -', label); };
	await game.startGame();
	await game.waitFor('scene.awaitingInput');
	for (const large of [false, true]) {
		const r = await ev(`
			scene.interfaceSize = ${large ? 2 : 0};
			const h = scene.hero;
			let boss = scene.creatures.find((c) => c.kind === 'gnollGeomancer');
			if (!boss) {
				let spot = null;
				for (const d of [[3,0],[-3,0],[0,3],[0,-3],[2,0],[-2,0]]) {
					const x = h.x + d[0], y = h.y + d[1];
					if (scene.level.passable(x,y) && !scene.creatureAt(x,y)) { spot = { x, y }; break; }
				}
				boss = scene.spawnMonster('gnollGeomancer', spot);
			}
			boss.geomancerHits = 3;
			boss.buffs = { poison: 7, burning: 4, bless: 12, hex: 3 };
			scene.refresh();
			scene.refreshHealthBars();
			const skin = scene.bossSkin;
			return { large: skin.large, icons: skin.buffs.children.filter((c) => c.eventMode === 'static').length, extras: skin.buffs.children.filter((c) => c.eventMode === 'none').length };`);
		console.log(large ? 'large' : 'small', JSON.stringify(r));
		ok(r.icons === 4 && r.large === large, `boss row has 4 icons (${large ? 'large' : 'small'})`, r);
		ok(r.extras >= 3, 'overlays attached (text on large, wash on small)', r);
		await game.screenshot(`tools/scratch/browser-test/r121-boss-${large ? 'large' : 'small'}.png`);
		const click = await ev(`
			const icon = scene.bossSkin.buffs.children.find((c) => c.eventMode === 'static');
			const before = scene.gameWindows.size ?? scene.gameWindows.count ?? null;
			icon.emit('pointertap', { stopPropagation() {} });
			return { open: !!scene.buffInfoOpen, title: scene.buffInfoOpen?.title ?? null };`);
		console.log('click', JSON.stringify(click));
		ok(click.open, 'clicking a boss buff icon opens WndInfoBuff');
		await game.screenshot(`tools/scratch/browser-test/r121-bufinfo-${large ? 'large' : 'small'}.png`);
		await ev(`scene.buffInfoOpen.close(); return true`);
	}
	// WndInfoMob: the boss bar opens it; its portrait must be an AnimatedSprite that advances.
	const frames = await ev(`
		scene.bossSkin.chrome.emit('pointerdown', {});
		const win = [...scene.infoPortraits];
		return { tickers: win.length };`);
	ok(frames.tickers === 1, 'the mob window registered one animated portrait', frames);
	await game.screenshot('tools/scratch/browser-test/r121-mobinfo.png');
	const closed = await ev(`
		const before = scene.infoPortraits.size;
		scene.gameWindows.closeAll?.();
		return before;`);
	if (game.consoleErrors().length) throw new Error(`console errors: ${game.consoleErrors()[0]}`);
};
