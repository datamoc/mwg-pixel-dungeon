// Generated from MWL tables by tools/compile-mwl.mjs; do not edit.
import { typedRows } from 'mwg/mwl';
import type { MwlContentCatalog } from 'mwg/mwl';

const ActorBaseAliasesColumns = [{ name: "variant", type: "string" }, { name: "base", type: "string" }] as const;
export interface ActorBaseAliasesRow {
	[key: string]: unknown;
	variant?: string;
	base?: string;
}

/** Typed rows of the `actorBaseAliases` table. */
export function actorBaseAliasesRows(catalog: Pick<MwlContentCatalog, 'tables'>): ActorBaseAliasesRow[] {
	const table = catalog.tables.find((entry) => entry.id === "actorBaseAliases");
	return typedRows({ columns: ActorBaseAliasesColumns, rows: table?.rows ?? [] });
}

const HeroBaseStatsColumns = [{ name: "id", type: "string" }, { name: "hp", type: "number" }, { name: "max_hp", type: "number" }, { name: "strength", type: "number" }, { name: "attack_skill", type: "number" }, { name: "defense_skill", type: "number" }, { name: "base_evasion", type: "number" }, { name: "base_gold", type: "number" }] as const;
export interface HeroBaseStatsRow {
	[key: string]: unknown;
	id?: string;
	hp?: number;
	max_hp?: number;
	strength?: number;
	attack_skill?: number;
	defense_skill?: number;
	base_evasion?: number;
	base_gold?: number;
}

/** Typed rows of the `heroBaseStats` table. */
export function heroBaseStatsRows(catalog: Pick<MwlContentCatalog, 'tables'>): HeroBaseStatsRow[] {
	const table = catalog.tables.find((entry) => entry.id === "heroBaseStats");
	return typedRows({ columns: HeroBaseStatsColumns, rows: table?.rows ?? [] });
}

const HeroLevelGrowthColumns = [{ name: "id", type: "string" }, { name: "hp_per_level", type: "number" }, { name: "attack_skill_per_level", type: "number" }, { name: "defense_skill_per_level", type: "number" }] as const;
export interface HeroLevelGrowthRow {
	[key: string]: unknown;
	id?: string;
	hp_per_level?: number;
	attack_skill_per_level?: number;
	defense_skill_per_level?: number;
}

/** Typed rows of the `heroLevelGrowth` table. */
export function heroLevelGrowthRows(catalog: Pick<MwlContentCatalog, 'tables'>): HeroLevelGrowthRow[] {
	const table = catalog.tables.find((entry) => entry.id === "heroLevelGrowth");
	return typedRows({ columns: HeroLevelGrowthColumns, rows: table?.rows ?? [] });
}

const MonsterDepthStatsColumns = [{ name: "monster", type: "string" }, { name: "hp_base", type: "number" }, { name: "hp_per_depth", type: "number" }, { name: "accuracy_base", type: "number" }, { name: "accuracy_per_depth", type: "number" }, { name: "evasion_base", type: "number" }, { name: "evasion_per_depth", type: "number" }, { name: "evasion_divisor", type: "number" }, { name: "damage_min_base", type: "number" }, { name: "damage_min_per_depth", type: "number" }, { name: "damage_min_divisor", type: "number" }, { name: "damage_min_floor", type: "number" }, { name: "damage_max_base", type: "number" }, { name: "damage_max_per_depth", type: "number" }, { name: "damage_max_divisor", type: "number" }, { name: "damage_max_floor", type: "number" }, { name: "armor_min_base", type: "number" }, { name: "armor_min_per_depth", type: "number" }, { name: "armor_min_divisor", type: "number" }, { name: "armor_max_base", type: "number" }, { name: "armor_max_per_depth", type: "number" }, { name: "armor_max_divisor", type: "number" }] as const;
export interface MonsterDepthStatsRow {
	[key: string]: unknown;
	monster?: string;
	hp_base?: number;
	hp_per_depth?: number;
	accuracy_base?: number;
	accuracy_per_depth?: number;
	evasion_base?: number;
	evasion_per_depth?: number;
	evasion_divisor?: number;
	damage_min_base?: number;
	damage_min_per_depth?: number;
	damage_min_divisor?: number;
	damage_min_floor?: number;
	damage_max_base?: number;
	damage_max_per_depth?: number;
	damage_max_divisor?: number;
	damage_max_floor?: number;
	armor_min_base?: number;
	armor_min_per_depth?: number;
	armor_min_divisor?: number;
	armor_max_base?: number;
	armor_max_per_depth?: number;
	armor_max_divisor?: number;
}

/** Typed rows of the `monsterDepthStats` table. */
export function monsterDepthStatsRows(catalog: Pick<MwlContentCatalog, 'tables'>): MonsterDepthStatsRow[] {
	const table = catalog.tables.find((entry) => entry.id === "monsterDepthStats");
	return typedRows({ columns: MonsterDepthStatsColumns, rows: table?.rows ?? [] });
}

const GooStateStatsColumns = [{ name: "monster", type: "string" }, { name: "state", type: "string" }, { name: "accuracy", type: "number" }, { name: "evasion", type: "number" }, { name: "damage_min", type: "number" }, { name: "damage_max", type: "number" }] as const;
export interface GooStateStatsRow {
	[key: string]: unknown;
	monster?: string;
	state?: string;
	accuracy?: number;
	evasion?: number;
	damage_min?: number;
	damage_max?: number;
}

/** Typed rows of the `gooStateStats` table. */
export function gooStateStatsRows(catalog: Pick<MwlContentCatalog, 'tables'>): GooStateStatsRow[] {
	const table = catalog.tables.find((entry) => entry.id === "gooStateStats");
	return typedRows({ columns: GooStateStatsColumns, rows: table?.rows ?? [] });
}

const BruteRageDamageColumns = [{ name: "monster", type: "string" }, { name: "damage_min", type: "number" }, { name: "damage_max", type: "number" }] as const;
export interface BruteRageDamageRow {
	[key: string]: unknown;
	monster?: string;
	damage_min?: number;
	damage_max?: number;
}

/** Typed rows of the `bruteRageDamage` table. */
export function bruteRageDamageRows(catalog: Pick<MwlContentCatalog, 'tables'>): BruteRageDamageRow[] {
	const table = catalog.tables.find((entry) => entry.id === "bruteRageDamage");
	return typedRows({ columns: BruteRageDamageColumns, rows: table?.rows ?? [] });
}

const YogFistSummonStatsColumns = [{ name: "type", type: "string" }, { name: "hp", type: "number" }, { name: "accuracy", type: "number" }, { name: "evasion", type: "number" }, { name: "damage_min", type: "number" }, { name: "damage_max", type: "number" }, { name: "armor_min", type: "number" }, { name: "armor_max", type: "number" }] as const;
export interface YogFistSummonStatsRow {
	[key: string]: unknown;
	type?: string;
	hp?: number;
	accuracy?: number;
	evasion?: number;
	damage_min?: number;
	damage_max?: number;
	armor_min?: number;
	armor_max?: number;
}

/** Typed rows of the `yogFistSummonStats` table. */
export function yogFistSummonStatsRows(catalog: Pick<MwlContentCatalog, 'tables'>): YogFistSummonStatsRow[] {
	const table = catalog.tables.find((entry) => entry.id === "yogFistSummonStats");
	return typedRows({ columns: YogFistSummonStatsColumns, rows: table?.rows ?? [] });
}

const MonsterAiProfilesColumns = [{ name: "monster", type: "string" }, { name: "profile", type: "string" }] as const;
export interface MonsterAiProfilesRow {
	[key: string]: unknown;
	monster?: string;
	profile?: string;
}

