import { contentCatalog, readTableMap, type MwlTableDefinition } from 'mwg/mwl';
import { gameData } from './generated/mwlContent';
import { armorGlyphsRows, bombRulesRows, consumableClassAliasesRows, consumableDescriptionKeysRows, consumableStatsRows, curseDefinitionsRows, equipmentDescriptionKeysRows, equipmentStatRulesRows, equipmentValueRulesRows, groundItemNameKeysRows, heroBaseStatsRows, heroLevelGrowthRows, itemActionKeysRows, itemAssetSourcesRows, itemCategoriesRows, itemEffectValuesRows, itemFramesRows, itemGroundKindAliasesRows, itemInstanceRulesRows, itemLimitsRows, itemNameKeysRows, itemSpecificFramesRows, itemUnitValuesRows, missileDefinitionsRows, missileDescriptionKeysRows, missileUpgradeRulesRows, monsterDepthStatsRows, questDefinitionsRows, ringClassAliasesRows, scenarioChaptersRows, scenarioQuestsRows, specialItemGroundKindsRows, specialItemInventoryRulesRows, startingWeaponFramesRows, unstableEnchantsRows, wandChargeRulesRows, wandDamageRulesRows, wandDefinitionsRows, wandFireblastRulesRows, wandRangeRulesRows, wandRegrowthRulesRows, wandWardRulesRows, weaponCombatRulesRows, weaponEnchantsRows } from './generated/mwlTableTypes';

/**
 * MWL source lives in a .mwl content file so designers can edit catalogue data without
 * touching TypeScript. `tools/compile-mwl.mjs` validates and compiles it before TypeScript;
 * the game imports only the generated data, while SPD-specific formulas and hooks remain in
 * this repository.
 */
export const MWL_CONTENT = contentCatalog(gameData);

export const MWL_RING_ITEMS = MWL_CONTENT.items;
export const MWL_MONSTERS = MWL_CONTENT.monsters;
export const MWL_CONSUMABLE_ITEMS = MWL_CONTENT.items.filter((item) => item.slot === 'consumable');
/**
 * The authored item catalogue's `id` to `slot`. Java has no such table - an item's kind *is* its
 * class - so this is the port's single statement of it, for the rules that have to answer "what
 * kind of item is this?" from a bag id. `slot` is one of `weapon`, `armor`, `wand`, `ring`,
 * `missile`, `artifact`, `consumable`, and every authored item node carries one (checked: 228
 * nodes, no gaps). A bag id that is *not* in here was minted by the port rather than authored -
 * a generated weapon/armor payload, a picked-up heap, a quest prop - so those are resolved by
 * `src/items/itemKinds.ts` instead, which is where the minting lives.
 *
 * Built from the nodes that declare a slot, so the type stays `string` rather than
 * `string | undefined`: an item node without one is simply absent here, which lands the caller on
 * its own default rather than on a bogus `'undefined'` slot.
 */
export const MWL_ITEM_SLOTS: ReadonlyMap<string, string> = new Map(
	MWL_CONTENT.items.flatMap((item) => (item.slot === undefined ? [] : [[item.id, item.slot] as const])),
);

/**
 * MWG 0.7.2 typed MWL tables: `[table] columns=...` with `[row]` children. The framework validates
 * each column's shape and coerces every cell (`coerceTableValue`), so this port no longer
 * hand-splits `set=` positional rows or re-checks cell types - it only narrows the few columns
 * whose values are a closed set (a trigger name, a roster of ids). Every authored table below is
 * authored this way; `MWL_TABLE` is the single reader.
 */
const MWL_TABLES = new Map(MWL_CONTENT.tables.map((table) => [table.id, table]));

/**
 * A required cell of a `typedRows` row (`generated/mwlTableTypes.ts`, from mwg 0.25.0 `emitTableTypes`).
 * `typedRows` omits an absent cell instead of inventing a `NaN`/`'undefined'` the way `Number(row.x)` /
 * `String(row.x)` did, so a missing value surfaces here with its table and column. The column *names* are
 * checked by the compiler: renaming or dropping one in the MWL file regenerates the row interface and
 * breaks every `row.<column>` that read it.
 */
export function cell<T>(table: string, column: string, value: T | undefined): T {
	if (value === undefined) throw new Error(`MWL table ${table} has a row with no ${column} cell`);
	return value;
}

/** Rejects duplicate keys among typed rows - MWG validates cell shape, not row uniqueness (see `MWL_TABLE_ROWS`). */
export function uniqueRows<R extends object>(table: string, key: keyof R & string, rows: readonly R[]): readonly R[] {
	if (new Set(rows.map((row) => String(row[key]))).size !== rows.length) throw new Error(`MWL table ${table} contains duplicate ${key}s`);
	return rows;
}

/** `readTableMap` over `typedRows` rows: generated row interfaces carry no index signature, so they do not satisfy
 * `readTableMap`'s `Record<string, unknown>` bound until intersected with it (a type-only widening, no copy). */
export function typedTableMap<Row extends object, Value>(rows: readonly Row[], options: {
	readonly key: (row: Row) => string | number;
	readonly value: (row: Row) => Value;
	readonly duplicate?: 'error' | 'last';
}): Map<string, Value> {
	return readTableMap(rows as readonly (Row & Record<string, unknown>)[], options);
}

/** Shared item-art sources are authored as MWL rows; frame coordinates remain renderer data. */
export const MWL_ITEM_ASSET_SOURCES = new Map(
	itemAssetSourcesRows(MWL_CONTENT).map((row) => [cell('itemAssetSources', 'slot', row.slot), cell('itemAssetSources', 'image', row.image)]),
);
if (!MWL_ITEM_ASSET_SOURCES.has('items')) throw new Error('MWL item assets are missing the items atlas');

