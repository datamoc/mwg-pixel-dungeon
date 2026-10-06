import assert from 'node:assert/strict';

/**
 * The facade adapter (`src/adapters/combatSimulation.ts`) re-projects both fighters through
 * `combatState()` before the simulation rolls - an allowlist that keeps scene sprite/skeleton
 * graphs out of the core. Every field `rollDamage` reads must survive that projection, or the
 * facade path silently observes different data than the direct simulation path (ROADMAP R129:
 * `cloverChance`, `damageRollMultiplier`, `prepLevel` on the attacker; `barkskinLevel`,
 * `weaponDefense` on the defender).
 *
 * Each pin asserts the same scripted-RNG damage through the adapter and through
 * `simulation/combat` directly (lossless), plus a difference against the field-absent
 * baseline (sensitive - a field the seam ignored would pass the equality vacuously).
 */
export function verifyCombatFunnel(require, check) {
	const { rollDamage } = require('./simulation/combat');
	const { createCombatAdapter } = require('./adapters/combatSimulation');

	const hero = { id: 'hero-1', x: 1, y: 1, hp: 20, maxHp: 20, accuracy: 10, evasion: 5, damage: [3, 7], armor: [0, 0], buffs: {}, isHero: true };
	const foe = { id: 'rat-1', x: 2, y: 1, hp: 10, maxHp: 10, accuracy: 5, evasion: 6, damage: [1, 2], armor: [1, 1], buffs: {}, isHero: false };
	const minStub = { float: () => 0, normalRange: (min) => min, range: (min) => min, int: (min) => min };
	const maxStub = { float: (x) => 0.999999 * x, normalRange: (min, max) => max, range: (min, max) => max, int: (min, max) => max };

	/** Same scripted stub through both paths; stubs are stateless so draw order cannot differ. */
	function pinField(name, attacker, defender, stub) {
		const adapter = createCombatAdapter(stub);
		const plain = adapter.rollDamage(hero, foe);
		const carried = adapter.rollDamage(attacker, defender);
		assert.equal(carried, rollDamage(attacker, defender, stub), `${name} survives the funnel projection`);
		assert.notEqual(carried, plain, `${name} changes the roll (pin is sensitive)`);
	}

	check('funnel carries the plain baseline identically', () => {
		const adapter = createCombatAdapter(minStub);
		assert.equal(adapter.rollDamage(hero, foe), rollDamage(hero, foe, minStub));
	});

	check('funnel carries the clover alter chance', () => {
		pinField('cloverChance', { ...hero, cloverChance: 1 }, foe, minStub);
	});

	check('funnel carries the momentum damage multiplier', () => {
		pinField('damageRollMultiplier', { ...hero, damageRollMultiplier: 2 }, foe, minStub);
	});

	check('funnel carries the preparation level', () => {
		pinField('prepLevel', { ...hero, prepLevel: 2 }, foe, minStub);
	});

	check('funnel carries the barkskin level', () => {
		pinField('barkskinLevel', hero, { ...foe, barkskinLevel: 9 }, maxStub);
	});

	check('funnel carries the ghost weapon defense', () => {
		pinField('weaponDefense', hero, { ...foe, weaponDefense: 6 }, maxStub);
	});
}