/** Typed rows of the `monsterAiProfiles` table. */
export function monsterAiProfilesRows(catalog: Pick<MwlContentCatalog, 'tables'>): MonsterAiProfilesRow[] {
	const table = catalog.tables.find((entry) => entry.id === "monsterAiProfiles");
	return typedRows({ columns: MonsterAiProfilesColumns, rows: table?.rows ?? [] });
}

const WeaponEnchantsColumns = [{ name: "id", type: "string" }, { name: "trigger", type: "string" }, { name: "weight", type: "number" }, { name: "curse", type: "boolean" }, { name: "description", type: "string" }] as const;
export interface WeaponEnchantsRow {
	[key: string]: unknown;
	id?: string;
	trigger?: string;
	weight?: number;
	curse?: boolean;
	description?: string;
}

/** Typed rows of the `weaponEnchants` table. */
export function weaponEnchantsRows(catalog: Pick<MwlContentCatalog, 'tables'>): WeaponEnchantsRow[] {
	const table = catalog.tables.find((entry) => entry.id === "weaponEnchants");
	return typedRows({ columns: WeaponEnchantsColumns, rows: table?.rows ?? [] });
}

const ArmorGlyphsColumns = [{ name: "id", type: "string" }, { name: "trigger", type: "string" }, { name: "weight", type: "number" }, { name: "curse", type: "boolean" }, { name: "description", type: "string" }] as const;
export interface ArmorGlyphsRow {
	[key: string]: unknown;
	id?: string;
	trigger?: string;
	weight?: number;
	curse?: boolean;
	description?: string;
}

/** Typed rows of the `armorGlyphs` table. */
export function armorGlyphsRows(catalog: Pick<MwlContentCatalog, 'tables'>): ArmorGlyphsRow[] {
	const table = catalog.tables.find((entry) => entry.id === "armorGlyphs");
	return typedRows({ columns: ArmorGlyphsColumns, rows: table?.rows ?? [] });
}

const UnstableEnchantsColumns = [{ name: "id", type: "string" }, { name: "enchant", type: "string" }] as const;
export interface UnstableEnchantsRow {
	[key: string]: unknown;
	id?: string;
	enchant?: string;
}

/** Typed rows of the `unstableEnchants` table. */
export function unstableEnchantsRows(catalog: Pick<MwlContentCatalog, 'tables'>): UnstableEnchantsRow[] {
	const table = catalog.tables.find((entry) => entry.id === "unstableEnchants");
	return typedRows({ columns: UnstableEnchantsColumns, rows: table?.rows ?? [] });
}

const AlchemyEnergyColumns = [{ name: "kind", type: "string" }, { name: "energy", type: "number" }] as const;
export interface AlchemyEnergyRow {
	[key: string]: unknown;
	kind?: string;
	energy?: number;
}

/** Typed rows of the `alchemyEnergy` table. */
export function alchemyEnergyRows(catalog: Pick<MwlContentCatalog, 'tables'>): AlchemyEnergyRow[] {
	const table = catalog.tables.find((entry) => entry.id === "alchemyEnergy");
	return typedRows({ columns: AlchemyEnergyColumns, rows: table?.rows ?? [] });
}

const AlchemyScaledEnergyColumns = [{ name: "item", type: "string" }, { name: "total", type: "number" }, { name: "outputQuantity", type: "number" }] as const;
export interface AlchemyScaledEnergyRow {
	[key: string]: unknown;
	item?: string;
	total?: number;
	outputQuantity?: number;
}

/** Typed rows of the `alchemyScaledEnergy` table. */
export function alchemyScaledEnergyRows(catalog: Pick<MwlContentCatalog, 'tables'>): AlchemyScaledEnergyRow[] {
	const table = catalog.tables.find((entry) => entry.id === "alchemyScaledEnergy");
	return typedRows({ columns: AlchemyScaledEnergyColumns, rows: table?.rows ?? [] });
}

const AlchemyScrapRatioColumns = [{ name: "item", type: "string" }, { name: "base", type: "number" }, { name: "outQuantity", type: "number" }] as const;
export interface AlchemyScrapRatioRow {
	[key: string]: unknown;
	item?: string;
	base?: number;
	outQuantity?: number;
}

/** Typed rows of the `alchemyScrapRatio` table. */
export function alchemyScrapRatioRows(catalog: Pick<MwlContentCatalog, 'tables'>): AlchemyScrapRatioRow[] {
	const table = catalog.tables.find((entry) => entry.id === "alchemyScrapRatio");
	return typedRows({ columns: AlchemyScrapRatioColumns, rows: table?.rows ?? [] });
}

const AlchemyKnownEnergyColumns = [{ name: "item", type: "string" }, { name: "energy", type: "number" }] as const;
export interface AlchemyKnownEnergyRow {
	[key: string]: unknown;
	item?: string;
	energy?: number;
}

/** Typed rows of the `alchemyKnownEnergy` table. */
export function alchemyKnownEnergyRows(catalog: Pick<MwlContentCatalog, 'tables'>): AlchemyKnownEnergyRow[] {
	const table = catalog.tables.find((entry) => entry.id === "alchemyKnownEnergy");
	return typedRows({ columns: AlchemyKnownEnergyColumns, rows: table?.rows ?? [] });
}

const AlchemyRecipesColumns = [{ name: "id", type: "string" }, { name: "ingredients", type: "list" }, { name: "result", type: "string" }, { name: "resultQuantity", type: "number" }, { name: "energyCost", type: "number" }, { name: "requiresIdentified", type: "boolean" }] as const;
export interface AlchemyRecipesRow {
	[key: string]: unknown;
	id?: string;
	ingredients?: string[];
	result?: string;
	resultQuantity?: number;
	energyCost?: number;
	requiresIdentified?: boolean;
}

/** Typed rows of the `alchemyRecipes` table. */
export function alchemyRecipesRows(catalog: Pick<MwlContentCatalog, 'tables'>): AlchemyRecipesRow[] {
	const table = catalog.tables.find((entry) => entry.id === "alchemyRecipes");
	return typedRows({ columns: AlchemyRecipesColumns, rows: table?.rows ?? [] });
}

const AlchemyRecipeManifestColumns = [{ name: "id", type: "string" }, { name: "group", type: "string" }, { name: "javaRecipe", type: "string" }, { name: "recipe", type: "string" }] as const;
export interface AlchemyRecipeManifestRow {
	[key: string]: unknown;
	id?: string;
	group?: string;
	javaRecipe?: string;
	recipe?: string;
}

/** Typed rows of the `alchemyRecipeManifest` table. */
export function alchemyRecipeManifestRows(catalog: Pick<MwlContentCatalog, 'tables'>): AlchemyRecipeManifestRow[] {
	const table = catalog.tables.find((entry) => entry.id === "alchemyRecipeManifest");
	return typedRows({ columns: AlchemyRecipeManifestColumns, rows: table?.rows ?? [] });
}

const ItemAssetSourcesColumns = [{ name: "slot", type: "string" }, { name: "image", type: "string" }] as const;
export interface ItemAssetSourcesRow {
	[key: string]: unknown;
	slot?: string;
	image?: string;
}

/** Typed rows of the `itemAssetSources` table. */
export function itemAssetSourcesRows(catalog: Pick<MwlContentCatalog, 'tables'>): ItemAssetSourcesRow[] {
	const table = catalog.tables.find((entry) => entry.id === "itemAssetSources");
	return typedRows({ columns: ItemAssetSourcesColumns, rows: table?.rows ?? [] });
}

const MonsterSpriteOverridesColumns = [{ name: "monster", type: "string" }, { name: "sprite", type: "string" }] as const;
export interface MonsterSpriteOverridesRow {
	[key: string]: unknown;
	monster?: string;
	sprite?: string;
}