/** Item value metadata is authored in MWL; pricing formulas and conditional modifiers stay in TS. */
export const MWL_ITEM_UNIT_VALUES: Readonly<Record<string, number>> = Object.fromEntries(
	uniqueRows('itemUnitValues', 'item', itemUnitValuesRows(MWL_CONTENT)).map((row) => [cell('itemUnitValues', 'item', row.item), cell('itemUnitValues', 'value', row.value)]),
);
export interface MwlEquipmentValueRule {
	readonly basePerTier: number;
	readonly positiveAffixMultiplier: number;
	readonly knownCurseMultiplier: number;
	readonly identifiedLevelBase: number;
}
/** Generated-gear price coefficients are content metadata; state-dependent price decisions stay TS. */
export const MWL_EQUIPMENT_VALUE_RULES: Readonly<Record<string, MwlEquipmentValueRule>> = Object.fromEntries(
	uniqueRows('equipmentValueRules', 'kind', equipmentValueRulesRows(MWL_CONTENT)).map((row) => [cell('equipmentValueRules', 'kind', row.kind), {
		basePerTier: cell('equipmentValueRules', 'basePerTier', row.basePerTier), positiveAffixMultiplier: cell('equipmentValueRules', 'positiveAffixMultiplier', row.positiveAffixMultiplier),
		knownCurseMultiplier: cell('equipmentValueRules', 'knownCurseMultiplier', row.knownCurseMultiplier), identifiedLevelBase: cell('equipmentValueRules', 'identifiedLevelBase', row.identifiedLevelBase),
	}]),
);
if (Object.values(MWL_ITEM_UNIT_VALUES).some((value) => !Number.isFinite(value) || value < 0)) {
	throw new Error('MWL item unit values must be finite and non-negative');
}

/** Item categories are authored in MWL; executable behavior consumes these sets by category. */
export const MWL_ITEM_CATEGORIES: ReadonlyMap<string, string> = new Map(
	uniqueRows('itemCategories', 'item', itemCategoriesRows(MWL_CONTENT)).map((row) => [cell('itemCategories', 'item', row.item), cell('itemCategories', 'category', row.category)]),
);
/** Runtime-only item ids still have player-facing names authored as MWL key mappings. */
export const MWL_ITEM_NAME_KEYS: Readonly<Record<string, string>> = Object.fromEntries(
	uniqueRows('itemNameKeys', 'item', itemNameKeysRows(MWL_CONTENT)).map((row) => [cell('itemNameKeys', 'item', row.item), cell('itemNameKeys', 'nameKey', row.nameKey)]),
);
/** Ground-item names are presentation metadata; the ground-kind selection remains executable. */
export const MWL_GROUND_ITEM_NAME_KEYS: Readonly<Record<string, string>> = Object.fromEntries(
	uniqueRows('groundItemNameKeys', 'groundKind', groundItemNameKeysRows(MWL_CONTENT)).map((row) => [cell('groundItemNameKeys', 'groundKind', row.groundKind), cell('groundItemNameKeys', 'nameKey', row.nameKey)]),
);
export interface MwlItemActionRule {
	readonly actionKey: string;
	readonly capitalize: boolean;
}
/** Inventory action labels are content/localization metadata; item routing remains in the UI. */
export const MWL_ITEM_ACTION_RULES: Readonly<Record<string, MwlItemActionRule>> = Object.fromEntries(
	uniqueRows('itemActionKeys', 'item', itemActionKeysRows(MWL_CONTENT)).map((row) => [cell('itemActionKeys', 'item', row.item), {
		actionKey: cell('itemActionKeys', 'actionKey', row.actionKey), capitalize: row.capitalize === true,
	}]),
);
/** Per-instance identity is item metadata; equip/unequip state remains in TypeScript. */
export const MWL_ITEM_INSTANCE_RULES: Readonly<Record<string, boolean>> = Object.fromEntries(
	uniqueRows('itemInstanceRules', 'item', itemInstanceRulesRows(MWL_CONTENT)).map((row) => [cell('itemInstanceRules', 'item', row.item), row.needsInstance === true]),
);
export function mwlItemNeedsInstance(item: string): boolean {
	return MWL_ITEM_INSTANCE_RULES[item] ?? (item.startsWith('ring_') && MWL_ITEM_INSTANCE_RULES.ring === true);
}
/** Internal item ids and their ground-item render/interaction family are content aliases. */
export const MWL_ITEM_GROUND_KIND_ALIASES: Readonly<Record<string, string>> = Object.fromEntries(
	uniqueRows('itemGroundKindAliases', 'itemId', itemGroundKindAliasesRows(MWL_CONTENT)).map((row) => [cell('itemGroundKindAliases', 'itemId', row.itemId), cell('itemGroundKindAliases', 'groundKind', row.groundKind)]),
);
/** Ring Java-class aliases and compact runtime ids are authored in MWL. */
export const MWL_RING_CLASS_TO_ID: ReadonlyMap<string, string> = new Map(
	uniqueRows('ringClassAliases', 'sourceClass', ringClassAliasesRows(MWL_CONTENT)).map((row) => [cell('ringClassAliases', 'sourceClass', row.sourceClass), cell('ringClassAliases', 'item', row.item)]),
);

export interface MwlMonsterDepthStatRule {
	readonly hpBase?: number; readonly hpPerDepth?: number;
	readonly accuracyBase?: number; readonly accuracyPerDepth?: number;
	readonly evasionBase?: number; readonly evasionPerDepth?: number; readonly evasionDivisor?: number;
	readonly damageMinBase?: number; readonly damageMinPerDepth?: number; readonly damageMinDivisor?: number; readonly damageMinFloor?: number;
	readonly damageMaxBase?: number; readonly damageMaxPerDepth?: number; readonly damageMaxDivisor?: number; readonly damageMaxFloor?: number;
	readonly armorMinBase?: number; readonly armorMinPerDepth?: number; readonly armorMinDivisor?: number;
	readonly armorMaxBase?: number; readonly armorMaxPerDepth?: number; readonly armorMaxDivisor?: number;
}

