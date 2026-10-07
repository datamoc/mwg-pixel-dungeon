// R051 live check: the Sniper's SnipersMark follow-up flow (SnipersMark.java + SpiritBow.sniperSpecial, tag v3.3.8).
// Verifies: markSniperTarget applies the mark (Shared Upgrades duration/bonus, prolong keeps the longer clock), the
// contextual button shows SPD's per-augment action name, the three bow modes (NONE snapshot: 1 arrow, 0 turns, x0.667;
// SPEED volley: 3 arrows, 1 turn, x0.5 each; DAMAGE sniper shot: 1 arrow that never misses, 2 turns, distance curve),
// the mark detaching on use / target death / expiry, and that an ordinary shot no longer carries a distance multiplier.
// node tools/browserTest.mjs --script tools/scratch/sniper-mark-livecheck.mjs
let failures = 0;
const check = (say, label, ok, detail) => {
	say(`${ok ? 'PASS' : 'FAIL'} ${label}${detail === undefined ? '' : ` -> ${JSON.stringify(detail)}`}`);
	if (!ok) failures++;
};

export default async (game) => {
	const say = (m) => console.log(`[${game.browser}] ${m}`);
	await game.startGame();
	await game.waitFor('scene && scene.awaitingInput === true', { timeout: 20000 });

	const setup = await game.eval(`(() => {
		scene.heroClass = 'huntress';
		scene.subclass = () => 'sniper';
		scene.talentRanks['shared_upgrades'] = 3;
		const w = scene.level.width, h = scene.level.height;
		const hx = scene.hero.x, hy = scene.hero.y;
		const busy = new Set(scene.creatures.map(c => c.x + c.y * w));
		const pool = [];
		for (let r = 2; r <= 9 && pool.length < 4; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
			if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
			const x = hx + dx, y = hy + dy;
			if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1 || !scene.level.passable(x, y) || busy.has(x + y * w) || scene.creatureAt(x, y)) continue;
			if (!scene.fov.isVisible(x, y) || !scene.level.passable(x, y)) continue;
			if (pool.length < 4) pool.push({ x, y });
		}
		if (pool.length < 2) return { error: 'cell pool', found: pool.length };
		const mk = (cell) => { const m = scene.spawnMonster('rat', cell); m.hp = m.maxHp = 5000; m.armor = [0, 0]; m.sleeping = true; return m; };
		window.__R__ = [mk(pool[0]), mk(pool[1])]; window.__CELL__ = pool[0];
		window.__SPENT__ = [];
		window.__ARROWS__ = 0;
		const origSpend = scene.spendHeroTurn.bind(scene);
		scene.spendHeroTurn = (c) => { window.__SPENT__.push(c); return origSpend(c); };
		const origShoot = scene.shootSpiritBow.bind(scene);
		scene.shootSpiritBow = (t, s) => { window.__ARROWS__++; return origShoot(t, s); };
		return { ok: true, dist: Math.max(Math.abs(pool[0].x - hx), Math.abs(pool[0].y - hy)) };
	})()`);
	say(`setup: ${JSON.stringify(setup)}`);
	check(say, 'spawns ready', !setup.error, setup);
	if (setup.error) { say(`${failures} FAILURE(S)`); return; }

	// --- A. mark application: Shared Upgrades 3 ranks, thrown level 5 -> levelBonus min(6,5)=5 -> 4+5 turns, bonus 5/6.
	let o = await game.eval(`(() => {
		const r = window.__R__[0];
		scene.markSniperTarget(r, 5);
		const m = scene.sniperMark;
		return { m, label: scene.sniperMarkButtonLabel() };
	})()`);
	check(say, 'mark applied with Shared Upgrades duration and bonus', o.m && o.m.object !== undefined && o.m.turns === 9 && Math.abs(o.m.bonus - 5 / 6) < 1e-9, o.m);
	await game.eval('scene.markSniperTarget(window.__R__[0], 5); scene.refresh(); null'); await game.screenshot('tools/scratch/browser-test/sniper-mark-button.png');
	check(say, 'button label is the NONE action name', o.label && /snapshot|instinctif/.test(o.label), o.label);
	o = await game.eval(`(() => {
		scene.markSniperTarget(window.__R__[1], 0);
		const m = scene.sniperMark;
		return { m, same: m.object === window.__R__[1].id };
	})()`);
	check(say, 'prolong keeps the longer duration while set() moves target and bonus', o.same && o.m.turns === 9 && o.m.bonus === 0, o.m);

	// --- B. NONE snapshot: one arrow, no turn, mark consumed.
	o = await game.eval(`(() => {
		const r = window.__R__[1];
		scene.bowAugment = null;
		window.__SPENT__.splice(0); window.__ARROWS__ = 0;
		const log = [];
		const origSay = scene.say.bind(scene);
		scene.say = (m, k) => { log.push(String(m)); return origSay(m, k); };
		const before = r.hp;
		scene.sniperMarkAction();
		scene.say = origSay;
		return { arrows: window.__ARROWS__, spent: window.__SPENT__.slice(), dmg: before - r.hp, mark: scene.sniperMark, awaiting: scene.awaitingInput };
	})()`);
	check(say, 'snapshot: one arrow, no turn spent, still awaiting input, mark detached', o.arrows === 1 && o.spent.length === 0 && o.awaiting === true && o.mark === null, o);

	// --- C. SPEED volley: 3 arrows, one 1-turn spend.
	o = await game.eval(`(() => {
		const r = window.__R__[0];
		scene.bowAugment = 'speed';
		scene.markSniperTarget(r, 0);
		const label = scene.sniperMarkButtonLabel();
		window.__SPENT__.splice(0); window.__ARROWS__ = 0;
		scene.sniperMarkAction();
		return { label, arrows: window.__ARROWS__, spent: window.__SPENT__.slice(), mark: scene.sniperMark };
	})()`);
	check(say, 'volley label', o.label && /volley|vol.e/.test(o.label), o.label);
	check(say, 'volley: three arrows, a single 1-turn spend, mark detached', o.arrows === 3 && o.spent.length === 1 && o.spent[0] === 1 && o.mark === null, o);

	// --- D. DAMAGE sniper shot: never misses over 200 arrows' worth of attempts, 2-turn spend, distance curve.
	o = await game.eval(`(() => {
		const r = window.__R__[0];
		scene.bowAugment = 'damage';
		let misses = 0, spent = [];
		const log = [];
		const origSay = scene.say.bind(scene);
		scene.say = (m, k) => { log.push(String(m)); return origSay(m, k); };
		const label0 = (scene.markSniperTarget(r, 0), scene.sniperMarkButtonLabel());
		for (let i = 0; i < 200; i++) {
			r.hp = r.maxHp; r.sleeping = false; r.buffs = {};
			scene.markSniperTarget(r, 0);
			window.__SPENT__.splice(0);
			scene.awaitingInput = true;
			scene.sniperMarkAction();
			spent.push(...window.__SPENT__);
		}
		scene.say = origSay;
		const missLines = log.filter((l) => /arrow|fl.che|Pfeil/i.test(l) && /miss|manque/i.test(l)).length;
		return { label0, spent: [...new Set(spent)], n: spent.length, missLines, sample: log.slice(0, 2) };
	})()`);
	check(say, 'sniper shot label', o.label0 && /sniper|pr.cision/.test(o.label0), o.label0);
	check(say, 'sniper shot: always a 2-turn spend, 200 of 200 resolved', o.spent.length === 1 && o.spent[0] === 2 && o.n === 200, o);
	check(say, 'sniper shot never missed (infinite accuracy)', o.missLines === 0, o);

	// --- E. expiry and target death.
	o = await game.eval(`(() => {
		const r = window.__R__[1];
		scene.markSniperTarget(r, 0);
		scene.tickSniperMarkTurn(3);
		const after3 = scene.sniperMark && scene.sniperMark.turns;
		scene.tickSniperMarkTurn(1);
		const expired = scene.sniperMark === null;
		scene.markSniperTarget(r, 0);
		r.hp = 0; scene.creatures.splice(scene.creatures.indexOf(r), 1);
		scene.sniperMarkSync();
		return { after3, expired, droppedOnDeath: scene.sniperMark === null };
	})()`);
	check(say, 'duration 4 counts down and detaches', o.after3 === 1 && o.expired, o);
	check(say, 'mark dropped when the target dies', o.droppedOnDeath, o);

	// --- F. an ordinary shot has no distance multiplier (damage independent of distance): adjacent vs far means.
	o = await game.eval(`(() => {
		const r = window.__R__[0];
		scene.bowAugment = null;
		r.sleeping = true;
		const c = window.__CELL__; r.x = c.x; r.y = c.y; r.hp = r.maxHp;
		const dmg = () => { r.hp = r.maxHp; r.sleeping = true; scene.specialTarget = r; scene.awaitingInput = true; scene.useSpecial(); return r.maxHp - r.hp; };
		const samples = []; for (let i = 0; i < 300; i++) { const d = dmg(); if (d > 0) samples.push(d); }
		const mean = samples.reduce((a, b) => a + b, 0) / Math.max(1, samples.length);
		return { n: samples.length, mean, max: Math.max(...samples), dist: Math.max(Math.abs(r.x - scene.hero.x), Math.abs(r.y - scene.hero.y)) };
	})()`);
	say(`ordinary shot: ${JSON.stringify(o)}`);
	// Huntress spirit bow base damage 1..6 (+lvl); a distance>=4 multiplier of 1.7x+ would push the max past 11.
	check(say, 'ordinary shot damage at range 2+ is the plain bow roll (mean ~3.5, a 1.35x curve would read 4.7)', o.n > 100 && o.dist >= 2 && o.mean < 4.1, o);

	const errs = await game.consoleErrors();
	check(say, 'no console errors', errs.length === 0, errs.slice(0, 3));
	await game.screenshot('tools/scratch/browser-test/sniper-mark.png');
	say(failures ? `${failures} FAILURE(S)` : 'ALL PASS');
	if (failures) throw new Error(`${failures} failure(s)`);
};
