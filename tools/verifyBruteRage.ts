// Pins the Brute/ArmoredBrute rage shield drains (`Brute.BruteRage.act()` /
// `ArmoredBrute.ArmoredRage.act()`, tag `v3.3.8`) and that the scene routes them
// through the shared helper. Run through `npm run test:brute-rage`.
import { readFileSync } from 'node:fs';
import { setAscensionActive, bruteRageDrain } from '../src/simulation/combat';

let failed = 0;
const check = (name: string, ok: boolean): void => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; };
const brute = (over: Record<string, unknown> = {}) => ({ kind: 'brute', ascensionBuffBlocked: false, ...over });

setAscensionActive(false);
check('with the challenge off both drains are flat (4 / 1)', bruteRageDrain(brute()) === 4
	&& bruteRageDrain(brute({ kind: 'armoredBrute' })) === 1);

setAscensionActive(true);
check('ascended Brute drains round(4 x 2.25) = 9', bruteRageDrain(brute()) === 9);
check('ascended ArmoredBrute drains round(2.25) = 2', bruteRageDrain(brute({ kind: 'armoredBrute' })) === 2);
check('an AscensionBuffBlocker holder drains flat even while ascended',
	bruteRageDrain(brute({ ascensionBuffBlocked: true })) === 4
	&& bruteRageDrain(brute({ kind: 'armoredBrute', ascensionBuffBlocked: true })) === 1);
check('an unlisted kind refuses instead of draining wrong', (() => {
	try { bruteRageDrain(brute({ kind: 'rat' })); return false; }
	catch { return true; }
})());
setAscensionActive(false);

const seam = readFileSync(new URL('../../src/scenes/dungeon/actorTurnsHazards.ts', import.meta.url), 'utf8');
check('the monster-turn decay routes through the shared helper',
	(seam.match(/monster\.hp -= doomDamage\(bruteRageDrain\(monster\), monster\)/g) ?? []).length === 2);

if (failed > 0) { console.error(`${failed} brute-rage check(s) failed`); process.exit(1); }
console.log('brute-rage drains: all checks pass');