/** Depth-scaled monster formulas are authored alongside the base actor catalogue. */
export const MWL_MONSTER_DEPTH_STATS: Readonly<Record<string, MwlMonsterDepthStatRule>> = Object.fromEntries(
	uniqueRows('monsterDepthStats', 'monster', monsterDepthStatsRows(MWL_CONTENT)).map((row) => [cell('monsterDepthStats', 'monster', row.monster), {
		hpBase: row.hp_base, hpPerDepth: row.hp_per_depth,
		accuracyBase: row.accuracy_base, accuracyPerDepth: row.accuracy_per_depth,
		evasionBase: row.evasion_base, evasionPerDepth: row.evasion_per_depth, evasionDivisor: row.evasion_divisor,
		damageMinBase: row.damage_min_base, damageMinPerDepth: row.damage_min_per_depth, damageMinDivisor: row.damage_min_divisor, damageMinFloor: row.damage_min_floor,
		damageMaxBase: row.damage_max_base, damageMaxPerDepth: row.damage_max_per_depth, damageMaxDivisor: row.damage_max_divisor, damageMaxFloor: row.damage_max_floor,
		armorMinBase: row.armor_min_base, armorMinPerDepth: row.armor_min_per_depth, armorMinDivisor: row.armor_min_divisor,
		armorMaxBase: row.armor_max_base, armorMaxPerDepth: row.armor_max_per_depth, armorMaxDivisor: row.armor_max_divisor,
	}]),
);

/** Item atlas coordinates are content metadata; renderer-specific texture loading stays in TS. */
export const MWL_ITEM_FRAMES: Readonly<Record<string, number>> = Object.fromEntries(
	uniqueRows('itemFrames', 'kind', itemFramesRows(MWL_CONTENT)).map((row) => [cell('itemFrames', 'kind', row.kind), cell('itemFrames', 'frame', row.frame)]),
);
if (Object.values(MWL_ITEM_FRAMES).some((frame) => !Number.isInteger(frame) || frame < 0)) {
	throw new Error('MWL item frames must be non-negative integers');
}
export const MWL_ITEM_SPECIFIC_FRAMES: Readonly<Record<string, number>> = Object.fromEntries(
	uniqueRows('itemSpecificFrames', 'item', itemSpecificFramesRows(MWL_CONTENT)).map((row) => [cell('itemSpecificFrames', 'item', row.item), cell('itemSpecificFrames', 'frame', row.frame)]),
);
if (Object.values(MWL_ITEM_SPECIFIC_FRAMES).some((frame) => !Number.isInteger(frame) || frame < 0)) {
	throw new Error('MWL item-specific frames must be non-negative integers');
}

/** Each hero class's starting-weapon bag icon (`ItemSpriteSheet` cells, see the MWL comment). */
export const MWL_STARTING_WEAPON_FRAMES: Readonly<Record<string, number>> = Object.fromEntries(
	uniqueRows('startingWeaponFrames', 'class', startingWeaponFramesRows(MWL_CONTENT)).map((row) => [cell('startingWeaponFrames', 'class', row.class), cell('startingWeaponFrames', 'frame', row.frame)]),
);
if (Object.values(MWL_STARTING_WEAPON_FRAMES).some((frame) => !Number.isInteger(frame) || frame < 0)) {
	throw new Error('MWL starting weapon frames must be non-negative integers');
}
export interface MwlConsumableStats {
	readonly hunger: number;
	readonly heal: number;
}
export const MWL_CONSUMABLE_STATS: Readonly<Record<string, MwlConsumableStats>> = Object.fromEntries(
	uniqueRows('consumableStats', 'item', consumableStatsRows(MWL_CONTENT)).map((row) => [cell('consumableStats', 'item', row.item), {
		hunger: cell('consumableStats', 'hunger', row.hunger), heal: cell('consumableStats', 'heal', row.heal),
	}]),
);
/** Small item modifiers are authored in MWL; their application remains executable item logic. */
export const MWL_ITEM_EFFECT_VALUES: Readonly<Record<string, number>> = Object.fromEntries(
	uniqueRows('itemEffectValues', 'id', itemEffectValuesRows(MWL_CONTENT)).map((row) => [`${cell('itemEffectValues', 'item', row.item)}.${cell('itemEffectValues', 'effect', row.effect)}`, cell('itemEffectValues', 'value', row.value)]),
);
if (Object.values(MWL_ITEM_EFFECT_VALUES).some((value) => !Number.isFinite(value))) {
	throw new Error('MWL item effect values must be finite numbers');
}
export function mwlItemEffectValue(item: string, effect: string): number {
	const value = MWL_ITEM_EFFECT_VALUES[`${item}.${effect}`];
	if (value === undefined) throw new Error(`MWL item effect value is missing: ${item}.${effect}`);
	return value;
}
export interface MwlBombRule {
	readonly chainRadius: number;
	readonly affectedRadius: number;
	readonly baseBlast: boolean;
	readonly piercesArmor: boolean;
	readonly minBase: number;
	readonly minPerDepth: number;
	readonly maxBase: number;
	readonly maxPerDepth: number;
}
export const MWL_BOMB_RULES: Readonly<Record<string, MwlBombRule>> = Object.fromEntries(
	uniqueRows('bombRules', 'variant', bombRulesRows(MWL_CONTENT)).map((row) => [cell('bombRules', 'variant', row.variant), {
		chainRadius: cell('bombRules', 'chainRadius', row.chainRadius), affectedRadius: cell('bombRules', 'affectedRadius', row.affectedRadius),
		baseBlast: row.baseBlast === true, piercesArmor: row.piercesArmor === true,
		minBase: cell('bombRules', 'minBase', row.minBase), minPerDepth: cell('bombRules', 'minPerDepth', row.minPerDepth),
		maxBase: cell('bombRules', 'maxBase', row.maxBase), maxPerDepth: cell('bombRules', 'maxPerDepth', row.maxPerDepth),
	}]),
);
for (const [variant, rule] of Object.entries(MWL_BOMB_RULES)) {
	if (![rule.chainRadius, rule.affectedRadius, rule.minBase, rule.minPerDepth, rule.maxBase, rule.maxPerDepth].every(Number.isFinite)) throw new Error(`MWL bomb rule is not finite: ${variant}`);
	if (rule.chainRadius < 0 || rule.affectedRadius < 0 || rule.minBase < 0 || rule.maxBase < 0) throw new Error(`MWL bomb rule is negative: ${variant}`);
}
export const MWL_ITEM_LIMITS: Readonly<Record<string, number>> = Object.fromEntries(
	uniqueRows('itemLimits', 'item', itemLimitsRows(MWL_CONTENT)).map((row) => [cell('itemLimits', 'item', row.item), cell('itemLimits', 'value', row.value)]),
);
export const MWL_CONSUMABLE_DESCRIPTION_KEYS: Readonly<Record<string, string>> = Object.fromEntries(
	uniqueRows('consumableDescriptionKeys', 'item', consumableDescriptionKeysRows(MWL_CONTENT)).map((row) => [cell('consumableDescriptionKeys', 'item', row.item), cell('consumableDescriptionKeys', 'descriptionKey', row.descriptionKey)]),
);
export const MWL_EQUIPMENT_DESCRIPTION_KEYS: Readonly<Record<string, string>> = Object.fromEntries(
	uniqueRows('equipmentDescriptionKeys', 'item', equipmentDescriptionKeysRows(MWL_CONTENT)).map((row) => [cell('equipmentDescriptionKeys', 'item', row.item), cell('equipmentDescriptionKeys', 'descriptionKey', row.descriptionKey)]),
);

