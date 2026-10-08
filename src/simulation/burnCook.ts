/**
 * `Burning.act()`'s backpack-cook rules (tag `v3.3.8`): the burn gate and the burnable-item
 * scan, extracted pure so the hero turn-end tick, the R106 water-occupancy forced tick and
 * the Java parity stage (`--stage heroturn`, ROADMAP R013/R124) all share one rule.
 */

/** One backpack item at the burn-cook boundary: the id and quantity the scan reads. */
export interface CookableItem {
	id: string;
	quantity: number;
}

/**
 * The burn gate (`Burning.java`, tag `v3.3.8`): each damaging hero tick increments
 * `burnIncrement`, then one `Random.Int(3)` draw (uniform over {0, 1, 2}) decides whether an
 * item burns - `roll < burnIncrement - 3`, so never before the 4th damaging tick (increment
 * 4: one third; 5: two thirds; 6+: certain), and the counter resets to 0 when it fires.
 * `roll3` is that single draw.
 *
 * **Bug fixed 2026-10-08 (the R124 extraction pass):** both scene sites drew mwg's
 * `Random.int(0, 2)` - an EXCLUSIVE upper bound, so {0, 1} instead of Java's {0, 1, 2} -
 * making the gate fire on a half instead of a third at increment 4 and *always* at
 * increment 5. `int(0, 3)` is Java's `Int(3)`.
 */
export function burnCookGate(increment: number, roll3: () => number): { cook: boolean; next: number } {
	const next = increment + 1;
	if (roll3() < next - 3) return { cook: true, next: 0 };
	return { cook: false, next };
}

/**
 * The burnable scan (`Burning.java`, tag `v3.3.8`): Java collects every non-unique Scroll,
 * MysteryMeat and FrozenCarpaccio directly in the backpack (never inside containers, never
 * in a lost inventory). `ScrollOfUpgrade` is the one unique scroll (`unique = true`,
 * `ScrollOfUpgrade.java:51`, tag v3.3.8) so it never burns - this port's bag has no unique
 * flag, so the id is excluded explicitly; its ids `scroll`/`scroll*` and `meat` are the rest
 * of the representable candidate set (no FrozenCarpaccio payload - the documented reduction).
 * **Bug fixed 2026-10-08 (found by the `heroturn` stage's hero-side Burning cases):** the
 * scan used to match `scrollUpgrade` too, letting the port burn upgrade scrolls Java
 * deliberately protects.
 */
export function burnCookCandidates<T extends CookableItem>(items: readonly T[]): T[] {
	return items.filter((item) => item.quantity > 0
		&& (item.id === 'scroll' || item.id.startsWith('scroll') || item.id === 'meat')
		&& item.id !== 'scrollUpgrade');
}
