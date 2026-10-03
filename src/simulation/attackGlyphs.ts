import { displacementProcChance, repulsionProcChance, stoneGlyphReduction } from './combat';
import type { SimulationRandom } from './random';

/** The plain facts the defender-glyph half of `Char.attack()` reads (tag `v3.3.8`): which of the two armor glyphs the defender wears and may use, the
 * attacker's accuracy, the defender's evasion and the armor proc multiplier (Arcana plus the aura term). */
export interface DefenderGlyphInputs {
	stone: boolean;
	displacement: boolean;
	damage: number;
	attackerAccuracy: number;
	defenderEvasion: number;
	procMultiplier: number;
}

export interface DefenderGlyphDecision { damage: number; displace: boolean }

/**
 * `Stone.proc()` cuts a landed hit by `ceil(damage x stoneGlyphReduction)`; `Displacement.proc()` (a 1-in-20 x arcana armor curse) then rolls once to teleport the
 * defender and replace the hit with zero. The scene performs the teleport (its free-cell search draws from the same stream), so only these two decisions are
 * made here, in the order the scene always drew them. Friendly's roll stays scene-side: it must come after the teleport's own draws.
 */
export function defenderGlyphDecision(i: DefenderGlyphInputs, random: SimulationRandom): DefenderGlyphDecision {
	let damage = i.damage;
	if (i.stone && damage > 0) damage = Math.ceil(damage * stoneGlyphReduction(i.attackerAccuracy, i.defenderEvasion, i.procMultiplier));
	const displace = i.displacement && random.chance(displacementProcChance(i.procMultiplier));
	return { damage, displace };
}

export interface RepulsionDecision { proc: boolean; power: number }

/**
 * `Repulsion.proc()` (`items/armor/glyphs/Repulsion.java`, tag `v3.3.8`): an adjacent attacker is shoved straight away with `round(2 * max(1, (level+1)/(level+5) * arcana))`
 * cells, on a `(level+1)/(level+5) * arcana` roll. One draw; the scene performs the shove cell by cell (it stops at walls and occupants).
 */
export function repulsionDecision(level: number, procMultiplier: number, random: SimulationRandom): RepulsionDecision {
	const chance = repulsionProcChance(level, procMultiplier);
	const proc = random.chance(chance);
	return { proc, power: proc ? Math.round(2 * Math.max(1, chance)) : 0 };
}

