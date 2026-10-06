import type { ClassId } from './classes';
import { tableKey } from 'mwg/mwl';
import { cell, MWL_CONTENT, MWL_TRAIT_NODES, uniqueRows, typedTableMap } from './mwlContent';
import { armorAbilitiesRows, talentClassEntriesRows, talentSubclassEntriesRows } from './generated/mwlTableTypes';

export interface TalentDefinition {
	id: string;
	classId: ClassId;
	tier: 1 | 2 | 3 | 4;
	maxRank: 2 | 3 | 4;
}

const talentsOf = (row: { readonly talents?: readonly string[] }): string[] =>
	(row.talents ?? []).filter((id) => id.length > 0);

const CLASS_TALENT_ENTRIES = (() => {
	const entries = new Map<string, string[]>();
	for (const row of talentClassEntriesRows(MWL_CONTENT)) {
		const key = `${cell('talentClassEntries', 'class', row.class)}|${cell('talentClassEntries', 'tier', row.tier)}`;
		if (entries.has(key)) throw new Error(`MWL talent rule has duplicate class entry ${key}`);
		entries.set(key, talentsOf(row));
	}
	return entries;
})();
const SUBCLASS_TALENT_ENTRIES = new Map(uniqueRows('talentSubclassEntries', 'subclass', talentSubclassEntriesRows(MWL_CONTENT)).map((row) => [cell('talentSubclassEntries', 'subclass', row.subclass), talentsOf(row)]));

const TALENT_TREE_NODE = MWL_TRAIT_NODES.find((candidate) => candidate.attributes.id === 'talentTrees')!;
const TIER_THRESHOLD_TEXT = TALENT_TREE_NODE.children.find((child) => child.tag === 'effect' && child.attributes.apply_to === 'tier_thresholds')?.attributes.set;
if (TIER_THRESHOLD_TEXT === undefined) throw new Error('MWL talent rule is missing tier thresholds');
export const TALENT_TIERS = TIER_THRESHOLD_TEXT.split(',').map(Number);
if (TALENT_TIERS.length !== 6 || TALENT_TIERS.some((value) => !Number.isInteger(value) || value < 0)) throw new Error('MWL talent rule has invalid tier thresholds');

/** Class tier 3 exists only where the MWL authors a row (Cleric: CLEANSE/LIGHT_READING,
 * maxRank 3 each - `Talent.java`, tag `v3.3.8`); every other class resolves `?? []`.
 * Java merges class and subclass tier-3 talents into one tab (`TalentsPane` reads the
 * single `talents.get(2)` map), so the panel concatenates both lists (see below). */
/**
 * Whether the class authors its own tier-3 row. Java's tier-3 tab needs the
 * subclass choice first (`Hero.talentPointsAvailable(3)` returns 0 while
 * `subClass == NONE`); this port banks tier-3 points from level 13 with no
 * subclass gate, so a class-owned row opens the tab at the level threshold
 * instead of stranding them until (and unless) the choice is made. The talent
 * panel reads this (see its own comment there).
 */
export function hasClassTier3Row(classId: ClassId): boolean {
	return (CLASS_TALENTS[classId]?.[2] ?? []).length > 0;
}
export const CLASS_TALENTS: Record<ClassId, TalentDefinition[][]> = Object.fromEntries(
	(['warrior', 'mage', 'rogue', 'huntress', 'duelist', 'cleric'] as ClassId[]).map(classId => [classId, [1, 2, 3].map((tier) => (CLASS_TALENT_ENTRIES.get(`${classId}|${tier}`) ?? []).map(id => ({ id, classId, tier: tier as 1 | 2 | 3, maxRank: tier === 3 ? 3 : 2 })))])
) as Record<ClassId, TalentDefinition[][]>;
/**
 * Cleric tier-1 ids read their title/desc from `port.talent.*`, not the generated
 * catalog: the live checkout `tools/i18n-extract.mjs` reads predates the Cleric, so
 * `actors.hero.talent.satiated_spells.*` and friends exist only at tag `v3.3.8` and
 * ride port keys carrying SPD's own translations (see `portStrings.ts`). Every other
 * talent resolves through the catalog as before.
 */
const PORT_TALENT_IDS = new Set(['satiated_spells', 'holy_intuition', 'searing_light', 'shield_of_light',
	'enlightening_meal', 'recall_inscription', 'sunray', 'divine_sense', 'bless',
	'cleanse', 'light_reading',
	'holy_lance', 'hallowed_ground', 'mnemonic_prayer',
	'lay_on_hands', 'aura_of_protection', 'wall_of_light',
	'divine_intervention', 'judgement', 'flash',
	'body_form', 'mind_form', 'spirit_form',
	'beaming_ray', 'life_link', 'stasis']);
export function talentTitleKey(id: string): string {
	return PORT_TALENT_IDS.has(id) ? `port.talent.${id}.title` : `actors.hero.talent.${id}.title`;
}
export function talentDescKey(id: string): string {
	return PORT_TALENT_IDS.has(id) ? `port.talent.${id}.desc` : `actors.hero.talent.${id}.desc`;
}

