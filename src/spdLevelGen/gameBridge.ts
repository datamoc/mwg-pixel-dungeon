/**
 * The seam between the verified level generator in this directory and `main.ts`'s live game.
 *
 * Everything else under `spdLevelGen/` exists to reproduce Java's RNG stream and tile output
 * byte for byte (see PORT_COVERAGE.md). None of it knows anything about how this port renders
 * or pathfinds. This module is the one place that translates: it drives generation in the exact
 * order the Java harness does, then reduces a `PaintLevel` (real `Terrain.java` int constants,
 * 0-31) down to the nine coarse terrain kinds `main.ts` actually implements.
 *
 * Two properties of the translation are worth stating up front, because both are lossy and
 * neither is a bug in the generator:
 *
 * 1. **The generated grid is the source of truth.** For a ported depth, `main.ts` must NOT run
 *    its own `placeWaterPool`/`placeGrass`/`placeDoors`/`placeHiddenTraps` afterwards - those
 *    are the generic generator's terrain passes, and the ported floor already contains real
 *    water, grass, doors and traps in their real Java positions. Running them would overwrite
 *    exactly the output that was verified.
 * 2. **This port implements fewer terrain kinds than SPD has.** The mapping below is therefore
 *    many-to-one, and several SPD tiles collapse onto the nearest kind whose *passability* is
 *    right, losing their behaviour (not their position). Each is listed in
 *    `SPD_TERRAIN_TO_GAME_KIND`'s table with what is lost.
 */
import { PaintLevel, Terrain, set } from './paintLevel';
import { Room } from './room';
import { buildRoomGraph } from './regularLevel';
import { paintSewerLevel, paintSewerBossLevel } from './sewerPainter';
import { paintPrisonLevel } from './prisonPainter';
import { paintCavesLevel, decorateStandaloneCaves } from './cavesPainter';
import { paintCityLevel } from './cityPainter';
import { paintHallsLevel } from './hallsPainter';
import { SpdRandom, spdSeedForDepth, pushRunInitGenerator } from '../spdRng';
import { routeTrapBehaviour } from '../dungeonConstants';
import { resetSpecialRoomRunState } from './rooms/special/registry';
import { resetSecretRoomRunState } from './rooms/secret/registry';
import { resetWandmakerRunState } from './wandmaker';
import { ritualSiteState } from './rooms/standard/ritualSiteRoom';
import { blacksmithQuestType, resetBlacksmithRunState, type BlacksmithQuestType } from './blacksmith';
import { resetImpRunState, takeImpSpawn, type ImpQuestSpawn } from './imp';
import { generateMiningLevel } from './miningLevel';
import { generateVaultLevel } from './vaultLevel';
import type { VaultFlameTrapSpec, VaultMobSpec } from './rooms/quest/vault/vaultTypes';
/** The mine rooms' quest-actor kinds, beside the `PortedFloor.mobs` entries that carry them. */
export { MINE_QUEST_ACTOR_KINDS } from './rooms/quest/mineRooms';
import { entranceRoomContext } from './rooms/standard/entranceRoom';
import { generatorFullReset } from '../items/generator';
import { resetShopRunState } from '../items/shopItems';
import { generateBossFloor } from './bossLevels';
import { paintCaveRoom } from './rooms/standard/caveRoom';
import { paintStandaloneTerrain } from './regularPainter';
import { freshLevelCreationDropState, queueLevelCreationItems, type LevelCreationDropState } from './levelCreationQueue';

/**
 * `main.ts`'s nine terrain kinds, by name. `main.ts` owns the numeric codes (its `WALL`/
 * `FLOOR`/... consts index its own `Roguelike.TerrainKind[]`); this module deliberately does not
 * hardcode them, so the two can't drift silently - the caller passes its own code table to
 * `toGameTerrain`.
 */
export type GameKindName =
	| 'wall'
	| 'floor'
	| 'trap'
	| 'water'
	| 'door'
	| 'grass'
	| 'highGrass'
	| 'doorClosed'
	| 'embers';

export type GameKindCodes = Record<GameKindName, number>;

