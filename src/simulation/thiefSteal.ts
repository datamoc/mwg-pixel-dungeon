/**
 * What a Thief (and Bandit, via `extends Thief`) or a CrystalMimic may take from the backpack - `Thief.steal()` / `CrystalMimic.steal()`
 * (`actors/mobs/Thief.java` 155-175, `CrystalMimic.java` 140-170, tag `v3.3.8`): `hero.belongings.randomUnequipped()` is a uniform
 * `Random.element(backpack.items)` (the equipped pieces are not in the backpack, gold and energy are not items), and the pick only counts
 * when it is not `unique` and `level() < 1`. A stackable stack gives up ONE unit (`Item.detach(Bag)` splits one off a stack of 2+).
 */

/** Port ids of the Java classes that set `unique = true` (see `items/heapBlastProof.ts` for the ground-kind view of the same list). */
const UNIQUE_IDS: ReadonlySet<string> = new Set([
	'amulet', 'brokenSeal', 'kingsCrown', 'tengusMask', 'lostBackpack', 'waterskin', 'cloak', 'holyTome', 'spiritBow', 'pickaxe', 'trinketCatalyst',
	'ironKey', 'goldenKey', 'crystalKey', 'wornKey', 'skeletonKey',
	'velvetPouch', 'scrollHolder', 'potionBandolier', 'magicalHolster',
	'potionStrength', 'potionMastery', 'elixirMight', 'elixirOfMight', 'scrollUpgrade', 'scrollEnchantment', 'magicalInfusion', 'stoneOfEnchantment',
	'candle', 'corpseDust', 'darkGold', 'dwarfToken', 'embers', 'escapeCrystal', 'seedRotberry',
]);

export interface StealCandidate {
	id: string;
	level?: number | undefined;
	sourceClass?: string | undefined;
}

/** `Item.unique` for a carried stack; trinkets (`Trinket extends Item`, unique) and the Mage's staff are recognised by shape. */
export function isUniqueItem(item: StealCandidate): boolean {
	return UNIQUE_IDS.has(item.id) || item.id.startsWith('trinket') || item.sourceClass === 'MagesStaff';
}

/** Ids that live outside Java's backpack: gold and alchemical energy are counters there, not items. */
const NOT_IN_BACKPACK: ReadonlySet<string> = new Set(['gold', 'energyCrystal']);

/** `randomUnequipped()` over the carried stacks (null when none): one uniform pick, no re-roll. */
export function randomUnequipped<T extends StealCandidate>(items: readonly T[], pick: (values: readonly T[]) => T | undefined): T | undefined {
	return pick(items.filter((item) => !NOT_IN_BACKPACK.has(item.id)));
}

/** `!toSteal.unique && toSteal.level() < 1`. */
export function canBeStolen(item: StealCandidate): boolean {
	return !isUniqueItem(item) && (item.level ?? 0) < 1;
}