/** Typed rows of the `monsterSpriteOverrides` table. */
export function monsterSpriteOverridesRows(catalog: Pick<MwlContentCatalog, 'tables'>): MonsterSpriteOverridesRow[] {
	const table = catalog.tables.find((entry) => entry.id === "monsterSpriteOverrides");
	return typedRows({ columns: MonsterSpriteOverridesColumns, rows: table?.rows ?? [] });
}

const MonsterSpriteFramesColumns = [{ name: "monster", type: "string" }, { name: "frame_width", type: "number" }, { name: "frame_height", type: "number" }, { name: "idle", type: "number" }] as const;
export interface MonsterSpriteFramesRow {
	[key: string]: unknown;
	monster?: string;
	frame_width?: number;
	frame_height?: number;
	idle?: number;
}

/** Typed rows of the `monsterSpriteFrames` table. */
export function monsterSpriteFramesRows(catalog: Pick<MwlContentCatalog, 'tables'>): MonsterSpriteFramesRow[] {
	const table = catalog.tables.find((entry) => entry.id === "monsterSpriteFrames");
	return typedRows({ columns: MonsterSpriteFramesColumns, rows: table?.rows ?? [] });
}

const BadgeCatalogueColumns = [{ name: "id", type: "string" }, { name: "counter", type: "string" }, { name: "target", type: "number" }, { name: "description", type: "string" }, { name: "icon", type: "number" }] as const;
export interface BadgeCatalogueRow {
	[key: string]: unknown;
	id?: string;
	counter?: string;
	target?: number;
	description?: string;
	icon?: number;
}

/** Typed rows of the `badgeCatalogue` table. */
export function badgeCatalogueRows(catalog: Pick<MwlContentCatalog, 'tables'>): BadgeCatalogueRow[] {
	const table = catalog.tables.find((entry) => entry.id === "badgeCatalogue");
	return typedRows({ columns: BadgeCatalogueColumns, rows: table?.rows ?? [] });
}

const BuffDurationsColumns = [{ name: "buff", type: "string" }, { name: "duration", type: "number" }] as const;
export interface BuffDurationsRow {
	[key: string]: unknown;
	buff?: string;
	duration?: number;
}

/** Typed rows of the `buffDurations` table. */
export function buffDurationsRows(catalog: Pick<MwlContentCatalog, 'tables'>): BuffDurationsRow[] {
	const table = catalog.tables.find((entry) => entry.id === "buffDurations");
	return typedRows({ columns: BuffDurationsColumns, rows: table?.rows ?? [] });
}

const ConsumableClassAliasesColumns = [{ name: "sourceClass", type: "string" }, { name: "item", type: "string" }, { name: "category", type: "string" }] as const;
export interface ConsumableClassAliasesRow {
	[key: string]: unknown;
	sourceClass?: string;
	item?: string;
	category?: string;
}

/** Typed rows of the `consumableClassAliases` table. */
export function consumableClassAliasesRows(catalog: Pick<MwlContentCatalog, 'tables'>): ConsumableClassAliasesRow[] {
	const table = catalog.tables.find((entry) => entry.id === "consumableClassAliases");
	return typedRows({ columns: ConsumableClassAliasesColumns, rows: table?.rows ?? [] });
}

const CurseDefinitionsColumns = [{ name: "id", type: "string" }, { name: "type", type: "string" }, { name: "locks", type: "boolean" }, { name: "nameKey", type: "string" }, { name: "descriptionKey", type: "string" }, { name: "curse", type: "string" }] as const;
export interface CurseDefinitionsRow {
	[key: string]: unknown;
	id?: string;
	type?: string;
	locks?: boolean;
	nameKey?: string;
	descriptionKey?: string;
	curse?: string;
}

/** Typed rows of the `curseDefinitions` table. */
export function curseDefinitionsRows(catalog: Pick<MwlContentCatalog, 'tables'>): CurseDefinitionsRow[] {
	const table = catalog.tables.find((entry) => entry.id === "curseDefinitions");
	return typedRows({ columns: CurseDefinitionsColumns, rows: table?.rows ?? [] });
}

const MonsterRosterByDepthColumns = [{ name: "depth", type: "number" }, { name: "roster", type: "list" }] as const;
export interface MonsterRosterByDepthRow {
	[key: string]: unknown;
	depth?: number;
	roster?: string[];
}

/** Typed rows of the `monsterRosterByDepth` table. */
export function monsterRosterByDepthRows(catalog: Pick<MwlContentCatalog, 'tables'>): MonsterRosterByDepthRow[] {
	const table = catalog.tables.find((entry) => entry.id === "monsterRosterByDepth");
	return typedRows({ columns: MonsterRosterByDepthColumns, rows: table?.rows ?? [] });
}

const RegionTrapTablesColumns = [{ name: "region", type: "string" }, { name: "kinds", type: "list" }, { name: "weights", type: "list" }] as const;
export interface RegionTrapTablesRow {
	[key: string]: unknown;
	region?: string;
	kinds?: string[];
	weights?: string[];
}

/** Typed rows of the `regionTrapTables` table. */
export function regionTrapTablesRows(catalog: Pick<MwlContentCatalog, 'tables'>): RegionTrapTablesRow[] {
	const table = catalog.tables.find((entry) => entry.id === "regionTrapTables");
	return typedRows({ columns: RegionTrapTablesColumns, rows: table?.rows ?? [] });
}

const RegionPaintRulesColumns = [{ name: "region", type: "string" }, { name: "waterNormal", type: "number" }, { name: "waterFeeling", type: "number" }, { name: "grassNormal", type: "number" }, { name: "grassFeeling", type: "number" }, { name: "waterSmoothness", type: "number" }, { name: "grassSmoothness", type: "number" }] as const;
export interface RegionPaintRulesRow {
	[key: string]: unknown;
	region?: string;
	waterNormal?: number;
	waterFeeling?: number;
	grassNormal?: number;
	grassFeeling?: number;
	waterSmoothness?: number;
	grassSmoothness?: number;
}

/** Typed rows of the `regionPaintRules` table. */
export function regionPaintRulesRows(catalog: Pick<MwlContentCatalog, 'tables'>): RegionPaintRulesRow[] {
	const table = catalog.tables.find((entry) => entry.id === "regionPaintRules");
	return typedRows({ columns: RegionPaintRulesColumns, rows: table?.rows ?? [] });
}

const FloorSetTierProbsColumns = [{ name: "index", type: "number" }, { name: "chances", type: "list" }] as const;
export interface FloorSetTierProbsRow {
	[key: string]: unknown;
	index?: number;
	chances?: string[];
}

/** Typed rows of the `floorSetTierProbs` table. */
export function floorSetTierProbsRows(catalog: Pick<MwlContentCatalog, 'tables'>): FloorSetTierProbsRow[] {
	const table = catalog.tables.find((entry) => entry.id === "floorSetTierProbs");
	return typedRows({ columns: FloorSetTierProbsColumns, rows: table?.rows ?? [] });
}

const ItemInfoFramesColumns = [{ name: "id", type: "string" }, { name: "image", type: "string" }, { name: "frame", type: "number" }, { name: "width", type: "number" }, { name: "height", type: "number" }] as const;
export interface ItemInfoFramesRow {
	[key: string]: unknown;
	id?: string;
	image?: string;
	frame?: number;
	width?: number;
	height?: number;
}

/** Typed rows of the `itemInfoFrames` table. */
export function itemInfoFramesRows(catalog: Pick<MwlContentCatalog, 'tables'>): ItemInfoFramesRow[] {
	const table = catalog.tables.find((entry) => entry.id === "itemInfoFrames");
	return typedRows({ columns: ItemInfoFramesColumns, rows: table?.rows ?? [] });
}

const ItemInfoClassImagesColumns = [{ name: "id", type: "string" }, { name: "className", type: "string" }, { name: "image", type: "string" }, { name: "source", type: "string" }] as const;
export interface ItemInfoClassImagesRow {
	[key: string]: unknown;
	id?: string;
	className?: string;
	image?: string;
	source?: string;
}

