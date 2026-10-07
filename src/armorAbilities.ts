/**
 * The real armor abilities (`actors/hero/abilities/**`, tag `v3.3.8`) as data plus the pure
 * charge arithmetic around them. Behaviour lives in `dungeonScene.ts`; everything that can be
 * checked without a scene lives here.
 *
 * The authored numbers (which class owns which ability, its `baseChargeUse`, whether it takes a
 * target, and its three T4 talents) are rows in `src/content/talent-rules.mwl`, matching how this
 * port keeps SPD's data in MWL and its code in TypeScript.
 */
import type { ClassId } from './classes';
import { tableKey } from 'mwg/mwl';
import { cell, MWL_CONTENT, uniqueRows, typedTableMap } from './mwlContent';
import { armorAbilitiesRows } from './generated/mwlTableTypes';
import { eliminationMatchFactor } from './simulation/duelistAbilities';

/**
 * Java's `targetingPrompt()` return value, collapsed to what a caller has to know:
 * - `none`  - no prompt at all (Endure, Elemental Blast, Nature's Power); activating it uses the
 *             hero's own cell.
 * - `cell`  - always asks for a cell.
 * - `beacon`/`clone`/`hawk` - asks for a cell only in one state (Warp Beacon before a beacon
 *             exists, Shadow Clone with no clone out, Spirit Hawk with no hawk out); in the other
 *             state it acts on the hero's own cell, i.e. it behaves like `none`.
 */
export type ArmorAbilityTargeting = 'none' | 'cell' | 'beacon' | 'clone' | 'hawk';

export interface ArmorAbilityDef {
	id: string;
	classId: ClassId;
	/** `ArmorAbility.baseChargeUse`: 35 by default, overridden per ability (Endure 50, Wild
	 *  Magic/Death Mark/Spectral Blades/Elemental Strike 25, ...). */
	baseChargeUse: number;
	targeting: ArmorAbilityTargeting;
	/** The ability's own three T4 talents, in `talents()` order (no `HEROIC_ENERGY` here - that
	 *  one is universal and appended by `armorTalentDefinitions`). */
	talents: readonly string[];
}

/** `ClassArmor.charge` runs 0-100 and a class armor is created at 50 (`ClassArmor.upgrade()`). */
export const ARMOR_CHARGE_MAX = 100;
export const ARMOR_CHARGE_START = 50;
/**
 * `ClassArmor.Charger.act()`: `chargeGain = 100/500f` per `TICK`, i.e. 500 turns from empty to
 * full, times `RingOfEnergy.armorChargeMultiplier(target)` (this port's `ringEnergyMultiplier`,
 * which is that same `1.175^bonusLevel`). Gated on `Regeneration.regenOn()` - the `LockedFloor`
 * boss-arena lock - at the scene's `recoverArmorCharge`.
 */
export const ARMOR_CHARGE_PER_TURN = 100 / 500;

/** `ArmorAbility.chargeUse()`'s `HEROIC_ENERGY` table: reduced charge use by 12%/23%/32%/40%. */
const HEROIC_ENERGY_FACTORS = [1, 0.88, 0.77, 0.68, 0.6] as const;

const DEFINITIONS = typedTableMap(uniqueRows('armorAbilities', 'id', armorAbilitiesRows(MWL_CONTENT)), {
	key: (row) => cell('armorAbilities', 'id', row.id),
	value: (row) => {
		const def: ArmorAbilityDef = {
			id: cell('armorAbilities', 'id', row.id),
			classId: cell('armorAbilities', 'class', row.class) as ClassId,
			baseChargeUse: cell('armorAbilities', 'charge', row.charge),
			targeting: cell('armorAbilities', 'targeting', row.targeting) as ArmorAbilityTargeting,
			talents: (row.talents ?? []).filter((id) => id.length > 0),
		};
		return def;
	},
});

export function armorAbilityDef(id: string): ArmorAbilityDef | undefined {
	return DEFINITIONS.get(tableKey(id));
}

/**
 * Which of the real abilities this port can actually run end to end. Every ability in the authored
 * table has its real name, charge cost, targeting mode and T4 talent list, but an ability whose
 * `activate()` is not implemented has nothing to do when used, so it is deliberately **not**
 * offered: `armorAbilitiesFor()` returns the ported subset, and a class with an empty subset keeps
 * its armor ability unchosen (and its T4 pool ungranted, which is Java's own behavior while
 * `armorAbility == null`) rather than handing the player a choice that cannot be spent.
 *
 * Ported so far: the Warrior's three, the Rogue's Death Mark, Smoke Bomb and Shadow
 * Clone, the Huntress's Spectral Blades, Nature's Power and Spirit Hawk, the Mage's
 * Elemental Blast, Wild Magic and Warp Beacon, and the Duelist's Feint, Challenge and
	 * ElementalStrike, plus the Cleric's Trinity form selector and PowerOfMany's ally buff,
	 * summon, Barrier and direct-order paths. Every class offers its full set now. See `PORT_COVERAGE.md`'s
 * armor-ability rows.
 */
const PORTED_ARMOR_ABILITIES: ReadonlySet<string> = new Set(['heroicleap', 'shockwave', 'endure', 'deathmark', 'spectralblades', 'warpbeacon', 'smokebomb', 'naturespower', 'spirithawk', 'feint', 'shadowclone', 'challenge', 'elementalstrike', 'wildmagic', 'elementalblast', 'ascendedform', 'trinity', 'powerofmany']);

/** The implemented abilities for one class, in `HeroClass.armorAbilities()` order (the authored
 *  table's own row order, which `DEFINITIONS` preserves). */
