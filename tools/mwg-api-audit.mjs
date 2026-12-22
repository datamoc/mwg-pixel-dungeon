/**
 * The MWG API audit's decision table: for every `@datamoc/mwg` export that neither
 * `src/` nor `tools/` ever names, the reason it is not adopted.
 *
 * Read together with `tools/audit-mwg-api.mjs`, which enforces two invariants over this
 * file:
 *   - every export the repo never names matches exactly one entry here (unclassified =
 *     a framework function nobody has decided about), and
 *   - every entry here still covers at least one such export (stale = a reason that is
 *     no longer deciding anything).
 *
 * Conventions for writing an entry honestly:
 *   - `modules` are paths relative to the package's `dist/`, `/`-separated; a trailing
 *     `/*` matches a directory. Longest match wins, so a directory wildcard can be
 *     overridden by a specific module.
 *   - A reason says what the MWG module is and why *this port* has no call site for it.
 *     It must be checkable: the export names are in the module's own `.d.ts`, and the
 *     port side is named file-by-file where a specific file carries the alternative.
 *   - "Adopted" is decided by `tools/audit-mwg-api.mjs` from the sources, never here.
 *
 * Entries are grouped by the port's actual design decisions (genre, data format, UI
 * chrome), not by convenience: when MWG ships something SPD-shaped that the port could
 * adopt, the entry says what replaces it and where.
 */