/**
 * Every `Terrain.java` value the ported painters can emit, mapped to the nearest kind this port
 * renders. Passability follows Java's `flags[]` table in every case (including the corrected
 * `REGION_DECO`/`REGION_DECO_ALT` below); behaviour is not always, and the losses are:
 *
 * - `CHASM` -> `floor`. The raw grid remains CHASM for the pit atlas frame, while the coarse
 *   collision kind stays open so FOV and hero movement match Java; `main.ts` consumes entry
 *   through `fallThroughChasm()`. Monster pathing still excludes raw chasm cells at its
 *   movement boundary because Java mobs cannot deliberately walk into pits.
 * - `BARRICADE` -> `wall`. Java's is flammable and can be burned through; here it is permanent.
 * - `LOCKED_EXIT` -> `wall`. Boss-floor gating; unreachable on the ported regular floors.
 * - `MINE_CRYSTAL`/`MINE_BOULDER` -> `wall`. Both are `SOLID` only in Java, so they block
 *   movement but not sight; the coarse kinds have no solid-but-transparent member (the same loss
 *   `STATUE` below takes), so they also block sight here. The raw grid keeps them for the art and
 *   for the pickaxe (`mineMiningWall`).
 * - `STATUE`/`STATUE_SP` -> `wall`. Java's statue mob is restored by `main.ts` from the
 *   room's mob payload; its occupied cell is opened back to a floor at adoption time so the
 *   live actor can participate in collision/combat.
 * - `BOOKSHELF` -> `wall`, `ALCHEMY` -> `wall`. Searchable/craftable in Java; scenery here.
 * - `WELL`/`EMPTY_WELL` -> `floor`. Java's wells hold a `WellWater` effect; here plain floor.
 * - `SIGN` -> `floor`. Java shows text on contact.
 * - `PEDESTAL` -> `floor`. Java's holds the Amulet on the last floor.
 * - `EMBERS` -> `embers`, a distinct passable live kind so fire burnout can preserve Java's
 *   terrain state. `EMPTY_SP`, `EMPTY_DECO`, `INACTIVE_TRAP` -> `floor`; those are cosmetic in
 *   Java too (an `INACTIVE_TRAP` is a sprung one), so they lose only their distinct sprite.
 * - `REGION_DECO`/`REGION_DECO_ALT` -> `wall`. **Corrected 2026-09-16: an earlier revision
 *   of this line mapped both to `floor` as "walkable decorative floor variants" - Java's
 *   `Terrain.java` gives both `flags[STATUE]` (`REGION_DECO_ALT` via `STATUE_SP`), i.e. SOLID,
 *   so prison cages, the Caves exit-corridor rails, the Halls scatter and the City marks all
 *   block movement. They were simply absent from this table until 2026-09-16, which is why the
 *   boss layouts that paint them could not be transcribed: painting one crashed level entry
 *   with `toGameTerrain: no mapping for Terrain value 34`. They lose their distinct sprite
 *   the same way `EMPTY_DECO` does, and their examine text (`region_deco_name`/`_desc`, per
 *   region) is unaddressable - those keys postdate this port's generated catalogue, so the
 *   cells examine as plain wall (same catalogue-gap class as HallsLevel's `exit_desc`).
 * - `FURROWED_GRASS` -> `highGrass`; the raw grid preserves the exact Java value while the
 *   coarse kind retains passability and the existing tall-grass presentation.
 * - `CRYSTAL_DOOR` -> `doorClosed`, and it is registered as locked by the queued
 *   `crystalKey` that `RegularLevel` places after room painting.
 * - `SECRET_DOOR`/`SECRET_TRAP` are NOT in this table: they are concealed via `Secrets`
 *   instead, so they must render as their disguise (`wall`/`floor`) until discovered. See
 *   `PortedFloor.secretDoors`/`traps`.
 */
