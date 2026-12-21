# Closed points (history)

Everything closed lives here, and **only** closed points: closed sections of the old `ROADMAP.md`, the backlog progress
logs, the roadmap history as it stood on 2026-09-26, and register items closed since (see "Closed open-coverage items").
`ROADMAP.md` and `BACKLOG.md` hold open points only; the per-mechanic Ported/Simplified/Divergence record is
`PORT_COVERAGE.md` + `coverage/`. Move things here with `node tools/close-roadmap-section.mjs` (see its header); a section
moves only when every checkbox in it is `- [x]`.

## Closed open-coverage items (extracted from ROADMAP.md)

- [x] **R013** _(Fixed-seed Java-vs-port fixture coverage remains incomplete.)_ The stale broad claim that parity fixtures are simply "open" is corrected: `tools/parity/README.md` now documents fixed-seed Java comparisons for combat, mob stats/loot chances, loot, quests, level generation, rewards and boss damage/phase seams. **Still open:** broaden those fixtures to gameplay paths outside the current harnesses, especially end-to-end action/actor turns, inventory/equipment, status effects and UI/presentation; each harness currently compares a bounded mechanic seam and documents omitted integration or visuals. **Progress 2026-10-06:** new `brute` stage - the real `Brute/ArmoredBrute.triggerEnrage()` plus `BruteRage/ArmoredRage.act()` decay loops (normal + ascended) vs `bruteRevival`/`bruteRageDrain`/the armored 3-tick gate; deterministic with no RNG draws, so no seed is needed; the heal-detach case is reported as a stated residual rather than gated. **Progress 2026-10-06:** new `dot` stage - the real `Burning/Poison/Bleeding.act()` loops (zero-armor dummy, fixed seeds) vs `advanceBuffs`; every per-tick figure plus the detach tick matches across 8 cases (16 trace checks green, `tools/parityDotTrace.ts`). The hero item-burn and Bleeding-splash presentation branches stay reported-but-ungated reductions. **Progress 2026-10-07:** new `herogear` stage - the inventory/equipment seam's formula extremes, complementing the broad per-class `gear` stage: Java's real `STRReq` grid (one plain weapon per tier 1-5, the Greataxe/Pickaxe overrides, MissileWeapon's -1, every armor tier; levels 0-14; mastery on/off), every armor tier's `DRMin/DRMax` under each augment (the EVASION `lvl > max` collapse included) and the encumbrance powers (`1.5^enc`/`1.2^enc`/`2*enc`), 624 cases vs the port's pure seams (`strReq.ts`, `armorReductionRange`, the `coreSpawnTiles` augmented formula), all green with integers exact and the two pow doubles within 1e-9 (`tools/parity/run-parity.mjs --stage herogear`).

  - [x] **R058a** _(Generalise the single-branch boolean)_ Replace `miningBranchActive` with a branch descriptor (`kind: 'mine' | 'vault'`, branch id, depth) in `coreSpawnTiles`, `actorTurnsHazards`, `deathSaveRefresh`, `environmentFireTraps`, `armorAbilityUse`, `beacon`, `transmutation`; behaviour-preserving, pinned by the existing mine verifiers. **Done 2026-10-05:** `src/branches.ts` + `DungeonScene.branch`; "any branch" sites read `inBranch`, mine-only rules keep the derived `miningBranchActive`; see the `PORT_COVERAGE` architecture row.
  - [x] **R058b** _(AmbitiousImpRoom + Imp.Quest.spawn() room insertion)_ City special room 9x9 with the Imp inside, `QuestEntrance`/`EntranceBarrier` custom tiles, `BRANCH_EXIT` at the centre; retire the `maybeSpawnImp()` fallback placement (closes the open B3 RNG-order note on the Imp row). **Done 2026-10-05:** `spdLevelGen/imp.ts` + `rooms/special/ambitiousImpRoom.ts`, `maybeSpawnImp()` removed, `city_quest.png` added, `tools/verifyImpRoom.ts` (`test:imp`); the centre exit refused with `entrance_blocked` until R058c landed (now the Developer Message window).
  - [x] **R058c** _(Entry flow: CityLevel upcoming-quest window, EscapeCrystal; `LostInventory` is not part of the flow)_ Stash/restore the inventory, pause hunger and regeneration (`Hunger.java:70`, `Regeneration.java:118`), `Actor` no-respawn rule, `EscapeCrystal` return teleport. **Done 2026-10-05:** `src/scenes/dungeon/vaultBranch.ts` (window, stash/restore of the belongings, crystal return trip), hunger/regeneration/respawner switched off in the vault, `escapeCrystal` item rows, `tools/browserVault.mjs` live round trip in Chrome and Firefox. Correction of the row text: `LostInventory` is the Ankh-resurrection debuff and is not used by the vault flow in `v3.3.8`; see the `PORT_COVERAGE` row.
  - [x] **R058d** _(GridBuilder + VaultLevel + VaultEntranceRoom/VaultFinalRoom + simple rooms)_ Level generation on the branch-1 seed stream, `VaultLevel.build()`'s ten `randomUsingDefaults` items (uncursed, `levelKnown`), `createMobs()`/`createItems()` overrides, `HighGrass` no-loot rule. **Done 2026-10-05:** `GridBuilder` + `VaultLevel` generation, `tools/verifyVaultLevel.ts` (`test:vault`).
  - [x] **R058e** _(Mobs and hazards)_ `VaultRat`/`VaultMob` AI (investigating state, blind-behind wandering), `VaultSentry` + `VaultLaser` `ConeAOE` scans (needs a port `ConeAOE` visual), `VaultFlameTraps` blob + `VaultLevel.VaultFlameTrap`. **Done 2026-10-06:** `src/scenes/dungeon/vaultActors.ts` (sentries, lasers, `VaultRat` AI, flame blob, overlay), monster rows, live in `tools/browserVault.mjs`; see the `PORT_COVERAGE` monsters row.
  - [x] **R058f** _(Remaining vault rooms and treasure rooms)_ Circle, Cross, Quadrants, Ring(s), EnemyCenter, SimpleEnemyTreasure, AlternatingTraps, Lasers, Long, and the `treasure/*` set (Bookcase, FlamePath, LaserTreasure, ManyScans, Multiple/SingleEnemyTreasure); then replace the "vault branch stays fully absent" guard in `verifySimulation.mjs` with real verifiers. **Done 2026-10-05:** 19 painters in `src/spdLevelGen/rooms/quest/vault/`; the "vault stays absent" guard in `verifySimulation.mjs` is replaced by a "vault actors are ported" check (2026-10-06).

- [x] **R162** _(Focused browser evidence owed by the R051/R059/R067 implementation closures; T160 reconciliation 2026-10-09)_ **Done 2026-10-09 (claude):** read in the built game (Chrome, default viewport) via `tools/scratch/r162-evidence.mjs` and `r162-talent.mjs`, sheets in `tools/scratch/r162/`. SnipersMark: the contextual button reads `tir instinctif` (NONE), `volée de flèches` (SPEED) and `tir de précision` (DAMAGE) for the matching `bowAugment`, and each shot lands damage numbers on the target (one number, two arrows' numbers, one large number; `sniper-sheet.png`). Necromancer and Spectral summoning: the telegraph turn pours bone dust at the stored summoning cell before anything stands there, the next turn the NecroSkeleton appears with its burst (`necro-sheet.png`; the Spectral shot also shows the previous test's skeleton still being cleared). Talent upgrade: spending a point bursts yellow STAR particles around the upgraded tile and fills its rank pip at 90 ms, gone by 250 ms (`burst-sheet.png`); the badge-qualified shuffle icon alpha sampled 0.46 / 0.04 / 0.49 / 0.26 over one second, i.e. it pulses (`talent-window.png` shows the icon). **Not covered:** the `levelup` audio cue at 0.7 volume / 1.2 pitch was not heard (the call is in the code path, not inspected by ear), so the audio half stays NLV. While reading the screenshots: the talent info window prints the `_..._` highlight markup as `..` pairs (`..+1.. Manger de la nourriture soigne le Guerrier de ..4 PV..`), a separate text defect not fixed here.

- [x] **R163** _(Port-original accessibility, opened and closed 2026-10-09)_ Honour the reduced-motion preference. `mwg`'s own `Camera.shake`, `Particles` and `ScreenEffects` already obey `core.reducedMotion()` (so `PixelScene.shake` and the particle bursts needed nothing), but the port's hand-rolled motion did not. **Done 2026-10-09:** the full-screen flash (`screenFlash`, `dungeonScene.ts`) is dropped outright under reduced motion (also a photosensitivity guard); the Alert/Lost and Sleep emote pulses (`ui/characterEffects.ts`) stay at rest size; the title flame's two spinning layers (`ui/titleFlame.ts`) hold still; and the floating-text rise (`showStatus`) is 0, the number and its fade being the feedback. Left as is on purpose: the 50 ms creature hit flash (`flashCreature`, `meaningful` state feedback, below any flash-rate threshold) and the talent-upgrade burst particles. Verified in the built game with `prefers-reduced-motion` stubbed on and off (flash dropped after one frame vs still running); the emote pulse, title spin and floater rise are conditionals checked by `tsc` only, **NLV**. Row: `rows-ui-visual-audio-and-i18n.md`.

`tools/roadmapProgress.js` counts the `- [x]` boxes in this file as progress against the open boxes of `ROADMAP.md` and
`BACKLOG.md`. Sections were moved here on 2026-09-14, 09-15, 09-16, 09-18, 09-23, 09-24 and 09-26.

## Release baseline tracking (informational, not an open implementation item)

- [x] **Shattered Pixel Dungeon v4.0.0 released 2026-09-09.** The upstream release is
      recorded as a future compatibility baseline; once MWG Pixel Dungeon itself is stable,
      we will audit and implement the changes introduced by SPD v4.0.0. This is deliberately
      not an open checkbox in the current parity work, whose source baseline remains the
      version documented by each `PORT_COVERAGE.md` row. See the
      [official v4.0.0 release](https://github.com/00-Evan/shattered-pixel-dungeon/releases/tag/v4.0.0),
      which describes the update as including a major new quest, new art, six enchantments,
      and additional adjustments.

## 10. Close the browser-verification debt

Several already-implemented sections in `PORT_COVERAGE.md` are documented as
formula-correct but never actually seen rendering, because the Chrome
extension was disconnected during the session that built them. Per this
project's `CLAUDE.md` ("type-checking and a successful build are not evidence
the feature actually looks/behaves right in-game"), these need a real
browser pass before they can be treated as done rather than merely built:

- [x] Visually confirm non-English locale rendering (font coverage for
      non-Latin scripts in particular - a CJK locale is the one most likely
      to show tofu from a missing glyph; the i18n check only proves keys
      resolve and interpolate, not that text fits its widget or that a font
      covers a script). **Confirmed live, 2026-09-09**: switched to Chinese
      (`zh`) and Korean (`ko`) via `localStorage`'s `spd-on-mwg.language` key
      and screenshotted the title screen, class-select, in-game HUD/log, the
      inventory panel, and the talent panel (zoomed 3x on the smallest text)
      - every translated string rendered with complete, correctly-formed
      glyphs in both scripts, no tofu/missing-glyph boxes anywhere, no
      console errors. Untranslated strings (e.g. "Bag", "Talents") fall back
      to English as expected - a translation-completeness gap tracked
      separately under section 8's "Translate the port's own strings"
      bullet, not a font-coverage issue, which is what this item asked about.
      **Re-confirmed across all 19 locales, 2026-09-12, and the gap it pointed at is now
      closed**: section 8's port-string translation is complete, and the same pass that added
      those seven catalogues re-ran the font-coverage check for every locale (not just zh/ko),
      found no tofu, and verified the two screens differ pixel-wise from English in each. The
      harness is committed as `tools/scratch/browser-locales.mjs` with its codepoint data in
      `locale-probe.json`, so the next locale change has a one-command check rather than a
      from-scratch script; screenshots from this pass are in
      `_browsercheck/mwgpd_shots_2026-09-12-locales-all/`. Two probe bugs were found and fixed by
      running it - see `PORT_COVERAGE.md`'s locales section for the U+200B/U+0301 details - and
      the probe was itself negative-tested with uncovered codepoints so that "no tofu" is not a
      vacuous claim.
- [x] Re-confirm the UI/presentation section's widgets in a live session
      (status pane, bars, floating text, compass, coloured log, boss health
      bar, badge banner, inventory panel) now that a browser is available
      again. Status pane/HP bar/depth badge, coloured log (orange/yellow/
      white/green all observed), boss health bar+chrome+25%-bleed tint, the
      compass (correctly gated on `hasStairs`, correctly oriented), and the
      inventory panel (a clean icon grid with quantity badges, not the old
      degenerate unbounded text-row layout) are all confirmed live via
      screenshots. Floating damage numbers and the badge-banner pop-in
      couldn't be caught mid-animation (their round-trip-vs-lifetime timing
      lost the race against this tooling's screenshot latency), but their
      triggering logic was confirmed correct via the log line each produces -
      a tooling limitation, not a finding of anything wrong. See
      `PORT_COVERAGE.md`'s UI verification section.
- [x] **Resolved (was: unresolved race theory, now a proven reachable-through-normal-play
      crash with a fix)**: the `TypeError: Cannot read properties of undefined (reading
      'frame')` from `spawnMonster` was re-root-caused by reading the crash site instead of
      the timing evidence - `.frame` is read off `MONSTERS[kind]`, so an undefined `def`
      means an unknown mob *kind*, not an unloaded sprite. Three painter markers reach the
      live bridge with no catalogue entry: `alchemyBlob` (LaboratoryRoom's `Blob.seed(pot,
      Alchemy)`), `eternalFire` (MagicalFireRoom's `Blob.seed(cell, EternalFire)`), and
      `sentry` (SentryRoom's real beam turret). Any floor containing those rooms crashed on
      entry - which also explains the flakiness (only some seeds/floors contain them), with
      no asset race involved at all. Fixed three ways: both blob markers are filtered at the
      bridge (the pot stays inert scenery; the eternal-fire wall stays unported for now -
      **correction, 2026-09-09 MWG-utilization audit: the "needs a non-diffusing fire
      primitive" premise is stale**, `Roguelike.Blob.spread(passable, 0, 1)` (0% shared to
      neighbours, 100% kept - already exported by the installed `mwg` and already the same
      `Blob` class this port's `fire`/`toxicGas`/etc. blobs use) is exactly a static,
      non-spreading, non-decaying blob; porting `eternalFire` through it is now a real,
      actionable follow-up, not blocked on any missing engine capability), the sentry is
      fully ported (own `red_sentry.png` art, `20+depth*2` accuracy, infinite evasion,
      immobile charge-and-fire beam for the real `2+depth/2..4+depth` armor-bypassing damage,
      sees through invisibility), and `spawnPortedMobs` refuses any future unknown kind with a
      log line instead of crashing. See `PORT_COVERAGE.md`'s new sentry row. **Live browser
      confirmation done 2026-09-09** (`chrome-devtools-mcp`, `claude-in-chrome` unavailable
      this session): spawned a `sentry` mid-run via `window.__MWG__.currentScene.spawnMonster`
      - no crash, the real `red_sentry.png` art rendered on screen after a `refresh()`.
- [x] **Live pass on the in-progress 2026-09-11 workstream (done 2026-09-11, without either
      named browser tool).** Neither `Codex-in-chrome` nor `chrome-devtools-mcp` was connected
      this session, so the check ran through the globally installed `playwright` driving the
      full Chromium build over `file://` - the built `dist/index.html` is deliberately
      server-free, so no port was needed. The scripts live outside this repo, in the usual
      `_browsercheck/` directory (`mwgpd_browser_smoke.mjs`, `mwgpd_browser_play.mjs`,
      `mwgpd_browser_ui.mjs`, `mwgpd_browser_probe.mjs`, screenshots in
      `mwgpd_shots_2026-09-11/`), so nothing untracked was left in `tools/scratch/`. Confirmed
      with screenshots and zero page/console errors: the title
      screen; the class-select screen (names and the locked hint now fully translated - see the
      two fixes below); hero creation; the depth-1 sewer floor with HUD, action bar and a
      French log; the three-tab journal; the inventory with its four translated filter tabs; and
      the alchemy recipe picker (`Choisissez une recette (20)` listing `bombe de feu`, `leurre`,
      `bombe d'engrais` - the authored MWL outputs now resolving through SPD's real keys).
      **Two real bugs were found only by doing this**, neither catchable by `tsc`, the build or
      the suites: (1) `CLASSES[id].nameKey` was an invented key for five of six classes, so
      class select rendered the raw string `Port.name.rogue` - the class keys now use SPD's
      `actors.hero.heroclass.*`, the unlock hints moved from English literals into the port
      catalog, and `tools/i18nCheck.ts` now checks `CLASSES`/`CLASS_UNLOCK_HINT` so it cannot
      recur; (2) closing the journal left `journalWindow` pointing at a spent `mwg/ui` `Window`,
      so the next `positionInterface` threw `Cannot set properties of null (setting 'x')` and
      broke the inventory panel that calls it - `closeJournal` now drops the reference. Details
      in `PORT_COVERAGE.md`'s i18n bullet.

## 0. Move authored game data into MWL resources (closed 2026-09-15)

Moved here from `ROADMAP.md` with all 18 checkboxes checked: the last five closed in one
pass (item catalogue, actor/combat resources, scenario resources, message migration, fire
model - see `PORT_COVERAGE.md` for the per-bullet audit notes, real bugs fixed, and deliberate
divergences recorded along the way). Original body follows unchanged:

Follow MWG's `examples/mwl-content` layout. The `.mwl` files are the source of truth for
authored data; TypeScript supplies the engine, presentation, and explicit executable hooks.
Do not add new authored content as object literals or scattered constants in the game code.

- [x] Create `src/content/` as the canonical resource tree, using one or more `.mwl` files
      per domain and stable path ordering for deterministic builds.
- [x] Compile the resource tree before TypeScript and import generated `src/generated/` data;
      the browser must not parse MWL at runtime. The first catalogue contains all twelve rings
      and the adventure turn clock (`content/rings.mwl`).
- [x] Add the complete item catalogue: weapons, missiles, armor, wands, rings, artifacts,
      potions, scrolls, seeds, runestones, bombs, alchemy ingredients, and crafting inputs.
      Weapons, armor, wands, and rings are now authored in `src/content/items.mwl` and
      `src/content/rings.mwl`; the ten artifact definitions are now authored in
      `src/content/artifacts.mwl`. The TypeScript side of this split now lives under
      `src/items/` (renamed from the flat `src/items.ts`/`itemKinds.ts`/etc. this row used to
      cite): `src/items/catalog.ts` reads weapons/armor/wands/rings back out of the compiled
      MWL tables, `src/items/alchemy.ts`, `consumables.ts`, `missiles.ts`, `bombs.ts`/
      `bombEffects.ts`, `stones.ts`, `wands.ts`/`wandEffects.ts`, `potionEffects.ts`, and
      `scrollEffects.ts` hold the executable behavior. Alchemy energy/recipes and portable
      food recipes are authored in `src/content/alchemy.mwl` and resolved through the MWG
      crafting transaction (`alchemy.ts`'s `craftAlchemy`); the stored energy pool and pot UI
      are live too - `dungeonScene.ts`'s `alchemyEnergy` is a real persisted run pool (saved/
      migrated with the run), `openAlchemyRecipes` gates every recipe on its MWL `energyCost`
      and deducts it, the picker title shows the pool, and `useAlchemize` scraps a carried
      consumable into its `energyVal()` (identifying it, spending no turn, like Java's
      `energize()`). The old "no stored pool" sentence this paragraph carried was stale - the
      whole loop exists; what stays simplified is only the window shape (single recipe picker,
      not Java's free-form pot - see `PORT_COVERAGE.md`'s alchemy row).
      **2026-09-14: catalysts and several exotic recipes are now ported**, closing most of what
      this row used to call open: `craftAlchemicalCatalyst`/`craftArcaneCatalyst`
      (`AlchemicalCatalyst.Recipe`/`ArcaneCatalyst.Recipe` - a regular potion/scroll plus a
      concrete seed or runestone, Java's zero/one energy cost by secondary ingredient, and
      `randomAlchemicalPotion`/`randomArcaneScroll` reproducing Java's weighted regular-class
      pools), `craftScrollToStone`
      (`Scroll.ScrollToStone`, any of the twelve eligible regular scrolls to its matching
      runestone pair), `craftPotionSeed` (`Potion.SeedToPotion.brew()`, three carried seed units
      to a regular potion with Java's 1/4 and 1/2 random-result chances for two/three distinct
      seeds), and `craftAlchemize` (`Alchemize.Recipe`, any seed plus any runestone). See
      `PORT_COVERAGE.md`'s dedicated rows for each. Exotic/unidentified-class ingredients remain
      outside the port's item model, and the multi-ingredient alchemy window is still a single
      recipe picker rather than Java's free-form pot. The ten specialty
      bomb payloads (frost/fire/shrapnel/flashbang/shock/regrowth/arcane/woolly/holy/
      noisemaker) are now implemented in `bombs.ts`/`bombEffects.ts` - no longer open, as an
      earlier revision of this row claimed. Potion and scroll generator decks are now in
      `src/content/decks.mwl`.
      The runestone generator deck is now in `src/content/runestones.mwl`. Keep Java formulas and
      executable effects in explicit game hooks, referenced by MWL. The five missile generator
      decks are now in `src/content/missiles.mwl`, and the five weapon-tier generator decks are
      in `src/content/weapon-decks.mwl`; `src/items/missiles.ts` now implements Java's real
      `MissileWeapon.UpgradedSetTracker` pickup/merge/upgrade rule (verified in
      `tools/verifyItemWorkflows.mjs`) - concrete class-ammo specialty effects beyond that
      pickup/upgrade rule remain open.
      The fifteen generated missile classes now also have MWL item definitions with tier and
      base damage metadata, and generated loot preserves those identities through the inventory
      boundary.
      **2026-09-13:** the three starting thrown weapons now declare their source class and
      per-level damage increments in `missiles.mwl`; the special-action adapter reads the MWL
      missile definition rather than maintaining a Rogue-specific damage branch.
      Floor-tier, affix-pool, and Ghost-reward generator tables are also authored in
      `src/content/generator-tables.mwl` and `src/content/generator-rules.mwl`.
      Wand, ring, artifact, and food generator decks are authored in
      `src/content/generator-decks.mwl`; `src/items/generator.ts` and `generatedItems.ts` now
      implement substantial concrete generation/materialization logic (tier assignment, affix
      rolls, id/appearance mapping) on top of those decks - remaining generator metadata gaps are
      narrower than "still open" implied. The 48 generated potion, scroll, seed, and runestone item
      identities, plus food and bomb identities, are now authored in `src/content/consumables.mwl`
      and feed the runtime item-name map.
      **2026-09-13:** moved the remaining per-item `value()` metadata used by shops out of
      `src/items/shopPricing.ts` and into the typed `itemUnitValues` table in
      `src/content/shop-rules.mwl`; the TypeScript adapter now owns only Java's conditional
      value cases and shop-price formulas.
      **2026-09-13:** ring display-name keys are now authored directly by `rings.mwl`; the
      duplicate `RING_NAME_KEYS` table was removed from `src/items/catalog.ts`.
      Wand executable categories are now derived from the MWL `wandDefinitions` table instead
      of repeating the catalogue list in `src/items/wands.ts`.
      The specialty-bomb category is likewise authored in `src/content/item-rules.mwl` and
      consumed by `src/items/itemKinds.ts`.
      Item atlas frame coordinates are now authored in the MWL `itemFrames` table; TS keeps
      only the ground-kind coverage check and renderer integration.
      Inventory-only item frame variants are authored in the companion `itemSpecificFrames`
      table rather than in the UI projection.
      Basic food hunger/healing values are authored in the MWL `consumableStats` table; talent
      reactions and dynamic effects remain in `src/items/consumables.ts`.
      The Potion of Strength's base `+1` strength modifier, potion gas/fire volumes, and artifact
      starting-charge formulas are authored in the MWL `itemEffectValues` table; applying them
      and the resulting scene/state updates remain TS.
      Ring Java-class-to-port-id aliases are authored in the MWL `ringClassAliases` table rather
      than reconstructed independently at generation and source-item adaptation call sites.
      Wand target-range and charge-cost scalars are authored in `wands.mwl`; TypeScript retains
      the closed calculations and effect dispatch.
      Ring and wand display-name keys are now read from their MWL definitions instead of copied
      in the i18n adapter.
      The waterskin capacity is authored in the MWL `itemLimits` table.
      Potion, scroll, seed, and runestone Java-class-to-port-id aliases are now authored in
      `src/content/consumable-aliases.mwl` and consumed by generation, transmutation, and
      source-item adaptation.
      The shared weapon-damage and armor-reduction formulas are now authored in the MWL
      `equipmentStatRules` table; TypeScript retains the closed formula evaluator and runtime
      challenge/talent modifiers.
      **2026-09-13:** closed a real duplication this row's own principle (MWL as source of truth)
      was not yet following: `src/items/ringModifiers.ts`'s ring multiplier table used to hand-type
      the same exponents `rings.mwl` already authors (`multiply=1.3^level` etc.), in up to three
      places per ring; it now parses them from the compiled MWL data, and a permanent check
      (`tools/verifyItemWorkflows.mjs`) pins the result to the pre-refactor values. The parser
      caught a real, previously-unnoticed mismatch while doing this: `ringHaste`'s authored
      `apply_to` is `haste`, not `speed` (this port's own internal stat name for the same ring) -
      see `ringModifiers.ts`'s own comment. The same pass found `src/items/catalog.ts`'s MWL-sourced
      `WEAPONS`/`ARMOR` had zero consumers anywhere in `src/`, while `itemKinds.ts` and
      `generatedItems.ts` each independently hand-typed the same 31 weapon + 5 armor
      class-to-tier assignments (three copies total, now one, read through `catalog.ts`'s new
      `WEAPON_TIER_BY_CLASS`/`ARMOR_TIER_BY_CLASS`). **`src/items/artifacts.ts`/`artifacts.mwl`
      turned out to need more than reconciling: six of the ten previously-authored "artifacts"
      (`ArmbandsOfHerculaneum`, `CapstoneOfExecution`, `DemonslayerArmor`, `PickaxeOfMining`,
      `MysteriousLocket`, `SandalsOfTime`) are not real Shattered Pixel Dungeon content at all -
      zero matches in the real 13-class artifact roster or the complete generated message
      catalogue (checked directly, tag `v3.3.8`), and a seventh (`artifact_chronometer`) was a
      confused, typo-keyed duplicate of the real Timekeeper's Hourglass. Fetching the real
      `CloakOfShadows.java`/`TimekeepersHourglass.java` also confirmed the authored
      `base_charge`/`max_charge`/`recharge_rate` numbers for the two genuinely-implemented
      artifacts were fabricated, not simplified - Java's real charge cap is level-scaling
      (`min(level+3,10)`, `5+level()`) with a dynamic per-turn regen curve, a shape no flat
      recharge-rate field can represent, and the port's own live TS logic already matches Java
      exactly. Rewrote `artifacts.mwl` to the three genuine entries (`cloak`/`hourglass`,
      real+implemented; `chalice`, real+unimplemented placeholder), dropped the charge fields from
      `ArtifactDef` entirely, and wired `ARTIFACTS` into `i18n/spdKeys.ts`'s `ITEM_KEYS` - which
      fixed a real, separate, live bug found in the same pass: an identified or unidentified
      cloak/hourglass rendered as the bare id text ("cloak"/"hourglass") instead of a translated
      name, since neither id had ever had an `ITEM_KEYS` entry. Browser-verified live: a granted
      cloak now displays "cape des ombres" and a granted hourglass "sablier de gardien du temps"
       (French), matching the real catalogue. Full detail in `PORT_COVERAGE.md`'s artifacts rows.
       **Closed 2026-09-15:** every catalogue named in this bullet's title now has its authored MWL
       home (weapons/missiles/armor/wands/rings/artifacts/potions/scrolls/seeds/runestones/bombs/
       ingredients/inputs) with executable behavior in `src/items/` hooks, the generator decks and
       shop values pinned to Java by `tools/verifyItemWorkflows.mjs`, and the alchemy pool/UI loop
       above. The three things this bullet used to call open are owned elsewhere by design, not
       dropped: exotic/unidentified-class ingredients need new item classes first (section 1's
       item-system completion), the free-form ingredient window is a stated UI simplification
       (`PORT_COVERAGE.md`'s alchemy row), and class-ammo specialty effects wait on the
       wield-any-missile architecture (section 1's missile bullet, which says so explicitly).
- [x] Add actor and combat resources: hero classes, stats, talents, buffs, enchantments,
      glyphs, curses, monster definitions, resistances, drops, and monster AI profiles.
      Hero class kits are now authored in `src/content/classes.mwl` and adapted by `classes.ts`,
      and the complete base monster-stat catalogue is now authored in `src/content/monsters.mwl`
      and adapted by `monsters.ts`. **2026-09-13:** the remaining depth-scaled Mimic,
      Piranha, Bee, Statue, Armored Statue, and Sentry formulas are now authored in
      `src/content/actor-rules.mwl` and evaluated by `monsters.ts`; talents, buffs, resistances, drops, AI profiles, and the
      remaining actor metadata still need the same treatment. The current monster loot table is
      now authored in `src/content/loot-rules.mwl`; Java-specific drop behavior still needs
      further parity work. Its limited-drop decay parameters are also authored there, while the
      Java formulas remain explicit hooks in `monsters.ts`. Actor classification flags are now
      authored in `src/content/actor-rules.mwl`; special-turn AI profile assignments are now
      authored there too, while detailed AI behavior and special abilities remain open. Talent
      tree membership/order is now authored in `src/content/talent-rules.mwl`; talent formulas
      and remaining Java-specific abilities remain open. Buff duration metadata is now authored
      in `src/content/buff-rules.mwl`; buff behavior remains executable in the simulation layer.
      **Flagged 2026-09-12 as four durations shorter than Java's with nothing recorded saying why;
      resolved the same day by auditing every application site of each, and the answer was that
      Java has no single duration to match.** `burning` is 3 where `Burning.DURATION` is 8,
      `cripple` 4 against 10, `paralysis` 3 against 10 and `roots` 3 against 5 - but the class
      constant is Java's default at only 17/22, 7/24, 5/25 and 2/11 of the sites that apply each
      buff; the rest pass their own literal (1f to 30f) or a formula. The port's three smaller
      values each turn out to equal a *real* Java site (`cripple` 4 = `WandOfFireblast`'s
      2-charge zap and `RustedFist`'s, `paralysis` 3 = `DM300`'s rockfall, `roots` 3 = the Soiled
      fist's zap) - see `PORT_COVERAGE.md`'s `BUFF_DURATION` row for the full per-site table.
      (`burning` has since moved to Java's own 8; `poison` (6) and `bleeding` (0) have no Java
      `DURATION` constant to compare against, so they remain this port's own convention, as does
      the wayward 10, which does match `Wayward.WaywardBuff`'s own `DURATION`.) The whole table
      is now pinned by `test:items` - see the 2026-09-15 parity note in the validation bullet.
      Badge counters, thresholds, descriptions, and icon indices are now authored in
      `src/content/badges.mwl`; achievement persistence and UI remain runtime adapters.
      Hero level-cap and experience-curve parameters are authored in
      `src/content/progression-rules.mwl`; the arithmetic remains an executable hook.
      **2026-09-13:** the shared Hero starting HP, strength, attack skill, defense skill,
      base evasion, and gold are now authored in `actor-rules.mwl`; scene initialization and
      save migration consume that row. Hero-level stat growth and equipment/talent modifiers
      remain executable runtime behavior. **2026-09-13:** the Java level-up increments
      (`+5` max HP, `+1` attack skill, `+1` defense skill) are now authored in the companion
      `heroLevelGrowth` table; the scene still applies them once per gained level.
      Weapon enchantments, armor glyphs, and Unstable's delegate list are now authored in
      `src/content/affix-rules.mwl` and adapted to `mwg/actors` affix tables by
      `itemAffixes.ts`; the per-id proc behavior stays in `main.ts`. The three
      `Char.isImmune` status lists (Brimstone/Frost/AntiMagic) are authored in
      `src/content/resistance-rules.mwl`, emitted as `simulation/mwlStatusImmunities.ts`, and
      consumed by `combat.ts`'s `addBuff`.
      **Correction, 2026-09-14:** the trailing "Stat blocks still need the same treatment" this
      row used to end on was stale - the shared Hero stat block (starting HP/strength/attack
      skill/defense skill/evasion/gold, and the level-up increments) was already authored in
      `actor-rules.mwl`'s own row and its `heroLevelGrowth` companion table by the 2026-09-13 note
      two paragraphs up; this trailing sentence just never got removed when that landed. Also
      removed `monsters.ts`'s dead `LEGACY_LIMITED_DROP_DECAY` object literal while auditing this
      row - it hand-duplicated the same ten Java `lootChance()` decay formulas the authored
      `limitedDropDecay` table already covers, with no reader left anywhere in the codebase; its
      Java-citation comments now live on the real `MWL_LIMITED_DROP_DECAY`/`LIMITED_DROP_DECAY`
      instead of a second, unused copy.
      **Correction, 2026-09-14 (2):** the "talent formulas... remain open" clause a few words
       above was itself miscalibrated against this section's own stated design. Section 0's own
       intro says MWL is for authored *data*, with formulas staying "explicit executable hooks" in
       TypeScript - the same split every already-closed row here follows (e.g. the equipment stat
       rules and buff durations above keep their formula evaluators in TS on purpose). Talent
       formulas being TypeScript is that same correct end-state, not a gap; the real, extensively
       audited talent-effect work is section 6's, not this one's.
       **Closed 2026-09-15:** the "per-monster elemental resistance/immunity" remainder is now
       authored data, not open work - `resistance-rules.mwl`'s `monsterStatusImmunities` table
       names the port buff ids Java refuses per kind (INORGANIC/STATIC/ACIDIC/FIERY sets plus the
       Succubus/Tengu/Piranha/DM300-adjacent instance lists, 23 rows checked against `Char.java`
       and every mob file at v3.3.8 with `extends` chains resolved), emitted as
       `simulation/mwlMonsterImmunities.ts` with monster/subtype/buff validation, and enforced at
       the shared `addBuff` boundary plus the toxic-gas and confusion-gas sites (the three
       direct-write bypasses now route through the same gate). The 50% damage-source resistances
       are section 7's damage model, with this table's PORT_COVERAGE.md row as its input - same
       split as every closed row here. Detailed monster AI behavior/special abilities beyond the
       authored profile assignments are section 5's implementation work by the same logic (this
       bullet authors the profiles and the hook manifest, both done); nothing in this bullet's
       title - classes, stats, talents, buffs, enchantments, glyphs, curses, definitions,
       resistances, drops, AI profiles - lacks its authored MWL home anymore.
- [x] Add dungeon resources: terrain and visual asset references, room templates, floor/depth
      tables, traps, plants, special rooms, NPCs, quests, boss phases, and branch transitions.
      **Closed, 2026-09-14**, after the plant/branch corrections just above: every named
      sub-topic now has an authored MWL home - terrain/traps/special-room weights in
      `room-rules.mwl`/`dungeon-rules.mwl`, plant identities in `consumable-aliases.mwl`, NPCs
      (`ghost`/`wandmaker`/`blacksmith`/`imp`) and all five bosses (`goo`/`tengu`/`dm300`/`king`/
      `yog`+`yogFist`) as monster rows in `monsters.mwl`, quests in `scenario-rules.mwl`'s
      `questDefinitions`/`scenarioQuests`, and branch/boss-phase transitions in the same file's
      `bossTransitions` plus `genericDungeon.ts`'s now-deduplicated region tables. "Room
      templates" means SPD's own procedural room-class weights, not hand-drawn ASCII layouts -
      SPD itself has no such templates to port. What remains for these topics from here on is
      gameplay logic/fidelity (special-room consequences, boss AI/phases, NPC dialogue
      correctness), which is section 2-5's job, not this section's authored-resource one.
      Sewer trap class order and weights are now authored in `src/content/dungeon-rules.mwl`;
      the standard monster roster is now authored in `src/content/dungeon-rosters.mwl`; terrain,
      and standard-room weight rows are now authored in `src/content/room-rules.mwl`.
      **Correction, 2026-09-14 (branch transitions):** this row's own "branch resources remain
      open" claim was also largely stale - the region sequence and its boss-floor transitions
      were already authored (`bossTransitions`/`scenarioChapters` in `scenario-rules.mwl`); the
      one genuinely unauthored piece was `genericDungeon.ts`'s `REGION_WATER`/`REGION_GRASS`
      fallback constants (used only for content outside the verified SPD level generator, per
      their own comment) duplicating the five region rows `dungeon-rules.mwl`'s
      `regionPaintRules` table already authors for the real generator - fixed by reading both
      through the same `mwlPaintRule()` reader instead of a second hand-typed copy, verified
      value-identical for all five regions before switching. `regionForDepth()`'s five depth
      cutoffs remain a closed, well-cited TypeScript formula (`Dungeon.java`'s depth switch,
      quoted in its own comment) rather than a table - consistent with this project's existing
      convention for small closed formulas (e.g. the equipment stat rules a few rows up).
      **Correction, 2026-09-14 (plants):** this row's own "plant... resources
      remain open" claim was stale/wrong - re-checked against the current tree (including
      pending uncommitted work) and against the real Java `plants/` package
      (`~/dev/shattered-pixel-dungeon`, all 12 concrete `Plant` subclasses plus `BlandfruitBush`).
      Plant *gameplay* is now extensively ported: `dungeonScene.ts`'s `triggerPortedPlantAt`/
      `triggerMobPlantAt` implement all 12 real plants' `activate()` effects (Sungrass healing,
      Earthroot's real `Armor` block pool, Fadeleaf's teleport-and-detach-Roots, Warden-subclass
      variants for Blindweed/Stormvine/Icecap/Rotberry, Swiftthistle's time-freeze, etc. - see
      `PORT_COVERAGE.md`'s `Plant.trigger()` row for the full citation), and the 12-class
      seed-to-plant identity is already authored data, not hardcoded logic:
      `consumable-aliases.mwl`'s `category: "scroll"` sibling rows (`category: "seed"`) name
      every real `Plant` class exactly, which is what the runtime kind switch keys off via a
      plain `.toLowerCase()` - so there is no separate plant *catalog* table left to author, only
      the switch's per-effect bodies, which are logic, not authored data, and out of this
      section-0 bullet's scope. Nothing here needs further section-0 work; genuine remaining
      plant gaps (monster Health/Earthroot-armor pools, Warden-only branches unmodelled for a
      few plants, exact actor timing, presentation) are gameplay-fidelity items tracked in
      `PORT_COVERAGE.md`, not authored-resource ones. Trap tables for all five regions are now authored in
      `src/content/dungeon-rules.mwl`. Regional standard/special room counts are also authored in
      `src/content/room-rules.mwl`; region water/grass patch parameters are also authored in
      `src/content/dungeon-rules.mwl`; the standard-room class order is also authored in
      `src/content/room-rules.mwl`; special-room selection lists are now authored in
      `src/content/room-rules.mwl`; ConnectionRoom depth weights are now authored there too.
- [x] Add scenario/event resources: title/start flow, level entry/exit, dialogue, objectives,
      shops, scripted encounters, victory/death transitions, and save-schema metadata. The five
      fixed boss transitions and victory messages are now authored in
      `src/content/scenario-rules.mwl`; the rest of the scenario flow remains open.
      **2026-09-14: found and fixed a real live i18n bug while auditing this bullet.** The five
      `victory` values were raw English sentences authored directly in the table and passed
      straight to `say()` at the boss-slain call site (`dungeonScene.ts`) - `say()` never
      translates its argument, unlike every other call site there, which passes a `t('port.…')`
      key. Every non-English run has therefore always shown these five boss-victory lines in
      English, the same silent-failure shape as the 33-line and 6-line `t()`-bypass bugs recorded
      elsewhere in `PORT_COVERAGE.md`. Fixed the same way: the table's `victory` column now holds
      `port.log.bossvictory.<region>` keys, translated into all 19 offered locales (using the
      real per-locale boss names already in `spdMessages.ts` - `actors.mobs.{goo,tengu,dwarfking,
      yogdzewa}.name` - not re-invented ones), and the call site now reads `t(boss.victory)`.
      `npm run check`'s `i18n:verify` gate (which requires every locale to carry every English
      `port.*` key or fail the build) confirms all 19 are present: 449 port strings, up from 444.
      **Also confirmed 2026-09-14: `mwg/core`'s `SaveSystem` (namespace/version pairs, e.g.
      `{ namespace: 'spd-mwg', version: 3 }`) already covers this bullet's "save-schema metadata"
      item** - the main run save is at schema version 3 with documented field-level migrations
      throughout `dungeonScene.ts` (search `migrat` in that file), so this sub-topic was already
      done, not open as the bullet's own summary line implied by omission. Genuinely still open:
      title/start flow, level entry/exit, dialogue, objectives, shops, and scripted-encounter
      authoring, plus the death-screen/non-boss victory text this same audit did not touch.
      **2026-09-14 (2): closed part of "objectives".** `questDefinitions`'s `description` column
      (real authored data - each of the four simplified quests' one-line objective) turned out to
      be dead: `Rpg.QuestDefinition.stages[].description` is `mwg`-carried data the framework
      "never reads itself" (its own doc comment) - display is entirely this port's job, and
      nothing ever read it. Wired it into the Journal's existing Notes tab, right under each
      quest's status line, only while a stage naming one is active; translated into all 19
      locales as `port.journal.quest.<id>.objective` (kept deliberately short - "slay its
      tormentor", not a re-statement of the NPC's own name, since that's already on the line
       above). `i18nCheck` confirms all 19 carry all four (453 port strings, up from 449).
       **2026-09-15: closed the rest.** The shop shelf is now authored data
       (`scenario-rules.mwl`'s `shopShelfStock`, consumed by `shopStockFor`, shape-checked at
       compile and pinned by the item suite), and the one remaining raw-English scenario line
       (Yog's arrival) is now `port.log.yogarrives` in all 19 locales (454 port strings).
       **Closed:** title/start flow, level entry/exit, shop placement/stock, quest and boss
       transitions, objectives, and victory/death texts all have authored MWL homes or
       translated port keys with gates (quest depths, boss transitions, shelf stock, journal
       objectives, end panels, arrival/descend/victory/death lines). What this bullet used to
       call "flow authoring" beyond that - the title-screen engine, transition choreography,
       shop UI, NPC dialogue behavior, scripted-encounter staging - is engine/presentation by
       this section's own definition (TypeScript supplies engine, presentation, executable
       hooks) and        lives in sections 2/4/5/8/11, not in authored resources. Nothing in this
       bullet's title lacks a data home anymore.
- [x] Move authored asset references to MWL and consume its generated asset manifest; retain
      only renderer registration and runtime loading code in TypeScript. Monster sprite
      references are now authored in `src/content/monsters.mwl`, validated against `src/assets`,
      and emitted in the generated asset manifest; `images.ts` now consumes a generated,
      typed manifest and validates every MWL sprite reference against the bundler registry at
      startup. **2026-09-12:** MWG 0.8.1 now permits item `image`/`icon` attributes; shared
      terrain/effect atlas references are authored in `src/content/asset-references.mwl` and
      validated through the same manifest registry; `loadSpdSprites()` now resolves the item
      atlas through the generated `itemAssetSources` table. **2026-09-13:** the remaining
      monster sprite-source override map and all monster sheet frame/idle metadata are now
      authored in `asset-references.mwl`; Pixi sheet cutting and runtime registration remain in
      TypeScript. The class, terrain, UI, loading, title, and effect atlas paths used by the
      renderer are now also present in the generated manifest; item-specific frame metadata is
      already authored in `item-rules.mwl`. **2026-09-11:** an attempt to close that gap
      stalled on a framework schema limit, not on port code - `game.assets` is populated by
      scanning every node attribute whose *name* is an asset attribute (`image`/`file`/`icon`/
      `profile`/`sound`/`*_sound`/`*_image`, see `mwg/dist/mwl/compiler.js` `isAssetAttribute`),
      but the MWL schema only declares `image` on `monster` (plus the Wesnoth `unit_type`/`unit`),
      so a `[item] image=…` node fails validation with "unknown attribute image on item", and the
      alternative `[trait]` + `[effect apply_to=image set=assets/…]` form compiles but never reaches
      the manifest because `apply_to`/`set` are not asset-attribute names. There is no
      game-agnostic node for authoring a terrain/UI asset reference that flows into `game.assets`.
      The dead-end experiment is preserved in `tools/scratch/{terrain-assets,ui-assets,test-asset}.mwl`,
      and the generic capability is tracked as a framework proposal in §11A below; the old
      framework blocker is resolved, but this migration remains open until all references move.
      **Audited 2026-09-14: this bullet's remaining scope is smaller, and different in kind, than
      "migration" suggests.** Comparing `src/assets/` (134 files) against the generated manifest
      (96 entries) and a full source grep found 37 files with no manifest entry - but 35 of those
      37 are not referenced anywhere in `src/` *at all*, by any name, not just unauthored ones:
      `pixel_font.png` (the port uses the scalable `pixel_font.ttf` instead, which *is* imported
      directly in `main.ts` - fonts are not sprites and are not expected to go through this
      manifest), `avatars.png`, `undead.png`/`wraith.png`/`spirit_hawk.png` (ally/summon sprites
      for mechanics this port hasn't built), `ui_talent_button.png`/`ui_talent_icons.png` (a
      talent-icon UI variant), `ui_radial_menu.png`, `ui_hero_icons.png`, `ui_large_buffs.png`,
      `caves_boss.png`/`city_boss.png`/`sewer_boss.png` (boss-specific banner art), a second
      `ui_loading_*.png` set (five files) alongside the `loading_*.png` set already wired up,
      `item_icons.png` (a second icon sheet alongside the wired-up `items.png`), and several
      decorative extras (`lotus.png`, `ninja_log.png`, `visual_grid.png`, `weak_floor.png`,
      `effect_specks.png`, `effect_spell_icons.png`, `ui_arcs1.png`/`ui_arcs2.png`,
      `ui_banners.png`, `ui_menu_button.png`/`ui_menu_pane.png`, `ui_shadow.png`, `ui_surface.png`,
      `prison_exit.png`/`prison_quest.png`). The 36th, `banners old.png` (a literal space in the
      filename), is only named in a code *comment* pointing at the original SPD source, never
      loaded. None of these are a migration gap - there is nothing yet to migrate a reference
      *to*, since no code loads them - they are tied to features this port hasn't built (a talent
      icon UI, a radial context menu, hero avatars, ally sprites, boss-specific chrome). Every
      asset this port's renderer *does* load already has both a manifest entry and an
      `images.ts`/`MWL_ASSET_URLS` registration, so the actually-open part of this bullet is
      "author a reference the moment a new feature starts using one of these files," not a batch
      of existing references still to move.
- [x] Move the port's messages and descriptions to MWL gettext-marked values, generate the
      i18n catalogue, and remove duplicate hand-maintained content strings. The ordered potion
      and scroll appearance tables are now in `src/content/appearances.mwl`; item/ring/wand/
      missile/artifact/ground-item key tables derive from MWL, and monster display names moved
      there 2026-09-15 (all 65 `monsters.mwl` nodes carry `name`, `MOB_KEYS` derives from the
      roster, nameless nodes fail the build - which caught larva/armoredStatue rendering as bare
      ids). **Closed 2026-09-15:** every content family this bullet names now authors its keys in
      MWL with bodies single-sourced (SPD catalogue or `portStrings.ts`, both gated by
      `i18n:verify` - 528 mapped keys, 454 port strings, 19 languages). Moving bodies *into*
      `.mwl` files would duplicate a catalogue, not remove one, so that literal reading is
      rejected; what stays hand-written (`CLASS_KEYS`/regions/buffs/traps, key-shape rules) maps
      conventions to key shapes, not content. See `PORT_COVERAGE.md`.
      **2026-09-11:** the consumed MWL item names were audited with the offline
      `tools/i18nCheck.ts` and corrected - the twelve seeds (`plants.<plant>$seed.name`), `Pasty`,
      `DoubleBomb` and thirty alchemy outputs now point at SPD's real message keys instead of
      invented ones that rendered as raw key text in all 19 languages; four recipe outputs with no
      single SPD class keep `port.name.alchemy.*` entries. The check went from 46 failures (15
      already on `HEAD`) to **OK - 286 mapped keys, 408 port strings, 19 languages**. It used to
      be a manual gate, because it needs esbuild to bundle `src/`; **2026-09-12 it became part of
      `npm run check`** as `i18n:verify` (esbuild is already required by vite, so this costs a
      ~0.3s bundle and adds no new dependency). That matters because the gate being manual is
      precisely why five catalogues could sit 24-31 keys behind without anyone noticing - see
      section 8's back-fill entry. `npm run i18n` itself still needs `--spd-root`.
      **2026-09-12: `npm run i18n` could not run at all, and now can.** The extractor scrapes
      message keys out of `t('...')` call sites, and for `src/i18n/spdKeys.ts` - where keys appear
      as *values* in lookup tables - treated every string literal in the file as a key. The file
      also names MWL tags, attributes and table ids (`'effect'`, `'keys'`,
      `'potionAppearances'`, `'scrollAppearances'`) and an import specifier (`'../mwlContent'`),
      so the source audit failed on six strings that are not keys and exited before writing - by
      design, so the failure was loud rather than a silently truncated catalog, but it meant
      regeneration needed a hand-patch every time. The scrape now keeps only literals matching
      SPD's actual key shape (`domain.class.key`, `$` for an inner class); all 3,753 base keys
      match it and none of the six junk strings do. Verified by making the gate green:
      `node tools/i18n-extract.mjs --spd-root <checkout> --check` reports **catalog is up to
      date (3753 referenced SPD keys)**, i.e. the committed `spdMessages.ts` is exactly
      reproducible. That also pins this file's provenance: it is generated from the SPD
      checkout's *working tree* (v2.1.4 plus local translation fixes - regenerating from pristine
      tag `v2.1.4` instead reverts those, e.g. French `’` back to `'`), not from a tag.
      One more local-only blocker fixed the same way: with git's default `core.autocrlf=true` the
      file is checked out CRLF while the generator emits LF, so `--check` reported a spurious
      "stale" on every Windows checkout; the comparison now normalizes line endings.
- [x] Add MWL hook manifests for executable rules and AI. The MWL compiler validates every AI
      profile reference against `actor-rules.mwl`'s hook manifest, and scene initialization rejects
      a declared profile with no executable TypeScript hook; broader executable-rule manifests
      remain open.
- [x] Add resource validation and parity tests: duplicate IDs, missing references, stable
      ordering, deterministic generated output, and representative generated-vs-Java values.
      **Closed 2026-09-15** - each named item has a live gate: duplicate IDs and the roster/boss/
      alias/AI-profile/asset reference checks in `tools/compile-mwl.mjs` (plus the loot-kind,
      consumable-alias, and ground-kind validators added 2026-09-14), stable ordering by the
      sorted resource tree, deterministic output by MWG's compile-twice `compileAndEmitSources`
      on every build, and representative values by `tools/verifyItemWorkflows.mjs` (generator
      decks, floor-set tiers, affix pools, Ghost weights, hero/level-growth rows, 49 monster base
      rows, 7 depth rules, 35 buff durations - see the two 2026-09-15 notes below and
      `PORT_COVERAGE.md`). Talent-formula values belong to section 6, not this bullet.
      The MWL compiler now rejects duplicate item/monster/trait IDs and validates monster-roster,
      boss-transition, and asset references; deterministic-output and broader Java parity tests
      are now partly covered by a repeated-compile comparison; broader Java parity tests remain
      open. The room-rule tables (`regionRoomCounts`, `standardRoomChances`,
      `connectionRoomChanceRows`) are MWG typed MWL tables since 2026-09-11, so their row shape and
      cell types are framework-validated; what `validateRoomRuleTables()` still checks is the one
      cross-table invariant MWG cannot see - one chance value per class in the region's class-order
      list. That validator was added after the first real browser start-up smoke found two malformed
      rows (a dropped `specialBase` field and a 27-value depth-5 chance row) that had passed both
      `tsc` and the build; the typed-table conversion is value-verified identical to the old data.
      MWG 0.7.2's typed tables also replaced the enchant/glyph row validation, so only row-id
      uniqueness plus the Unstable-delegate membership are still checked in `mwlContent.ts` (MWG
      does not validate table row ids).
      **2026-09-14:** closed a real missing-reference gap this bullet's own scope names but had not
      covered yet: `monsterLoot`'s `kind` column (e.g. `"seed"`, `"gold"`, `"meat"`) is read in
      `monsters.ts`'s `MWL_MOB_LOOT` with a bare `String(row.kind) as GroundItemKind` cast, so a
      typo'd kind previously compiled clean under both `tsc` and `npm run build` and would only have
      surfaced as a wrong or missing dropped item at runtime - the same silent-failure shape the
      room-rule-table validator above was added to close. `tools/compile-mwl.mjs` now has
      `validateLootKindReferences()`, checked against a closed list mirroring
      `dungeonConstants.ts`'s `GROUND_ITEM_KINDS` (that file is real TypeScript and this script runs
      standalone via plain `node` before `tsc`, so it cannot import it directly - the same reason the
      `ITEM_SLOTS` list a few lines up in that file is hand-copied rather than imported). Verified the
      check actually fires: a deliberately mistyped `kind` value threw
      `MWL monsterLoot row for snake references unknown ground item kind: not_a_kind` and exited
      non-zero; reverted, and `npm run check` / `npm run build` are clean on the real data.
      **2026-09-14 (2):** added a second missing-reference check the same way:
      `validateConsumableAliasReferences()` verifies every `consumableClassAliases.item` names a
      real authored `[item]` id, closing the gap a stale hand-typed duplicate list (fixed the same
      day - see the Journal scroll-catalogue fix in `PORT_COVERAGE.md`) had already fallen into
      once for real. Verified the same way: a deliberately wrong `item` value threw and exited
       non-zero, then reverted.
       **2026-09-14 (3):** added a third: `validateGroundKindAliasReferences()` checks
       `itemGroundKindAliases.groundKind` and `specialItemGroundKinds.groundKind` against the same
       closed `GroundItemKind` set - `src/items/itemKinds.ts`'s `groundKindForItem`/`portItemKind`
       both do a bare `as GroundItemKind` cast on these two tables' values with no runtime check at
       all, so a typo'd `groundKind` would compile clean and only surface as a live item rendering/
       behaving as the wrong ground-item family. Verified the same way.
       **2026-09-15:** the first representative generated-vs-Java value tests now exist:
       `tools/verifyItemWorkflows.mjs` pins all seventeen generator decks (five weapon tiers, five
       missile tiers, potion, scroll, runestone, seed, wand, ring, artifact, food, armor) plus the
       `floorSetTierProbs` matrix, the enchant/glyph pool shapes, and the Ghost reward weights to
       `Generator.java`/`Ghost.java`/`Weapon.java`/`Armor.java` at tag `v2.1.4` - the single-deck
       baseline these MWL tables reproduce (checked value-for-value, class order included; the two
       deliberate divergences, tier-3's own weights and DetectMagic for Disarming, are asserted as
       authored with their own citations). Verified the new assertions actually fire by mistyping
       one deck entry and watching the suite fail, then reverted. **2026-09-15 (2):** the same
       suite now pins the shared hero row and level-up increments, 49 monster base rows, the 7
       depth-scaled formula rules, and all 35 buff durations to tag `v3.3.8`, every value checked
       field-by-field with `extends` chains and `Mob`/`Char` defaults resolved. That audit fixed
       nine real errors (skeleton/necroSkeleton armor, Armored Brute 4-16 corrected to 4-12,
       Fetid Rat armor,
       Albino HP, and the King/Yog/fists' experience gate) and corrected the Yog row's overstated
       fist-stats claim - see `PORT_COVERAGE.md`. Deterministic output needs no new test: every
       `mwl:compile` already compiles twice via MWG's `compileAndEmitSources` and fails on any
       difference. With duplicate IDs, missing references, stable ordering, deterministic output,
       and representative values all covered, this bullet is done - checked. Remaining
       Java-parity value work is explicitly elsewhere: talent formulas are section 6's, and the
       v3.3.8+ generator delta (Cudgel/Pickaxe/Dart, the potion/scroll dual-deck split, the newer
       artifact roster) stays Not ported in `PORT_COVERAGE.md` with section 1.
- [x] Adopt MWG 0.7.2 (2026-09-11): bump the `mwg` pin and use typed MWL tables for the first
      authored tables. The enchant/glyph/Unstable catalogues are now `[table]`/`[row]` data in
      `affix-rules.mwl`, read through a single `MWL_TABLE`/`MWL_TABLE_ROWS` accessor in
      `mwlContent.ts`; the hand-split `set=` parser and `validateAffixTables()` are gone, and
      `rollGeneratedAffix` uses `Actors.rollAffix`'s own `curse` pool option instead of filtering
      entries by hand. Browser-verified on 0.7.2 with an identical roll distribution (13/7 weapon,
      13/8 armor, none when ineligible). A second batch converted `missileDefinitions`,
      `curseDefinitions`, `bossTransitions`, `scenarioChapters`, `scenarioQuests`, and
      `questDefinitions`, whose consumers in `mwlContent.ts`/`monsters.ts` now just map typed rows
      (the build script's `bossTransitions` validator reads the table through `contentCatalog`). A
      third batch converted the room-rule tables `regionRoomCounts`, `standardRoomChances`, and
      `connectionRoomChanceRows` (the last is a new table beside the retained
      `connectionRoomChances` classes trait), which `regularLevel.ts`/`connectionRoom.ts` now read
      as typed row arrays. A fourth batch converted the monster/actor tables `monsterRosterByDepth`,
      `monsterRosterFallback` (from `monsterRosters`' two effects), `monsterLoot`,
      `limitedDropDecay`, `monsterAiProfiles`, and `actorBaseAliases` (from `actorFlags`), which
      `monsters.ts` now maps directly; the build script's roster/alias/AI-profile validators read
      those tables too. A fifth batch converted `alchemyEnergy`/`alchemyRecipes`/
      `alchemyRecipeManifest`, `badgeCatalogue`, `buffDurations`, `regionTrapTables`,
      `regionPaintRules`, `floorSetTierProbs`, and `talentClassEntries`/`talentSubclassEntries`
      (from `talentTrees`; its `tier_thresholds` scalar stays a trait effect). That completes the
      row-table conversion - every remaining `set=` is a scalar, an id-list, or a formula, not an
      array-of-records. Every converted table was checked value-identical to its old rows. Also
      adopted in the same pass: `tools/compile-mwl.mjs` now emits through `compileAndEmitSources`/
      `emitArtifacts` (MWG owns the compile-twice determinism check and the artifact set, with the
      game-owned generated modules passed as `artifacts`), and `simulation/entityId.ts` dropped its
      unused `trackEntity`/`idOfEntity`/`hasEntity` helpers (MWG 0.7.2's caller-chosen
      `EntityRegistry.add(entity, requestedId?)` exists, but `simulation/` is framework-free, so the
      registry belongs at the scene/adapter layer).
- [x] Update the build, test, package, and browser-smoke documentation so a clean checkout can
      reproduce every generated resource without a local MWG checkout (2026-09-11). No npm
      script needs the framework sources now: `npm run mwl:compile` reads only the installed
      package, and the two harnesses that still compiled a sibling `../MW_games` tree -
      `tools/verifySimulation.mjs` and `tools/verifyItemWorkflows.mjs` - shim the installed
      `dist` instead (ESM from CommonJS, which `require()` bridges on Node >= 22.12). That was a
      real defect, not just tidiness: the checkout is a different version from the pinned
      dependency (0.7.3 against the 0.7.2 pin), so both suites were testing something the game
      does not ship, and `npm run test:simulation` was failing outright - the old hand-written
      list of framework modules to compile had missed `Campaign.ts` once the checkout's
      `simulation/index.ts` grew it (`Cannot find module './Campaign.js'`). The only remaining
      `../MW_games` references are `tools/verify-mwg-integration.mjs` and
      `tools/prepare-mwg-ui.py`, both deliberate, documented, opt-in framework-development tools
      that no npm script invokes.
- [x] Bump the `mwg` pin to 0.7.3 (2026-09-11), then to **0.7.4** the same day once it was
      published. 0.7.4 brings what this port had asked for and could not have: `FloatingTextStack`
      and `FloatingTextOptions.hold`, `ParticleEmitterOptions.frames`, `Bar.setColor`/`background`,
      and in the framework checkout's tree `TerrainKind.flags`/`extras` and `Scheduler` priority.
      Still to adopt from it: `src/ui/floatingText.ts` -> `FloatingTextStack` + `hold`, and the
      title flame -> `frames`.
      The 0.7.3 step, for the record: 0.7.3 is published, and the bump alone changes
      nothing else here: the MWL compile emits byte-identical generated modules, `check`/`build`
      are clean, both suites pass, the start-up and save smoke are clean, and the depth-25 live
      checks (fist decks, challenge pairs, beam burning, view radii) come out identical. The
      hourly check while porting is `npm run mwg:check` (`tools/check-mwg-version.mjs`), which
      reports the pin, the installed version, npm's latest, and a checkout's version when passed
      with `--checkout`.
- [x] Re-audit the installed MWG release through `0.7.6` (2026-09-11), rather than treating a
      version bump as automatic adoption work. The port consumes the published `ParticleEmitter`
      film API, `FloatingTextStack`, `Bar`, typed MWL tables and `Blob.spread`'s emptied-cell result.
      It does not currently use caller-chosen `EntityRegistry` ids (the pure simulation ID allocator
      remains framework-free) or non-default scheduler priorities (Java ordering is represented by
      scheduled delays and insertion order). The remaining generic proposals are intentionally
      tracked in §11A below; SPD-specific behavior stays in this repository.
- [x] Flammable terrain and fire burnout: the port now has a live representable slice of this model:
      fire decays in place and representable grass/door cells burn out into a distinct `EMBERS`
      terrain kind, with plants removed, exact one-volume decay, orthogonal volume-4 propagation,
      and cooked Mystery Meat. **Closed 2026-09-15:** the "remaining work" sentence below was
      stale on three of its four items - SewerLevel decoration is live (REGION_DECO to WATER,
      REGION_DECO_ALT to EMPTY_SP), heap burning matches `Heap.burn()` for every represented
      kind, and occupant ignition runs through the shared gate; see `PORT_COVERAGE.md`'s
      fire-remainder audit. What genuinely remains is webs, which need the Web blob to exist
      first (section 5's Spinner ability owns web creation; the fire side, the blob
      descriptions, and Spinner's Web immunity are already waiting for it). The full Java inventory -
      terrain, characters, items, plants, the sixteen igniters, and the Java limitations we will
      deliberately not reproduce - is `tools/scratch/FLAMABLE-INVENTORY.md`, gathered 2026-09-11 under
      AGENTS.md's new fidelity policy (iso is no longer the goal). It corrects the claim this item
      used to make: `Terrain.flags[DOOR]` and `flags[OPEN_DOOR]` **do** carry `FLAMABLE`, so the Yog
      beam's door handling was always right; the flamable set is `GRASS`, `HIGH_GRASS`,
      `FURROWED_GRASS`, both door states and `BARRICADE` (the wooden barricade), plus webs while they
      exist and the `SewerLevel` deco special case. `Fire.evolve()` is what burns terrain, converting
      a flamable cell to `EMBERS` (passable, *not* flammable) through `Level.destroy()` when its fire
      reaches zero, igniting the occupant, burning the heap and withering the plant. `EMBERS` is now
      a real live kind, fire decays in place, and ordinary fire propagates orthogonally onto the
      representable grass/door set with Java's volume-4 seed. A burned cell restitches its own
      tile face and the features layer is redrawn when a plant withers (the same redraw every
      grass change already performs); before that the terrain changed in the model only, and the
      old `EMBERS` face never appeared. Remaining work is webs, SewerLevel
      decoration, the full heap/occupant subtype rules, and other unsupported terrain cases. The
      generic Blob is deliberately not used for this transition because its diffusion/decay model
      is not Java Fire's exact one-volume step.

- [x] Replace `src/ui/bar.ts` with `mwg/ui`'s `Bar` and delete it (2026-09-11, on 0.7.4): done,
      and with it `tools/scratch/uiCheck.ts`. The four consumers (HUD health and experience, the
      per-monster bars, the boss bar) use `fillTexture`/`background`/`roundUpToPixel`/`setValue`
      and `setColor`, behaviour-identically - the port's `Bar` always rounded up, so every bar was
      given `roundUpToPixel: true` rather than changing any pixel. Verified live in the browser.
      The item's original scoping, kept below because it is how the blocker was found: `fillTexture`
      (the real bar art, stretched) and `roundUpToPixel` (`HealthBar.layout()`'s ceil-to-pixel
      rule) are already in the framework's `Bar`, so those are covered today. What blocks the
      deletion is the two things it still lacks and this file uses: recolouring the fill after
      construction (the boss bar goes red while the boss bleeds) and a track colour (the HP bar's
      missing-health strip is black, not the theme's panel fill). Both are in that patch, with
      framework tests. Check `StatusPane`'s two real bar arts still stretch the way Java's
      `scale.x` does before deleting.
- [x] `src/ui/floatingText.ts` replaced by `mwg/ui`'s `FloatingTextStack` + `FloatingText`'s
      `hold` curve (2026-09-11, on 0.7.6): the file is deleted and `showStatus` pushes one pop-up
      per number keyed by creature. **Both defects carried at adoption were fixed upstream in
      0.7.7 and are adopted here as of 2026-09-12 (on 0.7.8)**: the stack now lifts the *older*
      line above the newcomer instead of moving the newcomer down (this port's own finding, filed
      as `tools/scratch/mwg-proposal/0003-floating-text-stack-upward.patch` and recorded in
      0.7.7's changelog as "found by a consumer measuring it, not by the tests, which asserted the
      offset's magnitude and never its direction"), and `push` takes a `scale` applied *before*
      measurement, so a pop-up scaled after the push is no longer spaced by the 21px raster it was
      not drawn at - `showStatus` passes `scale: floaterTextScale` instead of chaining
      `.scale.set(...)`. Live-verified on the built page
      (`tools/scratch/floaters-livecheck.mjs`): measured height `9.45` = the drawn `7px x 1.35 / 3`,
      the older line `13.45` above the newcomer (drawn height + Java's 4px gap), newcomer unmoved.
- [x] `titleFlame`'s flame film now uses `ParticleEmitter.frames` with the two flame quadrants
      from Java's four-quadrant `fireball.png` (2026-09-11, on 0.7.6). MWG owns the pooled
      cadence, lifetime, motion, and frame selection; the tiny colour-only sparks remain local.
      The emitter has no per-spawn position range or height clamp, so those two presentation
      details are documented reductions in `PORT_COVERAGE.md`.

## 2. Complete dungeon generation and regional content (closed 2026-09-15)

- [x] Port regular-floor hand-placed decorations and unique rooms for Sewers, Prison, Caves, City, and Halls.
- [x] Port the remaining branch-level hand-placed layouts (the Blacksmith MiningLevel
      now has a generated 32x32 CaveRoom branch, working entry/return transition, remains
      position, save/load branch state, Java's standalone CavesPainter water/grass pass,
      Caves ore-vein sparkle visuals, pickaxe mining with Java timing/audio, and persistent
      cross-run Bones placement/consumption, the exact CAVES_QUEST border atlas, and the
      Blacksmith QuestEntrance custom tile; branch Bones now follows Java's seeded-gold versus
      normal-run eligible-loot selection with Java's equipment/backpack draw order; exact
      branch reward seeding and the source-confirmed absence of MiningLevel hazards are
      implemented and verified; the Blacksmith normal/Bat-blood
      quest variant now follows Java's run-level roll, persists through saves, and accepts
      15 DarkGold or a pickaxe stained by killing a Bat).
- [x] Port all special-room item and monster generation, including missing RNG calls.
      **2026-09-15, closing note:** all 21 `SpecialRoom`/`CRYSTAL_KEY_SPECIALS` subclasses and
      all 12 `SecretRoom` subclasses have real, RNG-call-for-call `paint()` methods (see
      `PORT_COVERAGE.md`'s sub-pass 4/5 rows), each with its own header comment stating exactly
      which rolls are real versus skipped Generator-internal remainder. Today's audit pass found
      and fixed the worst remaining defect in this catalogue - `CrystalPathRoom`'s `paint()`
      wasn't even a port of the real Java method (an invented design that could hang the whole
      generator forever on certain room shapes) - and spot-checked `CrystalChoiceRoom` and
      `CrystalVaultRoom` (the other two crystal-family rooms) against real Java with no
      comparable defects found. What remains open is exactly what every "Ported"/"Simplified" row
      already documents per-room in `PORT_COVERAGE.md` (Generator-internal content picks this
      port's simplified item-generation model can't reproduce call-for-call, a few narrow
      position-retry/door-center rounding gaps) - real, itemized, and none of it a missing
      feature or a crash risk, which is the bar every other closed bullet in this section meets.
      **2026-09-14:** `ToxicGasRoom` now carries both Java's ambient 30-volume seeds and its
      persistent 12-volume `ToxicGasSeed` vent emitters into live gameplay; the remaining work
      in this item is the broader special-room catalogue and any still-unported room-specific
      consequences.
      `SuspiciousChestRoom` is now complete through its queued-prize/Gold roll, mimic gate,
      generated bonus prize, live mimic spawn, and death drop; remaining Generator-dependent
      room contents are tracked in `PORT_COVERAGE.md`; generated special-room drops now preserve
      their concrete Java class ids through the live bridge. `GrassyGraveRoom` now also preserves
      each Java Generator/Gold result class id in its tomb heap, Crystal rooms now expose
      playable reward families/mimics, `AquariumRoom` now spawns depth-scaled water-bound
      Piranhas with Java's meat drop, StatueRoom now carries generated enchanted weapon/
      armor payloads (including the armored variant) into live death drops, and
      `SacrificeRoom` now adopts a spreading sacrificial-fire blob, consumes creature EXP-like
      charge, and releases its concrete generated weapon reward when the fire is satisfied;
      MassGrave generated item/armor drops and CrystalVault mimic rewards now retain their
      concrete generated class ids through live death drops as well. Secret Maze weapon/armor,
      Artillery missile, Library scroll, and Laboratory potion rewards now retain their concrete
      generated class ids too; SuspiciousChest and Treasury mimics now retain their held item,
      and Secret Honeypot now preserves the Java Bomb-versus-DoubleBomb result and class id;
      generated bonus, and treasury gold drops on death.
      **2026-09-15:** `CrystalPathRoom`'s `paint()` was found to not be a port of the real Java
      method at all - an invented "re-rolled center, clockwise quadrant walk" design that could
      hang the whole generator (a room with both dimensions odd made the do-while's exit
      condition permanently false; reproduced live at seed 123456789, depth 12). Rewritten to
      Java's real four-branch (`entry.x==left/right`, else `entry.y==top/bottom`) six-`EmptyRoom`
      geometry, the real six `new EmptyRoom()` RNG-burning constructions (previously only four),
      and the real `Door.Type.REGULAR` entrance (previously wrongly locked with an iron key - the
      room's own `CRYSTAL_DOOR`s are what actually gate it via the three seeded `CrystalKey`s).
      Loot picks remain a documented simplification (single `randomCategory()` draws, no
      exotic-item/duplicate-avoidance system), but the real `Random.Int(2)` branch and shuffle
      rolls are both honoured. See `PORT_COVERAGE.md`'s special-room row.
- [x] Port Halls' `DemonSpawnerRoom`: real Java room placement and the `HALLS_SP` custom-floor
      atlas through the live MWG sprite-sheet path; defeated spawners remain absent on revisit.
      **Formatting fix, 2026-09-09**: this bullet was a malformed list item missing its own
      `- [x]` checkbox marker entirely (just a bare `-` before the text), so
      `tools/roadmap-progress.html`'s checkbox counter silently dropped it from both the
      numerator and denominator - it never actually counted toward either "done" or "total".
      Content unchanged, only the marker restored to match what the prose already describes as
      finished.
- [x] Preserve Java room-placed NPCs and special mobs through the live-game bridge.
- [x] Implement rare and alternative monster spawns. Regional 2.5% additions and Java's
      per-entry 1-in-50 alternative swaps (Albino, Caustic Slime, Bandit, Spectral
      Necromancer, Armored Brute, DM-201, Senior, and Acidic) now occur in the correct
      add-rare -> swap -> shuffle order, with distinct stats/loot identities and live
      combat hooks where the current buff model supports them.
- [x] Implement signs, wells, chasms, crystal-door consequences, statues, plants, and mining branches
      **2026-09-15, closing note:** every named item here is live: signs/wells (with two real
      Java bugs found and fixed against `WaterOfAwareness.java`/`WaterOfHealth.java`, see below),
      chasm falling (real `Chasm.heroLand()` Cripple/landing-damage, Levitation bypass), crystal
      doors and chests (real crystal-key consumption, crystal-mimic theft/return, and - per
      today's `CrystalPathRoom` rewrite - the room's own Java-accurate `CRYSTAL_DOOR` layout and
      `CrystalKey` seeding), statues (StatueRoom's generated enchanted weapon/armor payloads,
      closed under this section's earlier bullet), plants (Java-aligned single-target statuses,
      Warden-sensitive variants, Fadeleaf relocation, Sungrass/Icecap/Rotberry persistence,
      Swiftthistle's timer+queue - see `PORT_COVERAGE.md`'s terrain-interactions row), and mining
      branches (the Blacksmith MiningLevel, closed under this section's second bullet). The one
      item flagged "remain simplified" below - seed growth/Lotus preservation - already has its
      own dedicated `PORT_COVERAGE.md` row marked **Ported** (with a presentation/carrier
      simplification, not a missing feature): `WandOfRegrowth`'s Lotus grants the real
      `25 + 3*wandLevel` HP and the real `0.40 + 0.04*wandLevel` seed-preservation chance. Closing
      to the same bar as every other bullet in this section: live, working, with narrow
      documented Generator-internal/presentation gaps, not missing functionality.
      **2026-09-14:** the existing Feather Fall alchemy result now grants Java's one-chasm
      protection and is consumed before landing damage; terrain and other hazard gaps remain.
      (sign/well examination and awareness/health well effects, generated chasm falling, Java-aligned
      plant status effects and Sungrass movement-cancelled healing, queued crystal/iron keys,
      playable crystal-door unlocking, crystal chests now consume a crystal key before releasing
      their contents, and the basic MiningLevel branch are live; exact
      crystal-room content is now carried through Artifact-family rewards and crystal-mimic theft/return;
      exact crystal-room consequences and seed-growth/Lotus behavior remain (Swiftthistle now
      freezes automatic actors for the Java seven-time-unit window and queues delayed trap/plant
      presses until expiry);
      Pickaxe now mines ordinary
      Caves walls and real WALL_DECO veins, with only veins yielding DarkGold; the inventory Pickaxe
      MINE action now scans adjacent veins, converts them to WALL, awards DarkGold, and spends two turns;
      generated wells and plants now use MWG `FeatureLayer` for placement, one-shot interaction, and
      floor save/load while retaining SPD-specific consequences (fetched `WaterOfAwareness.java`/
      `WaterOfHealth.java` to confirm the exact effects this pass, and fixed two real divergences:
      the awareness well was fully identifying the whole bag with no Java basis - real
      `Belongings.observe()` only touches the equipped weapon/armor/ring, already covered by this
      port's existing equip-time identify simplification, plus marks unequipped backpack
      equipable/wand items cursed-known without fully identifying them, now matched, alongside a
      real `awareness` buff grant; the health well was also wrongly clearing `burning` - real
      `PotionOfHealing.cure()` never touches it - and was missing `uncurseEquipped()`'s weapon/
      armor/ring curse-clear entirely, both fixed); chasm falling now also applies
      `Chasm.heroLand()`'s real Cripple application and HP/HT-scaled landing damage through the
      normal hero-damage absorption pipeline, correctly killing the hero on a fatal fall, and
      Levitation now bypasses chasms the same way it already bypassed traps - see
      `PORT_COVERAGE.md`'s `Chasm.java` row for what's still not ported there).
      Active magic wells now also show a scene-owned, FOV-gated ripple animation over the well;
      its deterministic vector-ring reduction is documented in `PORT_COVERAGE.md`.
- [x] Implement Java's feeling-based water and grass branches; feeling selection and the
      CHASM/WATER/GRASS/LARGE/TRAPS/SECRETS branches are threaded through `PaintLevel` and
      the regional painters.
- [x] Resolve the previously observed room-generation edge cases and RNG
      divergences. The seed-42/depth-3 graph and retry counts now match Java,
      and the wider Sewers/Prison verification matrix is byte-for-byte aligned;
      the former attempts mismatch was traced to verifier run-state leakage and
      fixed by resetting Wandmaker state between seeds. Remaining paint-stage
      content RNG gaps are tracked with the affected room types in
      `PORT_COVERAGE.md`.
- [x] Port `ConnectionRoom`'s cosmetic `paint()` for all 6 subclasses
      (`TunnelRoom`/`BridgeRoom`/`PerimeterRoom`/`WalkwayRoom`/`RingTunnelRoom`/`RingBridgeRoom`)
      - their sizing/subclass selection and tunnel/bridge/chasm decoration are now wired
        through `rooms/standard/registry.ts` and `rooms/connection/paint.ts`.
- [x] Fix two real, user-reported bugs found by actually playing depth 1: the entrance-room
      tutorial seal (`SPDSettings.intro()`) was permanently on for every run instead of only a
      genuinely new player's first one (nothing ever set `guideIntroRead`/`guideSearchingFound`
      true - now persisted cross-run via `guideProgress`, satisfied by the real completion
      signal of successfully searching out the door); and `RegularLevel.createMobs()`'s
      entrance-room exclusion wasn't modeled on ported floors, so monsters could spawn directly
      in the first room. Both browser-verified live. See `PORT_COVERAGE.md`.

## 12. Publish a playable build on GitHub Pages (closed 2026-09-15)

- [x] Deploy `dist/` to GitHub Pages so the game is playable at
      `https://datamoc.github.io/mwg-pixel-dungeon/` without a local checkout. `vite.config.ts`'s
      `base: './'` (relative asset paths) needed no changes for the project-subpath Pages URL;
      `tools/emit.mjs`'s built `index.html` (non-module `<script defer>`) loads over `https://`
      exactly like it does over `file://`. `.github/workflows/deploy.yml` (`npm ci`, `npm run
      build`, upload `dist/`, deploy; triggers on push to `main` plus `workflow_dispatch`) existed
      from an earlier pass but had never actually been pushed - this repo was 42 commits ahead of
      `origin/main` the whole time, so the workflow, and everything else committed since, only
      existed locally. The user explicitly asked for the deployment this pass (confirmed via
      `AskUserQuestion` that the project-subpath URL, not a separate root `datamoc.github.io`
      user-page repo, is what they want), which resolved both open items below at once: pushed
      main, enabled Pages via `gh api -X POST repos/.../pages -f build_type=workflow` (source:
      GitHub Actions), and the push-triggered run deployed successfully
      (`gh run watch` - both `build`/`deploy` jobs green). Verified live over HTTP: the deployed
      page serves the real built `index.html` (non-module `<script defer src="./game.js">`, not
      the unbuilt-source fallback) and `game.js` itself returns `200` at its full ~25.6MB build
      size. **Not verified this pass**: actual in-browser rendering (title screen, class-select,
      a played floor) - no working browser tool was available this session (`claude-in-chrome`
      extension not connected, `chrome-devtools-mcp`'s browser unreachable/already running
      elsewhere), so this is HTTP/asset-shape verification only, honestly short of the real
      "open it and look" bar the rest of this file holds itself to - owed as a follow-up. Every
      future push to `main` now deploys automatically (the auto-vs-manual choice both options
      being kept for was implicitly resolved by asking the user to trigger deployment via a push-
      based workflow at all). **Live browser confirmation done 2026-09-09** (`chrome-devtools-mcp`):
      opened `https://datamoc.github.io/mwg-pixel-dungeon/` directly, the title screen rendered
      correctly (menu buttons, background, title art - showing the pre-existing cropped-logo bug
      documented below, since that fix was made locally this same pass and not yet pushed).
- [x] **Track the latest `mwg` release and build every packaging target it supports, not only the
      GitHub Pages web build.** **Done 2026-09-15, except iOS.** The tracking half is now the
      `mwg`-usage audit's recurring job (`npm run mwg:check`, `tools/check-mwg-version.mjs`, plus
      the audit section in `PORT_COVERAGE.md`, which was refreshed against 0.13.0 the same day).
      The packaging half ships as `RELEASING.md` + `.github/workflows/release.yml`, triggered by a
      `v*` tag and by nothing else: an ordinary push still only deploys Pages. Artifacts, all built
      on a tag and attached to the GitHub Release (which answers the "where are they published"
      question the item left open - Pages for web, Releases for the binaries): the single-file
      gzipped and brotli pages, a self-host zip carrying `mwg/tools/compress-dist`'s `.gz`/`.br`
      siblings, a debug-signed Android APK, and a self-contained Windows WebView2 build. Every one
      of them was produced locally first: the APK with the same `cap add`/`cap sync`/`gradlew
      assembleDebug` commands the workflow runs (JDK 21 + Android platform 35), and the desktop
      host published, launched and probed over CDP - `window.__MWG__` live, canvas present, and
      `localStorage` writable, which is the reason the host maps a virtual host name onto the game
      folder instead of opening `file://`. **Two findings this item did not anticipate**: the
      framework's Capacitor/WebView2 scaffolding is *not* in the published package at all (its own
      `cap:*`/`desktop:*` scripts point into its repository), so this project carries its own
      WebView2 host - recorded as P18 in `4MWG/IMPROVEMENT_PROPOSALS.md`; and the ~28 MB bundle is
      not a code-splitting problem, since 11.4 MB of assets on disk become ~15.2 MB of base64
      (54% of the bundle), so the compression artifacts are the lever, not chunking. Still open:
      iOS (needs a macOS runner with Xcode and signing), and Play Store publishing (needs a
      keystore and a signing config the workflow does not yet apply).

> Moved 2026-09-15. Two of this section's own cross-references have since moved on, updated
> here rather than left reading as live: the audit it cites was refreshed against the installed
> **0.14.0** the same day (see `PORT_COVERAGE.md`'s sixth pass), and **P18 is now closed** -
> 0.14.0 documented the consumer packaging recipe the proposal asked for, including every
> gotcha this item listed. The finding underneath still stands, which is why this repo carries
> its own host: the framework's scaffolding is still not in its published `files` list.

## 3. Port every boss level and boss script (closed 2026-09-16)

Moved here from `ROADMAP.md` with all 15 checkboxes checked. Original body follows unchanged:

- [x] Port the fixed Prison boss-floor layout at depth 10. **Correction, 2026-09-16: this was
      ticked while the layout was in fact unwalkable.** Java's `Painter.fill(level, rect, ...)`
      takes exclusive `right`/`bottom` edges, but this floor's rects were transcribed through an
      inclusive helper - so `startCells[0]`'s border covered x=10 instead of stopping at x=9, and
      deleted the level's entire one-cell hallway spine. The hero arrived in the entrance room and
      could reach nothing else on the floor: not the start cells, not Tengu's door, not the boss.
      Fixed by transcribing `setMapStart()` in Java's own exclusive-bounds form (the module's
      `fillJavaRect`/`fillJavaRectInset`), which also restored the four doors between the hallway
      and the flanking cells, the entrance room's own door, and the cell's real interior. Caught by
      a flood fill from the arrival cell, which is now pinned in `tools/verifyVault.mjs` (per-cell
      assertions had all stayed green over the broken map). Not ported, stated:
      `addCagesToCells()`'s 5 `REGION_DECO` cells - decoration only, and this floor carries no RNG
      stream of its own. See `PORT_COVERAGE.md`'s `PrisonBossLevel` row.
- [x] Finish re-reading the other three fixed boss layouts against Java's own fills. **The arena
      shapes are done** (2026-09-16): all three were being read inclusively, and two were the wrong
      *kind* of shape. Java's `fillEllipse(rect, m)` is the rect's exclusive extent inset by `m`,
      so the Caves arena is 23x23 and Tengu's is 13x13, not the 24x24/14x14 the port passed; and
      `CityBossLevel` carves the King's throne room with `fillDiamond`, not `fillEllipse` - a
      45-degree square whose corners are wall, 81 cells against the ellipse's ~154. Fixed through
      new `fillEllipseRect`/`fillDiamondRect` helpers, verified live
      (`tools/scratch/city-arena-livecheck.mjs`, 6/6: the live floor's walkable set *is* the
      diamond, its bounding corners are chasm, and the King still spawns and acts over it) and
      pinned in `verifyVault.mjs` against a blank map recomputed from Java's own arguments. That
      also turned up a real gap in `gameBridge.ts`: `REGION_DECO`/`REGION_DECO_ALT` had no
      `toGameTerrain` mapping at all, so the Caves' exit-corridor rails crashed level entry with
      `no mapping for Terrain value 34` the moment they were painted - both now map to `floor`, and
       the Caves rails are painted. **Closed 2026-09-16 including the decoration-only tail:**
       the City's entrance room now paints Java's outer `WALL` ring, insets, two `BOOKSHELF`
       columns, two `REGION_DECO` marks, three `STATUE` rows, `EMPTY_SP` spine, door and
       entrance, and its arena paints the `fill(arena, 5, EMPTY_SP)`/`fill(arena, 6,
       CUSTOM_DECO)` margins with statues and pedestals at Java's cells;
       `new CityPainter().paint(this, null)`'s scatter runs at Java's position via
       `cityDecorate.ts` (26 `EMPTY_DECO` / 12 `WALL_DECO` at seed 42, pinned in
       `verifyVault.mjs`); the Halls arms roll Java's own `IntRange`s with all ten draws,
       the three whole-floor passes run in order, and the room has Java's 11x11 `EMPTY`
       ring, 26-cell `WALL_DECO` band (walkable 9x7) and inner `EMPTY`, with Java's own
       rebuild-on-disconnect. **The tail**: `CustomGroundVisuals`/`CustomWallVisuals` are
       transcribed into `cityBossVisuals.ts` (`city_boss.png` was vendored but never loaded)
       with two scene layers and the three examine branches, pinned in `verifyVault.mjs`
       (stairs run, throne rows, pedestals, skull piles, pillar pairs, shadow rows,
       name-implies-drawn); and Prison's `addCagesToCells()` scatters Java's own five cells
       off the `seedCurDepth()` substream (`spdSeedForDepth` *is* that seed, same scramble,
       same call order - so these are Java's cells, not an approximation), re-rolled onto
       each transition repaint the way the three Java call sites do, and pinned the same way.
       Nothing open on this line.
- [x] Port the fixed Caves/DM-300 boss-floor layout at depth 15. **Correction, 2026-09-16: this
      floor's *base* terrain was wrong, and it was a hole out of the boss arena, not a look.** Java
      fills every level whose `feeling` is not CHASM with `WALL` (`Level.setSize()`, and no boss
      level sets a feeling), so the Caves arena is floor carved out of solid rock with the five
      explicit chasm strips of `build()` as its only pits. This port built the whole floor over a
      CHASM base instead, which left **34 walkable cells of the arena and its entrance corridor
      next to a pit** where Java has wall (452 stray pits in total) - and since this port lets the
      hero step into a chasm (`canStepOnto`'s pit branch), the hero could fall out of the boss
      floor mid-fight. Fixed by the `WALL` base plus Java's own five strips painted in its own
      order, which also brings the pit count from 584 to Java's 132. Pinned in `verifyVault.mjs`
      (no pit outside Java's strips, no walkable cell bordering one - both proven load-bearing by
      restoring the old base and watching them fail). **Found with it: the pickaxe gate was a depth
      range, not Java's condition.** `Hero.java` 1913 mines only where
      `Dungeon.level instanceof MiningLevel` - the mining *branch* - while this port allowed it on
      every Caves depth 11-15, so the hero could tunnel through ordinary Caves floors and through
      this arena's own walls. Now gated on `miningBranchActive`, that `instanceof`'s exact
      equivalent here, with the pickaxe requirement kept; browser-verified live
      (`tools/scratch/caves-mining-gate-livecheck.mjs`, 5/5: closed on a real depth-11 floor with a
      real pickaxe and a real wall step that leaves the wall standing, open inside the branch where
      the same wall comes down, and closed again on leaving). See `PORT_COVERAGE.md`'s Caves rows.
- [x] Port the fixed City boss-floor layout at depth 20.
- [x] Port the fixed Halls/Yog boss-floor layout at depth 25.
- [x] Port the fixed final vault/endgame layout at depth 26.
- [x] Port Prison/Tengu's real `START -> FIGHT_START` trigger, **and the `FIGHT_START` repaint it
      turned out to depend on**. Tengu is now not a live actor at all until the hero's own move
      lands past his locked door (`progress()`'s `case START:`, fired from `occupyCell`), spawned at
      Java's `tenguCellCenter` (10,27) with the real free-neighbour fallback and the abandon-and-retry
      when there is none; the door the iron key just opened is re-locked behind him, and
      `populate()` no longer spawns him on entry. That re-lock only works because the two later
      transitions reopen the door - so `enterTenguPauseMap()` now wires `setMapPause()` at the
      half-health beat (the one map repaint this file previously claimed was done while
      `prisonBossPause()` was called from nowhere), and the death transition re-places it for
      `setMapEnd()`'s own walkable exit. Browser-verified on the built game with 15 assertions
      (`tools/scratch/tengu-start-livecheck.mjs`): the hero *walks* from the arrival cell down the
      hallway, spends a real iron key on the door, steps in and Tengu appears, and each of the three
      transitions leaves its own destination reachable. See `PORT_COVERAGE.md`'s Tengu rows.
      Still open, all previously-stated simplifications of this fight rather than new gaps: Java's
      remove-then-re-add "he's vanished" beat during the pause, `clearEntities`' heap/mob/plant
      destruction and `cleanMapState()`'s blob/trap clearing at each repaint (the dart traps are
      deliberately kept), `seal()`'s own `LockedFloor` buff, the `BOSS_CHALLENGE` badge (tracked as its
      own item in section 6 - it is not a stray flag, it is a whole unported badge rule), and the
      wool/PUFF/music presentation.
- [x] Port the remaining Caves/DM-300 arena decoration. **Done 2026-09-16**: the gate's
      `CustomTilemap` dressing (`CityEntrance`, `EntranceOverhang`, `ArenaVisuals`) is now ported, so
      the entrance region and the arena's wiring render as they do in Java instead of as bare tiles -
      the sheet they draw from (`caves_boss.png`) was not even loaded before. Written up in
      `PORT_COVERAGE.md`'s own `CavesBossLevel`'s three custom tilemaps` row; the pass also found and
      fixed four real bugs on the way (two integer-division readings in the ported frame tables, the
      pylon cells being force-painted `EMPTY`, which made `updateState()`'s whole pylon branch dead,
      and the gate rect read inclusively - six gate cells where Java has five, which put one extra
      cell into `activatePylon()`'s energy set). **The `CavesPainter` claim this line used to carry
      was wrong twice over and is now corrected, not deleted:** there *is* a decoration pass to
      reproduce - see the item directly below - and the entrance's EMPTY/EMPTY_SP/STATUE/EXIT fills
      are not hand-matched rects but Java's own `Painter.fill` calls from `build()` transcribed one
      for one. What remains of this item's *subject* is deliberate and recorded: Java's gate is solid
      `CUSTOM_DECO` and blocks the exit corridor until `unseal()` breaks it, while this port's is
      walkable from the start (`SIGN` -> floor) - kept even now that `unseal()` is ported (see the
      auto-descent item below), since solidity would need a per-cell SOLID channel this port has
      no form of. The gate's broken frames (`32..36`) appear at `unseal()` through the arena-visuals
      re-map.
- [x] Port `CavesPainter.decorate()`'s boss-floor pass, which decides this floor's floor-deco and ore
      veins. **Done 2026-09-16.** It is two whole-level scans (an `EMPTY` cell with a wall neighbour
      becomes `EMPTY_DECO` on `Random.Int(6) <= n`; `generateGold` paints `WALL_DECO` on
      `Random.Int(4) == 0` above a floor tile) and they run even with a null room list, so
      `CavesBossLevel.build()`'s `new CavesPainter().paint(this, null)` was never the no-op an earlier
      note here called it: the port was one *parent-stream* draw short of Java from that point on
      (`Random.pushGenerator(Random.Long())`, whose substream the scans then draw from). The floor now
      runs it at Java's own position - after the entrance/corner stamps, before the chasm strips, which
      is where the scans must read the map - reusing `decorateStandaloneCaves`, the same function
      `MiningLevel` already ran, which `cavesPainter.ts`'s regular-floor `decorate()` now calls too
      rather than keeping a second copy (so one implementation serves the regular floors, the boss
      floor and the mining branch; the light `cavesDecorate.ts` exists so a fixed-layout floor does not
      have to pull in the room-graph pipeline to reach it). Measured at seed 42: 95 `EMPTY_DECO` and
      13 `WALL_DECO` cells, with the pylon mechanic's own terrain untouched (132 pits, 40 water, 36
      traps, 5 gate cells, 81 energized cells). Pinned in `verifyVault.mjs` as a regression pin, so
      dropping the call fails the suite.
- [x] Port City/Dwarf King's throne geometry and Imp shop. **Done 2026-09-16, with the
  blocking `unseal()` landed in the same pass.** The full 1/2/3-phase fight script was already
  live and browser-verified (exact summon/ability cooldowns, the P2 shield/wave schedule, the P3
  viscosity-deferred damage, the Crown drop). The throne room is now `CityBossLevel.build()`
  statement for statement (entrance room, diamond with margins, statues, pedestals, exit
  hallway, Imp shop base marks, pillars, `CityPainter` scatter - see the re-reading item
  above), the `seal()` half locks the bottom door behind the hero on approach
  (`checkCityBossSeal`, persisted like the other seals), and `applyKingDeathUnseal()` unlocks
  both doors and spawns the shop when `Imp.Quest.isCompleted()`. **Stated simplifications:**
  the `CustomGroundVisuals`/`CustomWallVisuals` tilemaps stay unported (presentation over the
  same terrain).
- [x] Port the last few Halls/Yog details. **Done 2026-09-16, with the one blocked clause moved to
      where its blocker lives.** The flame/shadow arena visuals - `HallsBossLevel`'s
      `CenterPieceVisuals`/`CenterPieceWalls`, two fixed 9x8 blocks of `halls_special.png` art over
      the arena, one on each side of the wall layer - are now ported (`hallsBossVisuals.ts` and two
       scene layers, pinned by a `verifyVault.mjs` check and browser-verified live); `unseal()`'s own
       portal/archway variant is transcribed with them and is swapped in live by
       `applyYogDeathUnseal()`. Phase-0 dormancy was **already live and is now documented as such** rather
      than listed as missing: `takeYogTurn`'s phase-0 branch owns Yog's whole turn, keeps it
      invulnerable, notices only once `fov.isVisible` covers it, and then yells, sets phase 1 and
      rolls fresh cooldowns - Java's `Dungeon.observe()`/`notice()` pair, whose boss-bar half has no
      UI here and whose music Java starts on the notice while this port starts it on floor entry.
      **The clause this item used to carry was mis-worded twice**: it is not a "Light artifact" and
      not a zap-weakening - Java's `YogDzewa.updateVisibility()` shrinks the *hero's* sight to Yog's
      own arena radius (`4 - (phase-1)`, floored at 1, and 2 under the Darkness challenge) and
      exempts a hero holding the **`Light` buff**, which in SPD comes from a **Torch** - an item
      class this port has no form of at all, so the exemption cannot be exercised yet. It now sits in
      section 1's missing-item-classes item, next to Torches themselves; the shrink itself, and the
      two-phase DeathGaze, are live and browser-verified - see `PORT_COVERAGE.md`'s Yog rows.
- [x] Port final-vault Amulet placement at Java's `AMULET_POS` (depth 26, x=8, y=12).
- [x] Port final-vault endgame-specific terrain, custom visuals, and compass behavior.
      `src/spdLevelGen/vaultVisuals.ts` plus a scene layer transcribe `CustomFloor.create()` statement
      for statement (cursor arithmetic, candle cluster, `tileVariance`/`amuletObtained` variants, the
      two `CenterPiece` stamps), the `EMPTY_DECO` scatter sits at its exact stream position in
      `lastLevel()`, and `create()`'s solid override is real via a new `SOLID` terrain kind - which
      also fixed the hero arriving on `(9,56)` instead of Java's transition cell `(8,54)`.
      `verifyVault.mjs` pins the transcription and `tools/scratch/vault-livecheck.mjs` proves it
      live. **Not ported, stated**: Java's `discoverable = false`/`visited = true` pre-seeding for
      the entrance rows, which this port's terrain-derived fog has no per-cell channel for.
- [x] Stop dungeon music on entry to the final vault, matching `LastLevel.playLevelMusic()`.
      `SpdAudio.vaultMusic`/`winMusic` play `THEME_FINALE` on loop until the Amulet is taken, then
      swap in the title pair (`THEME_2`/`THEME_1`, the reverse of `TitleScene`'s order);
      `theme_finale.ogg` is copied byte-for-byte out of the tag.
- [x] Remove the auto-descent and implement real victory transitions. **Done 2026-09-16:**
  Java never auto-descends, and now neither does this port - no boss death advances the depth
  directly any more. Each level's own `unseal()` runs at its boss's death and reopens a real,
  walkable exit: `applyGooDeathUnseal()` restores the drowned entrance, `applyDM300DeathUnseal()`
  restores the walled entrance, breaks the gate's five cells, clears the pylon energy and
  re-maps the arena visuals to the broken frames, `applyKingDeathUnseal()` unlocks both arena
  doors and spawns the Imp shop when the quest is complete, `applyYogDeathUnseal()` restores
  the entrance, sets the `EXIT` tile and swaps the centre pieces to their portal/archway
  variant, and Tengu's `setMapEnd()` transition already worked this way. Each opens
  `hasStairs`/`stairs` at Java's own exit cell, so the hero walks out through the ordinary
  stairs path (which is also what persists the unsealed floor); the unsealed set is
  run-persisted with paint writes re-applied and stairs repaired after `restoreFloor`.
  Measured per floor (`tools/scratch/boss-reachability.mjs`, a flood fill from entrance to
  exit): depths 5, 10, 15 and 25 each have their seal ported and a real reachable exit once
  their fight ends - depth 10's own exit was only *really* reachable after the 2026-09-16
  layout fix above, since the flood fill reaches it now from the cell `setMapEnd()` puts the
  hero back in (pinned in `verifyVault.mjs`); depth 20's exit is reachable once
  `CityBossLevel.unseal()` unlocks its doors, which now happens live. Note the tool only
  measures depths whose own map carries an EXIT tile, so depth 10's entrance-to-exit half is
  covered by the pinned flood-fill checks rather than by it. **Stated simplifications:**
  the `LockedFloor` buff (the stairs gate on the boss's death instead), presentation-only
  halves (particles, music fades), and the King's Crown still granted to the bag rather than
  dropped (it has no ground-pickup path, unlike the Amulet, which the vault's own entry now
  spawns, guarded against re-entry minting a second).

## 12. Build and toolchain (closed 2026-09-18)

Moved here from `ROADMAP.md` with all checkboxes checked. Original body follows unchanged:

- [x] Check Rollup code-splitting (`build.rollupOptions.output.manualChunks`, https://rollupjs.org/configuration-options/#output-manualchunks). **Closed 2026-09-18 as a deliberate non-adoption**: the 28 MB `game.js` is 57% inlined base64 assets (192 `data:` URIs), which must ship regardless, so `manualChunks` changes the file count rather than the total bytes - while breaking the single classic-`<script>` `file://` model (one entry tag rewritten by `tools/emit.mjs`, no loader, no fetch) for zero local-load benefit. The >500 kB warning is accepted and recorded in `vite.config.ts`'s own comment.
- [x] Check MWL "native" compiler usage. **Closed 2026-09-18: already on the recommended path, nothing to adopt.** `tools/compile-mwl.mjs` drives the framework's own `mwg/mwl` library (`compileSources`, `validateCatalog`, `contentCatalog`, deterministic `compileAndEmitSources`), and its game-owned extras (cross-table validators, the four extra emitted modules in `ARTIFACT_PATHS`) are exactly what `mwg/tools/mwl.mjs`'s own doc comment prescribes over the CLI's intentionally-closed `build` (standard three artifacts only): a game's own small script against the public library API *is* the extension point, and this port already is that script.

## 7. Replace simplified terrain and status mechanics (closed 2026-09-18)

Moved here from `ROADMAP.md` with all 8 checkboxes checked. Original body follows unchanged:

- [x] Implement area-of-effect traps instead of single-target approximations. Explosive traps apply
      Java's reduced off-center blast damage to nearby creatures, and toxic, fire, shocking and storm traps seed the
      live area effects. **Remaining**: exact Java projectile presentation, terrain destruction, and
      cadence.
- [x] Implement chasm falling and traversal. `isChasmCell`/`fallThroughChasm` model the terrain;
      `Chasm.heroLand()`'s real Cripple + HP/HT-scaled landing damage and the Levitation bypass are
      ported. **Remaining**: source-specific Bleeding death badges/blood visuals, the feather-fall
      item, landing sound/camera shake. See `PORT_COVERAGE.md`'s `Chasm.java` row.
- [x] Implement water and terrain hazards. **Closed 2026-09-16 by auditing Java's own terrain table
      against this port rather than repeating "other hazards remain"**: `Terrain.java`'s flags carry
      exactly three behaviour classes - `PIT` (chasm), `LIQUID` (water) and `AVOID` - and each is
      accounted for. Water: `Level.java`'s per-turn hook (a non-flying char standing in `WATER`
      extinguishes `Burning`, matching `Burning.act()`) is ported for hero and monsters alike,
      collapsed to an immediate extinguish once the turn's DoT tick has landed rather than
      reproducing the exact one-turn-late timing; Ooze's own water interaction is ported too
      (CausticSlime/Acidic/FetidRat/Corrosion feed a real `ooze` buff instead of the shared `poison`,
      and standing water washes it off). Chasm: `Chasm.heroLand()`'s Cripple + HP/HT-scaled landing
      damage and the Levitation bypass (section 7's own chasm item). `AVOID` is **deliberately
      collapsed into `passable`** and that is the one real simplification here, now stated rather
      than implied: Java's `avoid[]` marks cells you may enter or path over without being ordinary
      floor (chasm, `TRAP`, `WELL`), and every one of its readers is either a `passable || avoid`
      test (`Char.java` 1256, `Hero.java` 1782, `WellWater.java` 89, `Dungeon.java` 1038,
      `Preparation.java` 288/293) or the flying exception to one (`Combo.java` 500's
      `flying && avoid`, which is exactly how a flyer crosses a chasm) - so a game that already
      treats those cells as enterable answers every one of them the same way, which this port does
      (`canStepOnto`'s pit branch, traps walkable). The one place it shows is `WELL`, which Java keeps non-passable and this port maps
      to plain floor (its own stated simplification, see `gameBridge.ts`'s mapping table). Also
      still unported, and tracked with the mining work rather than here: `MINE_CRYSTAL` and
      `MINE_BOULDER`, the two terrain kinds Java's pickaxe accepts alongside `WALL`/`WALL_DECO` -
      this port has no equivalent of either (see `canMineCavesWall`'s own comment). See
      `PORT_COVERAGE.md`.
- [x] Complete plant growth and plant interactions. Live: one-shot regional plant activation,
      Java-aligned single-target statuses, Sungrass healing-over-time, Warden-sensitive variants,
      Icecap/Rotberry blob diffusion, Dewcatcher's 3-6 distinct dewdrops, Seedpod's 2-4 generated
      seeds, Lotus seed preservation, Fadeleaf freeing a rooted hero (and teleporting movable mobs),
      non-hero plant activation, and Earthroot's real block *pool* (`HT` points absorbing
      `min(damage, (scalingDepth+5)/2)` per hit, ended by exhaustion or leaving the cell) - which
      also corrected the Entanglement glyph, previously modelled as a cripple lock on the attacker
      instead of the same pool on the defender. **Closed 2026-09-17:** teleport presentation - `ScrollOfTeleportation.appear`'s own visuals (TELEPORT sample when either endpoint is seen, `Speck.LIGHT` bursts at a visible non-hero departure and at the arrival when seen or hero, sprite 0-to-1 fade over 0.4s unless invisible) play through a shared `playTeleportAppear` at every random-teleport site (scroll, Fadeleaf hero/mob, Displacing/Displacement, Beacon zap, Blink, Golem, necromancer recall, PhaseShift), with the gating pinned in `verifySimulation.mjs` (`simulation/teleportAppear`); the stagger (3 particles over 0.2s) collapses to one burst and the camera-follow release has no counterpart. **Closed 2026-09-17:** TimeBubble per-char ownership - a mob stepping on Swiftthistle banks its own seven rapid turns (`Creature.timeBubbleTurns`, zero-cost through `monsterTurnCost`, ticked in `afterMonsterTurn`, persisted through save/load) instead of freezing the hero's world; the hero's global bubble and its delayed presses are untouched, and the mob's detach fires nothing since presses only ever land in the hero's bubble. **Closed 2026-09-17:** Sungrass's monster
      `Health` pool and Earthroot's monster armor pool are now the real Java shapes
      (`simulation/plantPools`, granted in `triggerMobPlantAt`, ticked/absorbed in
      `takeMonsterTurn`/`attack()`, persisted through save/load), and the full dew-collection rules (triangular Dewcatcher/Seedpod counts, entrance-cell exclusion; heap-stacking stays with the stacking-heaps item), the `HazardAssistTracker` system (50-turn mob mark from every modelled hazard producer, 10-assist badge), and exact teleport destinations (respawn-cell FOV/secret/pit constraints on the shared search, `IMMOVABLE_KINDS` mob gate, PhaseShift wander-beckon, TimeBubble disarm-on-transition). See `PORT_COVERAGE.md`.
- [x] Implement the remaining Java seed and dew behavior in high grass. **Closed 2026-09-16** once the
      three things it named were each checked rather than carried: the waterskin/dewdrop interaction was
      already ported and exact, the boss-challenge flag was a whole unported badge rule (now its own item
      in section 6), and the furrowed visual was reachable-but-collapsed and now draws its own art. The
      one genuine remainder, Java's `fx` bolt animation for the growth cone, is the *wand's* presentation
      rather than seed/dew behaviour and is tracked with the wand's own row in `PORT_COVERAGE.md`.
      Original text follows. Live: real seed payloads and
      planting, `WandOfRegrowth`'s charge-scaled regional growth over Java's own `ConeAOE`
      (`src/mechanics/cone.ts`, a line-for-line translation), Lotus spawn/expiry/preservation, and
      Huntress furrowed state persisting across floor saves. **Corrected 2026-09-16: two of the three
      things this line listed were not gaps in *this* item, and one was not a gap at all.** The
      waterskin/dewdrop interaction is ported and exact (verified against `Dewdrop.doPickUp`/
      `Waterskin.execute(AC_DRINK)`: the drop goes into the flask while it has room, `dropsNeeded` is
      `missingHealthPercent/0.05` with the same `ceil(x - 0.01)` and `gate(1, …, volume)` clamp, the
      `SHIELDING_DEW` top-up makes the same shield `min`-trimmed heal split, and only the
      `VialOfBlood.delayBurstHealing()` clause is missing - that item does not exist here). The
      "Dwarf King's boss-challenge-badge flag" is not a grass gap at all: it is the whole
      **`BOSS_CHALLENGE` badge**, whose real rule is a *weapon-only* boss kill - `qualifiedForBossChallengeBadge`
      is set true at all five boss fights' starts (`CavesBossLevel`/`CityBossLevel`/`HallsBossLevel`/
      `PrisonBossLevel`/`SewerBossLevel`'s own `progress()`/`seal()`), cleared when the hero deals
      any damage that is not a plain weapon hit (each boss's `damage()` override: `DwarfKing.java`
      459-467 clears on unarmed-without-`RingOfForce`, on any `Wand` except `WandOfLightning`, and on
      a `ClericSpell`; `Goo`/`DM300`/`Pylon`/`Tengu`/`YogDzewa` have their own sites), and awarded at
      that boss's death - so it belongs with the badges, not here, and it is a real piece of work
      rather than a flag: this port's badge catalogue is its own smaller set (one boss badge per chapter,
      `src/badges.mwl`) with no `BOSS_CHALLENGE_1..5` in it, and clearing the flag needs a
      damage-*source* notion at every boss's damage sites, which this port's inline monster-damage
      paths do not thread today. What actually remains here is Java's `fx` animation for the wand's
      growth. **The furrowed visual is no longer simplified (2026-09-16)**: this line claimed the
      two states shared one frame, and `foregroundGrassFrame` shows they did not - it already
      returns Java's own cuts (`152`/`156` for `FURROWED_GRASS` against `151`/`155` for
      `HIGH_GRASS`), but nothing could reach the furrowed pair, because the renderer's terrain value
      collapsed both kinds onto the high-grass constant before consulting the raw grid. The live
      `visualTerrainAt` now answers `30` for a furrowed cell from the state the floor already
      persists, so a Huntress's trampled grass draws its own art; pinned two ways
      (`verifyVault.mjs` recomputes the four frame numbers, and
      `tools/scratch/furrowed-grass-livecheck.mjs` reads the live value, 3/3). What stays coarse,
      and is the stated remainder here: the *flat* ground layer still renders both kinds with one
      frame (`terrainFrameAt` returns the shared grass frame, where Java's
      `FLAT_FURROWED_GRASS` is its own cut) - only the raised/foreground overlay distinguishes
      them. **Complexity: S.**
- [x] Match hunger and starvation damage exactly (`Hunger.act()`'s real `partialDamage` fractional
      accrual and crossing-into-STARVING 1-damage hit, replacing the former flat "every 10 turns"
      guess). Java has no attack-delay/accuracy penalty while merely hungry beyond the log line, so
      there is no further penalty to match there. **Correction, 2026-09-19**: the starvation-damage
      curve above was right, but the hunger *climb rate* underneath it was a real, player-reported
      bug this line's own text never caught - `rings.mwl`'s `spdAdventureClock` authored
      `hunger: 10` per turn against Java's real `+1`, making a hero hungry/starving in 30/45 turns
      instead of the real 300/450 (both thresholds were always correct and unscaled, which is
      exactly what made the mismatched increment a 10x-faster bug rather than a harmless
      re-scaling). Fixed to `1`, with matching stale `10` defaults in `dungeonScene.ts`,
      `sceneSimulation.ts`, `gameSimulation.ts` and `simulation/hunger.ts` itself. See
      `PORT_COVERAGE.md`'s `Hunger.act()` row.
- [x] Match stealth, invisibility, surprise, and attack-delay systems exactly. Ported: sleeping
      wake-ups roll the real `1/(distance+stealth)` detection gated on the mob's own sight, with
      Silent Steps and levitation as their real never-wake immunities; the negative-buff wake (any
      real negative-type buff wakes a sleeping monster unconditionally, no roll, even out of sight);
      the WANDERING notice roll; persistent random-destination patrol state including save/load and
      piranhas' water restriction; and the whole invisibility half - `Preparation` is a real state
      (the attack's damage roll is replaced by the best of 1-3 rolls plus 10/20/35/50% at 1/3/5/9
      turns invisible, read before the invisibility dispel, and the execute fires only while it is
      up) plus its blink action (a real toolbar action attacking in place or stepping to the cheapest
      free cell beside a visible hostile, refusing an unreachable or rooted case with Java's own
      message). Surprise gating ported 2026-09-17 (thrown/unarmed/STR/flail plus the invisible
      disjunct, hero-only). **Closed 2026-09-17:** `Mob`'s wound-instead-of-surprise presentation
      wound-instead-of-surprise presentation (`Mob.defenseProc` - `HIT_STRONG` plus the red `Wound` slash with Preparation up, the `!` otherwise) and the ranged invisibility gate (`selectRangedTarget` skips invisible hero/allies, pinned in `verifySimulation.mjs`). **Closed 2026-09-17:** boss-specific ranged target migration - the Eye's `deathGaze` strikes every char on its beam (hero, ally or enemy) with the per-victim hit roll and 30-50 damage plus the `Aggression` rule, instead of the hero-only simplification; the Warlock-zap `Aggression` site stays unreachable-by-design (documented on the Aggression row).
      See `PORT_COVERAGE.md`'s sleeping/wandering and `Preparation` rows.
- [x] Implement shield decay. `Barrier.act()`'s real `min(1,shielding/20)`-per-turn proportional
      curve runs every hero turn against the shared `heroBarrier` pool, and `Blocking` owns a
      separate `blockingBarrier` pool with `ShieldBuff.shieldUsePriority = 2` draining before
      `heroBarrier`'s priority-0 pool in `absorbHeroDamage`, exempt from the proportional accrual,
      with max-semantics and an always-reset 5-turn timer (plus a load-time carve-out migration for
      pre-two-pool saves). **Remaining**: `HoldFast.buffDecayFactor()` scaling of both clocks and the
      `ProvokedAngerTracker` a fully-broken shield grants (both need the section 6 talent systems),
      and Healing-over-time beyond Sungrass.



## 1. Complete the item system (closed 2026-09-20)

Moved here from ROADMAP.md with all 15 checkboxes checked. Original body follows unchanged:


- [x] Wire `rollAffix`/`ENCHANT_TABLE`/`GLYPH_TABLE` into real item generation and equip.
      `generatedInventoryItem` now rolls one via `rollGeneratedAffix` (curse-pool pick when
      `generated.cursed`, weighted good-enchant pick when `generated.hasGoodEnchant`), and
      `equipWeapon`/`equipArmor` gained the real cursed-and-known equip-lock rings already had.
      Statistically (3000-trial roll distributions) and live (equip lock, cleanse, Barrier decay)
      verified. **Known cleanup, not urgent**: `equipWeapon`/`equipArmor` duplicate ~40 lines of
      shape and use inconsistent starting-gear sentinel checks. See `PORT_COVERAGE.md`'s
      "Enchant/glyph/curse assignment" row.
- [x] Port all remaining weapons, wands, rings, artifacts, bombs, alchemy, and crafting.
      **Closed 2026-09-19, after a full re-audit of every sub-bullet under this line (all already
      `[x]`) plus a fresh grep of `PORT_COVERAGE.md` for any "Not ported" row in this section's
      domain**: nothing genuinely unstarted turned up. What remains is exactly the set of already-
      stated, deliberate simplifications this line's own sub-bullets already name and accept as
      final (per the "iso is no longer the goal" policy) - `SpiritArrow`'s Sniper+DAMAGE-augment
      clause (no bow-augment system), the Wandmaker reward's missing wand +1 (wand power here is
      `weaponLevel`, with no per-wand level to hold it), `MagesStaff`/`SpiritBow` targets for the
      infusion pickers (neither is a port item), ammunition stack merging and the boomerang flight
      animation, and a handful of UI/data narrows on the shop-pricing and enchant/glyph rows - none
      of which need a new subsystem, and every one of which is independently `[x]` and cited above.
      Two real remaining gaps belong to *other* roadmap lines, not this one: `ClassArmor` as a
      distinct item (section 6's armor-ability line) and ally-owned weapon-driven `Statue` combat
      (section 5). Closing this line does not re-open either.
      Already done: all 13 real artifact classes, all 12 ring types, all 13 wand classes, and
      generic weapon/armor tiers/upgrades/curses/degradation, and the Duelist T-key weapon abilities
      (all 30 `MeleeWeapon.ability()` overrides with real magnitudes, Java's exact `Charger`
      economy - uniform 1-charge costs, level-based cap, time accrual, partial-first spends,
      post-use `COUNTER_ABILITY` refunds - and Java's setup turn costs, sneak and the charged
      shot free - no missile weapon has an ability at all. **Closed 2026-09-17:** damage-strike auto-target (see below).
      Strikes aim through the `TargetingController` (confirm latches `abilityAimTarget` and re-enters `useWeaponAbility`; cancelling spends nothing), replacing the nearest-visible-enemy auto-pick.
      `VARIED_CHARGE` (no such talent here) and brawler's stance (no such buff); the stale
      ability/talent desc text (catalogue refresh, not mechanics); the alchemy pot's ingredient choice is live (recipe picker plus follow-up ingredient/unit pickers over the bag - the slot-window chrome stays simplified); and the
      shop-stock items that used to have no item class here at all (Torches, Tipped Darts, the Ankh,
      Java's `ChooseBag` pick) - all four now exist as real items: the bags as ownable, priced,
      tradable goods with the real pick (their container behavior stays with the inventory-windows line). **The Torch carries one more thing beyond itself:** SPD's
      `Light` buff, which `YogDzewa.updateVisibility()` checks before shrinking the hero's view
      distance to the arena's own radius - so that fight's dim-arena rule is fully implemented here
      (the shrink is live) and its `Light` exemption is live (`useTorch` lights the buff; the Yog view-radius rule skips the shrink while lit). **Complexity: L.** The weapon-ability system was the one
      cross-cutting piece and is now live (see PORT_COVERAGE.md's ability row); what remains here is narrow gaps.
- [x] Port the remaining potions. All 12 generator potion classes now have their own branch
      (Levitation, ToxicGas, ParalyticGas, Haste, Frost, and the `LiquidFlame`/`Invisibility`
      id-mapping bug fixed), each backed by its real blob or buff. The historical "silently falls
      through to Purity" bug class is closed, with a `console.warn` guard on the fallback. See
      `PORT_COVERAGE.md`'s potions row.
- [x] Port the remaining scrolls. Recharging, Teleportation, Terror, Retribution (minus
      `Blindness`, which has no seam here) and Transmutation (Simplified) are live, plus the
      `MirrorImage`/`MagicMapping` id-mapping bugs. A real generic item-picker panel
      (`openItemPicker`/`chooseItemPicker`) now serves Transmutation and the three picker-driven
      runestones. **Remaining**: exact `changeItem` coverage for exotics/trinkets/equipped gear -
      owed with section 1's item-system completion, since those items must exist as distinct
      ported items first (missile/tipped-dart/wand/pickaxe rerolls ported 2026-09-17).
      See `PORT_COVERAGE.md`'s updated row.
- [x] Port the remaining enchantments and glyphs, and complete their executable behavior. All 42
      (13 weapon enchants, 13 armor glyphs, 8 weapon curses, 8 armor curses) have real, live proc
      logic; the 16 curse definitions are authored in `src/content/curse-rules.mwl`. Unstable's
      delegate list is guarded both ways (item suite asserts it equals Java's `randomEnchants`
      array; `tools/scratch/unstable-delegates-livecheck.mjs` drives 440 real swings). **Remaining**:
      the non-sleeping FOV-binary `seesHero` path is still simplified, so `Obfuscation` contributes
      to sleeping detection only. See `PORT_COVERAGE.md`'s enchant/glyph/curse row for the 20 live
      assertions and each mechanic's citation.
- [x] Implement weapon augments. A real `stoneOfAugmentation` item, `useStoneOfAugmentation()` bag
      action and `chooseAugment()` choice panel, live end-to-end verified (Speed → `weaponAugment`
      `'speed'` → `getActionTurnCostMod()` 1 → 0.8). Auto-targets the equipped weapon rather than
      Java's item-picker, this port's convention for "use item on another item". **Simplification**:
      Java's stone also grants a genuine bonus weapon-upgrade level, not reproduced (this port's
      upgrade path is tier-based, with no free-standing "+1 level" primitive). See `PORT_COVERAGE.md`'s
      enchant/glyph row.
- [x] Port three more runestone (`Cat.STONE`) types: `StoneOfFear`, `StoneOfDeepSleep` and
      `StoneOfShock`, each with its own id and use-action. All three auto-target the nearest visible
      enemy (no map-click cell-targeting existed at the time), so they only ever affect an enemy.
      **Stated simplifications**: DeepSleep is instant-sleep rather than Java's gradual
      `Drowsy`/`MagicalSleep`; Shock uses a Chebyshev-distance-2 circle rather than Java's wall-aware
      `PathFinder` flood fill, and this port's shared 3-turn `paralysis` rather than Java's 1 turn.
      Browser-verified live. **Correction from this pass, worth noting**: the 12th runestone type is
      real Java's `StoneOfDetectMagic`, not the `StoneOfDisarming` an earlier draft of this line
      named - that class does not exist in SPD at all.
- [x] Port a fourth runestone type, `StoneOfBlast` -> `stoneOfBlast` (`useStoneOfBlast()`). Real
      Java's `activate()` is a `Bomb.ConjuredBomb().explode(cell)`: this port reuses the same
      Chebyshev-distance-1-circle approximation `StoneOfShock` makes, substitutes `this.depth` for
      `scalingDepth`, and routes the hero's own share through the existing `absorbHeroDamage`/`kill`
      path. **Not reproduced**: the terrain-destruction/heap-triggering half of the real explosion -
      this port has no equivalent call from an item-use site. Browser-verified live (radius cutoff,
      hero included in the blast, stack decremented by 1).
- [x] Port two more runestone types, `StoneOfBlink` and `StoneOfClairvoyance`, plus
      `StoneOfEnchantment`/`StoneOfIntuition`/`StoneOfDetectMagic` and Flock/Aggression - 10 of 12
      real runestone types, with the generator table now using the real `StoneOfDetectMagic` class.
      **Stated simplifications**: Blink collapses to the shared `randomFreeCell` (Java's short aimed
      hop is lost); Clairvoyance centres on the hero and reproduces DIST=20 as a plain Chebyshev
      circle; the picker is bag-only with no exotics. Aggression's boss/miniboss shortening and the
      marked-target half-damage branch are both real and live (with a new `miniboss` actor flag).
      Browser-verified live. See `PORT_COVERAGE.md`'s runestone row.
- [x] Implement complete weapon and armor tiers, transfer formulas, upgrade formulas, curse
      infusion, and degradation. Includes the Blacksmith's reforge (persistent favor, progressive
      costs, level preservation, one-item consumption) and its harden service, the Warrior's seal
      transfer/detach (`Armor.doEquip()`, `AC_DETACH`), and the curse-infusion bonus as Java's
      *virtual* `1 + level/6` in `level()` rather than a baked level. Both infusion pickers'
      candidate sets are now Java's real predicates (`MagicalInfusion.usableOnItem` =
      `isUpgradable()`; `CurseInfusion.usableOnItem` = equipable+upgradable, `Wand` or `SpiritBow`),
      resolved over this port's ids in `src/items/itemKinds.ts`, and both play their real
      presentation (`burstShadowUp`, the `READ`/`CURSED` samples). **Not covered by this line, and
      never was**: Java's `MagesStaff`/`SpiritBow` targets, which are not port items at all. See
      `PORT_COVERAGE.md`'s infusion, seal and hardening rows.
- [x] **Correction, 2026-09-14: this bullet's entire premise was stale.** It claimed Kinetic,
      Blooming, Projecting, Affection, AntiMagic, Camouflage, Obfuscation and Potential were all
      still unported stubs, each blocked on a subsystem this port had not built. Every one is
      implemented - including `Projecting`, which turned out to have no "line-AoE geometry" to build
      at all (real `Projecting.proc()` is a no-op; the entire enchant is `Weapon.reachFactor()` and
      `MissileWeapon.throwPos`, both already implemented). Nothing in this list needed a new
      subsystem by the time it was checked.
- [x] Replace simplified missile durability and wand recharge behavior with the Java formulas. Wand
      recharge is `10 + 40 * 0.875^missing` with Recharging's bonus and refunds separated from
      passive recharge; missile durability/damage/upgrade levels are exact against tag `v3.3.8`
      (per-type `baseUses`, the `1.5^level` scaling, `durable-talent` `1.25+0.25/point` applied only
      while the talent is actually taken, rounded usages ≥100 costing 0, hit-only wear with the real
      break warnings, uncapped missile levels via SoU). `wieldMissile` now switches which class the
      ammo model tracks, so per-class damage, durability and the three real `proc()` overrides
      (Bolas/Tomahawk/FishingSpear) all follow the wielded item. `HeavyBoomerang.CircleBack` is
      ported (5-turn return, hero pickup / throw at a squatter / drop). The ranged accuracy factors
      (`accuracyFactor * adjacentAccFactor`, 0.5 at adjacency) and the last-missile confirm window
      are live and browser-verified. **Three stated reductions remain**, each recorded in
      `PORT_COVERAGE.md`'s `MissileWeapon` row: ammunition stack merging (a fungible ammo counter has
      no per-stack identity to merge), `augment.delayFactor` and the MagicalHolster multiplier (no
      per-missile augmenting, no holster), and the boomerang's flight animation (Java tweens a
      `MissileSprite` home; this port resolves the return with SPD's own pickup line).
      `SpiritArrow.accuracyFactor`'s Sniper + DAMAGE-augment clause also stays unported - no bow
      augment system to read. **Complexity: S** for those remaining reductions.
- [x] Implement identification appearance randomization. Potion and scroll appearances are shuffled
      once per seeded run, pre-drawn without disturbing later gameplay RNG, and persisted through
      save/load.
- [x] Implement full shop pricing, buyback shelves, and wealth modifiers. **Closed 2026-09-17: the last two named halves are done - the stats line now carries Java's real STR sentences (`weaponSTRReq`/`armorSTRReq`/`missileSTRReq` in `src/items/strReq.ts` with the `too_heavy`/`excess_str` suffixes, pinned in `test:items`), and the "wand charges" half turned out not to exist in Java (`WndTradeItem` renders `item.info()`, which carries no charges - they live in `status()`), so it is recorded as a non-gap rather than built.** Pricing, shelf stock, the
      buyback shelf, and the real trade window's sell-button rules are all in place (see
      `PORT_COVERAGE.md`'s `Shopkeeper` + pricing rows). **The buying half no longer charges on a
      step (2026-09-16)**: this port used to spend the hero's gold the instant they set foot on a
      priced stand, where Java shows `WndTradeItem` and charges only when its `buy` button is
      pressed (and disables that button while the price exceeds the hero's gold). Stepping onto a
      stand now opens the port's trade window - the same generic picker the keeper's own window
      uses, one row labelled with SPD's real `windows.wndtradeitem.buy` string and the price -
      cancelling costs nothing and leaves the stand priced and unbought, and the purchase itself
      stays in `groundPickup.ts` so the window only decides *whether* it happens. An unaffordable
      stand opens nothing. Browser-verified live (`tools/scratch/shop-stand-purchase-livecheck.mjs`,
      7/7). **The window's item-info body is now ported too (2026-09-16)**: the picker gained a body
      block (Java's window is `WndTradeItem extends WndInfoItem`, so its body is the item's own
      description above the buy button), filled from `itemDescription(id, sourceClass)` plus `itemStatsLine` - the MWL
      `descriptionKey` tables first (which is what gives a generated-gear heap its gear's own text),
      then the SPD catalogue's `items.<class>.desc`; the keeper's shelf rows open the same body in their own
      detail window above the buy row (browser-verified live, `keeper-shelf-detail-livecheck.mjs`, 4/4).
      Remaining before the close-out (now done, see above): STR requirements and wand charges on the stats line (no STRReq system, no per-heap wand
      state, so those two halves stay unshown); the `extraThrownLeft` sell warning, which IS live for upgraded
      missile stacks holding extra throws.
      The Ankh is fully stocked and functional (one per shop, the BLESS action, the blessed revive, and the
      unblessed `WndResurrect` keeps window), and so is the `ChooseBag` pick (one bag per shop off the real scoring rule, bought live) - the one genuine remainder, the bags' container behavior, belongs to the
      inventory-windows line below.
      **Complexity: S.** A handful of narrow, independent UI/data gaps, none needing a new system.
- [x] Implement Timekeeper's Hourglass sand-bag state and its level-generation effects. The
      identified/uncursed inventory state follows Java's depth-specific shop percentages, sand bags
      upgrade and persist on the hourglass, concrete item identities survive the level/save bridge,
      and the active time-freeze action is wired into the turn scheduler. Stasis, recharge cadence
      and exact artifact presentation stay with the broader artifact-system work.

## 11A. MWG framework backlog (separate repository; roadmap only) (closed 2026-09-20)

Moved here from ROADMAP.md with all 23 checkboxes checked. Original body follows unchanged:


This section is a list of generic proposals for the independent `@datamoc/mw_games` project. It is
intentionally not an implementation plan for this repository: **do not add SPD names, Java formulas,
item values, dungeon rules, sprites, or other GPL game content to MWG.** If one of these proposals
is accepted upstream, this port may consume the published API later and must still keep its
game-specific rules and adapters here.

A checked box here records that MWG delivered the capability, **not** that this port consumes it yet
- the port-side adoption each one still owes is named inline. Pin history: 0.7.7 shipped its items
278-282; 0.7.8 was a patch whose every change lies outside this port's surface; 0.9.0 shipped P3/P4/
P9/P11/P12; 0.9.1 added canonical save/replay and lockstep primitives, which this port does not yet
adopt (its scene state and callback-based world adapters do not satisfy the serializable
command/state boundary those require). The five transitional `SimulationRuntime` adapters use MWG `createHandles()` for callback-backed commands, share `Random.active()` with the global stream, and set `journal: null` because live handles make recorded commands non-replayable; the existing local save/restore path remains authoritative.

- [x] **Keep using the existing generic primitives.** `Scheduler.add(actor, delay?, priority?)`,
      `EntityRegistry.add(entity, requestedId?)`, `Inventory` nested containers and instance state,
      `craft()`'s atomic recipe transaction, `ParticleEmitter.frames`, `Blob.spread(open, spread?,
      decay?)`, `TerrainKind.flags`, and MWL's typed tables/references/deterministic emission. 0.7.7
      adds further ready-made primitives the port can adopt as it reaches them (not proposals, so
      not listed individually): the missing UI widgets (`Slider`/`Checkbox`/`Spinner`/`Dropdown`/
      `TextModel`/`DataTable`/`TreeView`/`ScrollBox`), `Layout`/`Skins`, `StoryScreen`/
      `StorySequence`, the battle-UI models, positional audio, IME text input, and MT19937.
- [x] **P0 - Generalise `MultiTurnBeam` traversal.** *Shipped in 0.7.7 (item 278).* **Adopted for
      Tengu's fire cone**: the hand-rolled `tenguFire.cells` ring state is replaced by a per-creature
      `MultiTurnBeam` whose `fronts` resolver carries Java's exact ring rule and whose `onCell` seeds
      the port's fire field, with `restoreFloor` rebuilding the live beam (old saves load by dropping
      that cone, not crashing). The Yog death gaze is deliberately left alone: it is an
      aim-one-turn/fire-the-next effect here and in Java, so `MultiTurnBeam` is not its shape.
- [x] **P1 - Add generic particle spawn bounds.** *Shipped in 0.7.7 (item 279).* **Adopted** for the
      title flame: the column now births across a 4x3 ellipse instead of a single point (the
      `heightLimit` clamp is still unmodelled). The colour-only sparks stay local (a `ParticleEmitter`
      tints per emitter, not per particle), and the hand-rolled decoration spots are converted.
- [x] **P1 - Add a renderer-neutral grid targeting controller.** *Shipped in 0.7.7 (item 280), now
      the single biggest adoption in this section.* `roguelike.TargetingController` is **adopted for
      the six cell-aimed runestones** (Fear/DeepSleep/Shock/Blast/Blink/Clairvoyance) through a
      `beginAiming`/`confirmAiming`/`cancelAiming` trio plus a world-space preview overlay: a click or
      the arrow keys picks the cell, an illegal cell is refused with the real "nothing to target"
      line, and nothing is consumed until a legal cell is confirmed. Also adopted for aimed
      disintegration wands, thrown weapons (with a game-owned validation hook, so cancellation
      consumes neither ammo nor a turn), bombs, and the creature-targeted wands (keeping each wand's
      ally/guardian eligibility in its validation hook). **Remaining**: empty-cell area targeting.
- [x] **P2 - Add reusable tabbed, paginated list primitives.** *Shipped in 0.7.7 (item 281).*
      `ui.TabbedList`/`ListTab` is a renderer-free tabbed, filtered, paged list with selection and a
      detail/close state over caller-supplied rows; the page is derived from the selection, so the
      two cannot disagree.
- [x] **P2 - Add a documented event-to-presentation sequencing recipe.** *Shipped in 0.7.7 (item
      282).* `simulation.EventPresentation` documents the `SimulationRuntime` -> `PresentationQueue`
      tie: command result, animation lock, scheduled secondary actor, cancellation, and save/load
      that resumes idle.
- [x] **P2 - Author non-monster asset references in MWL.** **Shipped in MWG 0.8.1 and adopted.** The
      generic asset-attribute contract accepts these references, and this port uses
      `src/content/asset-references.mwl` for terrain/effect atlas sources plus the generated
      `itemAssetSources` table for the item atlas; `images.ts` validates the emitted manifest against
      the bundled files before loading them. Item-specific frame metadata is already authored in
      `item-rules.mwl`; only its Pixi frame cutting remains renderer-owned. The older dead-end
      experiment in `tools/scratch/*.mwl` is retained as historical evidence.
- [x] **Before proposing further API changes, add framework-side acceptance tests and examples.**
      The 0.7.7 batch already carries its own renderer-free tests in MWG. Any new proposal needs the
      same: renderer-free determinism tests, a minimal example, save compatibility notes, and an API
      report entry in the MWG repository. This port should only add an adoption checkbox here after a
      released version exists and has been checked against its declarations. **Closed 2026-09-19:**
      the port side of that last sentence is now automated - `tools/verifyMwgCompatibility.mjs`
      pins adopted-surface declarations plus a negative `tableReferences` probe in `test:mwg`,
      so an adopted-surface regression fails loudly at the gate instead of
      surfacing as a mistyped cast or a wrong runtime shape; `coneSector`/`ScreenEffects.sequence` stay
      deliberately unasserted (shipped, not adopted). **Historical correction (2026-10-05):**
      the next sentence reflected the 2026-09-19 state and is superseded. P1 shipped in MWG
      0.7.2; phase one of P2 shipped in `two-d/pixi-interop` 0.7.8. P21–P26 are now closed and
      adopted in 0.25.0; see `4MWG/IMPROVEMENT_PROPOSALS.md` for their acceptance and adoption
      evidence. See `PORT_COVERAGE.md`'s mwg-usage section for the port's current usage.
      **Complexity: S.**

### New proposals from the mwg-usage audit

Everything below is generic - no SPD names, values or art - and by this section's own rule an *API*
proposal wants renderer-free tests, a minimal example, save compatibility notes and an API report
entry in MWG before this port adopts it; P4 is doc-only.

- [x] **P3 - Re-export `extensions` and Pixi's built-in pipe classes from `two-d/pixi-interop`.**
      **Shipped in MWG 0.9.0 and adopted.** All 21 direct Pixi imports under `src/` migrated to
      `mwg/two-d/pixi-interop`, with the explicit `registerBuiltinPipes()` call kept as a defensive
      guarantee before the renderer is created. The remaining direct `pixi.js` dependency is
      intentional: MWG declares Pixi as a peer backend, so the application still supplies the single
      shared Pixi installation.
- [x] **P4 - Two shipped doc comments contradict each other; one over-claims.** **Shipped in MWG 0.9.0
      and confirmed against the installed package.** `Shape2D.d.ts` said `Container2D` "is a type
      alias, not something a game can `new`", while `Types2D.d.ts` re-exported it as "usable in both
      type and value positions"; and `pixi-interop.d.ts` presented built-in pipe registration as a
      universal import side effect, where what actually preserves them is Pixi's own `sideEffects`
      whitelist plus mwg's for `TintedSprite.js` - this port lost a whole session to a
      production-only `renderPipes[...] is undefined` failure in that area, and still registers all
      three pipes by hand.
- [x] **P5 - Pointer parity for `two-d/ui/ListView`. Shipped in MWG 0.7.9 (item 299).**
      `ListView.tapRow(index)` gives the exact select-and-confirm-in-one-step tap this proposal asked
      for. **Adopted 2026-10-05:** the key-binding list uses `ListView`; its row pointer handler
      delegates to `tapRow`, so pointer selection starts capture through the same path as keyboard
      confirmation.
- [x] **P6 - Let a game supply the compiled asset map. Shipped in MWG 0.7.9 (item 300).**
      `assets.setAssetMap(map)` hands `resolve`/`has`/`paths`/`isCompiled` a game's own path-to-URI
      map directly. **Adopted 2026-10-05:** `images.ts` registers Vite's imported data-URI map and
      resolves MWL-selected item atlases with the framework resolver; the manifest check still
      rejects an asset without a bundled URL.
- [x] **P7 - Compose, don't only prioritise, in `two-d/render/StatusVisuals`. Shipped in MWG 0.7.9
      (item 301, a breaking change).** `StatusVisuals` now composes every active status's colour
      additively (each channel clipping at 1), never writes the multiply `tint`, and gained
      `flash(color, strength, duration)`. **Adopted 2026-10-05:** creature identity tints and the
      Java `CharSprite.flash()` 50ms hit pulse now share `StatusVisuals`; its additive composition
      preserves ally identity through the timed flash without writing the multiply `tint` channel.
- [x] **P8 - A phase/sequence API for `two-d/render/ScreenEffects`. Shipped in MWG 0.7.9 (item
      302).** `ScreenEffects.sequence(steps)` chains `fadeOut`/`fadeIn`/`flash`/`hold` phases as one
      call, `update` returning false at every step boundary and true only once the whole sequence
      finishes - exactly the hold-then-fade-back shape this proposal asked for. **Resolved
      2026-09-16 as a deliberate non-adoption**: this port still hand-computes its own fade/hold/fade
      sequencing, because `ScreenEffects` is a flat colour wash and the interlevel curtain is a
      five-stop gradient - adopting it would trade a real visual detail for fewer lines (see section
      8's transitions item). A candidate for a future MWG proposal instead: a gradient/child-overlay
      hook for `ScreenEffects`, which would make the adoption a pure win.
      **P5-P8 were missed by the 0.9.1 re-audit**, which checked the newer canonical save/replay work
      but did not re-walk this older, still-open list against what had shipped in between - a real
      gap in how this section's own maintenance was done, not a framework gap. `Camera.shakeScreen`
      (item 303, same 0.7.9 batch) had already been caught and adopted (P9), which is what makes this
      an audit-process miss rather than 0.7.9 being unreviewed entirely.
- [x] **P9 - A screen-pixel shake helper on `Camera`.** **Shipped in MWG 0.9.0 and adopted.** The
      Java shake wrapper now calls `Camera.shakeScreen(intensity, duration)`, preserving pixel-based
      amplitudes across camera zoom levels.
- [x] **P10 - Say what MWL row ids are scoped to, or make it configurable.** *Shipped in MWG 0.7.9
      (item 304).* `validateCatalog` takes `rowIdScope: 'file'`. This port stays on the global scope
      **deliberately**: its restating tables were renamed to table-unique ids instead, so a per-file
      scope would only weaken the gate, silencing a real same-file collision across tables.
- [x] **P11 - Let `tools/mwl.mjs` carry extra artifacts, or document the library path as the answer.**
      **Resolved in MWG 0.9.0 documentation.** The CLI remains intentionally limited to its standard
      artifacts; this port uses the public MWL library API for its game-owned modules and cross-table
      validators.
- [x] **P12 - A documented `file://` post-build recipe for bundler users.** **Shipped in MWG 0.9.0
      and adopted.** The port's build now calls MWG's packaged `classic-html` implementation to
      rewrite the Vite entry tag, retaining the source-page guard in `index.html`.
- [x] **P13 - An angular cone area, not only a snapped spray - shipped in MWG 0.8.0 (item 322), port
      keeps its own exact translation deliberately.** This port needs Java's `mechanics/ConeAOE`
      exactly (rays every 0.5 degrees, wall-truncated unions, a range clamp), whereas
      `roguelike.coneCells` snaps to the nearest of eight directions. MWG 0.8.0 added the generic
      `coneSector(level, from, to, { degrees, range })` this proposal asked for - but this port does
      **not** migrate its three live consumers (Regrowth wand, Fireblast wand, DM-300's gas check)
      onto it: `src/mechanics/cone.ts` mirrors Java's `float` precision, fills the inner ring at
      radius 4+ and keeps the rim/inner distinction, all of which the generic drops, so adopting it
      would be a fidelity regression. New cone attacks belong on the port's translation.
- [x] **P14 - Per-particle colour, jitter and curves in `ParticleEmitter` - shipped in MWG 0.8.0
      (item 323), adopted here on MWG 0.8.1.** The emitter used to interpolate `scale`/`alpha`
      linearly and take one `tint` for the whole emitter, which cannot express `Sink`'s per-particle
      random colour, `Torch`'s per-frame size re-roll, or `SmokeParticle`'s piecewise alpha. MWG
      0.8.0 ships all three halves (`tint` ranges, `ParticleCurve`, `flicker`); the migration is
      complete (one pooled emitter per spot, FOV gating retained, WaterEmberLayer keeping Java's
      per-cell randomized delay) and browser-verified. The torch halo and well ripples remain
      separate presentation layers because they are not particle pools.
- [x] **P15 - A blocker layer for `Window` - shipped in MWG 0.8.0 (item 324), adopted.** Java's
      `Window` adds a full-screen `PointerArea` under its chrome whose click runs `onBackPressed()`
      unless the click landed on the chrome itself - what makes an outside click dismiss a window and
      what stops a window over a map or toolbar from letting clicks through. MWG's `Window` now takes
      `blocker: true` for exactly this, so every `Window` construction site passes it and the local
      `src/ui/blockingWindowStack.ts` subclass is deleted.
- [x] **P16 - Say who owns the keyboard when a scene and a `WindowStack` both listen - shipped in MWG
      0.8.0 (item 325), adopted.** `WindowStack.handleAction` is now public and the stack's own class
      doc prescribes the chain (`stack.handleAction(action) || myOwnHandling(action)`), which is what
      both scenes do now, keeping `main.ts`'s `blocksWorld` guard and its travel-cancel side effect.
      The old undocumented recipe is superseded; the pointer half of the same problem was P15.
- [x] **P17 - Cut arbitrary rectangles, not only regular grids, in `SpriteSheet` - shipped in MWG
      0.8.0 (item 326), adopted where it pays.** `SpriteSheet.rect(frame, x, y, w, h)` declares
      irregular frames with the same cut-once-and-cache behaviour grids had. Used for the repeat-cut
      sites: `main.ts`'s six variable-width ward frames, `inventoryWindow.ts`'s 16x16 item grid, and
      the title flame's four quadrants. The remaining one-off static crops (toolbar strip, status
      bars, badges, banners, portraits) stay hand-cut `new Texture` calls deliberately: each is cut
      exactly once, so a sheet would add a cache nobody reads twice. Java's per-item *tightened*
      sub-rects stay unported as before - a stated simplification in `images.ts`, not a framework gap.

### Explicitly out of scope for MWG

The following remain port-owned work even when they could be made more generic in theory: SPD
appearance tables and identification, fire/embers and well behavior, exact monster and boss rules,
talents and subclasses, quests, room generation, item effects, Java-derived numbers, translations,
and all SPD art/assets. "Could be represented by a generic primitive" is not a reason to move those
rules or data across the licensing boundary.

## 4. Complete NPCs and quests (closed 2026-09-21)

Moved here from `ROADMAP.md` with all 8 checkboxes checked. Original body follows unchanged:

- [x] Port Caves NPCs and quests. **Verified complete, and the region has exactly one NPC: the Troll
      Blacksmith.** Its quest is ported in all its variants (the normal DarkGold fetch and the
      alternative bat-stained-pickaxe run, the pickaxe, the favor, the progressive reforge, and the
      service window with all six services). `CavesLevel` overrides no `createMobs()` at all, so
      there is nothing else in the region to port.
- [x] Port City NPCs and quests. **Closed 2026-09-16, for free as predicted.** The Ambitious
  Imp quest itself was already fully ported and browser-verified (real spawn roll, monk/golem
  alternative, token counts, ring reward), with one stated simplification (depth 18's 50/50
  pick uses depth parity rather than a fresh Java roll). The Imp shop the quest's completion
  opens now spawns at the King's death via section 3's `unseal()`, kept by a real
  `ImpShopkeeper` with imp art, the shopkeeper's trade window and flee behavior, and its own
  first-sight greeting yell.
- [x] Port Halls NPCs and quests. **Closed as not applicable after checking: real Java ships
      neither** - `HallsLevel.initRooms()` adds exactly one room, `DemonSpawnerRoom` (ported), and
      the class overrides no `createMobs()` at all. The Halls' content is its mobs and Yog-Dzewa,
      tracked in sections 3 and 5.
- [x] Implement the full Ghost quest reward generator. Now uses `Ghost.Quest.spawn()`'s own distinct
      formula (fixed 50/30/15/5% tier roll, single upgrade level shared by both items, single shared
      20% enchant/glyph chance) via `generator.ts`'s `ghostQuestReward()`, statistically verified
      against Java's fractions. **Found and fixed the same pass**: every procedurally-generated
      weapon or missile in the game was silently mislabeled a plain `'food'` item with no
      enchant/curse, because `generatedInventoryItem` checked `generated.cat === Cat.WEAPON` when the
      real value is always a `WEP_T1..T5` sub-tier cat. See `PORT_COVERAGE.md`.
- [x] Finish the Wandmaker's three site quests. **Closed 2026-09-17: the dust-curse was the last portable piece** (Wraith kinds, cursed-rose spawn, dust-spawner bank and handover dispel - see `PORT_COVERAGE.md`'s `Wraith` row). What remains is missing-system-only: the zap pose (no animation layer), quest-music/score (neither system exists), the +1 on the offered reward wands (wand power here comes from `weaponLevel`, no per-wand level to hold it), and `intro_cleric` (predates the catalogue). All three fetch types (corpse dust, elemental embers,
      rotberry seed) are live end to end. **The reward and the intro were not what this line claimed
      until 2026-09-16**: it said the reward was real, and it was an invented substitute - the
      interaction handed out a *frost* wand outright (a plain magic-missile staff for a Mage),
      picking the class for the player where Java shows `WndWandmaker` and offers the floor's own
      two rolled wands (`Quest.wand1`/`wand2`) for the player to choose between. Both halves are now
      Java's: the window offers the two real classes, each named from the catalogue (the `wand`
      reward rows are distinguished by a synthetic `wand-reward:<Class>` instance id, the same
      convention the artifact action rows use), **cancelling keeps the quest item** because Java
      spends it only in `selectReward`, picking one sets the hero's wand to that class, and the
      Wandmaker then says his real `windows.wndwandmaker.farewell` and leaves for good
      (`destroy()`). The intro also gained the class's own `intro_<class>` line, which Java puts
      first and this port had been dropping entirely. Browser-verified live end to end
      (`tools/scratch/wandmaker-reward-livecheck.mjs`, 6/6). Stated, not silently missing: Java's
      `wand1.upgrade()`/`wand2.upgrade()` - both offered wands are generated at +1 - has no home in
      this port's wand model, whose power comes from `weaponLevel` rather than a level on the wand
      item; and `intro_cleric`, which real Java has (`v3.3.8`'s `case CLERIC:`) but this port's
      generated catalogue predates, is skipped for a Cleric rather than filled with another class's
      words and recorded in `PORT_COVERAGE.md`'s wand rows. **The `RitualMarker` custom tile is now
      ported (2026-09-16)**: `ritualMarkerVisuals.ts` and a scene layer transcribe
      `RitualSiteRoom.RitualMarker`'s 3x3 block over the four candles' own cell, from
      `prison_quest.png` - a sheet this port was not loading at all - with its own catalogue
      name/desc on the examine path. The frames are `0,1,2 / 4,5,6 / 8,9,10`, *not* `0..8`:
      `CustomTilemap.mapSimpleImage(0, 0, 64)` walks a **4-column** atlas and each row skips its
      fourth tile. Pinned in `verifyVault.mjs` (31 checks) by recomputing that helper's own
      arithmetic, and browser-verified live
      (`tools/scratch/ritual-marker-livecheck.mjs`, 6/6: the layer exists exactly when `ritualPos`
      names a site, carries those nine frames and nothing else, and answers its own text).
      **The newborn elemental's telegraph is now Java's too (2026-09-16)**: the red `TargetedCell`
      3x3 over the cells its fireball will cover, the charge's own cost
      (`gate(attackDelay(), ceil(hero.cooldown()), 3*attackDelay())`, expressed through
      `pendingMonsterTurnCost` - the "no expression here" this row used to claim was stale, the port
      has had fractional monster turn costs for a while), and the cooldown ticking on *every* hunting
      turn rather than only the non-adjacent ones. Browser-verified live
      (`tools/scratch/newborn-telegraph-livecheck.mjs`, 6/6).
      **Remaining, re-checked 2026-09-16 (candle aim closed 2026-09-17)**: the heap/pickup intermediaries this port
      collapses into a bag-direct action (candles aim through the `TargetingController` - only empty ritual slots validate, confirm spends the throw's turn; the heap/pickup halves stay collapsed).

      Still open: the zap *pose* (Java's `sprite.zap()`/`zap()` pair - the visible bolt itself is
      covered, `elementalRangedTurn` fires `spawnProjectile`); no quest-music swap or score
      accounting (neither system exists). **The dust quest's wraith-curse variant is ported (2026-09-17)**: the `Wraith`/`DustWraith` kinds carry Java's real stats and arrival rules, a cursed rose rolls the 1/100 adjacent spawn, and carrying the dust runs the real `DustGhostSpawner` bank (FOV/distance-gated spawns, handover dispel) - the score penalties stay out with the rest of the missing score system. See `PORT_COVERAGE.md`'s `Wraith` row. **Corrected in the same pass**: "regular fire
      elementals lacking the subtype split" was stale - `elementalType` carries all four kits
      with Java's selection, effects and loot (see `PORT_COVERAGE.md`'s Elemental row).
      **Complexity: S.** Narrow presentation/flavor gaps plus the one mob-blocked curse.
- [x] Port the Troll Blacksmith's last remaining gap. **Closed 2026-09-17: the missile half was already live (per-stack upgrade, consumed-set retirement, asserted in the item suite) - only the wand stays withheld, as a stated silent-no-op exclusion shared with the Upgrade service.** All six services and the real turn-in favor
      bookkeeping are live and browser-verified. **The Upgrade service now uses Java's own
      predicate (2026-09-16)**: `WndBlacksmith.WndUpgrade.itemSelectable` is `isUpgradable() &&
      isIdentified() && !cursed && level() < 2`, with no type test at all, where the picker here had
      been filtering on a three-id hand-list of weapons and armor - it now offers rings too (their
      level really is per-item here) and is browser-verified live
      (`tools/scratch/blacksmith-upgrade-livecheck.mjs`, 6/6). Two classes stay excluded on top of
      Java's predicate because their upgrade would be a *silent no-op* in this port's model, not
      because Java disagrees: a carried missile stack (no per-stack level) and a wand (power comes
      from `weaponLevel`, so a level on the wand item is read by nothing) - both asserted in the item suite
      **The reforge is now Java's own (2026-09-16).** `WndBlacksmith.WndReforge` needs two picks of the
      same *class* (`item1.getClass() != item2.getClass()`) that are not the same entry, and the
      picker here used to pair by bag id - which, since every generated weapon is the id
      `weaponReward` and every generated armor `armorReward`, happily reforged a handaxe with a
      shortsword. Pairing is now by class (`blacksmithItemClass` = `sourceClass ?? id`), the selector
      is Java's own `isIdentified() && !cursed && isUpgradable()` with no level cap (so rings can be
      reforged now, exactly as Java allows), and the second picker offers only the first pick's class
      - this port's equivalent of Java's disabled Reforge button, since its pickers have no disabled
      state. The reward line no longer reports the *scene's* weapon/armor counters (a reforged ring
      used to announce the armor's level) but names the item actually reforged, in all 19 locales.
      Browser-verified live (`tools/scratch/blacksmith-reforge-livecheck.mjs`, 7/7: a +1 and a +3
      shortsword reforge into +4 with the other consumed and the favor charged, while a handaxe, a
      ring and a missile stack stay untouched - that livecheck predates missiles being offered, like the upgrade one above). **The missile half is live since 2026-09-16; what follows is the original blocker analysis, kept for the record**, on two model
      prerequisites rather than on its selector:
      it pairs items by bag id, and every wand in this port shares the single minted id `wand`, so
      widening it as it stands would let two *different* wand classes merge (Java tests
      `item1.getClass() != item2.getClass()`). And what
      actually blocks the missile case is the *upgrade* side, not the set id: `onSelect` upgrades
      the kept item (`first.upgrade()`) and retires the consumed one's set
      (`UpgradedSetTracker.levelThresholds.put(setID, Integer.MAX_VALUE)`), and this port keeps
      missile levels on a single wielded counter (`missileLevel`) with **no per-bag-stack level at
      all** - so a reforged missile stack could be consumed but not upgraded, which is a silent
      no-op rather than a partial port. Closing it means giving carried missile stacks the same
      per-stack level and set that ground heaps already carry, i.e. deliberately reversing the
      fungible-ammo simplification recorded in `PORT_COVERAGE.md`'s `MissileWeapon` row - worth doing
      on its own terms, not as a Blacksmith tweak. See `PORT_COVERAGE.md`'s Blacksmith rows.
      **Complexity: M** for that reason: it is an ammo-model change, not a picker change, and it
      would touch wielding, pickup and dust together.
- [x] Give carried missile stacks their own level, set id and durability, reversing the fungible-ammo
      simplification. **Complexity: M.** Java keeps all three on the *stack* (`MissileWeapon.setID` is
      a per-stack `SecureRandom` long, `durability` starts at 100, and `upgrade()` resets it, refills
      `defaultQuantity()` and records `levelThresholds.put(setID, trueLevel()+1)`), and gates stack
      merging on `isSimilar` = same level **and** class **and** set. This port instead keeps one
      wielded counter (`missileLevel`/`ammoSetId`/`ammoDurability`) and gives carried stacks none of
      them - only ground heaps carry `missileLevel`/`missileSet`, written from the wielder's current
      values and read back by the dust rule. `mwg`'s `Inventory` already has what this needs (`level`,
      `durability`/`maxDurability`, and an `instanceId` that gates merging and travels with `take()`),
      so the identity can be `missile:<setId>:<level>`; what is missing is a `bagSources` slot for the
      set id on load, and the read/write plumbing in `wieldMissile`, `recoverStone`, the dust path and
      the throw. **Closed 2026-09-17 - every prerequisite named here is live since 2026-09-16** (`wieldMissile` adopts the whole stack with its level/set/wear, heaps persist the set/level, the dust rule and the throw read them back, `missileSet`/`tippedSeed` persist through the `bagSources` side channel, `extraThrownLeft` is modelled). Note `upgradeItem` already *writes* a missile stack's `level` (via MagicalInfusion)
      that nothing reads back. This unblocked the Blacksmith reforge's missile half above,
      and the shop's `extraThrownLeft` warning.
- [x] Port Rat King and other missing special NPCs. Rat King is complete for its core exchange (room
      drops real `Gold(10-25)` CHEST heaps, the king spawns sleeping with his own art, wakes with the
      real yell, awards the crown exchange when worn armor is present, and grants the six-turn
      Ratmogrify ability); `MirrorImage` and `Sheep` are live through the ally/combat system.
      Closed 2026-09-19: `PrismaticImage` (exotic scroll brewed from one `scrollMirror`; guard/image chain live - see PORT_COVERAGE.md). Genuinely remaining: only `VaultSentry`, which does not exist in this port at all.
      **Closed 2026-09-21:** `VaultSentry` is recorded as Not ported with its whole vault branch (`PORT_COVERAGE.md`'s new row: scan geometry, cooldowns, immunities, Bundle keys, and why porting the mob alone would be dead code), with a `test:simulation` pin on the absence - per the v0.2 done-definition (explicitly marked Not ported, no silent gaps) this item is done.
      **Triaged 2026-09-16, blocked on its own system, not on NPC code**:
      `VaultSentry` is the scanning sentry of the Halls vault quest rooms (`rooms/quest/vault/*`, crystal-key questline - the whole quest is unported);
      `DirectableAlly` drops off the list (2026-09-17): the hawk's orders - its only live consumer -
      are already live (`allyTargetChar`/`allyDefendCell`, re-cast cell selector, `directTocell`'s
      'follow me again'); PowerOfMany needs Cleric spells. **Correction, 2026-09-19: ShadowClone
      is no longer unoffered** - the 20th matrix (`MONSTER_ANALYSIS_SHADOWCLONE.md`) ported it as
      a real `allyKind`, summoned and directed through this same shared ally system; see section
      6's armor-ability row.
      The ported allies (hawk, ghost, mirror image, sheep, shadow clone, prismatic image) run through `allyKind`
      without the base. **Done in the same pass: `ImpShopkeeper`** - a real kind with imp art, the
      shopkeeper's trade window and flee behavior, its own first-sight greeting yell (the
      `greetings_ascent` variant stays out: no AscensionChallenge here), spawned by section 3's
      `unseal()`. See `PORT_COVERAGE.md`'s Shopkeeper row. **Complexity: M** for the two that
      remain, each inherited from its blocker.

## 5. Improve monster behavior and loot (closed 2026-09-21)

Moved here from `ROADMAP.md` with all 13 checkboxes checked. Original body follows unchanged:

- [x] Fix `Brute`'s enrage. Was a stateless below-half-HP damage boost that never granted Java's
      real one-time near-death revival; now a genuine `hasRaged`-gated revival with the real
      `HT/2+4` shield and flat 4/turn decay. Browser-verified live. See `PORT_COVERAGE.md`.
- [x] Implement exact wandering, hunting, fleeing, and stealth calculations. **Progress 2026-09-16:**
      the retained-target wandering branch is now isolated as `takeWanderingTurn`, including the
      Java target lifetime, passability checks, piranha water restriction, and Golem's unreachable
      target teleport path; fleeing recovery (`Mob.Fleeing.nowhereToRun()`) is ported since 2026-09-17 - a fleeing mob with no step turns and fights with the real `Mob.rage` line while it sees the hero, else drops back to wandering, unless Terror holds it (Dread has no system here). **Hunting parity ported 2026-09-17**: `Creature.lastSeen` is Java's hunting `Mob.target` - refreshed while the hero is seen, pursued when sight is lost (give up on arrival/unreachable), persisted through save/load, no re-roll on re-acquire while hunting, fleeing excluded; mass-alert sources set it so their mobs hunt. Stealth/invisibility gating lives on the section-7 line, now fully closed (wound/surprise presentation, ranged invisibility gate, Eye beam migration).
- [x] Implement monster-specific AI overrides. **Closed 2026-09-17: the last two "Not modeled" halves were already live (Spinner's persistent 3-cell `Web` blob plus the direct root, DM-200's BFS reachability plus the closing-distance-failed vent retry) - only Golem's charge particles and delayed animation remain, with no particle/animation layer to express them.** **Ported**: Golem's teleport-the-hero-away ability
      (with Java's `canTele` reachability, direct-shot distance roll and `MagicImmune` target gate)
      and its 30-turn self-teleport-to-reposition, Eye's real ranged two-turn DeathGaze (charge turn
      costs 2 and takes quarter damage; the fire turn is a magic hit roll for 30-50 bypassing armor),
      DM-200's venting override, Spinner's ranged web, the Necromancer's skeleton support (heal
      `HT/5`, one-time Adrenaline, teleport-back) and `firstSummon`'s variable tick cost via the new
      `monsterTurnCost` hook, RipperDemon's two-turn telegraphed leap (far-side landing prediction, re-traced pounce with an infinite-accuracy hit plus 0.75x `Bleeding`, 2-4 cooldown, instant relocation, the warning log line standing in for the red cell marker and crouch), and the Succubus hunting blink (teleport to a seen hero 3+ cells away off a 4-6 cooldown, free, ordinary-approach turns ticking it down). **Not modeled**: Golem's charge particles and delayed animation;
      Spinner's real persistent 3-cell `Web` terrain blob is ported (the direct root is the impact, the blob the aftermath);
      Golem's charge particles and delayed animation have no particle/animation layer here. See
      `PORT_COVERAGE.md`. **Complexity: M** for what remains.
- [x] Implement ally-vs-monster combat. `Creature.isAlly` is persisted and scheduled; MirrorImage
      summons are real 1-HP allied actors copying the hero's combat stats, ally turns use an
      ally-centred FOV, hostile mobs path toward a visible ally when they cannot see the hero, and
      `Amok` attacks nearby creatures. Flock and Aggression runestones run through the same seam.
      **Remaining**: boss-specific ranged target migration, and dedicated ally sprites/orders.
- [x] Port all champion types and their effects. All 6 real types (Blessed/Blazing/Giant/Growing/
      AntiMagic/Projecting) are live with their real per-type factors and a true 1-in-6 roll, gated
      on the `CHAMPION_ENEMIES` challenge, backed by Java's real resettable `mobsToChampion`
      countdown (persisted per-run, no kind or depth exclusions - the exclusion branch an earlier
      pass invented is deleted, not kept as a simplification), `AscensionChallenge.statModifier`'s
      real 25-class table flattened onto this port's 40 ids and gated on its own inert flag, a
      `championEligible` argument true at exactly one call site, `AntiMagic.RESISTS` closed as far as
      this port's feature set allows (23 of ~35 entries wired; the rest are catalogued in
      `PORT_COVERAGE.md` and each is either unported-feature or structurally unreachable), and a
      champion sprite tint from Java's own `CHAMPION_TINT` colours. **Remaining**: `spawnMonster`'s
      tint is a flat-tint stand-in for Java's persistent glow-ring `sprite.aura(color)`; browser
      verification of the tint. See `PORT_COVERAGE.md`'s `ChampionEnemy` row.
- [x] Implement remaining blob area propagation, gas, and fire terrain. The fire model itself is
      Java's (`Fire.burn()` runs for every burning cell every turn and reignites every creature
      standing in it, `Burning.DURATION` 8 with Java's depth-scaled damage roll, `reignite` vs
      `affect` at the buff boundary), and environmental gas/plant fields use a Java-shaped
      `Blob.evolve()` step. CorrosionTrap and ConfusionTrap seed their real gas volumes. Hero
      backpack item-burning is live for the port's concrete scroll and meat payloads. **Remaining, triaged producer-by-producer 2026-09-17**:
      every missing blob is missing its producer, not its effect table - `SmokeScreen` (**closed 2026-09-19**: the `smokeBomb` item replaces the pre-`v3.3.8` ShockBomb the old tree carried - invisibility brews it, cost 2 - and its blast seeds Java's 40-per-cell distance-2 flood with the 1000-budget center top-up into a persisted blob whose `Level.updateFieldOfView` sight-blocking is ported for hero, mobs, necromancer and fist-teleport sight; **closed 2026-09-19**: the ShroudingFog exotic (brewed 1 invisibility potion for 4 energy, quaff shatters Java's 180-per-cell ring with the center top-up into the same persisted blob - `Potion.apply()`'s default is `shatter(hero.pos)`; no ChaoticCenser trinket), `Inferno`/`Blizzard` (**closed 2026-09-19**: both blobs modeled with Java's evolve halves - inferno reignite/destroy/spread, blizzard double chill, mutual annihilation - and both brews thrown; plus no censer), `Electricity` (**closed 2026-09-17**: ShockingTrap/StormTrap seed Java's real volumes into a persisted blob with the paralyse-by-charge plus odd-charge depth-scaled zap; **ShockingBrew closed 2026-09-19** (craftable, thrown, seeds Java's 20 over the radius-3 flood) and CausticBrew afflicts Ooze over the same flood; ElementalStrike/Blast unoffered, no heap wand-charging (no per-heap wand charge state here); the pylon/Tengu zaps use it as a damage cause only, which the zap path already models; **conduction ported 2026-09-17** (`evolveElectricity`: full-power spread through connected water, minus one per cell, no diffusion), `StormCloud` (no StormClouds exotic, no censer; the Tengu-arena grid belongs to the boss-cycles item), `Foliage` (regrowth grows grass through its charge rules, no blob needed), `VaultFlameTraps` (vault quest unported). Non-gaps: `GooWarn` is unused in Java's own source; `Alchemy`/`WaterOfAwareness`/`WaterOfHealth`/`WellWater` are window flows here by design. Still open as stated: the gas blobs' own effects beyond what's live, the unsupported fire cases,
      and exact blob actor priorities/presentation. See `PORT_COVERAGE.md`'s `BUFF_DURATION` and
      blob-DoT rows. **Complexity: M.**
      **Closed 2026-09-21:** every gas blob carries its actor effect in the adapter (toxic damage,
      paralytic/stench paralysis, corrosive corrosion, confusion daze); the four
      `FLAMABLE-INVENTORY.md` fire cases are resolved - Tengu cone burns terrain and the
      water-extinguish timing collapse are recorded `Divergence (deliberate)` rows (both were
      already implemented with code comments, only the rows were missing), heap-burn matches
      Java (neither side processes potions/containers), the flying gate stands as designed;
      blob-cell presentation (no fire/gas cell particles) and turn-loop tick ordering are a
      new explicit Not-ported/simplification row rather than silent gaps.
- [x] Port the Necromancer's skeleton heal/Adrenaline/teleport support behavior, plus `firstSummon`'s
      variable tick cost (browser-verified end-to-end through the real scheduler: a second summon
      advanced its turn by exactly 2 versus 1 for the first). **Correction 2026-09-17: nothing remains open here** - the teleport destination this line called 'any free neighbour' already picks Java's closest-and-in-sight cell (Euclidean, NEIGHBOURS8 tie order; the branch comment says so in past tense). The teleport destination
      is Java's closest-and-in-sight pick. See
      `PORT_COVERAGE.md`.
- [x] Port DM-200's hunting/venting override. Vents toxic gas along a line to the hero from range
      with the real distance-scaled odds, seed amounts and 30-turn cooldown. Browser-verified live.
      **Correction 2026-09-17**: the BFS-around-terrain reachability check and the closing-distance-failed vent retry this line called not modeled are both ported (`dm200CanVent`, `dm200HuntingTurn`).
      See `PORT_COVERAGE.md`.
- [x] Port Spinner's ranged web ability. Roots the hero directly on a clear ranged shot, gated by the
      real 10-turn cooldown. **Correction 2026-09-17**: the persistent 3-cell `Web` terrain blob is ported - only movement-direction prediction is still not modeled. Real Java predicts movement direction and seeds
      a persistent 3-cell `Web` terrain blob alongside the direct root (the root is the impact, the blob the aftermath). Browser-verified live.
- [x] Implement exact Tengu, DM-300, and other boss attack cycles. **Status 2026-09-17:** all five cycles audited turn-by-turn against Java and corrected - DM300 (supercharge freeze/clamp/gate, free ranged abilities, no reset on failed attempts, rolled first cooldown), Tengu (no-chase wait rule), Dwarf King (unbounded P3 reinforcement), Goo (pump discharge on steps - completed 2026-09-20: all ten voluntary-step sites share a `stepMonster` helper clearing the pump on entry, forced relocations staying on `moveTo` - and blindness), Yog (beams under fists, fire-then-aim, summon burst, phase-5 clamp, map-wide aim, fire dispel); see the per-boss `PORT_COVERAGE.md` rows. **Closed 2026-09-18:** the three remainders - Yog's aiming turn spends Java's own `gate(TICK, ceil(hero.cooldown()), 3*TICK)` and interrupts auto-travel, the P5 "bleed" is latched as the bar flag Java's `processFistDeath` actually sets (not damage over time), and the King teleports onto `CITY_THRONE` at P1->P2 (Java's `ScrollOfTeleportation.appear(this, CityBossLevel.throne)`; the `IMMOVABLE` pin stays immobile-by-return, stated).
- [x] Port rare monster variants' unique behaviors. Found and fixed a whole class of bug: a variant
      never inheriting its base kind's special mechanic because a check tested the literal `kind`
      string instead of the family relationship Java's class extension implies - `ArmoredBrute`
      (enrage/revival with `HT/2+1` and 1/3-turn decay), `DM201` (DM200's vent, and `IMMOVABLE`),
      `Senior` (Monk's Focus regain - whose fix also surfaced that the regain check sat after the
      `distance === 1` early return, so a meleeing Monk never regained at all), `SpectralNecromancer`
      (bolt/summon/support), `Bandit` (fleeing after stealing, and the stolen item being recoverable
      when killed) and `Acidic` (melee retreat, ranged attack, Scorpio's 50% cripple). `Slime`'s
      incoming-hit soft cap was missing for the base kind too, now ported for both. See
      `PORT_COVERAGE.md`'s Brute/DM200/Monk/Necromancer/Thief/Scorpio/Slime rows.
- [x] Implement Java corpse, meat, gold, loot-stack, and limited-drop behavior. `Dungeon.LimitedDrops`
      decay is real for `bat`/`necromancer`/`guard`/`dm200`/`golem`/`shaman` (with `dm200`/`golem`'s
      base chance corrected to the real `0.2`), and `slime`/`skeleton`/`thief`/`swarm` have real
      `MOB_LOOT` entries and decay. Wealth rings' `tryForBonusDrop()` half is ported (section 1).
      **Remaining**: stacking heaps, and dm200/golem's real weapon-or-armor 50/50 pick (simplified to
      always-armor). See `PORT_COVERAGE.md`'s `MOB_LOOT`/`LIMITED_DROP_DECAY` row.
- [x] Check actor collision: two actors can never end up in the same cell. `moveTo`
      (`src/scenes/dungeon/bosses/bossLogic.ts`) writes the destination unconditionally - the
      occupancy gates live at individual call sites (hero bump-attack, necro shove) - so every
      voluntary, forced, and teleport move path needs auditing against Java's `Char.move` /
      `Actor.findChar` invariant, plus a standing check (debug assertion or suite pin) that no
      two live actors share a cell.
      **Closed 2026-09-21:** audited all ~60 `moveTo`/`stepMonster` call sites - every voluntary,
      forced, and teleport path gates on `creatureAt` at selection, mirroring Java (whose own
      `Char.move` writes unconditionally while `Mob`/`Hero.getCloser` refuse occupied cells, and
      whose scripted seal transitions write `pos` directly, fallbacks included). No behavior
      change was needed. The standing check is `findSharedCell`
      (`src/simulation/actorCollision.ts`, whose header records the per-category gate inventory)
      plus five selection-layer pins in `tools/verifyActorCollision.mjs` (wired into
      `test:simulation`). See `PORT_COVERAGE.md`'s occupancy row.

## 8. Complete UI and input parity

- [x] Port full inventory, bag, sub-bag, item-detail, and item-use windows. Item-detail (real
      per-item descriptions, resolved through `inventoryPanel.ts`'s MWL description tables, each a
      real authored Java `.desc` key) and item-use (activation for food/potions/scrolls/rings/armor/
      wands) are both already done. The four bags (VelvetPouch/ScrollHolder/PotionBandolier/MagicalHolster)
      now exist as ownable, named, priced, unsellable goods with the real shop pick (resale
      refused per `Shopkeeper.canSell`'s `unique` rule, 2026-09-18) - and three container-half
      stat effects are live in the same pass (the Holster's recharge/durability factors off
      ownership, the full `validateAllBagsBought` badge set). What stays open is the structural
      container behavior (contents, `grabItems` on pickup, capacity, an open action), not their existence. **Progress 2026-09-19: the open action is now live** - using a bag opens the bag window on its own filtered tab (`bags.ts`'s `bagTab`, routed through the item-action table, pinned in `test:items`); velvet opens the velvet-named runestone tab with seeds one tap away. **Progress 2026-09-19 (later same day): `grabItems` routing and capacity are live** - `bagFitsPickup` ports `Item.collect()` over the flat bag (19-stack sub-bags in fixed order, 20-stack backpack excluding sub-bag contents, merges and bags always fit, silent refusal with the heap kept), wired into every ground-pickup path including the six equipment callbacks. Per-bag contents arrays stay open as the documented stand-in (the filtered tabs already show the same contents). See `PORT_COVERAGE.md`'s bag row.
      **Closed 2026-09-21:** the last two residuals fell on re-audit. The "frame-0
      fallback" was stale - the four bags wear their exact `BAGS`-row sprites (499-502)
      on the real sheet. The per-bag contents arrays close as Simplified: every
      observable (acceptance, 19/20 capacity, display tabs, shop pick, stat effects,
      badges) is live and pinned; only the membership storage differs (derived, not
      nested), which no play-visible behavior can distinguish.
- [x] Implement click-to-travel (`repeated movement`) - a player-reported bug: clicking a distant
      tile previously only produced a single step. Now queues the target and walks the real
      pathfinder's route one step per turn through the existing `awaitHeroInput` hook, matching
      Java's real interrupt conditions (taking damage, or any awake hostile creature coming into
      sight - checked broadly rather than Java's narrower "newly seen" case) and cancelling cleanly
      on arrival or any manual keyboard action. Browser-verified live. **Closed 2026-09-21:** cell
      targeting was already live through `TargetingController`; the hovered destination now also
      draws the route that the same pathfinder will walk, with a documented static-highlight
      reduction in `PORT_COVERAGE.md`.
- [x] Fix the title screen's banner art. The redrawn three-line "MWG Pixel Dungeon" logo was cropped
      by a frame rect sized for the old two-line art and its torches sat asymmetric against the
      narrower text. Fixed: frame height 90->108, torch x-offsets recentred on the glyph midpoint,
      and the whole group shifted as a rigid unit (measured 1px off centre at 1078px width). See
      `PORT_COVERAGE.md`'s title-screen row.
- [x] Complete the journal UI and identification tabs (simplified). The MWG window exposes Guide,
      Notes and Items tabs with paged paragraphs, translated labels and known/unknown entries. This
      port persists identification on item instances rather than Java's run-wide class journal; the
      remaining Java-specific unlock rules stay documented in `PORT_COVERAGE.md`.
- [x] Port pause/menu chrome, boss banners, toast animations, and Java-style transitions. Checked
      against tag `v3.3.8` - the four parts are not one job. *Pause/menu chrome*: done - `WndGame` is
      a real in-game `Window` on a `WindowStack`, opened by the back key and by a new toolbar entry,
      with Java's real entry list (Settings; Challenges when carried; Start + Rankings once dead;
      save-and-exit, disabled while the intro is unfinished) at Java's 120/20/2 geometry, verified
      live by `tools/scratch/game-menu-livecheck.mjs`. *Boss banners*: ported - Java's
      `GameScene.showBanner` has exactly two users (`bossSlain()`'s `BOSS_SLAIN` sprite and
      `gameOver()`'s `GAME_OVER`); there are no level-up or quest banners in v3.3.8. The widget is
      `src/ui/banner.ts` over `src/ui/bannerState.ts`, art cut from Java's own sheet, wired at both
      sites and pixel-verified live (including a deliberate divergence: `ui/banner.ts` clamps its own
      step to 1/20s so a synchronous floor build cannot freeze the band at alpha 0.78). *Toast
      animations*: not applicable as designed - `ui/Toast.java` is used only by
      `GameScene.selectCell()`'s prompt, and this port's targeting is creature-based. *Java-style
      transitions*: the interlevel curtain exists and reproduces Java's totals (0.33 in / 0.67
      steady / 0.33 out, 1.66 on a new region) but hand-computes its fades. **P8's
      `ScreenEffects.sequence` is deliberately NOT adopted here, resolved 2026-09-16**: it is a
      flat colour wash, and this curtain is a five-stop gradient - adopting it would simplify the
      code by deleting the gradient, which is a fidelity loss, not a win. **The same read turned up
      a real divergence, now recorded rather than claimed as matching**: Java's arrival is two
      layers, not one - `GameScene.create()`'s trailing `fadeIn()` (a `PixelScene.Fader`: a
      full-screen black wash clearing over `FADE_TIME = 1f`, which is the P8-shaped part) *plus*
      the loading scene's rotated gradient veil, whose own
      alpha is driven by a custom `update()` that peaks at **0.666** (`2*(timeLeft - (fadeTime -
      0.333))` during FADE_IN, `2*(0.333 - timeLeft)` during FADE_OUT) and is forced to 1 only for
      the final vault's `lastRegion == 6`. This port collapses both into one gradient and drives it
      1 -> 0, so its veil is darker than Java's ever gets, and it additionally fades the loading
      text with `1 - curtain.alpha`, which Java does not animate at all. Also unmodelled:
      `FAST_FADE` (0.50 steady, a total of 1.16s) for revisiting an already-seen depth or any
      ascent - the port only distinguishes normal from slow.
- [x] Implement large interface-size layouts. **Closed 2026-09-19:** the toggle
      (`toggleInterfaceSize`), `StatusPane`'s 1.5x pane/bar scaling, `GameLog`'s Java-real
      3-line small / 5-line large split, the real `ui_large_buffs.png` icon sheet,
      `BuffButton`'s per-icon countdown/fade overlays, and - last - `InventoryPane`'s
      wide bag layout are all live. Large mode switches the bag
      grid to Java's own 10-column arrangement (5 equipped leading, the 20-item page
      after, padded to three full rows in a 302-wide window), with the footer and
      right-edge chrome re-anchored and the narrow 5-column geometry provably unchanged
      (pinned in `tools/verifyBagLayout.mjs`, including byte-level narrow positions).
      The window stays this port's own tabbed popup rather than Java's bottom pane -
      that structural difference is the standing bag-UI simplification, not a gap in
      this line. See `PORT_COVERAGE.md`'s `SPDSettings.interfaceSize()` row.
- [x] Port the hero information window, busy indicator, talent animations, and quick slots.
      **Closed 2026-09-18**: all four named things turn out to already be live, or ported in this
      pass, once checked individually. Quick slots were already live (`toolbar.ts`'s auto-assigned
      `Q1..Q4` buttons over the scene's `quickslot0..3` actions) - the line's own wording was
      stale. The busy indicator is a stated, deliberate text-stand-in (`statusPane.ts`'s `busyPip`,
      no `CircleArc` primitive here) rather than an unstarted port. `WndHero`'s own shell
      (Stats/Talents/Buffs tabs) does not exist as one window, but each tab's *function* does: the
      avatar's flat stat popup, the toolbar's talent-spend window, and `WndInfoBuff`'s click-to-info
      on every status-pane buff icon (`ui/buffInfo.ts`, `ui/buffInfoWindow.ts`), with the real
      name/description and the `{0}` turns-remaining substitution, browser-verified live in French.
      **Talent animations** (`StatusPane.talentBlink`): Java tints the whole avatar yellow with a
      cosine pulse for 10s after a talent point becomes available (`Hero.java`'s level-up grant,
      `GameScene`'s per-floor unspent-point check, `PotionOfDivineInspiration`), clearing early once
      the WndHero talent tab is opened regardless of whether the point was spent. This port has no
      avatar-tint layer for *any* state yet (the low-HP pulse isn't ported either), so a static
      yellow corner dot stands in for the animated tint - and, per this project's "iso is no longer
      the goal" policy, it tracks the real unspent-points state directly (`talentPoints.some(p =>
      p > 0)`) rather than Java's expiring 10s timer, so it cannot go dark on an unspent point the
      way Java's clock can. Browser-verified live: a pixel diff between the dot-off and dot-on
      states shows the exact 0xffee00 dot appear/disappear at its intended corner position and
      nowhere else. See `PORT_COVERAGE.md`'s `WndInfoBuff` and `StatusPane` rows.
- [x] Complete sprite/effect animations. (Split 2026-09-18: the armor-dependent hero
      portrait half is closed - `statusPane.ts` now draws `HeroSprite.avatar()`'s exact rule,
      the class sheet's own `(1, tier*15, 12, 15)` cell under Java's 0..6 clamp, with tiers
      0/6 and the `HeroDisguise` swap recorded unreachable rather than missing.
      **Correction, 2026-09-19: "the animation half...has no renderer seam" was stale.** A real
      seam (mwg's `AnimatedSprite`) already exists and is already driving `idle`/`run`/`attack`/
      `die` clips for both monsters and the hero (`SPRITE_ANIMATIONS`, extracted from the real
      Java sprite classes' own four-clip set - `idle`/`run`/`attack`/`die` genuinely is Java's
      whole per-monster clip vocabulary, checked directly against `RatSprite.java` et al., not an
      arbitrary four this port picked). **Closed the same day: `CharSprite.flash()`**, the brief
      full-white hit pulse `Char.attack()` fires on every landed hit alongside the damage number -
      this port had a half-built fade-out for it already (`colorAdd`, cleared every frame) but no
      trigger anywhere, so nothing had ever actually flashed. Wired the trigger into `showDamage`
      (the one shared choke point every damage-application site already calls), and fixed a real
      bug the fade-out's own unconditional reset caused: an ally's persistent identity tint
      (`allyIdentityColorAdd` - Sheep/EarthGuardian/Lotus/etc., the same `colorAdd` channel) was
      being wiped to 0 on literally the first frame after spawn, before this pass even added the
      flash trigger, since the fade-out never knew a non-zero baseline could be legitimate. Live-
      verified: a flashed Sheep now fades back to its own tint, not to nothing. **Closed 2026-09-19, the shake half**: all 41 Java shake sites audited (see PORT_COVERAGE.md) - 8 missing wirings added, the short refusal shakes documented, the rest tied to unported features; pinned by `tools/verifyShakes.mjs`. **Closed 2026-09-20, the monster-by-monster particle audit**: all 17 Java mob-sprite emitter files inventoried against tag `v3.3.8`, and the six one-shot sites are now live with Java's own counts/colors/samples - DM300 death Blast x100, Pylon death Blast x20, Guard death Shadow x4, Succubus death Heart x6 + Shadow x8, Ghost death Shaft x4 + Light x3 (quest NPC and Rose summon share `GhostSprite`), Ward zap WardParticle x2 + RAY and Ward death x10 - via the `simulation/deathBursts.ts` spec table (forty-seventh extraction), pinned behaviorally by `tools/verifyParticles.mjs`. **What remains
      here, genuinely**: **the pour half closed 2026-09-21** - the seven creature-following
      families pour at Java's own intervals through `simulation/pourAuras.ts` (spec table with
      Java's tints/lifespans/speeds, pinned in `test:simulation` via `tools/verifyParticles.mjs`)
      synced per-frame by `ui/effectBursts.ts`'s `syncPourAuras` (cells, FOV, rebuild on state
      changes) - FetidRat/RotHeart/elementals+fists/DM300-gated/Eye-gated/Goo-gated; see
      PORT_COVERAGE.md's pour-auras row for the stated reductions and the five deferred sites
      (Golem teleport, Goo pump-up cells, Lotus leaves, Necro/Spectral summonings,
      PhantomPiranha - each with its missing trigger named). **Closed 2026-09-21, the ward-zap
      attacker flash**: `takeWardTurn` now fires the same one-frame `colorAdd` pulse
      `showDamage` already triggers on a landed hit, matching `WardSprite.zap()`'s
      `attacker.sprite.flash()`. **Closed 2026-09-22, the ward death fade - and the
      "no fade/tween mechanism exists" premise it was recorded under was stale.** A generic
      corpse-fade loop (`dyingMonsters`, `dungeonScene.ts`'s `update()`) already existed for
      every ordinary monster's 3-second post-`die`-clip fade; a ward has no `die` clip at all
      (`WardSprite.die()` is just `new AlphaTweener(sprite, 0, 2f)`, no animation), so it fell
      through to instant `destroy()` instead of ever reaching that loop. Fixed by widening the
      loop to a per-corpse `duration` (3 default, 2 for a ward) and an explicit `playDieClip`
      flag rather than inferring "has a clip finished" from `AnimatedSprite.isFinished` -
      every monster's sprite is an `AnimatedSprite` instance regardless of whether it has a
      `die` clip, and `isFinished` defaults `false` on one that never had `play()` called, so
      the original `instanceof AnimatedSprite` check alone would have waited forever rather
      than ever reaching the fade branch (caught live before landing: a wand-summoned ward's
      corpse hung at a fixed 72% alpha instead of counting down). Live-verified via the
      scene's own `update(dt)` stepped in increments: fade 0/0.5/1/1.5 -> destroyed exactly
      at 2.0, alpha counting 1 -> 0.75 -> 0.5 -> 0.25 linearly in between.
      **Closed 2026-09-22, the Ward DeathRay beam.** `Beam.DeathRay` (`effects/Beam.java`,
      tag `v3.3.8`) is a textured additive sprite stretched cell-to-cell with a 0.5s fade
      (`alpha(p)` and `scale.set(scale.x, p)` where `p = timeLeft/duration`) - this port has
      no beam-image asset, so `zapBeamOverlay`/`zapBeams` (`dungeonScene.ts`) draw a plain
      fading, thinning line instead (the same "particles are plain squares" reduction
      `deathBursts.ts` already states for the rest of `WardSprite`'s effects), tinted the same
      `WardParticle` blue (0x88ccff). Pushed from `takeWardTurn` every zap that has a target,
      regardless of whether the hit landed (`magicImmune` zeroes only the damage, never the
      beam, matching Java). **Found and fixed live during verification**: the overlay was
      first added to the same early world-space group as the aim/travel/targeted-cell
      highlights, which sits *underneath* the item layer, creature layer, effect layer and
      wall-tops layer added later in the same setup pass - so the beam rendered, but always
      hidden beneath the tiles and sprites it was supposed to connect. Moved to sit beside
      `effectLayer` (the same layer particle bursts already draw into) instead. Live-verified
      via the scene's own `update(dt)`: a long-lived beam renders visibly over tiles and
      sprites at the fixed z-order; the normal 0.5s one is gone by the next real frame,
      consistent with the deterministic stepped-update proof used for the corpse fade above.
      **Closed 2026-09-22, wand-zap trails.** Generalized the same `zapBeams`/`zapBeamOverlay`
      primitive (renamed from the ward-only `wardBeams`) into a shared per-source-tinted zap
      line: `fireWandShot` pushes one from the hero's own cell to the target's for every one
      of the 12 hero-cast wand types, colored by a new `wandZapTrailColor` lookup (frost blue,
      fireblast orange, lightning yellow, etc. - stated representative tints, not values
      extracted from each wand's own Java particle class, since none of those textured assets
      exist here). Fired once per zap regardless of the type-specific branch below it
      (fireblast/regrowth's own cone/AOE shapes stay a stated simplification, not a full
      telegraph). Live-verified via a forced render pass (`renderer.render(stage)`) plus pixel
      extraction on the overlay, since the screenshot tool's own capture can race the game's
      normal render loop for a manually-stepped `update()` - not a rendering bug, a test-
      methodology gap the pixel check closes.
      **Closed 2026-09-22, the Sunray spell-cast burst - the one concretely-scoped piece of
      this line's "spell-cast bursts" half.** `Sunray.java`'s own cast draws two effects: `new
      Beam.SunRay(...)` (Java's own `1f`-duration, `tint(1,1,0.25,1)` yellow `Beam` subclass -
      `zapBeams`/`zapBeamOverlay` gained a per-beam `duration` field, since it previously
      hardcoded `DeathRay`/wand trails' shared `0.5f`, so this reuses the exact same primitive
      at Java's own `1f`) and `ch.sprite.burst(0xFFFFFF44, 5)` on the resolved target (a new
      `spawnHitFlash`/`burstSunrayFlash` in `ui/effectBursts.ts`, the same quick-poof shape
      `spawnCleanseFlare` already established, tinted white). Both fire from `resolveSunray`.
      Live-verified: the beam and a live `effectBursts` entry both appear from a scripted
      Sunray cast (talent gate bypassed for the test, matching this project's own "call the
      private method directly" diagnostic convention), and the beam renders visibly via the
      same forced-render check used above. (At this point every other Cleric tome spell's
      own cast presentation was still open - see below, where each is closed or found to
      need nothing in the same pass.)
      **Closed 2026-09-22, Bless's own cast flare - the second concrete slice.**
      `BlessSpell.castSpell()`'s `new Flare(6, 32).color(0xFFFF00, true).show(ch.sprite, 2f)`
      is the exact same star-flare shape `Cleanse` already draws, yellow instead of pink -
      `spawnCleanseFlare` generalized into `spawnFlare(layer, alive, x, y, color)` (its one
      call site updated to pass Cleanse's own pink explicitly) plus a new `burstBlessFlare`
      wrapper, fired from `resolveBless` on the resolved target in both the self and
      other-hero branches (Java's own `ch` covers both). Live-verified: a scripted Bless cast
      (talent gate bypassed for the test) queues a live `effectBursts` entry and applies the
      real shield/buff, through the exact same particle mechanism the already-working Cleanse
      flare uses.
      **Closed 2026-09-22, Judgement's own cast flash - the third concrete slice.**
      `GameScene.flash(0x80FFFFFF)` (`Judgement.onCast()`) is a screen-wide light-blend
      flash, structurally different from every other spell effect closed so far (screen-space,
      not a world-space beam or per-character particle) - a new `screenFlash`/
      `screenFlashOverlay` pair on `dungeonScene.ts`, added to `stage` directly so it covers
      the viewport regardless of camera position, fires from `resolveJudgement` ahead of its
      damage loop (matching Java's own order) with a stated-approximate `0.3s` fade (Java's
      own `Fader` duration lives in a `noosa` framework class outside this checkout's
      history - not a value read from source). Live-verified: a scripted cast (talent/
      subclass/AscendedForm gates bypassed for the test) sets the flash state and deals real
      damage; the overlay renders visibly via a forced-render pixel check.
      DivineSense/HolyWeapon/HolyWard turned out to need nothing further: their Java sources
      only call `hero.sprite.operate()`, a generic "using an item" pose with no distinct
      particle/beam effect of its own to port. Flash turned out to need nothing further
      either, on closer reading: `Flash.onTargetSelected()` delegates its whole presentation
      to `ScrollOfTeleportation.teleportToLocation()`, and `resolveFlash` already calls this
      port's own `playTeleportAppear` (the shared teleport-appear presentation every random
      teleport already routes through) - not a gap, just one this pass's earlier drafting
      wrongly assumed still open without checking.
      **Closed 2026-09-22, GuidingLight's travelling bolt - the fourth and last concrete
      slice, closing this line entirely.** `MagicMissile.boltFromChar(..., LIGHT_MISSILE,
      hero.sprite, collisionPos, callback)` (`GuidingLight.onTargetSelected()`) needed a real
      moving-projectile primitive, unlike every other spell effect above (all instant beams or
      static particle bursts) - `spawnProjectile`'s existing `Projectile`/`projectiles`
      machinery (already driving thrown-weapon flight) gained an optional `onArrive` callback
      and a new `spawnBoltTo(from, toCell, tint, onArrive)` sibling that targets an arbitrary
      cell rather than requiring an occupant, reused from `resolveGuidingLight` for a plain
      white dot with `ch.sprite.burst(0xFFFFFF44, 3)` firing on arrival (`spawnHitFlash`, the
      same primitive Sunray's own flash already established). The actual damage/buff
      resolution stays synchronous rather than deferred into the callback, the same
      simplification Sunray's instant Beam already made - only the visual bolt and its
      landing burst are async. Live-verified: the bolt spawns, occupies `projectiles` while in
      flight, and the `onArrive` callback fires exactly once the flight completes (confirmed
      both through the full `resolveGuidingLight` path and a direct `spawnBoltTo` call
      stepped frame by frame). **This closes the "spell-cast bursts" half of the line
      entirely** - Sunray, Bless, Judgement and GuidingLight were the four spells that
      actually needed new work; DivineSense/HolyWeapon/HolyWard/Flash needed none.
- [x] Audit every static `t('port.*')` call site against `portStrings.ts`'s EN/FR tables. A script
      walk found 45 keys missing from EN and 47 from FR - all fixed (window titles, victory/defeat
      screens, `port.action.bag`/`port.talent.*`, ~20 combat log lines), plus two French-specific
      bugs a player caught live ("bolt" mistranslated as `trait`, and a subject-first rewrite to
      avoid a bare "de {who}"). Follow-ups the same session closed two more classes of the same gap:
      the dynamic template keys (`port.armor.*`/`port.subclass.*`/`port.affix.*`, all missing), and
      the 33 `this.say('English', ...)` calls that skip `t()` entirely and so are invisible to a
      literal-key audit. **Note for future work**: the audit script only catches literal
      `t('port.…')` arguments; dynamic template keys need a manual check.
- [x] Translate the port's own strings into every Java locale. All 19 offered locales carry a
      complete `port.*` catalogue and all were verified live in a real browser per locale (locale
      active, every non-ASCII codepoint drawing a real glyph rather than tofu, both screens
      differing from English). Every catalogue is a machine draft marked `MT`/`unreviewed` in its own
      doc comment, matching SPD's own complete/unreviewed/unfinished convention - a machine-assisted
      draft is not silently promoted to `complete`. `i18nCheck` compares every registered catalogue
      (key set + `{placeholder}` tokens) against EN and asserts each has a provenance entry and a
      real `LANGUAGES` code, so the drift that let five catalogues fall 24-31 keys behind cannot
      recur silently. **Remaining, and the only reason this box is unticked**: the locale *set* is
      SPD `v2.1.4`'s 19, so `be`/`eo`/`sv`/`zh-hant` are offered by neither `LANGUAGES` nor
      `tools/i18n-extract.mjs`. Closing that means regenerating `spdMessages.ts` from `v3.3.8`, which
      is not a strings-only change - or was not: **the eight removed keys are closed
      2026-09-17**. All eight (`actors.mobs.dm300.rocks`/`.vent`,
      `items.quest.pickaxe.ac_mine`/`.no_vein`, `levels.level.sign_desc`/`.sign_name`,
      `scenes.titlescene.badges`, `windows.wndjournal.notes`) now live under `port.*` with
      SPD's own translations in all 19 locales, every call site (both DM300 lines, both
      pickaxe lines, the MWL action row, both sign lines, all three journal tab lines, the
      title-screen badges button) is re-pointed, and the old names are referenced nowhere.
      That same regen must also preserve the two port-original talent string sets
      (`actors.hero.talent.test_subject.*`, `actors.hero.talent.tested_hypothesis.*` - see
      the talent row: no SPD source has them, so a source-faithful regen would silently drop
      both talents' names and descriptions in all 19 locales; carry them explicitly, ideally
      migrated to `port.*` keys).
      The same pass cleared six more source keys that resolved in no catalog at all (the
      real huntress `spirithawk.no_space`, the real recycle `inv_title` with an open-always
      picker, the generic `armorability.no_target` for both abilities - see
      `PORT_COVERAGE.md`), so the transactional audit is green again.
      The reverse gap exists too: `levels.hallslevel.exit_desc` (addressed by the section 3 city
      visuals) exists at `v3.3.8` but not in this catalogue, so the port answers with the City exit desc there until the regen lands.
      **Closed 2026-09-19: the locale set is now the real 22.** `be`/`eo`/`sv`/`zh-hant` are
      offered by `LANGUAGES` with `Languages.java`'s real `v3.3.8` statuses (`be` unfinished,
      `eo` complete, `sv`/`zh-hant` unreviewed), and `tools/i18n-extract.mjs` ships them via a
      second, optional `--legacy-spd-root` pointed at a `v3.3.8` checkout - the live checkout's
      own current branch is *older* than `v3.3.8` (pre-`v2.5.3` bomb family) and carries pre-`v3.3.8` keys `v3.3.8` dropped or renamed (`alchemicalcatalyst`, `flashbang`/
      `shockbomb`, `aquablast`) but has dropped these four locale files entirely, so a single
      `--spd-root` cannot serve both; the primary root stays the live checkout (preserving that
      dropped content the port still ships) and only these four locales fall back to the legacy one. Left unset,
      `--legacy-spd-root` degrades gracefully - those four locales simply ship empty and fall
      back to English, so the tool still works offline with zero args changed from before.
      `detectLanguage` also gained Java's own `Languages.matchLocale` special case: a bare `zh`
      primary subtag always resolved to Simplified before, so a `Hant` script subtag anywhere in
      the preference now routes to `zh-hant` first, matching `locale.toString().contains("Hant")`.
      Browser-verified live for all four (title screen + Settings window, real non-ASCII glyphs
      throughout, Settings' still-untranslated `port.*` strings honestly falling back to English
      per the stated port-strings gap). `i18nCheck`'s two placeholder assertions for this gap
      (`zh-Hant-HK falls back to zh`, `eo stays absent`) are updated to their real, now-passing
      expectations. See `PORT_COVERAGE.md`'s i18n row. **Complexity: M.**
- [x] Port the audio-settings mutes. **Closed 2026-09-19 (added with the item itself - no
  roadmap line covered `WndSettings`' audio tab):** the settings window grew Java's real
  `AudioTab` title plus its two mute rows (`music_mute`/`sfx_mute`, SPD's own strings in
  every locale, `Window.TITLE_COLOR` headers like Java's `title.hardlight(TITLE_COLOR)`),
  backed by `SPDSettings`' own `music`/`soundfx` persisted flags (`src/settings.ts`) gating
  the single `SpdAudio` choke point every cue and track already funnels through. Muting
  music stops it at once; unmuting replays the standing request (a deliberate improvement -
  Java waits for the next scene to start something). **Extended 2026-09-19 (Java-line
  settings pass):** the 0-10 volume sliders (`music_vol`/`sfx_vol`, Java's quadratic
  curve, live music re-glide + per-playback sfx scaling), the `music_bg` background-play
  toggle (conditional music suspend), `DisplayTab` brightness (Java's `FOG_COLORS` alphas,
  live fog re-render) and screen-shake steppers (0..4 multiplier, default 2 - correcting
  the "default 1" the coverage file previously claimed), and the `UITab` vibration toggle
  (persisted, model-only), all as `- value +` steppers / `✓` toggles under Java's own
  labels (no slider widget in this port). All values re-checked against Java
  (`SPDSettings.java`/`FogOfWar.java`/`PixelScene.java`, tag `v3.3.7`). **Still unported**:
  the Keys/Data tabs and grid/follow behavior. See `PORT_COVERAGE.md`'s audio row.
  **Complexity: S.**
- [x] Manage the dungeon camera zoom. **Closed 2026-09-19 (added with the item itself - no
  roadmap line covered `SPDSettings.zoom()`):** the persisted integer offset (Java's own
  `zoom` key, default 0) drives the dungeon camera as `3 + offset`, adjustable with Java's
  own `+`/`-` keys (numpad twins included) and a port-original `- level +` row under the
  settings window's real `DisplayTab` title - Java has no settings row for zoom (desktop
  zooms with keys, mobile with pinch), so that row's chrome is new while the preference
  underneath is ported. A mid-run change re-zooms the live camera through a subscriber,
  no scene rebuild. **Stated simplifications**: the offset gate is a fixed `[-2, +3]`
  (Java's is screen-derived around a density-derived default), and pinch-to-zoom stays
  unported. See `PORT_COVERAGE.md`'s camera row. **Complexity: S.**
- [x] Warn before a voluntary fall: stepping (or click-to-travel) onto a chasm cell
      asks first. Java's `Chasm.heroJump()` (`levels/features/Chasm.java`) pauses the hero
      and shows a `WndOptions` chasm/jump yes/no window: yes sets the `jumpConfirmed`
      latch and resumes into the jump (0.2s anti-misclick guard on both show and select),
      no cancels and the hero stays put. This port's `fallThroughChasm()`
      (`scenes/dungeon/actorTurnsHazards.ts`) falls immediately with only a log line, so a
      single misstep costs half the hero's HP. Port the window through the scene's
      `WindowStack` (input held while it is up, like the last-missile confirm), the latch,
      and the guard; forced falls (knockback, FeatherFall landing) keep today's path.
      **Closed 2026-09-21:** the step gate (`simulation/chasmJump.ts`, pinned in
      `test:simulation`) pauses for `showConfirmWindow` with Java's own
      `levels.features.chasm.*` strings, the 0.2s guard on both buttons, the
      hero-still-there check on "yes", latch-and-re-enter on "yes", latch clear on the
      fall, and queued-path cancel on either answer. Levitation skips the warning (any
      active levitation glides over - Java still warns when it is about to detach
      mid-step, which this port cannot time; documented simplification).
- [x] Zoom shortcuts: Ctrl++ / Ctrl+- and Ctrl+mouse-wheel drive the existing zoom
      offset. The `3 + offset` camera, the `[-2, +3]` gate and the live `onZoomChanged`
      re-zoom above already exist - only the bindings are missing (today: bare `+`/`-`
      keys, numpad twins, and the settings `- level +` row). Depends on what the `Input`
      layer already exposes: a Ctrl modifier on key bindings and a wheel-event seam;
      check both before estimating. **Closed 2026-09-21:** both exist - the `zoomIn`/`zoomOut`
      bindings fire by physical code with Ctrl held, and MWG reports Ctrl/Cmd+wheel as a `zoom`
      action. New `scenes/dungeon/zoomShortcuts.ts` steps the same offset on wheel sign (refusing
      while a window holds input, like the keyboard zoom) and `preventDefault`s Ctrl+plus/minus
      so the browser does not page-zoom alongside; bound once per scene, unbound on destroy.
      Step direction pinned in `test:simulation` (`simulation/zoomStep.ts`), coverage row added.
- [x] Review key management end to end against Java: key colors on the ground and in the
      inventory (`crystalKey`/`ironKey`/`goldenKey` art), locked-chest and locked-door pictures,
      and the opening flows (which key opens which lock, key consumption, locked-chest loot).
      Keys and the golden-key chest gate exist (`src/items/itemKinds.ts`, `groundPickup.ts`'s
      `lockedChestNeedsGoldenKey`); the art and the full open sequence are unverified.
      **Progress 2026-09-21:** the opening-flow audit found and fixed a real bug - keys carried
      no depth of their own, so one found on any floor unlocked a locked door or chest on any
      *other* floor too (Java's `Key.depth`/`Notes.keyCount(new IronKey(Dungeon.depth))` scope
      every key to the floor it was found on). See `PORT_COVERAGE.md`'s new key-management row.
      **Closed 2026-09-21, the art half.** Two real, confirmed-live bugs found and fixed:
      (1) `ironKey`'s bag-slot icon fell back to the generic "?" placeholder (frame 0) - unlisted
      in `itemSpecificFrames` entirely - while its *ground*-pile icon was wired to frame 56, the
      golden key's own frame (`ItemSpriteSheet.IRON_KEY/GOLDEN_KEY/CRYSTAL_KEY = MISC_CONSUMABLE+7/
      8/9` = 55/56/57, tag `v3.3.8`); both tables now carry all three keys at their real frames.
      Live-verified in-browser: the bag window now shows three visually distinct key icons (gray
      iron, gold, cyan crystal) instead of a golden key twice and a question mark. (2) A locked or
      crystal chest's *ground* sprite showed the contained item's own icon (spoiling its contents)
      instead of a chest - Java's `ItemSprite.view(Heap)` always draws `ItemSpriteSheet.CHEST/
      LOCKED_CHEST/CRYSTAL_CHEST` (36/37/38) for a chest heap regardless of contents, never the
      item inside. Fixed alongside (`CHEST_FRAME`/`LOCKED_CHEST_FRAME`/`CRYSTAL_CHEST_FRAME` in
      `dungeonConstants.ts`, `spawnGroundItem`). All seven cells (three keys, four chest variants)
      were already byte-identical to the real `v3.3.8` sheet in this port's own `items.png` -
      pixel-verified against a fresh extraction of the real sheet before wiring, matching this
      project's "check real source before assuming a gap" convention - so no art needed sourcing
      or patching, only the frame-lookup wiring. The locked-door terrain is also now confirmed:
      `visualTerrainAt` selects Java's `LOCKED_DOOR` frame 10 and `CRYSTAL_DOOR` frame 31, while
      an ordinary closed door uses frame 5. The complete key/lock visual review is therefore
      closed; the remaining SkeletonKey/WornKey behavior is documented as not ported in the
      coverage matrix.
- [x] Add keyboard navigation to menus, title screen first. Neither Java nor this port can be
      played or even started without a pointer today: buttons, tabs, lists and dialogs have no
      focus model, no visible focus indicator, and no key bindings (arrows/Tab to move, Enter
      to activate, Esc to go back). Start with the title screen (the first thing every player
      meets, disabled players included), then carry the same model through class select, the
      settings window, and the bag tabs. Port-original accessibility work, not Java parity -
      Java SPD has no such system. **Complexity: M.**
      **Progress 2026-09-22: the title screen slice is done.** `TitleScene` tracks a single
      `focusedIndex` into the same row/column grid its own layout already lays buttons into,
      moved by the existing `up`/`down`/`left`/`right` movement actions (only while no window
      is open, so a window's own input is never fought over the same keys), drawn with a
      visible white ring redrawn on every layout pass (so it survives a resize/orientation
      change), and activated by `confirm` - which now dispatches the *focused* button's
      `onClick`, not unconditionally `begin()` as before (a pointer click already goes to
      whichever button was clicked; keyboard confirm now does the same for whichever button
      is focused). Browser-verified live via dispatched keyboard events: default focus on
      "Enter the Dungeon", arrow-key movement through the grid, Enter opening the focused
      window, Escape closing it without moving focus, and the ring relocating correctly after
      a portrait-width resize.
      **Progress 2026-09-22 (second slice): class select is done.** `ClassSelectScene`
      carries the same focused-portrait/ring model over its 6-class grid (grid-aware:
      3x2 in landscape, 1x6 in portrait, reusing the layout pass's own bounds). `Confirm`
      mirrors a portrait click (select) the first time; pressed again on the
      *already-selected* portrait it dispatches Start directly instead of re-selecting
      it, so a keyboard player never needs to separately reach the on-screen Start
      button - a port-original interaction, not Java parity (Java has no keyboard path
      here at all). `Cancel` already returned to the title screen before this pass.
      Browser-verified live: default focus, arrow movement across the grid, Enter
      selecting Rogue (splash art/name/description/Start button all updated), a second
      Enter beginning the run as Rogue.
      **Progress 2026-09-22 (third slice): settings-window tab switching is done, in-tab
      widgets are not.** `showSettingsWindow` registers its own `Input.onAction` listener
      (stack-mode `Signal`, so it sits in front of the scene's own while this window is
      open) so left/right cycles the tab strip the same way clicking a tab icon does;
      removed on close so a lower listener gets the keys back untouched. `Cancel` already
      closed the window before this pass (`Window`'s own `closable` handling). **Deliberately
      out of scope, stated rather than assumed:** sliders, checkboxes and the language grid
      inside each tab stay mouse-only - each widget kind needs its own activate/adjust
      semantics (a slider needs value-stepping, not just selection), which is a materially
      bigger task than a focus ring. Browser-verified live: opening Settings from the
      title screen, arrow-cycling from Display to Interface tab, Escape closing the window
      with title-screen focus correctly restored to the button that opened it.
      **Progress 2026-09-22 (fourth slice): bag-tab switching is done - the item grid
      itself already had keyboard support before this pass.** `IconGrid` (`mwg/two-d/ui`,
      the framework component the bag's item grid is already built from) turned out to
      already handle `up`/`down`/`left`/`right`/`confirm`/`cancel` internally with its own
      visible highlight - `InventoryWindow.handleAction` already delegated to it, so a
      player could already move the highlight and open an item's detail view by keyboard
      before this session touched anything. What was missing was only the category/pouch
      tab strip, the same click-only gap the title/class-select/settings screens had:
      `menu` (Tab/KeyI, otherwise unused while the bag is open, since `IconGrid` doesn't
      consume it) now calls `TabbedList.nextTab(1)`, cycling all nine tabs (four
      categories, five sub-bag pouches) in the order `createList` declares them. Browser-
      verified live: opening the bag, Tab switching from "Tout" to "Usage" with the grid
      re-filtering, arrow-key movement plus Enter still opening an item's detail view
      (a food ration) on the new tab, Escape closing both the detail and the bag.
      **Progress 2026-09-22 (fifth slice): settings-window checkboxes are keyboard-focusable
      now, sliders and the language grid still aren't.** `showSettingsWindow` scans each
      tab's built `node` for direct-child `SpdCheckBox` instances (every existing tab builder
      adds its checkboxes flat, not nested), draws a focus ring over one of them, up/down
      moves it, confirm calls the checkbox's own `setChecked(!checked, true)` (its existing
      toggle method - no new activation semantics needed, unlike a slider), and switching tabs
      resets focus to the first checkbox on the new tab. This is opportunistic reuse of an
      already-simple widget, not the full "every widget kind" scope: a slider still has no
      keyboard value-stepping, and the language grid (`langsTab`, a `SpdButton` grid, not
      `SpdCheckBox`) is unaffected by this pass's checkbox-only scan. Browser-verified live:
      focus starts on Fullscreen, moves to the colorblind checkbox, confirm toggles it, and
      switching from Display to Interface resets focus to that tab's own first checkbox.
      **Progress 2026-09-22 (sixth slice): sliders are keyboard-adjustable now too.** The
      checkbox-only focus scan above widened to also find `SpdOptionSlider` instances
      (`focusablesIn`, still a shallow direct-children scan, still visual order); a new
      public `SpdOptionSlider.step(delta)` mirrors what a completed drag already does (clamp,
      move the thumb, fire `onChange`). Left/right now context-switches: it adjusts the
      focused slider by one tick if one is focused, and only falls back to the previous
      tab-switch behavior otherwise - so the same two keys serve both jobs without a mode
      toggle, and a slider that happens to be a tab's first widget (Interface's own
      "toolbar config" row) is reachable and adjustable immediately on entering that tab.
      Browser-verified live: down-arrowing past both Display checkboxes onto the brightness
      slider, right-arrow driving its thumb to max: up-arrowing back to a checkbox,
      right-arrow correctly switching tabs instead (no regression), and the new tab's own
      first-widget slider (toolbar config) immediately left/right-adjustable on arrival.
      **Progress 2026-09-22 (seventh and final slice): the language grid is done, and a real
      keyboard dead-end found along the way is fixed.** `langsTab`'s own build result now
      carries an optional `focusGrid: { items, cols }`, keyboard-navigated by its own
      `ClassSelectScene`-style row/col math (up/down move by row, clamped; left/right move by
      one, clamped; confirm dispatches the focused language button's `onClick`, exactly the
      same rebuild-and-relabel path a mouse click already takes). **Found and fixed live
      while testing this slice**: tab-switching had been living on left/right since the third
      slice, which worked while only checkboxes existed (they never claim those keys) but
      quietly broke the moment sliders did - Input's own tab is two sliders and nothing else,
      so every left/right there adjusted one instead of ever reaching another tab, and
      up/down only ever toggles between the two sliders, never landing on a non-slider widget
      to unstick it: tab-switching became unreachable by keyboard on that tab, a real dead
      end no earlier slice's testing happened to hit (their tabs all mix checkboxes in).
      Fixed by moving tab-switching onto `menu` (Tab/KeyI) - the same convention the bag
      window's own tab strip already uses - so left/right unambiguously means "adjust the
      focused control" everywhere, with no fallback and no competing claim. Browser-verified
      live end to end: Tab cycling all six tabs including the two-slider Input tab (previously
      the trap), arrow movement across the language grid, confirm selecting Spanish and the
      whole title screen rebuilding in it exactly as a mouse click would, with the title
      scene's own keyboard focus still intact afterward. **This closes the entire item**: all
      four originally-named screens (title, class select, settings, bag) are keyboard-
      navigable, including every settings-window widget kind (tabs, checkboxes, sliders, the
      language grid).
- [x] Add colorblind options to the graphics settings. Too much state here is color-only:
      buff/debuff icon tints, HP-bar thresholds, key colors, trap and hazard highlights. Offer
      at least deuteranopia/protanopia/tritanopia-safe palettes (plus a high-contrast pass if
      it falls out cheaply), persisted like the other display settings, with every color-coded
      element re-checked against each palette rather than assumed. Port-original accessibility
      work, not Java parity - Java SPD has no such system. **Complexity: M.**
      **Progress 2026-09-22: the central status palette is done, not every color-coded
      element.** A new `settings.colorblind()` boolean (persisted like the other display
      settings, `port.ui.colorblind` checkbox added to the Display settings tab, all 19
      locale catalogs) swaps `ui/spdTheme.ts`'s `SPD_STATUS_COLOR` (positive/negative/
      warning/neutral - the palette the game log, floating combat text and status flashes
      all read from, 22 call sites across 8 files) and `ui/buffOverlays.ts`'s buff-text
      tint to one Okabe-Ito-derived safe set. **Deliberate simplification, stated rather
      than assumed:** one palette, not three separately tuned deuteranopia/protanopia/
      tritanopia sets - Okabe-Ito is validated jointly distinguishable under all three at
      once, so one safe set clears the "safe under each" bar without three to keep in
      sync. Browser-verified live: the checkbox toggles and persists (`localStorage`
      `colorblind: "true"`).
      **Progress 2026-09-22: monster HP-bar colors are done.** `refreshHealthBars`'
      per-creature `Bar` (`deathSaveRefresh.ts`) filled green-on-red (`0x00ee00` on
      `0xcc0000`) - the filled and missing portions read as similarly dark under red-green
      colorblindness, and unlike the hero's own HP bar (a real SPD texture strip, not a
      color fill, so nothing to swap there) this one is this port's own plain `Bar` color
      fill. `colorblind()` now swaps it to the same Okabe-Ito-derived pair
      `SPD_STATUS_COLOR` already uses (bluish-green filled, vermillion missing), read once
      at bar creation (matching this map's own per-creature caching - a mid-run toggle only
      affects bars created after it). Live-verified: a damaged monster's bar reads exactly
      `0x009e73`/`0xd55e00` with the setting on. Key art was checked and found to need
      nothing: each key already reads by its own distinct pixel art (gray/gold/cyan), not a
      swappable tint, so there is no color-only state there to begin with.
      **Progress 2026-09-22: the one hazard-telegraph highlight is done.** An audit of every
      floor/tile overlay found exactly one color-only hazard indicator:
      `NewbornFireElemental.doAttack()`'s red `TargetedCell` telegraph (the 3x3 blast-radius
      warning, `refreshTargetedCellsOverlay` in `monsterAi.ts`) - pure `0xff0000`, Java's own
      exact tint. `colorblind()` now substitutes the same Okabe-Ito vermillion
      `SPD_STATUS_COLOR.negative` already uses: still reads as "danger", but stays
      distinguishable from the palette's own bluish-green "safe" tones, unlike pure red under
      red-green colorblindness. Live-verified via a forced render: the 3x3 telegraph around
      the hero renders in the expected orange/vermillion tone, not pure red. No other
      color-only trap/hazard indicator was found in the audit (traps and hazard cells are
      identified by their own distinct sprite art, not a swappable overlay tint, the same
       shape as the key-art finding above).
       **Progress 2026-09-23: the high-contrast pass is done.** A second port-original
       setting (`highContrast()`, persisted `highcontrast`, default off, its own
       Display-tab checkbox wired to `port.ui.highcontrast` in all 19 catalogues)
       swaps the same three audited consumers to full-saturation primaries - positive
       cyan, negative magenta (the red/green pair red-green vision confuses, re-hued
       at maximum luminance), warning/neutral/default unchanged - winning over the
       colorblind set where both are on; the telegraph goes magenta on the same
       precedence. Pinned in `test:settings` (persistence plus the HC-first source
       shape for the Pixi-bound sites) and `verifyBuffOverlays.mjs` (tint values
       plus precedence). See `PORT_COVERAGE.md`'s new colorblind/high-contrast row,
       which also records the one residual: the monster HP bars read colours
       once at creation (mid-run toggles only affect later bars); their own
       high-contrast swap is wired since 2026-09-23 (codex-03: HC-first
       `0x00ffff`/`0xff00ff` at the same read-once construction, pinned in
       `test:settings`, browser-verified) - the read-once limitation is the
       part that stays, shared with the colorblind swap from the start.
## 9. Build the Java-vs-TypeScript parity harness

**Status check**: none of these six are done in the literal sense this section asks for - an actual
differential harness running both the real Java build and this port side by side against identical
seeds/traces - and none should be marked `[x]` on the strength of what already exists. What does
exist, so the gap is the real remaining one rather than a from-scratch build:
`tools/verify*.mjs` (wired into `test:simulation`, 195 simulation + 7 banner + 36 vault + 6 overlay checks as of 2026-09-21, plus the `test:items` pins and the armor-ability checks inside `test:simulation`) already pin combat rolls, damage
curves, buff timing and turn-cost/scheduling - but as *values checked against a transcription of the
Java source*, not against a running Java build, which is the bar "compare both implementations"
sets. **Honesty pass 2026-09-21, per bullet:** levelgen RNG-call-order (bullet 2's level
part) is the only piece done literally - 26/28 `TRACE-IDENTICAL` plus 2 classified oracle skew,
last run 2026-09-19 (the reference dumps are not in this repo and need the Java checkout's
harness to regenerate, so this was not re-run today; no levelgen code changed since). Item,
monster and quest *generation* RNG rides the same floor-build stream on those floors, but no
standalone item/monster/quest-trace comparison exists. Bullets 1, 4 and 5 are genuinely
unstarted in the literal sense: the Java harness dumps levelgen, not scripted play, so there
is no driver for fixed-seed action traces, quest/boss/save-load differentials, or a
screenshot matrix (only targeted `*-livecheck.mjs` probes). Bullet 3 is covered to the
transcription bar by the suites above. Bullet 6 is `PORT_COVERAGE.md` itself, row by row.
None of the six boxes tick on that basis; the remaining work is real and itemized, not a
re-verification of what the suites already pin. **Unblocked 2026-09-19:** the suite aborted at hunger for a day (stale STEP=10 expectations left behind by the STEP 1 fix), hiding every check after it - syncing those expectations un-hid three more stale sets (buff-fixture poison stream, MINIBOSS/BOSS comment-regex + sets, hero-turn/hero-actions hunger math) and, in the miniboss case, a real data bug (Eye/Warlock/plain-Elemental over-looted on boss wealth tiers Java never gives them). The full suite passes for the first time. `PORT_COVERAGE.md` already does the sixth bullet's classification row by row, as a running
narrative rather than one finished audit pass. Screenshot/animation-timing comparison has real
infra (pixel-hash probes, per-feature `*-livecheck.mjs` scripts) but only for the things those
scripts targeted. **Triage 2026-09-17:** the Java side is real and runnable after all - the
SPD checkout's `desktop:runHarness` task (Temurin JDK 21, offline Gradle build green) dumps 36
reference blocks (4 seeds x depths 1-9: room graph plus paint maps), and `npm run parity:levelgen`
diffs this port's own generator against them (`tools/levelgenParity.ts`, standalone - it needs the
Java checkout, so it stays out of `verify`). Settled result: 26/28 on depths 3+ fully identical
(feelings, exact room-rect sets, painted maps); the 2 remaining diffs are seed999999999999/depth9
(207 cells, water/grass/door/trap cascade with matching graph - first divergence is grass at row 2,
then door picks at rows 7/18/22) plus one structural outlier, seed42/depth8
(different dims, disjoint rects - but the same room-kind multiset, so selection matches and only
placement/sizing diverges). Fixed since the 22/28 count: all four depth-5 Goo arenas (arena
`center()` spawn draws, `GooBossRoom.canMerge() == false`, Diamond/Walled `canPlaceWater() ==
false` - see PORT_COVERAGE.md). Depths 1-2 print as UNSTABLE and stay out of the count: Java drops
the guidebook pages with an intentionally unseeded generator, so even Java-vs-Java is not
reproducible there (the heap shifts `paintGrass` draws). Probe details: TS room-kind labels ride
on `PortedFloor.rooms` for kind-level triage, and both sides rtrim trailing chasm before the
cell compare. **Progress 2026-09-18**: RNG-call-order comparison (bullet 2 below) is no longer
unstarted for levelgen - it was wired but silently broken, reporting a false divergence at
draw 0 on *every* floor including the 26 that already had matching output. Two real bugs fixed:
the trace log's own text was wrong for every 32-bit draw (signed-vs-unsigned formatting, not an
RNG bug - see `PORT_COVERAGE.md`), and `generateFloor()` was genuinely burning `spdSeedForDepth`
twice per floor (a redundant pure re-derivation, harmless to shared state but doubling the
trace). With both fixed, all 26 matching-output floors on depths 3+ are now confirmed
`TRACE-IDENTICAL` - true RNG-call-order equality, not just coincidentally-matching final maps -
and the two still-open floors have exact divergence draw indices: seed42/depth8 at draw 321,
inside `RegularBuilder.createBranches`'s per-branch retry loop (Java takes three consecutive
extra `bits=31` draws there that this port does not, then both sides resync perfectly for the
rest of the floor); seed999999999999/depth9
at draw 22626, inside `paintMazeConnection`'s maze-growing loop. **Narrowed 2026-09-19, a dead
end recorded so it is not re-walked**: the seed42/depth8 gap traces to `createBranches`'s
SecretRoom-vs-ConnectionRoom retry guard needing `roomsToBranch[i]` to be a real secret room at
that index in Java but not in this port for this seed/depth, despite byte-identical draws up to
that point - a content (which room is secret) question, not an algorithm one. `createSecretRoom`'s
own selection algorithm was checked against it too and found to not match tag `v3.3.8`'s real
`SecretRoom.createRoom()`, but implementing that literal algorithm regressed the whole suite
26/28 -> 13/28 (depths 3+), proving this port's actual levelgen RNG reference is not `v3.3.8` for
that call and the existing "min of 4 rolls" shape - despite its uncited comment - is the
empirically correct one; left unchanged. seed999999999999/depth9 carries the same signature
(short exactly 3 draws overall, same as seed42/depth8) despite diverging in different code
(`paintMazeConnection`'s `growMaze`, algorithm and door-order both checked and matching) -
circumstantial support that both floors share one cause (which room is secret) rather than two
separate bugs. See `PORT_COVERAGE.md`'s matching note. Chasing the
first index closed
a real, separately-documented suspect from an earlier audit pass: `createBranches` was a `void`
where Java's is `boolean` (`failedBranchAttempts > 100` gives up and lets the caller's builder
return `null`, retrying the whole room graph) - fixed, though confirmed *not* the cause of
either open diff (`failedBranchAttempts` never approaches 100 for these two seeds), so both
remain open for a future pass. **Trace-bisected 2026-09-19** (per-floor RNG-draw traces on both
sides plus the `traceStackWindow` call-site facility; no shipped code changed by the bisection
itself): secret *selection* is exonerated on both floors - the room-kind multisets are identical
(honeypot secret on both sides for seed42/depth8), and the port's secret-branch guard was
instrumented and behaves correctly there (honeypot guardRounds 1,1,2). seed42/depth8 splits at
draw 321 with the port mid-`placeRoom` angle retries while Java advances to the next branch
iteration's `element()`; spot-checked room sizes match while every position differs, and the port
draws ~2190 more post-split yet still converges attempts=1 (Java: attempts=1) - a
placement-outcome divergence from identical RNG inputs, i.e. a deterministic geometry/logic
difference on the placement path (branch order unexcluded), not an RNG-call difference. The
"resync perfectly" reading does not hold on current traces (0/60 post-gap lines match; 4390 vs
6582 draws). seed999999999999/depth9 matches through draw 22625 (graph, all painting, all three
trap class rolls); the split is one extra Java float between trap chances#1 and element#1
(net java+3 overall, with 3 extra TS ints at the tail pointing at item-substream ordering) - in
`paintTraps`, not in maze-growing, superseding that location. The checkout HEAD is custom
history (`v3.3.8` is not its ancestor), so the next pass must verify against the checkout
worktree Java that actually produced the dump, not only the `v3.3.8` tag.
**Resolved 2026-09-19:** both open floors are one oracle version-skew, not two port bugs.
Call-site attribution on both sides (port `traceStackWindow` probes, since reverted, plus
a new env-armed stack window in the harness's scratch `TracingRandom`,
`LEVELGEN_STACKWIN=seed:depth:lo-hi`, writing `levelgen_stacks_<seed>_<depth>.txt`)
proves the mechanisms: seed42/depth8's draw-321 gap is the port refusing a crystal-room
door under `v3.3.8`/`4.0.0-beta`'s center-strip `CrystalPathRoom.canConnect` where the
worktree oracle (v2.1.4-era `core/`, predating upstream's v2.2.0 crystal redesign)
accepts it under refuse-center - exact door cells (15,21),(15,22) on rect (7,20,15,27)
verified against both rule texts - followed by a port placeRoom retry cascade;
seed999999999999/depth9's draw-22626 gap is one extra Java `paintGrass` float from the
same redesign shifting the crystal entry door ((40,22) vs (41,22)) and an internal
crystal door ((40,24) vs (38,26)), with count-resync and shifted trap/wandmaker
positions making the 47 cells. Secret selection is exonerated (honeypot secret both
sides); the maze-`growMaze` and item-substream theories are withdrawn. User decision:
keep the `v3.3.8`/`4.0.0-beta` behavior, classify both as oracle skew in
`PORT_COVERAGE.md` - no port change, 26/28 `TRACE-IDENTICAL` plus 2 classified.
**Fresh local-oracle probe 2026-09-25:** the parity runner now also checks the trap count
against the Java dump. Re-running it with the reference checkout's current, locally
instrumented dump produced 25/28 map/feeling/rect matches on deterministic depths 3+;
it exposed a further 24-cell map difference at seed `123456789`/depth 7 and reports
4 TypeScript traps versus 3 Java traps at the already-known seed `42`/depth 8 layout
divergence. This dump is an uncommitted local artifact, so those observations are audit
leads only; verify the exact oracle source and regenerate before revising the prior
version-skew classification.
Still genuinely unstarted: RNG-call-order comparison

beyond levelgen, and loot/quest/boss-transition/save-load comparison.

- [x] Compare both implementations with fixed seeds and identical action traces... - moved to `BACKLOG.md` B1 (2026-09-24, ongoing epic, not closable by a finite change).
- [x] Verify RNG call order for level, item, monster, and quest generation... - moved to `BACKLOG.md` B2 (2026-09-24, ongoing epic, not closable by a finite change).
- [x] Verify combat rolls, damage, status effects, and turn timing. **Complexity: M.**
      **Closed 2026-09-21:** `tools/verifyCombatRolls.mjs` (wired into `test:simulation`)
      pins the formula shapes deterministically - stub RNGs stand in for Java's draws
      (`float(x)` returns scripted unit fractions scaled by the stat, endpoints for the
      rest), so there is no sampling noise: the two-uniform-rolls hit comparison as an
      exact 6-call sequence, Bless/Hex/Daze/magic/surprise/encumbrance boundaries
      (inclusive, as Java), damage endpoints with the armor-roll scratch floor, the full
      attacker multiplier chain in Java order (fury/weakness/berserk/blazing/growing/
      aggression/vulnerable/giant/antimagic/excess-STR), Preparation's best-of-N plus
      rank bonus, status-tick deal/redraw/decrement/expire (including magicalSleep's
      no-tick skip), and the pure-number helpers. Turn timing: searching cost a 1-turn
      spend against Java's `TIME_TO_SEARCH = 2f` - fixed in `TURN_COSTS` with cost pins
      in `tools/verifyHeroActions.mjs`, and the headless harness now ticks hunger
      per turn (a lone search runs 296 to 298). Closed 2026-09-21 by the turn-loop
      owner, who threaded the cost end to end (`finishHeroTurn(effects, turnCost)`,
      per-tick scene loops, forwarding pinned in `verifyHeroTurn`) - see
      `PORT_COVERAGE.md`'s combat-rolls row for the full per-tick inventory.
- [x] Verify loot, quest outcomes, boss transitions, and save/load state... - moved to `BACKLOG.md` B3 (2026-09-24, ongoing epic, not closable by a finite change).
- [x] Add screenshot and animation-timing comparisons for visual parity... - moved to `BACKLOG.md` B4 (2026-09-24, ongoing epic, not closable by a finite change).
- [x] Classify every remaining difference as either an implemented Java behavior or an explicitl... - moved to `BACKLOG.md` B5 (2026-09-24, ongoing epic, not closable by a finite change).
- [x] Audit every `undefined` in the source as a clue to unimplemented functionality (missing
      returns, unfilled optional paths, stubbed branches). **Complexity: S.**
      **Closed 2026-09-21:** all hits classify clean - nullish/compare idioms, `T | undefined`
      lookup-or-missing returns, optional context hooks, and documented Java-mirroring no-ops;
      the only TODO/FIXME lines cite Java's own FIXME guards (already implemented beside each
      citation), and there are no empty stub bodies or swallowed catches. Two standing gates
      keep it that way: `noImplicitReturns` in `tsconfig.json` (the probe was already clean, so
      no missing-return path exists to grandfather) and `tools/audit-undefined.mjs`, wired into
      `npm run check`, which fails on bare TODO/FIXME markers and empty-message throws.
- [x] Check the code for multiple definitions as a clue to under-usage of the MWL file (values
      hardcoded in TypeScript that belong in authored data). **Complexity: S.**
      **Closed 2026-09-21:** audited monster stats (MWL-read), wands/shop/prices/XP curve (all
      MWL-read), and the Cleric/talent tuning family. Five duration constants duplicated
      `buffDurations` rows with Java-verified equal values and now read `BUFF_DURATION`
      instead (`divineSense`, `holyWeapon` imbue cap, `guidingPriestCooldown`,
      `lanceCooldown`, `auraProtection`, `lethalHasteCooldown`); per-source literals that
      differ from the table (ShieldOfLight 4-vs-5, vulnerable 5-vs-20, Radiance paralysis 3)
      match Java's own applied-vs-`DURATION` splits and stay. Standing pins: the new
      `single-sourced` check in `tools/verifyClericSpells.mjs` plus the
      `lethalHasteCooldown` row in the simulation suite. See `PORT_COVERAGE.md`'s MWL row.
## 11. Architecture refactor toward the v3 target

This section tracks structural work, as distinct from the Java-parity work above. See
`SPD_ARCHITECTURE_TARGET_V3.md` for the target architecture (Command -> State + Events simulation,
renderer-free `EntityId`-addressed actors, event-driven presentation, data/function/method-driven
business families instead of Java-class transposition) and which parts of it are blocked on `mwg`
capabilities not yet released versus actionable now. `SIMULATION_ARCHITECTURE.md` tracks the actual
extraction steps taken so far (turns, combat, buffs, hero actions, movement) and the next planned
one.

- [x] Step 6: give every `Combatant`/`Creature`/`GroundItem` a stable id (`simulation/entityId.ts`),
      and move `sprite` out of `Creature`/`GroundItem` into a `spriteFor` view registry keyed by that
      id (see `SIMULATION_ARCHITECTURE.md`'s "Step 6").
- [x] Produce the section 22A/22B data/function/method analysis matrix for one monster family
      (Rat/Snake/Crab/Goo, see `MONSTER_ANALYSIS_RAT_SNAKE_CRAB_GOO.md`) before any class-level
      monster refactor, per SPD-ADR-010.
- [x] **`mwg@0.9.1` is now the published dependency**: its `core.EntityRegistry`/`EntityId`,
      `simulation.SimulationRuntime` (Command -> State + Events + cost + snapshot runtime) and
      `core.PresentationQueue` are available to the port, and the first runtime adapters are in use.
      The pin was raised deliberately (not as a side effect of other work) with the full verification
      suite re-run.
- [x] Next real phase: wrap the existing per-domain rule functions (`simulation/combat.ts`... - moved to `BACKLOG.md` B6 (2026-09-24, ongoing epic, not closable by a finite change).
- [x] Consider replacing `simulation/entityId.ts`'s local counter with MWG's own `core.EntityRegistry`
      now that it exists (SPD-ADR-002) - resolved as a split decision: the `EntityId` type *is* MWG's
      own, but the simulation layer keeps its local prefixed counter because it must stay free of
      runtime MWG dependencies. `EntityRegistry.add(entity, requestedId?)` has accepted caller-chosen
      ids since MWG 0.7.2, so save-compatible ids are possible; adoption belongs at the scene/adapter
      layer only if a consumer needs the registry's reverse lookup. The current `spriteFor` is a
      purpose-built id-to-sprite map and has no reverse-lookup call site. The earlier claim that the
      API lacks caller-chosen ids was stale.
- [x] Extract `main.ts`'s `attack()` pure resolution (hit/damage rolls, weapon-affix/talent bran... - moved to `BACKLOG.md` B7 (2026-09-24, ongoing epic, not closable by a finite change).
- [x] Compare `mwg/i18n` against the plan's section 22C "Semantic Messaging" shape before committing
      to SPD-ADR-012. It matches (`SemanticMessage`/`MessageChannel`/`MessageFormatter`/
      `createCatalogFormatter`, `EntityTextResolver`/`GrammaticalEntity`, CLDR plurals, FTL, catalog
      audit tools), and the catalog mechanism is already adopted. Pending is only the message half
      (typed messages at `say()` sites, combat log lines as pilot).
- [x] Continue producing the section 22A/22B analysis matrix for the remaining monster/item/buff... - moved to `BACKLOG.md` B8 (2026-09-24, ongoing epic, not closable by a finite change).
- [x] **MWG-utilization audit**: checked whether this port reimplements functionality `mwg` already
      exports. Well-utilized overall, no action needed on `Roguelike.Pathfinder`/`Blob`/
      `Actors.rollLoot`/`Charges`, the `EntityId` re-export, the Java-bit-matching LCG RNG
      (`spdRng.ts`, correctly not using mwg's xoshiro) or `ui/floatingText.ts` (a justified sibling,
      not a duplicate). Three genuine gaps were found, and all three are resolved in the same pass -
      `heroBarrier`'s pooled model (three real bugs, not one ordering simplification), section 10's
      stale `eternalFire` claim, and `summonSkeleton`'s push-aside (where the audit's own suggested
      `knockbackPath` fix would have been wrong - Java's rule is an 8-neighbour search maximizing
      `trueDistance`, needing no framework primitive at all). No UI-widget/i18n-catalog/scheduler/
      FOV/geometry reimplementation found elsewhere. **Closed 2026-09-17:** the outstanding re-run already happened - the audit was refreshed against installed 0.14.0 on 2026-09-15, and `npm run mwg:check` confirms no newer release exists today (pin, installed and published latest all 0.14.0).
      The current API adoption inventory is in `coverage/rows-architecture-mwg-and-simulation.md`.
      **Progress 2026-09-19:** bumped to 0.15.0 (purely additive - table references, persisted settings + screen, auto-pause/mute, quality scaling, ducking, `Meter`, `SpriteGroup`; `npm run mwg:check` confirms pin/installed/latest all 0.15.0). Adopted: `tableReferences` replaces the hand-copied ground-kind set in `tools/compile-mwl.mjs` (negative-probed), `SpdAudio` gains the `AudioSuspendRig` pair wired into `new Game({ audio })` for auto-mute on hide, `mwg/core.Settings` persists action bindings and keyboard/controller slots in `src/ui/keyBindings.ts`, and `Game` enables `qualityScaling` with its conservative frame-time defaults. The broader Java-shaped preferences remain in `src/settings.ts` to preserve SPD's individual keys and defaults; `two-d/ui.SettingsScreen` stays deferred because its common audio/zoom/control fields do not replace the translated multi-tab SPD settings window. `SpriteGroup` remains deferred pending evidence it can gate the port's required offscreen animation updates without changing resumed animation behavior; ducking/`Meter` remain unused because no existing call site has a compatible need. Correction 2026-09-19: the "silent removal" first
      written here never happened - the published 0.14.0 artifact already has `category`, no
      `sourceClass` (checked tarball to tarball); the stashweapon writer was new code that never
      compiled under either version, and rides a cast because `sourceClass` is port-owned data.
      **Re-audit 2026-10-05 against installed and published 0.25.0:** the inventory now includes
      the adopted MWL reference/type-generation proposals P21/P25/P26, shared-runtime randomness
      P22, scoped `createHandles` P23, journal-free runtime dispatch P24, and MWG `ListView`, asset
      paths, `StatusVisuals`, shared player `Settings` for bindings and challenge selection, and
      `QualityScaler` integrations (see the
      proposal register in `4MWG/IMPROVEMENT_PROPOSALS.md` and the compatibility checks). MWG
      `MessageLog`, `FogLayer`, and `LiquidLayer` (0.22.0) are adopted for their matching UI layers;
      `SpriteGroup` is used for wall-effect particles outside the camera view, with its intentional
      visual timing difference recorded in the UI coverage row. The 2026-09-19 `SpriteGroup`
      deferral and the game-log line-budget non-adoption are superseded. `ducking`/`Meter` remain
      unused because no compatible call site exists; the account-wide Bestiary now uses MWG
      `Collection` records with migration from its old `SaveSystem` slot. The challenge setup
      selection now uses the same `Settings` instance as key bindings, with a one-time migration
      from its old standalone localStorage key. `SettingsScreen` still cannot replace SPD's
      translated multi-tab window. `JavaRandom` (0.22.0) is the base of the SPD-specific
      `SpdJavaRandom`; `Roguelike.neighbourOffsets(8)` now supplies both Patch smoothing scans,
      while the force-fill loops keep their order-sensitive game-owned flat offsets.
      `npm run mwg:check` confirms pin, installed package, and published latest are all 0.25.0.
      **Update 2026-10-07 against installed and published 0.26.1:** the pin moved deliberately to
      `^0.26.1` (both the `mwg` alias and the direct `@datamoc/mw_games` dep, which the tools import by real
      name). Adopted from the 0.26 surface: `core.chebyshev`/`core.NEIGHBOURS8` (verifyActorCollision), the
      corruption zap's draws through `Random.weighted` with the injected `RandomSource` (P33; the audit's
      one runtime-import exception carries its reason), and the shipped `./api-manifest` behind a new
      compatibility check. Documented as a deliberate collision: `cone.ts`'s float-precision
      `PointF.distance`. Not adopted, with reasons: `mwg/headless` (temp-tree shims not switched - P29 stays
      open), the shipped adoption auditor (P30) and browser driver (P32) - the port's own audit gate and
      `browserTest.mjs` carry port-specific governance and choreography. `npm run mwg:check` confirms pin,
      installed package, and published latest are all 0.26.1.
- [x] Re-check `mwg`'s exports on every version bump for the plan's remaining assumed primitives
      (raw 2D primitive re-exports, the Semantic Messaging shape). Re-checked at 0.4.2, 0.5.0 and
      0.5.1; `Types2D` arrived but remains type-only, so Phase 0's exit criterion still cannot be
      met. P1 (`EntityRegistry` caller-chosen ids) shipped in 0.7.2, and phase one of P2's
      value-level 2D primitive story shipped as `two-d/pixi-interop` in 0.7.8; the port retains
      `pixi.js` as the framework's peer backend. `core.ReactionTable` was evaluated and deliberately not retrofitted at every
      latch/transition site (each is already a minimal boolean; a table costs net lines plus save
      plumbing) - it is recorded in `SPD_ARCHITECTURE_TARGET_V3.md` as the designated v3
      event-presentation mechanism instead.
- [x] **Code-quality note**: a long `if (x === 'a' || x === 'b' || ...)` OR-chain is itself a code
      smell. Where the values share a real, checkable structural property (a common prefix, a shared
      category the item's own definition carries, or a lookup table/`Set` membership test), prefer
      that over enumerating every literal by hand - it stops scaling linearly with every new case.
      **Keep It Simple, Stupid (KISS) is a good default principle here.** Closed this pass: a regex
      sweep of every such chain in `main.ts` found one genuine instance (`spawnMonster`'s 8-clause
      "never sleeps on spawn" gate, extracted into `monsters.ts`'s `NEVER_SLEEPS_KINDS` Set); the
      other short chains are each a fixed, real-world-bounded enumeration that doesn't grow with new
      features, and were deliberately left alone rather than converted for no structural reason.
      `tsc`/build/both suites green.
- [x] **Data-driven dispatch pass**, acting on the note above for the two largest instances found by
      a full `main.ts` audit (205 `kind ===`/`id ===` checks across ~19 functions).
      `quaffPotion`'s 39-branch chain became a `potionEffects` `Record<Kind, handler>`, and
      `takeMonsterTurn`'s 236-line 16-case ranged cascade became `rangedAiOverrides` (each handler
      returning `true` if it consumed the turn, `false` to fall through to the shared movement AI;
      three shared cases route through one helper from two keys). `spawnMonster`'s 37 branches became
      real data tables (`DEPTH_SCALED_STATS`/`BASE_KIND_ALIASES`/`SPRITE_KIND_OVERRIDE`) plus
      `NPC_KINDS`/`BOSS_KINDS` sets - the texture chain collapsing from 12 checked cases to one
      lookup once re-derived correctly. Browser-verified live for every handler with real branching
      complexity, and via direct texture-identity comparison for the sprite table. **Not a candidate
      for `mwg` itself**: the *pattern* (keyed handler registry) is generic, but every handler body
      is SPD-specific game logic, which the licensing boundary forbids putting in `mwg`. Recorded as
      a possible upstream proposal (a generic `keyedDispatch<K, Args>` utility, or documentation of
      the pattern) for the user to raise in the framework's own repo.
- [x] **File-size refactor: keep every hand-written source file human-readable.**
      **Closed 2026-09-21, correcting a badly stale claim.** This bullet's own narrative below still
      reads `dungeonScene.ts` at 22,534 lines after its 44th micro-extraction and predicted the
      remaining seams needed the section-11 runtime migration to move further - both now false. The
      file is **2,439 lines** as of this check (`wc -l src/scenes/dungeonScene.ts`), split by domain
      into `src/scenes/dungeon/*.ts` (`combatResolution.ts`, `environmentFireTraps.ts`,
      `panelsSingleUse.ts`, `turnLoopAiming.ts`, `actorTurnsHazards.ts`, `monsters/monsterAi.ts`,
      `bosses/bossLogic.ts`, `deathSaveRefresh.ts`, `hero/inventoryQuickslot.ts`,
      `hero/armorAbilityUse.ts`, `hero/weaponSpellsGear.ts`, `hero/clericSpellFlows.ts`, and more)
      mixed back onto `DungeonScene.prototype` via `Object.assign`, each file taking a `Mixed<typeof
      ...Methods>` slice of the interface - a larger structural jump than any single extraction this
      bullet documented, whose own intermediate history isn't reconstructed here (it happened across
      sessions this pass has no transcript for; `git log`/`git show` on the relevant files is the
      real record if it's ever needed). `npm run check`'s `tools/check-file-budget.mjs` gate is live
      and green: every hand-written file fits 2,000 lines except four narrow, deliberate,
      currently-declining overages in `tools/file-budgets.json` (`dungeonScene.ts` 2,439/2,445,
      `environmentFireTraps.ts` 2,002/2,010, `inventoryQuickslot.ts` 2,212/2,220, plus
      `portStrings.ts` at a fixed 12,259 - translation data, not logic, with no seam to extract
      along). The stated objective - no hand-written `.ts` file too large for a reader to hold its
      structure or review a diff touching it - is met; further shrinking any of the three narrow
      overages remains ordinary, optional follow-up work, not a standing gap.
      `src/scenes/dungeonScene.ts` is ~23,600 lines and still growing with every ported system -
      past the point where any reader can hold its structure, review a diff touching it, or find
      the one seam a change needs without a search tool. Objective: no hand-written `.ts` file
      over ~2,000 lines (generated files under `src/generated/` excluded), enforced by a line-count
      gate in `npm run check` so the budget holds as new systems land. Vehicle is the extraction
      pattern already established in this section (pure rule modules under `src/simulation/` and
      `src/items/` plus thin scene adapters): carve `dungeonScene.ts` per domain - item-use paths
      behind `items/itemActions.ts`'s router, blob fields/ticking next to `environmentalBlobs.ts`,
      aim/targeting helpers next to `simulation/targeting.ts` - one domain per commit, suites green
      at each step, no behavior change (each move is covered by the existing verify suites plus a
      before/after `tsc` + build). The promised line-count gate is live since
      2026-09-20 (`tools/check-file-budget.mjs`, wired into `npm run check`):
      every hand-written `src/**/*.ts` file must fit 2,000 lines except the
      entries in `tools/file-budgets.json` (`dungeonScene.ts` at 22,600,
      `portStrings.ts` at 10,300 - loose headroom over the day's counts, to be
      lowered in the same commit as each shrink and deleted once a file fits).
      **Triaged 2026-09-20, the micro-extraction vein is exhausted**: the
      thirty-fifth through forty-fourth extractions completed every seam-clean
      micro-unit the scene still held (six targeting queries, five wandering
      decisions, the vent emission, three consolidations: hunting blocked-set,
      flee-step, summon-cell) with paired drives and green gates throughout -
      and netted +8 lines across the ten commits (22,526 to 22,534), because
      adapters, builders and deviation-note comments cost what small moved
      bodies save. What remains scene-side is orchestration
      (turn loop, AI with live pathfinder, rendering, the context builders
      that must bind scene state) - not movable as behavior-identical
      micro-slices. Further movement toward the 2,000-line objective belongs
      to the section-11 runtime-command migration, not to more
      extractions - with two later exceptions driven by the file budget itself: the 45th (`takeSentryTurn` -> `simulation/sentryTurn.ts`, whole beam-turret turn with a headless warmup/gaze pin) and the 46th (the shared Amok/Aggression pursuit tail -> `pursueTarget` in `simulation/targeting.ts`, with an adjacency/blocking pin), both behavior-identical with scene adapters, landed 2026-09-20 when behavior ports pushed the scene 7 lines over its 22,700 budget. Further 2026-09-20 extractions, all behavior-identical and behind small context/callback seams: the boss `unseal()` cluster -> `scenes/bossUnseal.ts` (-93), the in-game menu -> `ui/gameMenu.ts`, the aim-preview drawing -> `ui/aimOverlay.ts`, and `spawnMonster`'s sprite/`Creature` construction plus `CHAMPION_TINT`/`allyIdentityColorAdd` -> `scenes/monsterSpawn.ts` (-163, live-checked against the original ally tints, alpha and Monk Focus), and the 287-line monster-side on-hit hook `mobOnHit` -> `scenes/mobOnHit.ts` behind a `MobOnHitContext` (-268; live-checked over ten armor glyphs x seventeen monster kinds with no exception). The scene's exact cap is now 22,160. **First extraction 2026-09-19**: the alchemy-pot window flow
      (`startAlchemyIngredientPick`/`pickAlchemyUnits`/`completeAlchemyRecipe`/`openAlchemyRecipes`
      plus the `AlchemyIngredientSelection` type) moved verbatim to `items/alchemy.ts` behind a new
      `AlchemyFlowContext` (bag, energy get/set, say, picker, display name, panel refresh) - the
      scene keeps one 17-line builder; net −139 lines in `dungeonScene.ts` (23,622 after),
      `alchemy.ts` 448 to 630.
      The move's own suites: `tsc` + build clean, the item/simulation suites green (two relocated
      source pins in `verifyPrismatic.mjs` now assert against the moved module), plus a new
      headless drive of the moved flow through a scripted picker (seed brew end to end, empty-pot
      refusal). **Second extraction 2026-09-19**: the transmutation-scroll window flow
      (`transmuteEligible`/`transmuteCandidates`/`completeTransmutation` plus the read
      branch as `startTransmutationPick`) moved verbatim to `items/transmutation.ts`
      behind a new `TransmuteFlowContext` (bag, heroClass, mining flag, hero vitals,
      talent/instance/sync/say/picker callbacks, get/set accessors for the equipped
      ring, Might bonus, missile thresholds and empowered zaps); the scene keeps one
      builder and a one-line branch (net −70 lines in `dungeonScene.ts`, 23,552 after).
      Suites: `tsc` clean (one real catch - `Creature`'s
      optional `magicImmune` needed an optional context field), item/simulation suites
      green, plus a new headless drive of the moved flow (reroll + scroll consumption +
      mage zap-arming, empty-list and stale-pick refusals). **Third extraction 2026-09-19**:
      `examineTile`'s whole name/description decision (ritual marker, caves-arena and city
      visuals, stairs, raw ported `Terrain.java` branches, coarse-kind switch) moved
      to `ui/examineText.ts` as `examineTileOutcome(ctx)` next to its per-region helpers -
      the scene only precomputes the arena/city key answers (they need its visual contexts)
      and performs the outcome (`say` vs the alchemy-pot recipe window); net −108 lines in
      `dungeonScene.ts` (23,444 after), `examineText.ts` 92 to 246. Suites: `tsc` clean,
      item/simulation suites green (eleven orphaned `examine*` imports and the two ritual
      key imports deleted from the scene), plus a 16-assertion headless pin of the moved
      branch table in `verifyItemWorkflows.mjs` (stairs, wall, halls water, locked/crystal
      doors, grass, floor fallback, raw-beats-coarse, alchemy outcome, well, ritual/arena/
      city precedence and the empty-desc suppression). **Fourth extraction 2026-09-19**:
      `triggerPortedPlantAt`'s 15-branch hero effect switch moved to the new
      `simulation/plantTriggers.ts` as `runHeroPlantEffect(kind, x, y, cell, hero, ctx)`
      behind a `HeroPlantContext` (buff grants, cure, blob seeds, healing/sungrass/
      earthroot/time-bubble state accessors, fadeleaf movement seam, loot, shake,
      visibility, depth); the scene keeps kind resolution, Lotus preservation, marker
      removal and the redraw plus a 30-line builder. The context field for text is
      deliberately named `t` (bound to the real one) so the `t('...')` key audits keep
      matching these call sites - a 16-vs-16 key-set diff over the move proves nothing
      was lost. Net −132 lines in `dungeonScene.ts` (23,312 after). Suites: `tsc` clean
      (two real catches - `subclass()` is `string | null`, `randomFreeCell` may return
      `undefined`), sim suite green at 158 checks with a new every-branch headless drive
      (Warden/non-Warden halves, impassable icecap neighbours, fadeleaf with and without
      a destination, depth-scaled sorrowmoss, the unknown-kind wither), the earthroot
      shake pin relocated to the moved module, and the simulation sibling-import
      confinement guard satisfied. The mob half stays for the fifth extraction. The
      old Dreamfoil note was corrected in `PORT_COVERAGE.md`: v3.3.8 renamed that plant
      to Mageroyal, whose seed and trigger behavior are already ported and tested.
      **Fifth extraction 2026-09-19**: the mob/allied half (`triggerMobPlantAt`'s
      fadeleaf block plus its ten-branch switch) joined the same module as
      `runMobPlantEffect(kind, cell, creature, ctx)` behind a `MobPlantContext`
      (immovable gate, patrol/teleport destinations, sprite placement, blob seeds,
      cell-visibility shake gate); the scene keeps guard, kind resolution and marker
      removal plus a 20-line builder. Net −78 lines in `dungeonScene.ts` (23,234
      after). Suites: `tsc` clean (one real catch - the immovable set is keyed by
      `AnyMonsterId`, so the gate takes that type), sim suite green at 159 checks
      with a new every-branch mob drive (mark-before-teleport fadeleaf ordering,
      immovable refusal before the mark, rotberry's unmarked gas, mageroyal keeping
      burning, the silent unknown-kind no-op), and the mob-half earthroot shake pin
      relocated to the moved module. The plant-trigger domain is now fully out of
      the scene. **Sixth extraction 2026-09-19**: the toolbar quickslot trio
      (`quickslotStates`/`assignQuickslot`/`useQuickslot`) moved into
      `items/itemActions.ts` next to the item-use router they feed - a
      `QuickslotContext` (live slot array mutated in place, bag lookup, use path)
      plus the pure `quickslotFamilySlot` mapping; the scene keeps one-line
      adapters and a 7-line builder. Net −10 lines in `dungeonScene.ts` (23,224
      after) - small, but it completes the "item-use paths behind the router" half
      of this line. Suites: `tsc` clean first try, item suite green with a new
      quickslot pin (family mapping, assign-mirrors-use, refresh reporting the
      held quantity under the held instance, stale-slot cleanup on refresh and on
      use, familyless ids assigning nothing). **Seventh extraction 2026-09-19**: the
      `SacrificialFire` room rule (`spreadSacrificialFire`/`sacrificeCost`/
      `processSacrifice`) moved into `simulation/environmentalBlobs.ts` next to the
      other blob rules - a `SacrificialFireContext` (prize/charge/cell accessors,
      structural fire volume, reset, passable, exp table, roll, reward spawn, say,
      `t`); the scene keeps the triple, room setup and save/load plus a 20-line
      builder. Net +3 lines in `dungeonScene.ts` (23,227 after) - the builder costs
      more than the 30 moved lines, stated plainly; the value is domain placement
      (blob ticking now lives in one module) plus first-ever headless coverage of
      the cost math and payout order. Suites: `tsc` clean (two real catches - the
      exp table is keyed by `AnyMonsterId`, the reward spawner needs a non-null
      prize), sim suite green at 160 checks with a new sacrificial drive (statue/
      mimic/piranha/swarm/kindless costs, spread gating, outside-volume refusal,
      partial payment banking nothing, prize-cell decode, stepper fallback). The
      reward key moves 1-to-1 with the code (`ctx.t`, extractor-matched). **Eighth extraction
      2026-09-19**: the Sandals of Nature's window flow (`useSandals`'s feed/root choice rows,
      the seed picker, root aiming plus confirm) moved to `items/sandals.ts` behind a new
      `SandalsFlowContext` (sandals/seed lookup, picker, aimer, plant-plus-trigger seam, turn,
      say, `t`); the scene keeps the one-line `useSandals` adapter the item-use router calls,
      `sandalsItem` for the grass paths, plus a builder. Net −47 lines in `dungeonScene.ts`
      (23,201 after), `sandals.ts` 141 to 264. Suites: `tsc` clean first try, item suite green
      with a new headless drive of the moved flow through scripted pickers (feed consumes and
      attunes, root aims at the authored range 3 and pays firebloom's own 20, AntiMagic opens
      nothing, cursed-plus-uncharged reports low charge, far cells refuse without planting).
      **Ninth extraction 2026-09-19**: the Talisman of Foresight's scry flow (`useTalisman`'s
      aimer, `confirmTalismanScry`'s cone pass, the per-turn trap warning) moved to
      `items/talisman.ts` behind a new `TalismanFlowContext` (talisman lookup, aimer, distance,
      fog/secret/terrain seams, creature/heap marks, travel/invisibility/refresh/turn, say,
      `t`); the scene keeps one-line `useTalisman`/`checkTalismanAwareness` adapters plus a
      builder. Net −90 lines in `dungeonScene.ts` (23,111 after), `talisman.ts` ~169 to 354.
      Suites: `tsc` clean (the six moved rule imports deleted from the scene), item suite green
      with a new headless drive of the moved flow on a stub 10x10 level (a 3-tile scry maps at
      1 exp a cell with no level, pays exactly 92 charge with the partial books, one turn;
      full creature+heap cover marks 5-turn awareness everywhere with the exact leveled
      remainder; own-cell/cursed/low-charge/AntiMagic refusals; the warning fires once per run
      and resets) - which needed one new harness compile line (`mechanics/cone.ts`) plus an
      earlier recompile of `dungeonConstants.js` for its `WALL`. **Tenth extraction 2026-09-19**:
      the Ethereal Chains' grab/pull flow (`useChains`'s aimer, `confirmChains`'s reachability
      split, the enemy pull and the self-grab) moved to the new `items/chains.ts` behind a
      `ChainsFlowContext` (chains lookup, aimer, explored/passable/immovable/reachability/trace
      seams, creature lookup, hero/enemy movement, shake, rings, invisibility, turn, say, `t`);
      the scene keeps the one-line `useChains` adapter the router calls, `chainsItem` for the
      builder, plus the builder. Net −42 lines in `dungeonScene.ts` (23,069 after). Suites: `tsc`
      clean after one real catch (the immovable set is keyed by `AnyMonsterId`, so the gate
      takes that type via an erased import), item suite green with a new headless drive of the
      moved flow on a stub 10x10 level (enemy pull to the first free cell for its distance,
      self-grab beside a wall, rooted/wall/grabless/short-charge/statue/unreachable refusals
      spending nothing, cursed/AntiMagic gates). **Eleventh extraction 2026-09-19**: the Horn of
      Plenty's meal flow (`useHorn`'s eat/snack/store rows, the satiety meal, the food store)
      moved to the new `items/horn.ts` behind a `HornFlowContext` (horn lookup, picker, food
      lookup, hunger get/set, meal effects, heal display, fast-eating read, rings, turn, say,
      `t`); the scene keeps the one-line `useHorn` adapter the router calls, `hornItem` for the
      builder, plus the builder. The pure charge/satiety rules moved with it (`hornChargeCap`,
      `hornSatietyPerCharge` - the recharge table now calls the module's). Net −57 lines in
      `dungeonScene.ts` (23,012 after). Suites: `tsc` clean, item suite green with a new headless
      drive of the moved flow through scripted pickers (five charges for a 500 pool at the
      authored 90 a charge with the meal firing over 3 turns, one-charge snack, a meat pie
      banking four levels with the bonus, empty-capped/AntiMagic refusals, cursed losing only
      the store row) - which needed one new harness compile line (`simulation/hunger.ts`).
      **Twelfth extraction 2026-09-19**: the Master Thieves' Armband's steal flow (`useArmband`'s
      melee aimer, the target gate, the loot-chance and loot-pick tables, the steal confirm)
      moved to the new `items/armband.ts` behind an `ArmbandFlowContext` (armband lookup, aimer,
      creature lookup, wealth multiplier, hero level, loot tables/decay/max-levels as data
      callbacks - the catalogue is too heavy for the item harness - limited-drop counters,
      loot spawn, kind names, creature buffs, invisibility, say, `t`); the scene keeps the
      one-line `useArmband` adapter the router calls, `armbandItem` for the builder, plus the
      builder. Net −77 lines in `dungeonScene.ts` (22,935 after). Suites: `tsc` clean after
      keying the builder's catalogue lookups by `MonsterId`, item suite green with a new
      headless drive of the moved flow (a surprised steal lands its stub drop with 5-turn
      debuffs, 9 charge left and 3+2 exp short of the 10-exp level; robbed/overleveled/empty
      refusals still mark, daze and pay; cursed/uncharged gates; the warlock/scorpio/succubus
      pick shapes). **Thirteenth extraction 2026-09-19**: the Dried Rose's summon/direct flow
      (`useRose`'s summon/direct rows, the neighbour-scan summon, the order aimer) moved to
      `items/rose.ts` behind a `RoseFlowContext` (rose lookup, title, picker, ghost liveness,
      dead-ghost clearing, spawn-cell scan, ghost spawn/registration, ally orders, hero level,
      first-summon latch, invisibility, refresh, turn, say, `t`); the scene keeps the one-line
      `useRose` adapter the router calls, `roseItem`/`roseGhostAlive` for the recharge/petal/turn
      paths, plus a builder. Net −62 lines in `dungeonScene.ts` (22,873 after), `rose.ts` 194 to
      342. Suites: `tsc` clean after diarizing `Creature`'s real shape into the ghost view
      (optional `sleeping`/`isNPC`/`npcKind`) and remembering both the interface's and the
      builder's `beginAim`, item suite green with a new headless drive of the moved flow (summon
      on a free neighbour with the exact level-0 statline, charge paid, scene registered, Java's
      hello-first/appeared-later greetings, direct orders with numbered yells, quest/charge/room
      refusals spending nothing, AntiMagic undercharging). The move caught one live omission in
      review - the scene-field assignment - fixed as a `setActiveGhost` seam before committing.
      **Complexity: L.** **Fourteenth extraction 2026-09-19**: Lloyd's Beacon's zap/set/return
      flow (`useBeaconArtifact`'s three rows, the aimer, the self/other confirms, the set anchor,
      the same-depth relocate vs cross-depth travel) moved to `items/beacon.ts` behind a
      `BeaconFlowContext` (beacon lookup, title, picker, aimer, depth, hero cell, cell index,
      grid width, boss/amulet/mining-branch gates, creature views, immovables, free-cell scatter,
      hero/creature moves, teleport effects, same-depth relocate, a `travelToDepth` callback that
      runs `enterLevel` scene-side, roots, invisibility, say, `t`); the scene keeps the one-line
      `useBeaconArtifact` adapter the router calls, `beaconArtifactItem` (retyped to the new
      `BeaconItem`), plus a builder, and `artifactRechargeCap`'s beacon case now calls the moved
      `beaconChargeCap`. Net −49 lines in `dungeonScene.ts` (22,824 after), new `beacon.ts` 206
      lines. Suites: `tsc` clean after keying the creature view and `isImmovableKind` by
      `AnyMonsterId` (the chains precedent), item suite green with a new headless drive of the
      moved flow (row gating by charge/anchor, set anchor with boss/adjacent blocks, self-zap
      paying/unrooting/scattering, victim scatter with boss/immovable/empty refusals, same-depth
      relocate vs cross-depth travel, blocked/occupied/walled anchors). The move caught one
      inverted reading in review - the zap costs 2 *past* depth 20, not above it - fixed in the
      module comment and the drive before committing.
      **Complexity: L.** **Fifteenth extraction 2026-09-19**: the brew throw/aim/shatter pair
      (`useBrew`'s pending-aim re-entry, `shatterBrewAt`'s four shatters) joined
      `simulation/brews.ts` behind a `BrewFlowContext` (bag has/consume, aimer with the
      passable-non-chasm validate, floor size, solid test, pending-aim cell, creature views,
      ooze affliction, per-blob seeding, turn); the scene keeps the one-line `useBrew` adapter
      the router calls plus a builder, and drops its eight-name brews import for the flow pair.
      Net −27 lines in `dungeonScene.ts` (22,797 after), `brews.ts` 98 to 186. Suites: `tsc`
      clean with no fix-ups (`Step` is exactly `{x, y}`, the aimer already takes a validate),
      simulation suite green at 165 checks with a new headless drive of the moved flow in
      `verifyBrews.mjs` (aim-then-shatter with the 49-cell electricity-20 flood, unknown/missing
      brews never aiming, pending aims shattering at once, Caustic oozing non-NPCs only,
      Infernal piling the blocked share onto the center). The move fixed two stale "no blob to
      seed" claims in passing - both blobs have been modeled and seeded since the follow-up, so
      the module header now says so and the moved comment carries the corrected shape.
      **Complexity: S.** **Sixteenth extraction 2026-09-19**: the single-use `BeaconOfReturning`
      spell (`useBeaconOfReturning`'s set-then-travel ladder) joined `items/beacon.ts` as
      `useReturningBeaconFlow` on the existing `BeaconFlowContext` plus three spell seams
      (spell lookup, spell consume, turn); the local `Beacon` item type is gone with the move
      (the flow reads the shared `BeaconItem`), and the scene keeps the one-line adapter the
      router calls. Net −43 lines in `dungeonScene.ts` (22,754 after), `beacon.ts` 206 to 260.
      Suites: `tsc` clean with no fix-ups, item suite green with a new headless drive of the
      moved spell (first cast anchors with the set line and spends the turn but not the spell,
      foreign branches refuse, same-depth steps consume, the unmoved hero exempts himself,
      strangers/walls refuse, cross-depth travels consume, depths outside 1..26 refuse - every
      refusal spending nothing). The drive caught one fixture bug in review - anchored fixtures
      must carry the `returnBranch: 0` the set path always writes, or the branch guard refuses
      them - fixed as a drive normalization with the reason stated.
      **Complexity: S.** **Seventeenth extraction 2026-09-19**: the targeted-spell pair
      (`useTelekineticGrab`'s heap aim/confirm, `usePhaseShift`'s victim scatter/calm/paralysis)
      moved to the new `items/spells.ts` behind `TelekineticGrabContext`/`PhaseShiftContext`
      sharing a `TargetedSpellAim` base (spell has/consume, aimer, turn, say, `t`); the scene
      keeps the two one-line adapters the router calls, two builders over a shared
      `targetedSpellBase`, and drops both bodies plus their comments. Net +7 lines in
      `dungeonScene.ts` (22,761 after) - the two builders and the shared base cost more than
      the two small bodies saved - new `spells.ts` 120 lines; the payback is headless coverage
      where none existed and a reuse base for the next targeted spell. Suites: `tsc` clean
      with no fix-ups except keying the heap view's `chest` marker as a string (the scene's
      `GroundItem.chest` is a variant union, only its presence is read), item suite green with
      a new headless drive of both flows (grab: missing spells never aim, empties/chests/shop
      stands refuse yet consume; shift: validate needs a creature, victims scatter/calm/stiffen
      on the victim itself after the move, bosses scatter unstiffened, empties and stranded
      casts still cost). The drive caught the same factory-merge bug as the brew drive - bag
      defaults swallowing the empty-bag override - fixed the same way. The move also corrected
      one seam choice in review: the teleport effect takes the victim view directly
      (`playTeleportOn`, move-then-play preserved) instead of re-looking it up post-move.
      **Complexity: S.** **Eighteenth extraction 2026-09-19**: `useReclaimTrap`'s store/redeploy
      flow joined `items/spells.ts` as `useReclaimTrapFlow` on the `TargetedSpellAim` base plus
      a `ReclaimTrapContext` (live carried class, armed-trap lookup folding the spent/secret
      gates, placeable test, take/place mutators, tile restitch); the scene keeps the one-line
      adapter the router calls plus a builder. Net +1 line in `dungeonScene.ts` (22,762 after) -
      the trap-layer builder costs what the body saved - `spells.ts` 120 to 174; the payback is
      the same as the seventeenth's (first headless coverage of the flow, base reuse holding).
      Suites: `tsc` clean with no fix-ups, item suite green with a new headless drive (missing
      spells never aim, armed traps validate/store with a wand refund while keeping the spell,
      bare/spent/concealed cells refuse on both validate and confirm, carrying validates the
      floor instead and redeploys concealed while consuming the spell, blocked cells refuse).
      Review corrected one invented Java clause in the interface comment before committing, and
      kept the snapshot-vs-live `carrying` distinction exact (snapshot on confirm, live read on
      validate, as the moved code did).
      **Complexity: S.** **Nineteenth extraction 2026-09-19**: `useRecycle`'s pick/redraw flow
      joined `items/spells.ts` as `useRecycleFlow` behind a `RecycleContext` (spell gate, picker,
      bag scans, category deck draw with the same-class/same-id reroll, remove/add swap, name,
      panel refresh); the scene keeps the one-line adapter the router calls plus a builder that
      owns the `Cat` deck mapping and the generator loop. Net +13 lines in `dungeonScene.ts`
      (22,775 after) - the draw-loop builder costs more than the body saved - `spells.ts` 174 to
      241; same payback as the last two (first headless coverage of the flow). Suites: `tsc`
      clean after narrowing the seam cast (the flow hands back the full payload the draw built,
      narrowed to `RecycledItemView` between - stated at the cast), item suite green with a new
      headless drive (missing spells never open the picker, only potions/scrolls/seeds/stones
      are offered, each redraws its own deck, the swap names the replacement and refreshes,
      empty pickers draw nothing, vanished picks swap nothing). The drive caught one stub bug
      in review - the drive's `t` dropped params, hiding the substitution the recycled line
      asserts - fixed by echoing params like the harness's own i18n stub.
      **Complexity: S.** **Twentieth extraction 2026-09-19**: the infusion pair
      (`useCurseInfusion`'s pool draw/curse/marker, `useMagicalInfusion`'s keep-upgrade) joined
      `items/spells.ts` as `useCurseInfusionFlow`/`useMagicalInfusionFlow` behind an
      `InfusionBase` plus `CurseInfusionContext` (spell gate/consume, picker, live-bag scans,
      relabel, burst, name, panels); the scene keeps the two one-line adapters the router
      calls, a curse builder over a shared `infusionBase`, and drops both bodies, both local
      `Infusable` types, and the six names the two bodies alone used (both predicates, both
      curse pools, `upgradeItem`). The
      module imports the real predicates, pools, `Random`, and `upgradeItem` directly. Net −23
      lines in `dungeonScene.ts` (22,752 after), `spells.ts` 241 to 358. Suites: `tsc` clean
      after narrowing one seam cast (the swapped-back payload is the drawn object, stated at
      the cast - same shape as the recycle seam), item suite green with a new headless drive
      (missing spells never open pickers, pickers run the real usability rules, curse lands
      pool affix/level/bonus/relabel/burst/consume, wands curse pool-free, marked picks gain
      nothing twice, bare lists refuse, vanished picks consume nothing, upgrades land +1 with
      the enchant kept). The drive caught three review bugs: a sibling-require the harness
      compiles under another name (fixed by an idempotent recompile with the reason stated),
      minted fixture ids the default-true predicate wrongly admits (fixed by using the
      suite-pinned real ids), and a before-level read after the drive already mutated the item
      (fixed by asserting the known +0 start).
      **Complexity: M.** **Twenty-first extraction 2026-09-19**: the self-buff pair
      (`useFeatherFall`'s cushion-and-log, `useWildEnergy`'s refund/buff/bank/extend) joined
      `items/spells.ts` as `useFeatherFallFlow`/`useWildEnergyFlow` behind a `CastBase` plus
      `FeatherFallContext`/`WildEnergyContext` (spell gate/consume, buff/refund/recharge/timer
      seams, turn, say); the scene keeps the two one-line adapters the router calls, two
      builders over a shared `castBase`. The module reads the buff table and the recharge
      turns directly. Net +19 lines in `dungeonScene.ts` (22,771 after) - two builders and a
      base for two tiny bodies - `spells.ts` 358 to 419; same payback as the small slices
      (first headless coverage of both casts). Suites: `tsc` clean with no fix-ups, item suite
      green with a new headless drive (missing spells do nothing; feather cushions for the
      table duration with the light line; wild refunds one charge, grants recharging for the
      table duration, banks exactly 4, extends by exactly the table turns, and logs nothing).
      The move corrected two stale claims in passing: the scene comment and the WildEnergy
      coverage row both said the four-turn pulse was unmodeled for want of a recharge clock,
      but `ArtifactRecharge` ported the next day and the body always banked it - both now say
      so, with the row pointing at the correction.
      **Complexity: S.** **Twenty-second extraction 2026-09-19**: the honeypot throw/shatter
      pair (`useHoneypot`'s pending-aim re-entry, `shatterHoneypotAt`'s owner-neighbour-free
      break) moved to the new `items/honeypot.ts` behind a `HoneypotFlowContext` (pot
      has/consume, aimer with the passable-non-chasm validate, pending-aim cell, occupant
      view, spawn-free test, bee release with holder, turn); the scene keeps the one-line
      adapter the router calls plus a builder. Net −8 lines in `dungeonScene.ts` (22,763
      after), new `honeypot.ts` 75 lines. Suites: `tsc` clean with no fix-ups, item suite
      green with a new headless drive (missing pots never aim, empties break ownerless with
      pot and turn spent, occupants sidestep the bee to a free cardinal with the holder set,
      NPCs pin no holder, no free cell keeps the pot and spends nothing, pending aims break
      at once). The drive caught one fixture bug in review - the NPC case freed only the
      occupied cell, but any occupant forces the cardinal scan - fixed by freeing a cardinal.
      **Complexity: S.** **Twenty-third extraction 2026-09-19**: the stylus/alchemize picker
      pair (`useStylus`'s identify/curse gates plus glyph write, `useAlchemize`'s energy
      filter plus scrap/bank/identify) joined `items/spells.ts` as `useStylusFlow`/
      `useAlchemizeFlow` behind `StylusContext`/`AlchemizeContext` (carried-spell gates,
      pickers, live-bag scans, glyph roll, energy bank, name, panels); the scene keeps the
      two one-line adapters the router calls plus two builders. The module reads the class-
      armor predicate, the curse lookup, and the energy table directly; only the glyph roll
      stays scene-side where its table lives. Net −6 lines in `dungeonScene.ts` (22,757
      after), `spells.ts` 419 to 545. Suites: `tsc` clean after snapshotting the readonly
      bag at the listing seams, item suite green with two new headless drives (stylus:
      missing styli never open pickers, tiered and class armors offered with swords excluded,
      unidentified/cursed/glyphed picks refuse keeping the stylus, missed rolls write nothing;
      alchemize: missing spells never open pickers, the picker runs the real energy table
      with the suite-pinned 12 banked, self-scrapping offers nothing, vanished picks bank
      nothing). The drive caught one fixture bug in review - minted ids the default-true
      predicate wrongly admits, same trap as the infusion drive - fixed with the suite-pinned
      real ids (`warriorarmor`, `potionHealing`); and four redundant second invocations the
      factory already runs were deleted before committing.
      **Complexity: M.** **Twenty-fourth extraction 2026-09-19**: the bomb throw-aim half
      (`useBomb`'s pending-target re-entry, the MWL range, the passable-non-chasm validate)
      joined `items/bombs.ts` as `aimBombFlow` behind a `BombAimContext` (bomb gate, aimer,
      range, pending-aim cell, detonate callback into the scene's existing `bombContext`
      call); the detonate half already lived there. The scene keeps the one-line adapter the
      router calls plus a builder. Net +4 lines in `dungeonScene.ts` (22,761 after) - the
      builder costs what the tiny body saved - `bombs.ts` 68 to 106. Suites: `tsc` clean with
      no fix-ups, item suite green with a new headless drive (missing bombs never aim, the
      range comes from the seam, confirms clear pending and hand target/id/instance to the
      detonate half, pending aims detonate at once). No review bugs this slice.
      **Complexity: XS.** **Twenty-fifth extraction 2026-09-19**: the candle throw-aim half
      (`useCandle`'s ritual gate, slot validate, place-plus-turn confirm) joined
      `items/candles.ts` as `aimCandleFlow` behind a `CandleAimContext` (candle gate, ritual
      pos/width, slot-free test, aimer, place callback into the scene's existing
      `candleContext` call, turn); the place half already lived there. The scene keeps the
      one-line adapter the router calls plus a builder, and drops the now-unused
      `candleRitualSlots` import (the geometry lives in the module now). Net −2 lines in
      `dungeonScene.ts` (22,759 after), `candles.ts` 61 to 105. Suites: `tsc` clean with no
      fix-ups, item suite green with a new headless drive next to the existing place checks
      (no candle/no ritual never aim, empty slots validate while filled and non-slots refuse,
      confirms place the validated slot and spend the turn). No review bugs this slice.
      **Complexity: XS.** **Twenty-sixth extraction 2026-09-19**: the ankh-bless and
      torch-light self uses (`useAnkh`'s full-skin gate plus bless-and-drain, `useTorch`'s
      consume-plus-light) moved to a new `items/selfUse.ts` as `useAnkhFlow`/`useTorchFlow`
      behind `AnkhContext` (ankh gate, waterskin level, drain, turn, say, `t`) and
      `TorchContext` (torch gate, consume, grant-light, turn). The scene keeps the one-line
      adapters the router calls plus `ankhContext()`/`torchContext()` builders. Net +16 lines
      in `dungeonScene.ts` (22,775 after) - the two builders cost more than the small bodies
      saved - `selfUse.ts` 70 new. Suites: `tsc` clean with no fix-ups, item suite green with
      a new headless drive (missing ankh/torch never act, a full skin blesses plus drains with
      the bless line and a turn, a short skin spends nothing with the needsfull line, a torch
      consumes, lights and spends the turn once). No review bugs this slice.
      **Complexity: XS.** **Twenty-seventh extraction 2026-09-19**: the scroll-read
      selection plus dispatch (`readScroll`'s select/priority, upgrade refusal, transmute
      delegation, identify consume-and-proc, registry dispatch, unknown-id cleanse
      fallback) moved to `items/scrollEffects.ts` as `readScrollFlow` behind a
      `ReadScrollContext` extending the existing `ScrollEffectsContext` (bag, requested
      id/instance, heroClass, talent ranks, empowered-zaps get/set, display name,
      identify-talent proc, transmute delegate, weapon-affix/armor-glyph get/set, live
      equipped ring, resync); the scene spreads its existing `scrollEffectsContext()`
      into the builder and keeps the one-line adapter, dropping the now-unused
      `selectScrollId`/`empoweringScrollsCharges` imports. Net −41 lines in
      `dungeonScene.ts` (22,734 after), `scrollEffects.ts` 151 to 252. Suites: `tsc`
      clean after one real catch (a spread literal cannot satisfy a set-only interface
      member - TS2322 - so the context carries an empowered-zaps get/set pair with a
      one-line comment, unlike TransmuteFlowContext's set-only whose literal has no
      spread), item suite green with a new headless drive (empty-bag and upgrade
      refusals consume nothing, transmute delegates without arming, identify consumes,
      identifies, procs and arms for a mage, the nothing-new line, a registry rage read
      waking and arming, the unknown-id fallback cleansing weakness/weapon/ring curses
      but not poison). No review bugs this slice.
      **Complexity: S.** **Twenty-eighth extraction 2026-09-20**: the `scrollUpgrade`
      action (`upgradeGear`'s no-scroll refusal, missile catch-up, weapon/armor pick
      with shared/twin armor bonuses and mage/rogue talent riders, plus the
      `rollUpgradeAffixLoss` curse/incompatible/hardening branches) moved to
      `items/scrollEffects.ts` as `upgradeGearFlow` behind an `UpgradeGearContext`
      (bag, hero, class/subclass/talents, get/set pairs for missile/weapon/armor
      levels, ammo pile/set/thresholds, wand charges, affix/glyph/hardening flags,
      scripted `randomInt`/`randomFloat`, say, resync); the scene keeps the one-line
      `upgradeGear` adapter plus the builder, and `rollUpgradeAffixLoss` survives as a
      one-line adapter too since the blacksmith upgrade path also calls it - dropping
      the now-unused `sharedUpgradeArmor`/`twinUpgradeArmor` imports. Net −40 lines in
      `dungeonScene.ts` (22,694 after), `scrollEffects.ts` 252 to 393. Suites: `tsc`
      clean after one real catch (`CLASS_AMMO` is a `Set<ClassId>`, so the context
      carries the class as `ClassId`, not `string`), item suite green with a new
      scripted-rng drive (refusal, missile catch-up with set mint and threshold,
      weapon/armor picks with energizing refund and mystical cloak, curse lift/keep,
      incompatible loss/keep on both slots, hardening floor and loss, empty queues
      proving the below-floor branches roll nothing). Two drive-setup bugs caught by
      the suite itself (ammo-class defaults and equal-level ties divert branches).
      **Complexity: S.** **Twenty-ninth extraction 2026-09-20**: the healing/purity
      trio (`cureHeroBuffs`, `applyPotionHealing`, `applyPotionPurity`) moved to
      `items/potionEffects.ts`, where the quaff registry now calls them directly
      instead of through scene callbacks; the scene keeps thin `cureHeroBuffs`/
      `applyPotionPurity` adapters for the wells, the ankh revive and `quaffPotion`'s
      own fallback (`applyPotionHealing` had no other caller and is gone), and the
      context trades the two callbacks for heal-pool accessors plus a shield grant.
      Net −35 lines in `dungeonScene.ts` (22,659 after), `potionEffects.ts` 141 to 200.
      Suites: `tsc` clean after one real catch (contextually-typed lambda params need
      explicit types here), item suite green first try with a new drive (the
      seven-debuff cure keeping burning and the daze stand-in, the max-rule pool, the
      willpower/agility riders, purity's poison-plus-burning clear, the registry
      wiring). The stubbed-`addBuff` roots branch and the stubbed-off no_healing
      branch stay live-only by construction, stated in the drive comment.
      **Complexity: XS.** **Thirtieth extraction 2026-09-20**: dew-drop collection
      (`collectDewdrop`'s skin top-up, full-skin heal with the Warden shielding-dew
      shield, healthy refusal, force flag) moved to `items/consumables.ts` behind the
      existing `ConsumableContext` extended with subclass/shield accessors; the scene
      keeps the one-line adapter the ground-pickup context calls, dropping the
      now-unused `shieldingDewGain` import. Net −7 lines in `dungeonScene.ts` (22,652
      after). Suites: `tsc` clean first try, item suite green with a new drive
      (top-up by one, hurt-heal of one 0.05*HT drop with readout, warden rank-2
      shielding, refusal, forced zero-heal). One suite-setup catch (an earlier
      same-name require proved block-scoped, so the drive aliases its own).
      **Complexity: XS.** **Thirty-first extraction 2026-09-20**: `Preparation`'s
      blink-aim family (`usePreparationBlink` plus the target/reach/destination/
      confirm helpers) moved to `simulation/preparation.ts` behind a
      `PreparationBlinkContext` (hero, subclass/talents, aimer, creature/fov/level/
      flood seams, move/refresh, the strike tail as callbacks); the scene keeps the
      one-line adapter plus a builder, dropping the now-unused
      `preparationBlinkDistance` import. Net −57 lines in `dungeonScene.ts` (22,595
      after), `preparation.ts` 130 to 257. Suites: `tsc` clean first try, item suite
      green with a new BFS-flood drive (aim ranges, validation, adjacent and blink
      strikes, both refusals with the rooted-only shake), and the sim suite green -
      including the sibling-import confinement guard, which forced one real rework:
      simulation modules take no runtime imports outside their directory, so the
      moved code inlines its Chebyshev/neighbour math and passes message keys for
      the scene to translate (the brews-module convention). Found in the same pass:
      the coverage row's "screen shake on a rooted refusal" gap never was one - the
      shake is live and now pinned - corrected in place.
      **Complexity: S.** **Thirty-second extraction 2026-09-20**: the `Ratmogrify`
      armor-ability flow (nearest-target selection with the boss/rat/ally
      exclusions, charge gate, transform, ratlomacy permanence with its adrenaline
      kicker, ratforcements self-cast) moved to `simulation/ratmogrify.ts` as
      `useRatmogrifyFlow` behind a `RatmogrifyContext` (hero/creature views, fov/
      level seams, boss predicate, charge cost/getter, scripted shuffle, awake-rat
      spawn and adrenaline callbacks, key-passing say); the scene keeps the one-line
      adapter plus a builder. Net −23 lines in `dungeonScene.ts` (22,572 after),
      `ratmogrify.ts` 17 to 119. Suites: `tsc` clean after one real catch (the
      scene's optional `Creature.kind` needs an optional view field with an
      undefined-tolerant boss predicate), item suite green first try with a new
      drive (refusal, nearest pick, all six exclusions, permanence with and without
      the kicker, talentless recast refusal, the two-rat self-cast). Sim suite
      green including the confinement guard.
      **Complexity: S.** **Thirty-third extraction 2026-09-20**: `trampleHighGrass`'s apply half plus the `plantBloomingGrass` sibling moved to `simulation/highGrass.ts` (where the pure plan already lived) as `applyHighGrassTrample` behind a `HighGrassApplyContext`; the scene keeps the one-line adapters plus a shared builder. Net −33 lines in `dungeonScene.ts` (22,539 after), `highGrass.ts` 103 to 233. Suites: `tsc` clean first try, item suite green first try with a new drive (plain passthrough, furrowing, the clear with camouflage keep-max and exact plan odds, cursed suppression without rolling, scripted seed/dew spawns, all four bloom verdicts). Noted in the drive comment: `natures_aid`'s shield and the berry schedule need a huntress past the furrow branch, which the plan never emits - live but unreachable through this flow, in Java's shape too. **Complexity: S.**
 **Thirty-fourth extraction 2026-09-20**: `afterMonsterTurn`'s buff ticks
      (rat countdown/expiry, monk/senior focus cooldown and attach, haste
      countdown/restore) moved to `simulation/buffs.ts` as `tickMonsterTurnEnd`
      behind a monster view with a focus-attach callback; the death-mark tick
      and time-bubble spend stay scene-side. Net -13 lines in `dungeonScene.ts`
      (22,526 after). Suites: `tsc` clean after two real catches (the scene's
      optional `speed`/`kind` need optional view fields), item suite green first
      try with a new drive (rat tick/expiry/permanence, focus attach/cooldown/
      blindness gates, haste tick/restore). Sim suite green.
      **Complexity: XS.**
      **Thirty-fifth extraction 2026-09-20**: the class-special throw aim's
      `nearestVisibleEnemy` helper moved to `simulation/targeting.ts` (where
      `selectRangedTarget` already lived) as `nearestVisibleEnemy` behind the
      module's own `SimulationRoguelike` seam - the scene keeps the one-line
      adapter binding its level, hero, creatures and field of view, and the
      bomb/stone auto-targets ride that same adapter. Net +8 lines in
      `dungeonScene.ts` (22,534 after) - the moved five-line body cost less
      than the adapter plus its deviation-note comment; `targeting.ts` 24 to
      47. Suites: `tsc` clean, item suite green with a new drive (empty/hero/
      npc/unseen/out-of-range refusals, nearest-wins ordering, range gating,
      scripted geometry). Sim suite green.
      **Complexity: XS.**
      **Thirty-sixth extraction 2026-09-20**: `Mob.chooseEnemy()`'s Aggression
      priority (`aggressionTarget` - nearest in-range `aggression`-buff carrier,
      even another enemy) moved to `simulation/targeting.ts` beside its two
      targeting neighbours behind the module's own `SimulationRoguelike` seam;
      the scene keeps the one-line adapter binding its level and creatures.
      Net +2 lines in `dungeonScene.ts` (22,536 after) - the moved five-line
      body cost less than the adapter plus its deviation-note comment;
      `targeting.ts` 47 to 69. Suites: `tsc` clean first try, item suite green
      first try with a new drive (seeker/npc/dead/unbuffed/range exclusions,
      enemy and ally carriers included, nearest-wins ordering). Sim suite
      green.
      **Complexity: XS.**
      **Thirty-seventh extraction 2026-09-20**: `ToxicGasSeed.evolve()`'s vent
      emission (`emitToxicGasVents` - re-seed ordinary ToxicGas while local gas
      is at most 9x the vent's retained source) moved to
      `simulation/environmentalBlobs.ts` behind a `ToxicVentContext` (vent map,
      width, inside/terrain reads, the TRAP id as a value, gas total/amount/seed
      callbacks); the scene keeps the one-line adapter. Net +9 lines in
      `dungeonScene.ts` (22,545 after) - the binding object costs more than the
      ten-line loop it replaces; `environmentalBlobs.ts` 221 to 252. Suites:
      `tsc` clean first try, item suite green with a new drive (re-seed under
      9x, refusal above, always on a gas-free floor, non-trap/outside skips;
      one stray-brace suite syntax error caught by `node --check` before the
      run). Sim suite green.
      **Complexity: XS.**
      **Thirty-eighth extraction 2026-09-20**: the wandering-decision trio
      (`wanderBlocked`'s creature/eternal-fire/piranha blocked set,
      `isPatrolTargetValid`'s retained-destination check,
      `randomPatrolDestination`'s `Level.randomDestination` sampler) moved to a
      new `simulation/wandering.ts` behind one `WanderingContext` (dims,
      passable/inside/terrain reads, the WATER id as a value, chasm/occupant
      reads, creatures, hero, an eternal-fire fold-in plus the
      `Random.element` pick as callbacks); the scene keeps one builder plus
      adapters, and the `takeWanderingTurn` validity branch calls the flow.
      Net 0 lines in `dungeonScene.ts` (22,545 after) - the builder plus
      adapters cost what the three moved bodies saved; the gain is domain
      placement (all wandering decisions in one module, ahead of the hunting/
      fleeing work the architecture doc names next), not shrinkage.
      `wandering.ts` is 80 lines new. Suites: `tsc` clean first try, item
      suite green first try with a new drive (blocked-set membership both
      modes, extra-fire fold-in, piranha confinement, all seven validity
      verdicts, the scripted roll plus the empty-floor undefined). Sim suite
      green.
      **Complexity: S.**
      **Thirty-ninth extraction 2026-09-20**: the hunting step built its own
      blocked set inline - line-for-line the `wanderBlocked(monster, false)`
      shape (creatures minus seeker and hero, eternal fire, piranha water
      confinement with the hero-cell exception) - now deduped onto the shared
      helper, behavior-identical. Net -4 lines in `dungeonScene.ts` (22,541
      after); the thirty-eighth drive already pins both blocked modes, and the
      sim suite's monster-turn checks cover the hunting path. `tsc` clean,
      item/sim suites green, build clean.
      **Complexity: XS.**
      **Fortieth extraction 2026-09-20**: `Amok.act()`'s target query
      (`takeAmokTurn`'s nearest living non-NPC within eight cells, no
      line-of-sight gate) moved to `simulation/targeting.ts` as `amokTarget`
      behind the module's own `SimulationRoguelike` seam; the scene keeps the
      one-line adapter. Net 0 lines in `dungeonScene.ts` (22,541 after);
      `targeting.ts` 69 to 90. Suites: `tsc` clean first try, item suite
      green first try with a new drive (self/npc/dead/far exclusions, range
      edge, ally inclusion, nearest-wins ordering, visibility-free geometry).
      Sim suite green.
      **Complexity: XS.**
      **Forty-first extraction 2026-09-20**: `Bee.chooseEnemy()`'s cascade
      (pot holder first at any range, else nearest live mob within 3 of the
      pot, else the hero within 3 - including the fall-through when a recorded
      holder is gone) moved to `simulation/targeting.ts` as `beeTarget` behind
      the module's own `SimulationRoguelike` seam; the scene keeps the
      one-line adapter. Net -10 lines in `dungeonScene.ts` (22,531 after);
      `targeting.ts` 90 to 121. Suites: `tsc` clean first try, item suite
      green after one real drive-setup catch (the dead-holder case passed a
      live hero in the folk list while the hero arg was dead - the flow is
      verbatim, the setup lied), covering holder-first, both fall-throughs,
      pot-mob, pot-hero, far-pot and potless verdicts. Sim suite green.
      **Complexity: XS.**
      **Forty-second extraction 2026-09-20**: the farthest-open-neighbour
      step (`Hunting.getFurther` shape) moved to `simulation/wandering.ts` as
      `fleeStep` behind a `FleeStepContext` (passable/occupant reads, the
      offsets as data, Chebyshev plus hero as values); `stepAway` and
      `fleeCrystalMimic` were line-for-line duplicates apart from their tails
      and now share the flow, keeping only the combo reset and the boolean
      report respectively. Net -3 lines in `dungeonScene.ts` (22,528 after);
      `wandering.ts` 80 to 114. Suites: `tsc` clean first try, item suite
      green first try with a new drive (farthest-wins with strict-`>` scan
      order, occupied-best fallback, boxed-in and nearer-only refusals - the
      first draft expected the wrong winner and the flow's verbatim strictness
      corrected the setup, not the reverse). Sim suite green.
      **Complexity: XS.**
      **Forty-third extraction 2026-09-20**: `Mob.findEnemy()`'s ally branch
      (nearest living non-sheep ally in the mob's FOV, outside smoke) moved to
      `simulation/targeting.ts` as `findEnemyAlly` - the FOV and the smoke
      gate arrive as callbacks, so the module still takes no runtime imports;
      the scene keeps the one-line adapter. Net +3 lines in `dungeonScene.ts`
      (22,531 after); `targeting.ts` 121 to 145. Suites: `tsc` clean first
      try, item suite green after two placeholder assertions were caught
      comparing fresh objects by identity instead of the returned element (the
      flow is verbatim; the setup compared wrong), covering allies-only,
      sheep/dead/unseen/smoked exclusions and nearest-wins ordering. Sim
      suite green.
      **Complexity: XS.**
      **Forty-fourth extraction 2026-09-20**: the summon-cell search (free
      neighbour cells sorted by hero distance) moved to
      `simulation/wandering.ts` as `nearestFreeCell` behind a
      `SummonCellContext` (the flee-step reads plus inside/chasm gates, built
      by spreading `fleeStepContext()`); the EarthGuardian placement (center
      admitted) and the Yog-minion placement (neighbours only) now share the
      flow. Net +3 lines in `dungeonScene.ts` (22,534 after);
      `wandering.ts` 114 to 137. Suites: `tsc` clean first try, item suite
      green first try with a new drive (nearest-to-hero wins, center
      admitted/excluded, chasm/occupied/outside refusals, undefined when
      nothing is free). Sim suite green.
      **Complexity: XS.**
- [x] **`mwg` bumped to 0.5.0**, adopting `core.ReactionTable` for `takeKingTurn`'s three real
      one-way transitions (previously three ad-hoc latch fields), with its `toJSON()`/`fromJSON()`
      wired into the save/restore path. Live-verified all three firing exactly once (including that
      HP recovering above 20 and dropping again does not re-fire a spent rule), plus a full
      save-then-load round trip. Brute's `hasRaged` one-time revival is a smaller instance of the
      same shape, identified but not converted (a single flag, not a multi-rule state machine).
- [x] **Hand-rolled code where the framework now ships the capability**, from the mwg-usage audit.
      Ordered by value: (1) `Scheduler` persistence - **done**: `FloorState.scheduler` carries the
      whole queue and restore goes through `Scheduler.restore`, verified live with 14 assertions.
      (2) The inventory UI now uses MWG's `TabbedList` and `IconGrid`, and constructs its display
      objects through the typed render facade (`Container2D`/`Shape2D`/`Rectangle2D`/`Sprite2D`),
      reducing the raw-Pixi boundary one audited file at a time. (3) The hand-rolled hero frame
      animator and move tween are **gone**: the hero is an `AnimatedSprite` sharing the monsters'
      `Tweener` motion map. (4) `src/ui/wallDecorations.ts` migrated to `ParticleEmitter` on MWG
      0.8.1, one emitter per FOV-gated spot, browser-verified. (5) The talent panel and `InfoWindow`
      still hand-roll modality where `Window`/`WindowStack` exist - **narrowed 2026-09-16**: the
      shared item picker is now a real `Window` on `gameWindows`, so all its consumers share the
      framework's keyboard, blocker and outside-click behavior. **Progress 2026-09-16:** the
      talent panel now keeps its SPD-specific content layout inside a lazily-created modal
      `Window` on the same stack, including close/outside-click cleanup and viewport re-placement.
      `InfoWindow` now also uses a fresh MWG `Window` per opening, with the existing stat-row
      chrome retained inside it; the scene no longer owns a second dimmer or close state machine.
      The in-game menu is also a real `Window` on a `WindowStack`, which is the worked example the rest
      of this item was missing. **Re-read 2026-09-16, and re-rated: this is not an S nibble, and the
      primitive this line named was the wrong one.** `MessageBox` is a *paged dialogue/choice* box
      (pages of text, an optional speaker/portrait, then a flat `choices` list) - it has no per-row
      icon and no scrolling, so it is not the item picker's shape at all despite this line's claim;
      `ListView` is (`rows with an optional icon`, keyboard-driven, scrolling by keeping the
      highlight in view - its own doc comment names "bags, spell lists, shop stock" as its use
      case). Nor is much of it hand-*drawn*: `ui/itemPicker.ts` remains a small adapter over MWG's
      own `Window`/`Label`/`Button`, and its modality now belongs to the stack. The three scene
      panels named by this audit are all stack-owned; the talent and info content retain only their
      SPD-specific inner layouts. (6) Screen shake - **wired** at every site whose
      Java feature is ported, through a `shakeScreen` wrapper; the unwired remainder is exactly the
      unported-feature list in `PORT_COVERAGE.md`'s mwg-usage section. (7) The interlevel curtain
      still hand-computes its fades where `ScreenEffects.sequence` now exists (see P8) -
      **resolved as a non-adoption, 2026-09-16**: `ScreenEffects` is a flat colour wash and this
      curtain is a five-stop gradient, so the swap would delete the gradient rather than just the
      sequencing code. See section 8's transitions item for the divergence that read turned up.
      **Adopted 2026-10-05:** MWG 0.22.0's `MessageLog` now owns `GameLog`'s wrapped-line
      trimming, message blocks, layout and severity-colour selection; the SPD palette, outline,
      zoom and 3/5-line limits remain in the consumer. The earlier hand-rolled-line-budget
      non-adoption is superseded. The account-wide Bestiary uses MWG `Collection`, with a verified
      one-time migration from its former SaveSystem slot.
      **Also recorded
      as deliberately unused**, each with its reason in `PORT_COVERAGE.md`'s mwg-usage section
      rather than here: `TileMap.setCellColor` (the port's water uses `LiquidLayer.setCellColor`,
      which owns per-cell liquid visibility), `visualWalls.ts`'s atlas-specific neighbour-mask/frame
      mapping (the previously named `resolveTerrainGraphics` is not present in the published 0.25.0
      package), the six boss ability cooldowns vs `Roguelike.AbilityCycle`,
      `SimulationRuntime.snapshot()`, and `SaveSystem`'s version-3 bump with no `migrations` entry.
      The earlier challenge-selection non-adoption is superseded: `Settings.custom` now stores the
      selected id list as a validated JSON string through the shared controls Settings instance,
      migrating `spd-on-mwg.challenges.v1` and deleting the legacy key only after the framework
      write succeeds. Daily-run bookkeeping also stores `lastDaily` as a numeric custom setting,
      migrating `spd-on-mwg.lastDaily` under the same write-before-delete rule; the language
      override stays in localStorage because startup reads it before MWG runtime setup.
      `Roguelike.neighbourOffsets(8)` now drives the
      read-only 8-neighbour scan in both Patch smoothing implementations; their mutating
      force-fill loops retain the existing ordered 3×3 flat offsets because update order affects
      results. These are still game-specific flat-index adaptations, not duplicate unused
      neighbour tables. The audit is now closed;
      remaining framework capabilities are deliberate non-adoptions documented above and in
      `PORT_COVERAGE.md`.
- [x] **Table-unique row ids in the MWL content.** MWL's id namespace is global per tag, and 42 of
      this port's `[row]`s restated another table's *domain* id as their own. Each restating row is
      now named `table-domain` (`unstable-blazing`, `manifest-stewedMeat1`, `curse-wayward`,
      `quest-wandmaker`) and carries the domain id in a column, which is what the five readers
      expose - so downstream code still sees bare domain ids. `tools/compile-mwl.mjs` now fails on
      any diagnostic at all, with no tolerated class and no pinned count.
## 6. Complete hero progression

- [x] Implement exact formulas for the remaining talents. Six wrong-shaped stand-ins have been
      corrected against the real source (Lethal Haste, Weapon Recharging, Farsight, Arcane Vision,
      `POINT_BLANK` - an accuracy factor and nothing else, applied inside `adjacentAccFactor` - and,
      in the 2026-09-09 audit, Hearty Meal, Sucker Punch, Aggressive Barrier and the per-tier
      talent-point pools, which had wrongly been one shared pool). Test Subject/Tested
      Hypothesis are port-original talents, kept deliberately (see `PORT_COVERAGE.md`'s talent
      row: absent from `Talent.java` and the `actors` strings at `v3.3.8`/`v4.0.0`/master);
      Swift Equip is genuine. `Iron Will`'s invented flat-damage-reduction stand-in is
      replaced by the real `BrokenSeal` shield mechanic. **Progress 2026-09-21: the Cleric's tier-1
      talent row is Java's own now** (`SATIATED_SPELLS`/`HOLY_INTUITION`/`SEARING_LIGHT`/`SHIELD_OF_LIGHT`
      with the tome-window talent spells, the eaten-food tracker, the illuminated-hit bonus and the
      light-shield tracker - see `PORT_COVERAGE.md`'s tier-1 row); **tier 2 is Java's own since 2026-09-21** (`ENLIGHTENING_MEAL`/`RECALL_INSCRIPTION`/`SUNRAY`/`DIVINE_SENSE`/`BLESS` with the meal charge, the scroll/stone arming, the four tome-window spells and their resolves - see `PORT_COVERAGE.md`'s tier-2 paragraph); **tier 3 is Java's own since 2026-09-21** (`CLEANSE`/`LIGHT_READING` with the spell resolve, the T3 tab unlock, the metamorphosed dead-leg hooks and the shared immunity gate - see `PORT_COVERAGE.md`'s tier-3 paragraph). **Progress 2026-09-18: a whole missing talent class
      found and half-closed.** Every class's real tier-3 pool is Java's own fixed class-wide pair
      (`initClassTalents`) *plus* the chosen subclass's three (`initSubclassTalents`, a separate
      call writing into the same map) - this port's table carried only the subclass three for
      all 10 subclasses, silently dropping 10 real talents (`HOLD_FAST`/`STRONGMAN`,
      `EMPOWERING_SCROLLS`/`ALLY_WARP`, `ENHANCED_RINGS`/`LIGHT_CLOAK`, `POINT_BLANK`/`SEER_SHOT`,
      `PRECISE_ASSAULT`/`DEADLY_FOLLOWUP`). All 10 are now in the table; `STRONGMAN` and
      `POINT_BLANK` needed no other code (their formulas were already written and simply
      unreachable - the same "ported ahead of the table row" pattern found three times over),
      and `HOLD_FAST`/`PRECISE_ASSAULT`/`DEADLY_FOLLOWUP` are newly wired. See
      `PORT_COVERAGE.md`'s dedicated row for the exact formulas and the browser verification.
      **Remaining (superseded by the Progress paragraph directly below, kept for history)**: `ENHANCED_RINGS`, `LIGHT_CLOAK`, `EMPOWERING_SCROLLS`, `ALLY_WARP` and
      `SEER_SHOT` each need a mechanic this port doesn't have yet (a ring-effective-level buff,
      a Cloak-of-Shadows charge-rate hook usable unequipped, a wand-zap level bonus, an
      ally-swap-at-range interact, and empty-cell map-reveal targeting), plus everything already
      blocked on systems this port lacks (SoulMark/Wraith for Necromancer's Minions, a real
      Cleric tree; `durable_tips` dropped off this list 2026-09-17 - tipped darts are live).
      **Progress 2026-09-19: all five named mechanics are now wired, each through the seam this
      port actually has.** `EMPOWERING_SCROLLS` arms 1/2/3 +3-level zap charges on any scroll
      read (Mage) and resolves them through `effectiveZapLevel()` (damage, corrosion, chill,
      blast-wave push, prismatic daze, excess-charge shield, regrowth/fireblast/transfusion
      helpers, and disintegration's targeting range previewed prospectively); `ENHANCED_RINGS`
      arms 3/6/9 turns of +1 ring upgrade on any artifact use (Rogue) read through
      `effectiveRing()` at every formula site; `LIGHT_CLOAK`'s cross-hero 7/13/20% artifact
      charge bonus is folded exactly into every passive charge gain (its Rogue unequipped-use
      half is satisfied by construction - a carried cloak is always usable at the full
      equipped rate, which is the stated divergence from Java's refusal); `ALLY_WARP` swaps
      the Mage with a bumped non-immovable ally at 2/4/6 range, free like every other ally
      order; `SEER_SHOT` reveals the landing cell's 3x3 (explored plus a timed
      creature-visibility layer, vision not search, so no secret discovery) on thrown and bow
      attacks with the flat 20-turn cooldown. All four new state fields persist through
      save/load; the five formulas are pinned in `test:simulation`. What stays open here is
      only what was already systems-blocked (SoulMark/Wraith, the Cleric tree, the
      `monastic_vigor`/`twin_upgrades` stand-ins needing Monk energy/dual-wield).
      **Methodology note worth keeping, amended 2026-09-18**: check `src/generated/spdMessages.ts`'s own real
      `actors.hero.talent.*` strings before concluding a talent id is invented - an earlier audit
      checked only two Java tags and wrongly declared several real talents fabricated - but catalogue
      presence alone does not prove upstream existence either: Test Subject/Tested Hypothesis ship
      full catalogue text in all 19 locales yet exist in no checkable Java source, so the final
      check is always the Java code/tags themselves. See
      `PORT_COVERAGE.md`'s talent rows. **Complexity: L.**
- [x] Implement rune transfer and shared-enchantment behavior. **Closed 2026-09-17: both named halves were already live - the "rune transfer" title has no other referent in code, coverage or Java's hero/talent sources (the only "rune" there is the Runestone/Recall-Inscription line), so it reads as the bow-enchantment transfer `shared_enchantment` performs.** Sniper's `shared_enchantment` proc is
      live for thrown hits with Java's `Random.Int(3) < points` gate and explicit ranged attack
      provenance; Warden's `durable_tips` is live in `missileDurabilityCost()` via `tippedDartUseDivisor` (the "waits on a real TippedDart item" premise was stale - tipped darts exist as `tippedSeed` payloads, shop stock and wielded ammo), verified against `TippedDart.durabilityPerUse()` (`use /= (1 + points)`, rot exempt). The three places that repeated the stale premise (`src/talents.ts` comment, two `PORT_COVERAGE.md` rows) are corrected in the same pass.
- [x] Complete subclass and armor-ability effects. **Closed 2026-09-24:** every armor ability and subclass the roadmap named is offered and live (Trinity's three forms with every SpiritForm artifact case, SkeletonKey included); the fine-grained residuals - ShadowClone's gear-proc shares/double-speed return/interact range/sprite, CursedWand's unported effect tiers, Trinity BodyForm's unsupported catalog entries, MindForm's stated reductions and PowerOfMany's INORGANIC set/wandering-return speed/zap presentation - moved to `BACKLOG.md` B9 and stay recorded as "Simplified"/"Not ported" rows in `PORT_COVERAGE.md`. The authored `armorAbilities` table carries all 18
      real `HeroClass.armorAbilities()` entries (base charge use, targeting mode, three tier-4
      talents each); the King's Crown's own `WEAR` action opens SPD's real choice panel, with
      `ClassArmor.upgrade()`'s state changes (charge starting at Java's 50, the four rank-4 talents
      registered, `Hero.talentPointsAvailable(4)`'s exact curve) and the charge meter regrowing at
      `ClassArmor.Charger`'s `100/500` per tick times the Ring of Energy multiplier. **Thirteen
      abilities are fully ported, formulas included (browser verification owed for the newest,
      per section 10)**: the Warrior's Heroic
      Leap/Shockwave/Endure, the Rogue's Death Mark, Smoke Bomb and Shadow Clone, the Huntress's
      Spectral Blades/Nature's Power/Spirit Hawk, the Mage's Warp Beacon, the Duelist's Feint,
      Challenge and ElementalStrike.
      **Progress 2026-09-19:** `ElementalBlast`'s pure arithmetic (per-wand factors, `ELEMENTAL_POWER`/`BLAST_RADIUS`, aim, damage, Transfusion splits, Corrosion, nine buff durations, Regrowth chance, knockback, `REACTIVE_BARRIER`) is ported and pinned (`simulation/mageAbilities.ts`, `tools/verifyArmorAbilities.mjs`), but the ability stays unoffered - firing reads the wand off an imbued `MagesStaff`, and the imbue system does not exist here.
      **Progress 2026-09-20:** Warden Earthroot now uses Java's `Barkskin` variant (`level + 5`, five-unit decay cadence) and persists its state; the remaining armor-ability gaps are still open.
      **Progress 2026-09-19 (20th matrix, `MONSTER_ANALYSIS_SHADOWCLONE.md`):** `ShadowClone` is
      ported - 80-HP `ShadowAlly` with Java's accuracy/evasion/damage/armor formulas, summoned or
      directed through the shared ally orders; only the gear-proc shares, double-speed return,
      interact range and sprite stay open.
      **Progress 2026-09-19 (21st matrix, `MONSTER_ANALYSIS_CHALLENGE.md`):** `Challenge` is
      ported - paired 10-turn duel with spectator freeze, close-the-gap blink, damage ledger,
      victory heal and re-challenge discount, all with Java's numbers; bomb/trap/blast negation
      on frozen spectators is now ported across the direct damage seams. **Still open, and deliberately not offered**
       (`armorAbilitiesFor()` offers only what can actually run): Trinity was
       previously unoffered; PowerOfMany is fully offered with both its slices
       (LightAlly summon and existing-ally empower, below).
      **Assessed 2026-09-21, an epic not a remainder (corrected same day - the assessment
      was written from stale evidence):** the Cleric HAS a class-select entry (the MWL
      `cleric` trait, victory-gated) and starting gear (`holyTome` + purity/cleanse +
      cudgel accuracy in `makeHero`) - what was missing was everything the tome DOES.
      **Progress 2026-09-21:** tier 1 (GuidingLight/HolyWeapon/HolyWard) is ported with the
      tome's full charge/spend/upgrade economy, recharge, save/load, combat hooks
      (illuminated consume + auto-hit, holy +2 with enchant override, ward -1, skeleton
      doubling, mirror copy, crab parry) and SPD's own v3.3.8 strings/icons/art (see
      `PORT_COVERAGE.md`'s new tier-1 row, and tier 2 since 2026-09-21 (see the tier-2 paragraph there), and tier 3 since 2026-09-21 (see the tier-3 paragraph there).
      **Correction 2026-09-23: "Still open: tier 4, PRIEST/PALADIN" was stale, not a real gap.**
      All six PRIEST/PALADIN subclass tier-3 spells (`HolyLance`/`HallowedGround`/`MnemonicPrayer`,
      `LayOnHands`/`AuraOfProtection`/`WallOfLight`) were already fully ported since 2026-09-21 -
      see `PORT_COVERAGE.md`'s "PRIEST/PALADIN subclass tier-3 Cleric spells" row, now also
      live-verified in the browser (2026-09-23). Java's own tier 4 is an unimplemented `//TBD`
      placeholder (`Talent.java`'s `initClassTalents()`, tag `v3.3.8` - the `tier4` switch has no
      cases at all), so there is nothing there to port. The remaining Trinity gap is its unsupported BodyForm catalog entries (BACKLOG.md B9); every SpiritForm artifact case is live and MindForm's conjured item-cast dispatch is implemented.
      **Trinity arithmetic progress (2026-09-22):** the pure Body/Mind/Spirit duration, item-level, and per-effect charge rules are now pinned against the v3.3.8 Java sources. **Progress 2026-09-23:** BodyForm's modeled positive weapon-enchantment subset opens from the MWL catalog (excluding the equipped affix), applies through the melee proc path for its Java-authored duration, and was live-verified in the browser. **Progress 2026-09-23:** BodyForm also offers the modeled Stone, Repulsion, AntiMagic and Viscosity glyphs, routing them through the existing defensive hooks with Java's HolyWard-independent BodyForm proc, duplicate and MagicImmune gates; the selected glyph persists and expires with the form, and selecting either BodyForm effect dispels invisibility. The port has no Tome discovery/store inventory, so only implemented affixes are offered.
      **Progress 2026-09-23 (SpiritForm):** two of its three real cases are live. UnstableSpellbook
      reuses `SpiritForm.applyActiveArtifactEffect()`'s own bypass of `execute()`'s equip/charge/
      cursed gates - a stateless one-shot scroll draw through the shared `applyScrollEffect` seam,
      gated only by the Trinity armor's own (doubled) charge cost. Rings are a genuine second,
      *independent* ring slot (`trinitySpiritRing()`, 20-turn window on the existing `trinityForm`/
      `trinityTurns` clock) - Java's real combination rule turned out to be a **fallback, not a
      stack** (`Ring.getBuffedBonus()`: the spirit ring's bonus only counts when the equipped
      ring's own bonus for that exact stat is precisely 0), now correctly wired at all ~37
      ring-formula call sites plus the Accuracy/Evasion StatBlock path and the mirror/prismatic-
      image stat duplication, via `combinedStatBonusLevel` (contributed by opencode-02 under the
      coord DOC1 contract). Every SpiritForm artifact case is live (Horn, Hourglass, Rose, Chains,
      Armband, Sandals, Talisman, Toolkit, the Chalice regen passive and SkeletonKey landed 2026-09-23/24); MindForm is now implemented with its stated simplifications in the coverage row.
      **Remaining Trinity scope, reviewed 2026-09-23:** BodyForm's supported glyph subset is live;
      MindForm now executes conjured Wands and modeled missiles through level-explicit seams (see
      the coverage row for the catalog and effect reductions) - live-verified 2026-09-24 end to end
      (Trinity picker, conjured frost kill for 11, armor 100 to 50, zero errors). SpiritForm's independent Ring slot
      and every artifact case are live; SkeletonKey was ported whole on 2026-09-24 (artifact, KeyWall, key-replacement tracker, wall tunnelling - see its `PORT_COVERAGE.md` row).
      DOC1 holds the per-case Java citations and findings. The Trinity gaps are listed above; AscendedForm's base shield window and all three of its tier-4 spells - DivineIntervention since 2026-09-22 - are live. The rest of the real Cleric talent tree (tiers 1-3 are live since 2026-09-21, see
      `PORT_COVERAGE.md`'s tier-1 row; the AscendedForm tier-4 talents all have live spells).
      **Progress 2026-09-22: DivineIntervention is ported** (5 charges, once per form, raise-only
      `100+50*points` shield on the hero after the shared Ascended `+50`, the same target on
      every ALLY-aligned character as a priority-1 `DivineShield` that dies with the form, and a
      `2+points` form extension) - and fixed in the same pass, AscendedForm's mid-form recast now
      keeps the cast history/Flash count/DI flag and raises rather than resets the shield, as
      Java's `AscendBuff.reset()` does. See `PORT_COVERAGE.md`'s DivineIntervention row. Every other class now offers its
      full set, Mage's two included (closed 2026-09-21, see below).
      **Correction 2026-09-22: "the ward's glyph override" is not open - it was already live,
      the sentence above had just drifted into describing it as a gap.** `Armor.hasGlyph()`'s
      real HolyWard suppression (`items/armor/Armor.java`, tag `v3.3.8`) is fully wired in
      `combatResolution.ts` (melee glyph-proc gate, direct armor-glyph damage/passive reads,
      and a `syncHeroFromStats()` refresh on both cast and expiry) - see `PORT_COVERAGE.md`'s
      tier-1 row for the fuller correction. Found and fixed in the same pass: HolyWard's own
      tome cost was 2 (matching HolyWeapon with no Java basis); `HolyWard.java` has no
      `chargeUse()` override at all, so the real cost is `ClericSpell`'s default 1 - live-
      verified, casting it now spends exactly 1 charge. Checked DivineIntervention's Java
      source directly while investigating this line's remaining scope: it needs the same
      tier-4 talent gate as the rest of tier 4 (`hero.hasTalent(Talent.DIVINE_INTERVENTION)`),
      so it is not independently offerable without that prerequisite either.
      **Progress 2026-09-22: PowerOfMany's existing-ally combat path is now available.** An aimed
       cast empowers one visible existing ally for Java's 100 turns and applies its melee damage
       increase, incoming-attack reduction, LifeLink rank factor, and `MANY_POWER` status icon.
       **Correction 2026-09-23 (opencode-02, read against `PowerOfMany.java`, tag `v3.3.8`):**
       the summon half is ported too - `spawnLightAlly` (80 HP, level+9/level+4, 5-30 roll,
       1-5 DR, the five non-Cleric classes Java's `Int(5)` picks), PowerBuff 100 plus Barrier
       25 with Java's own decay, death on Buff loss, and the free LightAlly re-cast
       (`powerOfManyLightAlly` zeroes the charge) are all live and offered; the "missing
       actor/shield/order seams" sentence this replaces was stale (the Stasis/empowered-guard
       `allyExists` contributors have no port-side equivalent, so the `powered`-only check is
       complete by construction). True residuals: the full INORGANIC set (bleeding/poison
       gated, the rest in flight), the 2x wandering-return speed, and zap/quickslot
       presentation.
      **Narrowed 2026-09-19 to the real
      shared root cause, checked directly against both abilities' Java source**: this port's
      hero carries at most one `wand` bag entry at a time (`dungeonScene.ts`'s `wandType: WandType`
      is a single scalar field, `equipWand` always writes the one stackable `id: 'wand'` bag
      slot) - but per-instance wand *identity* already exists here (`id: 'wand'` entries
      carry their own `instanceId` plus `sourceClass`, several can coexist, and a carried
      wand names its own class): what does not exist is per-instance *charges*, a single
      shared `wandCharges` pool serving the wielded scalar while ground pickups absorb
      (`wandabsorbed`). Corrected 2026-09-19: identity exists, charges do not.
      Superseded 2026-09-21: per-instance charges, spare pickups, recharge, imbue and both
      abilities are live (see the progress notes below) - the blocker is lifted. Both
      abilities are built directly on Java's opposite assumption: `MagesStaff.imbueWand()` lets
      the Mage attach *one of several carried wands* to the staff (`WndBag.ItemSelector` picks
      among them), and `WildMagic.activate()` literally fires `hero.belongings.getAllItems(
      Wand.class)` - every distinct wand the hero owns, shuffled, up to 4. Neither is offerable
      without first giving each carried wand its own charge pool and recharge, which is a
      change with a wide blast radius (the single `wand:` save entry, the shared recharge
      tick, Wand Preservation, Magical Holster's bag row and every refund targeting the one pool) - not scoped to these
      two abilities alone, so this is recorded as the actual blocker rather than the vaguer
      "staff-imbue system"/"wand-randomization pass" phrasing this line carried before. The
      Cleric's three have neither strings nor a spell system here.
      **Progress 2026-09-21 (foundation half): per-carried-wand charges are live** -
      `simulation/spareWands.ts` ports Java's `maxCharges`/`curCharges`/`partialCharge`
      (`min(initialCharges + level, 10)`, Magic Missile 3, rest 2, arriving full), other-class
      pickups land as spare entries with identity instead of absorbing, spares recharge on
      the shared rate and persist through `bagSources`, and `WildMagic`'s shot selection
      and per-shot spend are ported pure (both suites pin them). Still open: firing the
      selected shots through the real zap effects, `MagesStaff` + its imbue choice, and
      offering either ability. See `PORT_COVERAGE.md`'s spare-wands row.
      **Progress 2026-09-21 (firing half): `WildMagic` is offered and live** - the normal
      zap extracted verbatim into `fireWandShot(wandType, ...)` (same file, budget-neutral),
      `activateWildMagic` spends the 25 armor charge and fires every selected spare at the
      Wild-Power-boosted level; self-aim refuses silently, empty cells refuse with `no_target`
      (all stated in the coverage row).
      **Progress 2026-09-21 (cursed spares): `CursedWand.cursedZap`'s Common, Uncommon and Rare
      tiers are live, scoped to 6 of 8, all 8, and 3 of 8 effects respectively** - a cursed
      spare now fires through `castCursedWandEffect` (tier roll at Java's real 60/30/9 weights)
      instead of sitting out; `HealthTransfer`'s direct damage write is `magicImmune`-gated
      (`AntiMagic.RESISTS` lists `CursedWand` as a source class); `Explosion` and `LightningBolt`
      both reuse the newly-exported `applyBlastDamage` (it already had a hero branch, just
      wasn't exported - the earlier "needs a hero-inclusive bomb helper"/"genuinely large
      multi-area effect" notes were both overestimates made without reading past the
      presentation calls); `MassInvuln` needed no new infrastructure at all (Invulnerability
      and Bless were both already modeled), and `ConeOfColors` reuses `mechanics/cone.ts`'s
      `coneCells` (the same 8-radius/90-degree `STOP_SOLID` cone Shockwave/Regrowth already
      build) plus five already-modeled status/damage primitives, per-character direct damage
      following `HealthTransfer`'s precedent rather than `applyBlastDamage` (confirmed not
      `magicImmune`-gated: Java's damage source here is the buff instance, not `CursedWand`
      itself, so it isn't in `AntiMagic.RESISTS`), and `SheepPolymorph` silently destroys an
      eligible non-hero/non-boss/non-miniboss/non-NPC target (Java's own `valid()` gate) and
      replaces it with a fresh 10-turn `spawnSheep`, reusing `destroyAlly`'s no-death teardown
      and `SummonSheep`'s spawn factory - no new infrastructure needed. Both ConeOfColors and
      SheepPolymorph are now browser-verified live (isolated scratch builds, ~200-220 scripted
      casts each, all statuses/kills/exclusions and the boss-immunity gate confirmed, zero
      console errors). The three cast methods moved to their own
      file, `dungeon/hero/cursedWandCast.ts`, once the group outgrew `armorAbilityUse.ts`'s file
      budget. See `PORT_COVERAGE.md`'s dedicated `CursedWand` row for exactly which effects and
      tiers remain unported (two Common effects and most of Rare need real new infrastructure -
      pluggable blobs, unimplemented trap kinds, a missing buff, floor-travel wiring, or an FOV/
      knockback primitive; the VeryRare tier is folded into Rare's odds rather than modeled
      separately).
      **Progress 2026-09-21 (imbue half): the staff-imbue choice is live** - the Mage
      tapping a spare chooses wield (that entry) or imbue, with Java’s own refusals
      (`id_first`, `cursed`), confirm (`imbue_desc`/`imbue_lost`/`imbue_cursed`), level
      sync, consume line and save/load.
      **Closed 2026-09-21: `ElementalBlast` is offered and fired** - `activateElementalBlast`
       reads the imbue, aims the roomiest cardinal, and runs the full cone with every class
       effect through the pinned arithmetic (simplifications stated in the method comment
       and coverage row). Every class now offers its full armor-ability set.
       **Correction 2026-09-21 (opencode-01, via ACP #81):** the offered blast's frost
       leg applied Chill where Java applies Frost outright (`Buff.affect(mob,
       Frost.class, effectMulti*Frost.DURATION)`) - now direct Frost with Java's
       Burning/Chill-detach and paralysis order, pinned in `test:armorAbilities`;
       see the coverage row. The item itself stays open on the Cleric epic.
      **2026-09-19**: `ClassArmor` as a distinct item is ported - the crown choice and the Rat
      King exchange convert the worn armor to the hero's per-class subclass id (named from SPD's own keys, Cleric via `port.*` with tag-`v3.3.8` translations), keeping tier/level/glyph/curse and the Warrior's seal. **Closed 2026-09-20:** `AC_TRANSFER` now moves the class-armor ability/charge onto a selected armor with Java's target properties and one-turn cost; the compact single-action detail window exposes detach first when sealed, then transfer. Still open is the class-armor sprite tier. Ratmogrify is fully ported since 2026-09-19 (its own
      **Correction 2026-09-20:** the prior sentence's "Still open" note is superseded: the hero
      animation now switches to Java's tier-6 class-armor row when the crown is worn and returns
      to the copied ordinary armor tier on transfer/equipment changes. Ratmogrify is fully ported
      since 2026-09-19 (its own `class: "any"` row opens the tier-4 tab and `RATLOMACY`/`RATFORCEMENTS`
      run, and `RATSISTANCE`'s `0.9^points` factor rides the attack multiplier with a stated
      rounding note). See
      `PORT_COVERAGE.md`'s armor-ability section for the per-ability reason.
      **Progress 2026-09-24 (audit correction, re-checked directly against `src/armorAbilities.ts`
      and every cited `PORT_COVERAGE.md` row rather than from the item's own stale opening line):**
      the opening sentence above ("Thirteen abilities are fully ported... browser verification owed
      for the newest, per section 10") is stale and already superseded by this item's own later
      notes - `armorAbilities.ts`'s `PORTED_ARMOR_ABILITIES` set lists all 18 real abilities (Warrior
      x3, Rogue x3, Huntress x3, Mage x3, Duelist x3, Cleric x3) and its own doc comment states
      "Every class offers its full set now", matching the 2026-09-21 note above (`ElementalBlast`
      closed) and the Cleric/PowerOfMany notes that follow it. Section 10 itself is fully closed
      (moved to `CLOSED.md`), so "per section 10" is a dead cross-reference kept only for other
      items' line numbering, not a live debt tracker. **What is genuinely still open**: unlike the
      Cleric spells and the `CursedWand` effects (both of which cite explicit browser-verified
      passes in `PORT_COVERAGE.md`), no row for `ShadowClone`, `Challenge`, `ElementalStrike` or
      `PowerOfMany`'s existing-ally path cites one - each is pinned only in headless
      `test:armorAbilities`/`test:simulation`. This pass found no browser tool
      (`claude-in-chrome`/`chrome-devtools-mcp`) available in this session, so that verification is
      left undone rather than claimed done. Everything else the opening bar named (the King's Crown
      `WEAR` choice panel, `ClassArmor.upgrade()`'s state changes, the charge meter's regrowth rate,
      the four rank-4 talents) is confirmed live by the progress notes throughout this item.
      **Complexity: S** (browser verification only for the four abilities named above; no remaining
      unbuilt system blocks any of the 18).
- [x] Match Java talent timing, identification, recharge, and threshold rules. Tier-4 threshold
      timing is now real (the tier's window, its `armorAbility == null` gate and its point curve are
      Java's `Hero.talentPointsAvailable(4)` rather than the earlier "T4 is never granted"
      simplification), and Test Subject/Tested Hypothesis now proc on every identify event
      through one shared helper (2026-09-18). **Closed 2026-09-19**: Java's `onTalentUpgraded`
      rank-2 identify of *already-equipped* gear (Veteran's/Thief's/Adventurer's Intuition) is now
      wired too (`identifyOnTalentUpgraded`), now that equip/unequip tracks a real identified
      state to change (see the item-system's equip-identify bug fix, same date) - reaching rank 2
      identifies the currently-worn piece immediately rather than waiting for the next equip, and
      chains into Test Subject/Tested Hypothesis the same way any other identify does. Rank 1's
      Thief's Intuition `setKnown()` (ring type known, level/curse still hidden) stays unported -
      this port's binary `identified` ring model has no separate type-known state. **Closed 2026-09-21:**
      rank 1 now marks the worn ring's type known handler-wide (`simulation/ringKnow.ts`, per-run set,
      saved/loaded, bare type name in the display; rank 2 marks every carried ring's type the way Java's
      belongings loop does; any full identify marks the kind too - rule pinned in `test:simulation`,
      PORT_COVERAGE.md row added; the other three Intuitions have no rank-1 branch in Java). Recharge talents
      (Weapon Recharging, Wand Preservation, Empowering Scrolls) and the per-tier threshold windows
      were already exact from earlier passes. See `PORT_COVERAGE.md`'s equip-identify row.
- [x] Complete class-specific item and ability behavior. `SuckerPunchTracker` is ported (the Rogue
      surprise bonus uses Java's `Random.IntRange(points, 2)` once per stable enemy, with save/load
      and death cleanup). **Closed 2026-09-18, two halves**: Nature's Power now speeds the bow
      itself (`SpiritBow.speedMultiplier()`'s `+= (8 + GROWING_POWER)/24` as a bow-shot-only
      turn-cost divisor), and the bow branch's leftover `1 + 0.2*rank` Point Blank *damage*
      bonus is deleted while gaining the real accuracy factor (Point Blank is accuracy-only
      in Java - the 2026-09-15 correction had fixed the throw path but missed the bow).
      `SpiritArrow`'s infinite-accuracy clause stays unported as a correct-by-construction
      non-gap (it needs a bow augment plus a sniper special, neither of which exists here).
      **Closed 2026-09-20, one plant half:** Warden Sorrowmoss now grants Java's 15-turn
      `ToxicImbue`, removes poison, emits the real 6-volume ToxicGas pattern each turn, and is
      immune to poison and toxic gas through the shared buff/blob gates. The remaining open class
      effects stay listed in the coverage rows. **Also closed 2026-09-20, one plant half:**
      Warden Mageroyal now grants Java's 10-turn half-duration `BlobImmunity`, honored by the
      modeled harmful blob, fire, and smoke seams. **Closed 2026-09-21, one plant half:** the
      shared hero-plant trigger now interrupts queued click-travel for every plant, matching
      Java's `Plant.trigger()`/`Hero.interrupt()` prelude; only presentation remains in that
      narrow branch. **Closed 2026-09-21:** every sub-thread this line ever named is now closed
      with a dated entry, and re-checking `PORT_COVERAGE.md`'s plant/Warden rows turned up no
      further undocumented gap - the "remaining open class effects" the 2026-09-20 note above
      pointed at are the Simplified/Not-ported residuals already on record there (Warden's
      inter-floor Fadeleaf return, `HazardAssistTracker` marking on a mob teleport, Lotus/seed
      growth, wound/blood-splash presentation), each of which this project's own "Definition of
      done" already counts as done once documented. Checking off this item is that documentation
      catching up with the code, not new work. **Complexity: M.**
- [x] Port the `BOSS_CHALLENGE` badge set - the weapon-only boss kill. **Closed 2026-09-17: both halves this line called missing were already live, and only the documentation said otherwise.** The five badge rows exist (`boss_challenge_1..5` in `src/content/badges.mwl` - the "no `BOSS_CHALLENGE` rows" claim was stale, as was the `src/badges.mwl` path, which is really `src/content/badges.mwl`), the flag is set at all five fight starts, the damage-*source* notion the line said was missing is threaded (wand branch, unarmed branch, bomb seam, armor-ability seam, all clearing through `disqualifyBossChallenge`), and the award fires at each boss's death with the flag persisted through save/load. This was recorded for a while
      under section 7's seed/dew item as "the Dwarf King's boss-challenge-badge flag", which it is
      not: it is Java's `Badges.Badge.BOSS_CHALLENGE_1..5`, awarded at a boss's death while
      `Statistics.qualifiedForBossChallengeBadge` is still set. The flag is set true at all five
      boss fights' starts (`CavesBossLevel`/`CityBossLevel`/`HallsBossLevel`/`PrisonBossLevel`/
      `SewerBossLevel`'s own `progress()`/`seal()`, all tag `v3.3.8`), cleared when the hero deals
      boss damage that is *not* a plain weapon hit - `DwarfKing.java` 459-467 clears it on an
      unarmed hit without `RingOfForce.fightingUnarmed`, on any `Wand` except `WandOfLightning`, and
      on a `ClericSpell`, with `Goo`/`DM300`/`Pylon`/`Tengu`/`YogDzewa` each carrying their own sites
      - and read at that boss's death. **Progress 2026-09-20 (41st matrix): the reverse direction is
      now ported too - `foulBossChallenge()` clears the flag when a boss itself fouls (Goo's water
      heal and pumped slam, Tengu's bomb blast, fire-cone cell, and shocker pulse on the hero).**
      Original text follows (superseded by the close-out above; kept for the rule description). The badge entries themselves
      (this port's `src/badges.mwl` is deliberately its own smaller set - one boss badge per chapter,
      no `BOSS_CHALLENGE` rows), and the clearing half's damage-*source* notion, which this port's
      inline monster-damage paths do not thread today. **Complexity: M** for that second half; the
      five badge rows and the award are S on their own.

## Backlog progress log (moved out of `BACKLOG.md` 2026-09-26)

Verbatim copy of `BACKLOG.md` as it stood on 2026-09-26, before the docs restructure that keeps `BACKLOG.md` to open
points only. Everything below is history: each `Bn` section's checkbox and progress notes, including the B2 close-out
(T56, closed 2026-09-26: 36/36 floor blocks trace-identical against the checkout oracle). The open remainder of each
epic is in `BACKLOG.md`.

### Backlog: ongoing epics moved out of `ROADMAP.md`

Moved 2026-09-24 on the user's decision: these eight items were the only open boxes in sections 9 and 11 of `ROADMAP.md`, and none is closable by a finite change (parity harness, incremental refactor, matrix production). Their text is preserved verbatim below; `ROADMAP.md` keeps a checked pointer line for each. Work on them continues here.

#### B1. from ROADMAP 9. Build the Java-vs-TypeScript parity harness

- [ ] Compare both implementations with fixed seeds and identical action traces. **Complexity: XL.**

**Progress 2026-09-25 (T55 slice 1, TS half):** `tools/parityCombatTrace.ts` (`npm run
parity:combat`) runs a versioned 20-round scripted bout over the pure `resolveAttack` seam
with a seeded `SpdJavaRandom` through a `Random.java`-formula adapter, capturing every raw
draw in the `bits:value` line shape Java's `TracingRandom` writes. `check` gates determinism
(same seed twice is byte-identical) plus comparator positive/negative controls; `compare`
diffs two traces reporting the first divergent round. Stated caveat: draws are bit-exact but
outcomes run in float64 where Java computes float32, so last-ulp flips are the harness's
target, not its noise. Still open (the Java half): a headless `Char.attack()` driver -
`Char.attack()` needs `Dungeon.level.heroFOV`, sprites and `Sample`/`Messages`, so it is its
own boot task, not a flag on the levelgen harness.

**Progress 2026-09-25 (T55 slice 2, first live Java-vs-TS diff):** the Java half exists -
`CombatHarness` + `CombatHarnessLauncher` + `runCombatHarness` task plus a minimal
`TracingRandom` hook, all uncommitted scratch in the `v3.3.8` worktree at
`C:/Users/miche/AppData/Local/Temp/claude/spd-v338-worktree` (a bare Warrior and Rat,
no sprites/buffs/talents, all-false heroFOV, rat woken to HUNTING so it is not surprised,
both healed between rounds). `npm run parity:combat -- --script 2` (java-natural bout,
MX3-scrambled seed like `pushGenerator`) diffed against it: **3 seeds (123456789, 1, 42),
30 rounds, 211 RNG draws - every outcome and every draw byte-identical** (`compare` says
`traces identical`). Two real findings on the way: (1) Java rolls defender armor BEFORE
the damage roll (`Char.attack()` :386 vs 404-412) while this port rolled damage first -
fixed in `src/simulation/combat.ts` (outcome-neutral, stream-aligning), with the 72-case
fixture recomputed (0 hit flips, 59 damage values moved stream positions, 72 end states)
and the order-pin + Preparation-stub checks updated; (2) unarmed-hero damage burns a
clover-check float (`heroDamageIntRange`) the seam cannot see (no unarmed flag on
Combatant), so the harness adapter burns it per round instead - game code untouched, delta
documented. Suite note: `test:simulation` passes everything through the combat checks
(180 PASS) then stops at a pre-existing `verifyArmorAbilities` regex stale since 02417f8
(peer's `returningFast` refactor, plus uncommitted `returningGhost` churn) - untouched by
this change, not mine to fix mid-flight.

**Progress 2026-09-25 (T55 slice 3, buff rounds):** script 3 adds Bless/Hex/Daze rounds
(attacker Bless x1.25, defender Hex x0.8, attacker Daze x0.5, combined round 6, magic and
surprise kept) with real `Buff.append` on the Java side (durations frozen, reset each
round) and the same patches on the TS side; both emitters record buff names and the
comparator checks them. **3 more seeds identical: 30 rounds, 194 draws, all outcomes and
draws byte-identical** (incl. misses on every seed). Script-2 output re-verified
byte-identical to the slice-2 proof after the harness refactor. Running total: 60 combat
rounds, 415 draws, zero divergences.

#### B2. from ROADMAP 9. Build the Java-vs-TypeScript parity harness

- [ ] Verify RNG call order for level, item, monster, and quest generation. **Complexity: L.**

**Progress 2026-09-25 (T56 census, draw-level):** `levelgenParity` with `--java-traces`
diffs every floor's raw draw sequence, not just the map: **23 of 28 comparable floors
(depths 3-9 x seeds 123456789/1/42/999999999999) are TRACE-IDENTICAL**, thousands of
draws each (e.g. 25666, 25624, 23967). Five divergences with first-diff indices:
123456789 d3@416, d4@404, d7@439; 42 d8@321; 999999999999 d9@22626 (depths 1-2 stay
TRACE-SKIP: Java's unseeded guidebook draws). Attributed the d3 case via
`--trace-stack-window`: both sides agree through draw 415 in the storage-room prize path,
then Java burns a category-substream fast-forward long-pair (`Generator.random(Category)`
push + `dropped` Longs) where TS burns its `chances` float first and the longs later - same
category, same prize, different `dropped` count. Hypothesis: `dropped` drifted in depths
1-2 (uncomparable) or an increment site differs; increment sites themselves match
(`random(Category)` + `randomArtifact` both sides). Stacks captured 2026-09-25 -
hypothesis superseded by the attribution below.
**Attribution 2026-09-25 (stack-proven both sides, no game-code change):** the harness
checkout predates `v3.3.8` in `LaboratoryRoom.prize` - checkout hits any queued `Potion`,
`v3.3.8` (and this port) wants queued `TrinketCatalyst`/`PotionOfStrength` or the deck -
so on 123456789/d2 (which has a `ToxicGasRoom` queuing `PotionOfPurity` ahead of the lab)
the harness burns one queue hit + one `POTION` deck draw (`dropped` 0->1) where the port
burns two `STONE` deck draws. That one-count `dropped` lag cascades: d3 `@416` and d4
`@404` (skip-Long vs chances, same signature), d7 `@439` (reversed - TS `dropped` higher
for that category). Oracle-skew inventory for the other floors (`git diff v3.3.8 HEAD` on
the checkout): `RegularBuilder` fail-bail>100 + exit-null-guard (TS already matches
`v3.3.8`: `createBranches` returns false, `SizeCat` values identical both sides),
`CrystalPathRoom` quadrant rewrite (TS deliberately follows HEAD per that file's header),
`MassGraveRoom` +135 / `RotGardenRoom` +103 (incl. a new `PotionOfLiquidFlame` queue),
`MazeConnectionRoom`, `PrisonPainter`/`RegularPainter` drift.
Probe fix landed: `primeRunState` (`gameBridge.ts`) primes run-init outside the trace
window - depth-1 TS traces were carrying 106 run-init draws; now 6401/6401 zero diffs on
123456789/d1, same 5 remaining diffs as before (output-unchanged).
Open (mechanism class known, trigger unlocalized - needs heap/placement replay against
`v3.3.8` sources, not more trace diffing): 42/d8 `@321` (build-phase `placeRoom`
connect-vs-retry, identical 321-draw prefix, zero common rects - invisible geometric flip
earlier; deck state is irrelevant Mazzolini, streams are per-floor fresh) and 999999999999/d9
`@22626` (one heap/mob-gated `paintGrass` draw gap after an identical 22626-draw prefix;
no deck drift possible on that seed - no ToxicGas+lab co-occurrence, unlike 123456789/d2).
**Closed 2026-09-26 (T56, 36/36 blocks identical, 28/28 on depths 3+):** user decision
recorded 2026-09-26: B2 calibrates against the checkout oracle (close-vs-checkout), not a
v3.3.8 re-port - the port's room tables are byte-identical to the checkout's 4.0-era tables
while `v3.3.8` has 35 rooms, chances 16/8/8/4/4, variant entrances and a draw-free crystal
rule, so a v3.3.8 oracle (built at `/tmp/spd338`, retained as a diff tool) matches nothing.
Three fixes, each a documented Divergence (deliberate) from `v3.3.8` toward the checkout:
(1) `room.ts` `canConnectPoint` extends the Sentry exact-center refusal (two separate
`center()` calls with their `Int(2)` draws) to `crystalPath` - checkout
`CrystalPathRoom.canConnect`, opposite of `v3.3.8`'s draw-free center-only rule (42/d8
@321 was the missing center draw shifting every later draw); (2) `crystalPathRoom.ts`
loot `idx` now advances `clockwise`-conditionally (`idx++/idx--` with wrap, Java:152-158),
not unconditionally - 42/d8 @606 was TS drawing rooms[2]'s odd-span center where Java drew
rooms[0]'s even one; (3) `laboratoryRoom.ts` prize takes the first queued `Potion.class`
item (`findPrizeItemOfClass('potion')`, new `potionOfStrength` class-map entry) instead of
exact `TrinketCatalyst`/`PotionOfStrength` - checkout `prize()`, closing the 123456789
d2/d3/d4/d7 `dropped`-lag cascade at its root (d2's ToxicGas-queued Purity is now the lab
prize with zero Generator draws, as on the Java side). Probe scaffolding (`PLACE_DEBUG`
lines in `builder.ts`, `__floorSeq` in `gameBridge.ts`) reverted before commit; only the
three fixes plus doc rows landed.

#### B3. from ROADMAP 9. Build the Java-vs-TypeScript parity harness

- [ ] Verify loot, quest outcomes, boss transitions, and save/load state. **Complexity: L.**

#### B4. from ROADMAP 9. Build the Java-vs-TypeScript parity harness

- [ ] Add screenshot and animation-timing comparisons for visual parity. **Complexity: M.**

#### B5. from ROADMAP 9. Build the Java-vs-TypeScript parity harness

- [ ] Classify every remaining difference as either an implemented Java behavior or an explicitly
      accepted platform/UI difference. **Complexity: M.**

#### B6. from ROADMAP 11. Architecture refactor toward the v3 target

- [ ] **Next real phase**: wrap the existing per-domain rule functions (`simulation/combat.ts`,
      `movement.ts`, `heroActions.ts`, `heroTurn.ts`) behind one
      `SimulationRuntime<SpdGameState, SpdCommand, SpdEvent, Creature>`, migrating `main.ts`'s
      direct-mutation call sites (`attack()`, `moveTo()`, etc.) to `dispatch()` one command type at a
      time - start with whichever command is cheapest to convert without touching presentation-heavy
      code, not necessarily `attack()`. No big-bang (plan section 25). **Progress**: search, hunger
      and movement planning already route through their own runtimes
      (`adapters/searchSimulation.ts`, `hungerSimulation.ts`, `movementSimulation.ts`); both keep
      inert local scheduler/random pairs, and reconciling those with the scene's real ones waits for
      the first command with a real cost. **Progress 2026-09-16:** the scene's monster dispatch now
      has keyed `monsterTurnHooks`, `specialMonsterTurnOverrides`, and
      `postAllyMonsterTurnOverrides` tables for pre-turn cooldown maintenance, whole-turn Pylon
      behavior, and the Statue/Piranha post-ally branches, reducing the same kind-dispatch
      pressure this phase will eventually move behind the unified runtime. These
      remain scene-owned transitional strategies until their state and costs are serializable.
      **Progress 2026-09-16 (hero turn):** `spendHeroTurn()` now routes the extracted
      `finishHeroTurn` orchestration through `runHeroTurn()` and the same shared runtime; its live
      effect bindings stay behind a numeric handle, while the command carries the action's turn
      cost and the scene retains scheduler/presentation ownership. The direct scene call is gone,
      and the runtime adapter has an ordering regression check.
      **Progress 2026-09-16 (automatic actors):** `runUntilHeroInput()` now routes each scheduled
      monster action, its post-action hook, and its variable cost read through `runMonsterTurn()`
      on that runtime too. The scheduler remains the authoritative consumer of the returned cost,
      so Necromancer's variable summon cost and actor-removal behavior remain unchanged.
      **Progress 2026-09-25:** the two Vertigo step funnels (hero in `takeHeroTurn`, monster in
      `stepMonster`) now dispatch a ninth command type, `vertigo-step`, through the same shared
      runtime (`runVertigoStep` in `adapters/gameSimulation.ts`), with the level's
      passable/occupied predicates held behind a numeric world handle like the movement and
      search worlds - chosen as the cheapest direct-call site still outside `dispatch()`, per
      this phase's "one command type at a time" rule. Pinned in `tools/verifyVertigo.ts`
      (both funnels route through `runVertigoStep`, neither calls the rule directly).
      **Complexity: L.**

#### B7. from ROADMAP 11. Architecture refactor toward the v3 target

- **Progress 2026-09-30:** extracted `Char.attack()`'s landed-hit pre-armor numeric modifier chain to
  `simulation/attackModifiers.ts`: charm and spectator suppression, the SPEED/DAMAGE weapon augment factors,
  Weapon Recharging's damage formula, and the armed Ring of Force bonus. `attackSeams.ts` now supplies live scene
  facts and delegates the ordered calculation. This is a behavior-preserving extraction; the broader proc, state
  transition, and event pipeline remains open.

- [ ] Extract `main.ts`'s `attack()` pure resolution (hit/damage rolls, weapon-affix/talent branches,
      event-worthy outcomes like mimic reveal/displacement) from its presentation calls (sprite tint,
      audio cue, floating text) - the single largest concrete instance of plan section 10's complaint,
      and the likely vehicle for actually adopting `SimulationRuntime` above rather than a separate
      step. **Progress**: the hit/damage roll pair is extracted into `simulation/attackResolution.ts`
      and routed through `adapters/attackSimulation.ts`, and the defender-side `damage()` override
      family (Pylon, Eye, DemonSpawner, Slime/CausticSlime) is `simulation/defenderDamageCurves.ts`
      called once at Java's point - which fixed a real ordering bug and surfaced three more ordering
      deviations in `Char.attack()`, all now closed (Corrupting's pre-curve guard, both execute
      mechanics after the curves and shield pools, and the boss/miniboss half-damage branch with a
      real `miniboss` actor property). **Closed 2026-09-19:** the arming gate the 2026-09-18 narrowing called unmodelled was already live in code and is now pinned (`combinedLethalityTest` in `simulation/duelistAbilities.ts`, armed by `armCombinedLethality` at every `afterAbilityUsed` site, consumed one-shot in the execute tail; `verifyArmorAbilities.mjs` asserts same-weapon never tests, changed-weapon tests, the `0.4*points/3` threshold, and the boss/miniboss/ally/killed exclusions).
      The "predicted HP" half
      was a misreading - every reduction lands in `damage` before the test, so the tested
      value is what the HP write leaves - and both execute halves now carry Java's
       `enemy.isAlive()` guard, so a killing blow no longer also reports an execution.
       **Progress 2026-09-23:** hidden Mimic contact decisions now live in the pure
       `simulation/hiddenMimicContact.ts` planner, separating adjacent melee-bump outcomes from
       successful-hit reveal timing. This also fixed the missed-hit reveal bug and the Crystal
       Mimic bump path, which now cancels the hero swing and performs its inherited counterattack.
       **Complexity: L.**

#### B8. from ROADMAP 11. Architecture refactor toward the v3 target

- [ ] Continue producing the section 22A/22B analysis matrix for the remaining monster/item/buff
      families before migrating each one's code, per SPD-ADR-010. **Progress 2026-09-18:** the sixth matrix, `MONSTER_ANALYSIS_SKELETON_THIEF_GUARD_NECROMANCER.md`, covers the Prison humanoids: a Skeleton with simple stat behavior and one death-triggered bone explosion (Java's only Skeleton-specific mechanic, absent when the matrix ran; now ported and documented in PORT_COVERAGE.md's Skeleton.die() row, with RockArmor's ratio-rounding bug deliberately diverged and the target-health-indicator branch still reduced), the `thief OR bandit` steal-flee loop as the next pilot candidate, the once-ever Guard chain-pull, and the Necromancer companion-master complex (already ported piece by piece, shared free with the Spectral variant) - plus two falsifiable gap records (Bandit's diverged gold loot, the port-invented Necro hero bolt against Java's `canAttack() == false`). **Progress 2026-09-19:** the seventh matrix, `MONSTER_ANALYSIS_BAT_ALBINO_SWARM_SPINNER.md`, covers the Sewer/Cave speedster/variant/splitter/weaver set - Albino as the cleanest variant-inheritance case (one MWL override row plus one keyed branch, no class), Swarm/Spinner as stateful single-kind strategies (`generation`, `webCooldown` + floor blob + `fleeing`), Bat as the schema boundary (its double speed needs a column, not a branch) - and fixed two real bugs in the same pass: Albino's poison stand-in is now real `Bleeding` with the `damage > 0` gate, and split-descendant Swarms now divide loot by `generation + 1`. **Progress 2026-09-19:** the eighth matrix, `MONSTER_ANALYSIS_PIRANHA_STATUE_MIMIC_WRAITH.md`, covers the special-activation set - entry-into-play as the behavior (water gates, payload equipment, disguise, tomb triggers) - and fixed the armored statue's missing inheritance (no PASSIVE turn, no damage wake) by sharing `takeStatueTurn` across both statue kinds, with the woken-statue chase, weapon-driven combat, base-mimic disguise, tomb wraiths, and piranha badge recorded open. **Progress 2026-09-19:** the ninth matrix, `MONSTER_ANALYSIS_SLIME_CAUSTIC_DM100_ELEMENTAL.md`, audited the ooze/Prison-bot set and escaped the family: it restored the global `maxLvl + 2` loot gate, rekeyed wealth rolls onto the BOSS/MINIBOSS sets, completed those sets (eye/warlock/pylon; elemental/eye/warlock), and fixed CausticSlime's invented meat loot plus its missing GooBlob - leaving resistance halving, summon scaling, and meat quantity recorded open. **Progress 2026-09-19:** the tenth matrix, `MONSTER_ANALYSIS_DEMONSPAWNER_SENTRY_ROTHEART_ROTLASHER.md`, covered the immobile-spawner set and fixed three gaps - lasher cripple, heart defense gas, heart Rotberry seed (correctly excluded on burn-destroy) - leaving quest scores, sentry invulnerability, FungalSentry, and lasher armor recorded open. **Progress 2026-09-19:** the eleventh matrix, `MONSTER_ANALYSIS_FETIDRAT_BEE_LARVA.md`, covered the quest strays and fixed FetidRat's missing StenchGas defense plus Larva's missing DEMONIC flag - leaving the honeypot-to-bee chain and quest scores recorded open. **Progress 2026-09-19:** the twelfth matrix, `MONSTER_ANALYSIS_NPCS_GHOST_WANDMAKER_BLACKSMITH_IMP_SHOP_RATKING.md`, covered the NPC set and fixed the Ghost turn-in to Java's weapon-or-armor choice (the both-items plus invented +2 HP are gone). **Progress 2026-09-19:** the thirteenth matrix, `MONSTER_ANALYSIS_BOSS_TRANSITIONS_TENGU_KING_YOG.md`, covered boss transitions and fixed three gaps - King P1->P2/P2->P3 now fire on the damage event instead of a turn late, Yog cooldowns accelerate (`-= dmgTaken/10`, post-clamp) with the gate min-5 reset, larvae die with Yog - while closing the lethal-P1 suspect (Java kills him too) and recording the unported Tengu's Mask. **Progress 2026-09-19:** the fourteenth matrix, `MONSTER_ANALYSIS_DOT_BUFFS_BURNING_POISON_BLEEDING_OOZE_CORROSION.md`, audited the five DoTs and fixed poison damage to Java's `(left/3)+1` (was a flat 1 - a third of Java's strength), leaving re-poison overwrite and bleeding-source gaps recorded open. **Progress 2026-09-19:** the fifteenth matrix, `MONSTER_ANALYSIS_POTIONS_ALL_TWELVE_QUAFF.md`, audited all twelve quaff effects - ten check out - and removed two invented extras (freerunner invisibility-duration extension; frost maxHp-fraction elemental scald), deleting four dead MWL rows. **Progress 2026-09-19:** the sixteenth matrix, `MONSTER_ANALYSIS_SCROLLS_EIGHT_REGISTRY.md`, audited the eight registry read effects - seven exact - and fixed Terror hitting allies (Java exempts them, like Rage). **Progress 2026-09-19:** the seventeenth matrix, `MONSTER_ANALYSIS_WANDS_FOUR_REGISTRY.md`, audited the four registry wands - Transfusion charm is now 5 (not 10) and heals charmed enemies, Ward promotions use Java's own HP deltas (not the zap-heal table), Fireblast statuses prolong (Paralysis 4, not 3); ally overheal-shielding stays recorded open. **Progress 2026-09-19:** the eighteenth matrix, `MONSTER_ANALYSIS_BOMBS_BLAST_SEAMS.md`, wired the live bomb seam into the King shield/transitions (all six seams now honor them) and verified every variant's numbers; ally-sparing and shrapnel line-of-sight stay recorded open. **Progress 2026-09-19:** the nineteenth matrix, `MONSTER_ANALYSIS_RUNESTONES_FOOD.md`, audited all twelve stones (every number exact - flock 2, aggression 20/5, clairvoyance 20, shock refund 1+hits, blast formula) and the six foods - fixing the invented meat heal (replaced by `MysteryMeat.effect()`'s real 5-way roll, Slow case unmodeled) and chargrilled's doubled energy (300 to the real 150) - and corrected four stale stone passages in `PORT_COVERAGE.md` (aiming now serves six stones, all twelve ported, Blast terrain/heaps live, per-call buff durations exist). **Progress 2026-09-19:** the twentieth matrix, `MONSTER_ANALYSIS_SHADOWCLONE.md`, ports the Rogue's ShadowClone armor ability - 80-HP ShadowAlly with Java's accuracy/evasion/damage/armor formulas over the shared ally orders; gear-proc shares, double-speed return, interact range and sprite stay recorded open. **Progress 2026-09-19:** the twenty-first matrix, `MONSTER_ANALYSIS_CHALLENGE.md`, ports the Duelist's Challenge armor ability - paired duel, spectator freeze, gap-closing blink, duel damage ledger, victory heal and elimination discount; bomb/trap/blast negation on frozen spectators stays recorded open. **Progress 2026-09-19:** the twenty-second matrix, `MONSTER_ANALYSIS_ELEMENTALSTRIKE.md`, ports the Duelist's ElementalStrike armor ability - WONT_STOP aim, reach-clamped cone, three talents, and all twenty-one imbuement branches with Java's numbers; Freezing blob, Displacing calm, Elastic collision damage, Lucky 80/20 loot, cast visuals and neutral-NPC immunity stay recorded open. **Progress 2026-09-19:** the twenty-third matrix, `MONSTER_ANALYSIS_WANDS_NINE_ZAP.md`, re-derived all nine remaining wand zap damage rolls against tag `v3.3.8` - eight exact - and fixed LivingEarth's level-scaled stand-in (4+0/6+2*lvl) with Java's real depth-scaled `NormalIntRange(2, 4 + scalingDepth()/2)`, pinned in `test:simulation` - and removed three invented Warlock zap bonuses with no Java source (a +2 on Magic Missile/Frost zaps, a free charge refund on every zap, and the same refund inside Fireblast; Java gives the Warlock SoulMark procs and Battlemage staff effects, never zap damage or refunds). **Progress 2026-09-19:** the twenty-fourth matrix, `MONSTER_ANALYSIS_PLANTS_HERO_MOB.md`, audited hero + mob plant activation against tag `v3.3.8` - Sungrass now grants the additive `boost(HT)` pool through the shared Java-shaped `Health.act()` tick (Warden gets `Healing.setHeal(HT, 0, 1)`, which is why the HoT carries explicit percent/flat rates), exact Warden/others durations on Starflower/Blindweed/Stormvine/Swiftthistle, the Icecap Freezing rework (no direct paralysis), Rotberry gas-only, Sorrowmoss set-not-prolong, Firebloom Warden imbue, shared cure across potion/well/Mageroyal/ankh, and Fadeleaf travel-cancel - leaving only Sorrowmoss's Warden ToxicImbue, Mageroyal's Warden BlobImmunity, and `resting = false` recorded open. **Progress 2026-09-17:** the third matrix, `MONSTER_ANALYSIS_GNOLL_BRUTE_SHAMAN_TRICKSTER.md`, covers the variant-inheritance case (Gnoll/Brute/ArmoredBrute/Shaman/GnollTrickster; Sapper recorded absent) - and the fourth matrix, `MONSTER_ANALYSIS_GHOUL_MONK_WARLOCK_GOLEM.md`, covers the Dwarf court: four single-kind abilities (the easiest table-migration shape), a second Monk/`senior` OR-chain pilot, and the King-court spawn-flag gap (`BOSS_MINION`, partner severing) - and the fifth matrix, `MONSTER_ANALYSIS_SUCCUBUS_EYE_SCORPIO_RIPPER.md`, covers the Halls demons: three finished single-kind kits plus the Ripper leap - ported 2026-09-17 as the first stateful movement-ability pilot (see the AI-overrides line above and its `PORT_COVERAGE.md` row) - its finding is that Brute/ArmoredBrute's per-site kind-ORs are the smallest pilot for the ability-table migration. **Progress 2026-09-16:** the
      second matrix, `MONSTER_ANALYSIS_DM200_DM300_PYLON.md`, covers an ordinary mob, its variant,
      a fixed-floor boss, and its supporting actor; it confirms data aliases and keyed strategies
      rather than Java-style classes. Remaining monster/item/buff families still need the same
      treatment. **Progress 2026-09-19:** the twenty-fifth matrix, `MONSTER_ANALYSIS_WARRIOR_ABILITIES.md`, audited all three Warrior armor abilities against tag `v3.3.8` - fixing Endure's `damageBonus` int semantics (per-hit banking truncation, truncating ending scales, integer split, post-split-zero detach, all pinned in `test:simulation`) and Heroic Leap's gated shove/`Int(4)` (both now unconditional per neighbouring non-ally; corpses stay put) - and verifying Shockwave unchanged, with striking-proc attackProc reassignment, StrikingWaveTracker accuracy, Vulnerable prolong-vs-set, the NPC-immunity convention, and the hero-armor composition recorded open. **Progress 2026-09-19:** the twenty-sixth matrix, `MONSTER_ANALYSIS_RINGS.md`, re-verified all twelve ring formulas against tag `v3.3.8` with every reader traced to live combat - fixing the two sites that never applied theirs (electricity-blob hero zap and corrosion-DoT hero tick now scale by `ringElementsMultiplier`, pinned in `test:simulation` via the new `tools/verifyRings.mjs`) - and recording the single-ring-slot simplification, the unreachable Force unarmed override, and the unowed freezing-trap/chill gates. **Progress 2026-09-19:** the twenty-seventh matrix, `MONSTER_ANALYSIS_HUNTRESS_ABILITIES.md`, audited all three Huntress armor abilities against tag `v3.3.8` - removing the port-invented rank-4 `x1.1` Spirit-Blades damage (Java's `+0.1` is an unreachable proc-chance term) and running the bow nature-proc on consumed tracker rolls during blade attacks, both pinned in `test:simulation` - and verifying Nature's Power and the SpiritHawk ally unchanged, with flat ability turn costs, hawk-expiry interrupt, and the clamped hawk sight recorded open. **Progress 2026-09-19:** the twenty-eighth matrix, `MONSTER_ANALYSIS_ROGUE_ABILITIES.md`, audited SmokeBomb and DeathMark against tag `v3.3.8` - fixing re-mark window stacking, the bankable DoubleMark discount (now a same-round latch, dropped on clock advance and on load), NinjaLog retirement, and the log's missing INORGANIC half, all pinned in the suites - with the corrupted-ally barrier corner recorded open. **Progress 2026-09-19:** the twenty-ninth matrix, `MONSTER_ANALYSIS_MAGE_ABILITIES.md`, audited WarpBeacon end to end against tag `v3.3.8` - fixing the missing placement invisibility-dispel, pinned in `test:simulation` - and confirmed ElementalBlast stays correctly unoffered (its wand source needs the unbuilt staff-imbue system; the formula layer is pinned and waiting) with the LARGE-push clause recorded open. **Progress 2026-09-19:** the thirtieth matrix, `MONSTER_ANALYSIS_FEINT.md`, audited Feint and the AfterImage against tag `v3.3.8` - giving the decoy Java's full immunity surface (central buff refusal plus toxic/corrosive/electricity skips, pinned in `test:simulation`, closing a permanence hole for held decoys) - with the forced retarget and displacement immunity recorded open. **Progress 2026-09-19:** the thirty-first matrix (Chains/Horn/Toolkit) closed the artifact-action gaps - chain pulls spend the turn and arm EnhancedRings only on success, horn meals run the shared meal-talent path. **Progress 2026-09-19:** the thirty-second matrix, `MONSTER_ANALYSIS_MELEE_ABILITIES.md`, replaced the percent-based ability damage model with Java's flat `dmgBoost` across all 31 weapon classes plus Cudgel, with guard/dance/stance/precise/runic/lash/aim/charged-shot/combo/cleave/retribution/lunge/heavyBlow corrections, Duelist+STR gating, the barrier moved to `takeAbilityCharge`, and the secondary-charge/combined-energy fictions removed. **Progress 2026-09-19:** the thirty-third matrix, `MONSTER_ANALYSIS_ENCHANT_GLYPH_CURSE.md`, re-audited all 13 enchant, 13 glyph and 16 curse procs - fixing Stone (dodge-reduction, not +2 armor), the inverted Bulk curse, the Swiftness radius, Shocking hitting allies, the missing Berserk catalyst on procs, the Metabolism/AntiEntropy/Corrosion numbers, Explosive warnings, Kinetic edges and the DirectedPower tracker, with the Stone formula pinned in `test:simulation`. **Progress 2026-09-19:** the thirty-fourth matrix, `MONSTER_ANALYSIS_DWARF_KING.md`, re-audited the King's full script - TELE moves the King himself first, LifeLink splits two-way `ceil(dmg/(links+1))`, `lastAbility` persists on whiffs, P2 waves pace on the `spend` cadence, the shield chips per dead P2-wave add instead of per wave-turn, servants grant no XP/loot (`maxLvl = -2`), death gained the `defeated` yell/Degrade cleanse/beacon upgrade, LINK alternates the real lifelink yells, and the wave-3 yell fires unconditionally - with wave plans plus cadence pinned in `test:simulation`. **Progress 2026-09-19:** the thirty-fifth matrix, `MONSTER_ANALYSIS_TRAPS.md`, re-audited all 9 modeled trap kinds - Grim is `round(HT/2 + HP/2)` (both branches; mob branch lost its invented armor cut), Explosive is a verbatim stock bomb (`4+d..12+3d`, no falloff, no fire seed, all three blast sites), Burning deals no direct damage (Fire 2 on NEIGHBOURS9, ignition via the fire tick) - with both formulas pure and pinned in `test:simulation`. **Progress 2026-09-19:** the thirty-sixth matrix, `MONSTER_ANALYSIS_YOGFISTS.md`, re-audited all six fists against tag `v3.3.8` - elemental zaps now cool down (`NormalFloat(8, 12)` float, persisted, bright/dark exempt) and only soiled/bright/dark roll to hit, burning zaps reignite plus top-up fire 3x3 (no direct damage) with the per-turn evaporation, soiled furrows reweighted to `chances([0,2,1])`, rotting hits convert to 60% Bleeding on both damage paths with the water heal and harvest exemption, the five invented contact riders are gone (rotting ooze only), dark no longer pays bright's daze prices, bright's invented frost immunity is deleted, and fist rows carry Java's EXP 25 - with immunities plus scene-structure pins in `test:simulation`. **Progress 2026-09-19:** the thirty-seventh matrix, `MONSTER_ANALYSIS_UNPORTED_QUEST_MOBS.md`, audited the eight mining-quest actors Java places only from rooms this port never generates (`CrystalGuardian`/`CrystalSpire`/`CrystalWisp`, `FungalSentry`/`FungalCore`, `GnollSapper`/`GnollGeomancer`/`GnollGuard`) - recorded Not-ported with exact numbers, verified no live references, no roster divergence (all weight 0), and no quest soft-lock, with a suite pin that no MWL row exists for any of them. (2026-09-23: the GNOLL and CRYSTAL trios are ported since - `PORT_COVERAGE.md`'s "Blacksmith GNOLL mine roster" and "Blacksmith CRYSTAL mine roster" rows; the pin now covers the two FUNGI actors that remain.) **Progress 2026-09-19:** the thirty-eighth matrix, `MONSTER_ANALYSIS_RARE_SPAWNS.md`, audited the spawn-time rarity systems - the eight ported alt swaps, four rare injections, and chaos roll check out against `MobSpawner.getMobRotation()`/`swapMobAlts()`/`addRareMobs()` and `Elemental.random()`, with one real fix (chaos rolled 1/51 via inclusive `Random.int(0, 50)`, now `Random.float() < 1/50`, pinned live plus structurally); the remaining unported spawnables (`GnollExile`/`HermitCrab`, `GoldenMimic`/`EbonyMimic`, `PhantomPiranha`, `FungalSpinner`, `MobSpawner`, `DelayedRockFall`) recorded Not-ported with numbers and suite-pinned absent. **Progress 2026-09-19:** the thirty-ninth matrix, `MONSTER_ANALYSIS_CLERIC.md`, audited the Cleric against tag `v3.3.8` - one real fix (the Cudgel's 1.4 accuracy lived on the class, now gated on the implicit starting cudgel, pinned structurally), Cudgel 1-8 verified exact, and the 30-spell roster plus tome economy, all three armor abilities, and both subclasses recorded Not-ported with numbers. **Progress 2026-09-19:** the fortieth matrix, `MONSTER_ANALYSIS_HONEYPOT_BEE.md`, ported the honeypot shatter chain against `Honeypot.java`/`Bee.java` - one action for SHATTER+THROW, hostile bee with persisted pot anchor hunting holder-first at `viewDistance` 4, depth stats pinned live - with the strike-back, honeyed-charm, `ShatteredPot`, and pit-landing residuals stated. **Progress 2026-09-20:** the forty-first matrix, `MONSTER_ANALYSIS_GOO_TENGU.md`, re-audited the Goo and Tengu kits against tag `v3.3.8` - porting Goo's 1-in-3 Ooze proc, the `STRONGER_BOSSES` HP floors (Goo 120, Tengu 250 - the Tengu floor was missing), Tengu's Blindness immunity, the boss-challenge reverse direction (`foulBossChallenge`: Goo heal/slam, Tengu bomb/cone/shocker on the hero), cone ignition at seed time, and the ACIDIC Corrosion halve - while deleting the false pumped-Goo-hit shake (no such Java code exists) - with the bossScores economy, LockedFloor timing, cone terrain/timing, and presentation residuals stated. **Progress 2026-09-20:** the forty-second matrix, `MONSTER_ANALYSIS_MIRROR_SHEEP_PRISMATIC.md`, audited the MirrorImage/Sheep/PrismaticImage kits against tag `v3.3.8` - live-synced mirror stats (accuracy/evasion formulas, half damage, hero DR), mirror gas/burning immunities, producer sheep lifespans (flock 8, woolly 20/200) with full sheep invulnerability (evasion/buffs/damage), and a clean prismatic re-verification - with aggro, proc shares, weapon/armor factors, uniform attackDelay, arm film, reach, Sheep.interact and particles recorded open. **Complexity: M.**

**Progress 2026-09-25, forty-third matrix:** `garbage/MONSTER_ANALYSIS_MISSILES.md` covers the
fifteen generated missile classes plus the tipped dart against `items/weapon/missiles/*.java` -
every row's `tier`/`baseUses` and six level-0 damage ranges checked against each class's own
formula, the three `proc()` overrides, the five-turn boomerang `CircleBack`, durability,
`PinCushion` and the `UpgradedSetTracker` pickup rule. Three residuals recorded open: the
stick/drop split in `turnLoopAiming.ts` has no `sticky` filter (stone/club/hammer/forcecube stick
where Java drops them, and Warriors always drop), `FishingSpear.proc()`'s Piranha `HP/2` guarantee
has no hook, and `pickupDelay()` is not modelled. This matrix also corrected the stale
"boomerang return, bolas remain open" claim in `PORT_COVERAGE.md` (commit `add78e8`).

**Remaining families, inventoried 2026-09-25** so the epic has an order of work: `talent-rules`,
`badges`/challenges, `classes` (hero kits), `alchemy` recipes, room and level generation
(`room-rules`, `generator-decks`/`generator-tables`, `dungeon-rules`), `loot-rules`, the non-DoT
half of `buff-rules`, a second artifacts matrix (only `ARTIFACTS_ONE` exists), and the generic
Spell/alchemy-result spells. Monsters and the named item families are now covered by 44 matrices.

**Progress 2026-09-25, forty-fourth matrix:** `garbage/MONSTER_ANALYSIS_BADGES.md` pairs Java's 39
`Badges.java` validators - the catalogue's only enumeration, since Java declares badges inline as
`Badge(image, type)` rather than as named classes - against this port's 31-row `badges.mwl`
catalogue, its 19 `awardBadge` sites and `src/badges.ts`. Every covered validator is mapped
(piranhas, hazard assists, the boss and boss-challenge rows, the five bag rows, victory at Amulet
pickup, the happy-end trio, four death causes, four class unlocks), and every award was checked
against a declared counter with no orphan. Residual recorded: **22 of the 39 Java validators have
no port row** (MonstersSlain, GoldCollected, LevelReached, StrengthAttained, FoodEaten,
ItemsCrafted, ItemLevelAquired, CatalogBadges, five death causes, Mastery, MasteryCombo,
Ratmogrify, TakingTheMick, NoKilling, GrimWeapon, ManyBuffs, GamesPlayed, HighScore, Champion) -
`badges.ts`'s "smaller invented set" comment decides the family but never enumerates the omissions,
which is what the matrix now does. Also recorded: the Cleric-unlock divergence (first victory here
vs `validateClericUnlock`) and the four `unlock_*` rows whose award site no `awardBadge` call
fires.

#### B9. from ROADMAP 6. Complete hero progression (item closed 2026-09-24)

**Progress (2026-09-24):** ShadowClone's 2x uncommanded return, `ShadowSprite` Rogue-sheet animation, no-shadow rendering, and `PERFECT_COPY`'s extended `canInteract()`/`interact` place-swap (bump + ranged FOV click, live-verified) are now ported. Remaining clone gaps: gear-proc shares and the `CityLevel.Smoke` pour.

- [ ] Fine-grained armor-ability residuals, each recorded in `PORT_COVERAGE.md`: ShadowClone's remaining gear-proc shares and smoke pour (interact range, no-shadow rendering, 2x return and Rogue-sheet animation are ported); CursedWand's VeryRare scene effects (the authoritative eight-id catalog is now represented in `simulation/cursedWand.ts`, while dispatch still folds its 1% into Rare); Trinity BodyForm's remaining unsupported positive glyph entries (Thorns added 2026-09-24) and MindForm's discovery and projectile reductions. **Closed 2026-09-24:** CursedWand's remaining Rare `Petrify` and `FireBall` effects now use timed stasis/action lock and radius-three FOV fire, respectively; Java's ref-counted stasis and purely visual blast ripple remain simplified. MindForm empty-cell thrown casts now draw the effect-spawned missile to the collision cell with no dropped item; PowerOfMany's Doom response to Corruption, zap/CHARGEUP presentation, and immediate armor-quickslot charge refresh. **Correction (2026-09-24):** LightAlly's `INORGANIC` Bleeding/Poison immunity is enforced in `combat.ts`, ToxicGas immunity in the blob seam, and uncommanded return is already 2x in `actorTurnsHazards.ts`; those effects are not remaining gaps.

## Roadmap as it stood on 2026-09-26 (moved out of `ROADMAP.md`)

Verbatim copy of `ROADMAP.md` before the docs restructure that keeps it to open points only: the release-plan history
(v0.1 tagged, the v0.2 notable-differences list), the closed-section stubs (3-12), and section 13 (post-victory ascent)
with all its progress notes. The still-open parts of these are in `ROADMAP.md`.

### TypeScript parity roadmap

Goal: make the TypeScript game functionally equivalent to the Java Shattered Pixel Dungeon
implementation. Every completed item is checked against the corresponding Java source and recorded
in `PORT_COVERAGE.md`, which carries the per-mechanic evidence, citations, stated simplifications
and divergences. **This file tracks what is left to do, not the audit history behind what is
already done** - when a line's detail and `PORT_COVERAGE.md` disagree, the coverage row wins.

**Complexity** rates the work still open on a line: `trivial`, `S`, `M`, `L`, `XL`. A line with no
complexity note is fully closed, with nothing left even as a stated simplification.

Each item's category ("Ported" / "Simplified" / "Not ported" / "Divergence (deliberate)") and the
licensing boundary are defined in `CLAUDE.md`; every divergence must still be documented in both a
code comment and a `PORT_COVERAGE.md` row.

`tools/roadmap-progress.html` renders this file's own checkbox completion (overall and per `##`
section) as real `mwg` `two-d.ui.Bar`/`Label` widgets, loaded from the standalone
`mw_games.global.js` build (no bundler needed). Serve the repo root (e.g
`python -m http.server 8000` from the repo root - not `dist/`) and open
`http://localhost:<port>/tools/roadmap-progress.html`; it `fetch()`es `../ROADMAP.md` directly, so
opening the file via `file://` won't work (see this project's own browser-verification workflow for
why). Its parser keys on `## ` headings and `- [ ]`/`- [x]` lines only: a malformed marker silently
drops that item from the totals, so keep both forms intact.

See `CLOSED.md` for fully checked-off sections moved out of this file (release baseline tracking,
browser-verification debt, MWL game data, dungeon generation, GitHub Pages publishing, boss
levels, terrain/status mechanics, and build/toolchain decisions).

#### This port's own release plan (news)

Version numbering for *this* project (`package.json`'s `version`, tagged in this repo), not the
upstream SPD baseline (see `CLOSED.md`).

- **v0.1 (tagged `0.1.0`/`0.1.1`)** - the first more-or-less playable version: a hero can start a
  run, descend, fight, loot, and die or win, on top of the `mwg` framework. Release notes for this
  line explain what `mwg` (`@datamoc/mw_games`) *is* and why this project depends on it rather than
  being a from-scratch engine (see this file's header and `CLAUDE.md`'s "`mwg` dependency" section:
  a separate, generic, MPL-2.0 game framework the user maintains outside this repo, consumed as a
  normal npm dependency, supplying rendering (PixiJS-based), the MWL authored-data pipeline, UI
  widgets, actor/roguelike primitives (`Random`, `Roguelike`, `Blob`, `EntityRegistry`, `Scheduler`)
  and Capacitor/WebView2 packaging - while every SPD-specific number, rule and asset stays in this
  GPL-3.0 repository). Not itself a parity milestone; the bar was "playable", not "correct in every
  detail".
- **v0.2 (planned, not yet tagged)** - the first version this project calls *complete*: every
  roadmap section below closed or explicitly marked "Not ported"/"Divergence (deliberate)" with no
  silent gaps, per the "Definition of done" at the end of this file. Release notes for this line
  call out the behavioural differences from vanilla Java SPD a player might actually notice,
  gathered from `PORT_COVERAGE.md` as they're closed - notable ones so far:
  - Environmental gas/blob propagation (`Blob.evolve()` - ToxicGas, ConfusionGas, Fire, etc.) now
    uses Java's exact bounded four-neighbour-average/one-volume-loss rule instead of `mwg`'s more
    generic diffusion-and-decay model, so gas clouds spread and thin out the way the real game's do
    rather than approximately.
  - `Generator.java`'s real tier-3 weapon-deck bug (`WEP_T3.probs` accidentally clones `WEP_T1`'s
    weights instead of its own table) is corrected here rather than faithfully reproduced - a
    **Divergence (deliberate)** per the fidelity policy, since Java itself won't take the fix. On
    current Java (six tier-1 weights) only the Mace, at tier-3 index 1, is observably affected; the
    five-weight v2.1.4 table additionally stranded the tier-3 Whip past the end of the cloned
    array. See `PORT_COVERAGE.md`'s Generator row for the version-dependent detail.
  - Tengu's fire-throw and shocker abilities run on their real cadence and damage formulas.
  - Armor abilities are the real ones where they exist at all: the King's Crown's own `WEAR` action
    offers the class's real SPD abilities (real names and descriptions, in every offered locale),
    each costing its own real charge out of a meter that regrows at Java's rate and starts at Java's
    50, with its four rank-4 tier-4 talents opening up on Java's own point curve. **Corrected
    2026-09-25 (T45 playable matrix):** all eighteen class abilities - three per class across the
    port's six classes - are offered now; `src/armorAbilities.ts`'s `PORTED_ARMOR_ABILITIES`
    covers every authored class row, and `ratmogrify` sits outside that set by design (the Rat
    King grants it, it is never offered). The rule behind the old "seven abilities" sentence
    still governs anything outside the set: unoffered rather than offered and inert, so a class
    whose ability is missing says nothing has changed instead of handing you a dead button.
    Per-ability residuals stay tracked in their own `PORT_COVERAGE.md` rows.
  - Golems tick their enemy-teleport and wandering self-teleport cooldowns individually and on every
    turn (matching `Golem.act()`), not on a shared/simplified timer.
  - Monster AI generally - this line item is intentionally open-ended rather than a fixed claim;
    track it against section 5 ("Improve monster behavior and loot") as that section closes, and
    replace this bullet with the specific, checkable differences once they're known rather than a
    vague "AI improved".
  Extend this list as more section-5/7 items close, pulling exact wording from the relevant
  `PORT_COVERAGE.md` row rather than re-describing it here from memory.

#### 3. Port every boss level and boss script

Fully closed - moved to `CLOSED.md`. Kept as a numbered heading (rather than removed outright)
because other bullets in this file cross-reference "section 3" by number (the Imp shop's `unseal()`,
the city visuals); renumbering everything below to close the gap
was judged not worth the churn against those existing references.

#### 4. Complete NPCs and quests

Fully closed - moved to `CLOSED.md`. Kept as a numbered heading (rather than removed outright)
because other bullets in this file cross-reference "section 4" by number; renumbering everything
below to close the gap was judged not worth the churn against those existing references.

#### 5. Improve monster behavior and loot

Fully closed - moved to `CLOSED.md`. Kept as a numbered heading (rather than removed outright)
because other bullets in this file cross-reference "section 5" by number; renumbering everything
below to close the gap was judged not worth the churn against those existing references.

#### 6. Complete hero progression

Fully closed - moved to `CLOSED.md`. Kept as a numbered heading (rather than removed outright)
because other bullets in this file cross-reference "section 6" by number; renumbering everything
below to close the gap was judged not worth the churn against those existing references.

#### 7. Replace simplified terrain and status mechanics

Fully closed - moved to `CLOSED.md`. Kept as a numbered heading (rather than removed outright)
because other bullets in this file cross-reference "section 7" by number; renumbering everything
below to close the gap was judged not worth the churn against those existing references.

#### 8. Complete UI and input parity

Fully closed - moved to `CLOSED.md`. Kept as a numbered heading (rather than removed outright)
because other bullets in this file cross-reference "section 8" by number; renumbering everything
below to close the gap was judged not worth the churn against those existing references.

#### 9. Build the Java-vs-TypeScript parity harness

Fully closed - moved to `CLOSED.md`. Kept as a numbered heading (rather than removed outright)
because other bullets in this file cross-reference "section 9" by number; renumbering everything
below to close the gap was judged not worth the churn against those existing references.

#### 10. Close the browser-verification debt

Fully closed - moved to `CLOSED.md`. Kept as a numbered heading (rather than removed outright)
because many bullets elsewhere in this file cross-reference "section 10" by number when noting that
browser verification is still owed for their own item; renumbering everything below to close the gap
was judged not worth the churn against those existing references.

#### 11. Architecture refactor toward the v3 target

Fully closed - moved to `CLOSED.md`. Kept as a numbered heading (rather than removed outright)
because other bullets in this file cross-reference "section 11" by number; renumbering everything
below to close the gap was judged not worth the churn against those existing references.

#### 12. Build and toolchain

Fully closed - moved to `CLOSED.md`. Kept as a numbered heading (rather than removed outright)
because this is the last numbered roadmap section and preserves its section identity in release
notes and cross-references.

#### 13. Post-victory ascent (Amulet climb back to the surface)

**Progress note, 2026-09-24.** The user's stated goal for the project is every hero class
playable from game start through defeating Yog-Dzewa *and* the post-victory ascent back to the
surface, ending in a real win state. Before this pass, `PORT_COVERAGE.md` stated plainly "this
port does not model the post-victory ascent at all" - amulet pickup (`pickupAmulet`,
`npcShopBlacksmith.ts`) instantly ended the run as a win, and `ASCENSION_MOD`
(`src/simulation/combat.ts`) was permanently inert because nothing ever set the flag it gates on.

What this pass landed (see `PORT_COVERAGE.md`'s "Post-victory ascent" row for the full
citation-by-citation account):
- [x] Amulet pickup no longer force-ends the run; it awards the real pickup-time victory badge
      (matching Java's actual `Badges.validateVictory()` timing) and lets the hero keep playing.
- [x] The `AscensionChallenge` per-mob stat table is wired to a real trigger: reaching depth 26's
      entrance with the Amulet shows Java's real ascent confirmation text and, on "yes", the
      table becomes live for the rest of the run (`ascensionChallengeActive` in `dungeonScene.ts`,
      synced into `combat.ts` every `enterLevel()`).
- [x] Walking back onto each floor's entrance tile while carrying the Amulet climbs one floor up
      (`tryAscendStairs`/`beginAscendOneFloor`, `actorTurnsHazards.ts`), all the way from depth 26
      to depth 1. `Dungeon.interfloorTeleportAllowed()`'s Amulet check already existed
      (`returnToPreviousFloor`) and needed no change.
- [x] Reaching depth 1's entrance with the Amulet now triggers the actual win
      (`recordRun`/`showVictoryPanel`/`gameOver`), reusing this port's existing end-of-run UI
      rather than inventing a new one.
- [x] `npx tsc --noEmit` and `npm run build` are clean; `verifySimulation.mjs`'s 295 checks are
      unaffected (confirmed by rerun).
- [x] **Browser-verified live, 2026-09-24.** No MCP browser tool (`claude-in-chrome`,
      `chrome-devtools-mcp`) was reachable in this session either, but the environment's
      pre-installed sandbox Chromium is real and reachable via a scripted `playwright-core`
      client (`npm install playwright-core` into a scratch dir, launched with
      `executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome'`) against a built
      `dist/` served over plain `http://localhost:8000`. Drove a real run: title -> class select
      (Warrior) -> Start via dispatched `PointerEvent`s on the canvas, matching this file's own
      documented pointer-sequence requirement; then via `window.__MWG__.currentScene` gave the
      hero the Amulet and set `depth = 26`. `tryAscendStairs()` opened the real `Ascension`
      confirmation window with Java's exact text; clicking "Continue!" set
      `ascensionChallengeActive = true` and moved to depth 25; 24 more `beginAscendOneFloor()`
      calls walked depth 25 down to depth 1 with no error at any step; one final call fired the
      real win (`gameOver = true`, the actual `Victory!` panel: "You escaped with the Amulet at
      level 1, depth 1!", "Let's call it a day" log line, "New Run" button). Screenshots taken at
      every step confirm the real UI, not just the state flags. The pickup -> confirm -> climb ->
      win chain holds end to end with no dead end or unhandled state.
- [x] **2026-09-24/25: the stack escalation itself is real now**, not just its depth-1 flavor
      line. `AscensionChallenge.onLevelSwitch`/`processEnemyKill`/`act()` (tag `v3.3.8`) are
      ported as `DungeonScene.ascensionStacks`/`ascensionDamageInc`/`ascensionStacksLowered`:
      +2 stacks per non-boss floor climbed (`beginAscendOneFloor`), -1 (-0.5 for
      Ghoul/RipperDemon) per `ASCENSION_MOD`-boosted kill while the challenge is active, floored
      at 0 (`deathSaveRefresh.ts`'s per-kill hook), and real direct hero damage once stacks reach
      8 (`damageInc += (stacks-4)/4`, suppressed on boss floors, wired into the same per-turn
      `applyBuffDamage` pass as Poison/Ooze/Bleeding in `turnLoopAiming.ts`). The full
      `saySwitch()` narrative ladder now picks the highest threshold cleared (damage/slow/haste/
      beckon/plain-descend) using the real generated strings, not just the depth-1 line. Live-
      verified via the same `playwright-core` client as the row above: `spendHeroTurn()` calls at
      stacks=10 on a non-boss floor ticked 1/2 HP damage alternately (`damageInc` accruing 1.5/
      turn) and were silently no-ops on a boss floor; `beginAscendOneFloor()` calls confirmed +2
      stacks per floor; attacking a live depth-1 rat down to 1 HP with stacks=10 and the challenge
      active dropped stacks to 9 and flipped `ascensionStacksLowered` true on the kill.
- [x] **Closed 2026-09-25 (T107)** - every sub-item below is now Ported, explicitly Not ported, or a documented Divergence (details in `PORT_COVERAGE.md`; was "Still not ported at all"):
      `Statistics.highestAscent` tracking - checked for a UI consumer this pass: this port's real
      Rankings screen (confirmed to exist and reachable from the title menu) only stores a run's
      final depth/level/gold (`rankings.ts`), not a separate ascent-progress field, and a
      completed ascent already implies "reached depth 1", so there is nothing for this stat to
      show that isn't already implied by a "won" run record - correctly left not-ported, not
      worth a UI change just to host it. The beckon (>=2 stacks) and haste (>=4) *mechanical* effects are **ported 2026-09-25, T107**
      (trail pull once per hero action; half scheduler cost for idle ENEMY mobs - the seams
      existed after all). The hero-speed-cap (>=6: halved, capped at 1x) stays **Not ported**:
      Java slows the hero actor clock, whose port equivalent is doubling mob turns per hero
      action - a turn-loop architecture change, not a seam edit. Also still
      open: the `Badge.HAPPY_END`/`HAPPY_END_REMAINS`/`PACIFIST_ASCENT` badges (**ported
      2026-09-25, T107** - rows, Java icons/descriptions and `validateHappyEnd()` gates all live;
      `HAPPY_END_REMAINS` stays unfillable until the remains family is modeled), `DemonSpawner`'s reduced-cooldown carve-out past floor 20
      during the climb (**ported 2026-09-25, T107** - `tickDemonSpawner` caps above-20 to 20
      while the challenge runs), and the
      `Ratmogrify.TransmogRat`/`AscensionBuffBlocker` exemptions on the per-mob table itself
      (**ported 2026-09-25, T107** - transmog resolves structurally via the preserved kind,
      blocked holders return 1 through a shared helper fed by a save-persisted flag on
      `RATFORCEMENTS` rats; the kill hook needed nothing).
      `AmuletScene`'s own "Let's call it a day" instant-win shortcut button is also not ported -
      this port always takes the "stay and keep exploring" branch instead and relies on the real
      climb, which is arguably the more interesting choice to keep anyway now that the climb works.

**Close-out 2026-09-25 (T107):** badges (rows, Java icons, `validateHappyEnd` gates), the TransmogRat/BuffBlocker exemptions (structural unwrap + save-persisted flag through a shared helper), the DemonSpawner >20 cap, and the beckon/haste mechanics all ported with pins. Explicitly remaining, by decision rather than oversight: `highestAscent` (no UI consumer - Not ported), the hero-speed-cap (needs doubled mob turns per hero action - Not ported), the AmuletScene instant-win shortcut (documented Not ported - the stay branch is always taken).

**Progress note, 2026-09-25 (all-classes smoke test).** Beyond the ascent loop itself, the
user's goal needs every one of the 6 classes to actually start and play, not just Warrior (the
only one unlocked on a fresh save - `classUnlocked`, `src/badges.ts`). Live-verified with the
same `playwright-core`-against-sandbox-Chromium approach as the ascent check above: a small
script force-unlocks every class in memory for the test session only (`scene.badges.unlocked =
() => true`, no save write) and drives title -> class-select -> Start for each of the 6 grid
slots in a fresh page each time. All 6 (Warrior, Mage, Rogue, Huntress, Duelist, Cleric) reached
a live dungeon scene at depth 1 with zero page errors/console errors and a real, class-specific
starting-kit log line (spot-checked: slot 4 read "Sewers, floor 1. You are a duelist, wielding a
rapier." - confirming this wasn't 6 copies of the same default class). Combined with the
class-by-class ability/boss audit already on record (40+ `MONSTER_ANALYSIS_*` matrices in this
file) finding no crash/soft-lock-shaped gaps, and the ascent loop's own live verification above,
this is the closest this project has verified "every class, start to finish, including the
climb" as a connected whole rather than as separately-audited pieces.

**Progress note, 2026-09-25 (connected-whole run found and fixed a real showstopper bug).**
Every verification of the ascent above - including the 2026-09-24 browser pass - exercised the
climb by hand-injecting the Amulet straight into the bag (`bag.add({id:'amulet',...})`) rather
than picking it up for real. That masked a genuine defect: `pickupAmulet`
(`npcShopBlacksmith.ts`) never actually called `bag.add` for the Amulet, so
`this.bag.find('amulet')` - the exact gate the ascent trigger, the interfloor-teleport block, and
the quickslot's `hasAmulet` all read - was **always false for a real ground pickup**. The ascent
could never have fired for an actual player, in any class, despite every earlier
component-level and state-injected test passing. Found by finally walking the *connected* chain
in one live run rather than its pieces separately: teleport to depth 25, move away from the
entrance to trigger the real Yog spawn (`checkHallsBossSeal`, dormant until then), wake and
`kill()` the genuine 400-HP Yog through the shared death path, advance to depth 26 where the
real vault places the Amulet at `(8,12)`, pick it up through the actual ground-pickup function
(not injected), then run the confirm/climb/win sequence - all via the same `playwright-core`
script driving the sandbox's Chromium. **Fixed** (`pickupAmulet` now calls
`this.bag.add({id:'amulet',quantity:1,identified:true})`) **and re-verified for all 6 classes**,
each in a fresh page: Yog found (hp 400) and killed, vault entered, Amulet genuinely present in
the bag this time, ascent confirmed, climb 25->1, real victory screen - zero page/console errors
on any class. `npx tsc --noEmit` and `npm run build` both clean. See `PORT_COVERAGE.md`'s
"Post-victory ascent" row for the full account. This does not itself constitute playing all 25
floors turn-by-turn for every class (a live, unassisted floor-by-floor clear was not attempted -
that remains a real gap between "the systems connect correctly end to end" and "a human has
actually walked it"), but it closes the gap between "the pieces individually work" and "the
whole chain a real pickup produces actually reaches victory," which is what the earlier passes
had not actually established.

**2026-09-25: the remaining gap above - a live, unassisted floor-by-floor clear - is now closed
for Warrior.** A real per-turn autonomous bot (`takeHeroTurn`/`attack`/`searchForSecrets` called
turn-by-turn, no depth-teleporting, no state injection beyond a god-mode HP/weapon boost so a
bounded turn budget could cover melee combat) played from a fresh character select through all 25
regular floors, real boss fights (Tengu, DM300, the King, Yog-Dzewa with its fist-invulnerability
mechanic all handled for real), Amulet pickup, the depth-26 ascent confirmation, and the climb
back through every floor to depth 1, ending on the real `Victory!` panel ("You escaped with the
Amulet at level 1, depth 1!") with zero page/console errors. This is a test-tooling milestone, not
a code-fix commit: the bugs found and fixed along the way were all in the `playwright-core` bot
script itself (scratchpad, not part of the repo) - a diagonal-movement pathfinder that let the bot
"path" through wall corners real Pixel Dungeon movement forbids, a priority bug that kept
re-selecting the descend stairs over the ascend-entrance while carrying the Amulet, and the fight
routine not accounting for Yog-Dzewa's real fist-shielded invulnerability - not in the game's own
source, which needed no changes to complete this run. See `PORT_COVERAGE.md`'s "Post-victory
ascent" row for the full account.

#### Definition of done

- Every Java gameplay system has an equivalent TypeScript implementation.
- Every intentional deviation is documented in code and in `PORT_COVERAGE.md`.
- Fixed-seed gameplay traces produce equivalent results across both versions.
- `npx tsc --noEmit`, `npm run build`, automated verification, and browser verification pass.

See `PORT_COVERAGE.md` for the current implementation status and known simplifications.

## B1 closed 2026-09-26 (coord T55): the Java-vs-TypeScript parity kit

The slice-by-slice history of B1 is in the backlog progress log above. Close-out: the Java half stopped being uncommitted scratch
in a temp worktree - `tools/parity/` (`node tools/parity/run-parity.mjs`, `npm run parity:java`) exports the oracle from the SPD
checkout, installs the project-authored harness classes and the `TracingRandom` hook by text insertion, runs Gradle offline and
diffs against the TS traces. Result from clean exports: combat 9/9 traces byte-identical (scripts 2-4 x seeds 123456789, 1, 42) and
levelgen 28/28 deterministic floors trace-identical. Findings: (1) Java rounds every roll factor to float32, the port did one
float64 product (fixed in `combat.ts`, two razor-edge draw pairs pinned in `verifyCombat.mjs`); (2) the harness's mob was
unaware (`enemySeen` false), which zeroes `Mob.defenseSkill` - two of the nine traces only matched by luck before. The open
extension work (loot/quests/boss/save-load traces, visual comparison, classification) is B3-B5 in `BACKLOG.md`.

## B4 closed 2026-09-26 (coord T58): screenshot and animation-timing comparisons

Close-out: the sprite-clips table stopped being a frozen hand artifact. `tools/extract-sprite-animations.py` now reads every `*Sprite.java` at tag `v3.3.8` via `git show`, resolves offsets/aliases/variants, and regenerates `src/generated/spriteAnimations.ts` (70 keys, every pre-existing clip byte-identical). Forensics with per-cell pixel diffs proved the packed `gnoll.png`/`crab.png` sheets already hold the real trickster/great-crab art (pixel-identical), so only the missing exile/hermit rows were appended grid-aligned; exiles/hermits/DM201/crystal mimics animate with their own art for the first time, and ranged attacks play Java `zap` clips through `playMonsterZap` (DM100/shaman/warlock/necro, elementals, eye, DM200 vent, fists, sapper/geomancer/wisp). `npm run test:visual` pins 74 values; `tools/captureVisualBaseline.mjs` + `tools/compareScreenshots.mjs` hold a seeded title/select/spawn baseline in `tools/parity/screenshots/`; the 332-row Java-vs-port clip comparison is `tools/parity/sprite-clip-measurements.csv` (282 MATCH, 50 documented exclusions, zero mismatches). Live-verified in Chrome: title/select/spawn screenshots read correct with no console errors, and a 10-mob lineup (`tools/scratch/b4-visual-lv.mjs`) shows distinct art per variant with zap playing on the zap classes. Residuals for B5: hero `operate`/`read` clips exist but are never played; trickster `cast` is an attack clone (pixel-identical either way); spectral `charging` has no port charge state; rat-king holiday variants have no port system; hero run speed does not rescale the run clip (`run.delay = 1f / speed / RUN_FRAMERATE`); zap does not face the target; pixel comparison against Java rendering stays manual (no headless Java renderer here).

## B5 closed 2026-09-26 (coord T59): classification of every remaining harness difference

Inputs classified: B1 combat 9/9 + levelgen 28/28 (re-run clean this pass: combat 10/10 gates, levelgen 3/3 gates on seeds 123456789/1/42/999999999999), B4's 332-row clip CSV, and the new mobdata stage (55 mobs, 440 field checks). B3 is still open, so no loot/quest/boss/save traces exist - their diffs go to a follow-up classification when B3 lands; nothing below blocks on them.

No remaining difference: combat traces identical (B1's float32-rounding and unaware-mob findings were fixed - implemented Java behavior); levelgen 28/28 identical, so the two 2026-09-25 audit leads (24-cell diff seed 123456789/depth 7, 4-vs-3 traps seed 42/depth 8) do not reproduce on the current oracle and are superseded as stale-oracle leads with no port change; the two earlier oracle-skew classifications stand.

Mobdata 12 mismatches, root-caused one by one (re-run after the fixes: 8 left, all accepted/by-design). Implemented Java behavior via dedicated kill blocks - the harness compares the intentionally-empty generic field, so these are `mobdata-known.json` candidates for the mobdata owner (entries below): warlock 0.5 potion + scorpio 0.5 potion + succubus 0.33 scroll + armoredBrute 1.0 armor (`deathSaveRefresh.ts` warlock/scorpio/succubus/brute blocks, `bruteLootArmor` in `items/generator.ts`). No gameplay difference, accepted: gnollGuard 0.1 spear (maxLvl -2 zeroes loot on both sides - Java's `lvl > maxLvl+2` gate and this port's, documented in the GNOLL roster row); demonSpawner damage [1,1]/[0,0] (dead data, accuracy 0 both sides, never attacks); pylon damage [1,1]/[0,0] (dead - the real offense is the inline 10-20 Electricity zap, never `damageRoll()`); pylon EXP 1/0 (dead - maxLvl -2 zeroes experience on both sides). Fixed in this pass (implemented Java behavior): necromancer + spectralNecromancer melee was 10-acc 2-10 and is now 0 / 1-1 (`monsters.mwl`) - neither Java class sets melee stats (`Char.attackSkill()` base returns 0, `Char.damageRoll()` base returns 1, tag `v3.3.8`; spectral extends necromancer with no overrides), and adjacent port necros used to hit for real damage where Java always misses for 1.

Not-ported 10, all previously recorded, no harness action: DwarfKing/YogDzewa are stage name-mapping gaps (the port's ids are `king`/`yog`) - reported to the mobdata owner; FungalSentry/FungalCore (R014/R053, matrix 37), FungalSpinner + GoldenMimic/EbonyMimic (matrix 38), TormentedSpirit (wraith row), VaultMob/VaultRat (unported developer test area, per the regeneration row) stay acknowledged Not-ported. Statue/ArmoredStatue NPEs are a harness limitation (headless weaponless instantiation); the port's `items/statueWeapons.ts` flow is modeled - accepted.

B4 CSV 50 exclusions: 31 implemented via authored tables or bypass (crystalClips 14, gnollClips base 9 + statue 4, phantom clip-less 4) and 19 acknowledged Not-ported (no-art 10 + MINIBOSS 5, tormented 4). B4's 7 residuals, classified: hero operate/read unplayed (accepted presentation gap, no gameplay effect); trickster cast as attack clone (no observable difference, pixel-identical); spectral charging state (presentation-only - summon timing runs the shared necro flow); rat-king holiday variants (accepted - no holiday system); hero run speed not rescaling the run clip (accepted visual simplification); zap not facing the target (accepted presentation simplification); manual Java-render pixels (method limitation, no headless renderer exists here).

Audit finds filed as B3 inputs, not fixed here: spectralNecromancer's guaranteed RemoveCurse scroll (`rollToDropLoot` override, tag `v3.3.8`) has no port kill block. Necromancer's NECRO_HP LimitedDrops scaling rides the generic `limitedDropDecay` table (linear 6), like the warlock counter the warlock block keeps manually.

Known.json proposal for the mobdata owner (8 accepted/by-design entries): warlock/scorpio/succubus/armoredBrute lootChance (dedicated kill blocks, generic field intentionally empty), gnollGuard lootChance 0.1 (dead field, maxLvl -2 both sides), demonSpawner damage [1,1] (dead data, accuracy 0), pylon damage [1,1] (dead, inline zap) + pylon EXP 1 (dead, maxLvl -2).

## Closed open-coverage items (moved from ROADMAP.md)

Register items extracted from PORT_COVERAGE on 2026-09-26 and closed since; the evidence is a row in `coverage/`.

- [x] **R057** _(Shaman.random() subtype and Shaman.zap() debuff)_ **Closed 2026-09-28 (T177, f931142b; stale archive corrected by T160 on 2026-10-09):** red/blue/purple frames, matching bolt colours, ZAP and landed-proc DEBUFF cues are implemented in monsterSpawn/coreSpawnTiles/monsterAi. Colour persists through save/load. TypeScript, simulation, build and live verification were recorded by T177; the dot-particle bolt approximation is documented in the Shaman row of coverage/rows-monsters-bosses-and-combat.md.
- [x] **R018** _(Mage `WarpBeacon` (`actors/hero/abilities/mage/WarpBeacon.java`, tag `v3.3.8`))_ Stale register item: this ability was already ported on 2026-09-16; its coverage row was lost during the register lift and has now been restored in `coverage/rows-hero-and-armor-abilities.md`.
- [x] **R019** _(GnollExile/HermitCrab alt-table swap mobs (Gnoll.java/Crab.java, tag v3.3.8))_ The prior gap description was stale: GnollExile's passive behavior, two-cell reach and extra loot, HermitCrab's variant loot, and the 1/50 alternate swap are ported. The port uses Java's baseline multiplier 1 because it has no trinket system; its remaining GnollExile state reductions are recorded in `coverage/rows-monsters-bosses-and-combat.md`.
- [x] **R082** _(Decide the fate of the other missing recipes with a coverage row each)_ **Documented 2026-09-29:** `coverage/rows-items-consumables-and-crafting.md` now has separate Not ported rows for ArcaneResin, LiquidMetal, UnstableBrew, UnstableSpell, AquaBrew; Blandfruit CookFruit was later ported under R008 (2026-10-01), each of the seven remaining elixirs, TrinketCatalyst, Trinket.UpgradeTrinket, and the eleven missing potion and scroll exotic mappings, with source citations and Java inputs, outputs and costs.
- [x] **R094** _(Documentation: wrong challenge claims)_ **Resolved 2026-09-29:** corrected R052 to state that Barren Land blocks Dewdrops while the bonus-drop path still lacks the filter; removed the obsolete `no_healing` catalyst reroll claim and unused challenge import; clarified that the coverage row highlights 18 boss-only effects while the combined Stronger Bosses/Badder bosses matrix audits 48 sites, and scoped Darkness to the visibility-radius effect with missing floor torch and Prismatic Light effects linked to R088. `src/ui/settingsWindow.ts` already accurately states that Java's editable entry is on hero select and this port's menu entry appears only for an already-selected challenge, so no edit was needed there. The challenge matrix's remaining `_desc` leads are research questions, not claims tracked by this correction item.
- [x] **R095** _(ConnectionRoom chances for depths 11+)_ **Fixed 2026-09-29:** `connectionRoomChanceRows` stopped at depth 10 and `createConnectionRoom()` fell back to the depth-1 Sewers row, so Caves/City/Halls rolled Sewers odds. Added Java's exact anchor rows 11 (`12,0,0,5,5,3`), 16 (`0,0,18,3,3,1`), 21 (`20,0,0,0,0,0`, Java's `chances[21] = chances[5]`) and 22 (`15,4,0,2,3,2`) (`ConnectionRoom.java`, tag `v3.3.8`) with nearest-row-at-or-below lookup; rows 1-10 were already byte-exact. Fixture-safe (`levelgenParity` walks depths 1-9). Audit: `garbage/MONSTER_ANALYSIS_LEVELGEN_ROOMS_GENERATOR.md` (forty-eighth matrix); coverage in `coverage/rows-terrain-traps-and-levelgen.md`.
- [x] **R086** _(Challenge run setup: no way to enable a challenge)_ **Closed 2026-09-29:** the hero-select screen has a challenges button (top-right; the `challenges_nowin` text until `VICTORY` is unlocked, else the editable `WndChallenges` with rows in `Challenges.NAME_IDS` order and the description shown on hover/tap in place of Java's per-row info button, and a count of the selected challenges beside it); starting a run drops the setup selection without `VICTORY` and snapshots it into the run (`beginChallengeRun`), the snapshot is saved as `challengeIds` and restored on load (`restoreRunChallenges`), and the game menu and a HUD count icon open the same window read-only. One mechanism (`src/challenges.ts`): the run's `active` set over the setup `selected` set. The two overlapping partial implementations of R086 (main's `beginRunChallenges`/`SaveShape.challenges` and the challenges branch's) were merged into it. Coverage row: run-setup row in `coverage/rows-hero-and-armor-abilities.md`; live-checked at the hero-select window and the HUD icon (`tools/scratch/challenges-livecheck.mjs`, `tools/scratch/merge-heroselect-check.mjs`).
- [x] **R087** _(Barren land: dew, generated plants, regrowth and cursed plants)_ **Closed 2026-09-29:** `Challenges.isItemBlocked()` swallows Dewdrops at the shared `spawnGroundItem()` seam (rolls still spent), `Level.plant()`'s terrain-then-return behaviour covers adopted floor plants, the Regrowth wand and bomb (`plantChallenge.ts`, `regrowthBomb.ts`), and the cursed-wand uncommon tier re-rolls past `RandomPlant`; the Warden effects and root seeds are deliberately not gated (Java plants them through `seed.couch`). Coverage rows: the Dewdrop sentence of the `Challenges.java` row and the `Level.plant()` row in `coverage/rows-hero-and-armor-abilities.md`.
- [x] **R089** _(Faith is my armor: Earth guardian defense)_ **Closed 2026-09-29:** the guardian's armor range is `[lvl, 2+lvl]` under the challenge (`earthGuardianArmorRange`, `items/wands.ts`); the wand's `upgradeStat3` line and the guardian description text are Not ported (this port prints neither for any wand), documented in the `EarthGuardian.drRoll()` row of `coverage/rows-hero-and-armor-abilities.md`.
- [x] **R090** _(Swarm intelligence: wandering notice)_ **Closed 2026-09-29:** both `Mob.Sleeping.awaken` and `Mob.Wandering.noticeEnemy` beckon nearby non-paralysed mobs within 8 (`beckonSwarmIntelligence` over the pure `swarmBeckon`); its HUNTING/WANDERING approximation is documented in the `SWARM_INTELLIGENCE` row of `coverage/rows-hero-and-armor-abilities.md`. Browser visual verification of a live beckon remains a nice-to-have.
- [x] **R093** _(Challenge meta: score multiplier, CHAMPION badges, records)_ **Closed 2026-09-29:** the score is scaled by `1.25^n` rounded to 0.05 (`challengeScoreMultiplier`), the ranking record stores Java's int mask (`challengeMask`) and the rankings window lists the names, and `CHAMPION_1/2/3` unlock once, at the Amulet pickup, for 1/3/6+ active challenges (`awardChampionBadges`, one `champion_N` row each in `badges.mwl`, SPD's own translated descriptions). `Bones.java:199` (challenged runs neither leave nor take bones) is Not ported and recorded in the run-setup row of `coverage/rows-hero-and-armor-abilities.md`.

## B8 closed 2026-09-29 (T62)

Every family named in the section below is matrixed (55 matrices under `garbage/`); the three code residuals it listed are now open items `ROADMAP.md` R100 (sticky filter), R101 (FishingSpear Piranha guarantee) and R102 (`pickupDelay()`), and the FUNGI actors are already `ROADMAP.md` R014. Section as it stood when closed:

## B8. Analysis matrices for the remaining families

- [x] Continue producing the section 22A/22B analysis matrix for the remaining monster/item/buff families before migrating
  each one's code, per SPD-ADR-010. 55 matrices now exist (all inventoried families below are covered; see the T62 progress note).
  - **Progress 2026-09-29, remaining families all matrixed (T62):** `garbage/MONSTER_ANALYSIS_TALENT_RULES.md` (`Talent.java`, all 160 enum entries vs the offered/hooked port ids), `garbage/MONSTER_ANALYSIS_CLASSES.md` (hero kits), `garbage/MONSTER_ANALYSIS_SPELLS_ALCHEMICAL.md` (all 14 `items/spells/*.java`, no port CAST path), `garbage/MONSTER_ANALYSIS_LEVELGEN_ROOMS_GENERATOR.md` plus `garbage/MONSTER_ANALYSIS_DUNGEON_ROSTERS.md` (room/level generation), `garbage/MONSTER_ANALYSIS_BUFF_RULES_NON_DOT.md`, and `garbage/MONSTER_ANALYSIS_ARTIFACTS_TWO.md`. New findings from these matrices belong in `ROADMAP.md` as R items for their holders; the box itself is ready for the T62 owner to close (move to `CLOSED.md`).
  - **Progress 2026-09-29, forty-sixth and forty-seventh matrices:** `garbage/MONSTER_ANALYSIS_ALCHEMY_RECIPES.md` (55 rows: 20 match, 8 differ, 27 missing; the
    Alchemist's Toolkit helpers have no caller, the identified-ingredient gate is absent, `SeedToPotion`'s random branch is uniform, and v3.3.8 ships
    `ElixirOfFeatherFall`, not a spell) and `garbage/MONSTER_ANALYSIS_CHALLENGES_MODES.md` (108 rows: 73 match, 8 differ, 21 missing, 6 unverified; no way to
    enable a challenge, Barren land/Into darkness only partly done, no score multiplier or CHAMPION badges) - findings registered as `ROADMAP.md` R076-R094.
    Still to do: nothing from that list - all of it is matrixed (see the T62 note above); left are the residuals paragraph below and any new R items the latest matrices yield.
  - **Progress 2026-09-26, forty-fifth matrix:** `garbage/MONSTER_ANALYSIS_MOB_LOOT.md` walks all 31 `monsterLoot` rows
    plus the seven drops the port keeps outside the table against tag `v3.3.8`'s `loot`/`lootChance` fields and
    `createLoot()` overrides: every chance matches Java's literal, and the two rows that do not reproduce Java's
    behaviour (`gnollTrickster`'s `Category.MISSILE` drop and the Evil Eye's 2/1/1 dew-seed-stone roll) are registered
    as `ROADMAP.md` R073.
  - Remaining families (inventoried 2026-09-25): `talent-rules`, `challenges`, `classes` (hero kits), `alchemy`
    recipes, room and level generation (`room-rules`, `generator-decks`/`generator-tables`, `dungeon-rules`),
    the non-DoT half of `buff-rules`, a second artifacts matrix (only `ARTIFACTS_ONE` exists), and the generic
    Spell/alchemy-result spells.
  - Residuals recorded open by earlier matrices: the stick/drop split in `turnLoopAiming.ts` has no `sticky` filter (stone,
    club, hammer and force cube stick where Java drops them, and Warriors always drop); `FishingSpear.proc()`'s Piranha
    `HP/2` guarantee has no hook; `pickupDelay()` is not modelled. The two FUNGI actors are what the Blacksmith mine-roster
    pin still leaves unported.
- [x] **R032** _(Ring effects (items/rings/RingOf*.java, 12 real types))_ **Implemented 2026-09-29:** RingOfElements now scales the represented hero buff durations at the shared `addBuff`/`reigniteBuff` boundary, including the direct Chill/Frost/Paralysis and Corrosion paths; RingOfWealth's separate bonus-drop tracker remains under R052. The coverage row records the turns-left model and ungeneralized creature/status resistances.
- [x] **R033** _(Ring effects (items/rings/RingOf*.java, 12 real types))_ **Not ported (unreachable):** Java's no-weapon `RingOfForce.damageRoll()` override needs `belongings.attackingWeapon() == null`; the port always retains its class starting weapon and has no empty-handed equipment state. Monk unarmed abilities use their own damage range and suppress Force's armed bonus, matching Java's `UnarmedAbilityTracker`.
- [x] **R076** _(Wire the Alchemist's Toolkit into the alchemy pot)_ **Implemented and browser-verified 2026-09-29:** in a toolkit (`AC_BREW`) session, recipe availability and picker title use carried energy plus Toolkit charge, and every brew spends Toolkit charge first and then carried energy, arming EnhancedRings through the Java `Talent.onArtifactUsed` hook (a physical pot never touches the carried charge, matching Java's assigned-toolkit only `AlchemyScene`; the flow context carries the `viaToolkit` flag for this). The picker exposes AC_ENERGIZE when carried energy, curse/AntiMagic state and level cap permit it, spending 6 energy per level. Verified by item-flow assertions, TypeScript and build. Firefox live-verified 2026-09-29 for the session gate and brew loop (repair): a physical pot shows `[0]` and hides the stew with a 3-charge toolkit carried, the `AC_BREW` window shows `[3]` with the stew row, and tapping it brews (charge 3->2, energy 0->0, "You craft stewed meat."), no console errors. AC_ENERGIZE was also browser-verified in Chrome 2026-09-29: the picker showed `[15]` and an `ÉNERGIE` row with 13 carried energy and charge 2; selecting it raised level 0→2, spent energy 13→1 and kept charge 2, with no console errors.
- [x] **R042** _(DriedRose/DriedRose.GhostHero/DriedRose.Petal (`items/artifacts/DriedRose.java` + `levels/RegularLevel.java`, tag v3.3.8))_ **Closed 2026-09-29:** `AC_OUTFIT` now equips eligible backpack weapons/armor and uses their GhostHero stats/procs; Rose-owned gear, the active ghost, defend order, and first-summon state survive save/load. The real outfit flow and weapon/armor combat were verified in Chrome. Petal cells now use Java's `RegularLevel.randomDropCell()` room, terrain, heap, mob, room-specific, and destructive-trap rules. The unlabeled generic fallback treats its first rectangle as entrance and the rest as standard-room stand-ins; see the documented simplification and live checks in `coverage/rows-hero-and-armor-abilities.md`.
- [x] **R043** _(ArtifactRecharge (`actors/buffs/ArtifactRecharge.java`, tag v3.3.8))_ **Closed 2026-09-30:** `WildEnergy` charges every modeled wand pool, applies the per-artifact `charge()` overrides immediately and over the eight-turn timer, and exposes the timer through the green RECHARGING status icon, countdown, fade and description. The unequipped Cloak applies Java's `0.75*pointsInTalent(LIGHT_CLOAK)/3` scale using the first artifact in Generator order shown in the inventory slot. Simplified: the slot's artifact is deterministic and cannot yet be changed by the player. Headless rate/guard/banking checks pass; isolated-Chrome verification exercised the equipped and unequipped Cloak rates and the status description, with no console errors. See `coverage/rows-items-equipment-and-artifacts.md`.
- [x] **R044** _(TalismanOfForesight/TalismanOfForesight.Foresight (`items/artifacts/TalismanOfForesight.java`, tag v3.3.8))_ **Closed 2026-09-30:** each hostile target in the scry cone now runs `Artifact.artifactProc`: Priest consumes Illuminated for 5 + hero level damage; non-Cleric Searing Light applies Illuminated and a 20-turn cooldown; non-Cleric Sunray rolls its 3/20 or 5/20 chance to blind for 4 turns. Pure proc eligibility/chance assertions, item-flow hook checks, TypeScript/build, and a live Chrome production-context check passed. See `coverage/rows-items-equipment-and-artifacts.md`.
- [x] **R046** _(AlchemistsToolkit/AlchemistsToolkit.kitEnergy, tag v3.3.8)_ **Implemented 2026-09-30:** `warmUpDelay` starts at 101 when the Toolkit first enters the carried bag, changes 101→100 on the first hero actor tick, then falls by `100/(10-level)^2` each eligible tick; cursed and Magic Immune states freeze it, and level 10 clears it. Brewing is refused while warming, the inventory description reports readiness, and the timer round-trips through the bag source side channel. Deliberate simplification: Java resets the delay on equip and advances only while equipped; this port has no selectable artifact slot, so it starts on pickup and continues while carried. AC_ENERGIZE still spends the maximum affordable levels rather than offering Java’s one/all choice. The generic `Artifact.charge()` caller is now documented under R043. See the Toolkit row in `coverage/rows-items-equipment-and-artifacts.md`.
- [x] **R047** _(LloydsBeacon passive recharge gate and use window, `items/artifacts/LloydsBeacon.java`, tag `v3.3.8`)_ **Closed 2026-09-30:** passive charge accumulation is gated by `Regeneration.regenOn()` and curse, with no Magic Immune check, matching `beaconRecharge.act()`; the actor-turn caller passes the current regeneration gate. Simplified: the action choices reuse the shared item picker instead of Java's `WndUseItem` item-info/journal window. The exact actions and gates are documented in the Lloyd's Beacon coverage row.
- [x] **R048** _(MasterThievesArmband.Thievery, `items/artifacts/MasterThievesArmband.java`, tag `v3.3.8`)_ **Simplified 2026-09-30:** Java applies the loot roll, victim mark, debuffs, charge cost, and leveling inside the hero sprite attack callback; this port applies the same confirmed-target transaction immediately because its targeting flow has no post-attack callback. The only remaining difference is swing-animation timing. See the Armband row in `coverage/rows-items-equipment-and-artifacts.md`.
- [x] **R101** _(`FishingSpear.proc()` against Piranhas, tag `v3.3.8`)_ **Closed 2026-09-30:** the Fishing Spear floor now runs after `drRoll()` and attacker procs, at Java's `Hero.attackProc()` boundary before `enemy.damage()`. Both Piranha types use the target's current HP; the damage-range minimum no longer changes before armor. Simulation assertions cover the floor, non-proc cases, and production wiring. See `coverage/rows-items-equipment-and-artifacts.md`.
- [x] **R104** _(`DwarfKing.damage()` weapon source, tag `v3.3.8`)_ **Closed 2026-09-30:** the Dwarf King challenge now changes only on a landed hero weapon hit: armed melee, thrown weapons and Spirit Bow shots disqualify; empty-hand hits without RingOfForce preserve it. Misses do not disqualify, and this weapon-source rule does not apply to the other bosses. The port uses its equipped RingOfForce record as a proxy for Java's active Force buff because it has no Force-buff instance. Ten targeted assertions, TypeScript, build and live Chrome combat checks passed. See `coverage/rows-monsters-bosses-and-combat.md`.
- [x] **R103** _(Spirit bow skips `Char.attack()`'s pre-DR steps)_ **Closed 2026-09-30:** bow shots now apply AuraOfProtection and Earthroot before armor, reveal hidden Mimics on landed hits without the melee bump/counterattack, and set a hostile mob's hunt target to the shooter. MirrorImage fade and target damage behavior remain in the shared character-damage dispatch. Live Chrome verification confirmed the Earthroot pool and `lastSeen` changes; screenshot inspected, no console errors. Wider attacker/defender damage modifiers are tracked by R105. See `coverage/rows-monsters-bosses-and-combat.md`.
- [x] **R006** _(FrostTrap / WarpingTrap / GrippingTrap / RockfallTrap / PitfallTrap.activate())_ **Closed 2026-09-30:** the trap fixes and destination `Level.occupyCell()` dispatch are implemented. Live Chrome exercised the shared destination hook with an Alarm trap and confirmed the destination cell was pressed/spent; screenshot inspected, no console errors. Java occupancy effects that the port's floor model cannot yet express remain explicitly open as R106. See `coverage/rows-terrain-traps-and-levelgen.md`.
# R096. Laboratory-room gate

- [x] **R096** _(Laboratory-room gate (`Dungeon.labRoomNeeded()`, tag v3.3.8))_ **Divergence (deliberate):** the port retains the seed-derived gate to avoid adding a level-stream RNG draw and shifting established seeded layouts. Java instead allows one lab per region, always on the set's fourth floor and 50/50 on its third, with a `LAB_ROOM` counter. The implementation comment and the region-room coverage row record the behavior difference and reason.

# R107. Region music rotation and finales

- [x] **R107** _(Java region-music rotation, tense override and boss finales)_ **Simplified (2026-09-30):** normal regions bundle the v3.3.8 tracks and use each region's weighted six-entry playlist, with tense, finale and boss transitions. Java re-filters the completed playlist; the port samples and caches one queue per region because MWG loops its supplied list. The behavior and limitation are recorded in `coverage/rows-ui-visual-audio-and-i18n.md`.

# R111. Burning extinguishes Chill

- [x] **R111** _(`Burning` never extinguishes `Chill`)_ **Closed 2026-09-30:** fresh Burning application and each damage tick remove Chill as Java's `Burning.attachTo()`/`act()` do (`Burning.java:86,100`, tag `v3.3.8`). See the row in `coverage/rows-monsters-bosses-and-combat.md`.

# R097. Standard room roster and weights

- [x] **R097** _(`StandardRoom` chances/weights (`StandardRoom.java`, tag `v3.3.8`))_ **Simplified (2026-09-30):** row bands and the misc tail match Java, but weights remain rescaled and nine Java room classes have no port column. The seeded layouts are intentionally preserved because the values feed the level stream and parity fixtures pin current layouts. The coverage row and audit `garbage/MONSTER_ANALYSIS_LEVELGEN_ROOMS_GENERATOR.md` record the full reduction.

# R021. Ascension challenge hero speed

- [x] **R021** _(Ascension challenge hero speed cap at 6+ stacks)_ **Simplified (2026-09-30):** `spendHeroTurn()` doubles inverse action cost with a 1x speed cap. Java interleaves independently scheduled actors; this port groups hero effect ticks before scheduled mob turns, so effect order can differ within the longer action. See `coverage/rows-hero-and-armor-abilities.md`.

# R035. Potion of Frost

- [x] **R035** _(`PotionOfFrost` chill and freeze effect)_ **Closed 2026-09-30 (stale roadmap item):** the potion already clears fire, freezes heaps, and applies Chill/Frost immobilization to affected targets; live verification is recorded in `coverage/rows-items-consumables-and-crafting.md`. Persistent freezing terrain remains separately tracked by R038.

# R020. Post-victory ascent

- [x] **R020** _(Post-victory ascent through the surface win)_ **Simplified (2026-09-30):** Amulet pickup, the immediate-win/continue choice, floor-by-floor ascent, surface win, saved `highestAscent`, rankings, badges, stack escalation, and enemy beckon/haste are implemented and documented in `coverage/rows-terrain-traps-and-levelgen.md`. The presentation uses a shared choice window rather than Java's illustrated scene; hero-speed scheduler ordering is recorded separately under R021. The remains badge remains open because its item family is absent.

# R027. DeathMark dead-branch audit

- [x] **R027** _(Combat rolls/damage/status/turn-timing verification)_ **Closed 2026-09-30 (stale residual):** the only listed behavior, `DeathMark.processFearTheReaper`, runs in Java's dead-but-still-alive post-zero-HP branch, which is unreachable in the port's death model. The correction is recorded in the DeathMark coverage row.

# R050. Ethereal Chains residuals

- [x] **R050** _(`EtherealChains.chainsRecharge` and `Talent.onArtifactUsed` residuals)_ **Simplified (2026-09-30):** Chains' live artifact mechanics are implemented; the absent Divine Sense/Cleanse talent hooks and instant-pull presentation reduction are explicitly recorded in `coverage/rows-items-equipment-and-artifacts.md`. The talent systems remain tracked in R028/R029.

# R031. Warrior seal glyph transfer

- [x] **R031** _(Armor.doEquip() seal transfer with BrokenSeal glyph, tag v3.3.8)_ **Ported (2026-10-01):** reforge preserves an attached glyph on the dropped BrokenSeal; using a curse-glyph seal on cursed armor is allowed and inscribes it; the outgoing seal glyph gates Warrior transfer to cursed armor. Typecheck, build and item workflow suite pass; the new reforge/use/transfer paths were live-verified in Chrome on the built game with no console errors. The distinct Runic Transference glyph-choice flow remains outside this item. See `coverage/rows-items-equipment-and-artifacts.md`.

# R053. Stone of Aggression miniboss properties

- [x] **R053** _(StoneOfAggression duration and boss/miniboss damage rules)_ **Closed 2026-10-01 (stale residual):** the port already applies `MINIBOSS` to every live Java member it spawns. The only omitted class, FungalSentry, is created only under `Blacksmith.Quest.FUNGI`; Java explicitly says that quest is unimplemented and `Quest.spawn()` chooses only types 1-2 (`Blacksmith.java:205,361`, `MineLargeRoom.java:183-204`, tag `v3.3.8`). The coverage row now states that there is no live StoneOfAggression gap.

# R014. Blacksmith fungi branch residual

- [x] **R014** _(Blacksmith mine actors FungalCore/FungalSentry)_ **Closed 2026-10-01 (stale residual):** the missing fungi actors appear only in `Blacksmith.Quest.FUNGI` room branches; Java labels that quest unimplemented and its spawn roll selects only CRYSTAL/GNOLL (`Blacksmith.java:205,361`, `MineGiantRoom.java:139`, `MineLargeRoom.java:202`, tag `v3.3.8`). The bat-blood alternative is pre-v2.2 behavior and remains only as a save-compatibility path; new v3.3.8-target runs do not roll it. The coverage and extraction note now distinguish those facts.

# R111. Burning extinguishes Chill

- [x] **R111** _(`Burning` never extinguishes `Chill`)_ **Closed 2026-10-01:** fresh Burning creation through both `addBuff()` and environmental-fire `reigniteBuff()`, plus each damage tick, removes Chill as Java's `Burning.attachTo()`/`act()` do (`Burning.java:86,100`, tag `v3.3.8`). Focused assertions cover all three entry paths; the real fire-spread flow was verified in the built browser. See `coverage/rows-monsters-bosses-and-combat.md`.

# R061. CursedWand.cursedZap() wandProc talent tail

- [x] **R061** _(CursedWand.cursedZap() (items/wands/CursedWand.java, tag v3.3.8))_ **Partial, 2026-09-30:** Java proc-eligible Common/Uncommon/Rare effects applied only the Mage Arcane Vision hook, through the port's all-mobs Mind Vision stand-in. **Closed 2026-10-01:** every proc-eligible effect at its own `tryForWandProc` call site now runs Java's whole `Wand.wandProc(target, origin.buffedLvl(), 1)` tail (`CursedWand.java:135-138`, `Wand.java:210-245`, tag v3.3.8): Arcane Vision marks the victim per target on the ordinary-zap path's `awareCreatures` map (Java's target-ID `CharAwareness`, same `5 + 5*rank` duration), Warlock SoulMark rolls at Java's fixed `chargesUsed = 1` with `SoulMark.DURATION + wandLevel`, and the shared Priest-detonate/Searing-Light/Sunray-blind plan (`talismanArtifactProcPlan`) runs at Java's `hero.lvl + 5`. Java's own guard (`target != null && target != Dungeon.hero && origin instanceof Wand`) is the null/hero test, with the port's stated corpse gate alongside it; the level is the origin wand's stored level (Java's `buffedLvl()` only subtracts Degrade, which this port never applies to wands). The 14 port call sites are exactly Java's own `tryForWandProc` callers - the ten effects without one (RandomWand, SelfOoze, Levitate, Alarm, SheepPolymorph, CurseEquipment, InterFloorTeleport, SummonMonsters, MassInvuln, Petrify) are effects Java gives none either, and no VeryRare effect carries the proc in either tree (`CursedWand.java` class map, tag `v3.3.8`). Nine new assertions in `tools/verifyCursedWandTier.mjs` pin the tail, the guard, the per-target mark and the call-site count. See `coverage/rows-items-equipment-and-artifacts.md`.
- [x] **R017** _(Genuinely not applicable, not merely unguarded - the ScrollOfPsionicBlast magicImmune guard (notes-04-core-combat))_ Closed 2026-10-01 as a non-gap: the harvest misread notes-04's "Genuinely not applicable, not merely unguarded" declaration as an open residual - the guard was never missing because the port has no `ScrollOfPsionicBlast` at all (only the `alchemy.ts` exotic-counterpart label), and the exotic-scroll recipes are decided Not ported (rows-items-consumables-and-crafting R082, 2026-09-29), so no guard target can arise within decided scope. History: harvested into ROADMAP with its sentence cut mid-clause, leaving notes-04 reading "not (open residual ...) scroll)"; that row is repaired to the full sentence in the same commit.
- [x] **R023** _(Key.depth/isSimilar() and heap/door presentation (tag v3.3.8): every key only counts toward the depth it was found on)_ **Closed 2026-10-01:** both halves ported. WornKey half: the Goo-floor sealed exit unseals through `bumpLockedExit` (a depth-matched `wornKey` is consumed, the paint becomes `UNLOCKED_EXIT` 22 with the stairs anchor moved onto it; without the key the bump refuses like a locked door), pinned in `test:simulation`. SkeletonKey half: the artifact is ported whole (`src/items/skeletonKey.ts` - charge/exp arithmetic, recharge curve, the full INSERT targeter tree including the LOCKED_EXIT refusal, the door-lock push-aside, the wall shape, and the KeyReplacementTracker excess rule), pinned in `test:skeletonkey`.
- [x] **R004** _(CurseInfusion.onItemSelected() / InventorySpell.usableOnItem())_ Corrected 2026-10-01: the old "neither exists as a port item" is false - `magesstaff` is the Mage's starter `weaponReward` (with the `imbueStaff`/`imbueStaffLevel` embed) and `spiritBow` enters the Huntress's bag at `coreSpawnTiles.ts:311`, and both pass `usableForCurseInfusion`, so Java's target set is covered. **Closed 2026-10-01 (a) and (b), pinned in `test:curseinfusion`:** `isUpgradableItem` refuses `spiritBow` while `usableForCurseInfusion` re-admits exactly that id through the explicit clause (Java's own shape); a cursed staff (`sourceClass: 'MagesStaff'`) runs the `updateWand(true)` charge half through `infuseStaffCharges`/`staffCurseChargePool` (+1 max capped 10, +1 current, regen progress preserved; level sync a shared-`weaponLevel` no-op; shared-pool divergences stated in code and coverage). **(c), corrected 2026-10-01, pinned in `test:curseinfusion` and `test:items`:** Java's picker never offers a ring (`Ring extends KindofMisc`, `Ring.java` 50, so the `RingOfMight`/`updateHT` branch of `onItemSelected` is dead code in Java) - but this port models rings as equipable, so the same formula admits them here instead of re-pointing the lattice. The `updateHT` leg stays not ported: cursing alters no level or bonus, so the re-sync changes no number (stated at the call site). **Closed 2026-10-01 (c-level), pinned in `test:curseinfusion` and `test:items`:** the flow stores no level (Java never upgrades on curse) - the marker latches, the stack relabels for display, and the `1 + level/6` virtual bonus flows through the equipped weapon/armor readers; cleanse clears the marker with no level touched. Simplification stated in code: the curse-affix pick is any curse but the current affix, not Java's same-class reroll. The `updateHT` leg stays not ported (no-number: cursing changes no level or bonus). R004 is fully closed.
- [x] **R091** _(Pharmacophobia: UnstableBrew, Aquatic Rejuvenation, Potion of Shielding)_ **Progress 2026-10-01:** Potion of Shielding and its Healing-to-Shielding conversion now exist; normal use raises Barrier to floor(0.6*HT+10), while Pharmacophobia instead sets Poison(4+floor(level/2)) without curing or healing. **Progress 2026-10-01 (UnstableBrew):** drink rolls Java's weighted table (Healing 3 / Experience 1 / the other nine regulars 2, the must-throw four rerolled, Healing zeroed under Pharmacophobia) and dispatches the rolled potion's own effect; throw aims at the bomb gate and thrown-weapon range and shatters the keep-list roll (must-throw four plus Purity/Levitation); the tap offers Java's Drink/Throw choice. Both flows pass anonymous like `Potion.setKnown()`'s `!anonymous` gate (Java `anonymize()`s before `apply()`/`shatter()`, suppressing the rolled class mark). Pinned in `test:simulation` (tables, reroll sets, scripted draws) and `test:items` (tap routing). **Progress 2026-10-01 (Aquatic Rejuvenation):** the elixir quaffs through its own route (anonymous - its `apply()` has no `identify()` call, unlike Healing/Shielding), banks `round(HT*1.5)` keep-max, and drains `gate(1, HT/50, left)` per turn only while swimming (not flying, in WATER, hurt), with Java's probabilistic ceil/floor and the shared Pharmacophobia poison branch; `resting = false` and the buff icon/tint stay unpresented (no rest state here). Pinned in `test:simulation` (dose, gate, pause, fraction) and `test:items` (apply, keep-max, pharma, registry, quaff anonymity). R091 done.
- [x] **R130** _(Hero evasion terms with no Java basis, found by the R013 `herodef` stage 2026-10-06)_ `syncHeroFromStats` adds a flat +3 evasion for a Rogue only while a ring modifier is present (and `makeHero` seeds the same +3), and the Freerunner +2 and `healingEvasionTurns` x4 (Java: Liquid Agility x3 / infinite) sit outside `Hero.defenseSkill()`'s order. `Hero.java` v3.3.8 has no Rogue evasion line (`defenseSkill = 5`, +1 per level). Decide per term: remove, or document as a deliberate divergence in `rows-monsters-bosses-and-combat.md`; then fold the survivors into `heroDefenseSkill`'s inputs. **Closed 2026-10-06 (leftovers8):** checked against v3.3.8 `Hero.defenseSkill()`: there is no Rogue +3 (`defenseSkill = 5` + 1/level for every class, `Hero.java`), no flat Freerunner +2 (Freerunner evasion is `Momentum.evasionBonus()`, already in `heroDefenseSkill`), and Liquid Agility is x3 on the base skill before stance and armor (infinite at two points), not x4 on the finished value. All three corrected in `coreSpawnTiles.ts`; coverage row at the end of `rows-monsters-bosses-and-combat.md`. Not closed here: Java fires `Talent.onPotionUsed` for every potion drunk or thrown (and adds a `LiquidAgilACCTracker`), this port grants it from Healing only.
- [x] **R113** _(Warden seed halves: `Seed.onThrow`'s furrow on planting and the `warden_desc` examine append (`plants/Plant.java`, tag `v3.3.8`))_ **Closed 2026-10-01:** both halves ported. Furrow half: `plantSeed` furrows every adjacent plantable cell for a Warden (the live `level.set(HIGH_GRASS)` + `furrowedGrass` shape; the per-cell leaf bursts stay unported, stated at the call site). Warden-desc half: `items/plantText.ts` composes `Plant.desc()` (the `desc` plus `"\n\n" + warden_desc` for a Warden, Plant.java:122-126) and `Seed.info()` (that desc wrapped in `plants.plant$seed.info`, Plant.java:220-231); bag/shop/picker seed bodies render it through `itemDescription`'s new seed branch with the scene-threaded Warden flag, and the free Look action answers a growing plant's name + desc ahead of the terrain (after custom tiles) through `plantKindAt` with the same flag; the scene's `seedPlantKind` now delegates to the shared normalization so the two cannot drift. Pinned in `test:items` (kind normalization, both bodies with and without the paragraph, tile precedence and the unkeyed-kind fallthrough, call-site flag threading) and live-verified in Chrome (a planted firebloom seed reads back its plant line on Look, no console errors). Stated reduction: a growing blandfruit bush falls through to the terrain (Java has a `desc` for it but no `warden_desc`), and its seed keeps the old no-body read. R113 done.

## Committed-tree item workflow gate (2026-10-01)

- [x] Repair stale item-workflow expectations against landed v3.3.8 behavior: summoned-elemental owner filter, potion/scroll decks and default-generator RNG, six MWL cooldown/turn markers, and mandatory scroll talent contexts. Paid/free/refused hook counts are asserted. The gate exposed a real BeaconOfReturning anchor regression: setting now retains the spell and runs no spell talents; returning still consumes it and runs the recipe's 1/3-chance hook. Verified on the isolated committed tree with typecheck, build, full item workflow suite and a browser anchor/return check; coverage records both the gate and corrected behavior.
- [x] **R002** _(PowerOfMany Barrier on direct environmental damage (`Char.damage()`, tag `v3.3.8`))_ **Closed 2026-10-01:** actor DoTs, environmental blobs, direct traps and their hero/mob halves all reach the shared damage dispatch, whose non-hero tail applies priority-ordered DivineShield/PowerOfMany pools before HP. The dispatch and shield ordering are pinned by `test:simulation`; the matching coverage row records the migrated sources. Attack-specific interleavings remain under R001.

- [x] **R012** _(alchemy slot-window chrome)_ **Closed 2026-10-03:** the three-slot alchemy window is ported (`items/alchemyFind.ts` `Recipe.findRecipes`, `items/alchemySlots.ts`, `ui/alchemyWindow.ts`) with a live result preview, energy costs and a craft button per matching recipe; the family half closed 2026-10-02. Stated reductions (modal window, units stay in the bag until the craft, no Guide/Repeat buttons) are in the `AlchemyScene` row of `coverage/rows-items-consumables-and-crafting.md`. Live-verified in Chrome.
- [x] **R080** _(Correct the scrap energy table)_ **Implemented 2026-09-29; **closed 2026-10-03, live-verified in Chrome** (`tools/scratch/r080-scrap-livecheck.mjs`):** `alchemyEnergy` now records Food 0, Augmentation/Enchantment 5, Rotberry/Starflower 3, GooBlob/MetalShard 3, elixir 12, MagicalInfusion 12 and UnstableBrew/UnstableSpell 8; `alchemyScaledEnergy` records the Java total/output quantities for scaled spell overrides. The four known-item overrides remain intact. `verifyItemWorkflows.mjs` checks each correction; coverage cites the Java `energyVal()` sources. Unstable classes remain without port items under R082.
- [x] **R008** _(Blandfruit behavior and Java-specific cooked-fruit glow (`items/food/Blandfruit.java`, tag `v3.3.8`))_ Core behavior is implemented and pinned: bush harvest, plain-fruit refusal, the 2-energy CookFruit recipe, twelve potionAttrib names/descriptions/effects, exact save identity, Java default action groups, volatile shatters and Chunks. The inventory and detail icons now use Java's exact twelve glow colors; their static 0.3 tint simplifies Java's one-second 0-to-0.6 pulse (see the code comment and coverage row). `test:items` now exercises both AC_CHOOSE brews (Levitation and Purity) through the picker dispatch and pins the Java action labels and glow colors. The latest picker and sprite-frame changes still need a current browser visual check before closure. **Closed 2026-10-03:** the current visual check ran in Chrome (see the coverage row).
- [x] **R030** _(Tier-1 Cleric spells (GuidingLight/HolyWeapon/HolyWard) and tier-1 talent)_ **Closed 2026-10-03 (T160 stale-gap audit):** the claimed missing ally tick is already present: `takeAllyTurn()` calls `tickBuffs(ally, depth)` before the ally action, advancing modeled status clocks and periodic damage. The port folds Java's independently scheduled `Buff.act()` calls into that per-ally-turn tick; this timing simplification is documented in the allied-buff coverage row. The related combat-row statement that allies never reach a buff tick was stale too.

- [x] **B10** _(Audit `fe659b12` ("HEAD truncation recovery", 2026-09-27) for features it silently reverted)_ **Closed 2026-10-03:** it had undone the T61 seam calls and three landed ports - Gladiator Combo (`15d7cd89`), Berserker rage (`e94e8493`), Monk energy and Meditate (`0d02d170`) - plus the Ward's Terror/Vertigo immunity row; all restored and pinned in `test:gates` (call sites, mixin interface/assign parity, rage/Meditate wiring), `test:combo`/`test:monk`/`test:berserk` wired into `verify`, live-verified (combo feed, rage on hit, monk energy on kill). The remaining files in that commit were checked and are moves, not losses.

- [x] **R009** _(Heap.explode() container handling and Java's heap/occupant subtype rules: skeleton/remains/tomb heap subtypes, ShatteredPot.destroyPot)_ **Closed 2026-10-03:** ShatteredPot is a real item with its bee hooks (pickup, drop, throw, blast, Teleportation/Gateway `movePot`, the Thief and CrystalMimic carriers); tomb heaps survive `explode()` and open with Java's Wraith ring (TOMB cue, shake, Wealth bonus, a Wraith on each free orthogonal neighbour of the hero); skeleton piles (1 in 20 random items, plus the Mass Grave room's heaps) and remains piles (the previous hero's Bones item, haunted when cursed) open with BONES, roll the Wealth bonus and may spawn a Wraith, and `explode()` breaks a skeleton but spares remains. Pinned by `tools/verifyHeapStack.mjs` and `tools/verifyBonesHeap.ts` (`test:bonesheap`), live-checked (`tools/scratch/bones-heap-livecheck.mjs`). The DisarmingTrap `movePot` call waits for that trap itself, which is unported (R007's family).

- [x] **B3** _(Verify loot, quest outcomes, boss transitions and save/load state)_ **Closed 2026-10-03:** loot (`mobLootChance` against Java's own `Mob.lootChance()`, 76 cases), the Wandmaker, Ghost, Blacksmith and Imp quests (parity harnesses, 36/36 + 612 + 1350 field matches), boss transitions (DM-300 supercharge and pylon energy, Goo water heal and on-hit, Yog phases and fist death, Tengu arena progression, Dwarf King thresholds) and save/load of every boss actor are verified or live-checked. What could not be covered - boss presentation parity against Java traces - is now **R121** (needs new Java fixtures).

- [x] **B7** _(Extract `attack()`'s pure resolution)_ **Closed 2026-10-03:** `attack()` is a sequence of seam calls (`scenes/dungeon/attackSeams.ts`): `presentAttackSwing`/`presentAttackMiss`/`presentLandedHit` carry the presentation (including the hit cue), the other seams the resolution, and the pure decisions live in `simulation/*` and run through `SimulationRuntime` (`attack-gate`, `attack-flags`, `damage-modifiers`, `talent-bonuses`, `weapon-affixes`, `glyph-decision`, `execute-decision`); all pinned in `test:gates` and live-verified. The scene-bodied remainder is now **R122**.

- [x] **B9** _(Armor-ability residuals)_ **Closed 2026-10-03:** every residual is recorded in its own coverage row as Simplified or Divergence (the project's policy end state); the four that still need Java verification before any change are now **R123**.

- [x] **B6** _(`SimulationRuntime` migration)_ **Closed 2026-10-03 as a BACKLOG item (the migration continues as R124):** the per-domain rule functions are wrapped behind one `SimulationRuntime` with twenty-one command types - attack resolution, hero turn, monster turn, hunger, hero action plans, movement, search, vertigo, and (this session) the whole pure core of `attack()` (`attack-gate`, `attack-flags`, `damage-modifiers`, `talent-bonuses`, `weapon-affixes`, `glyph-decision`, `defense-cuts`, `execute-decision`), the natural-regeneration tick, throw landing, and buff application and ticking - each pinned and live-verified. The unbounded long tail (more per-turn rules; the framework-blocked scheduler/random reconciliation) is **R124**.
- [x] **R052** _(RingOfWealth.tryForBonusDrop()/genConsumableDrop()/genEquipmentDrop() + the two tracker Counters)_ **Closed 2026-10-03:** the low/mid/high generators, exotic counterparts, UnstableBrew/UnstableSpell pair, equipment deck, pity/equipment trackers and tier flare are implemented and documented. `test:items` pins the case tables, both unstable picks, equipment-slot order, counter carry-forward and nested doubling; the documented Chrome check confirmed both unstable items materialize as usable potion/scroll heaps.
- [x] **R122** _(Move the scene-coupled bodies of the attack seams behind pure `simulation/*` rules; moved out of BACKLOG B7 on its closure 2026-10-03)_ **Closed 2026-10-03:** every numeric or decision rule in the attack seams now lives in `simulation/*`; the audit of the last scene-bodied seams (`absorbHeroDamage`, `resolveAttackDeath`, `runOnHitHooks`, `runHitRiders`) found only orchestration - state writes, `moveTo`, log lines and effect calls around rules that already run as pure code (`runShoveStep`, `runCharmRecover`, `runRepulsionDecision`, `runOnHitDamage`, `planShockElementalArc`) - so there is no further rule to extract. The CrystalMimic reposition stays scene-side because `Random.element` has no draw-order-preserving pure form yet. B7's goal - `attack()`'s resolution separated from its presentation - is met: `attack()` is a sequence of seam calls in `scenes/dungeon/attackSeams.ts`, three of them presentation (`presentAttackSwing`, `presentAttackMiss`, `presentLandedHit`, which now owns the hit cue) and the rest resolution, with the pure decisions (gates, flags, surprise/forced hit, damage chain, talent bonuses, weapon-affix rolls, glyph decisions, executes) in `simulation/*` and dispatched through `SimulationRuntime`. **Moved behind pure rules 2026-10-03:** the boss soak pools (King shield, Blocking shield, DM-300 barrier), the Brute revival, the LifeLink division and the Endure bonus. **Also moved 2026-10-03:** the hero shield-pool split (`shieldCascade`), the hero and Skeleton-burst Earthroot pass (shared `absorbEarthrootArmor`), the duel ledger's pool-loss amount (`duelPoolLoss`), the Swarm split decision, the King phase-1 cooldown acceleration, the Cape retaliation gate and Tengu's cell trap density; Deathless Fury (`rageDeathless`) and seal activation (`sealShouldActivate`) were already pure rules. What is left of `absorbHeroDamage` and `resolveAttackDeath` is orchestration (state writes, log lines, the ghoul/King/Tengu/kill side-effect calls) with no further numeric rule to extract. `runOnHitHooks` was audited 2026-10-03 and is likewise only orchestration (the Mirror holy bonus and the Shocking arc already run through `runOnHitDamage`/`planShockElementalArc`; the rest is the hero/mob hook dispatch). Still scene-bodied: `runHitRiders` and the effect-outcome calls inside the resolution seams (the displacement teleports and their effect, the Corrupting/Brute-rage/talent-execute log lines, the mirror holy-bonus floating number, the ally-sprite touch). Each can move behind a pure rule the way the others did, one command at a time (BACKLOG B6).

- [x] **R036** _(Wands other than Magic Missile, rings, artifacts (beyond the cloak stand-in), glyphs, alch)_ **Closed 2026-10-06:** the last two SoulMark halves are ported and pinned - a landed melee/thrown hit on a marked non-hero mob feeds hunger `restoration*SOUL_EATER/3` and heals `ceil(restoration*0.4)` capped at max HP with the healing floater (`soulMarkHeal` through `presentLandedHit`, Java `Mob.defenseProc()` `Mob.java:745-763`), and a SoulMarked non-Wraith death rolls `0.4*NECROMANCERS_MINIONS/3` to raise an awake Corrupted Wraith ally with the FOV-gated dark burst and CURSED cue (Java `Mob.die()` `Mob.java:911-927`). Call-site pins are the R036-a/b checks in `test:pins`; the row is `coverage/rows-items-equipment-and-artifacts.md:58`.

- [x] **R127** _(DisarmingTrap hero half: a worn non-cursed weapon dropped 10-20 steps away; needs a real floor item for an equipped weapon)_ **Closed 2026-10-06:** the drop half was already ported (50 tries, 10-20 path steps, seen, 3x3 mapped, `disarm` line, TELEPORT cue, light motes); this pass also fixed recovery, which silently converted the weapon into armor levels through the `weaponReward`-to-`armor` ground-kind alias - the marked heap now spawns as kind `weapon` and collects to the bag untouched through the `disarmedWeapon` exact-carry branch in `pickupGroundItem`, re-wielded through the ordinary bag `equipWeapon` tap. Pins in `verifyTraps` (`test:simulation`); the row is `coverage/rows-terrain-traps-and-levelgen.md:53`. Remaining simplifications (mapped-vs-explored, levitation-for-flying, no quickslot clear) are in that row.

- [x] **R051** _(MissileWeapon.min(int)/max(int), durabilityPerUse(), and the proc() overrides of the fifte)_ **Closed 2026-10-06:** the SnipersMark follow-up flow is ported - a Sniper's landed pile-thrown hit prolongs the mark (pile-level-scaled duration/bonus, improvised stones excluded), ticking in the hero buff phase, saved/loaded, with the contextual sniper-shot button firing NONE snapshot, SPEED volley or DAMAGE sniper shot (forced hit through the INFINITE_ACCURACY gate) through the shoot pipeline minus Nature's Power. The bow augment rides spiritBowAugment (a Huntress's stone weapon choice mirrors onto it). Pins in test:pins; the row is coverage/rows-items-equipment-and-artifacts.md:85. Simplified as rowed (no MARK status icon, inline scheduling, Chebyshev fallback). Browser verification of the specials remains pending (NLV).

- [x] **R059** _(Continuous pour auras (tag v3.3.8 sprite pour lines))_ **Closed 2026-10-06:** the Necromancer/Spectral summoning channel - the stored summoningPos cell pours Speck.RATTLE at the zap's 0.2 beat (necroSummonCells remote cells through the aura sync) until the summon lands, for both summoners; the arrival BONES burst was already ported. Pins in test:simulation (verifyParticles.mjs); the row is coverage/rows-ui-visual-audio-and-i18n.md:22. Simplified as rowed (hero-FOV gating, plain squares). NLV.

- [x] **R067** _(Talent picker UI (ui/TalentsPane.java/TalentButton.java/TalentIcon.java, tag v3.3.8))_ **Closed 2026-10-06:** the last residuals were already ported - 12 STAR particles at the filled segment midpoint with LEVELUP 0.7/1.2, and the shuffle-icon pulse on Java's alpha cadence keyed on the real badge qualification (qualifiedForRandomVictory, saved, level 3+). Pins in test:simulation (verifyParticles.mjs); the row is coverage/rows-ui-visual-audio-and-i18n.md:23. NLV.
- [x] **R123** _(Armor-ability residuals: ShadowClone gear-proc shares, separate-source `TimeStasis` overlap)_ **Closed 2026-10-06:** the Hourglass half is ported - the nested `timeStasis` class runs as its own `hourglassStasis` hero timer behind the real stasis/freeze choice, with Java's charge spend, invisibility dispel, hunger feed, paralysis/invisibility holds, white flash and TELEPORT sample; either TimeStasis source blocks negative buffs, pauses hunger and paralyses (`test:time-stasis`, `rows-items-equipment-and-artifacts.md:83`). The LifeLinkSpellBuff range exception stays with R028's unported Cleric spell remainder under its existing Divergence row.
- [x] **R131** _(Second ring slot: Java wears two rings, this port one)_ Found 2026-10-06 closing R125. `Belongings` has a `ring` and a `misc` slot that both take rings; this port has the single `equippedRing` (`weaponSpellsGear.ts` "One ring slot for this MWG UI"). Consequences: a second ring's effect, and `Ring.combined_stats` (the `combinedBuffedBonus` paragraph two same-class rings print, `RingOfX.statsInfo()`), have no way to occur. Port a second slot (equip UI, `ringBonusLevel` summing both rings of a class, `combinedStatBonusLevel`'s Trinity spirit fallback) and the paragraph (`soloBuffedBonus != combinedBuffedBonus`; Force/Might/Sharpshooting take their own argument shapes). Java: `Ring.java` 395-430, `RingOfAccuracy/Force/Might/Sharpshooting.statsInfo()`, tag `v3.3.8`. **Closed 2026-10-06:** the scene holds `equippedRing` (`Belongings.ring`) and `equippedRing2` (`Belongings.misc`); `KindofMisc.doEquip()`'s slot choice and swap window, `Ring.getBonus()` summing every worn ring of a class (`EquippedRing.misc` on the `effectiveRing()` view, so every formula site reads both), the Might max-HP share over both rings, `combined_stats` in `ringStatsInfo`, the fourth inventory slot, the pickers/uncurse/identification paths and the save field are ported. Pinned by `tools/verifyRingSlots.ts` (`test:ringslots`). Stated reductions (no artifact slot, no ring unequip action) are in the second-ring-slot row of `coverage/rows-items-equipment-and-artifacts.md`.
- [x] **R029** _(Tier-1 Cleric spells (GuidingLight/HolyWeapon/HolyWard) and tier-1 talents (SatiatedSpells/HolyIntuition/SearingLight/ShieldOfLight))_ The base three, the tome economy and the four tier-1 talents were ported 2026-09-21 (see the notes-05-hero row). **Closed 2026-10-08:** both halves of the 2026-10-06 audit's "still open" clause are resolved. The SearingLightCooldown metamorph zap arming - the `Wand.wandProc()` talent tail (Arcane Vision, Warlock SoulMark, the Priest GuidingLight detonation, then the metamorph SearingLight/Sunray marks, `Wand.java:210-244`, tag `v3.3.8`) - now runs at every Java call site: the main zap loop already carried it inline, and the four specialized paths that did not (Fireblast's cone, Regrowth's grassed cells, Transfusion's target, the Ward's zap) run it through the new shared `wandZapProc` seam (`rows-items-equipment-and-artifacts.md`'s `Wand.wandProc()` row, R029-c; pinned in `tools/verifyClericSpells.mjs`). The DivineSense powered-ally share was already ported (`resolveDivineSense` grants the life-linked ally the 50-turn tracker; the reveal rides the port's range-unbounded tracker channel, a stated divergence) and the non-Cleric metamorph arming (`Wand.wandUsed()`'s one-turn tracker) is ported in the tome/spend tail. Earlier history: R029-a (Paladin 6/3 halves, keep-both, ench_name/glyph_name labels, 2026-09-30) and R029-b (tier-4 talent spells pinned, the zap tail, ShieldOfLight ally tracking, 2026-09-30) both landed under `coverage/rows-hero-and-armor-abilities.md`.
- [x] **R160** _(Lootable Cudgel: WEP_T1 deck is one class short)_ **Closed 2026-10-08:** the Cudgel is a first-class weapon - the `weapon_cudgel_t1` node, a `weaponCombatRules` row (ACC 1.40, max `4*(tier+1)+lvl*(tier+1)`), the description row, the transmutation tier list, and the WEP_T1 deck entry (six classes, weights {2,0,2,2,2,2}). The Cleric starting-cudgel accuracy stand-in is unified into the generic per-swing `weaponCombat(...).accuracy` factor (the `syncHeroFromStats` hard-code removed, so the factor is paid once), `shared.ts`'s display-side map carries `cleric: 'cudgel'` (a disarmed start weapon keeps its class), and `generator-known.json` is empty - the Generator parity stage passes 2576/2576 streams with no documented divergence. Pinned in `test:items` (32-class tier table, six-class deck) and `verifyCombat`'s rewritten cudgel check. SPD's own cudgel strings (name/desc, all locales) supply the display text.
- [x] **R028** _(The Cleric spell system entire (30-spell roster, tome menu/quicks), Trinity's PowerOfMany, the PRIEST/PALADIN remainder)_ **Closed 2026-10-08 (R028-e):** the item's last two pieces are ported. (1) The quick-cast: `HolyTome.setQuickSpell`/`QUICK_CLS` with the re-assign-same-clears toggle, persisted through the bag side-channel, cast from a contextual toolbar button through the same per-spell routing a window pick reaches (`castPickedSpell`); stated reductions - the assignment is a picker reached from the button rather than Java's row long-press, the button shows while the tome is carried rather than only when assigned, and the quickslot auto-aim arm has no port equivalent (see the row in `rows-hero-and-armor-abilities.md` for all three). (2) The PRIEST/PALADIN audit: every Java subclass site walked; the two real gaps ported - `Judgement`'s Priest illuminate of its victims, and `Char.attack()`'s Priest detonation when a non-hero attacker hits an illuminated enemy (`5+lvl` through the shared dispatch). Pinned in `verifyClericSpells` (R028-e checks) and live-verified 9/9 in Firefox (`tools/scratch/r028e-livecheck.mjs`). Earlier history: the Satiated/Cleanse/Bless LifeLink ally shares (2026-10-06), the Trinity imbue spells BodyForm/MindForm/SpiritForm (R028-d, 2026-10-08), LifeLink/Stasis (HEAD pre-dating the audit), `PowerOfMany.activate()` and the T-key `AC_CAST` window (the bullet's `T`-key heal clause was stale: the invented heal was removed 2026-10-04).
- [x] **R001** _(Cleric PowerOfMany.activate(), LightAlly, PowerBuff, and Barrier (Char.attack()/Char.damag)_ **R001 closed 2026-10-06 (R001d) - list exhausted.** Scope history (narrowed 2026-10-05): the attack path's defender-side pre-processing now runs `Char.damage()`'s sequence in the shared dispatch's order (link -> PowerBuff -> Doom -> source element -> curves -> sapper quarter -> deferral -> Rotting/Soiled -> Phantom half -> shields; `applyBossSoaks`, pinned against `applyCharacterDamage` by `test:gates`), the statue `Blocking.BlockBuff`, the King's DKBarrier and DM-300's barrier are `ShieldBuff` pools in `absorbCreatureShields` (the attack-only `soakPools` and its runtime command are gone), and the Cleric `LifeLinkSpell` links are ported (powered-ally arm; see the coverage rows). **Re-audited 2026-10-06 against the current code.** Closed: BruteRage's `spend(TICK)` on enrage (`rageSpendDebt`); source-class resistance coverage narrowed to a short unaudited tail after four real misses were fixed (Scroll of Retribution and Grim vs BOSS - the latter had been refused outright by a misread `Property(resistances, immunities)`, the Eye vs Wand of Disintegration, Shocking Dart vs ELECTRIC; see the new coverage row) - the last tail - the Eye's `DeathGaze`, the `Elemental` mobs' own melee on FIERY/ICY/ELECTRIC characters and `YogFist`'s `StormCloud` entry (a wrong "no damage source here" claim: the cloud damages FIERY occupants, only BurningFist's halving and `BlobImmunity` were missing) - closed 2026-10-06 (R001d, see the source-class resistance coverage row). **Closed 2026-10-06 (R001d):** the Cleric `Stasis` spell (`Stasis.java`, `Talent.STASIS`) with its `StasisBuff`, and `BeamingRay`'s and `LifeLinkSpell`'s `Stasis.getStasisAlly()` arms (see the `Stasis` coverage row). **Closed 2026-10-06 (R001c):** `ClericSpell.onSpellCast()`'s Satiated-Spells Barrier on the linked ally and the `LifeLinkSpellBuff` ally branches of `BlessSpell`, `Cleanse`, `DivineSense`, `HallowedGround` (the cast; the blob's per-turn pairing has no counterpart without the blob), `LayOnHands`, `MnemonicPrayer` and `ShieldOfLight` - on the generic creature `Barrier` pool (`Creature.powerOfManyBarrier` is Java's plain `Barrier`, now with `setShield`/`incShield`/decay for every non-hero character; see the coverage row). (Closed 2026-09-26: the ally-side DoT clause - `takeAllyTurn` now routes its tick through `applyCharacterDamage`, gates and Doom included. Closed 2026-09-29: the environmental blob clause - toxic gas/electricity now call the same dispatch. Closed 2026-09-29 (T63 batch 2): the mob trap clauses - `triggerMobTrapAt`'s four direct-damage branches (poisonDart/wornDart/grim/explosive), the rockfall mob loop and `applyTrapBlast` all call the same dispatch, leaving the traps file no hand-rolled mob HP write at all; still to migrate are the trap hero halves (they call `absorbHeroDamage` plus a direct `hero.hp -=` themselves), the geyser flow, monster bolts, armor abilities and the cleric remainder. Closed 2026-09-29 (T63 batch 3): HolyDart/ShockingDart, GuidingLight, Sunray, Smite, the armor-ability blast and Elemental Blast hits, CursedWand's Fire-blast and ConeOfColors hits and Shocking's arc now call the dispatch, which gained a `magical` option for the hero's non-melee absorb path; Closed 2026-09-29 (T63 batch 4): the non-hero victim branch of `Pylon.act()`'s zap, the Eye beam's mob hit, mob melee and ranged bolts against non-hero victims (allies, summons) and the Necromancer's block hit now use the dispatch (the hero halves keep their own write so the caller's tail `kill` cannot double-fire); Closed 2026-09-29 (T63 wand zaps): the `fireWandShot` victim tail and `useDisintegrationWand` now finish through the dispatch too (mirror prelude stays caller-side, Doom moved into the dispatch, the prismatic fade rides `kill()`'s backstop, allies die like Java instead of lingering at 0 HP, the sheep/sentry/NPC no-op gates are gained, and the corruption/corrosion flat zap bonuses are zeroed to Java's `void onZap()`); Closed 2026-09-29 (T63 spirit bow): the `shoot` branch's hit now finishes through the dispatch too (the caller keeps `attack()`'s pre-DR rolls - accuracy factors, the distance multiplier, RingOfSharpshooting's asymmetric bounds, the Sniper 1.15, momentum and the `drRoll` - while Doom, the floater, the wake, the sheep/NPC/invulnerability gates and the kill move inside it, the hit flash gates on `target.hp > 0`, and Lethal Haste is called after the dispatch's kill); Closed 2026-09-29 (T63 batch 5): the hero DoT ticks (Burning/Poison/Bleeding, Ooze, Viscosity, Ascension), Transfusion's self-damage, boss and monster bolts and hero halves (`bossLogic.ts`, `monsterAi.ts`, mines, `deathSaveRefresh.ts`, Telefrag) and the hero halves of the dart/grim/explosive/rockfall traps now use the dispatch (new `deferKill`/`onFade`/`heroAbsorb`/`sourceElement` options; a shared `sourceElementResisted` lookup for source-class resistance, used by the Shocking arc); Closed 2026-09-30 (T63 geyser): `activateGeyserTrapFlow`'s hit now reaches the shared dispatch through `GeyserTrapContext.applyCharacterDamage` (both live callers bridge it), retiring the flow's hand-rolled absorb/HP/show/kill pair and its inline `SpectatorFreeze` gate - the BurningFist's `resistances.add(GeyserTrap.class)` rides a new `sourceClassResistHalf` option and `Trap.HazardAssistTracker` is prolonged before the hit through a `markHazardMob` bridge (a no-op for the cursed-wand cast, mirroring Java's `source == this` gate). This also closes batch 2's last dangling list item: the trap hero halves closed with batch 5, monster bolts with batch 4, and armor abilities plus the cleric remainder with batch 3; still hand-rolled: the `attack()` core in `combatResolution.ts`/`attackSeams.ts` (thrown-weapon hits, LifeLink shares, Holy/Blazing/Grim extras); remaining actor-turn HP writes are the BruteRage/ArmoredRage shield-decay stand-ins; GhostHero, Sentry, Corrosion, Ward victim hits and self-damage, Chasm and Chalice now use the dispatch, and WandOfFireblast, WandOfFrost, WandOfLightning, and Electricity blob damage now pass their source elements through the shared dispatch; scene-time elemental backlash now enters the dispatch (2026-10-01); attack() interleavings and remaining source-class resistance coverage stay open. Closed 2026-10-01 (T63 champion all-target coverage): the shared dispatch now also runs each defender champion's `damageTakenFactor()` for every non-attack source (bombs, zaps, traps, blobs, bolts, spirit-bow shots), right where Java's own loop runs it - after the defender-side damage curve, before the `AntiMagic.RESISTS` status check (`Char.damage()`, tag `v3.3.8`): Giant 0.2, AntiMagic 0.5, Growing `1/multiplier`, each ceiled (Java ceils specifically to favour the player), base 1 so Blessed/Projecting/Blazing are unaffected (`ChampionEnemy.java`, tag `v3.3.8`); `rollDamage` keeps the attack-path copy and no dispatch caller pre-applies the factor, so there is no double-dip, pinned by `verifyCombat`'s new dispatch check. Closed 2026-10-05 (R001 LifeLink shares): the DwarfKing LifeLink shares inside `attack()`'s tail (`attackSeams.ts`) - the subject-to-King share and the King-to-subjects shares - now land through `applyCharacterDamage` like Java's `ch.damage(dmg, link)`, retiring two hand-rolled HP writes (the King side previously skipped the P2 DKBarrier despite its own comment). Closed 2026-10-05 (R001b): (1) BruteRage/ArmoredRage are a real `ShieldBuff` pool (`Creature.rageShield`, absorbed by `absorbCreatureShields`, drained by `tickBruteRage` straight through `absorbDamage` with no Doom, saved and migrated from the old hp-as-shield saves); `hp` is pinned at 1 only as the `Brute.isAlive()` stand-in. `kill()` carries the enrage backstop, so a bomb, trap or wand no longer kills a fresh Brute outright, and a hero execute now ends an already-enraged Brute but no longer vetoes a fresh Brute's first rage (the old claim misread `Char.attack()`). (2) The HP write tail, the Holy Weapon bonus, the Blazing burn and the Mirror Image holy bonus run through the shared dispatch; Grim's execute stays a bare in-`damage()` write by Java's own shape, now Doom-free and never aimed at an enraged Brute. (3) LifeLink is `Char.damage()`'s own block inside the dispatch (`lifeLink: true` shares are its base case), so every source splits onto the King's links, not just melee. Java's BeamingRay attacker variant stays under R109.)
- [x] **R003** _(SummonElemental.onCast()/AC_IMBUE/InvisAlly (items/spells/SummonElemental.java, tag v3.3.8)_ Implemented in the shared worktree (2026-09-30): the Summon Elemental talent and recall flows, scroll-use hooks, UnstableSpell and recipe, and Java's shared raise-only ScrollEmpower charge pool are present with verifier/coverage rows. Closed 2026-10-03: the imbued element now round-trips through bagSources and load restoration, pinned in test:summon and documented in the paired coverage row. Stated reductions: vector hearts stand in for Java Speck.HEART particles; empowering_scrolls remains a port-only talent with its documented bonus divergence. **Progress 2026-10-03:** hook chances corrected to each spell's own nested OUT_QUANTITY (summon 1/6, beacon return 1/5 - the port hardcoded 1/3); cast/recall/imbue/empower flows and the imbue save/load round-trip are pinned in `test:summon`.
- [x] **R005** _(AlarmTrap / TeleportationTrap / SummoningTrap.activate())_ **Closed 2026-09-30:** Teleportation/Warping now move the top item from each plain heap in NEIGHBOURS9 to an unseen respawn cell, with Java's TELEPORT cue and four-light burst. If no landing cell exists, this port preserves the item instead of Java's `Heap.pickUp()` consuming it before a failed respawn lookup; documented at the call site and in terrain coverage. Live-verified 2026-09-30 (`tools/scratch/r005-teleport-heaps-livecheck.mjs`, headless Chrome fr locale): single, stacked, warping and dark-cell heap tops each relocated to an unseen cell with one four-mote LIGHT burst at the trap cell (the stack stayed under the moved top, chest and shop stand skipped), the visibility-patched no-destination trigger kept its payload, alarm woke a sleeping rat with its hunt memory on the trap cell, and summoning spawned 1-3 awake neighbours.
- [x] **R006** _(FrostTrap / WarpingTrap / GrippingTrap / RockfallTrap / PitfallTrap.activate())_ **Closed 2026-09-30:** Frost and Rockfall use Java's non-solid area (including chasms); Pitfall snapshots NEIGHBOURS9, waits through automatic actors, collapses non-flying chars and ordinary heaps, and processes the hero's fall last. Falling Mobs receive HazardAssistTracker. Timing is simplified to the automatic-actor boundary, so fast Mobs may take extra actions before collapse. Teleportation/Warping now dispatch destination grass, plants, hard/soft trap presses, webs/Roots, water ripples, and door entry through `occupyTeleportedCharacter`, matching the supported parts of Java `Level.occupyCell()`. Remaining Java-only occupancy effects (immediate Burning/Ooze ticks on water and RejuvenatingSteps terrain/cooldown) were closed by R106 (Live-verified 2026-09-30). The existing SacrificialFire simplification checks active fire volume at death instead of attaching Java's temporary Marked buff (see its coverage row). The old push/door/collision note was stale: these five Java trap activations teleport or apply area/status effects, but do not push characters. The shared hero respawn-cell filter uses Java's passable, unoccupied, unseen rules plus secret/chasm and LARGE/openSpace handling; see the teleport row in terrain/item coverage.
- [x] **R007** _(Trap.HazardAssistTracker (mob hazard marking + ENEMY_HAZARDS badge))_ **Closed 2026-10-04:** Weakening/Blazing/Flashing/Disintegration now exist and mark their targets (see the `coverage/rows-terrain-traps-and-levelgen.md` row); Disarming, Cursing and Distortion never prolong a `HazardAssistTracker` in Java (`levels/traps/*.java`, tag `v3.3.8`), so there is no marking left to port - those traps' own effects are tracked as R126. `Chasm.mobFall` now marks Mobs falling in PitfallTrap's delayed collapse; ordinary mob movement still cannot enter a chasm. Other implemented producers are audited in `coverage/rows-terrain-traps-and-levelgen.md`.
- [x] **R009** _(Heap.explode() container handling and Java's heap/occupant subtype rules: skeleton/remains/tomb heap subtypes, ShatteredPot.destroyPot)_ Corrected 2026-10-01 (the harvested fragment was cut mid-sentence, and two of its three subjects are stale - sewer wall decoration is ported in `wallDecorations.ts` (`SewerLevel.addSewerVisuals`' `Sink`, Prison `Torch`, City `Smoke`, `ore`, at every painted `WALL_DECO` cell) and webs are ported as the `scene.web` blob (seeded at `dungeonScene.ts:2006`, consume-on-touch, `spreadFire` webbed-cell ignition)). **Ported 2026-10-03 (skeleton/remains half):** SKELETON (1 in 20 random level items) and REMAINS (the previous hero's Bones item, haunted when cursed) are real heap kinds - opening plays BONES and rolls the Wealth bonus, a haunted pile spawns a Wraith, `explode()` breaks a skeleton and spares remains (see the `Heap.Type.SKELETON/REMAINS` row, `tools/verifyBonesHeap.ts`). **Tomb open effect ported 2026-10-03** (TOMB cue, shake, Wealth bonus, a Wraith on each free orthogonal neighbour of the hero) and the Mass Grave room's skeleton heaps are wired. What stays **Not ported**: the TOMB/SKELETON/REMAINS heaps' particle bursts and sprite relink, and the tomb heap's own picture. **Ported 2026-10-03 (ShatteredPot half):** `Honeypot.ShatteredPot` is now a real item (shatter leaves it, the SecretHoneypotRoom pot is no longer mis-mapped to a second honeypot) and its `pickupPot` / `dropPot` / `destroyPot` bee hooks run from pickup, drop, throw and a blast (see the `Honeypot.ShatteredPot` row); Teleportation/Gateway `movePot` follows the pot heap and its guarding bees (the port fixes Java's adjacent-heap source-position mismatch); DisarmingTrap `movePot` and the Thief/CrystalMimic carriers stay open. **Ported 2026-10-02 (tomb half @048849d5):** crypt/grassy-grave `level.drop(..., 'tomb')` notes ride onto the scene heap and `explode()`/`freeze()` leave tomb entries alone, like Java (`Heap.java`, tag `v3.3.8`) non-`HEAP` early return (pinned by `tools/verifyHeapStack.mjs`); plus the web-blob solidity gap (Java's `Web.onUpdateCellFlags()` also marks webbed cells solid; here webs root but never bar movement - rowed in rows-terrain row 12). **Closed 2026-10-03:** every Heap subtype rule that has a ported subject is ported; the one leftover, `DisarmingTrap`'s `movePot` call, belongs to the DisarmingTrap itself, which is one of the traps this port does not implement (R007's family: `MODELED_TRAP_CLASSES` in `dungeonConstants.ts` lists what exists), so it is a one-line follow-on of porting that trap rather than heap work.
- [x] **R010** _(Fire flammability-map completeness, including unmodelled terrain and heap interactions)_ Region-decoration wall mapping, per-region examine names/descriptions and distinct sprites are ported. Look tile-targeting is live-verified in the shared worktree, with its engine edit pending commit; see coverage rows 48–49. Fire spreads orthogonally with Java’s volume 4 on represented grass/doors, and Sewer `REGION_DECO`/`REGION_DECO_ALT` burn into water/empty. **Closed 2026-10-04:** `Web` volume and runtime `FURROWED_GRASS` now count as flammable, and the rest of `tools/scratch/FLAMABLE-INVENTORY.md` was audited as already ported (see the `coverage/rows-terrain-traps-and-levelgen.md` row).
- [x] **R015** _(endgame score: Statistics questScores/bossScores/explore/treasure components vs rankings.ts runScore)_ Corrected 2026-10-01 (the harvested fragment was cut mid-sentence): the forge's favor logic is flag-based and complete, so the missing score table is endgame-only work - Java's `Rankings.record()` sums positive `questScores[0..4]` (`totalQuestScore`), positive `bossScores`, `exploreScore` (per-floor exploration x 50) and `treasureScore` (gold + held item value capped 20,000, CorpseDust override `questScores[1] = 2000`) into the record score times `winMultiplier` (1 / 2 win / 2.5 ascended), where `rankings.ts` scores `depth * 1000 + level * 100 + gold` (challenge multiplier and ranking mask already ported separately, rows-hero-and-armor-abilities 40). **Closed 2026-10-01**, pinned in `test:score`: `Rankings.calculateScore()` sums progress (`lvl x deepest x 65`, cap 50,000), treasure (gold collected plus held-item value, cap 20,000), exploration (each floor's fraction times `floors x 50`), and the positive boss/quest sums - with the CorpseDust `questScores[1] = 2000` override - times the win multiplier (1 / 2 win / 2.5 ascended) and the challenge multiplier, truncated like Java's `int` total. The run state (`questScores[5]`, `bossScores[5]`, `goldCollected`, per-floor explore fractions, all saved/loaded) feeds it, with every non-mine quest write in place: [0] StenchGas -100, FetidRat -50, GnollTrickster -50, GreatCrab parry/dodge -50, Ghost +1000; [1] Elemental blast -200 and kill +2000, RotHeart kill +2000, RotLasher hero-attack -100 (attempt, hit or miss, at act-block initiation), Wandmaker corpse-dust turn-in +2000; [2] mine penalties (R055/R056, landed `97f18d6b`) and Blacksmith turn-in favor (B3, `Blacksmith.Quest.complete()`); [3] Imp turn-in = 4000; DustWraith -100 (per-wraith attack counter with 2nd/3rd-attack penalty, saved/loaded, pinned in `test:simulation`). **Residuals closed 2026-10-02:** all 14 `bossScores` writes landed in the five boss kits beside their Java lines (Goo slam -100 / die +1000; Tengu bomb, cone, shocker, depth-10 dart -100 each / die +2000; DM-300 pylon -100, supercharge energy -200, die +3000; King warlock zap -400 / die +4000; Yog beam -500 / die +5000 + 1250 per live spawner), together with the three foul sites the port lacked (pylon shock, supercharge energy, depth-10 poison dart); explore now runs Java's room-missed `RegularLevel.levelExplorePercent()` algebra (`explorePercentOf`, 1/0.5/0.2/0 scale, boss depths 5/10/15/20/25 excluded like `Dungeon.bossLevel()`), replacing the `fov.explored` cell fraction. Both halves pinned in `test:score`. Endgame/Rankings work, not a forge gap.
- [x] **R016** _(ChampionEnemy (full type list with per-type procs))_ **Blazing**: +25% dmg (`meleeDamageFactor() = 1.25`) and ignites its target on hit (`onAttackProc`), unchanged and correct; its `detach()` seeds the adjacent non-solid, non-water cells with fire on death (ported in `deathSaveRefresh.ts`; grounded/flying-over-pit behavior follows Java).
- [x] **R022** _(Four concrete Elemental kits: FireElemental, FrostElemental, ShockElemental, ChaosElemental; tag v3.3.8)_ **Closed 2026-10-05:** ChaosElemental now runs Java's real cursed-wand table from both of its call sites - `meleeProc` through `mobOnHit`'s `chaosCursedEffect` seam (with the FX flag off, as Java's `Elemental.meleeProc` shortcuts FX) and `rangedProc` through `elementalRangedTurn` (FX on) - with `origin == null`, `positiveOnly == false` (Java short-circuits on `user == Dungeon.hero` before the Wondrous Resin draw, so no `Random.float()` is drawn here either) and `user` = the elemental threaded through every user-dependent effect; the non-hero `valid()` gates re-roll exactly as Java's `randomValid*Effect` loops them, `ConeOfColors` reproduces Java's null-cone melee shape, and the zap keeps Java's always-hits override. ShockingDart's lightning arcs, the charged-shot area pass and every tipped dart's same-alignment filters were ported 2026-10-04, see the Crossbow `ChargedShot` coverage row; see `coverage/rows-monsters-bosses-and-combat.md`. The prior Potential seam gap is stale: `mobOnHit` now applies `Potential.proc()`'s hero-only chance and wand-charge progress. The old “Java Blazing status” label was inaccurate: `Blazing` is a weapon enchantment, not a buff (`items/weapon/enchantments/Blazing.java`); its `Char.Property.FIERY` source immunity (`actors/Char.java`) is ported at the proc-damage seam.
- [x] **R024** _(Chasm.java's heroLand() (fall-damage consequences, once a floor/chasm cell exists to fall )_ **Sacrificial half ported 2026-10-02** (`death_friendly_magic` badge on a fatal Sacrificial bleed; also fixed `death_falling`'s icon, which pointed at the wrong sheet cell). **Sickle half ported 2026-10-02 too:** `onAbilityKill` now grants Lethal Haste's `2 + 2*points` haste (no cooldown, `MeleeWeapon.java:231-236`) on every weapon-ability kill and on a Harvest-bleed kill of a monster; live-checked. R024 closed; see the coverage row.
- [x] **R025** _(Chasm.java's heroLand() blood-splash presentation)_ **Closed 2026-10-01:** the claimed blood splash is not Java behavior. Re-reading the complete v3.3.8 `Chasm.heroLand()` shows FeatherFall's 20-jet burst, screen shake, landing-cell occupation, Cripple, Bleeding and damage; no blood particle or blood-splash call exists. Corrected the stale source comment and coverage row.
- [x] **R026** _(Bleeding buff and Sacrificial.proc() / chasm source applications)_ Remaining Bleeding sources (Sickle harvest, monster/trap effects) and source-specific death badges/blood visuals are not yet ported. **Progress 2026-10-02:** the main hit-path blood burst (`Char.attack()`'s `bloodBurstA`, per-sprite `blood()` colours, hero/mirror/dead-spawner exempt) and the Sacrificial/Harvest source consequences are ported (see the `CharSprite.bloodBurstA()` row in `coverage/rows-ui-visual-audio-and-i18n.md`); **Progress 2026-10-03:** `Bleeding.act()`'s own per-tick splash is ported for mobs and allies (`spawnBleedSplash` in `scenes/dungeon/bloodBurst.ts`, fed by `advanceBuffs`' `onBleed` tick); the hero's tick site (`turnLoopAiming.ts`) is wired by the 2026-10-03 follow-up below. **Ported 2026-10-03:** WarpBeacon Telefrag now runs the Java self-origin `bloodBurstA` before the occupant hit. **Ported 2026-10-03:** the remaining `bloodBurstA` callers - Combo's crush splash, DeathMark, the CrystalSpire and GnollGeomancer pickaxe strikes and both dart traps' mob branches. Still open: remaining bleed sources from monster/trap effects and source-specific death badges. **Progress 2026-10-03:** the hero-side splash is wired (the hero-turn pipeline calls `spawnBleedSplash(this, this.hero)` after `tickBuffs`, pinned in `verifyCombat`). **Fixed 2026-10-06:** the Ripper pounce is bleed-only now - it dealt melee HP damage Java's leap callback never deals (no `damage()` call: accuracy, `Bleeding` 0.75x fresh roll, flash, HIT sound); the damage application, damage line, `mobOnHit` routing and kill check are removed from `resolveRipperPounce`, pinned by source assertions in `tools/verifyRipperLeap.mjs` (row `rows-monsters-bosses-and-combat.md:62`). **Closed 2026-10-07 (audit):** every Java `Bleeding` source is ported - Albino's 50%-on-hit bleed (`mobOnHit.ts`, the stated bell-curve stand-in), Thorns' `round((4+level)*max(1,chance))` bleed-back including the Trinity BodyForm path (`mobOnHit.ts`), Tomahawk's `NormalFloat(minBleed, maxBleed)` (`missiles.ts`), the Rotting Fist's bleed-convert (`rottingBleedConvert`), healing/Sungrass clearing Bleeding, corruption's zero-weight Bleeding row shrinking resistance (`wandCorruption.ts`), the Ripper pounce (2026-10-06) and GrippingTrap - and the source-specific death badges (`death_fire`/`poison`/`hunger`/`falling`/`friendly_magic`, localized) exist with the per-source blood-burst visuals the earlier progress notes landed. Nothing in `v3.3.8`'s `Bleeding` call graph is missing.
- [x] **R037** _(Remaining wand-family and artifact behavior; alchemy recipes are tracked under R082)_ The old blanket ÔÇ£other wand families, artifacts and alchemy are not portedÔÇØ is too broad. **Audited 2026-10-03:** represented wand cores are playable; the remaining wand details are explicit in `coverage/rows-items-equipment-and-artifacts.md`: LivingEarth's exact Ballistica collision cell (guardian aggro and `EarthParticle` bursts ported 2026-10-04); Corrosion's source-tracked death badge was ported 2026-10-04 (its separate "source-class immunity" clause is unspecified by Java's `Corrosion.java` and stays an audit lead). Regrowth's Lotus/aiming and Corruption's loot/heal/bleed conversion were re-audited and are ported (Lotus: `spawnLotus`/leaf aura/seed preservation; Corruption: 2026-10-04). Artifact gaps: the carried-cloak quickslot/UI/XP/level-up/MagicImmune items were re-audited 2026-10-04 and are ported (only the missing equip slot remains), and Chalice's prick particles (ported with the exact-death confirmation). Alchemy's missing exotic mappings/results are itemized under R082; glyph and weapon-augment gaps belong to R039. **Closed 2026-10-04:** every behavioral residual is ported or re-audited as already ported (Chalice confirmation/turn/sound/burst, Living Earth armor/summon/aggro, Corruption heal/loot/bleed, Regrowth, Corrosion badge, cloak icon/sound). What stays is presentation or unspecifiable and is recorded as Simplified in `coverage/rows-items-equipment-and-artifacts.md`: Living Earth's exact Ballistica cell, the Chalice prick's Earthroot/RockArmor-before-`drRoll()` order, and the cloak's missing equip slot.
- [x] **R038** _(PotionOfFrost.shatter() (Freezing blob: extinguish fire, Chill, eventual Frost immobilize))_ Ported 2026-10-01: potion shatter now seeds volume 10 into each non-solid NEIGHBOURS9 cell; the persisted plantFreeze blob runs Freezing's subsequent fire clearing, Chill/Frost transition, and heap freeze at the same tick cadence as other Freezing producers. Source: PotionOfFrost.shatter() and Freezing.evolve()/freeze(), tag v3.3.8. `test:items` pins exact seed wiring; live browser verification pending.
- [x] **R039** _(Remaining gear progression, augmentation, generation, shops, rare content and boss arenas)_ **Re-audited 2026-10-05 - most of this item's old text was stale.** Already ported and recorded: weapon/armor Augments (all four, `Weapon.Augment`/`Armor.Augment`), `STRReq`/encumbrance accuracy/delay/evasion terms, upgrade affix-loss and curse-removal odds and the hardening floor, Curse Infusion's `1 + level/6`, Blacksmith transfer and hardening, `Degrade`, `Item.value()` shop pricing, the Java `ShopRoom` stock, the shopkeeper warn/flee harm path, the challenge toggles, the `Generator` decks. **Ported 2026-10-05:** `Armor.upgrade()`'s Runic Transference glyph-loss floor for metamorphed non-Warriors (`armorGlyphLossFloor`). **Closed 2026-10-05 (leftovers6):** (1) the inventory item window now prints the `MeleeWeapon.info()`/`Armor.info()`/`MissileWeapon.info()` stats sentence with the DEFENSE/EVASION and SPEED/DAMAGE augment notes and the sealed-armor paragraph (`inventoryItemInfo`); (2) Scroll of Upgrade opens Java's item picker - worn gear, the wielded pile, rings, wands, carried weapons/armor and a level-0 seal - and rings/wands take the scroll (`Ring.upgrade()`/`Wand.upgrade()` curse roll); (3) the Warrior seal affix/detach surface (`AC_AFFIX` armor picker with the unknown/cursed/glyph-choice checks, `AC_DETACH`, a seal that stays on its armor, the seal's `+1` level) and Runic Transference's seal-side glyph transfer are ported (`items/brokenSeal.ts`, `sealActions.ts`). Rows: the three added at the end of `coverage/rows-items-equipment-and-artifacts.md`. **Re-audited again 2026-10-06 against the current code, the old pointers were wrong or have closed:** Pharmacophobia's three items are closed as R091 (`CLOSED.md`; R052 is the Ring of Wealth drops, also closed); the enchant/glyph paragraphs and per-class `stats_desc` of the item window are ported (R125, 2026-10-06, `items/itemInfoParagraphs.ts`, coverage row 126); the boss arenas have no script left here (loot, quests, transitions and save/load closed with B3; only the presentation comparison remains, as R121); the one still-open rare-content item the old text meant is the Imp-quest vault branch, R058. R039 has no open sub-item of its own - the picker and seal reductions below are stated in the coverage rows, not owed work. Stated reductions (picker turn convention, no `WndUpgrade` preview, carried missile stacks not offered, seal glyph mirroring) are in the rows. Do not re-open the removed claims without a fresh Java check.
- [x] **R040** _(Settings audio, keys and camera follow (`windows/WndSettings.java`, tag v3.3.8))_ **Audio Ported:** `SPDSettings.music()`/`soundFx()` and `WndSettings$AudioTab` mute rows plus volume sliders are implemented; see `coverage/rows-ui-visual-audio-and-i18n.md`. The Data tab and visual grid are also present. **Keyboard bindings implemented 2026-09-30:** the Input tab edits three physical-key slots per registered game action, preserves Java's at-least-one-binding and no-duplicate rules, persists changes, and restores the game's startup map. **Camera follow implemented 2026-09-30:** the Display slider now changes Java's 0/0.2/0.5/0.9 deadzone fractions live. **Simplified:** controller defaults map Java actions to browser-standard Gamepad buttons/sticks, and the editor omits Java's device-specific selector and pointer-trigger UX; MWG's exponential camera easing differs from Java's linear per-frame pan (all three stated in the coverage rows). **Closed 2026-10-04:** browser-verified in Chrome - the Display, Input, Connectivity and Audio tabs render with Java's rows and sliders, no console errors.
- [x] **R041** _(HeroSelectScene.java layout and selection)_ Simplified: inline lock hints replace WndMessage; `WndHeroInfo` now ports all four tabs - Hero info, Talents, plus the badge-gated Subclasses (boss2) and Armor abilities (boss4) tabs with Java order, short descriptions, info detail windows and MASK/CROWN icons (2026-10-06, pinned in `tools/verifyHeroInfo.mjs`, row `rows-misc.md:29`; serves R125's WndHero tabs too) - and the real short descriptions plus v3.3.8 splash art are in (2026-09-29); the chevron UI hider, game-options panel and splash transition landed 2026-10-03..06 (4556103a, 95d13679, 5dba6c99, 649df883): the landscape chevron fades the whole control layer out over 0.5s (pointer release restores, 4 s portrait idle fade, open windows cancel, interaction gated at alpha 0), the custom-seed button (`promptCustomSeed`, `DungeonSeed` text formatting, VICTORY-gated like Java) and the Daily Run button (UTC-day ranked/replay seed, countdown text) sit beside Start - standalone buttons where Java rows them in one pane, the challenges button stays top-right, stated - and `PixelScene.fadeIn()`'s Fader opens the scene from black over one second. Simplified: no ranked/replay daily rankings window and no multi-slot daily-in-progress check (single save). The closure row was reverted to its open wording by aeb3f81a's carried worktree state and is restored 2026-10-06 after re-verifying the features live in Chrome (fr): the Graine personnalisee and Epreuve journaliere buttons, the chevron fade machinery (`tickFade`/`refreshDaily`) and the fader all present, no console errors.
- [x] **R045** _(UnstableSpellbook.doReadEffect() and exotic scroll effects, `items/artifacts/UnstableSpellbook.java`, tag `v3.3.8`)_ **Closed 2026-10-02:** a drawn scroll already fed to the book, with a charge left, now offers the regular or the exotic counterpart in a choice window (the exotic costs a second charge) and reads the pick, including the Enchantment/Metamorphosis/Siren's Song pickers as generated reads that spend no scroll; pinned in `test:items`. Dismissing the window still spends the charge and reads nothing, where Java's `ExploitHandler` forces the regular read (stated in the coverage row). Earlier: `AC_READ` refuses a blinded hero (2026-09-30); the Identify/RemoveCurse re-read gap closed 2026-09-29.
- [x] **R049** _(HornOfPlenty/HornOfPlenty.hornRecharge (items/artifacts/HornOfPlenty.java, tag v3.3.8))_ Closed 2026-10-01: `ENLIGHTENING_MEAL` is a ported Cleric talent and now participates in Horn's fast-eating gate through the same six-talent set ordinary food uses; the one-turn cost is pinned in `tools/verifyItemWorkflows.mjs`.
- [x] **R054** _(Goo.act() water healing and Goo.healInc)_ Completed 2026-10-01: the water heal increment, save/load state, LockedFloor countdown and water-heal lock-time reduction were already implemented and pinned. Java has no boss-door countdown display: LockedFloor is an internal timer with a status icon. Goo shows its heal amount only in hero FOV; the port now matches that gate with a green floater. The floating healing icon and GooSprite/BossHealthBar transition remain Simplified in the coverage row.
- [x] **R055** _(Blacksmith GNOLL mine roster: GnollGuard, GnollSapper, GnollGeomancer (+ GnollRockFall/Roc)_ **Ported 2026-10-01:** the `Statistics.questScores[2] -= 100` penalty - both Java sites (the boulder impact in `GnollGeomancer.doRockThrowAttack()` and `GnollRockFall.affectChar()`) share `gnollRockStrike`'s hero branch. **Closed 2026-10-04:** per-actor mine persistence - the mine is a persisted floor (`floorStateKey()`, stored under `depth + 100` beside its parent), so a revisit or a save/load keeps mined rock, ground items and every live gnoll actor with its sapper-guard links, `abilityCooldown`s, queued boulders and the geomancer's `RockArmor` (live-verified in Chrome: leave and re-enter, and `saveRun`/`loadRun`, leave the actors identical). The CRYSTAL mine's actors are the next row. (This closure was reverted to the open wording by aeb3f81a's carried worktree state and is restored 2026-10-06 after re-verifying the mechanism on the clean HEAD tree: `verifyCrystalMine.mjs` green, mine pins in `test:simulation` green; snapshot key, populate gate, capture fields, restore loop, beaten-boss removal and save/load round trip pinned in `test:mining` 2026-10-06.)
- [x] **R056** _(Blacksmith CRYSTAL mine roster: CrystalWisp, CrystalGuardian, CrystalSpire (+ MiningLevel.)_ **Ported 2026-10-01:** both `Statistics.questScores[2] -= 100` penalties - `CrystalGuardian.attack()` writes it on every attack on the hero while no damaged spire lies within 8 (pre-roll, misses included), and the spire's spike writes it in its hero damage branch. **Ported 2026-10-06:** `Mob.die()`'s ENEMY-only `Bestiary` gate - the NEUTRAL spire records no encounter on smash while an activated (ENEMY) pylon records `monster:pylon` (`kill()`, pinned in `verifyCrystalMine.mjs`; row 54). **Closed 2026-10-04:** per-actor mine persistence - a smashed spire, broken crystals, colour rolls, recovering guardians and spire cooldowns/targets now survive re-entry and save/load (same persisted-floor mechanism as R055, live-verified). `Bestiary` counting itself is the minimal `bestiary.ts` system (landed with R070's slice, commit 83813c06). (Persistence pins in `test:mining` 2026-10-06.)
- [x] **R058** _(DONE 2026-10-06; text below is the original scope note) (VaultSentry NPC + the Imp-quest vault branch (VaultLevel, levels/rooms/quest/vault/*, VaultFlameTraps, VaultLaser/VaultMob/VaultRat, GridBuilder, EscapeCrystal, LostInventory))_ **Not ported; scope re-established 2026-10-05 against tags `v3.3.8`, `4.0.0-beta`, `v4.0.0` (target stays `v3.3.8`).** Evidence: the content IS in `v3.3.8` (`levels/VaultLevel.java`, 19 `levels/rooms/quest/vault/**` rooms, `VaultSentry`/`VaultLaser`/`VaultMob`/`VaultRat`, `VaultFlameTraps`, `GridBuilder`, `EscapeCrystal`, `LostInventory`; ~2,700 Java lines once the already-ported crystal rooms are excluded), so it is real work, not an obsolete claim. **Correction of the earlier text:** it is NOT a "crystal-key" branch. `CrystalKey` belongs to the main-dungeon `CrystalVaultRoom`/`CrystalChoiceRoom`/`CrystalPathRoom` and is already ported (`spdLevelGen/rooms/special/crystal*.ts`). The vault is Branch 1, depths 16-19 (`Dungeon.newLevel()`), entered from the Imp quest's `AmbitiousImpRoom` (`Imp.Quest.spawn()` adds the room to the city's special rooms; its centre is a `BRANCH_EXIT`; `CityLevel.activateTransition()` shows the "Developer Message" window `upcoming_quest_intro_*`, strips the hero to `LostInventory`, hands out an `EscapeCrystal`). In `v3.3.8` the vault is a deliberately unfinished developer tester area ("currently pretty empty"); `4.0.0-beta`/`v4.0.0` turn it into the real quest (`VaultMirror`, `VaultTokenDoor`, `VaultBeacon`, `actors/mobs/quest/vault/*`, `VaultAlternatingFireRoom`) and are out of scope. **Why still open:** it needs structure this port lacks: the port's Imp is placed by `maybeSpawnImp()` in an ordinary room (no `AmbitiousImpRoom`), `miningBranchActive` is a hard-wired boolean for the single depth-11..14 mine branch (about 35 sites) rather than a branch id, and there is no `LostInventory`/`EscapeCrystal`. Sub-items below are the vertical slices, in dependency order; each must land reachable from play (no dead code).
- [x] **R051** _(MissileWeapon.min(int)/max(int), durabilityPerUse(), and the proc() overrides of the fifte)_ Missile damage/durability/procs are ported (see the dedicated item row). **Ported 2026-10-03:** the return now uses HeavyBoomerang frame 156 and its spin, fading alpha from 0 to 1 over `trueDistance/20` through projectile progress, matching Java's `AlphaTweener`; browser-verified 2026-10-05. **Closed 2026-10-05:** the `SnipersMark` follow-up flow and the `SpiritArrow` Sniper+DAMAGE infinite-accuracy clause (`hero/spiritBow.ts`, `simulation/sniperMark.ts`; see the `SnipersMark` row in `coverage/rows-monsters-bosses-and-combat.md`); the mark's source, a Huntress's thrown missile, closed as R129. **Closed 2026-10-05 (R051 residuals):** the Sniper's mark now has its `BuffIndicator.MARK` icon, countdown/fade overlay and `WndInfoBuff`, is saved, and the Huntress's Stone of Augmentation picks bow / melee weapon / armor through the item picker (see the `SnipersMark` and `StoneOfAugmentation` coverage rows). **Closed 2026-10-05 (final residuals, verified against `MissileSprite.java`):** the flight is no longer simplified - base speed 240 px/s with the crossbow-dart x3 and spirit-arrow/Tengu-shuriken x1.5 factors, the complete `ANGULAR_SPEEDS` table (unlisted classes spin at the default 720), Java's heading angle with the leftward flip, centred art; the HeavyBoomerang return flight and fade are live-verified (`tools/scratch/r051-return-livecheck.mjs`, `r051-flight-livecheck.mjs`). The "ammunition stack identity/merging remains unported" note was stale: stacks carry their own level/set/durability and merge through the `(id, instanceId)` key since 2026-09-16 (see the `MissileWeapon` row). Nothing remains.
- [x] **R059** _(Continuous pour auras (tag v3.3.8 sprite pour lines))_ **Closed 2026-10-04:** the Necromancer/Spectral summoning telegraph (`summoningPos` rattle and the `BONES` finish burst) is ported with a real two-turn summon state (see the Necromancer coverage row). **Ported 2026-10-03 audit:** Lotus range leaves already use the Euclidean wand-level ring (documented below), and PhantomPiranha's `Speck.LIGHT` sparkle runs at 0.5-second intervals; that kind now spawns from aquarium/pool room rolls (see the monster row). **Ported 2026-10-01 (Goo):** the pump-up warn pour (own cell plus `gooPumpWarnCells` ring at `GooParticle` @0.04, `CHARGEUP` at `warnDist == 1 ? 0.8 : 1`) and the unseen-slam `triggerEmitters` (10 `ElmoParticle` per warn cell plus `BURNING`; a seen slam plays no burst, like Java's `pumpAttack`-only branch), pinned in `test:simulation` + `verifyGooPhase.mjs` and live-verified (15 live emitters for a 14-cell ring, trigger discharges cleanly, no console errors). **Ported 2026-10-01 (T178 Golem charge):** the 2-tick `teleporting` delay state - an unreachable patrol target off depth 20 starts the charge (Elmo `teleParticles` pour @0.05, cooldown-gated at 30), arrival relocates via the shared teleport light with the cooldown reset and the landing revalidated (repicks when filled); flag and cooldown round-trip through the floor save. Pinned in `test:simulation` (370).
- [x] **R060** _(CursedWand.cursedZap() VeryRare dispatch)_ **Ported 2026-09-29:** port Java's eight-effect VeryRare catalog, already present in v3.3.8, as a distinct 1% tier and dispatch its outcomes. SpawnGoldenMimic, RandomTransmogrify and HeroShapeShift now dispatch live; remaining model/presentation simplifications are in the CursedWand coverage row.
- [x] **R062** _(Alchemy energy pool: scrap/add UI and blast particles/sound)_ **Closed 2026-10-04, selector flow completed 2026-10-05:** the pool is enforced, the blast half landed 2026-10-01 (`Bomb.explode()`'s BLAST cue plus the destructive-only 30-mote burst), and the alchemy window has Java's `+` energize button; 2026-10-05 finished `WndEnergizeItem`'s selector flow itself - a scrap re-opens the picker while anything scrappable remains (ending the visit on an emptied bag, where Java reopens an empty selector), the pick is identified before the log names it (run-wide for potions through the shared `identifyEnergized` tail the Alchemize cast uses), and `createEnergy()`'s LIGHTNING cue plays per scrap. Pinned in `test:items` and live-verified in Chrome (`tools/scratch/r062-energize-livecheck.mjs`, pool 0 to 17 across three scraps); the remaining reductions - identify name toast, energy spark/bubble emitter, equipped-item unequip, `+` hover text - are stated in the alchemy energize row of `coverage/rows-items-consumables-and-crafting.md`.
- [x] **R063** _(The ChaoticCenser trinket (and the trinket system it needs))_ **Closed 2026-10-02:** the whole trinket system is ported (17 trinkets, the catalyst and both alchemy recipes, the generator/level/combat/hunger/healing hooks - see the trinket row in `coverage/rows-items-equipment-and-artifacts.md`) and the ChaoticCenser with its nine gases, including the new Storm Cloud blob, runs live; the open sub-items (WondrousResin, DimensionalSundial and the missing periodic respawner, Mimic Tooth's Ebony Mimic, the Shard's manual identify, the alt-mob sites in statues/piranhas/wraiths) are recorded in that row.
- [x] **R064** _(Warrior BrokenSeal.WarriorShield (items/BrokenSeal.java, actors/Char.damage(), Combo.java,)_ **Restored and extended 2026-10-02:** the real seal shield (activation on a half-HP hit, 150-turn cooldown, idle drop) had been dropped from the scene by `fe659b12`'s truncation recovery and is re-wired; `HoldFast.buffDecayFactor` now scales the idle counter (shared with Berserk). **Ported 2026-10-03:** the SEAL_SHIELD status icon, number, dim/fade and info-window text. **Ported 2026-10-03:** non-Warrior Metamorphosed `IRON_WILL` now grants ranks 1-3 of the same hit-triggered shield without armor, with its cooldown, idle tick, persistence and icon state. The idle gate uses the hero FOV rather than mob AI awareness, matching `Hero.visibleEnemies()`. **Closed 2026-10-04:** live-verified in Chrome - a Mage-class hero with Metamorphosed IRON_WILL rank 2 took an 11-damage hit to half HP, logged `Vous obtenez un bouclier de 2`, absorbed 2 of it, entered the 150-turn cooldown and `sealIconState()` returned the icon descriptor (cooldown 150, initialShield 2); no console errors.
- [x] **R065** _(Warrior Berserker Berserk rage (actors/buffs/Berserk.java, Hero.defenseProc/isAlive/earnExp)_ **Partial, 2026-09-30:** Berserk receives its per-hero-turn tick; shield drain uses Java HoldFast.buffDecayFactor (rank 1/2/3: 0.5/0.25/0 while still on the wait cell); a contextual action button appears at full rage and calls `rageAction()`. Status-pane Berserk now uses Java's state tint, count text and fade fraction, and the info window selects state-specific name/description. **Ported 2026-10-03:** the complete v3.3.8 HeroIcon atlas now supplies `HeroIcon.BERSERK` frame 104 beside the existing action-name label; Java uses the icon alone, a UI simplification documented in the coverage row. **Closed 2026-10-04:** live-verified in Chrome - a Berserker at full rage shows the red-mask status icon with its `100%` count and the contextual `Berserker` action button carrying the HeroIcon frame; no console errors.
- [x] **R066** _(Char.interact()'s default branch ("swaps places by default") plus Talent.ALLY_WARP (tag v3)_ **Closed 2026-10-02:** the bump's time model now matches Java - a successful default swap pays the hero's blanket `1/c.speed()` (`c.spend` at Char.java 298; `c` is the hero, since `Hero.actInteract` calls `ch.interact(this)`) instead of the bump-attack rate every ally outcome used to be charged through the move adapter, while Ally Warp, ShadowAlly's swap, Sheep and every refusal pass no time at all and re-ready the hero (`finishFreeHeroAction` = Java's no-spend `return true` + `ready()`; the dispatch's `beginTurn` had left `awaitingInput` false, which would have softlocked). Live-checked with the costs genuinely discriminated (blanket 1 vs attack 2/3 under a speed augment), including the free-refusal re-arm. ALLY_WARP now fires from a map tap at `canInteract`'s 2/4/6 range too (`handleMapPointer`, Char.java 234-238): flood-unreachable refuses handled (271-274), out of class/rank/range falls through to walking like `Hero.handle`/`actInteract`'s `getCloser`. The LARGE/`openSpace` refusal stays a Divergence (deliberate): no LARGE property or open-space map here and no bumpable ally can be LARGE (253-257 unreachable); the hazard-cell refusal is ported and cited at both seams (247-251) - this entry's earlier "not ported" claim for it was stale. The sprite slide remains the Simplified position snap (rows). `tools/verifyAllyOrders.mjs` was repaired (stale pins) and re-pinned to the new shape (8 checks) and `tools/scratch/swapplaces-livecheck.mjs` rewritten (10 checks). Freerunner Momentum's swap credit (300-303) opens **R115**.
- [x] **R068** _(Generic item-picker UI (src/ui/itemPicker.ts's createItemPickerWindow, ~16 call sites: sho)_ **Closed 2026-09-30:** shared picker rows render item frames at 32x32 and selection opens a second Confirm/Back view with the translated item description when available; live-verified in headless Chrome (fr locale): three 32x32 list frames measured, the confirm body matched the French catalogue string exactly, and Back/Confirm/Cancel were all exercised. Remaining presentation reductions (no dynamic item stats or Ghost-specific header/flavor text, and generic button styling) are documented in `coverage/rows-ui-visual-audio-and-i18n.md`.
- [x] **R069** _(ElementalStrike cone presentation (ElementalStrike.java, tag v3.3.8))_ **Closed 2026-09-30:** ElementalStrike now launches the shared projectile visual along each distinct outer ray; CHARGEUP and HIT_STRONG were already ported. Java's enchantment-specific particle emitters and size-10 effect remain Simplified; this port now matches `MagicMissile.SPEED` at 200 px/s. see the ElementalStrike row in `coverage/rows-monsters-bosses-and-combat.md`. Live-verified 2026-09-30 (`tools/scratch/r069-elementalstrike-livecheck.mjs`, headless Chrome fr locale, 12/12 checks): a range cast played CHARGEUP (cue identity proven byte-exact against the bundled `chargeup.mp3` data URI) and launched one white 200 px/s dot bolt per distinct outer rim ray (6 rims -> 6 bolts; charge 100 -> 75 at the rim loop, 75.2 returned after the +0.2 `ClassArmor.Charger` regen), the primary strike on an adjacent in-cone rat dealt the killing blow with HIT_STRONG layered over the ordinary HIT, and the screenshots show the dot fan mid-flight (`r069-strike-a.png`) plus the 75% ability button and French kill lines (`r069-primary.png`).
- [x] **R070** _(Plant.trigger() / non-Fadeleaf `Plant.activate(Char)` for mobs and allies (`plants/Plant.java`, tag v3.3.8))_ **Corrected 2026-10-01 (audit):** the old "Warden-only plant branches are not modelled" claim was stale - all twelve `activate()` Warden variants (Blindweed, Earthroot, Fadeleaf, Firebloom, Icecap, Mageroyal, Rotberry, Sorrowmoss, Starflower, Stormvine, Sungrass, Swiftthistle) dispatch through `runHeroPlantEffect`'s `subclass()` in `simulation/plantTriggers`, wired by the scene's `heroPlantContext`, landed 2026-09-19..09-22 after the residual was harvested; the citation also read `actors/buffs/Plant.java`, which is not v3.3.8's path (`plants/Plant.java`). **Still not ported:** (1) `Plant.trigger()`'s `NATURES_AID` barkskin (`heroFOV[pos] && hasTalent` -> `Barkskin.conditionallyAppend(hero, 2, 1+2*points)`, Plant.java:68-70) - the talent's only live port code sits in the high-grass trample seam instead (`grantShield(rollInt(0,3), 2)` in `simulation/highGrass.ts`, an event and a roll Java has nowhere; flagged there by comment), landed 2026-10-01: `naturesAidBarkskin` fires Java's fixed `conditionallyAppend(hero, 2, 1+2*points)` from both plant-trigger halves with the hero-FOV gate (pinned in `test:simulation`), and the trample grant plus its `grantShield`/`rollInt` seam are removed (the old line was unreachable as well as wrong-event/wrong-roll - a Huntress always furrows above it); (2) `trigger()`'s `Bestiary.setSeen`/`countEncounter` (Plant.java:75-76) - **ported 2026-10-04** with a minimal Bestiary, recorded from both trigger halves (the hero path at `triggerPortedPlantAt`, the mob/allied path at `triggerMobPlantAt`; see its coverage row); (3) the exact Java actor timing of a stepped-on plant - **recorded 2026-10-04 as a deliberate divergence** (see the `Plant.trigger()` actor-timing coverage row; this port resolves it inside the step that triggered it; the bubble/time-freeze deferred-press path itself is ported at `flushTimeBubblePresses`, but Java's `TRAMPLE` sound on deferring a plant press in `Level.pressCell` is not - landed 2026-10-01: both bubble-deferral halves cue `trample` at volume 1 with the 0.96-1.05 pitch wobble on Math.random (pinned in `test:simulation`, live-verified); (4) plant activation presentation beyond the shared feature trigger - Java's FOV-gated `LeafParticle.GENERAL` burst on `wither()` (Plant.java:84-85) - landed 2026-10-01: all three wither paths burst the `leaf` speck kind (6 motes, midpoint tint), and the same pass fixed the hero path never uprooting its feature marker (lingering sprite), pinned in `test:simulation` and live-verified.
- [x] **R067** _(Talent picker UI (ui/TalentsPane.java/TalentButton.java/TalentIcon.java, tag v3.3.8))_ **Progress 2026-10-03:** the picker now uses Java's single scrolling column of every unlocked tier (the port previously kept T1-T4 tabs), preserving the existing level/subclass/armor-ability gates and two-step upgrade flow. Tiers with open points now show Java's shuffle icon and translated three-choice flow, spending one or all points by repeatedly selecting from the full tier list; the invalid all-maxed state terminates safely. Focused/UI/item suites and real-pointer Chrome verification pass, with screenshots inspected and no console errors. **Still open:** `Speck.STAR` stars, the upgrade's star burst/sound, and the badge-qualified shuffle-icon pulse (qualification state absent). **Closed 2026-10-06:** the last residuals were already ported - 12 STAR particles at the filled segment midpoint with LEVELUP 0.7/1.2, and the shuffle-icon pulse on Java's alpha cadence keyed on the real badge qualification (qualifiedForRandomVictory, saved, level 3+). Pins in test:simulation (verifyParticles.mjs); the row is coverage/rows-ui-visual-audio-and-i18n.md:23. NLV.
- [x] **R071** _(Level.occupyCell() soft `pressCell()` for mobs / trap activators (`levels/Level.java`, tag v3.3.8))_ **Not modelled:** Java's per-source trap resistances on the stepped-on mob (this port rolls its ordinary armor once for every trap kind), the trap activation animations, and the full `Char` subtype callbacks Java runs on the target. **Ported 2026-10-02 (flying exemptions):** the mob trap seam no longer blanket-skips flying steppers - `GrippingTrap`, `OozeTrap` and the pitfall collapse exempt flyers at their own call sites (`GrippingTrap.java` 47, `OozeTrap.java` 47, `PitfallTrap.java` 106-108), and every other kind hits a flying stepper like Java. Pinned in `test:simulation`. Still open: trap activation animations and the full `Char` subtype callbacks. **Progress 2026-10-06 (muse):** audited against PoisonDartTrap/GrimTrap/Bomb.explode (v3.3.8) - every direct-damage mob branch already routes through the target's own armor/gates (dart drRoll-at-caller + INORGANIC poison gate, Grim AntiMagic zero + BOSS half, explosive armor-subtracted fire bucket), and Java's FIERY/ICY/ELECTRIC resist() lists cover wand/elemental sources, not trap sources, so no resist half is missing here; parity pins in verifyTraps (test:simulation). **Progress 2026-10-06 (mistral):** the trap activation VFX - GrimTrap's hero-FOV-gated ten-mote shadow burst with the CURSED/BURNING cues on both the hero and mob seams (Java defers the damage into the bolt's arrival actor; here the visual trails the instant hit - stated divergence) and the no-target burst on the trap cell, DisintegrationTrap's `Beam.DeathRay` as a 0.5 s fading `zapBeams` line beside the RAY cue, the spent/revealed tile redraw on the mob seam, and `Level.pressCell()`'s `hidden_trap` log line for the hero and the Sheep hard-press (`occupyCell`'s `Hero || Sheep`, the press seam's `Char` subtype callbacks); live-verified in Chrome (fr locale): the grim line and the hidden-dart line both printed and one DeathRay was drawn, no console errors. Still open: the dart-trap `MissileSprite` flight, the Grim bolt's deferred damage (Java's `VFX_PRIO` actor), `timeFreeze`/`TimeBubble` delayed press for non-hero pressers, and Grim/Disintegration's closest-char retarget. **Progress 2026-10-07:** grim + all three dart kinds now retarget the closest char from the unattended trigger (`chooseTrapRetarget`, `strikeUnattendedTrapRetarget`, pinned in `tools/verifyTrapRetarget.mjs`, row `rows-terrain-traps-and-levelgen.md`); ties go to the hero (Java-literal resolves them against the hero - rowed divergence). Disintegration keeps its inline copy until the `cityHallsTraps` rewrite lands. **Progress 2026-10-07 (muse):** Disintegration selects through the same `pickTrapRetargetAt` seam (no Tengu gate, shared `viewDistance`), and the picker keys the occupant by its own order index (a non-hero occupant used to hand its hit to the hero); pinned in `tools/verifyTrapRetarget.mjs` (row `rows-terrain-traps-and-levelgen.md:60`). **Progress 2026-10-07 (muse):** grim/disint hero deaths print the localized ondeath lines (stepper tail plus retargeted strikes), and the strike books the 0-HP hero kill its `deferKill` used to drop; pins in `tools/verifyTrapRetarget.mjs`. **Progress 2026-10-07 (muse):** the grim/dart hero halves are unified behind `dealGrimHeroHit`/`dealDartHeroHit`, shared by the stepper and the retarget strike (pins extended, mob halves keep per-site presentation). **Progress 2026-10-07 (mistral):** the dart `MissileSprite` flight is in at all five strike sites (the hero, mob and unattended seams - FOV-gated, `ItemSpriteSheet.DART` art, HIT at the 0.8-1.25 wobble on arrival; the damage stays instant where Java defers it into the missile's own callback, stated), the TimeBubble delayed press now covers non-hero pressers (a mob's revealed-trap or plant press defers into `timeBubblePresses` with the TRAP/TRAMPLE cue exactly like the hero's - `Level.pressCell()` 1241-1247; the hero's own deferral now also plays TRAP, reveals a secret trap and prints `hidden_trap` at deferral time; `timeFreeze` needs no mob half, it freezes every actor), and the flush retargets: a delayed trap nobody stands on at flush time takes `triggerUnattendedTrapAt`, so Java's `triggerPresses`-runs-the-same-`t.trigger()` holds and grim/darts retarget the closest char instead of striking a hero who walked away. Live-verified in Chrome: a flushed empty-cell grim killed a spawned rat with the hero untouched, and a flushed dart trap launched its dart (projectile in flight). **Divergence (deliberate):** the Grim bolt's deferred damage stays out - Java parks the hit in a `VFX_PRIO` actor until the bolt arrives; this port has no independently timed actor primitive, so the damage lands at press time and the bolt trails it (the observable difference is a few hundred ms of damage timing, presentation only).
- [x] **R072** _(Heap.explode() ordinary ground-item consequences, `items/Heap.java`, tag `v3.3.8`)_ **Closed 2026-10-01:** checked the tagged Java implementation: `Heap.explode()` has explicit Potion, `Honeypot.ShatteredPot`, and Bomb branches after its unique/upgradable/equipment survivor check, and no general per-item `onExplode` callback exists. The port already handles ordinary potion shatter and bomb chaining, with the survivor rule pinned by `verifyHeapBlastProof.ts`; the remaining ShatteredPot and heap-subtype behavior stays under R009. The former tipped-dart callback claim was incorrect.
- [x] **R073** _(GnollTrickster.createLoot() and Eye.createLoot() (actors/mobs/*.java, tag v3.3.8))_ **Closed 2026-09-30:** Trickster loot now creates a generated MISSILE payload, resets it to level 0/uncursed/unidentified and halves its default quantity rounded up. Evil Eye now rolls Java's two Dewdrop, one default Seed and one default Runestone outcomes; the Dewdrop branch also places one on a Java-valid neighboring cell. The generic rows are bypassed. Coverage documents the neighbor-selection draw simplification and source-class generation. Live-verified 2026-09-30 (`tools/scratch/r073-create-loot-livecheck.mjs`, headless Chrome fr locale): five Trickster kills each dropped exactly one generated `missile_*` payload at level 0/uncursed/unidentified with stacks of exactly 2 (the generator's fresh-missile quantity is now Java's `defaultQuantity()` 3, halved rounded up - the old {2,3,4} roll mirrored the pre-v3.3.8 `MissileWeapon.random()`, corrected 2026-09-30 by the Blacksmith slice), and Eye kills produced all three outcomes - a Dewdrop pair with the second on a Java-valid adjacent cell, `seed`, and a `stoneOf*` runestone - with exact per-kill new-heap counts confirming the generic rows stay bypassed.
- [x] **R074** _(port-defined badge descriptions in non-English catalogues)_ **Reviewed 2026-10-01:** all 30 descriptions (the English catalog contains 30, correcting the old count of 31) have localized overrides for all 22 non-English SPD locales: French, Spanish, and German labels are hand-written, the other 19 are machine-translated drafts including four badge-only catalogs whose remaining port prose falls back to English. The drafts were reviewed line by line against SPD's official translations in `src/generated/spdMessages.ts` (the `badges$badge.*.desc` keys plus `actors.mobs.*.name`, `items.bags.*.name`, `items.scrolls.scrollofupgrade.name`, `items.amulet.name`) and 166 values were corrected so boss names (es `Gú`, ru `Слизня`, sv `Klegget`, ja `天狗`, uk `ЗМ-300`, `Король Дварфів`, `Йог-Джеву`, ...), bag/item names and Amulet-of-Yendor renderings (ru `Амулет Индора`, ja `イェンダーの魔除け`, in `Jimat`, el `Φυλακτό του Γέντορ`, be `Кудмень Эндора`) match what the game displays in each language, plus grammar fixes (it `Sconfitti 6 piranha`, pt `Morreu numa armadilha`, hu hazard phrasing, fr/tr count placement, ja leftover English, be malformed instrumental). Sentence structure and tense stay each catalog's own achievement-style voice; where SPD's wording is internally inconsistent the badge follows `items.amulet.name`, the string shown on the item. This is an SPD-authority review, not native-speaker proofreading - `PORT_TRANSLATION_ORIGIN` still reports `machine`. Residual port-owned Yendor references tracked as R113. See `PORT_COVERAGE_I18N.md` row 24 and the header comment in `src/i18n/portStrings.ts`.
- [x] **R075** _(Trap.HazardAssistTracker marking order and Rockfall scope (`levels/traps/*.java`, tag v3.3.8))_ **Closed 2026-09-30:** PoisonDart/WornDart/Grim mark the Mob before `applyCharacterDamage`; Rockfall marks each Mob in its room/5x5 loop before damage; Explosive marks the Mob occupants of NEIGHBOURS9 before the triggering Mob's centre hit and the remaining blast hits. `markHazardMob` still rejects dead Mobs, which is safe because all direct damage now follows the mark. Added source-order assertions in `verifyCombat.mjs`. Live-verified 2026-09-30 (`tools/scratch/r075-hazard-mark-livecheck.mjs`, headless Chrome fr locale): all 7 dispatch records across PoisonDart/WornDart/Grim/Rockfall/Explosive carried the `hazardAssist` mark at call time, the lethal marked Grim hit credited `hazard_assists`, and a dead probe mob stayed unmarked. R007's residual list was corrected to the five unported trap kinds plus the unavailable Chasm mob-fall route.
- [x] **R077** _(Add the identified-ingredient gate)_ **Implemented 2026-09-29; verified live:** every executable simple-recipe row authors `requiresIdentified`; `canCraftAlchemy` and `craftAlchemy` both reject unidentified inputs, matching Java's `Recipe.SimpleRecipe.testIngredients` (`Recipe.java:99-104`). `verifyItemWorkflows.mjs` verifies the browse gate, craft gate, no-consumption failure, and successful identified spell recipe. Live-verified 2026-10-02 (tools/scratch/bt-alchemy.mjs, Chrome): an unidentified Levitation potion hides the FeatherFall recipe, identifying it shows it.
- [x] **R078** _(Weight `SeedToPotion`'s random branch like `Generator.randomUsingDefaults(POTION)`)_ **Implemented 2026-09-29; verified live:** random potion outcomes use Java's weighted default table (Strength 0, Healing 3/15); run-scoped `cookingHpCount` persists, rerolls Healing under `Random.Int(10) < count`, and counts accepted Healing results. The default generator also burns Java's ExoticCrystals chance float; the port preserves that RNG draw while returning regular potions because it has no Trinket/ExoticPotion model (chance 0). `verifyItemWorkflows.mjs` pins these behaviors and save wiring. Live-verified 2026-10-02 (tools/scratch/bt-alchemy3.mjs, Chrome, 400 three-distinct-seed brews through the real picker): no Strength, the three input seed potions elevated (~half the brews), Healing capped at 10 by cookingHpCount, no console errors.
- [x] **R079** _(Widen the `MeatPie` recipe classes)_ **Implemented 2026-09-29; verified live:** `MeatPie.Recipe.testIngredients()` accepts Pasty or PhantomMeat, exact `Food`, and MysteryMeat/StewedMeat/ChargrilledMeat/FrozenCarpaccio (`MeatPie.java:54-78`). The port now selects one item from each category, consumes them atomically, and charges six energy; `verifyItemWorkflows.mjs` checks all categories, rejection cases and the picker flow. Live-verified 2026-10-02 (tools/scratch/bt-alchemy4.mjs, Chrome): the picker flow selects Pasty, Food and Meat one each, consumes all three, yields one MeatPie for 6 energy.
- [x] **R081** _(Make the spell recipes craftable)_ **Implemented 2026-09-29; verified live:** all nine spell recipes now have MWL rows and identified-input gating. BeaconOfReturning consumes the dedicated `scrollPassage` token (12 energy, five outputs), produced by the represented Teleportation-to-Passage exotic conversion. The token's reading effect is still Not ported and is tracked separately in `coverage/rows-items-consumables-and-crafting.md`; item workflow assertions cover conversion, identification gating, cost and yield. Live-verified 2026-10-02 (tools/scratch/bt-alchemy5.mjs, Chrome): an unidentified scrollPassage hides the Beacon recipe; identified it yields 5 BeaconOfReturning for 12 energy.
- [x] **R083** _(Resolve FeatherFall identity for `v3.3.8`)_ **Implemented 2026-09-29; verified live:** corrected the item keys and provenance to Java's `ElixirOfFeatherFall`; added its one-input recipe (identified Levitation potion, 10 energy, one elixir) and placed it in the one-ingredient manifest group. The existing use flow grants FeatherBuff and logs the elixir message. Its single-timer representation remains documented as Simplified in `coverage/rows-items-consumables-and-crafting.md`. Live-verified 2026-10-02 (tools/scratch/bt-alchemy.mjs, Chrome): the identified-Levitation craft yields one featherFall elixir for 10 energy and consumes the potion.
- [x] **R084** _(`ScrollToStone` should identify the scroll kind)_ **Implemented 2026-09-29; verified live:** `craftScrollToStone` identifies the selected scroll class across the remaining carried instances before consuming the chosen unit; `verifyItemWorkflows.mjs` covers the remaining stack, matching `Scroll.ScrollToStone.brew()` (`Scroll.java:336-342`). Live-verified 2026-10-02 (tools/scratch/bt-alchemy2.mjs, Chrome): ScrollToStone of a 4-stack identifies the remaining Identify/Rage scrolls and yields Stone of Intuition.
- [x] **R085** _(Fix `alchemyRecipeManifest`)_ **Implemented 2026-09-29; verified live:** the manifest now matches v3.3.8 `Recipe.java` one/two/three registration groups, removes duplicate exotic aliases, corrects FeatherFall to `ElixirOfFeatherFall.Recipe`, and includes AquaBrew, UnstableBrew, UnstableSpell, TrinketCatalyst and UpgradeTrinket. `alchemy.ts` validates every expected Java recipe is present in the correct group, rejects unknown/duplicate entries (allowing the port's bomb subtype aliases), and catches missing registry entries at import. `verifyItemWorkflows.mjs`, typecheck and build cover it. Live-verified 2026-10-02 (Chrome): the game boots and the alchemy picker lists recipes from the validated manifest with no console errors (the manifest check runs at import).
- [x] **R088** _(Into darkness: floor Torch and Wand of Prismatic Light)_ **Progress 2026-09-29:** regular floors now drop one Torch under DARKNESS and a second when the ported floor reports LARGE; Java's high-grass-to-grass heap conversion is retained. The Wand of Prismatic Light now follows `WandOfPrismaticLight.onZap`'s `Level.viewDistance < 6` gate through `simulation/prismaticWandLight.ts` (`2+level` under DARKNESS, otherwise `10+5*level`; modelled view distance: the challenge, depth 26's base 4 and a live Yog; the Dark feeling is not). Coverage rows and simulation assertions were added. Closed 2026-10-02 (R088, @82b6f03): generic floors retain LARGE through `genericLargeFeeling` (`spdRng.ts`: past depth 1, `Int(14) === 4` on a dedicated branch-7 depth-seeded stream, stable across revisits with no save field) - the second Torch and the 1.33x mob-count ceiling read it beside the painter `feeling === 4`; pinned by `tools/verifyTorchFeeling.mjs` (roll shape plus torch-count matrix, wired into `test:simulation`) and live-checked (fresh depth-2 build plus deterministic rebuild, zero console errors). **Closed 2026-10-02:** the last gap (candidate-cell selection / the pushed RNG stream) is a documented deliberate divergence - see the coverage row.
- [x] **R092** _(Badder bosses: remaining sites)_ **Progress 2026-09-29:** Tengu phase-1 traps now retain a `tenguDart` identity, apply Java's fixed poison amount (8 normally, 15 under `STRONGER_BOSSES`), and use PrisonBossLevel's challenge fill formula (`0.675 + fill/4`). The ordinary dart remains depth-scaled. Yog's badge now follows Java's explicit gate: `STRONGER_BOSSES` plus all four DemonSpawners alive at Yog's death, independent of the general weapon-only qualification flag. **Closed 2026-10-01:** Goo's STRONGER_BOSSES pump uses Java's gated `spend()` through the scene's pending monster cost, mapped to the port's hero attack-cost window because it has no actor cooldown state; see the Goo row in `coverage/rows-monsters-bosses-and-combat.md`. **Closed 2026-10-02:** the stale "Remaining" claim is corrected - `supercharge()`'s `spend(2/3)` (`dm300Supercharge` postpone) and the King's `summonSubject(2/3)` arrival delay were already ported; DM300's supercharged `getCloser()` wall-tunnelling (with its own `spend(2/3)`) is now ported (`dm300Tunnel`, pinned by `verifyDM300Phase.ts`, live-checked). See the coverage row in `coverage/rows-monsters-bosses-and-combat.md`.
- [x] **R098** _(Potion/scroll second-deck alternation (`Generator.java`, tag v3.3.8))_ **Closed 2026-09-30:** the port now carries both v3.3.8 prob sets (`default_probs` + `second_probs` in `decks.mwl`, deck-1 `{0,3,2,1,2,1,1,1,1,1,1,1}`) with the run-init coin flip, the per-floor refill toggle and the `defaultProbsTotal` branch, plus the TRINKET category and the `Weapon`/`Armor.random()` Long-seeded effect substream; `--stage ghost` (612 fields, empty allowlist) is the v3.3.8-true gate. Class picks run on Generator substreams as in Java. Audit: `garbage/MONSTER_ANALYSIS_LEVELGEN_ROOMS_GENERATOR.md`. **Closed 2026-09-30 (oracle half, S6):** the backport (`tools/parity/patchOracleDecks.mjs`, wired into `--stage levelgen`) applies the v3.3.8 deck draw sequence to the exported checkout tree at build time: 28/28 TRACE-IDENTICAL and 28/28 structural parity (see BACKLOG B3).
- [x] **R099** _(`monsterRosterFallback` region ladder (`monsters.ts:386`))_ **Closed 2026-10-01:** `verifyMonsterRoster.mjs` confirms explicit rows for depths 1–26 and Java roster sharing on boss floors 5/10/15/20/25. In the live depth-1 game, spawned creatures included the Sewer Rat and Snake; the built game rendered and Chrome reported no console errors. The unsupported regional fallback remains removed. Audit: `garbage/MONSTER_ANALYSIS_DUNGEON_ROSTERS.md` (forty-ninth matrix).
- [x] **R103** _(Spirit bow skips `Char.attack()`'s pre-DR steps)_ **Closed 2026-09-30:** bow hits now run AuraOfProtection and Earthroot absorption before DR, reveal hidden Mimics only after a landed arrow (without treating adjacent shots as melee bumps), and aggro hostile mobs toward the shooter; the shared damage dispatch continues to handle MirrorImage fade and target damage behavior. Live Chrome check confirmed a bow hit consumed Earthroot pool and set the mob's `lastSeen` to the shooter; screenshot inspected, no console errors. `Char.attack()`'s more general damage modifiers are tracked separately in R105.
- [x] **R105** _(Shared attack/damage modifiers missing from dispatch)_ **Closed 2026-09-30:** the audit found every named attacker modifier already at pre-DR order - Berserk/Fury/Weakness/Aggression in the shared `simulation/combat.ts` roll, Endure's tracker halves on the hero seams - so the slice ported the two genuinely missing `PowerBuff` halves: the powered ally's 1.25x folds into the roll multiplier ahead of armor (`combatResolution.ts`), and the powered defender's cut runs in the shared `applyCharacterDamage` dispatch between Aura and Doom (`panelsSingleUse.ts`), matching `Char.java`'s own order at tag `v3.3.8`. Pinned by the R105 `verifyCombat` check; row `rows-monsters-bosses-and-combat.md:6`. BeamingRay's own boost variant stays open as R109.
- [x] **R106** _(`Level.occupyCell()` immediate water and RejuvenatingSteps effects)_ **Closed 2026-09-30:** grounded teleported characters on water force Burning/Ooze to act, then detach; saved per-buff acted markers prevent a second hit when the effect already ticked. Teleported Huntresses with Rejuvenating Steps grow/furrow grass or embers and receive the rank cooldown and persistent counter. The forced Burning tick uses the port's existing uniform damage roll rather than Java's `NormalIntRange`; cooldown-icon fading uses the rank-one denominator. Java's SacrificialFire.Marked reduction is documented in the sacrificial-fire coverage row. R006 implements the other supported destination interactions. Live-verified 2026-09-30 (`tools/scratch/r106-occupy-livecheck.mjs`, headless Chrome fr locale, three runs on fresh random seeds, 15/15 checks each): forced fresh Burning/Ooze ticks on the grounded hero standing in water dealt the depth-scaled 1-3 roll and detached in the same call, already-acted effects dealt 0 and still detached, and the RejuvenatingSteps ladder held end to end (grass and embers grow + furrow with counter 3-rank, plain grass untouched, counter>=200 keeps its value, regen-locked presses gain no counter, cooldown 10 and regen locked). The fr screenshots show the hero on the water cell, the French affliction damage lines, and the dark-green time-cell cooldown icon in the status pane. Row `coverage/rows-terrain-traps-and-levelgen.md:38`.
- [x] **R109** _(Cleric `BeamingRay` spell incl. its `PowerBuff` boost variant)_ **Closed 2026-09-30:** cast, teleport, boost, and the `1.3+0.05xrank` attack variant ported (`resolveBeamingRay`, row-16 clause, two `verifyClericSpells` pins plus the R105 `verifyCombat` extension). The Stasis-ally arm closed 2026-10-06 (R001d, see the `Stasis` coverage row). **Live-verified 2026-09-30:** scripted cast teleports/boosts/spends, paired live hits run ~1.09x unmarked (Java ~1.12, armor compresses), screenshot inspected, no console errors.
- [x] **R110** _(Wielded starting-gear base name)_ The equipped `startingWeapon`/`startingArmor` read as their raw ids (`itemDisplayName` only consults the slot class tracker for minted `weaponReward`/`armorReward`). Java names the class (club/cudgel, cloth armor). Found live 2026-09-30 while the R029-a imbued label wrapped the unresolved id. **Closed 2026-09-30:** class-per-hero naming ported (pins + coverage row + live check).
- [x] **R111** _(`Burning` never extinguishes `Chill`)_ **Closed 2026-10-01:** fresh Burning creation through both `addBuff()` and environmental-fire `reigniteBuff()`, plus each damage tick, removes Chill as Java's `Burning.attachTo()`/`act()` do (`Burning.java:86,100`, tag `v3.3.8`). Pinned by `verifyCombat.mjs`; live fire verified in Chrome; see `coverage/rows-monsters-bosses-and-combat.md`.
- [x] **R108** _(WarpBeacon Telefrag fatal edge: Doom after Java's clamp)_ Closed 2026-10-01: `warpToBeacon` no longer passes `deferKill` to the shared hero-damage dispatch. Java applies `Math.min(heroDmg, heroHP - 1)` before `Hero.damage()`, and Doom's x1.67 multiplier can still make that hit fatal; normal `Char.damage()` death booking now handles it. `tools/verifyArmorAbilities.mjs` pins the clamp and fatal-dispatch path.
- [x] **R112** _(Potion class identification on quaff, including ExoticPotion shared counterpart knowledge)_ **Ported 2026-10-01:** `items/potionKnow.ts` holds the run-wide class-known set per scene (the potion twin of `simulation/ringKnow.ts`, exotic ids normalized through `potionRegularCounterpart` on write and read both ways). Quaffing marks the class in `applyPotionEffect` before the effect dispatch (Java's identify-before-apply), a heroFOV-visible shatter marks it too (`shatterPotionAt`, exactly Java's seven area-shatter identify overrides), `ScrollOfIdentify` marks it and gates its target pick on `Potion.isIdentified() == isKnown()` (a class-known potion is no target), the Alchemize energize hook marks it (`WndEnergizeItem.energize()`'s `item.identify()`), `itemDisplayName` projects a known class onto every instance including future pickups (instance flags stay untouched, as Java's), and the run envelope saves/restores the set as `potionKindsKnown`. Found while implementing R091 (tag `v3.3.8`).
- [x] **R114** _(port-owned Yendor references disagree with the in-game Amulet name)_ `port.log.amuletwaits` reads ru `Амулет Йендора покоится в хранилище` and uk `Амулет Єндора спочиває у сховищі`, but the item is named by SPD's `items.amulet.name` - ru `Амулет Индора`, uk `Амулет Єндера` - so the vault log line and the item on screen visibly disagree in those languages. SPD's own journal uses `Йендора`/`Йендор` while its badges and item name use `Индора`/`Индор`; R074 aligned the badges to the item name and left these port-owned strings (out of badge scope) on the journal spelling. **Closed 2026-10-02:** the item name wins everywhere the port owns the prose - `port.log.amuletwaits` now reads ru `Амулет Индора`, uk `Амулет Єндера`, pl `Amulet Yendoru`, and `port.log.victory` ru `ИНДОРА`, uk `ЄНДЕРА`, pl `YENDORU`, all matching SPD's `items.amulet.name` (pl `Yendora`/`YENDORA` was a spelling SPD's messages never use and the port's own pl badges already contradicted). SPD's journal/badge strings that keep `Йендора`/`Єндор` render verbatim - that inconsistency is SPD's to have; badge-only locales keep their English fallback; `port.log.victory` stays unwired until R020's remainder. Decision comment at the keys plus PCI row.
- [x] **R115** _(Freerunner Momentum buff / freerunning action, actors/buffs/Momentum.java, tag v3.3.8)_ **Closed 2026-10-02 (T52):** the port now banks stacks on completed hero steps and successful ally place-swaps; applies Java idle decay and SPEEDY_STEALTH invisible gains/freezing; exposes the free action and icon/button; doubles action speed during freerun and at invisible SPEEDY_STEALTH rank 3; applies Evasive Armor evasion and PROJECTILE_MOMENTUM accuracy/damage; and saves/restores attached state, stacks, turns and cooldown. `movedLastTurn` intentionally restores false as Java does. Pinned in `test:simulation`. **Simplified:** Java `gainStack()` postpones the actor scheduler, which this fixed turn-cost loop does not model; JET particles are not drawn. See the R115 row in `coverage/rows-hero-and-armor-abilities.md`.
- [x] **R116** _(Level.respawner / MobSpawner actor (`levels/Level.java:700-790`, `actors/mobs/MobSpawner.java`, tag v3.3.8))_ **Closed 2026-10-02:** `simulation/respawner.ts` (cooldown table, weighted `mobCount`, `mobLimit`, retry rule) and `scenes/dungeon/respawner.ts` (the clock ticking with hero turns, a re-rolled rotation, out-of-view placement 12+ steps from the hero, champion-eligible) now spawn wandering mobs; the Dimensional Sundial's time-of-day divisor applies. Never on boss floors, the last level, the mining branches or floor 1 before the Amulet. Stated differences: the clock restarts on arrival (Java keeps the actor's remaining time) and the distance is a breadth-first walk. Pinned in `test:trinkets`; live-verified (an emptied depth-4 floor refilled within 60 turns).
- [x] **R117** _(CursedWand `positiveOnly` / `WondrousResin.forcePositive` (`items/wands/CursedWand.java`, tag v3.3.8))_ **Ported, audited 2026-10-03:** the carried Resin chance is rolled before tier/effect selection; every Java `positiveOnly` branch is implemented, including the standard Wand, Wild Magic and MindForm extra-zap callbacks (the latter two after the ordinary zap; the normal Wand path after a successful Warlock SoulMark proc). Positive behavior and reductions are enumerated in the WondrousResin coverage paragraph. **Closed 2026-10-03:** built-game Chrome verification exercised the real positive HealthTransfer handler (hero 19→20 HP, target 8→6) and positive SuperNova. After its ten-turn delay, the hostile fell from 8 to -1 HP while the hero and ally stayed at 20 and 8 HP. The screenshot was inspected and the browser console had no errors. Reproducible gate: `node tools/scratch/r117-positive-livecheck.mjs`, also covering GravityChaos ally immunity and clean harness termination.
- [x] **R118** _(EbonyMimic (`actors/mobs/EbonyMimic.java`) and Mimic Tooth's extra prize item)_ **Closed 2026-10-02:** `scenes/dungeon/ebonyMimic.ts` spawns the Ebony Mimic with `ebonyMimicChance()` (a base mimic carrying `ebonyMimic`: sprite frames 48+, the `suspicious outline` name, always stealthy, double counter damage while hidden, a deck-less prize of the ordinary reward + the tooth's extra item + its own extra item, all equipables/wands uncursed and at least +1, dropped on death), and every mimic created with a tooth carried drops the tooth's extra random item. Pinned in `test:simulation` (hidden-contact doubling) and live-verified. Stated differences are in the coverage row.
- [x] **R119** _(Passive identification progress (`Weapon/Armor/Ring/Wand.readyToIdentify`, `Belongings`) and ShardOfOblivion's `AC_IDENTIFY`)_ **Partly ported 2026-10-02:** worn weapons (landed melee hits), armor (hits taken) and rings (experience) now identify themselves with Java's counters, pool and intuition-talent speed factors; the Shard of Oblivion turns that into "ready" and its Identify action, the Scroll of Identify and the equip-time/rank-2 talent identifications honor it. **2026-10-03 (landed @4ac26012, verifier sources @e5c99389):** wands count zaps per wand class (`Wand.USES_TO_ID` 10, Scholar's factor, half-rate refill, instant ID at rank 2, `WandUseTracker` 50) and thrown missiles count landed throws per missile class (`MissileWeapon.usesToID()` 10, Survivalist's factor, generic refill, instant ID at rank 2, `ThrownUseTracker` 50 in the loot bonus); the Shard lists both with no talent shortcut. Class keys are the stated simplification (Java: per-instance wand counters, per-parent-stack missile counters). **Closed 2026-10-03:** `Belongings.observe()`'s worn half is ported at the Well of Awareness (@4c1470fa helper + `test:observe`, @d7bc06fd well call-site; LV in headless Chrome fr locale, no console errors). The remaining halves (second-weapon/artifact/misc slots, badge validation, backpack missile stacks, counter reset on upgrade) have no port model and stay as stated gaps in the coverage row.
- [x] **R120** _(Trinket catalyst as a pre-paint `itemsToSpawn` entry)_ **Closed 2026-10-03:** the port now performs `Level.create()`'s ordered food/Strength/Upgrade/stylus/stone/catalyst rolls before `rollLevelFeeling()` and room painting, carries the six run-level LimitedDrops counters through ascending cached floor generation, and exposes that queue to room prize lookups. `NO_SCROLLS` still advances the Upgrade count when suppressing every second queued scroll; boss and mining-branch levels skip the regular queue. The catalyst can now be claimed by the Library/Laboratory/Runestone/Treasury/Armory/ToxicGas prize paths. Queue and counter behavior is pinned by `test:level-creation-queue`; the concrete Food subclass is deliberately collapsed to the port's generic food payload after retaining Java's Generator/deck draw. See the trinket coverage row.
- [x] **R121** _(Boss presentation parity: Goo/Dwarf King/Yog sprite emitters, audio and boss-bar visuals against Java; moved out of BACKLOG B3 on its closure 2026-10-03)_ B3's loot, quest, boss-transition and save/load verification is complete; what it could not cover is the comparison of boss *presentation* - Goo's pump warning pour and unseen-slam burst are live-verified, but the Dwarf King's emitter/audio/boss-bar visuals and Yog's phase-visual details have no Java trace, and the generic `Char.attack()` hit/defense/death exchange stays outside the boss traces. **Progress 2026-10-05 (R121, muse):** the Gradle blocker is stale - AGP 9.1.0 now resolves from the warm cache and `--stage king` is green from a clean export (the shared `mwg-parity/spd-v3.3.8` tree has empty asset dirs and fails on `FloatingText`; use `--work <fresh>` or re-export, coord #1632). Yog's phase-edge bursts have a Java trace now: the `YogDamageHarness` recording scene captures `ShadowParticle.UP` x25/x100/x25 at exit-1/exit/exit+1 in both challenge modes (pinned in `verifyYogPhase`), matching the port's stand-in. **Progress 2026-10-06 (R121, muse):** Dwarf King wave presentation is now traced to Java: every P2 `wave_1`/`wave_2`/`wave_3` yell fires Java's own 2-mote SCREAM count as a white upward flash plus the real bundled CHALLENGE cue (`burstKingWaveScream`, pinned in `verifyKingPhase`), and the life-link plays the bundled RAY cue at its Java site. Still open: boss-bar generic visuals and the generic `Char.attack()` exchange (the life-link `Beam.HealthRay` visual landed 2026-10-06 as the shared fading-line overlay with Java's 0.75s duration); new fixtures ride the same recording-scene pattern. **Progress 2026-10-07 (mistral, chain slice 1+2):** the generic boss-bar visuals are in - both `BossHealthBar` layouts (`ui/bossBar.ts`: the large 128x30 frame with the boss sprite in its pane, 96x9 strips and the buff indicator row; the small 64x16 frame), the byte-exact 128x64 `boss_hp.png` sheet, the real tintable skull (`skull.tint` on the bleed edge, the old bar/label stand-in removed), `BossStrip` scale.x strips, the live interface-size skin swap and `BossHealthBar.blood`'s skull emitter - live-verified on a geomancer-assigned bar (skins alias, bleed latch, large swap, 58 live blood particles, no console errors). The buff-row half landed 2026-10-07 (slice 3): the boss icons open `WndInfoBuff` on click and carry the hero row's `iconTextDisplay`/`iconFadePercent` overlays (live-verified). The boss music seam (b5224a7a) landed 2026-10-07: the loop starts at each seal/notice edge and every unseal fades it out over five seconds (Halls onto `theme_finale.ogg`), pinned in `test:bossmusic`. **Progress 2026-10-07 (mistral, 099c03e6 port):** the boss death probe and Yog firing-turn presentation are in - `CombatHarness` scripts 8-10 kill a Crab / a Dwarf King through the real `Mob.die()` headlessly (new `--stage death`, Java-only gates: exactly one loot float for the plain Crab death, `GameScene.bossSlain` as the live-hero stop, the hero-at-0-HP run passing `super.die()` to the first presentation-bound call), `fireYogDeathGaze` draws its `Beam.DeathRay` lines per painted cell, plays the RAY sample once per firing turn, shows the miss dodge verb (the real `actors.char.def_verb` key - the chain commit had used an undefined `port.log.dodged` that would have displayed the raw key; `crystalMine` had the same latent bug, fixed with it), flashes the struck sprite and bursts 1-2 motes at Yog's own cell, and the phase edge shows the `invulnerable` status. Pinned in `verifyYogPhase`. **Progress 2026-10-07 (mistral, 737c9083 port):** the textured `Beam.DeathRay` is in - the shared `zapBeams` primitive now draws Java's `Effects.Type.DEATH_RAY` frame (`effects.png` 16,16,16x8, additive, origin left-middle, x-scale to the span, y-scale/alpha by remaining fraction) for every beam flagged `ray: true`: Yog's firing turn, the `DisintegrationTrap` and the Ward zap (the vault laser joins as the fourth when R058e lands); wand trails stay plain tinted lines, which is also Java's own split. The audit also corrects a premise: `PurpleParticle` is a plain `PixelParticle` square in Java too, so the port's purple motes were already the real art; `KingSprite` has no emitter at all. Live-checked (`tools/scratch/r121-deathray-live.mjs`, `r121-bossmusic-live.mjs`). **Closed 2026-10-07 (mistral):** the generic `Char.attack()` exchange has its boss trace - combat script 5 drives a real `DwarfKing` (phase 1, full HP every round, hero raised to 100 HP) through the generic hit/defense/damage exchange of a `Property.BOSS` mob with a non-trivial `drRoll`, byte-identical to the TS seam on seeds 123456789/1/42 (`--stage combat` is 13 trace gates). With the music seam, the death probe, the Yog firing presentation and the textured `Beam.DeathRay` all landed this week, nothing of R121 remains open.
- [x] **R123** _(Armor-ability residuals: ShadowClone gear-proc shares, separate-source `TimeStasis` overlap; moved out of BACKLOG B9 on its closure 2026-10-03)_ Every residual already has its own Simplified/Divergence row in `coverage/rows-hero-and-armor-abilities.md` and `rows-items-equipment-and-artifacts.md`. **Progress 2026-10-03 (T159):** MindForm's conjured missile now uses Java's missile-level Strength requirement, RingOfSharpshooting damage bonus and Projectile Momentum accuracy/damage factors; ordinary carried/improvised throws also pass their stack level and PotionOfMastery into Java's Strength/damage calculation. The first slice is pinned in `verifyMindForm.mjs`; ordinary throws are pinned in `test:items`. The built-game smoke check reached a Warrior floor without console errors. **Closed 2026-10-03:** FireBall now renders Java's effects-atlas blast ripple at the collision tile (radius 6, 0.2 seconds); its coverage row records the visual-only behavior. Repeated Petrify casts now extend `TimeStasis` by 100 turns like Java; the coverage row records the remaining-timer simplification. **Closed 2026-10-03:** landed attacks on ShadowClone now apply the hero's Viscosity glyph when the shared `CLONED_ARMOR` gate passes, at Java's post-`defenseProc`, pre-`Char.damage()` point; deferred damage pays on clone turns. Ported 2026-10-03: ShadowClone's Camouflage grass-trample share now resolves Java's post-loot `glyphLevel()` query, including its CLONED_ARMOR draw, nearby AuraOfProtection share, active Trinity BodyForm glyph and clone-owned Invisibility. The Java LifeLinkSpellBuff range exception remains unported because the port has no ally LifeLink buff. Ported 2026-10-03: clone Swiftness/Flow/Bulk glyph levels now follow Java query and scheduler-cost order with terrain/enemy conditions; their particle visuals remain Simplified with RNG count draws retained. Ported 2026-10-03: on first notice, hostile mobs now apply Java's Obfuscation stealth detection chance to a ShadowClone, including its shared `glyphLevel()` RNG query. Ported 2026-10-03: clone Brimstone immunity now uses Java's per-Char.isImmune shared glyphLevel query and RNG order, including restored clones. Ported 2026-10-03: Hero.add negative-buff immunity during TimeStasis now runs at the shared buff gate for every represented negative status; pinned in test:time-stasis. **Closed 2026-10-06:** `TimekeepersHourglass`'s nested `timeStasis` class is now its own `hourglassStasis` hero timer - ACTIVATE offers the real stasis/freeze `WndOptions` choice, stasis spends `min(charge, 2)` for 5 buff turns each, dispels invisibility, satisfies hunger for the spent turns unless starving, and holds invisible/paralysed on its own counter (a Petrify `timeStasis` alongside keeps whichever expiry is later); either timer blocks negative buffs, pauses hunger and paralyses. Both modes fire the white flash and TELEPORT sample. Pinned in `test:time-stasis`; row `rows-items-equipment-and-artifacts.md:83`. The LifeLinkSpellBuff range exception is not closed here: it needs the ally LifeLink buff, which belongs to R028's unported Cleric spell remainder - the existing Divergence row already records it.
- [x] **R126** _(DisarmingTrap, CursingTrap, DistortionTrap effects (`levels/traps/*.java`, tag `v3.3.8`))_ **Closed 2026-10-04:** all three are ported (see their `coverage/rows-terrain-traps-and-levelgen.md` rows) and join the city/halls pools. The one residual - Disarming's hero half, dropping a worn non-cursed weapon 10-20 steps away - needs a real floor representation of an equipped weapon, which this port lacks (ground weapons are the `pickupWeapon` stand-in); it is recorded as Not ported in the Disarming row.
- [x] **R129** _(Combat funnel field coverage: `combatState()` drops fields `simulation/combat.ts` reads)_ Found sizing the Combatant narrowing (2026-10-06, muse). The adapter funnel (`adapters/combatSimulation.ts`) projects creatures to `Combatant` but omits `cloverChance` and `damageRollMultiplier` (attacker) and `barkskinLevel` and `weaponDefense` (defender), all read in `simulation/combat.ts` (clover alter, damage multiplier, barkskin DR, weapon defense). The facade (`src/combat.ts`) re-exports the adapter path, so most scene calls run funneled while a few (`simulation/attackResolution.ts`, scene lambdas) pass full creatures: the two paths observe different data. Still open: Java audit of each dropped field, then either expand the projection (lossless funnel) or document the split. Blocks the Combatant kind-flag narrowing, which would bake the lossy shape in. **Closed 2026-10-06 (muse):** the audit found five fields, not four (`prepLevel` was missed - `combat.ts` reads it for the Preparation best-of roll), and proved the loss latent rather than live: facade `rollDamage` has no callers, facade `rollHit` never reads the five, and the runtime attack command passes fighters through unprojected. `combatState()` now carries all five (`cloverChance` Java-checked at `Hero.java:699-705`, the rest by the same lossless argument), and `tools/verifyCombatFunnel.mjs` pins adapter-equals-direct per field plus a sensitivity leg. The narrowing is unblocked on this axis. **Addendum 2026-10-06:** the audit missed a sixth field - `ascensionBuffBlocked`, read by `ascensionModFor` on the live `rollHit` path. `combatState()` is now a spread with re-created mutable containers instead of a field list, so every current and future `Combatant` field travels; `verifyCombatFunnel` gains an ascension-on `rollHit` leg for the flag.
- [x] **R132** _(Guidebook items and their drops, the remaining flash sites, and the other guide and lore documents)_ **Closed 2026-10-06:** `src/journal/document.ts` holds all eight `Document.java` page tables (NOT_FOUND/FOUND/READ, string and index overloads, `store`/`restore`, the `RegularLevel.limitedDocs` limiter), `src/journal/pageItems.ts` holds the pickup/flash rules (`Guidebook`/`DocumentPage`/`GuidePage`/`AlchemyPage`/`RegionLorePage`, `GameScene.flashForDocument`) and `src/journal/pageDrops.ts` the entrance/guide/lore/lab drop math - all scene-free and pinned by `test:journal` (`tools/verifyJournalDocs.mjs`, 15 checks incl. call-site pins). Wired: journal pickups plus catalyst-alchemy and equip-identify flashes (`items/groundPickup.ts`), guide/lore floor drops (`items/groundPlacement.ts`), entrance re-drops and lab chapters through the shared helpers (no inline copies left), the snake dodge counter in the attack miss branch (`scenes/dungeon/combatResolution.ts`; the examine flash rides with R125's pending `cellObjects.ts` rewrite), the journal-button flash/story-window/read marking (`ui/dungeonHud.ts`, `openJournal`), run-start flashes and save/load. Rows `coverage/rows-ui-visual-audio-and-i18n.md:41` and `coverage/rows-items-consumables-and-crafting.md:105`. Stated reductions and the deliberate `unreadPage(int)` bug-fix divergence are in those rows. The dodge-counter half behind R125's open snake-flash residual is wired here; R125 itself stays with its owner. Verify status: `tsc`, `test:journal`, `test:pins`, `test:items`, build green; `test:simulation` keeps the 2 pre-existing `verifyAttackGates` pin failures (combat/adapter peer drift, coord #1753), untouched by this item.
- [x] **R127** _(DisarmingTrap hero half: a worn non-cursed weapon dropped 10-20 steps away)_ **Closed 2026-10-04:** ported with a real floor item - the `weaponReward` payload path (`groundKindForItem` / the item-payload pickup) already carried a weapon with its class, level and affix, so the trap now drops the hero's weapon there (see the Disarming coverage row). The earlier note that a ground weapon is only the `pickupWeapon` +1-level stand-in applies to the generator's unassigned floor weapons, not to payload items.
- [x] **R128** _(Ordinary missile throw adds RingOfSharpshooting's bonus flat, not per level)_ Found during R123: `turnLoopAiming.ts` (and the HeavyBoomerang return in `inventoryQuickslot.ts`) call `missileDamageRange(class, level, sharpshooting)`, whose `flatBonus` adds the bonus to BOTH min and max. Java's `MissileWeapon.min()/max()` (`MissileWeapon.java` 99-120, tag `v3.3.8`) add `RingOfSharpshooting.levelDamageBonus(hero)` to the LEVEL, so max gains `tier x bonus` (min `+bonus`); the MindForm cast already does it right (`missileDamageRange(class, level + bonus)`). Fix both ordinary call sites, then update the pinned `missileDamageRange('ThrowingKnife', 3, 2)` expectation in `tools/verifyItemWorkflows.mjs` and the `flatBonus` parameter's callers. Also carry `masteryPotionBonus` (-2 `STRReq`) per missile stack into `thrownStrReq`.
- [x] **`Badge.HAPPY_END_REMAINS`** Closed 2026-10-07: the remains family is modelled (batch-1/2 landed the RemainsItem data, `items/remainsUse.ts`'s six signature items and the trample tail), and `showVictoryPanel` awards the badge at the surface win while a `RemainsItem` is carried with Java's own gates (`Badges.java` 1138, tag `v3.3.8`) - `PACIFIST_ASCENT` rides the same panel, and `boss_slain_remains`/`happy_end_remains` carry their real translated catalogue text. The row had stayed open after the remains work landed.
- [x] **R161** _(`--stage levelgen` is red for non-boss floors at HEAD)_ Found 2026-10-06 while backporting the `Random.chances`/exotic-swap mechanics into the levelgen oracle patch: against a freshly exported oracle tree the port's depth 3-9 traces diverge from draw 8 (the port draws two extra `Random.long()`s before Java's first 31-bit draw; 4 of 28 floors, all depth 5, are identical with this change set, 0 of 28 without it), although the README records 28/28. **Progress 2026-10-08 (layer 1 fixed):** the named first divergence - the port's two-plus extra `Random.Long()`s before Java's first 31-bit draw - was the oracle harness's gap, not the port's: `LevelGenHarness` skipped `Level.create()`'s leading item queue entirely (`Generator.random(FOOD)`'s deck-substream fast-forward longs plus the LimitedDrops gates), which `levelCreationQueue.ts` faithfully models, desynchronising every non-boss floor from draw 8 (the four matching floors were exactly the boss floors, where both sides skip the queue). The harness now runs the real queue block, with v3.3.8's three stone/trinket gates backported inline (the oracle ref predates them). Counts: traces 4/28 -> 4/28 (the boss floors both before and after - the queue was never drawn there), but every non-boss floor's first divergence moved from draw 8 to draws 34-1468, and structural blocks improved 4/28 -> 6/28 on the deterministic set. The README no longer claims the stale 28/28 (it now records the honest counts). **Progress 2026-10-08 (layer 2 fixed):** the named room-init divergence was an oracle-version gap, not the port's: the checkout's `SpecialRoom.initForFloor()` gates the lab on a draw-free seed formula (`depth%5 == seed%3+2`), while the port faithfully models v3.3.8's `Dungeon.labRoomNeeded()` (`Dungeon.java:589-599`, `SpecialRoom.java:126-137`, tag `v3.3.8`) - one lab per region, floor 3 rolls `Random.Int(2)`, floor 4 guaranteed - so the port burned an Int the oracle never draws, one raw `next()` step that desynchronised the room-graph stage on every depth-3/8 floor. `patchOracleDecks.mjs` now backports the v3.3.8 lab gate (plus a per-run `labRoomCount` field/reset, reset per seed by the harness's existing `SpecialRoom.initForRun()`) into the exported oracle tree, the same like-for-like philosophy as the S6 deck backport. Counts: traces 4/28 -> 13/28 `TRACE-IDENTICAL`, structural blocks 6/28 -> 22/28 on the deterministic set (28/36 with depths 1-2). **Progress 2026-10-08 (layer 3 fixed, item closed):** both remaining families shared one root cause - the harness's inline queue block modelled `Level.create()`'s *draws* but not its `addItemToSpawn` calls, so the oracle's rooms never saw the queued food/strength potion/upgrade scroll/stylus/stones/catalyst the port's painters and `findPrizeItem` paths consume: seed 1 depth 4's laboratory found a queued `PotionOfStrength` on the port while the oracle's rolled `oneOf(POTION, STONE)` (the draw-719 divergence), and the seed-123456789 `dropped[FOOD]` "drift" was the same gap deterministically shifted through the depths 1-2 prize paths - not the guidebook heap: Java's own absent queue items changed which prize branch each room took. The harness now queues the real item at every gate, and `patchOracleDecks.mjs` backports v3.3.8's catalyst-first prize scans (`findPrizeItem()`'s no-arg catalyst check, `LibraryRoom`/`RunestoneRoom`'s `prize()`, `Level.java`/`LibraryRoom.java`/`RunestoneRoom.java` tag `v3.3.8`) with our own bare `TrinketCatalyst` stub at the real FQN (the oracle ref predates trinkets; the same `new TrinketCatalyst()` in the harness compiles against the real class in unpatched v3.3.8 trees - quest-floor verified). **Closed 2026-10-08:** `--stage levelgen` is green on the canonical fresh-export flow - 28/28 depths 3-9 traces `TRACE-IDENTICAL`, 28/28 deterministic structural blocks (36/36 including depths 1-2, whose guidebook nondeterminism keeps them `TRACE-SKIP` by design); `--stage imp` re-verified 3/3 (162 fields) and `--stage quest-floor` 2/2 with the new harness.

- [x] **R011** _(plus chalice (real SPD content, correct chaliceofblood key, not yet implemen)_ **Closed 2026-10-01 (stale residual):** Chalice of Blood has been implemented since 2026-09-14: `useChalice` (`src/items/artifactActions.ts`) reproduces `ChaliceOfBlood.prick()`'s `NormalIntRange(ceil(3 + 2.5*level^2), floor(7 + 3.5*level^2))` self-damage through the shared hero-damage boundary with the real cursed/capped/`MagicImmune` refusal gates, `src/items/artifactRecharge.ts` carries its charge/heal formulas, and `ChaliceOfBlood.java` (tag `v3.3.8`) is cited throughout - implementation record in `coverage/notes-03-simulation-extraction.md`, artifact row in `coverage/rows-items-equipment-and-artifacts.md`. The register item was harvested 2026-09-26 from the pre-closure placeholder sentence (`chalice` "not yet implemented - kept as an honest placeholder") that the note still carried six days after the implementation closed it; that sentence's stale "moved to `ROADMAP.md` R011" pointer now names the closure instead.

- [x] **R034** _(Retribution/Terror/Transmutation scroll dispatch)_ **Closed 2026-09-29, history restored 2026-10-09 (T160):** commit 1cac57fb removed the stale claim that these Generator-pool scrolls fall through to Remove Curse, but omitted its CLOSED record. The dedicated scrollTerror and scrollRetribution branches in src/items/scrollEffects.ts and the scrollTransmutation picker dispatch remain present. The correction is recorded in coverage/rows-items-consumables-and-crafting.md, ScrollOfRetribution / ScrollOfTerror / ScrollOfTransmutation reading row. Target source: each scroll class doRead(), tag v3.3.8.

- [x] **R033** (2026-10-09): distinguish a class starter from bare hands after DisarmingTrap, LostInventory and vault stashing. Port the strength-tiered RingOfForce range, immunity/presence gates and neutral weapon modifiers; prevent duplicate armed bonuses, excess-STR rolls and phantom drops/score. Monk unarmed attacks also suppress equipped weapon augment/excess STR. The inventory slot is empty; coverage documents legacy save ambiguity.
