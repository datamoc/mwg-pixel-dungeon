/**
 * The `Level.pressCell` trigger gate as a pure rule (`levels/Level.java`,
 * `levels/traps/Trap.java`, tag `v3.3.8`; R124): a press fires only a registered,
 * unspent trap under a non-levitating stepper - Java checks flight in `occupyCell`,
 * never in `pressCell` itself, and `Trap.trigger()` runs regardless of reveal state,
 * with only the secret's own reveal gated on it. Marking `disarmedByActivation`
 * ahead of `activate()` is the scene's write; the gateway trap never marks (its cell
 * stays live for the return trip), like the scene's existing `kind !== 'gateway'` cut.
 */
export interface TrapTriggerInputs {
	/** The stepper floats (`Levitation`, Java's `Char.flying`). */
	levitating: boolean;
	/** A trap is registered on the cell (`traps.get(cell)` non-null). */
	registered: boolean;
	/** The cell already fired (`spentTrapCells`). */
	spent: boolean;
	/** The cell is still secret. */
	secret: boolean;
	/** The registered trap kind (only `gateway` skips the spent mark). */
	kind: string;
}

export interface TrapTriggerPlan {
	/** The press fires the trap. */
	fire: boolean;
	/** The press reveals the cell's secret. */
	revealSecret: boolean;
	/** The firing cell is marked spent. */
	markSpent: boolean;
}

export function planTrapTrigger(inputs: TrapTriggerInputs): TrapTriggerPlan {
	const fire = !inputs.levitating && inputs.registered && !inputs.spent;
	return {
		fire,
		revealSecret: fire && inputs.secret,
		markSpent: fire && inputs.kind !== 'gateway',
	};
}
