# Simulation extraction

## Step 1 — turn loop and hunger

`src/simulation/` has no framework, browser, rendering, or persistence dependency.

- `turns.ts` defines the port's turn contracts. The loop initially extracted here now
  uses MWG's `advanceToInput` through `adapters/sceneSimulation.ts` (step 3 below).
  It still distinguishes input, an empty queue, game over, and the 1000-iteration limit.
- `hunger.ts` transforms a plain state snapshot without mutating its input and emits
  ordered hunger, starvation, damage, and death events. It preserves the current
  TypeScript port's timing and thresholds; it does not claim full Java timing parity.
- `adapters/sceneSimulation.ts` connects those modules to the mwg scheduler and live
  scene state. It commits hunger state before presenting events and only requests input
  when the turn loop returns `hero-input`.
- `SewersScene` supplies bindings for messages, damage visuals, death handling, and state.
  The bindings read current fields, including the `GameState` replaced by `loadRun()`.
  The scheduler instance must remain stable; `enterLevel()` currently clears/reuses it.

The dependency direction is scene → adapter → simulation. The simulation defines its
own contracts. Neither a `Creature` with a sprite nor the global `runState` enters the
hunger transition. Actor behaviour still comes through callbacks in the turn loop.

## Behaviour deliberately retained

This is a structural change, not a gameplay correction. Warning flags and starvation
ticks keep their previous lifecycle. The save schema is unchanged (it does not currently
serialize `starveTicks`). Monster actions still spend on the scheduler's current entry
after acting, even when an action removes an actor. The existing 1000-iteration guard
does not grant input when reached. `heroTurn.ts` now coordinates clocks, charges,
fire, buffs, and scheduler spending through scene callbacks, preserving death ordering.

## Step 2 — combat rolls and timed buffs

- `simulation/combatState.ts` owns the data needed by the formulas. `Creature` extends
  that contract with scene fields. The core never imports the sprite or monster catalogue.
- `simulation/combat.ts` owns hit/damage rolls, multipliers, and Goo/Brute live stats.
  Its callers explicitly supply a `SimulationRandom` from `simulation/random.ts`.
- `simulation/buffs.ts` owns durations, immutable application (with a `buff-applied`
  event indicating fresh vs refreshed), and immutable ticking with aggregate damage.
- `adapters/combatSimulation.ts` projects scene creatures into plain combat snapshots
  and commits buff transitions without replacing the existing scene buff-map object.
- `adapters/mwgRandom.ts` forwards each draw to the current mwg random stack. It does
  not seed a new generator or cache a generator that might be replaced by push/pop.
- `src/combat.ts` is a compatibility facade: existing scene imports still work and its
  announcement hook consumes fresh buff events after the state has been committed.
  `monsters.ts` re-exports `liveStats` for existing callers.

Only the formulas and buff transitions have moved. `SewersScene.attack()` still applies
HP changes, invisibility removal, Monk/Yog gates, subclass effects, drops, deaths, audio,
and visuals. The global announcement hook remains a presentation compatibility bridge.
The scene still owns actor identity and serialization.

The previous `tickBuffs` comment overstated damage: mwg `int(min,max)` excludes max,
so `int(1,3)` burns for 1-2 and `int(1,2)` poisons for 1. The extraction preserves those
calls, their key order, and damage on the final tick. Correcting the gameplay ranges
would be a separate change. No new Java-parity claim is made.

## Subsequent steps

1. Extract hero action effects and monster decisions behind the existing action and
   end-of-turn orchestration. Preserve free actions, paralysis, death, and stair transitions.
2. Move rendering objects into a view map keyed by actor ID. Feed rendering and audio
   through simulation events; replace the global buff announcement hook.
3. Introduce a versioned simulation snapshot and a save adapter, with migration checks.
   Address missing persisted state explicitly rather than changing old saves incidentally.

Each step should remain playable and independently reviewable.

## Step 3 - MWG runners and hero action dispatch

MWG now provides a separate `mwg/simulation` entry point with no browser or rendering
imports. `advanceToInput` owns bounded scheduling; `runScenario` runs a finite sequence
of commands with game-supplied state, random source, transition rules, and events. These
are independently implemented generic utilities in the MPL framework. No game rules,
assets, or SPD source were moved into MWG.

