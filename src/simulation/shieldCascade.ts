/** The hero's damage-soaking pools, as plain totals, in the order they drain. */
export interface ShieldPools {
	/** `WandOfLivingEarth.RockArmor`'s stored amount: blocks `ceil(damage / 2)` at most. */
	livingEarth: number;
	/** `BrokenSeal.WarriorShield` (already activated for this hit when its gate passed). */
	seal: number;
	blocking: number;
	ascended: number;
	base: number;
	/** `Berserk`'s shield (priority -1): consumed after every other pool. */
	rage: number;
}

export type ShieldTakes = ShieldPools;

/**
 * How one hit splits across the hero's shield pools (`Char.damage()` iterating `ShieldBuff`s, tag `v3.3.8`; this port's fixed order is documented in
 * `combatResolution.ts`): Living Earth blocks up to the ceil half, then each pool takes `min(total, what is left)`. Returns what each pool must give up -
 * the scene applies each take with `Barrier.absorb`, whose layered drain produces the same total.
 */
export function shieldCascade(damage: number, pools: ShieldPools): ShieldTakes {
	const livingEarth = Math.min(pools.livingEarth, Math.ceil(damage / 2));
	let left = Math.max(0, damage - livingEarth);
	const take = (total: number): number => {
		const blocked = Math.min(total, left);
		left -= blocked;
		return blocked;
	};
	const seal = take(pools.seal);
	const blocking = take(pools.blocking);
	const ascended = take(pools.ascended);
	const base = take(pools.base);
	const rage = take(pools.rage);
	return { livingEarth, seal, blocking, ascended, base, rage };
}