/** Typed rows of the `itemInfoClassImages` table. */
export function itemInfoClassImagesRows(catalog: Pick<MwlContentCatalog, 'tables'>): ItemInfoClassImagesRow[] {
	const table = catalog.tables.find((entry) => entry.id === "itemInfoClassImages");
	return typedRows({ columns: ItemInfoClassImagesColumns, rows: table?.rows ?? [] });
}

const ItemCategoriesColumns = [{ name: "item", type: "string" }, { name: "category", type: "string" }] as const;
export interface ItemCategoriesRow {
	[key: string]: unknown;
	item?: string;
	category?: string;
}

/** Typed rows of the `itemCategories` table. */
export function itemCategoriesRows(catalog: Pick<MwlContentCatalog, 'tables'>): ItemCategoriesRow[] {
	const table = catalog.tables.find((entry) => entry.id === "itemCategories");
	return typedRows({ columns: ItemCategoriesColumns, rows: table?.rows ?? [] });
}

const ItemNameKeysColumns = [{ name: "item", type: "string" }, { name: "nameKey", type: "string" }] as const;
export interface ItemNameKeysRow {
	[key: string]: unknown;
	item?: string;
	nameKey?: string;
}

/** Typed rows of the `itemNameKeys` table. */
export function itemNameKeysRows(catalog: Pick<MwlContentCatalog, 'tables'>): ItemNameKeysRow[] {
	const table = catalog.tables.find((entry) => entry.id === "itemNameKeys");
	return typedRows({ columns: ItemNameKeysColumns, rows: table?.rows ?? [] });
}

const SpecialItemGroundKindsColumns = [{ name: "sourceClass", type: "string" }, { name: "groundKind", type: "string" }] as const;
export interface SpecialItemGroundKindsRow {
	[key: string]: unknown;
	sourceClass?: string;
	groundKind?: string;
}

/** Typed rows of the `specialItemGroundKinds` table. */
export function specialItemGroundKindsRows(catalog: Pick<MwlContentCatalog, 'tables'>): SpecialItemGroundKindsRow[] {
	const table = catalog.tables.find((entry) => entry.id === "specialItemGroundKinds");
	return typedRows({ columns: SpecialItemGroundKindsColumns, rows: table?.rows ?? [] });
}

const GroundItemNameKeysColumns = [{ name: "groundKind", type: "string" }, { name: "nameKey", type: "string" }] as const;
export interface GroundItemNameKeysRow {
	[key: string]: unknown;
	groundKind?: string;
	nameKey?: string;
}

/** Typed rows of the `groundItemNameKeys` table. */
export function groundItemNameKeysRows(catalog: Pick<MwlContentCatalog, 'tables'>): GroundItemNameKeysRow[] {
	const table = catalog.tables.find((entry) => entry.id === "groundItemNameKeys");
	return typedRows({ columns: GroundItemNameKeysColumns, rows: table?.rows ?? [] });
}

const ItemActionKeysColumns = [{ name: "item", type: "string" }, { name: "actionKey", type: "string" }, { name: "capitalize", type: "boolean" }] as const;
export interface ItemActionKeysRow {
	[key: string]: unknown;
	item?: string;
	actionKey?: string;
	capitalize?: boolean;
}

/** Typed rows of the `itemActionKeys` table. */
export function itemActionKeysRows(catalog: Pick<MwlContentCatalog, 'tables'>): ItemActionKeysRow[] {
	const table = catalog.tables.find((entry) => entry.id === "itemActionKeys");
	return typedRows({ columns: ItemActionKeysColumns, rows: table?.rows ?? [] });
}

const ItemInstanceRulesColumns = [{ name: "item", type: "string" }, { name: "needsInstance", type: "boolean" }] as const;
export interface ItemInstanceRulesRow {
	[key: string]: unknown;
	item?: string;
	needsInstance?: boolean;
}

/** Typed rows of the `itemInstanceRules` table. */
export function itemInstanceRulesRows(catalog: Pick<MwlContentCatalog, 'tables'>): ItemInstanceRulesRow[] {
	const table = catalog.tables.find((entry) => entry.id === "itemInstanceRules");
	return typedRows({ columns: ItemInstanceRulesColumns, rows: table?.rows ?? [] });
}

const SpecialItemInventoryRulesColumns = [{ name: "sourceClass", type: "string" }, { name: "itemId", type: "string" }, { name: "identified", type: "boolean" }, { name: "cursed", type: "boolean" }] as const;
export interface SpecialItemInventoryRulesRow {
	[key: string]: unknown;
	sourceClass?: string;
	itemId?: string;
	identified?: boolean;
	cursed?: boolean;
}

/** Typed rows of the `specialItemInventoryRules` table. */
export function specialItemInventoryRulesRows(catalog: Pick<MwlContentCatalog, 'tables'>): SpecialItemInventoryRulesRow[] {
	const table = catalog.tables.find((entry) => entry.id === "specialItemInventoryRules");
	return typedRows({ columns: SpecialItemInventoryRulesColumns, rows: table?.rows ?? [] });
}

const RingClassAliasesColumns = [{ name: "sourceClass", type: "string" }, { name: "item", type: "string" }] as const;
export interface RingClassAliasesRow {
	[key: string]: unknown;
	sourceClass?: string;
	item?: string;
}

/** Typed rows of the `ringClassAliases` table. */
export function ringClassAliasesRows(catalog: Pick<MwlContentCatalog, 'tables'>): RingClassAliasesRow[] {
	const table = catalog.tables.find((entry) => entry.id === "ringClassAliases");
	return typedRows({ columns: RingClassAliasesColumns, rows: table?.rows ?? [] });
}

const ItemGroundKindAliasesColumns = [{ name: "itemId", type: "string" }, { name: "groundKind", type: "string" }] as const;
export interface ItemGroundKindAliasesRow {
	[key: string]: unknown;
	itemId?: string;
	groundKind?: string;
}

/** Typed rows of the `itemGroundKindAliases` table. */
export function itemGroundKindAliasesRows(catalog: Pick<MwlContentCatalog, 'tables'>): ItemGroundKindAliasesRow[] {
	const table = catalog.tables.find((entry) => entry.id === "itemGroundKindAliases");
	return typedRows({ columns: ItemGroundKindAliasesColumns, rows: table?.rows ?? [] });
}

const ItemFramesColumns = [{ name: "kind", type: "string" }, { name: "frame", type: "number" }] as const;
export interface ItemFramesRow {
	[key: string]: unknown;
	kind?: string;
	frame?: number;
}

/** Typed rows of the `itemFrames` table. */
export function itemFramesRows(catalog: Pick<MwlContentCatalog, 'tables'>): ItemFramesRow[] {
	const table = catalog.tables.find((entry) => entry.id === "itemFrames");
	return typedRows({ columns: ItemFramesColumns, rows: table?.rows ?? [] });
}

const EquipmentStatRulesColumns = [{ name: "kind", type: "string" }, { name: "minFormula", type: "string" }, { name: "maxFormula", type: "string" }] as const;
export interface EquipmentStatRulesRow {
	[key: string]: unknown;
	kind?: string;
	minFormula?: string;
	maxFormula?: string;
}

/** Typed rows of the `equipmentStatRules` table. */
export function equipmentStatRulesRows(catalog: Pick<MwlContentCatalog, 'tables'>): EquipmentStatRulesRow[] {
	const table = catalog.tables.find((entry) => entry.id === "equipmentStatRules");
	return typedRows({ columns: EquipmentStatRulesColumns, rows: table?.rows ?? [] });
}