/** T3 nodes are the two Java HeroSubClass branches already exposed by Advancement.
 *
 * `durable_tips` (Warden) is live in `missileDurabilityCost()` via `tippedDartUseDivisor`
 * (rot darts exempt, per their desc). `shared_enchantment` (Sniper) is
 * now wired in the thrown-hit path with its real proc gate (both live, both documented
 * with their exact formulas below).
 * The distinction was found in the 2026-09-09 hero-progression audit
 * (matches ROADMAP.md section 6's own "Implement rune transfer and shared-enchantment
 * behavior" line). The two entries were checked against `MissileWeapon.java`/`TippedDart.java`
 * (tag `v3.3.8`):
 * - `shared_enchantment`: `Random.Int(3) < points` (33%/67%/100% at rank 1/2/3) on a thrown
 *   missile's hit, re-invoking whatever enchant is on the hero's own equipped SpiritBow
 *   directly against that hit (`bow.enchantment.proc(...)`) - a deliberate, narrow exception
 *   real Java carves out specifically because `MissileWeapon` normally has no enchant
 *   mechanism of its own (weapon enchants are melee-only). This port's enchant procs are
 *   hard-coded `weaponAffix ===` branches inside `attack()`/`heroOnHit()`; the explicit
 *   ranged attack mode now reuses only that enchantment branch for the talent roll, while
 *   melee-only hero bonuses remain gated out.
 * - `durable_tips`: `use /= (1 + points)` on `TippedDart.durabilityPerUse()` (2x/3x/4x total
 *   durability at rank 1/2/3) - live in `missileDurabilityCost()` via `tippedDartUseDivisor`
 *   (rot darts exempt, per their desc), now that the `TippedDart` item exists. */
export const SUBCLASS_TALENTS: Record<string, string[]> = Object.fromEntries(SUBCLASS_TALENT_ENTRIES);

export function subclassTalentDefinitions(subclass: string, classId: ClassId): TalentDefinition[] {
	return (SUBCLASS_TALENTS[subclass] ?? []).map(id => ({ id, classId, tier: 3, maxRank: 3 }));
}

/**
 * Tier 4 is the armor-ability tier. `HeroClass.armorAbilities()` gives every class three
 * (`Talent.java`, tag `v3.3.8`: "Heroic Leap T4"/"Shockwave T4"/"Endure T4" and their five
 * siblings), each an `ArmorAbility` whose own `talents()` returns its three T4 talents followed
 * by the universal `HEROIC_ENERGY` - `Talent.initArmorTalents()` writes exactly that array into
 * tier 4. All four are rank-4 talents (`Talent(17, 4)` and friends: the second constructor
 * argument is `maxPoints`), against tier 3's 3 and tiers 1/2's 2.
 *
 * The Cleric's three (`Trinity`/`PowerOfMany`/`AscendedForm`) carry a row below with Java's own
 * charge/targeting/talent values (tag `v3.3.8`), kept for citation the same way every other
 * unported number in this port still comes from the real source. `AscendedForm`'s base shield
 * window and the common Ascended spell-cast shield/history are live, as are the implemented
 * DivineIntervention/Judgement/Flash tome spells. Trinity and PowerOfMany are offered with
 * the partial slices their `PORT_COVERAGE.md` rows state, rather than silently absent.
 */
const ARMOR_ABILITY_ROWS = uniqueRows('armorAbilities', 'id', armorAbilitiesRows(MWL_CONTENT));
const ARMOR_ABILITY_TALENT_ENTRIES = typedTableMap(ARMOR_ABILITY_ROWS, {
	key: (row) => cell('armorAbilities', 'id', row.id),
	value: (row) => talentsOf(row),
});

/** Per-class ability ids in the authored table's own row order, which is
 *  `HeroClass.armorAbilities()`'s order (`HeroicLeap`, `Shockwave`, `Endure`, ...). */
export const ARMOR_ABILITIES: Record<ClassId, string[]> = Object.fromEntries(
	(['warrior', 'mage', 'rogue', 'huntress', 'duelist', 'cleric'] as ClassId[]).map(classId => [
		classId,
		ARMOR_ABILITY_ROWS.filter((row) => row.class === classId).map((row) => cell('armorAbilities', 'id', row.id)),
	]),
) as Record<ClassId, string[]>;

/** Every ability an `armorAbilities` row covers, i.e. those this port can actually offer. */
export const ARMOR_ABILITY_TALENTS: ReadonlyMap<string, string[]> = ARMOR_ABILITY_TALENT_ENTRIES;

/** `Talent.initArmorTalents()`: the ability's own three T4 talents plus the universal
 *  `HEROIC_ENERGY`, all rank-4. An ability with no row yields nothing, which is what keeps an
 *  unported ability from being silently offered with an empty talent tree. Ratmogrify's row
 *  carries `class: "any"` (the Rat King grants it to any class, bypassing the class-gated
 *  offering), so it feeds this window for every hero while landing in no class's offer list. */
export function armorTalentDefinitions(ability: string, classId: ClassId): TalentDefinition[] {
	const own = ARMOR_ABILITY_TALENT_ENTRIES.get(tableKey(ability));
	if (own === undefined) return [];
	return [...own, 'heroic_energy'].map(id => ({ id, classId, tier: 4, maxRank: 4 }));
}
