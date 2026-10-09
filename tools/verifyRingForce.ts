import assert from 'node:assert/strict';
import { unarmedDamageRange, isUnarmedWeapon } from '../src/simulation/ringForce';
import { ringForceBonus } from '../src/items/ringModifiers';
import { weaponCombat } from '../src/items/catalog';
import { rollDamage } from '../src/simulation/combat';
import { baseCreature } from '../src/combat';
import type { SimulationRandom } from '../src/simulation/random';

// Independent edge pins from RingOfForce.java (v3.3.8): low/capped effective
// tier, the STR-18 kink, negative/zero bonus, and presence under MagicImmune.
assert.deepEqual(unarmedDamageRange(10, false, 0), [1, 2]);
assert.deepEqual(unarmedDamageRange(7, false, 0), [1, 1]);
assert.deepEqual(unarmedDamageRange(10, true, 1), [2, 12]);
assert.deepEqual(unarmedDamageRange(18, true, 1), [6, 36]);
assert.deepEqual(unarmedDamageRange(22, true, 2), [8, 49]);
assert.deepEqual(unarmedDamageRange(19, true, 1), [6, 38]);
assert.deepEqual(unarmedDamageRange(22, true, 0), [1, 10]);
assert.deepEqual(unarmedDamageRange(22, true, -2), [0, 6]);
const force = { id: 'ring_force', level: 0, cursed: false, identified: true };
assert.equal(ringForceBonus(force), 1);
assert.equal(ringForceBonus(force, true), 0);
assert.deepEqual(unarmedDamageRange(22, true, ringForceBonus(force, true)), [1, 10]);
assert.equal(isUnarmedWeapon(undefined), false, 'real class starter is armed');
assert.equal(isUnarmedWeapon('startingWeapon'), false, 'legacy starter is armed');
assert.equal(isUnarmedWeapon('unarmed'), true);
assert.deepEqual(weaponCombat('unarmed', 5, 12), { min: 1, max: 1, accuracy: 1, delay: 1, reach: 1, defense: 0 });

// Exercise the real combat rule: bare hands must neither widen the range with
// excess STR nor consume that extra random roll. A weapon remains unchanged.
let draws = 0;
const random = {
	float: () => 0.75,
	normalRange: (_min: number, max: number) => { draws++; return max; },
} as unknown as SimulationRandom;
const hero = baseCreature({ id: 'hero', x: 0, y: 0, hp: 20, maxHp: 20, accuracy: 10, evasion: 5,
	damage: unarmedDamageRange(22, true, 2), armor: [0, 0], isHero: true, str: 22 });
const rat = baseCreature({ id: 'rat', x: 1, y: 0, hp: 100, maxHp: 100, accuracy: 5, evasion: 2,
	damage: [1, 4], armor: [0, 0] });
assert.equal(rollDamage(hero, rat, random), 49);
assert.equal(draws, 2, 'one zero Barkskin query and one base damage roll, no excess-STR roll');
hero.strReq = 10;
draws = 0;
assert.equal(rollDamage(hero, rat, random), 61);
assert.equal(draws, 3, 'armed path retains its excess-STR roll');
console.log('PASS RingOfForce ranges, presence/immunity, starter identity, neutral metadata and unarmed combat draw gate');