const WeaponCombatRulesColumns = [{ name: "weapon", type: "string" }, { name: "maxFormula", type: "string" }, { name: "accuracy", type: "number" }, { name: "delay", type: "number" }, { name: "reach", type: "number" }, { name: "defenseFormula", type: "string" }] as const;
export interface WeaponCombatRulesRow {
	[key: string]: unknown;
	weapon?: string;
	maxFormula?: string;
	accuracy?: number;
	delay?: number;
	reach?: number;
	defenseFormula?: string;
}

/** Typed rows of the `weaponCombatRules` table. */
export function weaponCombatRulesRows(catalog: Pick<MwlContentCatalog, 'tables'>): WeaponCombatRulesRow[] {
	const table = catalog.tables.find((entry) => entry.id === "weaponCombatRules");
	return typedRows({ columns: WeaponCombatRulesColumns, rows: table?.rows ?? [] });
}

const ItemSpecificFramesColumns = [{ name: "item", type: "string" }, { name: "frame", type: "number" }] as const;
export interface ItemSpecificFramesRow {
	[key: string]: unknown;
	item?: string;
	frame?: number;
}

/** Typed rows of the `itemSpecificFrames` table. */
export function itemSpecificFramesRows(catalog: Pick<MwlContentCatalog, 'tables'>): ItemSpecificFramesRow[] {
	const table = catalog.tables.find((entry) => entry.id === "itemSpecificFrames");
	return typedRows({ columns: ItemSpecificFramesColumns, rows: table?.rows ?? [] });
}

const StartingWeaponFramesColumns = [{ name: "class", type: "string" }, { name: "frame", type: "number" }] as const;
export interface StartingWeaponFramesRow {
	[key: string]: unknown;
	class?: string;
	frame?: number;
}

/** Typed rows of the `startingWeaponFrames` table. */
export function startingWeaponFramesRows(catalog: Pick<MwlContentCatalog, 'tables'>): StartingWeaponFramesRow[] {
	const table = catalog.tables.find((entry) => entry.id === "startingWeaponFrames");
	return typedRows({ columns: StartingWeaponFramesColumns, rows: table?.rows ?? [] });
}

const ConsumableStatsColumns = [{ name: "item", type: "string" }, { name: "hunger", type: "number" }, { name: "heal", type: "number" }] as const;
export interface ConsumableStatsRow {
	[key: string]: unknown;
	item?: string;
	hunger?: number;
	heal?: number;
}

/** Typed rows of the `consumableStats` table. */
export function consumableStatsRows(catalog: Pick<MwlContentCatalog, 'tables'>): ConsumableStatsRow[] {
	const table = catalog.tables.find((entry) => entry.id === "consumableStats");
	return typedRows({ columns: ConsumableStatsColumns, rows: table?.rows ?? [] });
}

const ItemEffectValuesColumns = [{ name: "id", type: "string" }, { name: "item", type: "string" }, { name: "effect", type: "string" }, { name: "value", type: "number" }] as const;
export interface ItemEffectValuesRow {
	[key: string]: unknown;
	id?: string;
	item?: string;
	effect?: string;
	value?: number;
}

/** Typed rows of the `itemEffectValues` table. */
export function itemEffectValuesRows(catalog: Pick<MwlContentCatalog, 'tables'>): ItemEffectValuesRow[] {
	const table = catalog.tables.find((entry) => entry.id === "itemEffectValues");
	return typedRows({ columns: ItemEffectValuesColumns, rows: table?.rows ?? [] });
}

const SandalsSeedReqsColumns = [{ name: "seed", type: "string" }, { name: "charge", type: "number" }] as const;
export interface SandalsSeedReqsRow {
	[key: string]: unknown;
	seed?: string;
	charge?: number;
}

/** Typed rows of the `sandalsSeedReqs` table. */
export function sandalsSeedReqsRows(catalog: Pick<MwlContentCatalog, 'tables'>): SandalsSeedReqsRow[] {
	const table = catalog.tables.find((entry) => entry.id === "sandalsSeedReqs");
	return typedRows({ columns: SandalsSeedReqsColumns, rows: table?.rows ?? [] });
}

const ConsumableDescriptionKeysColumns = [{ name: "item", type: "string" }, { name: "descriptionKey", type: "string" }] as const;
export interface ConsumableDescriptionKeysRow {
	[key: string]: unknown;
	item?: string;
	descriptionKey?: string;
}

/** Typed rows of the `consumableDescriptionKeys` table. */
export function consumableDescriptionKeysRows(catalog: Pick<MwlContentCatalog, 'tables'>): ConsumableDescriptionKeysRow[] {
	const table = catalog.tables.find((entry) => entry.id === "consumableDescriptionKeys");
	return typedRows({ columns: ConsumableDescriptionKeysColumns, rows: table?.rows ?? [] });
}

const EquipmentDescriptionKeysColumns = [{ name: "item", type: "string" }, { name: "descriptionKey", type: "string" }] as const;
export interface EquipmentDescriptionKeysRow {
	[key: string]: unknown;
	item?: string;
	descriptionKey?: string;
}

/** Typed rows of the `equipmentDescriptionKeys` table. */
export function equipmentDescriptionKeysRows(catalog: Pick<MwlContentCatalog, 'tables'>): EquipmentDescriptionKeysRow[] {
	const table = catalog.tables.find((entry) => entry.id === "equipmentDescriptionKeys");
	return typedRows({ columns: EquipmentDescriptionKeysColumns, rows: table?.rows ?? [] });
}

const BombRulesColumns = [{ name: "variant", type: "string" }, { name: "chainRadius", type: "number" }, { name: "affectedRadius", type: "number" }, { name: "baseBlast", type: "boolean" }, { name: "piercesArmor", type: "boolean" }, { name: "minBase", type: "number" }, { name: "minPerDepth", type: "number" }, { name: "maxBase", type: "number" }, { name: "maxPerDepth", type: "number" }] as const;
export interface BombRulesRow {
	[key: string]: unknown;
	variant?: string;
	chainRadius?: number;
	affectedRadius?: number;
	baseBlast?: boolean;
	piercesArmor?: boolean;
	minBase?: number;
	minPerDepth?: number;
	maxBase?: number;
	maxPerDepth?: number;
}

/** Typed rows of the `bombRules` table. */
export function bombRulesRows(catalog: Pick<MwlContentCatalog, 'tables'>): BombRulesRow[] {
	const table = catalog.tables.find((entry) => entry.id === "bombRules");
	return typedRows({ columns: BombRulesColumns, rows: table?.rows ?? [] });
}

const ItemLimitsColumns = [{ name: "item", type: "string" }, { name: "value", type: "number" }] as const;
export interface ItemLimitsRow {
	[key: string]: unknown;
	item?: string;
	value?: number;
}

/** Typed rows of the `itemLimits` table. */
export function itemLimitsRows(catalog: Pick<MwlContentCatalog, 'tables'>): ItemLimitsRow[] {
	const table = catalog.tables.find((entry) => entry.id === "itemLimits");
	return typedRows({ columns: ItemLimitsColumns, rows: table?.rows ?? [] });
}

const MonsterLootColumns = [{ name: "monster", type: "string" }, { name: "chance", type: "number" }, { name: "kind", type: "string" }] as const;
export interface MonsterLootRow {
	[key: string]: unknown;
	monster?: string;
	chance?: number;
	kind?: string;
}

/** Typed rows of the `monsterLoot` table. */
export function monsterLootRows(catalog: Pick<MwlContentCatalog, 'tables'>): MonsterLootRow[] {
	const table = catalog.tables.find((entry) => entry.id === "monsterLoot");
	return typedRows({ columns: MonsterLootColumns, rows: table?.rows ?? [] });
}

const LimitedDropDecayColumns = [{ name: "monster", type: "string" }, { name: "mode", type: "string" }, { name: "value", type: "number" }] as const;
export interface LimitedDropDecayRow {
	[key: string]: unknown;
	monster?: string;
	mode?: string;
	value?: number;
}