export const SPD_TERRAIN_TO_GAME_KIND: Record<number, GameKindName> = {
	[Terrain.CHASM]: 'floor',
	[Terrain.EMPTY]: 'floor',
	[Terrain.GRASS]: 'grass',
	[Terrain.EMPTY_WELL]: 'floor',
	[Terrain.WALL]: 'wall',
	[Terrain.DOOR]: 'door',
	[Terrain.ENTRANCE]: 'floor',
	[Terrain.EXIT]: 'floor',
	[Terrain.EMBERS]: 'embers',
	[Terrain.LOCKED_DOOR]: 'doorClosed',
	[Terrain.PEDESTAL]: 'floor',
	[Terrain.WALL_DECO]: 'wall',
	[Terrain.BARRICADE]: 'wall',
	[Terrain.EMPTY_SP]: 'floor',
	[Terrain.HIGH_GRASS]: 'highGrass',
	[Terrain.FURROWED_GRASS]: 'highGrass',
	// SECRET_DOOR / SECRET_TRAP handled via Secrets, see the doc comment above.
	[Terrain.SECRET_DOOR]: 'wall',
	[Terrain.SECRET_TRAP]: 'floor',
	[Terrain.TRAP]: 'trap',
	[Terrain.INACTIVE_TRAP]: 'floor',
	[Terrain.EMPTY_DECO]: 'floor',
	[Terrain.REGION_DECO]: 'wall',
	[Terrain.REGION_DECO_ALT]: 'wall',
	[Terrain.LOCKED_EXIT]: 'wall',
	[Terrain.SIGN]: 'floor',
	[Terrain.WELL]: 'floor',
	[Terrain.STATUE]: 'wall',
	[Terrain.STATUE_SP]: 'wall',
	[Terrain.BOOKSHELF]: 'wall',
	[Terrain.ALCHEMY]: 'wall',
	[Terrain.WATER]: 'water',
	[Terrain.CRYSTAL_DOOR]: 'doorClosed',
	[Terrain.MINE_CRYSTAL]: 'wall',
	[Terrain.MINE_BOULDER]: 'wall',
};

/* Trap behaviour routing for ported floors (previously `TRAP_BEHAVIOUR` here).
 * The ported painters place traps by their real Java class names and weights, because that is
 * what `Random.chances`/`avoidsHallways` need; the behaviour comes from
 * `dungeonConstants.routeTrapBehaviour`, shared with the generic floors' `modeledTrapTable`
 * and pinned by the item workflow suite. Room painters use both spellings (the bare stem
 * and the full Java class name), and unknown classes fall back to `poisonDart` - the most
 * generic "it hurts you" trap - rather than being dropped from the verified grid.
 * Inactive markers (toxic vents, disarmed burned-room traps) never trigger, like Java.
 */
/**
 * The depths this port generates, in the order they must be generated.
 *
 * Identical to `LevelGenHarness.java`'s and both verify scripts' sequence, and that identity is
 * the whole point: `SecretRoom`'s budget, the `SpecialRoom` queue, `Generator`'s decks and the
 * shop's bag counter are all run-level state consumed floor by floor in ascending depth order,
 * so generating out of order (or twice) produces a different - unverified - floor.
 *
 * Depth 5 (`SewerBossLevel`) IS included, unlike the other four boss depths: it extends
 * `SewerLevel` -> `RegularLevel` (confirmed by reading the real Java source directly - a room-
 * and-corridor floor with a `FigureEightBuilder` and a grafted-in `GooBossRoom`/`RatKingRoom`,
 * not a hand-built arena), so this port's existing room-graph/paint machinery reaches it with a
 * few boss-specific overrides (`sewerBossPickBuilder()`/`sewerBossInitRooms()` in
 * `regularLevel.ts`, `paintSewerBossLevel()` in `sewerPainter.ts`). It touches none of the
 * cross-floor run-level state (`SpecialRoom`/`SecretRoom`'s queues, `Generator`'s decks,
 * Wandmaker/shop) - `SewerBossLevel.initRooms()` bypasses all of that machinery, constructing its
 * rooms directly - so inserting it here doesn't perturb depths 6+.
 *
 * `PrisonBossLevel`/`CavesBossLevel`/`CityBossLevel`/`HallsBossLevel` (depths 10, 15, 20, 25)
 * and `LastLevel` (depth 26) are now represented by fixed layouts in `bossLevels.ts`. Their
 * bespoke boss-fight state machines are still scene-owned and remain simplified, but these
 * floors no longer fall back to the generic dungeon generator.
 */
export const PORTED_DEPTHS: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26];

