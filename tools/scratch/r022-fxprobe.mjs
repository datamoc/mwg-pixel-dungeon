/** Temporary probe for the R022 live check: cast repeatedly, report what each round moved. */
import { join } from 'node:path';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const OUT = process.env.R022_OUT || 'tools/scratch/r022-live';

const SNAP = `(() => ({
	hp: scene.hero.hp, pos: [scene.hero.x, scene.hero.y], buffs: scene.hero.buffs,
	creatures: scene.creatures.map((c) => [c.id, c.kind, c.elementalType || null, c.x, c.y, c.hp]),
}))()`;

const ENSURE = `(() => {
	const alive = scene.creatures.find((c) => c.elementalType === 'chaos' && c.hp > 0);
	if (alive) return { ok: true, id: alive.id };
	const h = scene.hero;
	let spot = null;
	for (const r of [3, 4, 5, 2, 1, 6, 7]) for (let dy = -r; dy <= r && !spot; dy++) for (let dx = -r; dx <= r && !spot; dx++) {
		if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
		const x = h.x + dx, y = h.y + dy;
		if (!scene.level.inside(x, y)) continue;
		if (scene.level.passable(x, y) && !scene.creatureAt(x, y) && scene.fov.isVisible(x, y)) spot = { x, y };
	}
	if (!spot) return { ok: false, why: 'no free cell' };
	const m = scene.spawnMonster('elemental', spot);
	m.elementalType = 'chaos';
	m.sleeping = false;
	return { ok: true, id: m.id, spawned: true };
})()`;

export default async (game) => {
	await game.startGame();
	await sleep(3500);
	await game.screenshot(join(OUT, 'p2-00-before.png'));

	const interesting = [];
	for (let i = 0; i < 12; i++) {
		const mode = i % 2 === 0 ? 'ranged' : 'melee';
		const ensure = await game.eval(ENSURE);
		if (!ensure.ok) { console.log(`round ${i}: ${ensure.why}`); break; }
		const before = await game.eval(SNAP);
		await game.eval(`(() => { scene.hero.hp = scene.hero.maxHp; return 1; })()`);
		const after0 = await game.eval(SNAP);
		const run = await game.eval(mode === 'ranged'
			? `(() => { const m = scene.creatures.find((c) => c.elementalType === 'chaos' && c.hp > 0); if (!m) return { ok: false }; const hit = scene.elementalRangedTurn(m); return { ok: true, hit }; })()`
			: `(() => { const m = scene.creatures.find((c) => c.elementalType === 'chaos' && c.hp > 0); if (!m) return { ok: false }; scene['mobOnHit'](m, scene.hero, 0); return { ok: true, hit: true }; })()`);
		if (!run.ok) { console.log(`round ${i}: cast failed`); break; }
		await sleep(400);
		await game.screenshot(join(OUT, `p2-${String(i + 1).padStart(2, '0')}-${mode}-fx.png`));
		await sleep(700);
		const after = await game.eval(SNAP);
		const changed = ['hp', 'pos', 'buffs', 'creatures'].filter((k) => JSON.stringify(after0[k]) !== JSON.stringify(after[k]));
		const rec = { i, mode, changed, heroMoved: JSON.stringify(before.pos) !== JSON.stringify(after.pos),
			buffs: Object.keys(after.buffs), creatures: after.creatures.length };
		if (changed.length) interesting.push(rec);
		console.log(`round ${i} ${mode}: changed=${JSON.stringify(changed)} heroMoved=${rec.heroMoved} buffs=${JSON.stringify(rec.buffs)} creatures=${rec.creatures} heroPos=${JSON.stringify(after.pos)}`);
		await game.screenshot(join(OUT, `p2-${String(i + 1).padStart(2, '0')}-${mode}-after.png`));
	}
	console.log('INTERESTING ' + JSON.stringify(interesting));
	console.log(game.consoleErrors().length ? `ERRORS ${JSON.stringify(game.consoleErrors().slice(0, 5))}` : 'ERRORS none');
};