The scene adapter calls `advanceToInput`, translating generic outcomes to the existing
SPD contract. It explicitly returns cost 1 after monster actions, preserving this port's
current queue behaviour even when an actor removes itself. There is no second copy of
the scheduling loop in this project. Rebuild the local MWG package before building the
port so its `mwg/simulation` export is available through the existing linked dependency.

`simulation/heroActions.ts` now owns action classification and movement vectors.
`adapters/heroActions.ts` dispatches the resulting plans through live scene callbacks:
free actions, failed attempts, paralysis exceptions, and descending preserve their
previous order and turn costs. Unknown action names are explicitly rejected, including
Object-prototype names. Modal windows and game/input guards remain in `onAction`.

`tools/verifyHeroActions.mjs` exercises this dispatch headlessly, including a command
scenario driven by MWG over the actual action adapter and hunger transition. This is
not a full dungeon replay: scene-owned movement effects, inventory, AI, presentation,
and persistence have not all been extracted. The MWG dungeon example independently
uses the same scheduled runner and shares its own damage rule with headless tests.

## Step 4 - End-of-turn orchestration

`simulation/heroTurn.ts` owns the sequence previously embedded in `spendHeroTurn()`.
Its live effect ports advance the clock, hunger, wand and tome charges, fire, and buffs,
then spend the scheduled turn and run automatic actors. Scene callbacks still implement
those effects and presentation; this is not a fully headless hero turn yet.

The initial dead-hero guard and fatal-buff early return are preserved. Hunger or fire
death alone does not interrupt the remaining callbacks, matching the previous port.
The tests exercise ordinary ordering, an already-dead hero, fatal buffs, and the actual
hunger transition causing death followed by the next-turn guard. No Java behavior changes
are proposed by this structural extraction.

## Step 5 - Hero movement decisions

`simulation/movement.ts` selects movement outcomes using plain coordinates and lazy
world queries. No creature, sprite, level object, or framework import enters the module.
Waiting performs no queries; occupants precede closed doors, which precede roots and
terrain. The scene retains the occupant reference obtained during that synchronous
query and executes the selected effect. Successful moves still perform grass, pickup,
traps, and stairs in their original order, including the existing descent turn handling.

Regression checks cover all 24 occupancy/door/roots/passability combinations, query
short-circuiting, waiting, all eight directions, and coordinate independence. Monster
decisions and movement effect implementations remain scene-owned.

## Step 6 - local EntityId and an actor/item view registry

`SPD_ARCHITECTURE_TARGET_V3.md` records a broader target architecture (Command -> State +
Events, MWG-owned `EntityId`/`EntityRegistry`, full snapshots). The piece of that target which
is directly actionable here, and is the direct continuation of steps 1-5's own
"Subsequent steps" item 2 ("move rendering objects into a view map keyed by actor ID"), is
done, in two parts:

- Step 6a: give every `Combatant`/`Creature`/`GroundItem` a stable, locally-generated
  `id: EntityId` (`simulation/entityId.ts` - a plain counter; nothing here depends on MWG
  owning identity). `baseCreature()` and `spawnGroundItem()` assign one automatically.