export function isPortedDepth(depth: number): boolean {
	return PORTED_DEPTHS.includes(depth);
}

export interface PortedDoor {
	x: number;
	y: number;
	/** a `LOCKED_DOOR`/`CRYSTAL_DOOR` cell; `main.ts` registers it as needing a key */
	locked: boolean;
	/** a `CRYSTAL_DOOR`, unlocked by the queued `crystalKey` item */
	crystal: boolean;
}

export interface PortedTrap {
	x: number;
	y: number;
	/** one of `main.ts`'s `TRAP_KINDS`, routed from the real class - see `TRAP_BEHAVIOUR` */
	behaviour: string;
	/** the real SPD trap class, kept for display/debugging */
	spdClass: string;
	hidden: boolean;
}

/** What `main.ts` needs to stand a ported floor up, extracted from the verified `PaintLevel`. */
export interface PortedFloor {
	/** `CeremonialCandle.ritualPos` of this floor's ritual site (a raw cell index on its own grid), when it has one. */
	ritualPos?: number;
	width: number;
	height: number;
	/** cell -> `main.ts` terrain code, already mapped */
	terrain: Uint8Array;
	rooms: { left: number; top: number; right: number; bottom: number; label: string }[];
	/** the real `ENTRANCE` tile - where the hero arrives */
	entrance: { x: number; y: number } | null;
	/** the real `EXIT` tile, or null on a floor that has none */
	exit: { x: number; y: number } | null;
	/** branch exits such as Blacksmith's MiningLevel entrance; never treated as the main stairs */
	branchExits: { x: number; y: number; branch: number; to?: 'mine' | 'vault' }[];
	doors: PortedDoor[];
	/** `SECRET_DOOR` cells, to conceal as wall until searched out */
	secretDoors: { x: number; y: number }[];
	traps: PortedTrap[];
	/** NPCs and special mobs placed by a Java room painter (shopkeeper, Wandmaker, etc.). */
	mobs: {
		x: number; y: number; kind: string; loot?: string; initialWarmup?: number;
		/** Mine-room payloads: a sapper's home cell and linked guard, a spawn-time shield. */
		spawnPos?: { x: number; y: number }; partnerPos?: { x: number; y: number }; shield?: number;
		/** The vault actor the painter configured (`VaultSentry`/`VaultLaser`/`VaultRat`, R058e). */
		vault?: VaultMobSpec;
	}[];
	/** `VaultLevel.VaultFlameTrap.setupTrap()` calls, in order (R058e). */
	vaultFlameTraps?: VaultFlameTrapSpec[];
	/** Room drops emitted by the real Painter, reduced to positions and source item ids. */
	groundItems: { x: number; y: number; kind: string; note?: string; sourceClass?: string; quantity?: number; level?: number; cursedKnown?: boolean }[];
	/** Items queued through Java's Level.addItemToSpawn(), placed after room painting. */
	queuedItems: string[];
	/** Set only on the City floor whose `Imp.Quest.spawn()` rolled the quest: `alternative` + the ring reward. */
	impQuest?: ImpQuestSpawn;
	/** Run-level `Blacksmith.Quest.type` (0 until the quest room has been rolled). */
	blacksmithQuestType: BlacksmithQuestType;
	feeling: number | null;
	/** `buildRoomGraph` attempts for this floor (Java's dump header reports the same count) -
	 * surfaced for the section-9 parity triage: attempts > 1 means attempt 1's graph failed
	 * to converge and the whole builder re-rolled, which dwarfs any single-draw difference. */
	attempts?: number;
	/** the untranslated grid, so callers can inspect what the mapping dropped */
	paint: PaintLevel;
	/** `Dungeon.LimitedDrops` counters after this floor's `Level.create()` pre-paint queue. */
	levelCreationDropState?: LevelCreationDropState;
}

// **** run-level state and per-run floor cache ****

interface RunCache {
	seed: bigint;
	/** `CavesBossLevel`'s arena water/trap scatter depends on the Stronger Bosses challenge. */
	strongerBosses: boolean;
	noScrolls: boolean;
	levelCreationDropState: LevelCreationDropState;
	floors: Map<number, { paint: PaintLevel; rooms: Room[]; feeling: number | null; attempts?: number; levelCreationDropState: LevelCreationDropState }>;
}