export const classification = [
	{
		modules: ['skeleton/*', 'two-d/render/SkeletalSprite.d.ts'],
		reason: 'MWG bone poses, articulated chains and skeletal sprites. SPD uses frame-sheet films in src/generated/spriteAnimations.ts and src/scenes/dungeon/monsters/crystalMine.ts; the bundled art has no bone rig or separated body parts.',
	},
	{
		modules: ['two-d/render/SpriteMotion.d.ts'],
		reason: 'MWG composable transform effects. The existing monster motions in src/scenes/dungeon/bosses/bossLogic.ts interpolate movement and knockback between world positions through Tweener; SpriteMotion offers rest-pose hop/bob/squash effects rather than destination interpolation, and scene movement also writes sprite position. No additional decorative transform is authored here.',
	},
	{
		modules: ['two-d/ui/OnScreenKeyboard.d.ts'],
		reason: 'MWG keyboard layouts and touch keyboard. The custom-seed window in src/ui/seedPrompt.ts currently accepts physical keyboard/IME input through TextModel and Input; it hosts no touch keyboard. Other SPD windows choose options rather than accepting free text.',
	},
	// --- Modules MWG added between 0.36.0 and 0.47.0 (decided in the 0.47.0 update, 19 October 2026) ---
	{
		modules: ['two-d/render/SceneTransition.d.ts'],
		reason: 'MWG animated scene transitions (tile shrink, iris, dissolve, slide, `Game.transition`). The port changes scenes with `Game.current.switchScene` and no transition (src/scenes/classSelectScene.ts, titleScene.ts). Not a rejection: adopting one would change how entering a floor looks and feels, a design choice for the game owner, not something to take silently in a version bump.',
	},
	{
		modules: [
			'two-d/render/SpriteDeform.d.ts',
			'two-d/render/ClothSprite.d.ts',
			'two-d/render/SpringSprite.d.ts',
			'two-d/render/HazeLayer.d.ts',
			'two-d/render/NeonGlow.d.ts',
			'two-d/render/SvgSkeleton.d.ts',
		],
		reason: 'MWG deformation, cloth, spring, haze, glow and articulated-SVG rendering. SPD draws frame-sheet pixel art (src/generated/spriteAnimations.ts) with its own emitters; none of these effects exists in the original, and the port imports none of them.',
	},
	{
		modules: ['two-d/ui/ScrollText.d.ts', 'two-d/ui/DropdownView.d.ts'],
		reason: 'MWG scrolling text and drop-down list. The port draws SPD windows with its own chrome (src/ui/*); its one scrolling panel is src/scenes/dungeon/panelsSingleUse.ts, and no screen has a drop-down.',
	},
	{
		modules: ['two-d/presentation/*', 'mwl/presentation.d.ts'],
		reason: 'MWG presentation compiler and runtime that turn MWL scenes and UI into Pixi screens. Production rules and dialogue are TypeScript over SPD windows; the MWL the port compiles (tools/compile-mwl.mjs) feeds tables, not screens.',
	},
	{
		modules: [
			'mwl/package.d.ts',
			'mwl/package-container.d.ts',
			'mwl/package-document.d.ts',
			'mwl/package-rom.d.ts',
			'mwl/package-verify.d.ts',
			'mwl/objects.d.ts',
		],
		reason: 'MWG `.mwp` content packages (container, document schema, ROM refusal, verifier) and object helpers. The port compiles its MWL straight from source tables (tools/compile-mwl.mjs) and ships no installable content packs.',
	},
	{
		modules: ['physics/*'],
		reason: 'MWG rigid-body, XPBD and cloth/spring physics. Shattered Pixel Dungeon is a tile and turn game with no physical simulation; movement and knockback are cell steps (src/simulation/*).',
	},
	{
		modules: ['music/*'],
		reason: 'MWG generated game music (`composeMusic`, `composeStates`). SPD plays its fixed soundtrack from the original OGG files through `Audio.Music` (src/audio.ts); the port generates no music.',
	},
	{
		modules: ['core/ShareLink.d.ts'],
		reason: 'MWG share links (state in the URL fragment). The port shares a run by its seed, typed into the custom-seed window (src/ui/seedPrompt.ts); it has no URL to carry state in on desktop, Android or `file://`.',
	},
	{
		modules: ['core/FixedStepper.d.ts', 'core/StoredValue.d.ts'],
		reason: 'MWG fixed-timestep accumulator and typed stored value. Game logic advances one turn at a time (src/simulation/*) with no fixed-step loop, and persistence goes through `SaveSystem` and `Settings` (src/badges.ts, src/bestiary.ts, src/settings.ts).',
	},
	{
		modules: [
			'audio/AudioExport.d.ts',
			'audio/Recorder.d.ts',
			'audio/OpusEncoder.d.ts',
			'audio/Wav.d.ts',
			'audio/Flac.d.ts',
			'audio/Resample.d.ts',
			'audio/SpectralDistance.d.ts',
			'audio/Audit.d.ts',
		],
		reason: 'MWG audio export, recording, encoding, conversion and engine audit tools (WAV, FLAC, Opus, bus recording, spectral distance, calibration notes). The port plays its recorded OGG and MP3 and offers no audio export.',
	},
	{
		modules: [
			'audio/MidiSynth.d.ts',
			'audio/SyxBank.d.ts',
			'audio/WebMidi.d.ts',
			'audio/CoreHost.d.ts',
			'audio/HostedMidi.d.ts',
			'audio/Sfx.d.ts',
			'audio/Settings.d.ts',
			'audio/AudioViews.d.ts',
		],
		reason: 'MWG MIDI synth engines, SysEx patch banks, live Web MIDI, worker-hosted synthesis, data sound effects, player audio settings and audio views. The port has no MIDI or chip music (its soundtrack is OGG) and keeps its own volume and mute settings (src/settings.ts).',
	},
	{
		modules: [
			'audio/AdaptiveMusic.d.ts',
			'audio/MusicPlayer.d.ts',
			'audio/StreamChannel.d.ts',
			'audio/StreamPlayable.d.ts',
			'audio/BusBudget.d.ts',
			'audio/Underrun.d.ts',
			'audio/AudioLoader.d.ts',
			'audio/SampleDecoder.d.ts',
			'audio/SampleCodec.d.ts',
			'audio/DecoderGuard.d.ts',
		],
		reason: 'MWG adaptive stems, streamed music, bus memory budgets, underrun reporting, SoundFont sample decoding and decoder limits. The port crossfades whole OGG tracks through `Audio.Music` and has no SoundFont, stream or stem to manage.',
	},
	{
		modules: ['roguelike/Cave.d.ts', 'roguelike/Overworld.d.ts'],
		reason: 'MWG generic cave and overworld generators, including hex layouts. SPD floors use the Java-derived room builders in src/spdLevelGen; replacing them would change seeded layouts and special-room placement. This game has no hex grid or overworld.',
	},
	{
		modules: ['mwl/pyroeis-runtime.d.ts'],
		reason: 'MWG synchronous Lua bindings, owned references and resumable coroutines. Production rules remain TypeScript and dialogue uses SPD windows; tools/verifyLua.mjs exercises the existing JSON-shaped LuaAI provider, with no live table binding or Lua dialogue to host.',
	},
	// (filled in below; see `collisions` at the end of this file)
	// --- Whole subsystems that belong to other game genres -------------------------------
	{
		modules: ['three-d/*'],
		reason:
			'MWG 3D (Babylon-style engine, heightmaps, voxels, capsule movers). This port is Shattered Pixel Dungeon: a 2D top-down tile game rendered through PixiJS, matching Java\'s 16x16 pixel art.',
	},
	{
		modules: ['board/*'],
		reason:
			'MWG\'s board-game engines: chess, hex skirmish, bitboards, tablebases, opening books, tournament pairings. SPD has no board game; its turn logic is `src/simulation/*`.',
	},
	{
		modules: ['battle/*'],
		reason:
			'MWG\'s stats/type battle sim (species, type matrix, stat stages, move previews). SPD\'s combat is `Char.attack()` exchange, ported in `src/combat.ts` and `src/simulation/combat.ts`.',
	},
	{
		modules: ['rpg/*'],
		reason:
			'MWG\'s RPG-Maker-shaped runtime: event grids, move routes, quest tables, free/grid movers. SPD has no event script layer; its NPCs are `src/scenes/dungeon/*` code.',
	},
	{
		modules: ['ai/*'],
		reason:
			'MWG\'s search/neural AI toolkit (heuristics, minimax search, scoring, training hooks). SPD\'s monsters use hand-written behaviours ported from `Monster.java` in `src/scenes/dungeon/monsters/monsterAi.ts`; a search engine would replace GPL-derived behaviour with generic search. `mwg/ai/lua`\'s `createLuaAI` is the one adopted export here (used by `tools/verifyLua.mjs`).',
	},
	{
		modules: ['world/*'],
		reason:
			'MWG\'s overworld layer (world map, side-turn clocks, encounter tables, environment). SPD is a single descending dungeon with no world map; depth progression is the port\'s own `src/scenes/floorState.ts`.',
	},
	{
		modules: ['testing/*'],
		reason: 'MWG\'s framework test doubles; this repo\'s gates are its own `tools/verify*.mjs` fixtures.',
	},
	{
		modules: ['threads/*'],
		reason: 'MWG\'s worker-thread spawn helper; the simulation and the renderer both run on the main thread.',
	},
	{
		modules: ['two-d/stage/*'],
		reason:
			'MWG\'s story stage (Twine import, dialogue stages, story beats, script state). SPD\'s dialogue is quest windows over `.properties` strings (`src/ui/*Window.ts`), not a staged story.',
	},

	// --- actors: MWG's generic RPG actor framework ---------------------------------------
	{
		modules: ['actors/*'],
		reason:
			'MWG\'s generic actor/content model: progression tiers, affix rolls, auras, barriers, charges, entity templates, equipment/inventory save shapes, loot tables, power curves, shop prices, skill checks, stat blocks, status effects, support levels and traits. This port implements SPD\'s Java-derived equivalents directly - items and shop pricing in `src/items/*` + `src/content/shop-rules.mwl`, buffs in `src/simulation/buffs.ts`, talents in `src/talentEffects.ts`. The one adopted export from this subpath is `craft` (alchemy recipes).',
	},

	// --- assets: loading model ------------------------------------------------------------
	{
		modules: ['assets/*'],
		reason:
			'MWG\'s fetching loader: `loadBinary`/`getBinary`, `fetchWithByteProgress`, streaming asset bundles, `isLoaded`. The built page runs from `file://` with every asset inlined in the bundle (`tools/emit.mjs`), so there is no fetch, no byte progress and no on-demand bundle to stream. The port uses the path table only: `mwg/assets/paths` (`assetPaths`, `resolveAssetPath`, `setAssetMap`, ...).',
	},

	// --- audio ----------------------------------------------------------------------------
	{
		modules: ['audio/humanize/*'],
		reason:
			'MWG\'s MIDI humanisation (groove templates, extractors, converter, humanizer tiers). SPD\'s music is pre-rendered OGG tracks; nothing in this port is sequenced or humanised.',
	},
	{
		modules: ['audio/Midi.d.ts', 'audio/MidiRender.d.ts', 'audio/SoundFont.d.ts', 'audio/Synth.d.ts', 'audio/Orchestrator.d.ts'],
		reason:
			'MWG\'s synthesis chain: MIDI parsing/scheduling/rendering, soundfont subsetting, tone synthesis, orchestration. SPD ships OGG music and WAV cues, played through the adopted `Music`/`Sound` classes; `src/audio.ts` owns SPD\'s pools, volume curve and mute flags.',
	},
	{
		modules: ['audio/Channels.d.ts', 'audio/Positional.d.ts', 'audio/Playable.d.ts', 'audio/Captions.d.ts', 'audio/LoopTags.d.ts'],
		reason:
			'MWG\'s mixer buses/snapshots, positional gain and panning, `createAudio` factory, caption events and Vorbis loop-tag parsing. SPD has no bussed or positional mixing and no caption UI; its tracks loop through `Music`, and the port\'s ducking/duck-volume path is the adopted `Mixer`/`duck` surface driven by `src/audio.ts`.',
	},
	{
		modules: ['audio/Music.d.ts', 'audio/Sound.d.ts'],
		reason:
			'`MusicOptions`/`SoundOptions`: the constructor option bags for the adopted `Music` and `Sound` classes. The port constructs them with defaults from `src/audio.ts`.',
	},

	// --- core -----------------------------------------------------------------------------
	{
		modules: ['core/Hex.d.ts'],
		reason: 'MWG\'s hex helpers (`HexCoord`, `hexDistance`, `hexLine`, pixel conversions). SPD\'s dungeon is a square grid.',
	},
	{
		modules: ['core/Grid.d.ts'],
		reason:
			'`cellKey`/`cellFromKey`/`cellInside`: MWG\'s `"x,y"` string-cell helpers. The port addresses cells by numeric index or `{x, y}` objects everywhere (`src/dungeonConstants.ts`), so nothing builds such keys.',
	},
	{
		modules: ['core/Multiplayer.d.ts', 'core/SyncGuard.d.ts', 'core/SaveSync.d.ts', 'core/Session.d.ts', 'core/HttpTransport.d.ts'],
		reason:
			'MWG\'s lockstep client, sync guard, save-sync client, session wrapper and HTTP transport - the online layer. SPD is single-player and offline here: no server, no lockstep, no cross-device save sync (`file://` build, zero network calls).',
	},
	{
		modules: ['core/Feedback.d.ts', 'core/News.d.ts', 'core/Telemetry.d.ts'],
		reason:
			'MWG\'s feedback RPC, news feed and telemetry clients. The port talks to nothing: no analytics, no changelog feed, no server-side feedback endpoint.',
	},
	{
		modules: ['core/Replay.d.ts', 'core/ReplayFile.d.ts', 'core/ActionJournal.d.ts', 'core/RunHistory.d.ts', 'core/UndoHistory.d.ts'],
		reason:
			'MWG\'s replay recorder, action journal and undo history. SPD has no replay and no undo; its post-run record is its own rankings/score path (`test:score`), not an input journal, and its saves already restore a run mid-dungeon through the adopted `SaveSystem`, so the 0.27 durable-run envelope around them (`exportReplayFile`/`importReplayFile`, `downloadReplayFile`/`pickReplayFile`/`readReplayFile`, `LastRun`, `runCheckpoint`/`resumeRunPlayer`) has no call site. (`RunHistory` itself is imported at rootnot an input journal. (`RunHistory` itself is imported at root but these entry/options types are not named.)',
	},
	{
		modules: ['core/Stats.d.ts', 'core/Achievements.d.ts'],
		reason:
			'MWG\'s `PlayerStats` capture and `AchievementDef` definition type. This port\'s achievements are SPD\'s `Badge`s (`src/badges.ts`, `src/content/badges.mwl`) and its score is SPD\'s own score screen.',
	},
	{
		modules: ['core/Random.d.ts'],
		reason:
			'MWG\'s `MersenneTwister` and `RandomStreams`. Every port roll must match Java\'s `java.util.Random` draws exactly, so the RNGs are `JavaRandom` (adopted, `mwg/core`) and the port\'s own `SpdRandom` - a different generator is never correct here.',
	},
	{
		modules: ['core/Csv.d.ts', 'core/DialogueText.d.ts', 'core/Twee.d.ts'],
		reason:
			'MWG\'s CSV, dialogue-script and Twine parsers. This port reads no CSV and no dialogue script: its strings are SPD `.properties` tables compiled into `src/generated/spdMessages.ts` and its data is MWL.',
	},
	{
		modules: ['core/Scramble.d.ts', 'core/Sanitize.d.ts'],
		reason:
			'MWG\'s save-scrambling and inbound-text sanitising helpers. The port\'s saves are plain JSON read by `SaveSystem`, and there is no user-typed text to sanitise (bindings are key codes, names come from catalogue ids).',
	},
	{
		modules: ['core/Clone.d.ts'],
		reason:
			'`cloneData`/`uncloneablePath`: MWG\'s deep clone that drops named paths. The port never needs to clone state while excluding a path - its copies are `SimulationRuntime`\'s own command journaling (`src/combat.ts`).',
	},
	{
		modules: ['core/Pathfinding.d.ts'],
		reason:
			'`weightedFlood`: MWG\'s weighted flood fill. No port search floods a weighted grid - pathing goes through the adopted `Roguelike.Pathfinder` and SPD\'s own search code in `src/spdLevelGen`/`src/scenes/dungeon`.',
	},
	{
		modules: ['core/Log.d.ts'],
		reason: 'MWG\'s `Logger`. The port writes diagnostics to `console` and player-facing text through the adopted `MessageLog`.',
	},
	{
		modules: ['core/Motion.d.ts'],
		reason:
			'MWG\'s generic motion helpers (`MotionIntent`, `motionDuration`, reduced-motion watchers). The port\'s motion durations are SPD\'s own turn/move timings animated by `Tweener`, and it has no reduced-motion setting of its own to watch.',
	},
	{
		modules: ['core/PlayerInput.d.ts'],
		reason:
			'MWG\'s polled `PlayerInput` abstraction. The port binds raw keyboard and gamepad events itself and persists the layout through the adopted `Settings` (`src/ui/keyBindings.ts`).',
	},
	{
		modules: ['core/Registry.d.ts', 'core/Spawner.d.ts', 'core/Signal.d.ts', 'core/Handles.d.ts'],
		reason:
			'MWG\'s generic registry, deferred spawner, signal type and handle collection. The port\'s equivalents are typed SPD catalogues compiled from MWL, its own sprite/actor spawning, and direct callbacks - none of the four generics has a call site.',
	},
	{
		modules: ['core/Scene.d.ts', 'core/SceneComponents.d.ts', 'core/SceneStack.d.ts'],
		reason:
			'`SceneClass`, `SceneComponent`/`SceneComponentHost` and `SceneStack`: MWG\'s scene typing and component/stack facades. The port\'s scenes subclass the adopted `Scene2D` directly and swap through `Game`; layered windows live on the adopted `WindowStack`.',
	},
	{
		modules: ['core/Loading.d.ts', 'core/Presentation.d.ts', 'core/Tween.d.ts', 'core/Collection.d.ts'],
		reason:
			'Option/queue types behind adopted classes: `LoadQueue`/`LoadTask` (the port shows its own startup curtain over an in-bundle load), `PresentationQueueOptions`, `TweenOptions`, `CollectionOptions`/`DbRecord`. The port passes plain object literals, so the option bags are never named.',
	},
	{
		modules: ['core/State.d.ts'],
		reason:
			'MWG\'s canonical-state snapshot/extension/registry surface for framework-level save tooling. The port\'s run save is its own schema, verified by `tools/verifySaveLoad.mjs`.',
	},
	{
		modules: ['core/Hooks.d.ts'],
		reason:
			'MWG\'s `HookRegistry`/`Hook`/`CombatHook`/`BattleHook` types for framework-defined hooks. The port\'s combat seams are its own functions in `src/combat.ts`; MWL hooks go through the adopted `mwg/mwl` compiler path.',
	},
	{
		modules: ['core/Settings.d.ts', 'core/Save.d.ts', 'core/JavaRandom.d.ts', 'core/Scene.d.ts'],
		reason:
			'Leftover option/metadata types of adopted APIs: `GameSettings`, `SettingsOptions`, `CustomSettingValue`, `defaultSettings`, `effectiveMusicVolume`/`effectiveSfxVolume` (the port applies SPD\'s own 0-10 settings and curve in `src/audio.ts`/`src/settings.ts`), `SaveData`/`SaveMeta`/`SaveSystemOptions`, `JavaRandomOptions`, `SceneClass`. The classes themselves are adopted; only these bags are not named.',
	},

	// --- i18n -----------------------------------------------------------------------------
	{
		modules: ['i18n/Content.d.ts', 'i18n/EditSession.d.ts', 'i18n/Validate.d.ts', 'i18n/FormatSpec.d.ts'],
		reason:
			'MWG\'s i18n editor tooling: catalog completeness/usage, edit sessions, message-audio validation, placeholder diffs. This port has no interactive translator UI - its catalogs are source tables (`src/generated/spdMessages.ts`, `src/i18n/portStrings.ts`) gated by `npm run i18n:verify`.',
	},
	{
		modules: ['i18n/Po.d.ts', 'i18n/Fluent.d.ts'],
		reason: '`.po` and `.ftl` parsers. SPD ships Java `.properties` files; neither format occurs in this repo.',
	},
	{
		modules: ['i18n/Format.d.ts'],
		reason:
			'`formatDate`/`formatList`/`formatNumber`: ICU-style locale formatting. SPD\'s messages interpolate `{token}` values only; no port screen renders a date, a list or a locale number.',
	},
	{
		modules: ['i18n/SemanticMessage.d.ts', 'i18n/SoundMarkers.d.ts'],
		reason:
			'MWG\'s entity-aware message formatter and inline sound-cue markup. SPD\'s strings are flat keys resolved through the adopted `I18n.t` (re-exported by `src/i18n/index.ts`), and its sound cues are code, not markup inside text.',
	},
	{
		modules: ['i18n/index.d.ts'],
		reason:
			'Fluent/typographic helpers on the adopted `I18n` surface (`FluentMessage`, `MessageParams`/`MessageValue`, `PluralForms`, `tRaw`, `typographic`, `nonBreakingUnit`). The port uses `I18n.t`/`I18n.has` and takes CLDR plural selection from the framework without naming these types.',
	},

	// --- mwl ------------------------------------------------------------------------------
	{
		modules: ['mwl/actors.d.ts', 'mwl/content.d.ts'],
		reason:
			'MWG\'s own MWL content definition readers (actor/item definitions, AI/behavior/loot/campaign/turn-clock definitions). This repo authors its content in its own MWL tables under `src/content/` and consumes the compiled rows through `src/generated/mwlContent.ts`.',
	},
	{
		modules: ['mwl/campaign.d.ts', 'mwl/carryover.d.ts'],
		reason:
			'MWG\'s scenario-campaign chain and end-level carry-over defaults for multi-scenario runs. SPD\'s progression is one continuous descent; the port has no scenario chain.',
	},
	{
		modules: ['mwl/catalog.d.ts'],
		reason:
			'`MwlTableReference`/`validateCatalogNodes`/`MwlValidationOptions`: MWG\'s raw table-reference and node-validation entry points (the generic layer P21 shipped). The port calls the higher-level adopted `tableReferences` and `validateCatalog` instead.',
	},
	{
		modules: ['mwl/compiler.d.ts', 'mwl/report.d.ts', 'mwl/scripts.d.ts', 'mwl/tables.d.ts'],
		reason:
			'MWG\'s compiler driver surface - artifacts/catalog options, module emitters, content-load reports, script-host emitters, typed-table emitters. `tools/compile-mwl.mjs` drives the adopted primitives (`compileSources`, `compileAndEmitSources`, `contentCatalog`, `validateCatalog`, `emitTableTypes`, `readTableMap`, `tableKey`) and keeps its own diagnostics/emit choices.',
	},
	{
		modules: ['mwl/conditions.d.ts', 'mwl/expression.d.ts'],
		reason:
			'MWG\'s generic MWL condition and expression evaluators. This port keeps executable rules in TypeScript (conditions are dispatched by ported Java code); MWL rows carry data only.',
	},
	{
		modules: ['mwl/grammar.d.ts', 'mwl/schema.d.ts', 'mwl/pyroeis.d.ts'],
		reason:
			'MWG\'s MWL preprocessor/parser diagnostics, schema version tables and Lua script host. Sources are parsed and schema-checked by the adopted `compileSources` at build time, and this port defines no Lua script host of its own.',
	},
	{
		modules: ['mwl/hooks.d.ts'],
		reason:
			'MWG\'s MWL hook declaration machinery - typed hook interfaces, reference validation, migration hooks, saveable hook state. The port\'s hooks are hand-written TypeScript functions it registers itself, so no hook declaration is authored in MWL.',
	},
	{
		modules: ['mwl/index.d.ts', 'mwl/runtime.d.ts'],
		reason:
			'`Mwl` facade and the MWL world runtime (`MwlRuntime`, `createWorld`, map/message/action plumbing) for games that run entirely on MWL. This port uses the mwl primitives directly and runs its own TypeScript runtime over the compiled rows.',
	},
	{
		modules: ['mwl/MapFile.d.ts', 'mwl/persistence.d.ts', 'mwl/readers.d.ts'],
		reason:
			'MWG\'s `.map` file reader, MWL save envelope/codec and low-level attribute/child/table readers. The port\'s levels come from the ported Java generators and its save format is its own schema; table reads go through `contentCatalog`.',
	},

	// --- roguelike ------------------------------------------------------------------------
	{
		modules: ['roguelike/generate.d.ts', 'roguelike/RoomBuilders.d.ts', 'roguelike/Placement.d.ts'],
		reason:
			'MWG\'s generic dungeon generator, room-builder catalogue and placement helpers (`generateDungeon`, `findFreeCell`, `DUNGEON_KINDS`, `hallBuilder`, `candidateCells`, `selectDistinctCells`). The port generates SPD\'s levels with the ported Java generators in `src/spdLevelGen/*`, where every `Random` draw has to land where Java\'s did.',
	},
	{
		modules: ['roguelike/MonsterAI.d.ts'],
		reason:
			'MWG\'s generic monster AI (`decideMonsterAI`, `AIState`, `Disposition`). SPD\'s AI is `Monster.java`\'s behaviour methods, ported in `src/scenes/dungeon/monsters/monsterAi.ts`.',
	},
	{
		modules: ['roguelike/Combat.d.ts', 'roguelike/Boss.d.ts', 'roguelike/MultiStageAbility.d.ts', 'roguelike/TriggerTracker.d.ts'],
		reason:
			'MWG\'s combat events/hooks, boss phase/ability-cycle scaffolding, multi-stage ability runner and trigger tracker. SPD\'s combat exchange, boss phases and traps are ported from their Java classes (`src/combat.ts`, `src/scenes/dungeon/bosses/*`, `src/scenes/dungeon/environmentFireTraps.ts`).',
	},
	{
		modules: ['roguelike/Targeting.d.ts'],
		reason:
			'MWG\'s targeting helpers beyond the adopted `ballistica`, `coneSector` and `TargetingController`: `hasLineOfSight` (SPD\'s sight rules - flags, mind vision, mirroring - are the port\'s own `Level` field-of-view), `resolveArea`/`resolveAreaOnLevel`/`chainTargets`/`knockbackPath`/`rangeMultiplier`/`areaFalloffMultiplier` (SPD formulas, ported per call site in `src/combat.ts` and `src/items/bombEffects.ts`), the hex cone/range helpers (square grid), and the option/result bags passed as literals.',
	},
	{
		modules: ['roguelike/DungeonParity.d.ts'],
		reason:
			'MWG\'s generator determinism/artifact comparison (`checkDeterminism`, `compareDungeonArtifacts`). This port\'s parity gate compares its levels against Java\'s own generator traces (`tools/levelgenParity.ts`), not against MWG artifacts.',
	},
	{
		modules: ['roguelike/Elevation.d.ts', 'roguelike/Features.d.ts', 'roguelike/FieldOfView.d.ts', 'roguelike/Level.d.ts'],
		reason:
			'MWG\'s elevation layer, cell-feature decoration, `HeightSight` and level-shape/rect helpers. SPD has no elevation, paints terrain through its own painters (`src/spdLevelGen/*Painter.ts`), computes FOV with `Level.updateFieldOfView`\'s rules, and keeps room geometry in its ported `Room` classes.',
	},
	{
		modules: ['roguelike/ContentRoll.d.ts', 'roguelike/MultiTurnBeam.d.ts', 'roguelike/Pathfinder.d.ts', 'roguelike/Stealth.d.ts'],
		reason:
			'Option/trace types around adopted APIs: `RollOutcome`/`RollTraceEntry` (the port traces SPD\'s own `Random.chances` draws), `BeamBlocker`/`BeamDamageContext`/`BeamStep`/`MultiTurnBeamOptions` (adopted `MultiTurnBeam` takes literals), `PathOptions` (adopted `Pathfinder`), `StealthOptions` (adopted `Stealth`).',
	},

	// --- simulation ------------------------------------------------------------------------
	{
		modules: ['simulation/Campaign.d.ts', 'simulation/CampaignSave.d.ts', 'simulation/Scenario.d.ts', 'simulation/Training.d.ts'],
		reason:
			'MWG\'s campaign wrapper, campaign save, scenario/rule/step model and rollout training API (`runRollouts`). This port runs one SPD run at a time and trains nothing; its headless checks are hand-written fixtures in `tools/verify*.mjs`.',
	},
	{
		modules: ['simulation/Harness.d.ts'],
		reason:
			'MWG\'s `runHeadlessScenario` harness. The port drives `SimulationRuntime` directly from its own verifiers, which need SPD-specific fixtures (a seeded level, a Java-side trace) rather than MWG\'s scenario shape.',
	},
	{
		modules: ['simulation/Runtime.d.ts'],
		reason:
			'MWG\'s snapshot/replay-validation surface (`SimulationSnapshot`, `validateSimulationReplay`, history/replay mismatch types). Deliberately not adopted: the port pins `SimulationRuntime` with its own replay traces in `tools/verifySimulation.mjs` - the same non-adoption CLOSED.md records for `SimulationRuntime.snapshot()`.',
	},
	{
		modules: ['simulation/Turns.d.ts', 'simulation/EventPresentation.d.ts', 'simulation/index.d.ts', 'simulation/Scenario.d.ts'],
		reason:
			'Option and facade types around adopted simulation APIs: `ScheduledTurns`/`TurnRules` (the port\'s turn loop owns the ordering), `EventPresentationOptions` (adopted `EventPresentation` takes literals), the `Simulation` facade (the port uses `SimulationRuntime`/`Scheduler`/`advanceToInput` directly).',
	},

	// --- two-d ---------------------------------------------------------------------------
	{
		modules: ['two-d/Game.d.ts', 'two-d/QualityScaler.d.ts', 'two-d/Scene2D.d.ts'],
		reason:
			'Leftover types of adopted APIs: `GameOptions` (passed as a literal), `QualityScalerOptions` (quality scaling is enabled by `Game({ qualityScaling: {} })`, and the class is pinned by `tools/verifyMwgCompatibility.mjs`), `Scene2DClass` (the port subclasses `Scene2D` without the constructor type), and `AudioSuspendRig` - the port\'s `SpdAudio` implements the rig\'s `suspend()`/`resume()` protocol itself (`src/audio.ts`), so MWG\'s class is never imported.',
	},
	{
		modules: ['two-d/render/RpgmAutotile.d.ts', 'two-d/render/Autotile.d.ts', 'two-d/render/TerrainGraphics.d.ts', 'two-d/render/TerrainGraphicsLayer.d.ts'],
		reason:
			'MWG\'s autotile and terrain-rule engines: RPG-Maker/XP autotile tables, blob shapes, neighbour masks, declarative terrain rules and their layer. SPD\'s terrain is a plain 16x16 atlas indexed by the port\'s own painters (`src/spdLevelGen/*Painter.ts`), so no autotile table or terrain-rule resolver has a call site.',
	},
	{
		modules: ['two-d/render/TiledMap.d.ts', 'two-d/render/TileMap.d.ts'],
		reason:
			'MWG\'s Tiled (`.tmx`) loader and tilemap frame helpers. The port loads no Tiled file (levels are generated in code) and indexes its sprite sheets itself through the adopted `SpriteSheet`/`TileMap` where it does use them.',
	},
	{
		modules: ['two-d/render/Minimap.d.ts'],
		reason:
			'MWG\'s minimap layer with reveal tracking. SPD has no minimap: its map view is the dungeon itself (magic mapping reveals tiles), and the journal shows the level as tiles in `src/ui/journalWindow.ts`.',
	},
	{
		modules: ['two-d/render/ColorBlindness.d.ts'],
		reason:
			'MWG\'s colour-blindness matrices and filter. SPD ships no colour-blind mode; adding one would be a new feature rather than a port of Java behaviour, so it is classified as not adopted rather than silently skipped.',
	},
	{
		modules: ['two-d/render/PaletteRemap.d.ts', 'two-d/render/ImageModifiers.d.ts'],
		reason:
			'MWG\'s declarative image pipeline: palette ranges/remaps/recolor probes with canvas helpers, plus modifier parsing (colour pairs, rotation, crops, channel swaps). SPD\'s variants (item art, tinted sprites) are baked into its spritesheets or drawn through the adopted `TintedSprite`/`registerColorTransform`, so nothing here is driven from data.',
	},
	{
		modules: ['two-d/render/ScreenEffects.d.ts'],
		reason:
			'P8 deliberate non-adoption: `ScreenEffects` is a flat colour wash, while the interlevel curtain the port draws is a five-stop gradient - swapping would delete the gradient, not just the sequencing code (CLOSED.md, `4MWG/IMPROVEMENT_PROPOSALS.md` P8). Only the phase/option types are unused; the class itself is adopted.',
	},
	{
		modules: ['two-d/render/StatusVisuals.d.ts'],
		reason:
			'P7 deliberate non-adoption: MWG\'s status visual layer would own buff-chip layout, while SPD\'s `BuffIndicator`s are Java\'s own overlay (icon, text, alpha, erasure timing) ported in `src/ui/buffOverlays.ts`. Only the style/option/tint types are unused; the class is adopted.',
		},
	{
		modules: ['two-d/render/Halo.d.ts', 'two-d/render/LightningArc.d.ts'],
		reason:
			'MWG\'s free-floating light halo and lightning-arc geometry. SPD\'s light radius is a fixed-shade overlay painted by the port\'s own level rendering, and its beam/zap visuals are the port\'s own effect sprites (`src/ui/effectBursts.ts`) - neither is an arc/halo object.',
	},
	{
		modules: ['two-d/render/Capabilities.d.ts'],
		reason:
			'MWG\'s graphics probe (WebGPU detection, workload/decision tables). The port renders through Pixi\'s default pipeline and probes nothing at runtime.',
	},
	{
		modules: ['two-d/render/ActorAnimator.d.ts', 'two-d/render/Shape2D.d.ts', 'two-d/render/SpriteAttachment.d.ts', 'two-d/render/LayeredSprite.d.ts'],
		reason:
			'MWG\'s generic actor animation state machine, shape/layer primitives (`Gradient`, `Node2D`, `Text2D`, `TiledSprite`), attachment-point helpers and layered sprite container. The port animates SPD\'s sprite frames itself and composes/parents its sprite trees with Pixi directly.',
	},
	{
		modules: ['two-d/render/ColorTransformBatcher.d.ts', 'two-d/render/Viewport.d.ts', 'two-d/render/Camera.d.ts'],
		reason:
			'Internals and options beside adopted APIs: colour-transform batching flags/packers (the adopted `TintedSprite` registers its pipe at module scope), `Viewport`/`splitScreenHalves` (SPD is single-viewport), `CameraOptions`/`createCamera`/`snapZoom` (the camera comes from `Game`, and zoom steps are the port\'s own `SPDSettings.zoom` path).',
	},
	{
		modules: ['two-d/render/FogLayer.d.ts', 'two-d/render/LiquidLayer.d.ts', 'two-d/render/SpriteGroup.d.ts', 'two-d/render/Particles.d.ts', 'two-d/render/AnimatedSprite.d.ts'],
		reason:
			'Cell/option/helper types behind adopted classes: `FogCell`/`FogLayerOptions`/`paintFogPixels` (the port supplies its own visibility cells), `LiquidLayerOptions`, `SpriteGroupMember`/`isOnScreen`, `Particle`/`ParticleRange`, `Animation`/`AnimationFrame`/`AnimationOptions` (frames are literal objects).',
	},
	{
		modules: ['two-d/render/Projectile.d.ts'],
		reason:
			'MWG\'s projectile tween helper types (`ProjectileOptions`, `ProjectilePoint`). The class `Projectile` is adopted at root; the port animates thrown items along SPD\'s `Ballistica` cells with its own timing.',
	},
	{
		modules: ['two-d/render/Flights.d.ts'],
		reason:
			'Option/handle types of the adopted `Flights` manager (`FlightSprite`, `FlightOptions`, `FlightHandle`): the spawners in `scenes/dungeon/turnLoopAiming.ts` pass literals and never retain the returned handle, so none of the three is named.',
	},
	{
		modules: ['two-d/render/Beam.d.ts'],
		reason:
			'MWG 0.27 one-shot beam (`Beam`/`Beams`, `BeamPoint`/`BeamOptions`): a fixed-width fading line or a repeating tiled strip, additive by default. The port zapBeams primitive (`scenes/dungeonScene.ts`) is the Java-parity beam instead - `Beam.update()` transform (alpha and line width both scale by `timeLeft/duration`, the `DEATH_RAY` texture stretched non-repeating with origin at its left-middle, per-subclass durations, plain non-additive wand trails) - so the generic beam fixed width, tiling texture and additive default would each regress that rendering.',
	},

	// --- two-d/ui --------------------------------------------------------------------------
	{
		modules: ['two-d/ui/TextPrompt.d.ts'],
		reason:
			'MWG 0.27 single-line text prompt (`TextPrompt`, `TextPromptOptions`), with IME composition and screen-reader announcement. SPD gathers no free text anywhere - Java UI is buttons, menus and a terminal-free journal - so there is no call site.',
	},
	{
		modules: ['two-d/ui/markup.d.ts', 'two-d/ui/markdown.d.ts', 'two-d/ui/MarkupText.d.ts', 'two-d/ui/RichLabel.d.ts', 'two-d/ui/markdown.d.ts'],
		reason:
			'MWG\'s markup/markdown parsers, layout engine and rich label. SPD\'s UI text is plain bitmap text with its own wrapping (`Label`, `BitmapFont` paths already adopted); no port screen renders markup or markdown.',
	},
	{
		modules: ['two-d/ui/SettingsScreen.d.ts', 'two-d/ui/RebindScreen.d.ts', 'two-d/ui/StatsScreen.d.ts', 'two-d/ui/HelpScreen.d.ts', 'two-d/ui/LoadingScreen.d.ts'],
		reason:
			'MWG\'s generic settings, rebind, stats, help and loading screens. SPD owns these windows outright: the translated multi-tab `WndSettings` (with Java\'s own binding rules), the rankings/score screen, the journal/help content, and the interlevel loading curtain - all in `src/ui/*` and `src/scenes/*`.',
	},
	{
		modules: ['two-d/ui/Checkbox.d.ts', 'two-d/ui/Slider.d.ts', 'two-d/ui/Dropdown.d.ts', 'two-d/ui/Spinner.d.ts', 'two-d/ui/RadioGroup.d.ts'],
		reason:
			'MWG\'s form widgets. SPD\'s settings rows are its own toggle/slider rows drawn to match Java\'s `Window` look (`src/ui/settingsWindow.ts`), so the generic widgets have no call site.',
	},
	{
		modules: ['two-d/ui/Tooltip.d.ts', 'two-d/ui/EventDialogue.d.ts', 'two-d/ui/MessageBox.d.ts'],
		reason:
			'MWG\'s hover tooltip, message-box presenter adapter and paged `MessageBox`. SPD has no hover tooltips: item and cell detail opens a window on tap (`src/ui/infoWindow.ts`, `itemPicker.ts`), and its dialogue/choice UI is the ported `WndQuest`-shaped windows.',
	},
	{
		modules: ['two-d/ui/FloatingText.d.ts', 'two-d/ui/FloatingTextStack.d.ts'],
		reason:
			'Types behind the adopted `FloatingTextStack` (`FloatingTextPush`/`Entry`/`Move`, the life-penalty/lift helpers, `FLOATING_TEXT_STACK_GAP`) and of `FloatingText` itself - the port pushes plain objects onto the stack it already imports.',
	},
	{
		modules: ['two-d/ui/Layout.d.ts', 'two-d/ui/TreeView.d.ts', 'two-d/ui/DataTable.d.ts', 'two-d/ui/ScrollBox.d.ts'],
		reason:
			'MWG\'s anchor/grid layout helpers, tree view and data table; `ScrollBox`\'s option/offset helpers sit beside the adopted class. The port lays its windows out with fixed SPD-style coordinates and lists through the adopted `ListView`/`IconGrid`/`TabbedList`.',
		},
	{
		modules: ['two-d/ui/a11y.d.ts', 'two-d/ui/contrast.d.ts', 'two-d/ui/theme.d.ts', 'two-d/ui/Skins.d.ts'],
		reason:
			'MWG\'s screen-reader announcer, contrast helpers, theme defaults and skin data. SPD ships no screen reader or contrast mode; this port\'s theme is its own SPD palette (`setTheme`/`theme` are adopted, `defaultTheme`/`highContrastTheme`/`themeChanged` are not) and its widgets use `ButtonSkin`-shaped SPD art.',
	},
	{
		modules: ['two-d/ui/reveal.d.ts', 'two-d/ui/VerticalLabel.d.ts', 'two-d/ui/BitmapLabel.d.ts'],
		reason:
			'MWG\'s reveal-state animation, vertical text layout and bitmap label class. The port\'s reveals are Java\'s own screen fades, its labels are horizontal SPD text, and its text goes through the adopted `Label` with SPD\'s bitmap font.',
	},
	{
		modules: ['two-d/ui/Bar.d.ts', 'two-d/ui/Meter.d.ts', 'two-d/ui/Button.d.ts', 'two-d/ui/IconGrid.d.ts', 'two-d/ui/ListView.d.ts', 'two-d/ui/TabbedList.d.ts', 'two-d/ui/Window.d.ts', 'two-d/ui/MessageLog.d.ts', 'two-d/ui/Toast.d.ts', 'two-d/ui/NinePatch.d.ts', 'two-d/ui/Bar.d.ts'],
		reason:
			'Option/type leftovers of adopted widgets: `BarOptions`, `Meter`/`MeterOptions` (no call site - health/XP bars are SPD\'s own `statusPane` layout), `ButtonSkin`/`ButtonState`, `IconGridItem`/`IconGridOptions`, `ListItem`/`ListViewOptions`, `ListTab`/`TabbedListOptions`, `WindowOptions`, `MessageLogOptions`, `ToastOptions`, `NinePatchOptions`.',
	},
	{
		modules: ['two-d/render/Types2D.d.ts', 'two-d/ui/TextModel.d.ts'],
		reason:
			'`TextureRegion`/`rectOf` (MWG\'s texture-region and rect-extraction helpers) and `TextModel`/`TextModelOptions` (the wrapped-text model behind MWG\'s markup labels). The port works with Pixi `Texture`/`Rectangle` values directly and lays its text out through its own SPD text path, so neither helper is named.',
	},
	{
		modules: ['two-d/pixi-interop.d.ts'],
		reason:
			'Pixi\'s own declarations that MWG re-exports through the interop door (`SpriteOptions`, `TilingSpritePipe`, `NineSliceSpritePipe`, whose P28 manifest declaringModule is pixi-interop itself - the old `external/*` key never matched because the hand-rolled gate matched entries against raw absolute homes these never began with). The port names the Pixi symbols it needs through the adopted interop imports (`mwg/two-d/pixi-interop`); it never names these option types or the pipe classes, which `registerBuiltinPipes`/`TintedSprite` register at module scope.',
	},
	{
		modules: ['index.d.ts'],
		reason:
			'MWG\'s root-barrel namespace re-exports (`export * as Battle/Board/Mwl/Resources/Simulation from ...`). This port imports the same barrel\'s named exports directly (`import { Window } from \'mwg\'`) or through the specific subpaths (`mwg/core`), never through a namespace door, so the namespace aliases themselves have no call site. P28: the manifest lists them under the root subpath with declaringModule index.d.ts, which the old .d.ts enumeration matched to no entry.',
	},
	{
		modules: ['headless/index.d.ts'],
		reason:
			'The `mwg/headless` entry\'s own namespace members. P29 uses the entry\'s membership at runtime (`tools/headlessShims.mjs` requires the entry file to enumerate it), which is a require of the module, not an import of an export - the members are the same modules this port imports through their own subpaths where it uses them, and `rpg` (a genre this port is not) through none.',
	},
	{
		modules: ['tools/*', 'api-surface.json'],
		reason:
			'MWG\'s shipped build and release tooling (`mwg-emit`, `mwg-smoke`, `mwg-bundle-size`, `mwg-sbom`, ...) and the P28 `api-surface.json` manifest itself. This port has its own vite build, its own page emit (`tools/emit.mjs`) and its own gates. The shipped tools it does use are the adoption auditor (`mwg/tools/audit-adoptions`, P30 - imported by `tools/audit-mwg-api.mjs`, which the audit excludes from adoption scanning as one of its own decision files) and the browser driver (`mwg/tools/browser-driver`, P32 - `tools/browserTest.mjs` is a thin consumer over it, keeping only the game choreography: the start sequence, label-driven button lookup and the eval bridge). P28: these subpaths ship as bare strings in the export map, so the old object-with-types enumeration never saw them at all - the complaint the manifest was written for.',
	},
	// --- Modules MWG added between 0.47.0 and 0.54.1 (decided in the 0.54.1 update, 22 December 2026) ---
	{
		modules: ['two-d/render/PictureLayer.d.ts', 'two-d/render/ParallaxLayer.d.ts', 'two-d/render/MapLoop.d.ts', 'two-d/render/VideoOverlay.d.ts', 'two-d/ui/text-align.d.ts', 'two-d/ui/escape-markup.d.ts', 'two-d/ui/select.d.ts'],
		reason: 'MWG RPG Maker conversion presentation primitives (picture stack, parallax, looping maps, video overlay, per-line alignment, escape-code adaptor, headless paged selection). The port imports none of them: SPD floors are bounded maps with its own windows. Not a rejection: adopting one would change what the player sees, hears or how the game is played, a design choice for the game owner, not something to take silently in a version bump.',
	},
	{
		modules: ['two-d/render/Weather.d.ts', 'two-d/render/Tone.d.ts', 'two-d/render/TintedSprite.d.ts'],
		reason: 'MWG weather presets and live RGSS/MV tone. The port imports none of them. Not a rejection: adopting one would change what the player sees, hears or how the game is played, a design choice for the game owner, not something to take silently in a version bump.',
	},
	{
		modules: ['two-d/render/PluginLayer.d.ts'],
		reason: 'MWG display bridge for sandboxed plugins. The port hands no drawing surface to its Lua scripts. Not a rejection: adopting one would change what the player sees, hears or how the game is played, a design choice for the game owner, not something to take silently in a version bump.',
	},
	{
		modules: ['two-d/render/LocalMultiplayer.d.ts', 'core/Hotseat.d.ts'],
		reason: 'MWG split-screen and hotseat multiplayer. The port is a single-player game, like the original. Not a rejection: adopting one would change what the player sees, hears or how the game is played, a design choice for the game owner, not something to take silently in a version bump.',
	},
	{
		modules: ['audio/effects.d.ts', 'audio/MidiRenderQueue.d.ts'],
		reason: 'MWG audio filters, effect inserts and MIDI render queue. The port imports none of them. Not a rejection: adopting one would change what the player sees, hears or how the game is played, a design choice for the game owner, not something to take silently in a version bump.',
	},
];

