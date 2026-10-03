#!/usr/bin/env node
/**
 * Live B3 check for YogFist.die() -> YogDzewa.processFistDeath() integration.
 * Run after npm run build:
 *
 *   node tools/verifyYogFistDeath.mjs [--browser chrome|firefox|both]
 *
 * The setup uses the real Halls entrance seal and real spawned Yog/fist actors. It removes
 * excess fists as fixture setup, leaves one live fist at phase 4, and routes its death through
 * the production scene kill handler. The browser audio element's play call records that the
 * boss-bleed transition requests an OGG track; sound audibility is browser-policy dependent.
 */
import { openGame } from './browserTest.mjs';

const browsers = (() => {
	const index = process.argv.indexOf('--browser');
	const value = index >= 0 ? process.argv[index + 1] : 'chrome';
	return value === 'both' ? ['chrome', 'firefox'] : [value];
})();
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let failed = 0;
const check = (browser, name, ok, detail = '') => {
	if (!ok) failed++;
	console.log(`${ok ? 'PASS' : 'FAIL'} [${browser}] ${name}${detail ? ` - ${detail}` : ''}`);
};

for (const browser of browsers) {
	let game;
	try {
		game = await openGame({ browser, height: 900 });
		await game.startGame();
		await wait(1800);
		await game.eval(`(() => {
			const scene = mwg.currentScene;
			scene.depth = 25;
			scene.deepestDepth = 25;
			scene.enterLevel();
			return scene.depth;
		})()`);
		await wait(5500);
		const setup = await game.eval(`(() => {
			const scene = mwg.currentScene;
			const entrance = scene.entranceCell;
			let heroCell = null;
			for (let radius = 2; radius < 8 && !heroCell; radius++) {
				for (let dy = -radius; dy <= radius && !heroCell; dy++) {
					for (let dx = -radius; dx <= radius && !heroCell; dx++) {
						if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) continue;
						const x = entrance.x + dx, y = entrance.y + dy;
						if (scene.level.inside(x, y) && scene.level.passable(x, y) && !scene.creatureAt(x, y)) heroCell = {x, y};
					}
				}
			}
			if (!heroCell) throw new Error('no walkable cell away from the Halls entrance');
			scene.hero.x = heroCell.x;
			scene.hero.y = heroCell.y;
			scene.checkHallsBossSeal();
			const yog = scene.creatures.find((creature) => creature.kind === 'yog' && creature.hp > 0);
			if (!yog) throw new Error('Yog did not rise when the hero left the entrance');
			for (const oldFist of [...scene.creatures].filter((creature) => creature.kind === 'yogFist')) {
				scene.scheduler.remove(oldFist);
				scene.creatures.splice(scene.creatures.indexOf(oldFist), 1);
			}
			yog.yogPhase = 4;
			yog.yogSummonCd = 10;
			const offsets = [[-1,-1],[0,-1],[1,-1],[-1,0],[1,0],[-1,1],[0,1],[1,1]];
			const free = offsets.map(([dx, dy]) => ({x:yog.x + dx, y:yog.y + dy}))
				.filter((cell) => scene.level.passable(cell.x, cell.y) && !scene.creatureAt(cell.x, cell.y));
			if (free.length < 2) throw new Error('Yog arena has fewer than two free adjacent cells');
			const fist = scene.spawnMonster('yogFist', free[0]);
			fist.yogFistType = 'burning';
			fist.hp = 1;
			scene.hero.x = free[1].x;
			scene.hero.y = free[1].y;
			scene.refresh();
			scene.refreshHealthBars();
			return {hero:{x:scene.hero.x,y:scene.hero.y},yog:{x:yog.x,y:yog.y,phase:yog.yogPhase},fist:{kind:fist.kind,type:fist.yogFistType,hp:fist.hp},liveFists:scene.creatures.filter((c)=>c.kind==='yogFist'&&c.hp>0).length};
		})()`);
		check(browser, 'real Halls seal raised Yog and one live fist is present', setup.yog?.phase === 4 && setup.fist?.kind === 'yogFist' && setup.liveFists === 1, JSON.stringify(setup));

		const result = await game.eval(`(() => {
			const scene = mwg.currentScene;
			const played = [];
			const oldPlay = HTMLMediaElement.prototype.play;
			HTMLMediaElement.prototype.play = function() { played.push(this.src); return Promise.resolve(); };
			try {
				const fist = scene.creatures.find((creature) => creature.kind === 'yogFist' && creature.hp > 0);
				if (!fist) throw new Error('last live fist disappeared before its death');
				fist.hp = 0;
				scene.kill(fist, 'foe');
				scene.refreshHealthBars();
			} finally {
				HTMLMediaElement.prototype.play = oldPlay;
			}
			const yog = scene.creatures.find((creature) => creature.kind === 'yog' && creature.hp > 0);
			const oggPlays = played.filter((src) => src.startsWith('data:audio/ogg'));
			return {phase:yog?.yogPhase,summonCd:yog?.yogSummonCd,liveFists:scene.creatures.filter((c)=>c.kind==='yogFist'&&c.hp>0).length,bleedLatch:scene.bossBleedLatched,bossBleeding:scene.bossBleeding,playCalls:played.length,oggPlays:oggPlays.length,oggPrefix:oggPlays[0]?.slice(0,22) ?? null};
		})()`);
		check(browser, 'last-fist death opens phase 5 with Java summon debt', result.phase === 5 && result.summonCd === -15 && result.liveFists === 0, JSON.stringify(result));
		check(browser, 'boss bleed refresh requests the Halls finale music track', result.bleedLatch && result.bossBleeding && result.oggPlays > 0, JSON.stringify({bleedLatch:result.bleedLatch,bossBleeding:result.bossBleeding,playCalls:result.playCalls,oggPlays:result.oggPlays,oggPrefix:result.oggPrefix}));
		await wait(1800);
		await game.screenshot('tools/scratch/browser-test/yog-finalfist-live.png');
		check(browser, 'no console errors', game.consoleErrors().length === 0, game.consoleErrors().slice(0, 2).join(' | '));
	} catch (error) {
		check(browser, 'harness', false, error.stack ?? String(error));
	} finally {
		await game?.close();
	}
}

console.log(failed === 0 ? 'YOG FIST DEATH OK' : `YOG FIST DEATH FAILED (${failed})`);
process.exit(failed === 0 ? 0 : 1);
