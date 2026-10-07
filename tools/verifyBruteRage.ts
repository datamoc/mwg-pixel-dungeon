// Pins the Brute/ArmoredBrute rage shield drains (`Brute.BruteRage.act()` /
// `ArmoredBrute.ArmoredRage.act()`, tag `v3.3.8`) and that the scene routes them
// through the shared helpers. The pool is a real ShieldBuff stand-in since R001b
// (`Creature.rageShield` in `absorbCreatureShields`, drained by `tickBruteRage`,
// `hp` pinned at `BRUTE_RAGE_ALIVE_HP` while it holds); Java drains it via
// `absorbDamage`, outside `Char.damage()`, so the decay never scales with Doom.
// Run through `npm run test:brute-rage`.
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

check('revival grants an HT/2+4 shield (HT/2+1 armored), once; a hero execute no longer vetoes a fresh Brute (corrected)', (() => {
	const fresh = bruteRevival({ kind: 'brute', maxHp: 40, hp: 0, hasRaged: false });
	const armored = bruteRevival({ kind: 'armoredBrute', maxHp: 40, hp: 0, hasRaged: false });
	return fresh.revive && fresh.shield === 24
		&& armored.revive && armored.shield === 21 && armored.armoredRageTicks === 0
		&& !bruteRevival({ kind: 'brute', maxHp: 40, hp: 0, hasRaged: true }).revive
		&& !bruteRevival({ kind: 'brute', maxHp: 40, hp: 1, hasRaged: false }).revive;
})());

const seam = readFileSync(new URL('../../src/scenes/dungeon/actorTurnsHazards.ts', import.meta.url), 'utf8');
check('the monster-turn decay drains the real pool through tickBruteRage with the statModifier drain, Doom-free',
	seam.includes('const tick = tickBruteRage(monster, amount);')
		&& /amount = bruteRageDrain\(monster\);/.test(seam)
		&& !/monster\.hp -= bruteRageDrain\(monster\);/.test(seam));
check('the armored decay body runs every third monster turn (spend 3*TICK)',
	/armoredRageTicks >= 3/.test(seam));

const pools = readFileSync(new URL('../../src/simulation/allyShields.ts', import.meta.url), 'utf8');
check('the rage pool absorbs through absorbCreatureShields ahead of HP and detaches on a heal above the pinned alive-HP',
	/creature\.rageShield = absorbed\.shield;/.test(pools) && /BRUTE_RAGE_ALIVE_HP/.test(pools)
		&& /if \(tick\.detached\) monster\.raged = false;/.test(seam));

if (failed > 0) { console.error(`${failed} brute-rage check(s) failed`); process.exit(1); }
console.log('brute-rage drains: all checks pass');