export interface MwlConsumableClassAlias {
	readonly sourceClass: string;
	readonly item: string;
	readonly category: 'potion' | 'scroll' | 'seed' | 'stone';
}
export const MWL_CONSUMABLE_CLASS_ALIASES: readonly MwlConsumableClassAlias[] = uniqueRows('consumableClassAliases', 'sourceClass', consumableClassAliasesRows(MWL_CONTENT)).map((row) => {
	const category = cell('consumableClassAliases', 'category', row.category);
	if (category !== 'potion' && category !== 'scroll' && category !== 'seed' && category !== 'stone') throw new Error(`Invalid consumable alias category: ${category}`);
	return { sourceClass: cell('consumableClassAliases', 'sourceClass', row.sourceClass), item: cell('consumableClassAliases', 'item', row.item), category };
});
export const MWL_CONSUMABLE_CLASS_TO_ID = new Map(MWL_CONSUMABLE_CLASS_ALIASES.map((alias) => [alias.sourceClass, alias.item]));

export interface MwlEquipmentStatRule {
	readonly minFormula: string;
	readonly maxFormula: string;
}

export const MWL_EQUIPMENT_STAT_RULES: Readonly<Record<string, MwlEquipmentStatRule>> = Object.fromEntries(
	uniqueRows('equipmentStatRules', 'kind', equipmentStatRulesRows(MWL_CONTENT)).map((row) => [cell('equipmentStatRules', 'kind', row.kind), {
		minFormula: cell('equipmentStatRules', 'minFormula', row.minFormula), maxFormula: cell('equipmentStatRules', 'maxFormula', row.maxFormula),
	}]),
);

/** One melee class's combat data, authored per weapon in `item-rules.mwl` (`weaponCombatRules`). */
export interface MwlWeaponCombatRule {
	readonly maxFormula: string;
	readonly accuracy: number;
	readonly delay: number;
	readonly reach: number;
	readonly defenseFormula: string;
}

export const MWL_WEAPON_COMBAT_RULES: Readonly<Record<string, MwlWeaponCombatRule>> = Object.fromEntries(
	uniqueRows('weaponCombatRules', 'weapon', weaponCombatRulesRows(MWL_CONTENT)).map((row) => [cell('weaponCombatRules', 'weapon', row.weapon), {
		maxFormula: cell('weaponCombatRules', 'maxFormula', row.maxFormula), accuracy: cell('weaponCombatRules', 'accuracy', row.accuracy), delay: cell('weaponCombatRules', 'delay', row.delay),
		reach: cell('weaponCombatRules', 'reach', row.reach), defenseFormula: cell('weaponCombatRules', 'defenseFormula', row.defenseFormula),
	}]),
);

/** Reads one numeric `effect` off a `trait` node, failing loudly when it is absent or NaN. */
function traitEffectNumber(traitId: string, applyTo: string): number {
	const trait = MWL_TRAIT_NODES.find((node) => node.attributes.id === traitId);
	const value = trait?.children.find((child) => child.tag === 'effect' && child.attributes.apply_to === applyTo)?.attributes.set;
	const number = value === undefined ? NaN : Number(value);
	if (!Number.isFinite(number)) throw new Error(`MWL trait ${traitId} is missing numeric effect ${applyTo}`);
	return number;
}

export interface MwlDefaultMeleeCombat {
	readonly accuracy: number;
	readonly delay: number;
	readonly reach: number;
	readonly defense: number;
}

export function MWL_TABLE(id: string): MwlTableDefinition {
	const table = MWL_TABLES.get(id);
	if (!table) throw new Error(`MWL table is missing: ${id}`);
	return table;
}

/** Untyped table reader, kept only for the `tools/verify*.mjs` bundles (no `src/` module calls it any more: all read
 * through the generated `typedRows` accessors + `cell`/`uniqueRows`). Reads a table's rows and rejects duplicate keys - MWG validates cell shape, not row uniqueness.
 * `key` is the column that must be unique; it is skipped when the table does not declare it (e.g.
 * `bossTransitions`, keyed by depth and with no `id` column). */