let run: RunCache | null = null;

/**
 * `Dungeon.init()`'s run-level resets, on the run-init generator - identical to both verify
 * scripts' `resetRunStateForSeed`. Must happen once per run, before any floor is generated.
 */
function resetRunState(seed: bigint): void {
	pushRunInitGenerator(seed);
	resetSpecialRoomRunState();
	resetSecretRoomRunState();
	resetWandmakerRunState();
	resetBlacksmithRunState();
	resetImpRunState();
	generatorFullReset();
	resetShopRunState();
	SpdRandom.popGenerator();
}

/** One floor, generated exactly as the harness does: push the floor seed, build, paint, pop. */
function generateFloor(seed: bigint, depth: number, strongerBosses: boolean, noScrolls: boolean, dropState: LevelCreationDropState) {
	if (depth === 10 || depth === 15 || depth === 20 || depth === 25 || depth === 26) {
		// Boss floors also run inside Java's per-floor `Random` stream now, so the Caves arena's
		// `Patch.generate` water/trap scatter is deterministic. Push/pop keeps the shared stream
		// restored for the next floor in `portedFloor`'s loop (no draws are consumed otherwise).
		SpdRandom.pushGenerator(spdSeedForDepth(seed, depth, 0));
		try {
			//The run seed rides along for `addCagesToCells()`: depth 10's cage scatter runs
			//on its own `seedCurDepth()` substream (see `paintPrisonCages`), which needs the
			//run seed Java's `Dungeon.seedCurDepth()` derives from - not the floor seed above.
			return { ...generateBossFloor(depth, strongerBosses, seed), levelCreationDropState: { ...dropState } };
		} finally {
			SpdRandom.popGenerator();
		}
	}
	entranceRoomContext.depth = depth;
	//`spdSeedForDepth` is a pure re-derivation (its own fresh `SpdJavaRandom`, no shared
	//state), so calling it twice here used to cost nothing observable in the *output* -
	//but it doubled the burned draws relative to Java's single `Dungeon.seedForDepth()`
	//call, found via the section 9 RNG-call-order trace tool once its sign-formatting bug
	//was fixed (see `spdRng.ts`'s `next()`): the extra 18 draws (9 redundant `nextLong()`
	//calls at depth's own lookAhead) were silently doubling this exact spot in every trace.
	const floorSeed = spdSeedForDepth(seed, depth, 0);
	entranceRoomContext.branchSeed = floorSeed;
	SpdRandom.pushGenerator(floorSeed);
	try {
		const bossLevel = depth === 5 || depth === 10 || depth === 15 || depth === 20 || depth === 25 || depth === 26;
		const initialItemsToSpawn = queueLevelCreationItems(depth, bossLevel, noScrolls, dropState);
		const { rooms, feeling, attempts } = buildRoomGraph(depth, seed);
		const paint = depth === 5 ? paintSewerBossLevel(rooms, depth)
			: depth <= 5 ? paintSewerLevel(rooms, depth, feeling, initialItemsToSpawn)
			: depth <= 10 ? paintPrisonLevel(rooms, depth, feeling, initialItemsToSpawn)
			: depth <= 14 ? paintCavesLevel(rooms, depth, feeling, initialItemsToSpawn)
			: depth <= 19 ? paintCityLevel(rooms, depth, feeling, initialItemsToSpawn)
			: paintHallsLevel(rooms, depth, feeling, initialItemsToSpawn);
		return { paint, rooms, feeling, attempts, levelCreationDropState: { ...dropState } };
	} finally {
		SpdRandom.popGenerator();
	}
}

/** `MiningLevel` (tag `v3.3.8`) on its own branch-1 `seedCurDepth()` stream - see `miningLevel.ts`. */
function generateMiningBranch(seed: bigint, depth: number, questType: BlacksmithQuestType, darkness: boolean): PortedFloor {
	SpdRandom.pushGenerator(spdSeedForDepth(seed, depth, 1));
	try {
		const { paint, rooms, attempts } = generateMiningLevel(questType, depth, darkness);
		return extract(paint, rooms, null, attempts);
	} finally {
		SpdRandom.popGenerator();
	}
}