/**
 * Budget for the framework's "reach for the typed facade first, the escape hatch second":
 * how many files may import `mwg/two-d/pixi-interop` (the escape hatch) at once. The
 * number may go down when a file moves onto `Sprite2D`/`Shape2D`/`Text2D`/`TiledSprite`;
 * it may only go up with a reason written here, in the commit that raises it.
 *
 * 2026-10-07: 41 files (40 in `src/`, plus `tools/verifyMwgCompatibility.mjs`, which
 * grew past 38 with the boss-bar UI slices (`src/ui/bossBar.ts` and the buff-row overlays,
 * 0c2d7273/9ed8a978) - each new panel builds its Pixi chrome through the interop imports
 * like the rest of the pixel-exact rendering below.
 * bundles scene code to exercise the rendering APIs). SPD's rendering is pixel-exact (per-channel tint through
 * P30 (2026-10-07): the shipped auditor counts RUNTIME importers - a type-only interop import erases at
 * transpile and is not an escape-hatch use - so the live count is 40 runtime importers (41 including
 * `src/ui/cellObjects.ts`, whose one interop import is type-only). The audit's per-symbol histogram is printed
 * every run (P31), so the next raise names its driver the commit it happens in.
 * `ColorTransform`, `Graphics` path fills for window frames, `Texture` blitting for the
 * tilemap atlas) and those paths are verified visually against the real game, so
 * converting them is a rendering-regression project rather than a rename - each file has
 * to be looked at in a browser after the swap, per the same document's "verify visually"
 * rule. The budget stops the count from creeping meanwhile.
 * 2026-10-10: 44 files. Three item-icon/HUD files build their pixels from cropped `Texture` frames of the real art:
 * `src/ui/itemSpriteCrop.ts` (the cropped item icon every slot centres), `src/ui/pickedUpItem.ts` (the pick-up fly-in) and
 * `src/ui/attackIndicator.ts` (the `Chrome.Type.TAG` nine-patch cut from `chrome.png`). Same rationale as above: pixel-exact
 * art through `Texture`/`Rectangle`/`Sprite`, checked against the Java game in a browser.
 */
