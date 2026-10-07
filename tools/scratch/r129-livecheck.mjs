// R129 live check: a Huntress throws a carried missile through the real item-use (quickslot) path
// while the spirit bow stays her T-key action, and the Sniper's Mark lands from that throw.
// node tools/browserTest.mjs --script tools/scratch/r129-livecheck.mjs
import assert from 'node:assert/strict';

export default async (game) => {
	const ev = (body) => game.eval(body);
	let checks = 0;
	const ok = (cond, label, detail) => { assert.ok(cond, `${label} ${detail === undefined ? '' : JSON.stringify(detail)}`); checks++; console.log('ok -', label); };
	// The Huntress is badge-locked on a fresh profile: seed the real 'throws' counter the unlock_huntress badge reads.
	await game.waitFor('!!window.__MWG__ && !!window.__MWG__.app');
	await ev(`localStorage.setItem('mwg-save:spd-meta:meta', JSON.stringify({ meta: { version: 1, savedAt: Date.now() }, state: { counts: [['throws', 10]] } })); return true`);
	await game.startGame({ hero: 3 });
	await game.waitFor('scene.awaitingInput');
	console.log('class', await ev('scene.heroClass')); ok(await ev('scene.heroClass') === 'huntress', 'huntress started');
	ok(await ev('scene.ammo') === 0, 'huntress has no wielded pile');

	// Sniper subclass through the real advancement seam; a 3-javelin stack in the bag, assigned to quickslot 0.
	await ev(`
		scene.advancement.choose(0, 'sniper', 13);
		scene.bag.add({ id: 'missile_javelin', quantity: 3, stackable: true, identified: true, sourceClass: 'Javelin',
			level: 0, durability: 100, maxDurability: 100, missileSet: 'r129set', instanceId: 'r129set:0' });
		scene.setQuickslot(0, 'missile_javelin', 'r129set:0');
		window.__spent = 0;
		const orig = scene.spendHeroTurn.bind(scene);
		scene.spendHeroTurn = (c) => { window.__spent++; return orig(c); };
		return true;`);
	ok(await ev(`scene.subclass()`) === 'sniper', 'subclass is sniper');
	const placed = await ev(`
		const rat = scene.creatures.find((c) => !c.isHero && !c.isNPC && !c.isAlly);
		rat.hp = rat.maxHp = 400; rat.sleeping = false; rat.state = 'sleeping' === rat.state ? 'wandering' : rat.state;
		for (const d of [[3,0],[-3,0],[0,3],[0,-3],[3,1],[3,-1],[-3,1],[-3,-1],[2,0],[-2,0],[0,2],[0,-2],[4,0],[-4,0],[0,4],[0,-4]]) {
			const x = scene.hero.x + d[0], y = scene.hero.y + d[1];
			if (scene.level.inside(x,y) && scene.level.passable(x,y) && !scene.creatureAt(x,y) && scene.fov.isVisible(x, y)) { rat.x = x; rat.y = y; scene.refresh(); return { id: rat.id, x, y, vis: scene.fov.isVisible(x, y) }; }
		}
		return null;`);
	ok(placed && placed.vis, 'target placed in view', placed);

	// 1. T key still shoots the spirit bow (aim, confirm) and spends exactly one turn.
	const bow = await ev(`
		const hp0 = scene.creatures.find((c) => c.id === ${JSON.stringify(placed.id)}).hp;
		scene.onAction('special'); const aimed = !!scene.aiming; scene.onAction('confirm');
		const rat = scene.creatures.find((c) => c.id === ${JSON.stringify(placed.id)});
		return { aimed, spent: window.__spent, ammo: scene.ammo, dmg: hp0 - rat.hp, mark: !!scene.sniperMark };`);
	console.log('bow shot', JSON.stringify(bow));
	ok(bow.aimed && bow.spent === 1, 'T still opens the bow aim and the shot spends exactly one turn', bow);
	ok(bow.ammo === 0 && !bow.mark, 'bow shot spends no ammo and leaves no mark (SpiritArrow never marks)', bow);

	// 2. Quickslot 0 (real action path) throws the javelin: aim opens, no turn yet, confirm throws, one turn.
	await ev('window.__spent = 0; return true');
	const aim = await ev(`
		scene.awaitingInput = true;
		scene.onAction('quickslot0');
		return { aiming: !!scene.aiming, spent: window.__spent, borrowed: scene.borrowedMissile, pile: scene.ammo };`);
	ok(aim.aiming && aim.spent === 0 && aim.borrowed && aim.pile === 3, 'quickslot opens the throw aim and lends the stack', aim);
	const thrown = await ev(`
		const hp0 = scene.creatures.find((c) => c.id === ${JSON.stringify(placed.id)}).hp;
		scene.onAction('confirm');
		const rat = scene.creatures.find((c) => c.id === ${JSON.stringify(placed.id)});
		const stack = scene.bag.find('missile_javelin', 'r129set:0');
		return { spent: window.__spent, dmg: hp0 - rat.hp, borrowed: scene.borrowedMissile, pile: scene.ammo,
			bagQty: stack ? stack.quantity : 0, mark: scene.sniperMark, stuck: rat.stuckAmmo ?? 0,
			heaps: scene.groundItems ? scene.groundItems.length : null, awaiting: scene.awaitingInput };`);
	console.log('throw', JSON.stringify(thrown));
	const hit = thrown.dmg > 0;
	ok(thrown.spent === 1, 'the confirmed throw spends exactly one turn', thrown);
	ok(!thrown.borrowed && thrown.pile === 0, 'the pile is empty again after the throw', thrown);
	if (hit) {
		ok(thrown.bagQty === 2 && thrown.mark && thrown.stuck === 1, 'landed throw: stack 3->2 in bag, Sniper mark applied, javelin stuck in target', thrown);
	} else {
		ok(thrown.bagQty === 2 && !thrown.mark, 'missed throw: stack 3->2, no mark', thrown);
	}

	// 3. Statistical: many landed throws always mark; the mark is the live SnipersMark with Shared Upgrades bonus.
	const tally = await ev(`
		let aimed = 0, landed = 0, marked = 0, n = 0, markedWithoutHit = 0, unsettled = 0;
		const rat = scene.creatures.find((c) => c.id === ${JSON.stringify(placed.id)});
		for (let i = 0; i < 80; i++) {
			scene.sniperMark = null;
			scene.bag.add({ id: 'missile_javelin', quantity: 1, stackable: true, identified: true, sourceClass: 'Javelin',
				level: 0, durability: 100, maxDurability: 100, missileSet: 'r129set', instanceId: 'r129set:0' });
			rat.hp = rat.maxHp; scene.hero.hp = scene.hero.maxHp; scene.awaitingInput = true; rat.sleeping = i % 2 === 1; if (rat.sleeping) rat.state = 'sleeping';
			// keep the target at distance (a melee-range javelin is -50% accurate)
			rat.x = ${placed.x}; rat.y = ${placed.y};
			scene.onAction('quickslot0'); if (scene.aiming) aimed++;
			scene.onAction('confirm'); n++;
			const hit = rat.hp < rat.maxHp;
			if (hit) landed++;
			if (scene.sniperMark) { marked++; if (!hit) markedWithoutHit++; }
			if (scene.ammo !== 0 || scene.borrowedMissile) unsettled++;
		}
		return { n, aimed, landed, marked, markedWithoutHit, unsettled };`);
	console.log('tally', JSON.stringify(tally));
	ok(tally.aimed === tally.n && tally.unsettled === 0 && tally.markedWithoutHit === 0 && tally.landed === tally.marked && tally.landed >= tally.n / 2, '80 throws (half at a sleeper = certain hit): every landed throw marks, no miss marks, pile always settled', tally);

	// 4. Mark action fires through the bow special; cancel gives the stack back.
	const cancelled = await ev(`
		const before = scene.bag.find('missile_javelin', 'r129set:0').quantity;
		scene.awaitingInput = true;
		scene.onAction('quickslot0'); const during = scene.ammo; scene.onAction('cancel');
		const after = scene.bag.find('missile_javelin', 'r129set:0').quantity;
		return { before, during, after, ammo: scene.ammo, borrowed: scene.borrowedMissile };`);
	ok(cancelled.during === cancelled.before && cancelled.after === cancelled.before && cancelled.ammo === 0 && !cancelled.borrowed,
		'cancelling the aim gives the lent stack back untouched', cancelled);

	// 5. The dropped/stuck units are the stack's own identity (so picking one up refills the bag stack, not a classless stone).
	const heaps = await ev(`
		const h = (scene.groundItems ?? []).filter((g) => g.item && g.item.id === 'missile_javelin');
		return { n: h.length, sample: h[0] && { id: h[0].item.id, sourceClass: h[0].item.sourceClass, instanceId: h[0].item.instanceId, qty: h[0].item.quantity } };`);
	ok(heaps.n > 0 && heaps.sample.sourceClass === 'Javelin' && heaps.sample.instanceId === 'r129set:0', 'missed javelins lie on the floor as the units of the stack itself', heaps);
	// 6. A live mark fires the bow special through the real action; the mark button is up while it lasts.
	const special = await ev(`
		scene.sniperMark = null; scene.awaitingInput = true;
		const rat = scene.creatures.find((c) => c.id === ${JSON.stringify(placed.id)}); rat.hp = rat.maxHp;
		scene.bag.add({ id: 'missile_javelin', quantity: 3, stackable: true, identified: true, sourceClass: 'Javelin', level: 0, durability: 100, maxDurability: 100, missileSet: 'r129set', instanceId: 'r129set:0' });
		let tries = 0;
		while (!scene.sniperMark && tries++ < 40) { scene.awaitingInput = true; rat.x = ${placed.x}; rat.y = ${placed.y}; scene.onAction('quickslot0'); scene.onAction('confirm'); }
		const label = scene.sniperMarkButtonLabel();
		return { tries, marked: !!scene.sniperMark, label };`);
	ok(special.marked && typeof special.label === 'string' && special.label.length > 0, 'a thrown javelin leaves a mark and the Sniper action button appears', special);
	await game.screenshot('tools/scratch/browser-test/r129-huntress-mark-button.png');
	const fired = await ev(`
		const rat = scene.creatures.find((c) => c.id === ${JSON.stringify(placed.id)});
		window.__spent = 0; scene.awaitingInput = true; rat.x = ${placed.x}; rat.y = ${placed.y}; const hp0 = rat.hp;
		scene.onAction('sniperMark');
		return { markGone: !scene.sniperMark, spent: window.__spent, dmg: hp0 - rat.hp };`);
	console.log('mark action', JSON.stringify(fired));
	ok(fired.markGone, 'the Sniper action consumes the mark', fired);

	console.log('target kind', await ev(`return scene.creatures.find((c) => c.id === ${JSON.stringify(placed.id)}).kind`));
	const errs = game.consoleErrors();
	ok(errs.length === 0, 'no console errors', errs.slice(0, 3));
	await game.screenshot('tools/scratch/browser-test/r129-huntress-throw.png');
	console.log(`${checks} checks passed`);
};
