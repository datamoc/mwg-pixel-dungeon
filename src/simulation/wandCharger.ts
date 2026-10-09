/**
 * `Wand.Charger.act()` / `recharge()` (`Wand.java`, tag `v3.3.8`), the per-turn passive recharge of
 * every carried wand, as one pure rule shared by the wielded pool and every spare wand:
 *
 * - `turnsToCharge = (float)(10f + 40f * Math.pow(scalingFactor, missingCharges))`, `scalingFactor`
 *   `0.875f` (`0.85f` with the Magical Holster);
 * - `if (Regeneration.regenOn()) partialCharge += (1f / turnsToCharge) * RingOfEnergy.wandChargeMultiplier(target)`;
 * - each `Recharging` buff then adds `CHARGE_BUFF_BONUS (0.25f) * remainder()` regardless of `regenOn()`;
 * - the whole recharge is skipped while `MagicImmune` is on the hero;
 * - whole points move to `curCharges`, and a full wand zeroes its partial.
 *
 * Java keeps `partialCharge` and every term of that sum in float32, so each one is rounded with
 * `Math.fround` here. The R013 `wands` parity stage (`tools/parity/run-parity.mjs --stage wands`)
 * pins this against the real `Charger.act()` bit for bit; before it, the shared float64 `Charges`
 * accumulator landed a charge a turn late wherever Java's float32 sum reaches 1.0, and every spare
 * wand reused the wielded wand's missing-charge rate instead of its own.
 */
export interface WandChargerState {
	cur: number;
	partial: number;
	max: number;
}

export interface WandChargerGates {
	/** `Charger.scalingFactor`: `NORMAL_RECHARGE_BASE` or the holster's `HOLSTER_RECHARGE_BASE`. */
	scalingFactor: number;
	/** `RingOfEnergy.wandChargeMultiplier(target)`, see `wandChargeMultiplier`. */
	multiplier: number;
	/** `Regeneration.regenOn()`: false under a locked floor's lock or on a vault level. */
	regenOn: boolean;
	/** `target.buff(MagicImmune.class) != null`. */
	magicImmune: boolean;
	/** `CHARGE_BUFF_BONUS * remainder()` summed over the live `Recharging` buffs, 0 without one. */
	rechargingBonus: number;
}

const f = Math.fround;

/** `Charger.recharge()`'s `turnsToCharge`. */
export function wandTurnsToCharge(missing: number, scalingFactor: number): number {
	return f(10 + 40 * Math.pow(f(scalingFactor), Math.max(0, missing)));
}

/**
 * `RingOfEnergy.wandChargeMultiplier()`: the float32 `1.175^bonus` the caller already computed
 * (`ringEnergyMultiplier`), times `1f + 0.2f * points / 3f` for a non-Cleric with Light Reading.
 */
export function wandChargeMultiplier(ringMultiplier: number, isCleric: boolean, lightReadingRank: number): number {
	let bonus = f(ringMultiplier);
	if (!isCleric && lightReadingRank > 0) bonus = f(bonus * f(1 + f(f(0.2 * Math.max(0, Math.min(3, lightReadingRank))) / 3)));
	return bonus;
}

/** One `Charger.act()`. */
export function wandChargerTick(state: WandChargerState, gates: WandChargerGates): void {
	if (state.cur < state.max && !gates.magicImmune) {
		const missing = Math.max(0, state.max - state.cur);
		if (gates.regenOn) state.partial = f(state.partial + f(f(1 / wandTurnsToCharge(missing, gates.scalingFactor)) * f(gates.multiplier)));
		if (gates.rechargingBonus > 0) state.partial = f(state.partial + f(gates.rechargingBonus));
	}
	while (state.partial >= 1 && state.cur < state.max) {
		state.partial = f(state.partial - 1);
		state.cur++;
	}
	if (state.cur === state.max) state.partial = 0;
}
