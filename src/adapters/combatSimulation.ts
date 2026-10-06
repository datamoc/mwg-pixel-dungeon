import type { Combatant } from '../simulation/combatState';
import type { SimulationRandom } from '../simulation/random';
import { rollHit, rollDamage } from '../simulation/combat';
import type { BuffId, BuffState } from '../simulation/buffs';
import { runBuffApply, runBuffTick } from './gameSimulation';

/** The facade hands the rolls a copy with re-created mutable containers (the buff map,
 * damage and armor ranges), as the field list did before it. A spread, not a list: every
 * `Combatant` field travels, including ones added later - the R129 audit caught the
 * allowlist silently dropping five fields, then a sixth (`ascensionBuffBlocked`, read by
 * `ascensionModFor` on the live `rollHit` path). */
function combatState(c: Combatant): Combatant {
	return {
		...c,
		damage: [...c.damage], armor: [...c.armor], buffs: { ...c.buffs },
	};
}

/** Keep the existing buff-map identity and key order for scene callers holding a reference. */
function commitBuffs(target: BuffState, next: BuffState): void {
	for (const id of Object.keys(target) as BuffId[]) {
		if (!Object.hasOwn(next, id)) delete target[id];
	}
	Object.assign(target, next);
}

export function createCombatAdapter(random: SimulationRandom) {
	return {
		rollHit(attacker: Combatant, defender: Combatant, magic = false, surprise = false, accFactor = 1): boolean {
			return rollHit(combatState(attacker), combatState(defender), random, magic, surprise, accFactor);
		},
		rollDamage(attacker: Combatant, defender: Combatant): number {
			return rollDamage(combatState(attacker), combatState(defender), random);
		},
		addBuff(c: { buffs: BuffState }, id: BuffId, duration?: number) {
			const result = runBuffApply(c.buffs, id, duration, false);
			commitBuffs(c.buffs, result.buffs);
			return result.event;
		},
		reigniteBuff(c: { buffs: BuffState }, id: BuffId, duration?: number) {
			const result = runBuffApply(c.buffs, id, duration, true);
			commitBuffs(c.buffs, result.buffs);
			return result.event;
		},
		/** `scalingDepth` is Java's `Dungeon.scalingDepth()` for the depth-scaled DoT rolls. */
		tickBuffs(c: { buffs: BuffState; kind?: string; bleedTick?: number }, scalingDepth = 0): number {
			delete c.bleedTick;
			const result = runBuffTick(c.buffs, random, scalingDepth, c.kind === 'spinner');
			if (result.bleedTick !== null) c.bleedTick = result.bleedTick;
			commitBuffs(c.buffs, result.buffs);
			return result.damage;
		},
	};
}
