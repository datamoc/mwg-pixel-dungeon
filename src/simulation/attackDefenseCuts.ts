import { shieldOfLightRange } from './clericSpells';
import type { SimulationRandom } from './random';

/** The plain facts of the pre-absorb damage cuts `Char.attack()` applies to a landed hit on the hero or a powered ally (tag `v3.3.8`). */
export interface DefenseCutInputs {
	damage: number;
	/** `Skeleton.attackProc()`: the attacker is a skeleton and the target wears the Holy Ward (hero only). */
	skeletonWard: boolean;
	/** `Char.defenseProc()`'s ShieldOfLight half: the tracker is up and its enemy is this attacker. */
	shieldOfLight: boolean;
	shieldOfLightRank: number;
}

/**
 * The Skeleton ward cut (2 less, never below zero) then ShieldOfLight's `NormalIntRange(min, 2*min)` cut (`min = 1 + points`), each only while damage is still
 * positive, in the order the scene always applied them. One draw happens only when ShieldOfLight actually cuts.
 */
export function defenseCuts(i: DefenseCutInputs, random: SimulationRandom): number {
	let damage = i.damage;
	if (i.skeletonWard && damage > 0) damage = Math.max(0, damage - 2);
	if (i.shieldOfLight && damage > 0) {
		const [min, max] = shieldOfLightRange(i.shieldOfLightRank);
		damage = Math.max(0, damage - random.normalRange(min, max));
	}
	return damage;
}