export function MWL_TABLE_ROWS(id: string, key = 'id'): readonly Readonly<Record<string, unknown>>[] {
	const table = MWL_TABLE(id);
	const rows = table.rows;
	if (table.columns.some((column) => column.name === key)) {
		if (new Set(rows.map((row) => String(row[key]))).size !== rows.length) throw new Error(`MWL table ${id} contains duplicate ${key}s`);
	}
	return rows;
}

export interface MwlRawNode {
	readonly tag: string;
	readonly attributes: Readonly<Record<string, string>>;
	readonly children: readonly MwlRawNode[];
}

const MWL_ROOT_NODES = gameData.roots as unknown as readonly MwlRawNode[];
function allMwlNodes(nodes: readonly MwlRawNode[]): MwlRawNode[] {
	return nodes.flatMap((node) => [node, ...allMwlNodes(node.children)]);
}

const MWL_NODES = allMwlNodes(MWL_ROOT_NODES);
export const MWL_ITEM_NODES = MWL_NODES.filter((node) => node.tag === 'item');
export const MWL_TRAIT_NODES = MWL_NODES.filter((node) => node.tag === 'trait');
export const MWL_MONSTER_NODES = MWL_NODES.filter((node) => node.tag === 'monster');

/** `MeleeWeapon`'s own class defaults, for a weapon class with no `weaponCombatRules` row.
 * Initialized here, after `MWL_TRAIT_NODES` above (module evaluation order). */
export const MWL_DEFAULT_MELEE_COMBAT: MwlDefaultMeleeCombat = {
	accuracy: traitEffectNumber('defaultMeleeCombat', 'accuracy'),
	delay: traitEffectNumber('defaultMeleeCombat', 'delay'),
	reach: traitEffectNumber('defaultMeleeCombat', 'reach'),
	defense: traitEffectNumber('defaultMeleeCombat', 'defense'),
};
export const MWL_SPECIAL_ITEM_GROUND_KINDS: Readonly<Record<string, string>> = Object.fromEntries(
	uniqueRows('specialItemGroundKinds', 'sourceClass', specialItemGroundKindsRows(MWL_CONTENT)).map((row) => [cell('specialItemGroundKinds', 'sourceClass', row.sourceClass).toLowerCase(), cell('specialItemGroundKinds', 'groundKind', row.groundKind)]),
);
export interface MwlSpecialItemInventoryRule {
	readonly sourceClass: string;
	readonly itemId: string;
	readonly identified: boolean;
	readonly cursed: boolean;
}
export const MWL_SPECIAL_ITEM_INVENTORY_RULES: readonly MwlSpecialItemInventoryRule[] = uniqueRows('specialItemInventoryRules', 'sourceClass', specialItemInventoryRulesRows(MWL_CONTENT)).map((row) => ({
	sourceClass: cell('specialItemInventoryRules', 'sourceClass', row.sourceClass),
	itemId: cell('specialItemInventoryRules', 'itemId', row.itemId),
	identified: row.identified === true,
	cursed: row.cursed === true,
}));
export const MWL_SPECIAL_ITEM_INVENTORY_BY_CLASS: ReadonlyMap<string, MwlSpecialItemInventoryRule> = new Map(
	MWL_SPECIAL_ITEM_INVENTORY_RULES.map((rule) => [rule.sourceClass.toLowerCase(), rule]),
);

export interface MwlMissileDefinition {
	readonly id: string;
	readonly sourceClass: string;
	readonly tier: number;
	readonly minDamage: number;
	readonly maxDamage: number;
	/** `MissileWeapon.baseUses` (tag `v3.3.8`): durability uses before the `1.5^level` scaling. */
	readonly baseUses: number;
}

/** Missile classes are content data too; the combat adapter decides how much of this
 * payload is currently used by the compact thrown-ammo model. */
function parseMissileDefinitions(): readonly MwlMissileDefinition[] {
	return uniqueRows('missileDefinitions', 'id', missileDefinitionsRows(MWL_CONTENT)).map((row) => ({
		id: cell('missileDefinitions', 'id', row.id),
		sourceClass: cell('missileDefinitions', 'sourceClass', row.sourceClass),
		tier: cell('missileDefinitions', 'tier', row.tier),
		minDamage: cell('missileDefinitions', 'minDamage', row.minDamage),
		maxDamage: cell('missileDefinitions', 'maxDamage', row.maxDamage),
		baseUses: cell('missileDefinitions', 'baseUses', row.baseUses),
	}));
}

export const MWL_MISSILE_DEFINITIONS = parseMissileDefinitions();
export const MWL_MISSILE_BY_CLASS = new Map(MWL_MISSILE_DEFINITIONS.map((definition) => [definition.sourceClass, definition]));
export const MWL_MISSILE_DESCRIPTION_KEYS: Readonly<Record<string, string>> = Object.fromEntries(
	uniqueRows('missileDescriptionKeys', 'id', missileDescriptionKeysRows(MWL_CONTENT)).map((row) => [cell('missileDescriptionKeys', 'item', row.item), cell('missileDescriptionKeys', 'descriptionKey', row.descriptionKey)]),
);
/**
 * `missileDefinitions` (the mechanical table) carries damage/uses but no display name - the name
 * lives on each missile's own `item` node in `missiles.mwl`. The boomerang's return logs Java's
 * real `hero.you_now_have` line, which needs that name, so this maps id to name key off the
 * authored item nodes rather than duplicating the strings into the table.
 */
export const MWL_MISSILE_NAME_KEYS: Readonly<Record<string, string>> = Object.fromEntries(
	MWL_CONTENT.items.filter((item) => item.slot === 'missile').map((item) => [item.id, item.name]),
);
export interface MwlMissileUpgradeRule {
	readonly minPerLevel: number;
	readonly maxPerLevel: number;
}
export const MWL_MISSILE_UPGRADE_RULES: Readonly<Record<string, MwlMissileUpgradeRule>> = Object.fromEntries(
	uniqueRows('missileUpgradeRules', 'sourceClass', missileUpgradeRulesRows(MWL_CONTENT)).map((row) => [cell('missileUpgradeRules', 'sourceClass', row.sourceClass), {
		minPerLevel: cell('missileUpgradeRules', 'minPerLevel', row.minPerLevel), maxPerLevel: cell('missileUpgradeRules', 'maxPerLevel', row.maxPerLevel),
	}]),
);

