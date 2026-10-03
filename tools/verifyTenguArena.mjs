#!/usr/bin/env node
/**
 * Live check for the Prison Boss Level's Tengu phase transition and arena jump (BACKLOG B3 / T57).
 * Run after `npm run build` with `node tools/verifyTenguArena.mjs [--browser chrome|firefox]`.
 *
 * Drives the real scene path through the cell spawn gate, the delayed pause-to-arena handoff,
 * a phase-two bracket jump, and an arena-state save/load. Java v3.3.8 removes Tengu while the
 * pause map is active, then re-adds him when the hero enters the hallway; this port keeps the
 * actor alive and repaints/teleports him when the hero retreats. The check pins that documented
 * reduction while ensuring the player lands on floor, Tengu lands inside the arena, and jumps
 * obey Java's 5-7 cell spacing and four-jump counter.
 */
import assert from 'node:assert/strict';
import { openGame } from './browserTest.mjs';

const arg = (name, fallback) => {
	const i = process.argv.indexOf(name);
	return i < 0 ? fallback : process.argv[i + 1];
};

const browser = arg('--browser', 'chrome');
const game = await openGame({ browser, height: 900 });
try {
	await game.startGame();
	const started = await game.eval(`(() => {
		const s = mwg.currentScene;
		s.depth = 10;
		s.deepestDepth = 10;
		s.enterLevel();
		const absentAtEntry = !s.creatures.some((c) => c.kind === 'tengu' && c.hp > 0);
		s.hero.x = 10; s.hero.y = 30;
		s.checkTenguFightStart();
		const tengu = s.creatures.find((c) => c.kind === 'tengu' && c.hp > 0);
		if (!tengu) throw new Error('Tengu did not spawn after the hero entered the prison cell');
		return { absentAtEntry, started: s.tenguFightStarted, phase: tengu.tenguPhase ?? 'cell' };
	})()`);
	assert.equal(started.absentAtEntry, true, 'Tengu should enter through the prison-cell trigger');
	assert.equal(started.started, true, 'the scene should latch the fight start');

	const arena = await game.eval(`(() => {
		const s = mwg.currentScene;
		const tengu = s.creatures.find((c) => c.kind === 'tengu' && c.hp > 0);
		tengu.tenguPhase = 'paused';
		s.checkTenguArenaRetreat();
		const staysPausedUntilRetreat = tengu.tenguPhase === 'paused';
		s.hero.x = 10; s.hero.y = 8;
		s.checkTenguArenaRetreat();
		return {
			staysPausedUntilRetreat,
			phase: tengu.tenguPhase,
			center: [tengu.x, tengu.y],
			heroCellPassable: s.level.passable(s.hero.x, s.hero.y),
			arenaFloorPassable: s.level.passable(10, 8),
			outsideArenaBlocked: !s.level.passable(31, 31),
		};
	})()`);
	assert.equal(arena.staysPausedUntilRetreat, true, 'the arena must not replace the Tengu cell before retreat');
	assert.equal(arena.phase, 'arena');
	assert.deepEqual(arena.center, [11, 3], 'Tengu returns at PrisonBossLevel.progress() arena center');
	assert.equal(arena.heroCellPassable, true, 'hero remains on a walkable cell after the arena paint');
	assert.equal(arena.arenaFloorPassable, true);
	assert.equal(arena.outsideArenaBlocked, true, 'arena paint walls the unused floor');

	const jump = await game.eval(`(() => {
		const s = mwg.currentScene;
		const tengu = s.creatures.find((c) => c.kind === 'tengu' && c.hp > 0);
		const old = { x: tengu.x, y: tengu.y };
		const bracket = Math.trunc(tengu.maxHp / 8);
		tengu.hp = bracket * 2 - 1;
		s.tenguBracketJump(tengu, bracket * 2);
		const heroDistance = Math.max(Math.abs(tengu.x - s.hero.x), Math.abs(tengu.y - s.hero.y));
		const oldDistance = Math.max(Math.abs(tengu.x - old.x), Math.abs(tengu.y - old.y));
		return {
			jumps: tengu.arenaJumps,
			phase: tengu.tenguPhase,
			position: [tengu.x, tengu.y],
			heroDistance,
			oldDistance,
			passable: s.level.passable(tengu.x, tengu.y),
			occupiedByTengu: s.creatureAt(tengu.x, tengu.y) === tengu,
		};
	})()`);
	assert.equal(jump.jumps, 1, 'a phase-two bracket crossing increments arenaJumps');
	assert.equal(jump.phase, 'arena');
	assert.ok(jump.heroDistance >= 5 && jump.heroDistance <= 7, `hero spacing was ${jump.heroDistance}`);
	assert.ok(jump.oldDistance >= 5, `old-position spacing was ${jump.oldDistance}`);
	assert.equal(jump.passable, true, 'the jump must stay inside the painted arena');
	assert.equal(jump.occupiedByTengu, true);
	const capped = await game.eval(`(() => {
		const s = mwg.currentScene, tengu = s.creatures.find((c) => c.kind === 'tengu');
		const old = [tengu.x, tengu.y];
		tengu.arenaJumps = 4;
		s.tenguArenaJump(tengu);
		const cappedState = { jumps: tengu.arenaJumps, position: [tengu.x, tengu.y], old };
		tengu.arenaJumps = 1;
		return cappedState;
	})()`);
	assert.deepEqual(capped, { jumps: 4, position: capped.old, old: capped.old }, 'Java caps Tengu at four arena jumps');

	await game.eval('mwg.currentScene.saveRun()');
	await game.eval(`(() => { const t = mwg.currentScene.creatures.find((c) => c.kind === 'tengu'); t.tenguPhase = 'paused'; t.arenaJumps = 0; })()`);
	await game.eval('mwg.currentScene.loadRun()');
	const restored = await game.eval(`(() => { const s = mwg.currentScene, t = s.creatures.find((c) => c.kind === 'tengu'); return { depth: s.depth, phase: t?.tenguPhase, jumps: t?.arenaJumps, pos: t && [t.x, t.y] }; })()`);
	assert.deepEqual(restored, { depth: 10, phase: 'arena', jumps: 1, pos: jump.position }, 'arena fight state must survive the production save/load path');
	assert.deepEqual(game.consoleErrors().filter((e) => !/Failed to load resource/.test(e)), [], 'the browser should report no console errors');
	console.log(`PASS [${browser}] Tengu cell start, pause/arena handoff, bracket jump, and arena save/load`);
} finally {
	await game.close();
}