/** Typed rows of the `limitedDropDecay` table. */
export function limitedDropDecayRows(catalog: Pick<MwlContentCatalog, 'tables'>): LimitedDropDecayRow[] {
	const table = catalog.tables.find((entry) => entry.id === "limitedDropDecay");
	return typedRows({ columns: LimitedDropDecayColumns, rows: table?.rows ?? [] });
}

const MissileDefinitionsColumns = [{ name: "id", type: "string" }, { name: "sourceClass", type: "string" }, { name: "tier", type: "number" }, { name: "minDamage", type: "number" }, { name: "maxDamage", type: "number" }, { name: "baseUses", type: "number" }] as const;
export interface MissileDefinitionsRow {
	[key: string]: unknown;
	id?: string;
	sourceClass?: string;
	tier?: number;
	minDamage?: number;
	maxDamage?: number;
	baseUses?: number;
}

/** Typed rows of the `missileDefinitions` table. */
export function missileDefinitionsRows(catalog: Pick<MwlContentCatalog, 'tables'>): MissileDefinitionsRow[] {
	const table = catalog.tables.find((entry) => entry.id === "missileDefinitions");
	return typedRows({ columns: MissileDefinitionsColumns, rows: table?.rows ?? [] });
}

const MissileUpgradeRulesColumns = [{ name: "sourceClass", type: "string" }, { name: "minPerLevel", type: "number" }, { name: "maxPerLevel", type: "number" }] as const;
export interface MissileUpgradeRulesRow {
	[key: string]: unknown;
	sourceClass?: string;
	minPerLevel?: number;
	maxPerLevel?: number;
}

/** Typed rows of the `missileUpgradeRules` table. */
export function missileUpgradeRulesRows(catalog: Pick<MwlContentCatalog, 'tables'>): MissileUpgradeRulesRow[] {
	const table = catalog.tables.find((entry) => entry.id === "missileUpgradeRules");
	return typedRows({ columns: MissileUpgradeRulesColumns, rows: table?.rows ?? [] });
}

const MissileDescriptionKeysColumns = [{ name: "id", type: "string" }, { name: "item", type: "string" }, { name: "descriptionKey", type: "string" }] as const;
export interface MissileDescriptionKeysRow {
	[key: string]: unknown;
	id?: string;
	item?: string;
	descriptionKey?: string;
}

/** Typed rows of the `missileDescriptionKeys` table. */
export function missileDescriptionKeysRows(catalog: Pick<MwlContentCatalog, 'tables'>): MissileDescriptionKeysRow[] {
	const table = catalog.tables.find((entry) => entry.id === "missileDescriptionKeys");
	return typedRows({ columns: MissileDescriptionKeysColumns, rows: table?.rows ?? [] });
}

const MonsterStatusImmunitiesColumns = [{ name: "monster", type: "string" }, { name: "subtype", type: "string" }, { name: "immunities", type: "list" }] as const;
export interface MonsterStatusImmunitiesRow {
	[key: string]: unknown;
	monster?: string;
	subtype?: string;
	immunities?: string[];
}

/** Typed rows of the `monsterStatusImmunities` table. */
export function monsterStatusImmunitiesRows(catalog: Pick<MwlContentCatalog, 'tables'>): MonsterStatusImmunitiesRow[] {
	const table = catalog.tables.find((entry) => entry.id === "monsterStatusImmunities");
	return typedRows({ columns: MonsterStatusImmunitiesColumns, rows: table?.rows ?? [] });
}

const StandardRoomChancesColumns = [{ name: "depth", type: "number" }, { name: "chances", type: "list" }] as const;
export interface StandardRoomChancesRow {
	[key: string]: unknown;
	depth?: number;
	chances?: string[];
}

/** Typed rows of the `standardRoomChances` table. */
export function standardRoomChancesRows(catalog: Pick<MwlContentCatalog, 'tables'>): StandardRoomChancesRow[] {
	const table = catalog.tables.find((entry) => entry.id === "standardRoomChances");
	return typedRows({ columns: StandardRoomChancesColumns, rows: table?.rows ?? [] });
}

const RegionRoomCountsColumns = [{ name: "region", type: "string" }, { name: "standardMax", type: "number" }, { name: "standardBase", type: "number" }, { name: "standardWeights", type: "list" }, { name: "specialMax", type: "number" }, { name: "specialBase", type: "number" }, { name: "specialWeights", type: "list" }] as const;
export interface RegionRoomCountsRow {
	[key: string]: unknown;
	region?: string;
	standardMax?: number;
	standardBase?: number;
	standardWeights?: string[];
	specialMax?: number;
	specialBase?: number;
	specialWeights?: string[];
}

/** Typed rows of the `regionRoomCounts` table. */
export function regionRoomCountsRows(catalog: Pick<MwlContentCatalog, 'tables'>): RegionRoomCountsRow[] {
	const table = catalog.tables.find((entry) => entry.id === "regionRoomCounts");
	return typedRows({ columns: RegionRoomCountsColumns, rows: table?.rows ?? [] });
}

const ConnectionRoomChanceRowsColumns = [{ name: "depth", type: "number" }, { name: "chances", type: "list" }] as const;
export interface ConnectionRoomChanceRowsRow {
	[key: string]: unknown;
	depth?: number;
	chances?: string[];
}

/** Typed rows of the `connectionRoomChanceRows` table. */
export function connectionRoomChanceRowsRows(catalog: Pick<MwlContentCatalog, 'tables'>): ConnectionRoomChanceRowsRow[] {
	const table = catalog.tables.find((entry) => entry.id === "connectionRoomChanceRows");
	return typedRows({ columns: ConnectionRoomChanceRowsColumns, rows: table?.rows ?? [] });
}

const BossTransitionsColumns = [{ name: "depth", type: "number" }, { name: "kind", type: "string" }, { name: "next", type: "string" }, { name: "victory", type: "string" }] as const;
export interface BossTransitionsRow {
	[key: string]: unknown;
	depth?: number;
	kind?: string;
	next?: string;
	victory?: string;
}

/** Typed rows of the `bossTransitions` table. */
export function bossTransitionsRows(catalog: Pick<MwlContentCatalog, 'tables'>): BossTransitionsRow[] {
	const table = catalog.tables.find((entry) => entry.id === "bossTransitions");
	return typedRows({ columns: BossTransitionsColumns, rows: table?.rows ?? [] });
}

const ScenarioChaptersColumns = [{ name: "id", type: "string" }, { name: "firstDepth", type: "number" }, { name: "bossDepth", type: "number" }, { name: "bossKind", type: "string" }] as const;
export interface ScenarioChaptersRow {
	[key: string]: unknown;
	id?: string;
	firstDepth?: number;
	bossDepth?: number;
	bossKind?: string;
}

/** Typed rows of the `scenarioChapters` table. */
export function scenarioChaptersRows(catalog: Pick<MwlContentCatalog, 'tables'>): ScenarioChaptersRow[] {
	const table = catalog.tables.find((entry) => entry.id === "scenarioChapters");
	return typedRows({ columns: ScenarioChaptersColumns, rows: table?.rows ?? [] });
}

const ScenarioQuestsColumns = [{ name: "id", type: "string" }, { name: "depths", type: "list" }, { name: "rollBase", type: "number" }] as const;
export interface ScenarioQuestsRow {
	[key: string]: unknown;
	id?: string;
	depths?: string[];
	rollBase?: number;
}

/** Typed rows of the `scenarioQuests` table. */
export function scenarioQuestsRows(catalog: Pick<MwlContentCatalog, 'tables'>): ScenarioQuestsRow[] {
	const table = catalog.tables.find((entry) => entry.id === "scenarioQuests");
	return typedRows({ columns: ScenarioQuestsColumns, rows: table?.rows ?? [] });
}

