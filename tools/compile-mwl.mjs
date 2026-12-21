import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compileAndEmitSources, compileSources, contentCatalog, emitTableTypes, validateCatalog } from 'mwg/mwl';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const contentRoot = path.join(root, 'src', 'content');
const generatedRoot = path.join(root, 'src', 'generated');

function mwlFiles(directory) {
	return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
		const fullPath = path.join(directory, entry.name);
		return entry.isDirectory() ? mwlFiles(fullPath) : /\.mwl$/i.test(entry.name) ? [fullPath] : [];
	});
}

const files = mwlFiles(contentRoot).sort();
if (files.length === 0) throw new Error(`no .mwl files found in ${contentRoot}`);
const sources = files.map((file) => ({ file, source: fs.readFileSync(file, 'utf8') }));
const game = compileSources(sources);

/**
 * `mwg/mwl`'s own shared semantic validator: unknown equipment slots, effects without exactly one
 * operation, invalid or unknown hook references, and duplicate ids per tag. The hand-written checks
 * further down cover the cross-table invariants the framework cannot see (roster/boss/alias/AI-profile
 * references, room-rule table widths), so this is the other half of the split, not a duplicate of it.
 *
 * The `slots` list is the set this content actually declares in `[item]` rows; supplying it is what
 * turns an unknown slot into a diagnostic. `hooks: []` is deliberate too - this port's content
 * references no script hooks, so any future one must be declared here first.
 *
 * Every table carries table-unique row ids now (ROADMAP section 11's row-id item, done):
 * the restating tables (`unstableEnchants`, `alchemyRecipeManifest`, `curseDefinitions`,
 * `questDefinitions`) name their rows `table-domain` and carry the domain id in a column
 * (`enchant`, `recipe`, `curse`, `quest`), which is what the readers expose - so any diagnostic
 * at all fails the build, with no tolerated class and no pinned count. (The global id namespace
 * is why `rowIdScope: 'file'` was evaluated and rejected: scoping per file would silence a real
 * same-file collision across tables without fixing the modelling.)
 *
 * Evaluated against MWG 0.8.0's MWL additions and deliberately not taken: the hook-attribute
 * declarations (`MwlHookDeclaration`, `validateHookAttributes`) have nothing to declare - this
 * content authors tables, items and traits, no scenario scripts, so there is no `[hook]`,
 * `[set_variable]` or `[if]` anywhere under `src/content` and `hooks: []` stays the closed
 * world. Same for `[set_variable] path=`/`mode=` and the `"""..."""` multiline values: no
 * wrapped-text converter exists here to delete.
 */
const ITEM_SLOTS = ['artifact', 'consumable', 'weapon', 'armor', 'wand', 'missile', 'ring'];
/**
 * Cross-table references, declared rather than hand-checked (mwg 0.15.0 item 362):
 * `monsterLoot.kind` and both alias tables' `groundKind` must name a kind from the
 * authored `groundItemNameKeys` table. This replaces the hand-copied `GROUND_ITEM_KINDS`
 * set and its three loops below - a typo'd kind now reports `MWL_TABLE_REFERENCE` with
 * the table, row and value, and the legal set lives in exactly one place (the MWL
 * source) instead of two. Empty cells are skipped by the framework check, same as before
 * (every one of these columns is required in practice, so nothing is silently excused).
 */
