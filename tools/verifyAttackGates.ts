// Pins `simulation/attackGates.ts` (the extracted pre-roll gates of `Char.attack()`) and that the scene delegates to it. Run through `npm run test:gates`.
import { readFileSync } from 'node:fs';
import { attackGate } from '../src/simulation/attackGates';

let failed = 0;
const check = (name: string, ok: boolean): void => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; };
const never = { yogShielded: () => { throw new Error('read too early'); }, fistGuarded: () => { throw new Error('read too early'); } };
const open = { yogShielded: () => false, fistGuarded: () => false };

check('a focused Monk or Senior parries first, before any other gate is even read', attackGate({ kind: 'monk', buffs: { focus: 3 } }, never) === 'monkFocus' && attackGate({ kind: 'senior', buffs: { focus: 1 } }, never) === 'monkFocus');
check('an unfocused Monk is not gated', attackGate({ kind: 'monk', buffs: {} }, never) === null);
check('Yog is gated only while a fist lives, and the fist guard only for a YogFist', attackGate({ kind: 'yog', buffs: {} }, { yogShielded: () => true, fistGuarded: never.fistGuarded }) === 'yogShielded' && attackGate({ kind: 'yog', buffs: {} }, open) === null && attackGate({ kind: 'yogFist', buffs: {} }, { yogShielded: never.yogShielded, fistGuarded: () => true }) === 'fistGuarded' && attackGate({ kind: 'yogFist', buffs: {} }, open) === null);
check('the thunks run lazily: a plain mob reads neither guard', attackGate({ kind: 'rat', buffs: {} }, never) === null);
check('a neutral pylon is inert, an active one is not', attackGate({ kind: 'pylon', buffs: {}, pylonActive: false }, never) === 'pylonInert' && attackGate({ kind: 'pylon', buffs: {}, pylonActive: true }, never) === null);
check('a supercharged DM-300 ignores the attack, an ordinary one does not', attackGate({ kind: 'dm300', buffs: {}, dmSupercharged: true }, never) === 'dm300Supercharged' && attackGate({ kind: 'dm300', buffs: {} }, never) === null);
const scene = readFileSync('src/scenes/dungeon/combatResolution.ts', 'utf8');
check('the scene resolves these gates through the shared runtime (runAttackGate), with no inline copy of the checks left', /runAttackGate\(defender, \{ yogShielded:/.test(scene) && !/defender\.kind === 'pylon' && !defender\.pylonActive/.test(scene) && !/defender\.kind === 'dm300' && defender\.dmSupercharged\) \{/.test(scene));
const adapter = readFileSync('src/adapters/gameSimulation.ts', 'utf8');
check('the adapter dispatches an attack-gate command whose live guards stay behind a numeric handle', /kind: 'attack-gate'; defender: GateDefender; checksId: number/.test(adapter) && /case 'attack-gate':[\s\S]*?attackGate\(command\.defender, checks\)/.test(adapter) && /gateChecks\.delete\(checksId\)/.test(adapter));

if (failed > 0) { console.log(`verifyAttackGates: ${failed} FAILED`); process.exit(1); }
console.log('verifyAttackGates: OK');