/** `VaultLevel` (tag `v3.3.8`) on its own branch-1 `seedCurDepth()` stream - see `vaultLevel.ts`. */
function generateVaultBranch(seed: bigint, depth: number): PortedFloor {
	SpdRandom.pushGenerator(spdSeedForDepth(seed, depth, 1));
	try {
		const { paint, rooms, attempts } = generateVaultLevel(depth);
		const floor = extract(paint, rooms, null, attempts);
		//The painters record the vault's actors apart from the ordinary mob list; hand them over as spawnable mobs.
		for (const spec of paint.vaultMobs) {
			floor.mobs.push({ x: spec.pos % floor.width, y: Math.floor(spec.pos / floor.width), kind: spec.kind, vault: spec });
		}
		floor.vaultFlameTraps = paint.vaultFlameTraps.map((trap) => ({ ...trap }));
		return floor;
	} finally {
		SpdRandom.popGenerator();
	}
}

/**
 * The ported floor for `depth`, generating (and caching) every earlier ported depth of this run
 * first.
 *
 * The catch-up loop is what keeps the live game's floors identical to the verified ones: the
 * hero normally descends in order, so it usually generates just the one new floor - but a run
 * that starts deeper (a debug jump), or one that revisits a floor after going back up, would
 * otherwise either skip run-level state or consume it twice. Caching makes a revisit free and
 * byte-identical instead of re-rolling it, which is also a behaviour change from the generic
 * generator: on a ported depth the floor you climb back down to is the one you left.
 *
 * `main.ts` owns the mutable gameplay layer (mobs, items, opened doors and traps) separately
 * from this immutable generated baseline. It snapshots that layer when leaving a depth, so this
 * cache only needs to guarantee that revisits receive the same generated layout.
 */
/**
 * Runs `resetRunState` for a fresh/foreign run without generating any floor. Parity-probe
 * hook: the levelgen trace tool arms its draw log around `portedFloor`, and on depth 1 the
 * 106 run-init draws (deck pick, category seeds, label/color/gem shuffles) otherwise leak
 * into the floor trace while the Java harness window starts after them - a pure methodology
 * offset (stripping it gives byte-identical depth-1 traces). Priming first keeps the traced
 * region floor-only. Idempotent; `portedFloor` calls it too, so live-game behavior is
 * unchanged whichever entry runs first.
 */
export function primeRunState(seed: bigint, strongerBosses = false, noScrolls = false): void {
	if (!run || run.seed !== seed || run.strongerBosses !== strongerBosses || run.noScrolls !== noScrolls) {
		resetRunState(seed);
		run = { seed, strongerBosses, noScrolls, levelCreationDropState: freshLevelCreationDropState(), floors: new Map() };
	}
}

export function portedFloor(seed: bigint, depth: number, strongerBosses = false, noScrolls = false): PortedFloor {
	if (!isPortedDepth(depth)) {
		throw new Error(`portedFloor: depth ${depth} is not one of the ported depths (${PORTED_DEPTHS.join(', ')})`);
	}
	primeRunState(seed, strongerBosses, noScrolls);
	if (!run) throw new Error('portedFloor: run state missing after prime');
	for (const d of PORTED_DEPTHS) {
		if (d > depth) break;
		if (!run.floors.has(d)) {
			//`ritualSiteState` is one module-level cell the ritual room writes while a floor is painted. Floors are generated
			//lazily and in order up to the requested depth, so every skipped-over floor writes it too: capture it per floor,
			//right after that floor's own generation, instead of letting the scene read whatever was generated last (a
			//floor built after a jump, or a first visit to a floor generated ahead of time, got another floor's ritual site
			//and crashed on a marker that does not fit its grid - found by tools/verifySaveLoad.mjs).
			ritualSiteState.ritualPos = -1;
			run.floors.set(d, generateFloor(seed, d, strongerBosses, noScrolls, run.levelCreationDropState));
			run.levelCreationDropState = { ...run.floors.get(d)!.levelCreationDropState };
			ritualPosByDepth.set(d, ritualSiteState.ritualPos);
			const impSpawn = takeImpSpawn();
			if (impSpawn) impSpawnByDepth.set(d, impSpawn);
		}
	}
	const floor = run.floors.get(depth)!;
	const ported = extract(floor.paint, floor.rooms, floor.feeling, floor.attempts);
	ported.levelCreationDropState = { ...floor.levelCreationDropState };
	const ritualPos = ritualPosByDepth.get(depth);
	if (ritualPos !== undefined && ritualPos >= 0) ported.ritualPos = ritualPos;
	const impSpawnHere = impSpawnByDepth.get(depth);
	if (impSpawnHere) ported.impQuest = impSpawnHere;
	return ported;
}

