import type { Combatant } from '../simulation/combatState';
import type { SimulationRandom } from '../simulation/random';
import { rollHit, rollDamage } from '../simulation/combat';
import type { BuffId, BuffState } from '../simulation/buffs';
import { runBuffApply, runBuffTick } from './gameSimulation';

/** Explicit projection prevents a scene Creature's sprite/skeleton graph entering the core.
 * Lossless over every field `simulation/combat` reads: the attacker-side clover alter
 * (`Hero.java:699-705`), momentum multiplier (`MissileWeapon.damageRoll`), and Preparation
 * level (`Char.attack()` 404-412), plus the defender-side barkskin (`Char.drRoll`) and ghost
 * weapon (`DriedRose.GhostHero.drRoll`) DR rolls. Dropping any of them makes the facade path
 * silently observe different data than the direct simulation path (ROADMAP R129). */
function combatState(c: Combatant): Combatant {
	return {
		id: c.id, x: c.x, y: c.y, hp: c.hp, maxHp: c.maxHp,
		accuracy: c.accuracy, evasion: c.evasion,
		damage: [...c.damage], armor: [...c.armor], buffs: { ...c.buffs },
		isHero: c.isHero, isAlly: c.isAlly, boss: c.boss, miniboss: c.miniboss,
		kind: c.kind, kingPhase: c.kingPhase, isNPC: c.isNPC, allyKind: c.allyKind, sleeping: c.sleeping,
		champion: c.champion, str: c.str, strReq: c.strReq, armorStrPenalty: c.armorStrPenalty,
		raged: c.raged, championPower: c.championPower, berserkPower: c.berserkPower,
		cloverChance: c.cloverChance, damageRollMultiplier: c.damageRollMultiplier, prepLevel: c.prepLevel,
		barkskinLevel: c.barkskinLevel, weaponDefense: c.weaponDefense,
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
