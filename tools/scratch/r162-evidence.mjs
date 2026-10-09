// R162 evidence run: screenshots of the SnipersMark NONE/SPEED/DAMAGE paths and the Necromancer/Spectral summoning telegraph in the built game.
// node tools/browserTest.mjs --script tools/scratch/r162-evidence.mjs      (writes tools/scratch/r162/*.png; read them)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export default async (game) => {
	const say = (m) => console.log(`[${game.browser}] ${m}`);
	await game.startGame();
	await game.waitFor('scene && scene.awaitingInput === true', { timeout: 20000 });
	await sleep(1500);
	const free = `(() => { const s = scene; const w = s.level.width, h = s.level.height; const out = [];
		for (let r = 2; r <= 7 && out.length < 6; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
			if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const x = s.hero.x + dx, y = s.hero.y + dy;
			if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1 || !s.level.passable(x, y) || s.creatureAt(x, y) || !s.fov.isVisible(x, y)) continue; out.push({ x, y }); }
		return out; })()`;
	// ---- A. Sniper's mark: one screenshot before and one just after each special
	const cells = await game.eval(free);
	say(`free cells ${cells.length}`);
	await game.eval(`(() => { scene.heroClass = 'huntress'; scene.subclass = () => 'sniper'; scene.talentRanks['shared_upgrades'] = 3;
		const mk = (c) => { const m = scene.spawnMonster('rat', c); m.hp = m.maxHp = 5000; m.armor = [0, 0]; m.sleeping = true; return m; };
		window.__T__ = mk(${JSON.stringify(cells[0])}); null; })()`);
	for (const [mode, aug] of [['none', null], ['speed', 'speed'], ['damage', 'damage']]) {
		await game.eval(`(() => { scene.bowAugment = ${JSON.stringify(aug)}; scene.markSniperTarget(window.__T__, 5); scene.refresh(); null; })()`);
		await sleep(300);
		const label = await game.eval('scene.sniperMarkButtonLabel()');
		await game.screenshot(`tools/scratch/r162/sniper-${mode}-button.png`);
		await game.eval('(() => { window.__T__.hp = window.__T__.maxHp; scene.sniperMarkAction(); null; })()');
		await sleep(120);
		await game.screenshot(`tools/scratch/r162/sniper-${mode}-fired.png`);
		await sleep(700);
		say(`sniper ${mode}: button "${label}"`);
	}
	// ---- B. Necromancer / SpectralNecromancer summoning telegraph (turn A) then arrival (turn B)
	for (const kind of ['necromancer', 'spectralNecromancer']) {
		const cs = await game.eval(free);
		const spot = cs[Math.min(cs.length - 1, 3)];
		const info = await game.eval(`(() => { const n = scene.spawnMonster(${JSON.stringify(kind)}, ${JSON.stringify(spot)}, false); n.sleeping = false; n.seesHero = true; window.__N__ = n;
			scene.pendingMonsterTurnCost = null; scene.summonSkeleton(n); scene.refresh();
			return { summoning: n.necroSummoning, pos: n.necroSummoningPos, kind: n.kind }; })()`);
		say(`${kind} telegraph: ${JSON.stringify(info)}`);
		await sleep(250);
		await game.screenshot(`tools/scratch/r162/${kind}-telegraph.png`);
		await game.eval('(() => { scene.pendingMonsterTurnCost = null; scene.summonSkeleton(window.__N__); scene.refresh(); null; })()');
		await sleep(120);
		await game.screenshot(`tools/scratch/r162/${kind}-arrival.png`);
		await game.eval('(() => { const n = window.__N__; scene.creatures.filter(c => c.kind === "necroSkeleton").forEach(c => c.hp = 0); n.hp = 0; null; })()');
		await sleep(400);
	}
	say(`console errors: ${JSON.stringify(game.consoleErrors())}`);
};