- Step 6b: `sprite: TintedSprite` no longer lives on `Creature`/`GroundItem` in `combat.ts`.
  The scene now owns a `private spriteFor = new Map<string, TintedSprite>()` plus a
  `sprite(entity: {id})` lookup helper; every constructor site registers into it
  (`makeHero`/`spawnMonster`/`spawnGroundItem`), and every removal site
  (`kill`/`escapeCrystalMimic`/the imp-quest departure/`pickupGroundItemAt`) deletes its entry
  - except the hero's own kill path, which deliberately keeps the mapping alive for the
  game-over screen's `!sprite(hero).destroyed` check. `ui/{badgeBanner,characterEffects,
  heroAnimation,titleFlame,waterSurface}.ts` needed no changes: they already take locally-typed
  `{sprite}` projections built by `main.ts`, not `Creature` directly. `this.projectiles`'
  own `{flight, sprite}` shape is unrelated and was left alone.

This is scene-internal (the pure `simulation/*` modules already only see `Combatant`, which
never had a `sprite` field - confirmed by grep, so this step never touched the
domain/simulation boundary). Verified: type check, `npm run build`, and two live browser
sessions - the first confirmed `hero.id`/`monster.id`/ground-item ids populate and ordinary
combat/log output is unaffected (Step 6a); the second, after Step 6b, spawned and killed a rat
through `scene['spawnMonster']`/`scene['attack']` and spawned/picked up a gold pile through
`scene['spawnGroundItem']`/`scene['pickupGroundItemAt']`, confirming `spriteFor` gains an
entry on spawn and loses it on death/pickup, with correct damage numbers, floor items, and log
text rendering throughout.

## Step 7 - first SimulationRuntime adoption (search)

`adapters/searchSimulation.ts` routes the pure `simulation/search.ts` decision
(`planSearch`, extracted alongside `movement.ts`) through the shared
`adapters/gameSimulation.ts` `simulation.SimulationRuntime` with `cost: null` - the rule
never touches the scheduler, so it runs on an inert local `Scheduler`/`Generator` pair
rather than the scene's real ones. The caller still owns the effect (discovery, tile
restitching, log, guide progress), the same "scene executes the selected effect" split as
Step 5. Reconciling the transitional runtime with the scene's real scheduler/random waits
for the first command with a real cost (plan section 25: no big-bang).

## Step 8 - second SimulationRuntime adoption (hunger) + MWG EntityId type

- `adapters/hungerSimulation.ts` wraps the pure `advanceHunger` transition through the
shared runtime (cost `null`, inert scheduler/random), and `SceneSimulationAdapter.hungerStep()`
now dispatches through `runHungerStep()` instead of calling `advanceHunger` directly -
same state committed, same events presented, only the dispatch path changed.
- `simulation/entityId.ts`'s `EntityId` is MWG's own `core.EntityId` (re-exported, type-only, so
the module keeps zero runtime `mwg` dependency - the framework-free boundary `tools/verifyCombat.mjs`
asserts). Minting stays a local prefixed counter (`hero-N`/`item-N`), which the save schema
persists. `mwg@0.7.2` did add `EntityRegistry.add(entity, requestedId?)` - the caller-chosen-id
primitive this section previously noted was missing - but `EntityRegistry` cannot be imported
inside `simulation/`, and the reverse `idOfEntity`/`hasEntity` helpers this module used to carry
had no call sites, so they were removed as dead API. Wire the registry at the scene/adapter layer
if an id-keyed lookup is ever needed.

## Step 9 - runtime-routed movement planning

`adapters/movementSimulation.ts` now dispatches the existing pure `planMovement` decision
through the shared MWG `SimulationRuntime`, and `main.ts` consumes that plan in its existing effect
pipeline. The scene continues to retain the occupant reference from the lazy query and owns
all presentation and world mutation. This is intentionally a cost-free command with an inert
scheduler/random pair, matching the search and hunger adapters; reconciling those with the
scene's live turn runtime remains part of the later cost-bearing command migration.

## Step 10 - runtime-routed attack resolution

`adapters/attackSimulation.ts` now dispatches the extracted hit/damage roll pair through the
shared MWG `SimulationRuntime`. The adapter preserves the scene's `SimulationRandom` through a synchronous
handle registry: MWG 0.9.0 journals commands with `structuredClone`, so callback-bearing random
sources stay outside the replayable data payload. This preserves the existing random stream and
Java-derived short-circuit (a miss consumes no damage roll); the runtime's generator and scheduler
remain inert until combat state and turn costs are unified. `main.ts`
still owns weapon-affix/talent branches, damage application, death, sprites, audio, and logs.

Hero-turn orchestration is now routed through the same runtime: `runHeroTurn` dispatches a numeric
command containing the turn cost and a handle to the live `HeroTurnEffects` binding. The runtime
invokes the already-extracted `finishHeroTurn` sequence and returns its result; the scene still
owns scheduler mutation, rendering, and persistence. This is the first cost-bearing command
boundary, but the cost is reported rather than applied by MWG's generic scheduler because the
scene's time-bubble and actor-removal rules still live in the effect callbacks. Moving cost
application into the runtime belongs to the later serializable snapshot step.

Automatic monster turns now use the same boundary: `runUntilHeroInput()` dispatches a
`monster-turn` command through `runMonsterTurn`, whose live binding performs the actor action,
the post-action hook, and the immediate variable-cost read. `advanceToInput` remains the owner
of queue advancement and spends that returned cost exactly once; this preserves actor-removal and
special summon timing while removing the direct scene callback from the scheduler adapter.

The scene's retained-target wandering branch is also isolated as `takeWanderingTurn`, keeping
the Java `Mob.target` lifetime and the Golem/Piranha exceptions in one strategy boundary. It
still uses live scene terrain and pathfinder state; hunting, fleeing, and stealth decisions remain
the next gameplay-facing AI work rather than being hidden behind the generic runtime.

The transitional command facades clear the shared `SimulationRuntime.journal` after
dispatch. MWG 0.9.0 correctly journals by cloning commands, but these adapters still receive
live scene callbacks or snapshots and do not yet own durable replay state; retaining those entries
would both preserve ephemeral handles and grow memory once per action. Durable journal/replay
support belongs with the later unified runtime, whose commands will be serializable without an
adapter-local registry.

## Step 11 - one transitional runtime for extracted decisions

`adapters/gameSimulation.ts` is now the single `SimulationRuntime<State, Command, Event, Actor>`
for the five extracted, cost-free decisions: search, hunger, hero-action classification,
movement planning, and attack hit/damage resolution, plus the transitional hero-turn command.
The old adapter modules remain as small
compatibility facades, so scene call sites and headless tests keep their stable names while
there is only one runtime rule and one journal to replace when a real cost-bearing command is
introduced. Callback-bearing worlds and the live random stream remain numeric handles outside
the structured command, matching MWG's cloneable journal contract; scene mutation and
presentation remain outside this boundary.

## Optional Lua AI boundary (MWG 0.9.0)

MWG now exposes `mwg/ai/lua`: a Lua 5.3 agent runner with JSON-shaped perception/state,
versioned state export/import, an instruction budget, and an alpha-beta search adapter. This
port does not replace SPD's TypeScript monster decisions with opaque scripts: the current
encounter rules are Java-derived gameplay code and need the scene's richer callbacks, targeting,
turn costs, and save fields. Lua is therefore a suitable future boundary for extracted,
renderer-free actor policies or user-authored scenarios, provided an adapter validates each
action before applying it to the scene.

`tools/verifyLua.mjs` is the compatibility probe for the installed release. It deliberately
imports Lua only from a Node-side test, so Fengari is not added to the game's production bundle.
It covers a stateful decision, state round-trip, bounded execution, and Lua-backed alpha-beta
search. A future gameplay integration should live under `adapters/`, keep the Lua source in
game-owned content, and persist the returned `AIStateEnvelope` alongside the unified simulation
snapshot rather than adding a second save format.

## Verification

Run `npm run verify`. This includes the type/i18n gate, the simulation and item suites,
the MWG Lua and SaveSystem/facade compatibility probes, and the production build. The
simulation checks compile the actual modules using the installed TypeScript compiler into
a temporary directory and exercise them without a DOM. Scheduler integration uses the
published MWG package installed by this project. Also verify the built game in a browser:
ordinary movement/waiting, hunger warnings/damage/death, save/load, and entering a floor.
The renderer-free suite also pins the currently extracted Goo, Rat King, DM-300, and Yog
planner decisions; the complete scene-owned attack cycles remain a separate open task.

Step 1 verified on 2026-09-05 with mwg commit
`f8e0278c232956e4bdd79ab5db372a7247acbdb2`: type checking, 11 simulation checks,
and the production build passed. Playwright exercised the built game, including waiting,
hunger thresholds, save/load, a staged adjacent stair transition (no extra hero turn),
and fatal starvation through `onAction('wait')`. Class selection, gameplay, and defeat
screens were visually inspected. Console errors were limited to the missing favicon;
Vite reported its large-bundle warning. Chrome DevTools was unavailable due to an
already-running profile, so browser verification used Playwright instead.

Step 2 adds 72 combat and 5 buff reference scenarios captured from the working tree before
extraction in `tools/fixtures/combat-before-extraction.json`. `tools/verifyCombat.mjs`
compares results and final seeded mwg generator state through both core and adapter,
then checks draw ordering/bounds, immutable inputs, buff-map identity, announcements,
and the simulation import boundary. These are port regression fixtures, not Java
reference results; do not regenerate them from the extracted implementation.

Step 2 verification on 2026-09-05: all 21 checks and the production build passed.
The in-app browser exercised class selection, movement, secret-door discovery, and
melee combat, with misses, damage in both directions, health bars, and floating damage
visually confirmed. No console errors were reported in that test. Buff application,
refresh, expiry, announcements, and random-state equivalence were verified by the
automated suite; no dedicated burning/poison visual scenario was exercised in this pass.
Playwright's shared profile was occupied, so this pass used the in-app browser.

Step 3 verification on 2026-09-05: all 27 port simulation checks, type checking,
and the production build passed. MWG's 12 new simulation tests, type checking,
library build, and dungeon example build passed. Importing the built simulation
subpath and running a scenario in Node also passed without browser globals.
The full MWG suite reported 839 passes and one failure in the separately edited
`tests/button-skin.test.ts` label-stroke assertion. Those UI changes were left intact.
Visual verification of this step remains incomplete: the browser URL policy blocked
the local-file preview. Earlier visual checks above apply to their respective steps.
The simplification pass removed the duplicate scheduling loops from both consumers;
game effects and presentation remain behind explicit callbacks.

Step 4 verification on 2026-09-05: all 31 simulation checks, TypeScript checking,
and the production build passed. The build required access outside the filesystem
sandbox to load its configuration and linked dependencies. The existing large-bundle
warning remains. Review confirmed the old effect ordering and live scene reads are
preserved. Visual verification remains outstanding after the earlier browser policy
block; these automated results do not substitute for a gameplay check.

Step 5 verification on 2026-09-05: all 34 simulation checks passed. Type checking
and the production build passed after correcting the scene query binding to use its
actual nullable return type. The existing bundle-size warning remains. Review checked
the retained movement-effect order and lazy query boundaries. Visual gameplay
verification remains outstanding following the earlier browser policy block.

## Step 12 - the runtime shares the scene's stream and queue (mwg 0.25.0)

Steps 10-11 left the runtime's `Generator` and `Scheduler` inert and reached the live stream
through a numeric handle to `simulationRandom`, clearing the journal after every dispatch. With
mwg 0.25.0 that is replaced (`adapters/simulationStreams.ts`, `adapters/gameSimulation.ts`):

- The facade is rebuilt around `Random.active()` (and the scene scheduler bound by
  `SceneSimulationAdapter`), so rule draws and scene draws are one sequence.
- A command carries `randomId: 0` for that ambient stream - plain data, journal-replayable - and a
  `core.createHandles()` lease for any other `SimulationRandom` (scripted verifier sources).
- `hero-turn`/`monster-turn` report their cost but charge `cost: null`: the turn loop already
  spends on the now-shared scheduler, and a second spend would double every turn.
- The production facade is `journal: null`; `createSimulationRuntime` builds a recording one, and
  `verifySimulationStreams.mjs` replays a journal of ambient random commands with
  `validateSimulationReplay`.

World and effects callbacks stay numeric maps: they are live closures, not data.

## Step 13 - draws that wait on scene reads (R124 bucket 1: cursed wand)

`CursedWand.cursedZap()`'s decision draws are the `cursed-wand-roll` command (`simulation/cursedRolls.ts`, the fortieth
type): the tier roll, each tier's `randomValidEffect` loop (`do pick while (!valid())`), the coins, the area/cone catalogs,
the curse slot and the disguise class. The loop has to draw interleaved with the scene's live read of creatures and the
level, so the read is passed in as a `Handles`-leased `valid(effect)` predicate that never draws; the command's draw
order is the old inline order. `verifySimulationStreams` compares results and consumed random words with the old inline
loops over eight seeds. A command with a leased predicate is not journal-replayable (like the movement and trap worlds).
