/**
 * R022 live check: ChaosElemental runs Java's real cursed-wand table from both of its call
 * sites (`ChaosElemental.meleeProc` through `mobOnHit`'s `chaosCursedEffect` seam with the FX
 * flag off, `ChaosElemental.rangedProc` through `elementalRangedTurn` with it on - both in
 * `Elemental.java` at tag v3.3.8), instead of the old `Random.element([...])` status stand-in.
 *
 * It wraps `scene.castCursedWandChaosEffect` with a recording pass-through, so each round
 * proves which seam fired and with which `fx` flag - Java's `meleeProc` shortcuts the FX step
 * (cone == null, hits only the defender), `rangedProc`'s `cursedZap` does not.
 *
 * Run from a built tree:  node tools/browserTest.mjs --script tools/scratch/r022-livecheck.mjs
 * Screenshots go to $R022_OUT (default tools/scratch/r022-live).
 *
 * Ten rounds (five ranged, five melee) each re-anchor the elemental, drop the hero to half
 * health, then diff a digest of everything an effect can move (hp, buffs, position, creatures,
 * terrain, log, blob volumes, hunger, gear, ground items) around the cast.
 */
import { join } from 'node:path';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const OUT = process.env.R022_OUT || 'tools/scratch/r022-live';

/** Everything an effect could plausibly move: hero state, the log, who exists where, the
 * terrain in a 13x13 window around the hero (forest fire, sinkhole, regrowth, seeds), the
 * ground-item list, hunger, hero disguise, and each `Blob`'s total volume - the gas/fire leg
 * (`randomGas`, `randomAreaEffect`, `forestFire`) changes nothing else this can see, and a
 * round that lands on a repeat of an already-applied buff would otherwise read as no change. */
const SNAP = `(() => {
	const lvl = scene.level, h = scene.hero;
	if (!h) return { missing: 'hero' };
	const cells = [];
	for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) {
		const x = h.x + dx, y = h.y + dy;
		if (x < 0 || y < 0 || x >= lvl.width || y >= lvl.height) continue;
		cells.push(lvl.get(x, y));
	}
	const blobs = ['fire', 'regrowth', 'plantGas', 'toxicGas', 'confusionGas', 'paralyticGas',
		'stenchGas', 'corrosiveGas', 'web', 'electricity', 'smokeScreen', 'inferno']
		.map((k) => { const b = scene[k]; return typeof b?.total === 'function' ? Math.round(b.total() * 100) / 100 : null; });
	return {
		hp: h.hp, pos: [h.x, h.y], buffs: h.buffs,
		log: ((scene.gameLog && scene.gameLog['blocks']) || []).map((b) => b.label.text),
		creatures: scene.creatures.map((c) => [c.id, c.kind, c.elementalType || null, c.x, c.y, c.hp]),
		terrain: cells.join(','),
		blobs, hunger: scene.hunger,
		gear: [scene.armorId, scene.armorCursed === true, scene.weaponAffix ?? null, h.heroDisguiseClass ?? null],
		items: (scene.groundItems || []).map((g) => [g.x, g.y, g.item ? (g.item.id ?? g.item.kind ?? null) : null]),
	};
})()`;

const KEYS = ['hp', 'pos', 'buffs', 'creatures', 'terrain', 'log', 'blobs', 'hunger', 'gear', 'items'];
const diffKeys = (a, b) => KEYS.filter((k) => JSON.stringify(a?.[k]) !== JSON.stringify(b?.[k]));
const buffDelta = (a, b) => {
	const before = new Set(Object.keys(a?.buffs ?? {})), after = new Set(Object.keys(b?.buffs ?? {}));
	return { added: [...after].filter((k) => !before.has(k)), removed: [...before].filter((k) => !after.has(k)) };
};

/** Records every dispatcher call without changing what it does. */
const INSTRUMENT = `(() => {
	window.__r022 = { calls: [], ids: [] };
	const orig = scene.castCursedWandChaosEffect;
	scene.castCursedWandChaosEffect = function (user, target, cell, fx) {
		window.__r022.calls.push({ user: user && user.id, target: target && target.id, cell: [cell && cell.x, cell && cell.y], fx: !!fx });
		return orig.call(this, user, target, cell, fx);
	};
	return true;
})()`;

/** A live chaos elemental within ranged reach of the hero, re-anchoring one that an earlier
 * round's effect teleported away (or spawning one when absent) - `elementalRangedTurn` only
 * reaches the table through `rangedTarget`, which needs `canTarget` at range 5. */
const ENSURE = `(() => {
	const h = scene.hero;
	let m = scene.creatures.find((c) => c.elementalType === 'chaos' && c.hp > 0);
	let spawned = false;
	let spot = null;
	for (const r of [3, 4, 5, 2, 1]) for (let dy = -r; dy <= r && !spot; dy++) for (let dx = -r; dx <= r && !spot; dx++) {
		if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
		const x = h.x + dx, y = h.y + dy;
		if (!scene.level.inside(x, y)) continue;
		const occupant = scene.creatureAt(x, y);
		if (occupant && occupant !== m) continue;
		if (scene.level.passable(x, y) && scene.fov.isVisible(x, y)) spot = { x, y };
	}
	if (!spot) return { ok: false, why: 'no free visible cell 1-5 from the hero' };
	if (!m) {
		m = scene.spawnMonster('elemental', spot);
		m.elementalType = 'chaos';
		spawned = true;
	} else if (m.x !== spot.x || m.y !== spot.y) {
		m.x = spot.x; m.y = spot.y;
		const sp = scene.sprite(m);
		if (sp && sp.position) sp.position.set(spot.x * 16, spot.y * 16);
	}
	m.sleeping = false;
	if (window.__r022 && !window.__r022.ids.includes(m.id)) window.__r022.ids.push(m.id);
	return { ok: true, id: m.id, at: [m.x, m.y], spawned };
})()`;