/** `MissileWeapon`'s own `baseUses` field default, for a wielded class with no authored row. */
export const MWL_DEFAULT_MISSILE_BASE_USES: number = traitEffectNumber('defaultMissileBaseUses', 'default');

export interface MwlWandDefinition {
	readonly id: string;
	readonly sourceClass: string;
	readonly type: string;
	readonly name: string;
}

export const MWL_WAND_DEFINITIONS: readonly MwlWandDefinition[] = uniqueRows('wandDefinitions', 'id', wandDefinitionsRows(MWL_CONTENT)).map((row) => ({
	id: cell('wandDefinitions', 'id', row.id), sourceClass: cell('wandDefinitions', 'sourceClass', row.sourceClass),
	type: cell('wandDefinitions', 'type', row.type), name: cell('wandDefinitions', 'name', row.name),
}));
export interface MwlWandRangeRule {
	readonly base: number;
	readonly perLevel: number;
}
export const MWL_WAND_RANGE_RULES: Readonly<Record<string, MwlWandRangeRule>> = Object.fromEntries(
	uniqueRows('wandRangeRules', 'type', wandRangeRulesRows(MWL_CONTENT)).map((row) => [cell('wandRangeRules', 'type', row.type), { base: cell('wandRangeRules', 'base', row.base), perLevel: cell('wandRangeRules', 'perLevel', row.perLevel) }]),
);
export interface MwlWandChargeRule {
	readonly ratio: number;
	readonly min: number;
	readonly max: number;
}
export const MWL_WAND_CHARGE_RULES: Readonly<Record<string, MwlWandChargeRule>> = Object.fromEntries(
	uniqueRows('wandChargeRules', 'type', wandChargeRulesRows(MWL_CONTENT)).map((row) => [cell('wandChargeRules', 'type', row.type), { ratio: cell('wandChargeRules', 'ratio', row.ratio), min: cell('wandChargeRules', 'min', row.min), max: cell('wandChargeRules', 'max', row.max) }]),
);
export interface MwlWandDamageRule {
	readonly minBase: number;
	readonly minPerLevel: number;
	readonly maxBase: number;
	readonly maxPerLevel: number;
}
export const MWL_WAND_DAMAGE_RULES: Readonly<Record<string, MwlWandDamageRule>> = Object.fromEntries(
	uniqueRows('wandDamageRules', 'type', wandDamageRulesRows(MWL_CONTENT)).map((row) => [cell('wandDamageRules', 'type', row.type), {
		minBase: cell('wandDamageRules', 'minBase', row.minBase), minPerLevel: cell('wandDamageRules', 'minPerLevel', row.minPerLevel),
		maxBase: cell('wandDamageRules', 'maxBase', row.maxBase), maxPerLevel: cell('wandDamageRules', 'maxPerLevel', row.maxPerLevel),
	}]),
);
export interface MwlWandWardRule {
	readonly maxHp: number;
	readonly heal: number;
	readonly selfDamage: number;
	readonly zapLimit: number;
}
export const MWL_WAND_WARD_RULES: Readonly<Record<number, MwlWandWardRule>> = Object.fromEntries(
	uniqueRows('wandWardRules', 'tier', wandWardRulesRows(MWL_CONTENT)).map((row) => [cell('wandWardRules', 'tier', row.tier), {
		maxHp: cell('wandWardRules', 'maxHp', row.maxHp), heal: cell('wandWardRules', 'heal', row.heal),
		selfDamage: cell('wandWardRules', 'selfDamage', row.selfDamage), zapLimit: cell('wandWardRules', 'zapLimit', row.zapLimit),
	}]),
);
export interface MwlWandFireblastRule {
	readonly degrees: number;
	readonly distance: number;
	readonly fireVolume: number;
	readonly minLevelFactor: number;
	readonly maxBase: number;
	readonly maxPerLevel: number;
}
export const MWL_WAND_FIREBLAST_RULES: Readonly<Record<number, MwlWandFireblastRule>> = Object.fromEntries(
	uniqueRows('wandFireblastRules', 'charges', wandFireblastRulesRows(MWL_CONTENT)).map((row) => [cell('wandFireblastRules', 'charges', row.charges), {
		degrees: cell('wandFireblastRules', 'degrees', row.degrees), distance: cell('wandFireblastRules', 'distance', row.distance), fireVolume: cell('wandFireblastRules', 'fireVolume', row.fireVolume),
		minLevelFactor: cell('wandFireblastRules', 'minLevelFactor', row.minLevelFactor), maxBase: cell('wandFireblastRules', 'maxBase', row.maxBase), maxPerLevel: cell('wandFireblastRules', 'maxPerLevel', row.maxPerLevel),
	}]),
);
export interface MwlWandRegrowthRule {
	readonly degrees: number;
	readonly distance: number;
	readonly rootsPerCharge: number;
	readonly grassBase: number;
	readonly grassPerLevel: number;
	readonly lotusMinCharges: number;
}
export const MWL_WAND_REGROWTH_RULES: Readonly<Record<number, MwlWandRegrowthRule>> = Object.fromEntries(
	uniqueRows('wandRegrowthRules', 'charges', wandRegrowthRulesRows(MWL_CONTENT)).map((row) => [cell('wandRegrowthRules', 'charges', row.charges), {
		degrees: cell('wandRegrowthRules', 'degrees', row.degrees), distance: cell('wandRegrowthRules', 'distance', row.distance), rootsPerCharge: cell('wandRegrowthRules', 'rootsPerCharge', row.rootsPerCharge),
		grassBase: cell('wandRegrowthRules', 'grassBase', row.grassBase), grassPerLevel: cell('wandRegrowthRules', 'grassPerLevel', row.grassPerLevel), lotusMinCharges: cell('wandRegrowthRules', 'lotusMinCharges', row.lotusMinCharges),
	}]),
);