export const interopBudget = 44;

/**
 * Local definitions that share a name with an MWG export this file never imports.
 *
 * The audit's duplicate detector flags every such name, because a same-named local
 * implementation is usually a hand-rolled copy of the framework's. Each entry below is
 * one the audit has looked at and found **not** to be a copy - different semantics, a
 * different domain (the values come from Java and must match Java), or a copy that is
 * blocked from adopting by a constraint of this port's own design. `where` keeps the
 * claim checkable. A genuine, adoptable copy does not belong here - it belongs in the
 * source, adopted.
 */
export const collisions = [
	{
		name: 'AudioRegion',
		where: 'src/audio.ts',
		reason: "The dungeon region a music queue belongs to ('sewers' | 'prison' | 'caves' | 'city' | 'halls'). MWG's `audio/Settings` exports an `AudioRegion` too, but it is the television standard a retro machine ran at ('pal' | 'ntsc'); the identical short name denotes unrelated things, and the port never imports MWG's.",
	},
	{
		name: 'Clip',
		where: 'src/scenes/dungeon/monsters/crystalMine.ts',
		reason: 'A tuple of film name, sprite-sheet frame indices and fps/loop options consumed by AnimatedSprite.addAnimation. MWG skeleton Clip instead carries bone keyframes; the identical short name denotes unrelated animation data.',
	},
	{
		name: 'distance',
		where: 'src/mechanics/cone.ts',
		reason:
			"Java's `PointF.distance` (the cone geometry's own ruler, `MagicMissile`/`coneSector` calls in tag `v3.3.8`), ported at FLOAT precision: every step rounds through `Math.fround`, because Java computes `float dx/dy` and the cone's cell membership flips on that rounding at the edges. MWG 0.26's `core.distance`/`core.euclidean` are double-precision rulers - adopting one would silently change which cells a cone covers, so the float-faithful local stays."
	},
	{
		name: 'clamp',
		where: 'src/simulation/subclassPassives.ts (a local copy); src/ui/inventoryDock.ts adopts mwg/core',
		reason:
			'MWG\'s `clamp(value, min, max)` is the port\'s own `GameMath.gate()` clamp, and the inventory dock already calls it (adopted 2026-10-06: its `tint()` closure became `clamp(channel + offset, 0, 255)`). The `subclassPassives` copy cannot follow: `src/simulation/*` must stay free of *runtime* mwg imports, because `tools/verifySubclassPassives.mjs` (and the other temp-tree harnesses) transpile these files to a bare CommonJS tree whose `node_modules/mwg` shims only what the adapters need - `require(\'mwg/core\')` there fails with MODULE_NOT_FOUND. The Java shape is also a reason to keep it visible: `Berserk.act()` reads `gate(0.1, power, 1)`, lo-first, the opposite of MWG\'s argument order.',
	},
	{
		name: 'chebyshevDistance',
		where: 'src/simulation/combatState.ts',
		reason:
			'`max(|dx|, |dy|)` over the simulation\'s `Step` pairs, re-exported to seven call sites. MWG\'s `roguelike/Targeting.chebyshevDistance` is arithmetically identical and is what the scene-side code calls (`Roguelike.chebyshevDistance` in `items/bombEffects.ts`, `chains.ts`, ...), but `combatState.ts` sits behind the same headless-harness wall as `clamp`: `tools/verifySimulation.mjs` shims `mwg/core`, `mwg/simulation`, `mwg/mwl` and the barrel into its temp tree, not `mwg/roguelike`, so importing it from here would break `test:simulation`.',
	},
	{
		name: 'FLOOR',
		where: 'src/dungeonConstants.ts',
		reason:
			'SPD\'s `Terrain.FLOOR` id (Java `Terrain.java`, value 1), the base constant of every terrain check in this port. MWG\'s `FLOOR` belongs to MWG\'s own `Level`/`generateDungeon` constants; importing it would swap Java\'s terrain enum values for the framework\'s, which breaks every parity check against Java.',
	},
	{
		name: 'WALL',
		where: 'src/dungeonConstants.ts',
		reason: 'Same as `FLOOR`: SPD\'s `Terrain.WALL` id from Java, not MWG\'s level constant.',
	},
	{
		name: 'resolve',
		where: 'src/items/displayName.ts',
		reason:
			'An item-id to display-name-key lookup (checks the MWL description tables, then `ITEM_KEYS`, then falls through to the raw id). MWG\'s `assets/paths.resolve` expands an asset path against the bundle map - no overlap in input, output or purpose.',
	},
	{
		name: 'coneCells',
		where: 'src/mechanics/cone.ts',
		reason:
			'The port\'s own `ConeAOE` translation: Java\'s angle span with its exact rounding, kept deliberately even though `mwg/roguelike` ships cone/sector helpers of its own (the P13 non-adoption recorded in CLOSED.md - a generic cone cannot reproduce `ConeAOE.java`\'s cell set, which is what the parity tests pin).',
	},
	{
		name: 'pickBuilder',
		where: 'src/spdLevelGen/regularLevel.ts',
		reason:
			'Java `RegularLevel.builder()`\'s choice between `LoopBuilder` and `FigureEightBuilder`, made on a specific seeded draw at a specific point in the generator\'s RNG order. MWG\'s `pickBuilder` picks from MWG\'s own room-builder catalogue, so calling it would change both the candidate set and where the random draw happens.',
	},
	{
		name: 'rectCenter',
		where: 'src/spdLevelGen/rooms/special/crystalPathRoom.ts',
		reason:
			'Adds `SpdRandom.int(2)` to each axis of an odd-sized rect, which is Java\'s tie-break for centre cells - the extra seeded draw is the point. MWG\'s `rectCenter` is a plain centre with no draw, so it is not equivalent (and would desync the generator\'s RNG stream).',
	},
	{
		name: 'release',
		where: 'src/ui/dungeonHud.ts, src/ui/settingsWindow.ts, src/ui/talentPane.ts',
		reason:
			'A pointer-release handler (clears the press tint back to white) local to a widget. MWG\'s `assets/loader.release` unloads an asset reference - unrelated, and the port never unloads: every asset stays resident.',
	},
	{
		name: 'compile',
		where: 'tools/verify*.mjs (7 fixtures)',
		reason:
			'esbuild\'s `compile(source, destination)` helper that turns a TypeScript verifier into runnable JavaScript under node. MWG\'s `mwl/compiler.compile` compiles MWL content sources - a different language entirely.',
	},
	// Structures (interfaces / type aliases) and classes are audited alongside functions:
	// `tools/audit-mwg-api.mjs` scans local `interface`/`type`/`class` declarations too,
	// because a framework type copied into a port is just as much a duplicated framework
	// capability as a copied function is.
	{
		name: 'Direction',
		where: 'src/spdLevelGen/room.ts',
		reason:
			'The four wall sides of a levelgen `Room` (`typeof ALL | LEFT | TOP | RIGHT | BOTTOM`), the port\'s translation of Java\'s `Room` wall vocabulary. MWG\'s `Direction` is i18n text direction (`ltr`/`rtl`) that `mwg/ui` lays widgets out against - a locale concept, not a wall.',
	},
	{
		name: 'LogLevel',
		where: 'src/ui/gameLog.ts',
		reason:
			'An alias of MWG\'s adopted `MessageLevel` naming SPD\'s in-game message severity (info/positive/warning/negative - the colours of `GameLog` in Java). MWG\'s `core/Log.LogLevel` is `\'debug\'|\'info\'|\'warn\'|\'error\'` for the console logger: different sink, different levels, no overlap in use.',
	},
	{
		name: 'Rect',
		where: 'src/spdLevelGen/rooms/connection/paint.ts',
		reason:
			'An edge rect `{ left, top, right, bottom }` (how the connection painter talks about borders). MWG\'s `two-d/render` `Rect` is `{ x, y, width, height }` - a different shape, so adopting it would mean rewriting every `left`/`right` use in the painter for no gain.',
	},
	{
		name: 'Stats',
		where: 'tools/parity/mobDataParity.ts',
		reason:
			'Java\'s `Mob` stat row, typed to the field set the parity tool compares (`hp, accuracy, evasion, damage[2], armor[2], exp, maxLvl` - tuples because SPD stores ranges as two ints). MWG\'s `StatBlock.Stats` is `Record<string, number>`: looser, and blind to the very tuple/shape mismatches the parity tool exists to catch.',
	},
	{
		name: 'Creature',
		where: 'src/combat.ts',
		reason:
			'The port\'s SPD `Char`: an `interface` carrying a combat actor\'s name, summon provenance, attack mode and Java\'s `Char.isImmune()` results. MWG\'s `battle/Species.Creature` is a *class* (`new Creature({ species, level })`) - one individual of the framework\'s generic species/StatBlock/progression battle system, which this port does not use at all (zero `mwg/battle` imports). SPD\'s combat vocabulary has no species layer, so there is nothing to adopt.',
	},
	{
		name: 'World',
		where: 'tools/verifySkeletonKey.ts',
		reason:
			'A six-field fixture (`hero`, `terrain`, `solid`, `mobs`, `locked`, `log`) the skeleton-key verifier builds to test the puzzle in isolation - plain data, deliberately no framework in sight, which is what lets that test run headless. MWG\'s `World<M>` is the framework\'s map/entity class with factories and spawning.',
	},
];