/** `CeremonialCandle.ritualPos` of each generated floor, captured at its own generation (see `portedFloor`). */
const ritualPosByDepth = new Map<number, number>();
/** `Imp.Quest.spawn()`'s outcome of the floor that rolled it, captured at that floor's own generation (see `portedFloor`). */
const impSpawnByDepth = new Map<number, ImpQuestSpawn>();

/** Generates the Blacksmith branch without perturbing the main run-level floor cache. */
export function miningBranchFloor(seed: bigint, depth: number, questType: BlacksmithQuestType, darkness = false): PortedFloor {
	return generateMiningBranch(seed, depth, questType, darkness);
}

/** Generates the Imp quest's vault (depths 16-19, branch 1) without perturbing the main run-level floor cache. */
export function vaultBranchFloor(seed: bigint, depth: number): PortedFloor {
	return generateVaultBranch(seed, depth);
}

/** Discards the cached run, so the next `portedFloor` call re-runs `Dungeon.init()`'s resets. */
export function resetPortedRun(): void {
	run = null;
	ritualPosByDepth.clear();
	impSpawnByDepth.clear();
}

// **** PaintLevel -> PortedFloor ****

/** Parity-probe label (`kind:subkind`, e.g. `special:sentry`): the shipped game reads
 * only the rects, but the Java-vs-TS differential needs the kinds to say *which* room
 * diverged. Pure string projection, no gameplay effect. */
function roomLabel(room: Room): string {
	return `${room.kind}:${room.standardKind ?? room.specialKind ?? room.secretKind ?? room.connectionKind ?? 'plain'}`;
}

