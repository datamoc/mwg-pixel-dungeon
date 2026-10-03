import type { SimulationRandom } from './random';

/** The MWL-authored `CapeOfThorns` constants the step reads (`chargePerDamageBase/PerLevel`, `chargeCap`, `cooldownBase`, `levelCap`, `expPerLevelBase`). */
export interface CapeConstants {
	chargePerDamageBase: number;
	chargePerDamagePerLevel: number;
	chargeCap: number;
	cooldownBase: number;
	levelCap: number;
	expPerLevelBase: number;
}

export interface CapeState { level: number; charge: number; cooldown: number; exp: number }

export interface CapeStep {
	state: CapeState;
	/** The hit that still reaches the hero. */
	remaining: number;
	/** What the Thorns sent back at the attacker (0 unless the cape is radiating). */
	deflected: number;
	/** The `radiating` message fired (charge filled this hit). */
	radiated: boolean;
	/** The `levelup` message fired. */
	leveledUp: boolean;
}

/**
 * `CapeOfThorns.Thorns.proc()` (`items/artifacts/CapeOfThorns.java`, tag `v3.3.8`): with no cooldown the hit charges the cape by
 * `damage x (base + perLevel x level)`; filling the cap resets the charge and starts a `cooldownBase + level` radiation window. While radiating, a
 * `NormalIntRange(0, damage)` share of the hit is deflected back at the attacker and fed into the cape's experience, which levels it up at
 * `(level + 1) x expPerLevelBase` (below the level cap). One draw, only while radiating.
 */
export function capeOfThornsStep(state: CapeState, damage: number, k: CapeConstants, random: SimulationRandom): CapeStep {
	let { level, charge, cooldown, exp } = state;
	let radiated = false;
	let leveledUp = false;
	if (cooldown === 0) {
		charge += damage * (k.chargePerDamageBase + k.chargePerDamagePerLevel * level);
		if (charge >= k.chargeCap) {
			charge = 0;
			cooldown = k.cooldownBase + level;
			radiated = true;
		}
	}
	let remaining = damage;
	let deflected = 0;
	if (cooldown > 0) {
		deflected = random.normalRange(0, damage);
		remaining = damage - deflected;
		exp += deflected;
		const expToLevel = (level + 1) * k.expPerLevelBase;
		if (exp >= expToLevel && level < k.levelCap) {
			exp -= expToLevel;
			level += 1;
			leveledUp = true;
		}
	}
	return { state: { level, charge, cooldown, exp }, remaining, deflected, radiated, leveledUp };
}
