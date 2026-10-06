import type { SimulationRandom } from './random';
import {
	pickConeOfColorsStatus, pickCursedCommonEffect, pickCursedEquipmentSlot, pickCursedRandomAreaEffect,
	pickCursedRareEffect, pickCursedTier, pickCursedUncommonEffect, pickCursedVeryRareEffect,
} from './cursedWand';

/**
 * The decision draws of `CursedWand.cursedZap()` (`items/wands/CursedWand.java`, tag `v3.3.8`) as one rule (R124 bucket 1).
 * Every roll draws in exactly the order the scene's inline `pick...((bound) => Random.int(bound))` calls did; the catalog
 * picks themselves stay `simulation/cursedWand.ts`'s, so there is one source of truth for the tables.
 * - `tier`: the 60/30/9/1 category roll. `area` / `cone`: `RandomAreaEffect` / `ConeOfColors` single picks.
 * - `effect`: `randomValidEffect`'s `do effect = pick while (!effect.valid())` loop for one tier. `valid` is the scene's own
 *   read of the live level and creatures (a target alive, a plant cell free, the caster being the hero, ...), reached through
 *   a `Handles` lease because a callback cannot be cloned into a journaled command; it never draws.
 * - `oneIn`: `Random.Int(n) == 0` (the burn/freeze and health-transfer coins, the ForestFire repeat check).
 * - `slot`: `CurseEquipment`'s preferred-slot pick. `disguise`: `HeroDisguise.fx()`'s re-roll until the class differs.
 */
export type CursedRollInputs =
	| { roll: 'tier' }
	| { roll: 'area' }
	| { roll: 'cone' }
	| { roll: 'effect'; tier: 'common' | 'uncommon' | 'rare' | 'veryRare'; randomPlantAllowed: boolean; hasValid: boolean }
	| { roll: 'oneIn'; n: number }
	| { roll: 'slot'; weaponEligible: boolean; weaponHasAffix: boolean; armorEligible: boolean; armorHasAffix: boolean }
	| { roll: 'disguise'; classes: readonly string[]; current: string };

export type CursedRollResult =
	| { roll: 'tier'; tier: ReturnType<typeof pickCursedTier> }
	| { roll: 'pick'; id: string }
	| { roll: 'oneIn'; hit: boolean }
	| { roll: 'slot'; slot: 'weapon' | 'armor' | undefined }
	| { roll: 'disguise'; id: string };

/** The live rejection test of an effect id (`CursedEffect.valid()`), true when the id may be used. */
export type CursedValidWorld = { valid: (effect: string) => boolean };

export function cursedRoll(inputs: CursedRollInputs, random: SimulationRandom, world: CursedValidWorld | null): CursedRollResult {
	const pick = (bound: number): number => random.int(0, bound);
	switch (inputs.roll) {
		case 'tier': return { roll: 'tier', tier: pickCursedTier(pick) };
		case 'area': return { roll: 'pick', id: pickCursedRandomAreaEffect(pick) };
		case 'cone': return { roll: 'pick', id: pickConeOfColorsStatus(pick) };
		case 'effect': {
			const one = (): string => inputs.tier === 'common' ? pickCursedCommonEffect(pick)
				: inputs.tier === 'uncommon' ? pickCursedUncommonEffect(pick, inputs.randomPlantAllowed)
				: inputs.tier === 'rare' ? pickCursedRareEffect(pick) : pickCursedVeryRareEffect(pick);
			let id = one();
			while (inputs.hasValid && !world!.valid(id)) id = one();
			return { roll: 'pick', id };
		}
		case 'oneIn': return { roll: 'oneIn', hit: random.int(0, inputs.n) === 0 };
		case 'slot': return { roll: 'slot', slot: pickCursedEquipmentSlot(inputs.weaponEligible, inputs.weaponHasAffix, inputs.armorEligible, inputs.armorHasAffix, pick) };
		case 'disguise': {
			let id: string;
			do id = inputs.classes[random.int(0, inputs.classes.length)]!;
			while (id === inputs.current);
			return { roll: 'disguise', id };
		}
	}
}