function extract(paint: PaintLevel, rooms: Room[], feeling: number | null, attempts?: number): PortedFloor {
	const { w, h, map } = paint;
	const terrain = new Uint8Array(w * h);
	let entrance: { x: number; y: number } | null = null;
	let exit: { x: number; y: number } | null = null;
	const doors: PortedDoor[] = [];
	const secretDoors: { x: number; y: number }[] = [];
	const branchExits: { x: number; y: number; branch: number; to?: 'mine' | 'vault' }[] = [];
	const branchCells = new Map(paint.transitions.filter((transition) => transition.type === 'branchExit')
		.map((transition) => [transition.pos, transition.to === 'vault' ? 'vault' : 'mine'] as const));

	for (let cell = 0; cell < map.length; cell++) {
		const t = map[cell];
		const x = cell % w;
		const y = Math.floor(cell / w);

		if (t === Terrain.ENTRANCE) entrance = { x, y };
		else if (t === Terrain.EXIT) {
			if (branchCells.has(cell)) branchExits.push({ x, y, branch: 1, to: branchCells.get(cell) === 'vault' ? 'vault' : 'mine' });
			else exit = { x, y };
		}
		else if (t === Terrain.DOOR) doors.push({ x, y, locked: false, crystal: false });
		else if (t === Terrain.LOCKED_DOOR) doors.push({ x, y, locked: true, crystal: false });
		else if (t === Terrain.CRYSTAL_DOOR) doors.push({ x, y, locked: true, crystal: true });
		else if (t === Terrain.SECRET_DOOR) secretDoors.push({ x, y });
	}

	//`Level.entrance()` returns the `REGULAR_ENTRANCE` transition's own cell, and a transition may
	//cover an *area* wider than one tile - so a floor that declares one must place the hero there
	//rather than on whichever `ENTRANCE` tile the scan above saw last. Only `LastLevel` declares
	//one today (its entry is 3 wide and 3 tall, and its chamber is sealed by `create()`), which is
	//exactly the case where the two disagree.
	//(`VaultEntranceRoom` declares a `BRANCH_ENTRANCE` and never paints an `ENTRANCE` tile, so the vault's hero cell
	//comes from the transition alone.)
	const declaredEntrance = paint.transitions.find((transition) => transition.type === 'regularEntrance' || transition.type === 'branchEntrance');
	if (declaredEntrance !== undefined) {
		entrance = { x: declaredEntrance.pos % w, y: Math.floor(declaredEntrance.pos / w) };
	}

	const traps: PortedTrap[] = [];
	for (const [cell, trap] of paint.traps) {
		//`VaultFlameTrap` is an always-deactivated decoration (`activate()` does nothing): never a live trap.
		if (trap.kind === 'vaultFlameTrap') continue;
		traps.push({
			x: cell % w,
			y: Math.floor(cell / w),
			behaviour: routeTrapBehaviour(trap.kind),
			spdClass: trap.kind,
			hidden: trap.hidden,
		});
	}
	const groundItems = paint.groundItems.map((item) => ({
		x: item.pos % w,
		y: Math.floor(item.pos / w),
		kind: item.kind.split('|', 1)[0],
		note: item.note,
		sourceClass: item.sourceClass ?? item.kind.split('|')[1],
		quantity: item.quantity,
		...(item.level === undefined ? {} : { level: item.level }),
		...(item.cursedKnown === undefined ? {} : { cursedKnown: item.cursedKnown }),
	}));
	const toXY = (cell: number) => ({ x: cell % w, y: Math.floor(cell / w) });
	const mobs = paint.mobs.map((mob) => ({
		...toXY(mob.pos),
		kind: mob.kind,
		loot: mob.loot,
		initialWarmup: mob.initialWarmup,
		...(mob.spawnPos === undefined ? {} : { spawnPos: toXY(mob.spawnPos) }),
		...(mob.partnerPos === undefined ? {} : { partnerPos: toXY(mob.partnerPos) }),
		...(mob.shield === undefined ? {} : { shield: mob.shield }),
	}));

	// `main.ts`'s `populate()` finds a boss floor's boss room as `this.level.rooms[rooms.length-1]`
	// (the same convention the generic fallback generator already uses) - real Java doesn't order
	// rooms this way at all (it walks the room *list* to find one, since `SewerBossLevel` keeps
	// its own `roomEntrance`/`roomExit`/etc references), so this reorder exists purely to satisfy
	// that existing `main.ts` contract without changing it. Harmless for RNG fidelity: by this
	// point generation is complete, this only reorders the flattened output array.
	const orderedRooms = rooms.slice();
	const gooBossIndex = orderedRooms.findIndex(r => r.kind === 'standard' && r.standardKind?.startsWith('goo'));
	if (gooBossIndex !== -1) {
		const [gooBoss] = orderedRooms.splice(gooBossIndex, 1);
		orderedRooms.push(gooBoss);
	}

	return {
		width: w,
		height: h,
		terrain,
		rooms: orderedRooms.map(r => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom, label: roomLabel(r) })),
		entrance,
		exit,
		branchExits,
		doors,
		secretDoors,
		traps,
		mobs,
		groundItems,
		queuedItems: [...paint.itemsToSpawn],
		blacksmithQuestType: blacksmithQuestType(),
		feeling,
		paint,
		...(attempts === undefined ? {} : { attempts }),
	};
}

/**
 * Fills `floor.terrain` using the caller's own kind codes.
 *
 * Separate from `extract` so this module never has to know `main.ts`'s numeric terrain ids -
 * the caller passes them in, and a missing kind is a hard error rather than a silently wrong
 * tile.
 */
export function toGameTerrain(floor: PortedFloor, codes: GameKindCodes): Uint8Array {
	const map = floor.paint.map;
	const out = floor.terrain;
	for (let cell = 0; cell < map.length; cell++) {
		const name = SPD_TERRAIN_TO_GAME_KIND[map[cell]];
		if (name === undefined) {
			throw new Error(`toGameTerrain: no mapping for Terrain value ${map[cell]} at cell ${cell}`);
		}
		out[cell] = codes[name];
	}
	return out;
}