const QuestDefinitionsColumns = [{ name: "id", type: "string" }, { name: "conditionSwitch", type: "string" }, { name: "description", type: "string" }, { name: "quest", type: "string" }] as const;
export interface QuestDefinitionsRow {
	[key: string]: unknown;
	id?: string;
	conditionSwitch?: string;
	description?: string;
	quest?: string;
}

/** Typed rows of the `questDefinitions` table. */
export function questDefinitionsRows(catalog: Pick<MwlContentCatalog, 'tables'>): QuestDefinitionsRow[] {
	const table = catalog.tables.find((entry) => entry.id === "questDefinitions");
	return typedRows({ columns: QuestDefinitionsColumns, rows: table?.rows ?? [] });
}

const EquipmentValueRulesColumns = [{ name: "kind", type: "string" }, { name: "basePerTier", type: "number" }, { name: "positiveAffixMultiplier", type: "number" }, { name: "knownCurseMultiplier", type: "number" }, { name: "identifiedLevelBase", type: "number" }] as const;
export interface EquipmentValueRulesRow {
	[key: string]: unknown;
	kind?: string;
	basePerTier?: number;
	positiveAffixMultiplier?: number;
	knownCurseMultiplier?: number;
	identifiedLevelBase?: number;
}

/** Typed rows of the `equipmentValueRules` table. */
export function equipmentValueRulesRows(catalog: Pick<MwlContentCatalog, 'tables'>): EquipmentValueRulesRow[] {
	const table = catalog.tables.find((entry) => entry.id === "equipmentValueRules");
	return typedRows({ columns: EquipmentValueRulesColumns, rows: table?.rows ?? [] });
}

const ItemUnitValuesColumns = [{ name: "item", type: "string" }, { name: "value", type: "number" }] as const;
export interface ItemUnitValuesRow {
	[key: string]: unknown;
	item?: string;
	value?: number;
}

/** Typed rows of the `itemUnitValues` table. */
export function itemUnitValuesRows(catalog: Pick<MwlContentCatalog, 'tables'>): ItemUnitValuesRow[] {
	const table = catalog.tables.find((entry) => entry.id === "itemUnitValues");
	return typedRows({ columns: ItemUnitValuesColumns, rows: table?.rows ?? [] });
}

const TalentSubclassEntriesColumns = [{ name: "subclass", type: "string" }, { name: "talents", type: "list" }] as const;
export interface TalentSubclassEntriesRow {
	[key: string]: unknown;
	subclass?: string;
	talents?: string[];
}

/** Typed rows of the `talentSubclassEntries` table. */
export function talentSubclassEntriesRows(catalog: Pick<MwlContentCatalog, 'tables'>): TalentSubclassEntriesRow[] {
	const table = catalog.tables.find((entry) => entry.id === "talentSubclassEntries");
	return typedRows({ columns: TalentSubclassEntriesColumns, rows: table?.rows ?? [] });
}

const ArmorAbilitiesColumns = [{ name: "id", type: "string" }, { name: "class", type: "string" }, { name: "charge", type: "number" }, { name: "targeting", type: "string" }, { name: "talents", type: "list" }] as const;
export interface ArmorAbilitiesRow {
	[key: string]: unknown;
	id?: string;
	class?: string;
	charge?: number;
	targeting?: string;
	talents?: string[];
}

/** Typed rows of the `armorAbilities` table. */
export function armorAbilitiesRows(catalog: Pick<MwlContentCatalog, 'tables'>): ArmorAbilitiesRow[] {
	const table = catalog.tables.find((entry) => entry.id === "armorAbilities");
	return typedRows({ columns: ArmorAbilitiesColumns, rows: table?.rows ?? [] });
}

const TalentClassEntriesColumns = [{ name: "class", type: "string" }, { name: "tier", type: "number" }, { name: "talents", type: "list" }] as const;
export interface TalentClassEntriesRow {
	[key: string]: unknown;
	class?: string;
	tier?: number;
	talents?: string[];
}

/** Typed rows of the `talentClassEntries` table. */
export function talentClassEntriesRows(catalog: Pick<MwlContentCatalog, 'tables'>): TalentClassEntriesRow[] {
	const table = catalog.tables.find((entry) => entry.id === "talentClassEntries");
	return typedRows({ columns: TalentClassEntriesColumns, rows: table?.rows ?? [] });
}

const WandDefinitionsColumns = [{ name: "id", type: "string" }, { name: "sourceClass", type: "string" }, { name: "type", type: "string" }, { name: "name", type: "string" }] as const;
export interface WandDefinitionsRow {
	[key: string]: unknown;
	id?: string;
	sourceClass?: string;
	type?: string;
	name?: string;
}

/** Typed rows of the `wandDefinitions` table. */
export function wandDefinitionsRows(catalog: Pick<MwlContentCatalog, 'tables'>): WandDefinitionsRow[] {
	const table = catalog.tables.find((entry) => entry.id === "wandDefinitions");
	return typedRows({ columns: WandDefinitionsColumns, rows: table?.rows ?? [] });
}

const WandRangeRulesColumns = [{ name: "type", type: "string" }, { name: "base", type: "number" }, { name: "perLevel", type: "number" }] as const;
export interface WandRangeRulesRow {
	[key: string]: unknown;
	type?: string;
	base?: number;
	perLevel?: number;
}

/** Typed rows of the `wandRangeRules` table. */
export function wandRangeRulesRows(catalog: Pick<MwlContentCatalog, 'tables'>): WandRangeRulesRow[] {
	const table = catalog.tables.find((entry) => entry.id === "wandRangeRules");
	return typedRows({ columns: WandRangeRulesColumns, rows: table?.rows ?? [] });
}

const WandChargeRulesColumns = [{ name: "type", type: "string" }, { name: "ratio", type: "number" }, { name: "min", type: "number" }, { name: "max", type: "number" }] as const;
export interface WandChargeRulesRow {
	[key: string]: unknown;
	type?: string;
	ratio?: number;
	min?: number;
	max?: number;
}

/** Typed rows of the `wandChargeRules` table. */
export function wandChargeRulesRows(catalog: Pick<MwlContentCatalog, 'tables'>): WandChargeRulesRow[] {
	const table = catalog.tables.find((entry) => entry.id === "wandChargeRules");
	return typedRows({ columns: WandChargeRulesColumns, rows: table?.rows ?? [] });
}

const WandDamageRulesColumns = [{ name: "type", type: "string" }, { name: "minBase", type: "number" }, { name: "minPerLevel", type: "number" }, { name: "maxBase", type: "number" }, { name: "maxPerLevel", type: "number" }] as const;
export interface WandDamageRulesRow {
	[key: string]: unknown;
	type?: string;
	minBase?: number;
	minPerLevel?: number;
	maxBase?: number;
	maxPerLevel?: number;
}

/** Typed rows of the `wandDamageRules` table. */
export function wandDamageRulesRows(catalog: Pick<MwlContentCatalog, 'tables'>): WandDamageRulesRow[] {
	const table = catalog.tables.find((entry) => entry.id === "wandDamageRules");
	return typedRows({ columns: WandDamageRulesColumns, rows: table?.rows ?? [] });
}

const WandWardRulesColumns = [{ name: "tier", type: "number" }, { name: "maxHp", type: "number" }, { name: "heal", type: "number" }, { name: "selfDamage", type: "number" }, { name: "zapLimit", type: "number" }] as const;
export interface WandWardRulesRow {
	[key: string]: unknown;
	tier?: number;
	maxHp?: number;
	heal?: number;
	selfDamage?: number;
	zapLimit?: number;
}