const TABLE_REFERENCES = [
  { table: 'monsterLoot', column: 'kind', references: { table: 'groundItemNameKeys', column: 'groundKind' } },
  { table: 'itemGroundKindAliases', column: 'groundKind', references: { table: 'groundItemNameKeys', column: 'groundKind' } },
  { table: 'specialItemGroundKinds', column: 'groundKind', references: { table: 'groundItemNameKeys', column: 'groundKind' } },
  /**
   * Node-namespace references (mwg 0.25.0, `references: { node: 'monster' }`), replacing the per-table loops that
   * `validateRosterReferences` / `validateBossReferences` / `validateActorReferences` /
   * `validateConsumableAliasReferences` and the monster-id checks inside the generators below used to hand-check:
   * every cell must name an authored `[monster]` (or `[item]`) id. The report carries table, row and value.
   */
  { table: 'monsterRosterByDepth', column: 'roster', references: { node: 'monster' } },
  { table: 'bossTransitions', column: 'kind', references: { node: 'monster' } },
  { table: 'actorBaseAliases', column: 'variant', references: { node: 'monster' } },
  { table: 'actorBaseAliases', column: 'base', references: { node: 'monster' } },
  { table: 'monsterStatusImmunities', column: 'monster', references: { node: 'monster' } },
  { table: 'gooStateStats', column: 'monster', references: { node: 'monster' } },
  { table: 'bruteRageDamage', column: 'monster', references: { node: 'monster' } },
  { table: 'consumableClassAliases', column: 'item', references: { node: 'item' } },
  // Closed sets: the fist subtypes `Char.isImmune()`'s mob half understands (an empty cell matches every instance and is skipped).
  { table: 'monsterStatusImmunities', column: 'subtype', oneOf: ['burning', 'soiled', 'rotting', 'rusted', 'bright', 'dark'] },
  { table: 'gooStateStats', column: 'state', oneOf: ['healthy', 'enraged'] },
];

function allNodes(nodes) {
  return nodes.flatMap((node) => [node, ...allNodes(node.children ?? [])]);
}

function validateUniqueIds(nodes, tag) {
  const seen = new Map();
  for (const node of nodes.filter((candidate) => candidate.tag === tag)) {
    const id = node.attributes?.id;
    if (!id) throw new Error(`MWL ${tag} is missing an id`);
    if (seen.has(id)) throw new Error(`duplicate MWL ${tag} id: ${id}`);
    seen.set(id, node);
  }
  return seen;
}

const nodes = allNodes(game.roots ?? []);
const monsterIds = validateUniqueIds(nodes, 'monster');
// Display names are authored on the monster nodes (`spdKeys.ts` derives MOB_KEYS from them),
// so a nameless mob would render its bare id in every language - the cloak/hourglass bug class.
for (const [id] of monsterIds) {
  const node = nodes.find((candidate) => candidate.tag === 'monster' && candidate.attributes?.id === id);
  if (!node?.attributes?.name) throw new Error(`MWL monster is missing its display-name key: ${id}`);
}
validateUniqueIds(nodes, 'item');
validateUniqueIds(nodes, 'trait');

function effectSet(traitId, applyTo) {
  const trait = nodes.find((node) => node.tag === 'trait' && node.attributes?.id === traitId);
  const effect = trait?.children?.find((node) => node.tag === 'effect' && node.attributes?.apply_to === applyTo);
  if (effect?.attributes?.set === undefined) throw new Error(`MWL ${traitId} is missing ${applyTo}`);
  return effect.attributes.set;
}

/** Typed rows of a `[table]` authored in MWL, via the framework's own catalog reader. */
const catalog = contentCatalog(game);
function tableRows(id) {
  const table = catalog.tables.find((candidate) => candidate.id === id);
  if (!table) throw new Error(`MWL table is missing: ${id}`);
  return table.rows;
}

/** Every Java depth 1..26 must carry a roster row; the roster's monster ids are checked by the `TABLE_REFERENCES` node references. */
function validateRosterDepths() {
	const depths = new Set(tableRows('monsterRosterByDepth').map((row) => Number(row.depth)));
	for (let depth = 1; depth <= 26; depth++) {
		if (!depths.has(depth)) throw new Error(`MWL monsterRosterByDepth is missing Java depth ${depth}`);
	}
}

/** `bossTransitions.kind`, `actorBaseAliases.variant|base`, `monsterAiProfiles.profile` and the monster/item columns of the tables below are `TABLE_REFERENCES` declarations now. */

