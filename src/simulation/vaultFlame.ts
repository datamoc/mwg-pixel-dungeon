/**
 * VaultFlameTraps blob cadence (`actors/blobs/VaultFlameTraps.java` and
 * `levels/VaultLevel.java`'s `VaultFlameTrap`, tag `v3.3.8`).
 *
 * Scene-free kernel for the R058 actor work: the per-cell cooldown step that
 * re-seeds flame amounts, plus the evolve summary the later wiring will
 * render. Java's commented-out damage block (`Burning`, heap burn, plant
 * wither, terrain destroy) is dead code in v3.3.8 - the live `evolve()` only
 * alarms a hero standing in flame (`!!!` + BURNING cue) and bursts
 * `ElmoParticle`s on hero-visible flame cells with the shared 80ms throttle
 * - so the kernel reports exactly those two presentations and nothing else.
 *
 * The trap itself (`VaultFlameTrap`) is decoration: `canBeHidden = false`,
 * always revealed, `active = false`, and `activate()` is a no-op. `setupTrap`
 * plants the revealed trap, paints `INACTIVE_TRAP`, and arms the blob's three
 * cooldown arrays at the cell.
 */

/** Bundle keys the R058 wiring will persist (`storeInBundle`, tag `v3.3.8`). */
export const VAULT_FLAME_SAVE_KEYS = {
	afterTriggerCooldowns: 'after_trigger_cds',
	curCooldowns: 'cur_cooldowns',
	triggersAfterCooldown: 'triggers',
} as const;

/** The decoration trap's fixed presentation (`VaultFlameTrap`, tag `v3.3.8`). */
export const VAULT_FLAME_TRAP = {
	canBeHidden: false,
	active: false,
	revealed: true,
} as const;

export interface VaultFlameSeed {
	cell: number;
	amount: number;
}

/**
 * One `act()` worth of cooldown stepping over the armed cells
 * (`afterTriggerCooldowns[i] > -1`): a cell at 0 reloads from its
 * after-trigger cooldown, ticks down, and seeds its trigger amount on
 * reaching 0 - Java's letter, including the reload-then-tick order, which
 * fires a freshly-armed cell one tick later than a naive set-then-skip.
 * Returns the cells to seed; the caller owns the amount arrays.
 */
export function stepVaultFlameTimers(
	curCooldowns: Map<number, number>,
	afterTriggerCooldowns: Map<number, number>,
	triggersAfterCooldown: Map<number, number>,
): VaultFlameSeed[] {
	const seeds: VaultFlameSeed[] = [];
	for (const [cell, after] of afterTriggerCooldowns) {
		if (after <= -1) continue;
		let cur = curCooldowns.get(cell) ?? 0;
		if (cur <= 0) cur = after;
		cur -= 1;
		curCooldowns.set(cell, cur);
		if (cur <= 0) seeds.push({ cell, amount: triggersAfterCooldown.get(cell) ?? 0 });
	}
	return seeds;
}

export interface VaultFlameCell {
	cell: number;
	flame: number;
	heroPresent: boolean;
	visible: boolean;
}

export interface VaultFlameEvolve {
	/** Flame cells holding the hero: each plays the `!!!` + BURNING alarm. */
	alarms: number[];
	/** Visible flame cells: each bursts ten `ElmoParticle`s. */
	burstCells: number[];
	/** Whether the shared 80ms-throttled BURNING cue plays (any burst). */
	playSfx: boolean;
}

/**
 * One `evolve()` worth of presentation: the hero alarm fires per
 * hero-occupied flame cell regardless of visibility (Java checks the actor
 * before the FOV gate), while bursts - and the throttled cue with them -
 * need a hero-visible cell. The 80ms throttle itself rides
 * `vaultSfxAllowed` at the call site.
 */
export function summarizeVaultFlameEvolve(cells: readonly VaultFlameCell[]): VaultFlameEvolve {
	const alarms: number[] = [];
	const burstCells: number[] = [];
	for (const at of cells) {
		if (at.flame <= 0) continue;
		if (at.heroPresent) alarms.push(at.cell);
		if (at.visible) burstCells.push(at.cell);
	}
	return { alarms, burstCells, playSfx: burstCells.length > 0 };
}