/** Typed rows of the `wandWardRules` table. */
export function wandWardRulesRows(catalog: Pick<MwlContentCatalog, 'tables'>): WandWardRulesRow[] {
	const table = catalog.tables.find((entry) => entry.id === "wandWardRules");
	return typedRows({ columns: WandWardRulesColumns, rows: table?.rows ?? [] });
}

const WandFireblastRulesColumns = [{ name: "charges", type: "number" }, { name: "degrees", type: "number" }, { name: "distance", type: "number" }, { name: "fireVolume", type: "number" }, { name: "minLevelFactor", type: "number" }, { name: "maxBase", type: "number" }, { name: "maxPerLevel", type: "number" }] as const;
export interface WandFireblastRulesRow {
	[key: string]: unknown;
	charges?: number;
	degrees?: number;
	distance?: number;
	fireVolume?: number;
	minLevelFactor?: number;
	maxBase?: number;
	maxPerLevel?: number;
}

/** Typed rows of the `wandFireblastRules` table. */
export function wandFireblastRulesRows(catalog: Pick<MwlContentCatalog, 'tables'>): WandFireblastRulesRow[] {
	const table = catalog.tables.find((entry) => entry.id === "wandFireblastRules");
	return typedRows({ columns: WandFireblastRulesColumns, rows: table?.rows ?? [] });
}

const WandRegrowthRulesColumns = [{ name: "charges", type: "number" }, { name: "degrees", type: "number" }, { name: "distance", type: "number" }, { name: "rootsPerCharge", type: "number" }, { name: "grassBase", type: "number" }, { name: "grassPerLevel", type: "number" }, { name: "lotusMinCharges", type: "number" }] as const;
export interface WandRegrowthRulesRow {
	[key: string]: unknown;
	charges?: number;
	degrees?: number;
	distance?: number;
	rootsPerCharge?: number;
	grassBase?: number;
	grassPerLevel?: number;
	lotusMinCharges?: number;
}

/** Typed rows of the `wandRegrowthRules` table. */
export function wandRegrowthRulesRows(catalog: Pick<MwlContentCatalog, 'tables'>): WandRegrowthRulesRow[] {
	const table = catalog.tables.find((entry) => entry.id === "wandRegrowthRules");
	return typedRows({ columns: WandRegrowthRulesColumns, rows: table?.rows ?? [] });
}

import { contentCatalog } from 'mwg/mwl';
import { gameData } from './mwlContent';

/** Each MWL table id retains the row shape and coerced cell types from its column declaration. */
export function typedMwlRows(catalog: Parameters<typeof actorBaseAliasesRows>[0]) {
	return {
		"actorBaseAliases": actorBaseAliasesRows(catalog),
		"heroBaseStats": heroBaseStatsRows(catalog),
		"heroLevelGrowth": heroLevelGrowthRows(catalog),
		"monsterDepthStats": monsterDepthStatsRows(catalog),
		"gooStateStats": gooStateStatsRows(catalog),
		"bruteRageDamage": bruteRageDamageRows(catalog),
		"yogFistSummonStats": yogFistSummonStatsRows(catalog),
		"monsterAiProfiles": monsterAiProfilesRows(catalog),
		"weaponEnchants": weaponEnchantsRows(catalog),
		"armorGlyphs": armorGlyphsRows(catalog),
		"unstableEnchants": unstableEnchantsRows(catalog),
		"alchemyEnergy": alchemyEnergyRows(catalog),
		"alchemyScaledEnergy": alchemyScaledEnergyRows(catalog),
		"alchemyScrapRatio": alchemyScrapRatioRows(catalog),
		"alchemyKnownEnergy": alchemyKnownEnergyRows(catalog),
		"alchemyRecipes": alchemyRecipesRows(catalog),
		"alchemyRecipeManifest": alchemyRecipeManifestRows(catalog),
		"itemAssetSources": itemAssetSourcesRows(catalog),
		"monsterSpriteOverrides": monsterSpriteOverridesRows(catalog),
		"monsterSpriteFrames": monsterSpriteFramesRows(catalog),
		"badgeCatalogue": badgeCatalogueRows(catalog),
		"buffDurations": buffDurationsRows(catalog),
		"consumableClassAliases": consumableClassAliasesRows(catalog),
		"curseDefinitions": curseDefinitionsRows(catalog),
		"monsterRosterByDepth": monsterRosterByDepthRows(catalog),
		"regionTrapTables": regionTrapTablesRows(catalog),
		"regionPaintRules": regionPaintRulesRows(catalog),
		"floorSetTierProbs": floorSetTierProbsRows(catalog),
		"itemInfoFrames": itemInfoFramesRows(catalog),
		"itemInfoClassImages": itemInfoClassImagesRows(catalog),
		"itemCategories": itemCategoriesRows(catalog),
		"itemNameKeys": itemNameKeysRows(catalog),
		"specialItemGroundKinds": specialItemGroundKindsRows(catalog),
		"groundItemNameKeys": groundItemNameKeysRows(catalog),
		"itemActionKeys": itemActionKeysRows(catalog),
		"itemInstanceRules": itemInstanceRulesRows(catalog),
		"specialItemInventoryRules": specialItemInventoryRulesRows(catalog),
		"ringClassAliases": ringClassAliasesRows(catalog),
		"itemGroundKindAliases": itemGroundKindAliasesRows(catalog),
		"itemFrames": itemFramesRows(catalog),
		"equipmentStatRules": equipmentStatRulesRows(catalog),
		"weaponCombatRules": weaponCombatRulesRows(catalog),
		"itemSpecificFrames": itemSpecificFramesRows(catalog),
		"startingWeaponFrames": startingWeaponFramesRows(catalog),
		"consumableStats": consumableStatsRows(catalog),
		"itemEffectValues": itemEffectValuesRows(catalog),
		"sandalsSeedReqs": sandalsSeedReqsRows(catalog),
		"consumableDescriptionKeys": consumableDescriptionKeysRows(catalog),
		"equipmentDescriptionKeys": equipmentDescriptionKeysRows(catalog),
		"bombRules": bombRulesRows(catalog),
		"itemLimits": itemLimitsRows(catalog),
		"monsterLoot": monsterLootRows(catalog),
		"limitedDropDecay": limitedDropDecayRows(catalog),
		"missileDefinitions": missileDefinitionsRows(catalog),
		"missileUpgradeRules": missileUpgradeRulesRows(catalog),
		"missileDescriptionKeys": missileDescriptionKeysRows(catalog),
		"monsterStatusImmunities": monsterStatusImmunitiesRows(catalog),
		"standardRoomChances": standardRoomChancesRows(catalog),
		"regionRoomCounts": regionRoomCountsRows(catalog),
		"connectionRoomChanceRows": connectionRoomChanceRowsRows(catalog),
		"bossTransitions": bossTransitionsRows(catalog),
		"scenarioChapters": scenarioChaptersRows(catalog),
		"scenarioQuests": scenarioQuestsRows(catalog),
		"questDefinitions": questDefinitionsRows(catalog),
		"equipmentValueRules": equipmentValueRulesRows(catalog),
		"itemUnitValues": itemUnitValuesRows(catalog),
		"talentSubclassEntries": talentSubclassEntriesRows(catalog),
		"armorAbilities": armorAbilitiesRows(catalog),
		"talentClassEntries": talentClassEntriesRows(catalog),
		"wandDefinitions": wandDefinitionsRows(catalog),
		"wandRangeRules": wandRangeRulesRows(catalog),
		"wandChargeRules": wandChargeRulesRows(catalog),
		"wandDamageRules": wandDamageRulesRows(catalog),
		"wandWardRules": wandWardRulesRows(catalog),
		"wandFireblastRules": wandFireblastRulesRows(catalog),
		"wandRegrowthRules": wandRegrowthRulesRows(catalog),
	} as const;
}

export const MWL_TYPED_TABLE_ROWS = typedMwlRows(contentCatalog(gameData));
