// R071 live check: dart/grim traps retarget the closest shootable char, fly a MissileSprite / shadow bolt and
// land their damage on arrival; a mob press under a TimeBubble is queued and flushed on whoever stands there.
// node tools/browserTest.mjs --script tools/scratch/r071-livecheck.mjs
import assert from 'node:assert/strict';

export default async (game) => {
	const ev = (body) => game.eval(body);
	const ok = (cond, label, detail) => { assert.ok(cond, `${label} ${detail === undefined ? '' : JSON.stringify(detail)}`); console.log('ok -', label); };
	await game.startGame();
	await game.waitFor('scene.awaitingInput');
	// A free visible cell 4 away from the hero for the trap, the hero stays put as the only char in range.
	const setup = await ev(`
		scene.creatures.filter((c) => !c.isHero).forEach((c) => { c.hp = 0; c.x = -9; c.y = -9; });
		let trap = null;
		for (const d of [[4,0],[-4,0],[0,4],[0,-4],[3,0],[-3,0],[0,3],[0,-3],[2,0],[-2,0]]) {
			const x = scene.hero.x + d[0], y = scene.hero.y + d[1];
			if (scene.level.inside(x,y) && scene.level.passable(x,y) && scene.fov.isVisible(x,y) && !scene.trapKinds.has(scene.level.index(x,y))) { trap = { x, y }; break; }
		}
		scene.hero.hp = scene.hero.maxHp = 100;
		return trap;`);
	ok(setup, 'found a visible trap cell', setup);
	// 1. unattended poison dart retargets the hero: a projectile flies, damage lands only on arrival.
	const r1 = await ev(`
		const { x, y } = ${JSON.stringify(setup)};
		const cell = scene.level.index(x, y);
		scene.trapKinds.set(cell, 'poisonDart'); scene.spentTrapCells.delete(cell);
		const hp0 = scene.hero.hp;
		scene.triggerUnattendedTrapAt(x, y);
		return { flying: scene.projectiles.length, hpAfterFire: scene.hero.hp, hp0 };`);
	ok(r1.flying === 1 && r1.hpAfterFire === r1.hp0, 'dart flies first, no damage yet', r1);
	await game.screenshot('tools/scratch/browser-test/r071-dart-flight.png');
	await game.waitFor('scene.projectiles.length === 0');
	const r1b = await ev(`return { hp: scene.hero.hp, poison: scene.hero.buffs.poison ?? 0 }`);
	ok(r1b.hp < 100 && r1b.poison > 0, 'dart landed: damage and poison', r1b);
	// 2. Grim retargets the hero through a shadow bolt.
	const r2 = await ev(`
		const { x, y } = ${JSON.stringify(setup)};
		const cell = scene.level.index(x, y);
		scene.trapKinds.set(cell, 'grim'); scene.spentTrapCells.delete(cell);
		scene.hero.hp = 100;
		scene.triggerUnattendedTrapAt(x, y);
		return { flying: scene.projectiles.length, hp: scene.hero.hp };`);
	ok(r2.flying === 1 && r2.hp === 100, 'grim bolt flies, damage deferred', r2);
	await game.waitFor('scene.projectiles.length === 0');
	const r2b = await ev(`return scene.hero.hp`);
	ok(r2b <= 20 && r2b > 0, 'grim hit for ~90% of max (capped, not lethal)', r2b);
	// 3. Tengu stepping on a tenguDart retargets the hero instead of just spending.
	const r3 = await ev(`
		const { x, y } = ${JSON.stringify(setup)};
		const cell = scene.level.index(x, y);
		scene.trapKinds.set(cell, 'tenguDart'); scene.spentTrapCells.delete(cell);
		scene.hero.hp = 100;
		const m = scene.spawnMonster ? null : null;
		const tengu = { ...scene.creatures.find((c) => !c.isHero), kind: 'tengu', hp: 100, maxHp: 100, x, y, isNPC: false, isHero: false, buffs: {}, armor: 0 };
		scene.creatures.push(tengu);
		scene.triggerMobTrapAt(tengu);
		return { flying: scene.projectiles.length, spent: scene.spentTrapCells.has(cell), tenguHp: tengu.hp };`);
	ok(r3.flying === 1 && r3.spent && r3.tenguHp === 100, 'tengu trap retargets the hero, tengu untouched', r3);
	await game.waitFor('scene.projectiles.length === 0');
	ok(await ev('scene.hero.hp < 100'), 'tengu dart hurt the hero');
	// 4. Mob press under a TimeBubble is queued, then flushed on the occupant (not on the hero).
	const r4 = await ev(`
		const { x, y } = ${JSON.stringify(setup)};
		const cell = scene.level.index(x, y);
		scene.trapKinds.set(cell, 'wornDart'); scene.spentTrapCells.delete(cell);
		scene.hero.hp = 100; scene.timeBubbleTurns = 5; scene.timeBubblePresses.clear();
		const rat = scene.creatures.find((c) => !c.isHero && c.kind !== 'tengu');
		rat.hp = 20; rat.maxHp = 20; rat.x = x + (scene.level.passable(x + 1, y) ? 1 : -1); rat.y = y; rat.buffs = {};
		scene.moveTo(rat, { x, y });
		const queued = scene.timeBubblePresses.has(cell);
		const ratHpQueued = rat.hp, heroHpQueued = scene.hero.hp, spent = scene.spentTrapCells.has(cell);
		scene.flushTimeBubblePresses();
		return { queued, ratHpQueued, heroHpQueued, spent, ratHpAfter: rat.hp, heroAfter: scene.hero.hp, at: [rat.x, rat.y], trap: [x, y] };`);
	console.log('r4', JSON.stringify(r4));
	ok(r4.queued && r4.ratHpQueued === 20 && !r4.spent && r4.ratHpAfter < 20, 'mob press deferred under the bubble', r4);
	await game.waitFor('scene.projectiles.length === 0');
	ok(r4.heroAfter === 100, 'the flush did not hit the hero', r4);
	if (game.consoleErrors().length) throw new Error(`console errors: ${game.consoleErrors()[0]}`);
};