const CAST = (mode) => `(() => {
	const m = scene.creatures.find((c) => c.elementalType === 'chaos' && c.hp > 0);
	if (!m) return { ok: false, why: 'no live chaos elemental' };
	const before = window.__r022.calls.length;
	${mode === 'ranged'
		? `const hit = scene.elementalRangedTurn(m);`
		: `scene['mobOnHit'](m, scene.hero, 0); const hit = true;`}
	return { ok: true, hit, id: m.id, newCalls: window.__r022.calls.slice(before) };
})()`;

/** Puts the hero at half health *before* the round's baseline snapshot, so a healing or a
 * damaging effect shows up as a change (healing a full hero would read as no change), and so
 * the baseline itself is never disturbed by the cast. */
const PREP = `(() => {
	const h = scene.hero;
	if (h.maxHp < 500) h.maxHp = 500;
	h.hp = Math.max(1, Math.floor(h.maxHp / 2));
	return { hp: h.hp, maxHp: h.maxHp };
})()`;

export default async (game) => {
	await game.startGame();

	const boot = await game.eval(`(() => ({ ok: !!scene.hero, hp: scene.hero && scene.hero.hp, depth: scene.depth }))()`);
	if (!boot.ok) throw new Error('no hero after startGame');

	await game.eval(INSTRUMENT);
	const setup = await game.eval(ENSURE);
	if (!setup.ok) throw new Error(`setup failed: ${setup.why}`);
	await sleep(3500); // let the interlevel "Descente" curtain finish before the baseline shot
	await game.screenshot(join(OUT, 'r022-00-before.png'));

	const rounds = [];
	const ROUND_COUNT = 10;
	for (let i = 0; i < ROUND_COUNT; i++) {
		const mode = i % 2 === 0 ? 'ranged' : 'melee';
		// A round's own effect can move the caster (or the hero) out of reach; re-anchor and
		// retry so each round is testing the dispatch rather than the target selector.
		let ensure = null, run = null, before = null;
		for (let attempt = 0; attempt < 3 && !(run && run.hit === true); attempt++) {
			ensure = await game.eval(ENSURE);
			if (!ensure.ok) throw new Error(`round ${i}: ${ensure.why}`);
			await game.eval(PREP);
			before = await game.eval(SNAP);
			run = await game.eval(CAST(mode));
			if (!run.ok) throw new Error(`round ${i}: ${run.why}`);
		}
		await sleep(450);
		await game.screenshot(join(OUT, `r022-0${i + 1}-${mode}-fx.png`));
		await sleep(900);
		await game.screenshot(join(OUT, `r022-0${i + 1}-${mode}-after.png`));
		const after = await game.eval(SNAP);
		rounds.push({
			i, mode, hit: run.hit, caller: run.id,
			calls: run.newCalls,
			changed: diffKeys(before, after),
			buffs: buffDelta(before, after),
			newLog: (after.log || []).filter((l) => !(before.log || []).includes(l)),
		});
	}
	const allCalls = await game.eval('window.__r022.calls');
	const casterIds = await game.eval('window.__r022.ids');
	const errors = game.consoleErrors();
	const ranged = rounds.filter((r) => r.mode === 'ranged');
	const melee = rounds.filter((r) => r.mode === 'melee');
	const callFrom = (list, fx) => list.some((r) => r.calls.some((c) => c.fx === fx && casterIds.includes(c.user)));

	const checks = [
		['setup placed a chaos elemental in sight of the hero', setup.ok === true, JSON.stringify(setup)],
		['every round ran', rounds.length === ROUND_COUNT && rounds.every((r) => r.hit === true), JSON.stringify(rounds.map((r) => r.hit))],
		['elementalRangedTurn reached the table with fx:true (Java: cursedZap runs its FX step)',
			callFrom(ranged, true), JSON.stringify(ranged.map((r) => r.calls))],
		['mobOnHit reached the table with fx:false (Java: meleeProc shortcuts FX, cone == null)',
			callFrom(melee, false), JSON.stringify(melee.map((r) => r.calls))],
		['the caster was a chaos elemental on every call (a lethal effect may force a replacement mid-run)',
			allCalls.length > 0 && allCalls.every((c) => casterIds.includes(c.user)),
			JSON.stringify({ casterIds, calls: allCalls })],
		['every melee call was aimed at the hero',
			melee.every((r) => r.calls.every((c) => c.target === 'hero-1')), JSON.stringify(melee.map((r) => r.calls))],
		['ranged rounds changed game state', ranged.some((r) => r.changed.length > 0), JSON.stringify(ranged.map((r) => [r.changed, r.buffs]))],
		['melee rounds changed game state', melee.some((r) => r.changed.length > 0), JSON.stringify(melee.map((r) => [r.changed, r.buffs]))],
		['no console errors', errors.length === 0, errors.slice(0, 3).join(' | ')],
	];
	const failed = [];
	for (const [name, pass, detail] of checks) {
		console.log(`${pass ? 'PASS' : 'FAIL'} [chrome] R022 ${name}${detail ? ` - ${detail.slice(0, 400)}` : ''}`);
		if (!pass) failed.push(name);
	}
	for (const r of rounds) console.log(`      R022 round ${r.i} ${r.mode}: calls=${JSON.stringify(r.calls)} changed=${JSON.stringify(r.changed)} buffs=${JSON.stringify(r.buffs)}`);
	if (failed.length) throw new Error(`R022 live check failed: ${failed.join('; ')}`);
};