export interface MwlScenarioChapter {
	readonly id: string;
	readonly firstDepth: number;
	readonly bossDepth: number;
	readonly bossKind: string;
}

function parseScenarioChapters(): readonly MwlScenarioChapter[] {
	const chapters = uniqueRows('scenarioChapters', 'id', scenarioChaptersRows(MWL_CONTENT)).map((row) => ({
		id: cell('scenarioChapters', 'id', row.id),
		firstDepth: cell('scenarioChapters', 'firstDepth', row.firstDepth),
		bossDepth: cell('scenarioChapters', 'bossDepth', row.bossDepth),
		bossKind: cell('scenarioChapters', 'bossKind', row.bossKind),
	}));
	// A cross-row invariant MWG does not check: chapters must be ordered and non-overlapping.
	if (chapters.some((chapter, index) => index > 0 && chapter.firstDepth <= chapters[index - 1]!.bossDepth)) {
		throw new Error('MWL scenario chapters overlap');
	}
	return chapters;
}

export const MWL_SCENARIO_CHAPTERS = parseScenarioChapters();

export interface MwlScenarioQuest {
	readonly id: string;
	readonly depths: readonly number[];
	readonly rollBase: number;
}

function parseScenarioQuests(): readonly MwlScenarioQuest[] {
	return uniqueRows('scenarioQuests', 'id', scenarioQuestsRows(MWL_CONTENT)).map((row) => ({
		id: cell('scenarioQuests', 'id', row.id),
		depths: (row.depths ?? []).map((depth) => Number(depth)),
		rollBase: cell('scenarioQuests', 'rollBase', row.rollBase),
	}));
}

export const MWL_SCENARIO_QUESTS = parseScenarioQuests();

export interface MwlQuestDefinition {
	readonly id: string;
	readonly conditionSwitch: string;
	readonly description: string;
}

function parseQuestDefinitions(): readonly MwlQuestDefinition[] {
	return uniqueRows('questDefinitions', 'id', questDefinitionsRows(MWL_CONTENT)).map((row) => ({
		id: cell('questDefinitions', 'quest', row.quest),
		conditionSwitch: cell('questDefinitions', 'conditionSwitch', row.conditionSwitch),
		description: cell('questDefinitions', 'description', row.description),
	}));
}

export const MWL_QUEST_DEFINITIONS = parseQuestDefinitions();

export interface MwlProgressionRules {
	readonly maxLevel: number;
	readonly experienceNumerator: number;
	readonly experienceDivisor: number;
	readonly experienceOffset: number;
}

function parseProgressionRules(): MwlProgressionRules {
	const trait = MWL_TRAIT_NODES.find((node) => node.attributes.id === 'heroProgression');
	if (!trait) throw new Error('MWL hero progression rules are missing');
	const effect = (id: string) => trait.children.find((child) => child.tag === 'effect' && child.attributes.apply_to === id)?.attributes.set;
	const maxLevel = Number(effect('max_level'));
	const formula = (effect('experience_formula') ?? '').split('|').map(Number);
	if (!Number.isInteger(maxLevel) || maxLevel < 1 || formula.length !== 3 || formula.some((value) => !Number.isFinite(value) || value === 0)) {
		throw new Error('Invalid MWL hero progression rules');
	}
	return { maxLevel, experienceNumerator: formula[0]!, experienceDivisor: formula[1]!, experienceOffset: formula[2]! };
}

export const MWL_PROGRESSION = parseProgressionRules();

export interface MwlCurseDefinition {
	readonly id: string;
	readonly type: 'weapon' | 'armor';
	readonly locks: boolean;
	readonly nameKey: string;
	readonly descriptionKey: string;
}

function parseCurseDefinitions(): readonly MwlCurseDefinition[] {
	return uniqueRows('curseDefinitions', 'id', curseDefinitionsRows(MWL_CONTENT)).map((row) => ({
		id: cell('curseDefinitions', 'curse', row.curse),
		type: cell('curseDefinitions', 'type', row.type) as 'weapon' | 'armor',
		locks: row.locks === true,
		nameKey: cell('curseDefinitions', 'nameKey', row.nameKey),
		descriptionKey: cell('curseDefinitions', 'descriptionKey', row.descriptionKey),
	}));
}

export const MWL_CURSE_DEFINITIONS = parseCurseDefinitions();

export type MwlAffixTrigger = 'strike' | 'defend' | 'passive';

function isMwlAffixTrigger(value: string | undefined): value is MwlAffixTrigger {
	return value === 'strike' || value === 'defend' || value === 'passive';
}

export interface MwlAffixDefinition {
	readonly id: string;
	readonly trigger: MwlAffixTrigger;
	readonly weight: number;
	/** A curse both restricts a generated roll to the curse pool and locks the item once identified. */
	readonly curse: boolean;
	readonly description: string;
}

/**
 * Weapon enchantments (`Weapon.java`'s `enchantments`) and armor glyphs (`Armor.java`'s `glyphs`)
 * as `mwg/actors` affix data, authored as MWG typed MWL tables (`src/content/affix-rules.mwl`), so
 * the framework validates column shape and coerces every cell and this module only narrows the
 * `trigger` column to the three real routes. Real Java ties each id to its own `Enchantment`/
 * `Glyph` subclass; this port authors the shared routing metadata and interprets the id itself
 * when the trigger fires, so the proc bodies stay in `main.ts`.
 */