/**
 * `monsterLoot.kind`, `itemGroundKindAliases.groundKind` and `specialItemGroundKinds.groundKind`
 * used to be checked here against a hand-copied `GROUND_ITEM_KINDS` set (with a keep-in-sync
 * comment). They are now `TABLE_REFERENCES` declarations above, checked by the framework
 * against the authored `groundItemNameKeys` table itself - same gate, one source of truth.
 * (`monsters.ts`'s `MWL_MOB_LOOT` and `itemKinds.ts`'s two `as GroundItemKind` casts are why a
 * typo here hurts: it compiles clean and only surfaces as a wrong ground-item family live.)
 */

/**
 * `consumableClassAliases`'s `item` column names a `[item]` id read by `src/mwlContent.ts`'s
 * `MWL_CONSUMABLE_CLASS_ALIASES` (checked by the `consumableClassAliases.item` node reference in `TABLE_REFERENCES` since 2026-10-06; and, since 2026-09-14, `journalContent.ts`'s scroll catalogue -
 * the bug that motivated this check: a stale hand-typed list once silently diverged from this very
 * table). Nothing previously verified that every aliased `item` actually exists as an authored
 * `[item]` id; a typo or a renamed/removed item here would compile clean and only surface as a
 * `null`/wrong lookup at runtime, the same missing-reference shape `validateLootKindReferences`
 * above closes for loot kinds.
 */
/**
 * The room-rule tables are MWG typed MWL tables now, so their row shape and cell types are
 * validated by the framework at compile time. What remains game-side is the one cross-table
 * invariant MWG cannot see: every row of a chance table must carry exactly one value per class in
 * the region's class-order list. A mismatch would otherwise throw while the game imports the level
 * generator - a black screen on start-up, not a build failure.
 */
function validateRoomRuleTables() {
  const standardClassCount = effectSet('standardRoomClassOrder', 'classes').split(',').filter(Boolean).length;
  const connectionClassCount = effectSet('connectionRoomChances', 'classes').split(',').filter(Boolean).length;

  for (const row of tableRows('regionRoomCounts')) {
    const validWeights = (weights) => weights.length > 0 && weights.map(Number).every((weight) => Number.isFinite(weight) && weight >= 0);
    if (!validWeights(row.standardWeights ?? []) || !validWeights(row.specialWeights ?? [])) {
      throw new Error(`MWL region room counts for ${row.region} need non-negative weight lists`);
    }
  }

  for (const row of tableRows('standardRoomChances')) {
    if ((row.chances ?? []).length !== standardClassCount) {
      throw new Error(`MWL standard room chances row for depth ${row.depth} must have one entry per class (${standardClassCount})`);
    }
  }

  for (const row of tableRows('connectionRoomChanceRows')) {
    if ((row.chances ?? []).length !== connectionClassCount) {
      throw new Error(`MWL connection room chances row for depth ${row.depth} must have one entry per class (${connectionClassCount})`);
    }
  }
}

const catalogDiagnostics = validateCatalog(game, {
	slots: ITEM_SLOTS,
	hooks: [],
	tableReferences: [
		...TABLE_REFERENCES,
		// The AI profiles a monster row may name are the ones `hookManifest` declares (an authored comma list, read here rather than written twice).
		{ table: 'monsterAiProfiles', column: 'profile', oneOf: effectSet('hookManifest', 'ai_profiles').split(',').filter(Boolean) },
	],
});
if (catalogDiagnostics.length > 0) {
	throw new Error(`MWL semantic errors:\n${catalogDiagnostics.map((diagnostic) => `${diagnostic.code}: ${diagnostic.message} (${diagnostic.location?.file}:${diagnostic.location?.line})`).join('\n')}`);
}
validateRosterDepths();
validateRoomRuleTables();

const missingAssets = game.assets.filter((asset) => !fs.existsSync(path.join(root, 'src', asset)));
if (missingAssets.length > 0) {
  throw new Error(`MWL asset manifest references missing files:\n${missingAssets.join('\n')}`);
}

