// Pins the Brute/ArmoredBrute rage shield drains (`Brute.BruteRage.act()` /
// `ArmoredBrute.ArmoredRage.act()`, tag `v3.3.8`) and that the scene routes them
// through the shared helper. Java drains the shield via `absorbDamage`, outside
// `Char.damage()`, so the decay never scales with Doom - the HP-held pool itself
// stays the accepted stand-in. Run through `npm run test:brute-rage`.
import { readFileSync } from 'node:fs';
import { setAscensionActive, bruteRageDrain } from '../src/simulation/combat';
import { bruteRevival } from '../src/simulation/attackSoaks';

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

check('revival grants HT/2+4 (HT/2+1 armored), once, never on an execute', (() => {
	const fresh = bruteRevival({ kind: 'brute', maxHp: 40, hp: 0, hasRaged: false, heroExecuted: false });
	const armored = bruteRevival({ kind: 'armoredBrute', maxHp: 40, hp: 0, hasRaged: false, heroExecuted: false });
	return fresh.revive && fresh.hp === 24
		&& armored.revive && armored.hp === 21 && armored.armoredRageTicks === 0
		&& !bruteRevival({ kind: 'brute', maxHp: 40, hp: 0, hasRaged: true, heroExecuted: false }).revive
		&& !bruteRevival({ kind: 'brute', maxHp: 40, hp: 0, hasRaged: false, heroExecuted: true }).revive
		&& !bruteRevival({ kind: 'brute', maxHp: 40, hp: 1, hasRaged: false, heroExecuted: false }).revive;
})());

const seam = readFileSync(new URL('../../src/scenes/dungeon/actorTurnsHazards.ts', import.meta.url), 'utf8');
check('the monster-turn decay routes through the shared helper, Doom-free',
	(seam.match(/monster\.hp -= bruteRageDrain\(monster\);/g) ?? []).length === 2
	&& !/bruteRageDrain\(monster\), monster\)/.test(seam));
check('the armored decay body runs every third monster turn (spend 3*TICK)',
	/armoredRageTicks >= 3/.test(seam));

if (failed > 0) { console.error(`${failed} brute-rage check(s) failed`); process.exit(1); }
console.log('brute-rage drains: all checks pass');