function affixRows(tableId: string, rows: readonly { id?: string; trigger?: string; weight?: number; curse?: boolean; description?: string }[]): readonly MwlAffixDefinition[] {
	return uniqueRows(tableId, 'id', rows).map((row) => {
		const trigger = cell(tableId, 'trigger', row.trigger);
		if (!isMwlAffixTrigger(trigger)) throw new Error(`MWL ${tableId} row has an invalid trigger: ${String(row.id)}`);
		return { id: cell(tableId, 'id', row.id), trigger, weight: cell(tableId, 'weight', row.weight), curse: row.curse === true, description: cell(tableId, 'description', row.description) };
	});
}

export const MWL_WEAPON_ENCHANTS = affixRows('weaponEnchants', weaponEnchantsRows(MWL_CONTENT));
export const MWL_ARMOR_GLYPHS = affixRows('armorGlyphs', armorGlyphsRows(MWL_CONTENT));

/** `Unstable.randomEnchants`: the enchantments `Unstable` may delegate a swing to. Read from the
 * table-unique rows' `enchant` column (keyed, so a twice-listed delegate fails the build), still
 * validated against the weapon-enchant domain table. */
export const MWL_UNSTABLE_DELEGATES: readonly string[] = (() => {
	const known = new Set(MWL_WEAPON_ENCHANTS.map((definition) => definition.id));
	const ids = uniqueRows('unstableEnchants', 'enchant', unstableEnchantsRows(MWL_CONTENT)).map((row) => cell('unstableEnchants', 'enchant', row.enchant));
	for (const id of ids) {
		if (!known.has(id)) throw new Error(`MWL Unstable delegate references unknown enchantment: ${id}`);
	}
	return ids;
})();

function requiredClassValue(values: Readonly<Record<string, string>>, key: string): string {
	const value = values[key];
	if (value === undefined) throw new Error(`MWL class definition is missing ${key}`);
	return value;
}

/** Class metadata is authored as MWL traits and adapted here to the scene's typed class kit. */
export const MWL_CLASSES = gameData.roots
	.filter((node) => node.tag === 'trait')
	.map((node) => {
		const values = Object.fromEntries(
			node.children
				.filter((child) => child.tag === 'effect' && child.attributes.apply_to)
			.map((child) => {
				const attributes = child.attributes as Readonly<Record<string, string>>;
		return [attributes.apply_to, attributes.set ?? attributes.add ?? ''];
			}),
		);
		const number = (key: string): number => Number(requiredClassValue(values, key));
		const ammo = requiredClassValue(values, 'special_ammo');
		return {
			id: requiredClassValue(node.attributes, 'id'),
			nameKey: requiredClassValue(node.attributes, 'name'),
			weaponKey: requiredClassValue(values, 'weapon_key'),
			damage: [number('damage_min'), number('damage_max')] as [number, number],
			speed: number('speed'),
			accuracy: number('accuracy'),
			blurbKey: requiredClassValue(values, 'blurb_key'),
			unlocked: requiredClassValue(values, 'unlocked') === 'true',
			ammo: requiredClassValue(values, 'ammo') === 'true',
			badge: requiredClassValue(values, 'badge') === 'null' ? null : requiredClassValue(values, 'badge'),
			unlockHint: requiredClassValue(values, 'unlock_hint'),
			special: {
				kind: requiredClassValue(values, 'special_kind') as 'throw' | 'zap' | 'shoot' | 'none',
				sourceClass: values.special_source_class,
				labelKey: requiredClassValue(values, 'special_label_key'),
				ammo: ammo === 'null' ? null : Number(ammo),
				damage: [number('special_damage_min'), number('special_damage_max')] as [number, number],
			},
		};
	});

/** Hero.java's shared starting values (`Hero.initHero` and `Hero` field defaults), authored
 * alongside the class catalogue so scene initialization and save migration use one source. */
export interface MwlHeroBaseStats {
	readonly hp: number;
	readonly maxHp: number;
	readonly strength: number;
	readonly attackSkill: number;
	readonly defenseSkill: number;
	readonly baseEvasion: number;
	readonly baseGold: number;
}
export const MWL_HERO_BASE_STATS: MwlHeroBaseStats = (() => {
	const row = uniqueRows('heroBaseStats', 'id', heroBaseStatsRows(MWL_CONTENT)).find((candidate) => candidate.id === 'spdHero');
	if (!row) throw new Error('MWL hero base stats are missing');
	return {
		hp: cell('heroBaseStats', 'hp', row.hp), maxHp: cell('heroBaseStats', 'max_hp', row.max_hp), strength: cell('heroBaseStats', 'strength', row.strength),
		attackSkill: cell('heroBaseStats', 'attack_skill', row.attack_skill), defenseSkill: cell('heroBaseStats', 'defense_skill', row.defense_skill),
		baseEvasion: cell('heroBaseStats', 'base_evasion', row.base_evasion), baseGold: cell('heroBaseStats', 'base_gold', row.base_gold),
	};
})();

/** Hero.java's level-up increments, kept separate from the starting row because the executable
 * level-up transition applies them once per gained level. */
export const MWL_HERO_LEVEL_GROWTH = (() => {
	const row = uniqueRows('heroLevelGrowth', 'id', heroLevelGrowthRows(MWL_CONTENT)).find((candidate) => candidate.id === 'spdHeroLevelGrowth');
	if (!row) throw new Error('MWL hero level growth is missing');
	return {
		hpPerLevel: cell('heroLevelGrowth', 'hp_per_level', row.hp_per_level),
		attackSkillPerLevel: cell('heroLevelGrowth', 'attack_skill_per_level', row.attack_skill_per_level),
		defenseSkillPerLevel: cell('heroLevelGrowth', 'defense_skill_per_level', row.defense_skill_per_level),
	};
})();

export const MWL_TURN_CLOCK = MWL_CONTENT.turnClocks.find((clock) => clock.id === 'spdAdventureClock') ?? {
  id: 'spdAdventureClock',
  tick: 1,
  hunger: 10,
};
