// Pins `simulation/mobNotice.ts` (the port's `Mob.Wandering.detectionChance()`) over
// scripted draws, plus the two scene call sites that route through it.
// Run through `npm run test:pins`.
import { readFileSync } from 'node:fs';
import { mobDetectionNoticed } from '../src/simulation/mobNotice';

let failed = 0;
const check = (name: string, ok: boolean): void => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; };
// A draw below 1 notices, at or above 1 misses - the range only shapes the draw.
const noticed = (distance: number, stealth: number, draw: number): boolean =>
	mobDetectionNoticed(distance, stealth, () => draw);
check('a draw below 1 notices and a draw at or above 1 misses', noticed(4, 1, 0) === true && noticed(4, 1, 0.999) === true && noticed(4, 1, 1) === false && noticed(4, 1, 50) === false);
// The rule hands the roll distance/2 + stealth: capture pins the halves.
const seenRange = (distance: number, stealth: number): number => {
	let seen = -1;
	mobDetectionNoticed(distance, stealth, (range) => { seen = range; return 0; });
	return seen;
};
check('the roll range is distance/2 + stealth', seenRange(4, 1) === 3 && seenRange(10, 0) === 5 && seenRange(1, 2) === 2.5 && seenRange(0, 0) === 0);
check('both scene acquisitions route through the shared rule with one draw each', (() => {
	const s = readFileSync('src/scenes/dungeon/actorTurnsHazards.ts', 'utf8');
	return /mobDetectionNoticed\(Roguelike\.chebyshevDistance\(monster, allyTarget\),\s*\n?\s*this\.shadowCloneStealth\(allyTarget\), \(range\) => Random\.float\(range\)\)/.test(s)
		&& /mobDetectionNoticed\(Roguelike\.chebyshevDistance\(monster, this\.hero\),\s*\n?\s*this\.heroStealth\(\), \(range\) => Random\.float\(range\)\)/.test(s)
		&& !/Random\.float\(detectionRange\)/.test(s);
})());

if (failed > 0) { console.log(`verifyMobNotice: ${failed} FAILED`); process.exit(1); }
console.log('verifyMobNotice: OK');
