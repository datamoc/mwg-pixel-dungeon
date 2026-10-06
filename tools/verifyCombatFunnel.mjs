import assert from 'node:assert/strict';

/**
 * The facade adapter (`src/adapters/combatSimulation.ts`) copies both fighters through
 * `combatState()` before the simulation rolls. Every field the rolls read must survive
 * that copy, or the facade path silently observes different data than the direct
 * simulation path (ROADMAP R129: `cloverChance`, `damageRollMultiplier`, `prepLevel`,
 * `ascensionBuffBlocked` on the attacker; `barkskinLevel`, `weaponDefense` on the
 * defender - plus every field added later, which the spread carries by construction).
 *
 * Each pin asserts the same scripted-RNG damage through the adapter and through
 * `simulation/combat` directly (lossless), plus a difference against the field-absent
 * baseline (sensitive - a field the seam ignored would pass the equality vacuously).
 */
export function verifyCombatFunnel(require, check) {
	const { rollDamage, rollHit, setAscensionActive } = require('./simulation/combat');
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

	check('funnel carries the ascension blocklist flag', () => {
		//`ascensionModFor` reads the flag on the live `rollHit` path: with the
		//challenge on, a blocked rat rolls unmodified while an unblocked one of
		//the same kind takes the x10 table hit. The half-draw stub puts the
		//defender roll at 6, between the blocked 5 and the unblocked 50.
		const half = { ...minStub, float: (x) => 0.5 * x };
		const rat = { id: 'rat-2', x: 1, y: 1, hp: 10, maxHp: 10, accuracy: 10, evasion: 5, damage: [1, 2], armor: [0, 0], buffs: {}, isHero: false, kind: 'rat' };
		const guard = { ...foe, evasion: 12 };
		setAscensionActive(true);
		try {
			const adapter = createCombatAdapter(half);
			const blocked = adapter.rollHit({ ...rat, ascensionBuffBlocked: true }, guard);
			assert.equal(blocked, rollHit({ ...rat, ascensionBuffBlocked: true }, guard, half));
			const plain = adapter.rollHit(rat, guard);
			assert.equal(plain, rollHit(rat, guard, half));
			assert.notEqual(blocked, plain, 'the flag changes the roll (pin is sensitive)');
		} finally {
			setAscensionActive(false);
		}
	});
}