const buffDurationData = Object.fromEntries(tableRows('buffDurations').map((row) => [String(row.buff), Number(row.duration)]));
const negativeBuffData = effectSet('buffDurations', 'negative').split(',').filter(Boolean);
for (const id of negativeBuffData) {
  if (!(id in buffDurationData)) throw new Error(`MWL negative-buff rule references unknown buff: ${id}`);
}
// Status immunities: `combat.ts`'s `addBuff` reads these sets instead of a hardcoded id chain.
// Every referenced id must be a real buff, checked against the duration catalogue above.
const statusImmunities = Object.fromEntries(['fire', 'magic', 'chill'].map((source) => {
  const ids = effectSet('statusImmunities', source).split(',').filter(Boolean);
  for (const id of ids) {
    if (!(id in buffDurationData)) throw new Error(`MWL ${source} immunity references unknown buff: ${id}`);
  }
  return [source, ids];
}));

// Per-monster status immunities (`Char.isImmune()`'s mob half): `combat.ts`'s `addBuff` refuses
// these buffs for the named kind, with `subtype` selecting one yogFistType (empty matches every
// instance). Monster ids must exist, subtypes must be real fist types, and immunity ids must be
// real buffs - a typo'd kind would otherwise compile clean and only surface as a live immunity
// that never fires (or fires on the wrong mob).
const monsterImmunitiesSeen = new Set();
const monsterImmunities = tableRows('monsterStatusImmunities').map((row) => {
  const monster = String(row.monster);
  const subtype = String(row.subtype ?? '');
  if (monsterImmunitiesSeen.has(`${monster}:${subtype}`)) throw new Error(`MWL monsterStatusImmunities has a duplicate row: ${monster}:${subtype}`);
  monsterImmunitiesSeen.add(`${monster}:${subtype}`);
  const immunities = Array.isArray(row.immunities) ? row.immunities.map(String) : [];
  for (const id of immunities) {
    if (!(id in buffDurationData)) throw new Error(`MWL monsterStatusImmunities references unknown buff: ${id}`);
  }
  return { monster, subtype, immunities };
});

// Goo's enrage and Brute's rage (`simulation/combat.ts`'s `liveStats`): state-dependent combat
// numbers no static monster row can hold. Emitted as a generated module like the buff/immunity
// data above, so the framework-free simulation stays MWL-import-free.
const gooStateStats = {};
for (const row of tableRows('gooStateStats')) {
  const monster = String(row.monster);
  const state = String(row.state);
  if (gooStateStats[state] !== undefined) throw new Error(`MWL gooStateStats has a duplicate row: ${state}`);
  gooStateStats[state] = {
    accuracy: Number(row.accuracy),
    evasion: Number(row.evasion),
    damageMin: Number(row.damage_min),
    damageMax: Number(row.damage_max),
  };
}
for (const state of ['healthy', 'enraged']) {
  if (!gooStateStats[state]) throw new Error(`MWL gooStateStats is missing state: ${state}`);
}
// The healthy state duplicates `monsters.mwl`'s goo row (spawn uses the row, combat uses this
// table) - pin them together so a future edit to one cannot silently diverge from the other.
const gooBase = nodes.find((node) => node.tag === 'monster' && node.attributes?.id === 'goo')?.attributes;
for (const [key, attribute] of [['accuracy', 'accuracy'], ['evasion', 'evasion'], ['damageMin', 'damage_min'], ['damageMax', 'damage_max']]) {
  if (Number(gooBase?.[attribute]) !== gooStateStats.healthy[key]) {
    throw new Error(`MWL gooStateStats healthy ${key} diverges from the monsters.mwl goo row`);
  }
}
const bruteRageDamage = {};
for (const row of tableRows('bruteRageDamage')) {
  const monster = String(row.monster);
  if (bruteRageDamage[monster] !== undefined) throw new Error(`MWL bruteRageDamage has a duplicate row: ${monster}`);
  bruteRageDamage[monster] = [Number(row.damage_min), Number(row.damage_max)];
}
for (const value of [...Object.values(gooStateStats).flatMap((state) => Object.values(state)), ...Object.values(bruteRageDamage).flat()]) {
  if (!Number.isFinite(value)) throw new Error('MWL monster state stats must be finite numbers');
}