export function armorAbilitiesFor(classId: ClassId): string[] {
	return [...DEFINITIONS.values()]
		.filter((def) => def.classId === classId && PORTED_ARMOR_ABILITIES.has(def.id))
		.map((def) => def.id);
}

/** Whether an ability is implemented well enough to be offered. */
/** Every authored ability for one class in the same order, ported or not: the hero-info
 * abilities tab (`WndHeroInfo.ArmorAbilityInfoTab`, R041) lists Java's full set as
 * read-only info, like Java, while offering stays on the ported subset above. */
export function allArmorAbilitiesFor(classId: ClassId): string[] {
	return [...DEFINITIONS.values()]
		.filter((def) => def.classId === classId)
		.map((def) => def.id);
}

export function armorAbilityIsPorted(id: string): boolean {
	return PORTED_ARMOR_ABILITIES.has(id);
}

/**
 * Whether an id names something this port knows as an armor ability at all - every authored row,
 * ported or not. Used to decide whether a saved ability id survives a load, so it is deliberately
 * wider than `armorAbilityDef`. `ratmogrify` is covered by its own `class: "any"` row (granted by
 * the Rat King, never offered), not by the `PORTED_ARMOR_ABILITIES` set.
 */
export function isKnownArmorAbility(id: string): boolean {
	return DEFINITIONS.has(id);
}

/** The real message key base - `.name`/`.short_desc`/`.desc` hang off it, and `.prompt` for the
 *  targeted ones. These are SPD's own strings (translated in every offered locale), which is why
 *  nothing here needs a `port.*` key.
 *
 *  The class segment is real: Java derives the key from the ability class's package
 *  (`Messages.get` lowercases `actors.hero.abilities.<package>.<Class>`), so the eighteen class
 *  abilities carry their class (`warrior.heroicleap`) while `Ratmogrify`, which lives directly in
 *  the `abilities` package, carries none (`actors.hero.abilities.ratmogrify`, tag `v3.3.8`
 *  `actors.properties:609`).
 *
 *  The tag also carries the Cleric bundle (`cleric.ascendedform`/`powerofmany`/`trinity`
 *  name/desc in 21-23 locales each), so no `port.*` override is needed: the locales
 *  missing a key fall back to the English base through the normal catalog fallback,
 *  like every other SPD string with a missing translation. */
export function armorAbilityKey(id: string, classId: ClassId): string {
	if (id === 'ratmogrify') return 'actors.hero.abilities.ratmogrify';
	return `actors.hero.abilities.${classId}.${id}`;
}

/**
 * `ArmorAbility.chargeUse(hero)` and the two per-ability overrides that change it:
 * `HeroicLeap.chargeUse()`'s `0.84^points` in `DOUBLE_JUMP` while its `DoubleJumpTracker` is up,
 * and `DeathMark.chargeUse()`'s `0.707^points` in `DOUBLE_MARK` while `DoubleMarkTracker` is armed
 * (30/50/65/75% off at rank 1-4). Both are keyed off the ability id rather than left to the caller,
 * because each is an override on that ability alone - every other ability inherits the base
 * implementation - and the `HEROIC_ENERGY` table applies underneath both, in Java's own order
 * (`super.chargeUse(hero)` first, then the override's multiplier).
 */
export function armorChargeUse(
	def: ArmorAbilityDef,
	options: {
		heroicEnergyRank: number;
		doubleJumpArmed?: boolean;
		doubleJumpRank?: number;
		doubleMarkArmed?: boolean;
		doubleMarkRank?: number;
		shadowStepArmed?: boolean;
		shadowStepRank?: number;
		hawkSummoned?: boolean;
		cloneSummoned?: boolean;
		powerOfManyLightAlly?: boolean;
		eliminationMatchArmed?: boolean;
		eliminationMatchRank?: number;
	},
): number {
	const heroicEnergy = HEROIC_ENERGY_FACTORS[Math.min(4, Math.max(0, options.heroicEnergyRank))] ?? 1;
	let chargeUse = def.baseChargeUse * heroicEnergy;
	const rank = (points: number | undefined) => Math.min(4, Math.max(0, points ?? 0));
	if (def.id === 'heroicleap' && options.doubleJumpArmed) {
		chargeUse *= Math.pow(0.84, rank(options.doubleJumpRank));
	}
	if (def.id === 'deathmark' && options.doubleMarkArmed) {
		chargeUse *= Math.pow(0.707, rank(options.doubleMarkRank));
	}
	//`SmokeBomb.chargeUse()`: while the hero is invisible, 16/30/41/50% off.
	if (def.id === 'smokebomb' && options.shadowStepArmed) {
		chargeUse *= Math.pow(0.84, rank(options.shadowStepRank));
	}
	//`SpiritHawk.chargeUse()`: an order to an already-summoned hawk is free. Note this is an
	//absolute zero, not a discount - it applies with or without `HEROIC_ENERGY`.
	if (def.id === 'spirithawk' && options.hawkSummoned) {
		chargeUse = 0;
	}
	//`ShadowClone.chargeUse()`: directing an existing clone is likewise free.
	if (def.id === 'shadowclone' && options.cloneSummoned) {
		chargeUse = 0;
	}
	//`PowerOfMany.chargeUse()`: directing its existing `LightAlly` costs no charge.
	if (def.id === 'powerofmany' && options.powerOfManyLightAlly) chargeUse = 0;
	//`Challenge.chargeUse()`: `ELIMINATION_MATCH` multiplies by `0.84^points` while its
	//tracker is up. It stacks with (not instead of) `HEROIC_ENERGY`, which already ran above.
	if (def.id === 'challenge' && options.eliminationMatchArmed) {
		chargeUse *= eliminationMatchFactor(options.eliminationMatchRank ?? 0);
	}
	return chargeUse;
}
