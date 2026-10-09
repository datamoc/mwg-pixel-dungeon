import { Actors } from 'mwg';
import { wandChargerTick, type WandChargerGates, type WandChargerState } from '../simulation/wandCharger';

const f = Math.fround;

/**
 * The wielded wand's shared pool: mwg's `Charges` (so every spend/refund/canAfford/save site stays
 * as it was), with its progress accumulated like Java's float32 `partialCharge`. `tick` runs one
 * `Charger.act()` on the pool's own state; `advance` keeps the pool's `advance(units of progress)`
 * contract for the non-Charger callers (Scroll of Recharging's partials, Tested Hypothesis), now in
 * float32. `Charges` keeps its counters private, so they are reached through the same two fields
 * `toJSON` serialises - `verifySimulation` pins that they are still there.
 */
export class WandCharges extends Actors.Charges {
	private internals(): { value: number; progress: number } {
		return this as unknown as { value: number; progress: number };
	}

	override advance(turns = 1): void {
		const self = this.internals();
		if (self.value >= this.max) return;
		self.progress = f(self.progress + f(turns));
		while (self.progress >= 1 && self.value < this.max) {
			self.progress = f(self.progress - 1);
			self.value++;
		}
		if (self.value >= this.max) self.progress = 0;
	}

	tick(gates: WandChargerGates): void {
		const self = this.internals();
		const state: WandChargerState = { cur: self.value, partial: self.progress, max: this.max };
		wandChargerTick(state, gates);
		self.value = state.cur;
		self.progress = state.partial;
	}

	static override fromJSON(options: { max: number; current?: number; regenRate: number }, data: { current: number; progress: number }): WandCharges {
		const pool = new WandCharges({ ...options, current: data.current });
		pool.internals().progress = data.progress;
		return pool;
	}
}