// The summon assigns stats by fist type, so both types Java can produce must be authored.
const yogFistSummonTypes = new Set(tableRows('yogFistSummonStats').map((row) => String(row.type)));
for (const type of ['default', 'rusted']) {
  if (!yogFistSummonTypes.has(type)) throw new Error(`MWL yogFistSummonStats is missing type: ${type}`);
}

// MWG owns deterministic emission now: `compileAndEmitSources` compiles the same source set twice
// and fails if any artifact differs, and `emitArtifacts` provides the standard game-data/i18n/
// assets outputs plus the game-owned generated modules below (name -> content) in stable order.
const artifacts = compileAndEmitSources(sources, {}, {
  variable: 'gameData',
  artifacts: {
    'mwlAssets.ts': `// Generated by tools/compile-mwl.mjs from the MWL resource tree.\nexport const MWL_ASSET_MANIFEST = ${JSON.stringify(game.assets, null, '\t')} as const;\n`,
    'mwlBuffDurations.ts': `// Generated by tools/compile-mwl.mjs from src/content/buff-rules.mwl.\nexport const BUFF_DURATION_DATA = ${JSON.stringify(buffDurationData, null, 2)} as const;\nexport const NEGATIVE_BUFF_DATA = ${JSON.stringify(negativeBuffData, null, 2)} as const;\n`,
    'mwlStatusImmunities.ts': `// Generated by tools/compile-mwl.mjs from src/content/resistance-rules.mwl.\nexport const STATUS_IMMUNITIES = ${JSON.stringify(statusImmunities, null, 2)} as const;\n`,
    'mwlMonsterImmunities.ts': `// Generated by tools/compile-mwl.mjs from src/content/resistance-rules.mwl.\nexport const MONSTER_IMMUNITY_DATA = ${JSON.stringify(monsterImmunities, null, 2)} as const;\n`,
    // One row interface and one `typedRows` accessor per authored table (mwg 0.25.0 `emitTableTypes`). The emitted
    // import names the package, but this project reaches mwg through the `mwg` alias, so retarget it: a second
    // specifier would pull a second copy of the module into the bundle.
    'mwlTableTypes.ts': emitTableTypes(catalog.tables, { header: 'Generated by tools/compile-mwl.mjs from the MWL tables - do not edit by hand.' }).replace(/'@datamoc\/(?:mwg|mw_games)\/mwl'/g, "'mwg/mwl'"),
    'mwlMonsterStateStats.ts': `// Generated by tools/compile-mwl.mjs from src/content/actor-rules.mwl.\nexport const GOO_STATE_STATS = ${JSON.stringify(gooStateStats, null, 2)} as const;\nexport const BRUTE_RAGE_DAMAGE = ${JSON.stringify(bruteRageDamage, null, 2)} as const;\n`,
  },
});
const ARTIFACT_PATHS = {
  'game-data.ts': ['src', 'generated', 'mwlContent.ts'],
  'i18n.json': ['src', 'generated', 'mwlI18n.json'],
  'assets.json': ['src', 'generated', 'mwlAssets.json'],
  'mwlAssets.ts': ['src', 'generated', 'mwlAssets.ts'],
  'mwlBuffDurations.ts': ['src', 'simulation', 'mwlBuffDurations.ts'],
  'mwlStatusImmunities.ts': ['src', 'simulation', 'mwlStatusImmunities.ts'],
  'mwlMonsterImmunities.ts': ['src', 'simulation', 'mwlMonsterImmunities.ts'],
  'mwlMonsterStateStats.ts': ['src', 'simulation', 'mwlMonsterStateStats.ts'],
  'mwlTableTypes.ts': ['src', 'generated', 'mwlTableTypes.ts'],
};
fs.mkdirSync(generatedRoot, { recursive: true });
for (const artifact of artifacts) {
  const target = ARTIFACT_PATHS[artifact.name];
  if (!target) throw new Error(`unmapped MWL artifact: ${artifact.name}`);
  fs.writeFileSync(path.join(root, ...target), artifact.content);
}
