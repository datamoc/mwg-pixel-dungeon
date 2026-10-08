# TypeScript parity roadmap: open items

Goal: make the TypeScript game functionally equivalent to the Java Shattered Pixel Dungeon implementation, every hero class
playable from the first turn through Yog-Dzewa and the post-victory ascent to a real win.

**Only open points live in this file** (and in `BACKLOG.md`, the ongoing epics). Everything closed is elsewhere:

- closed roadmap sections, progress notes and release-plan history: `CLOSED.md`;
- the per-mechanic record of what is Ported, Simplified or a Divergence (deliberate): `PORT_COVERAGE.md` (an index) and
  `coverage/`; internationalisation in `PORT_COVERAGE_I18N.md`.

**Closing an item:** add the evidence as a row in the matching `coverage/rows-*.md` file (same commit as the code), check the
box, then move the item - with its history - to `CLOSED.md` and delete it here. Never leave a checked box or a progress
narrative in this file. Item categories and the licensing boundary are defined in `CLAUDE.md`.

`tools/roadmap-progress.html` renders progress from this file's open boxes plus the checked boxes in `CLOSED.md` (see its
header). Its parser keys on `## ` headings and `- [ ]`/`- [x]` lines only: keep both forms intact.

## Release plan

- [ ] **v0.2 (planned, not yet tagged)** - the first version this project calls *complete*: every open item below and in
  `BACKLOG.md` closed or explicitly moved to "Not ported"/"Divergence (deliberate)" with no silent gaps, per the Definition
  of done at the end of this file. Its release notes will list the behavioural differences a player might notice, gathered from
  the `coverage/` rows as they close (the draft list is in `CLOSED.md`, under the roadmap history). v0.1 is tagged
  (`0.1.0`/`0.1.1`) - the first playable version.

## Post-victory ascent and class completion

The ascent loop, its badges and its live verification are closed (history in `CLOSED.md`, section 13). Still open:

- [ ] **Unassisted floor-by-floor clear for Mage, Rogue, Huntress, Duelist and Cleric** (only Warrior has one; the other classes
  were verified start-to-victory with injected state, not turn by turn). Owned by the cross-class playthrough task (coord T52).
  **Complexity: L.**

## Open coverage items (extracted 2026-09-26 from `PORT_COVERAGE.md`)

Every entry below is a residual sentence lifted **verbatim** out of a coverage row or audit note that used to keep open work
inside the coverage record; the row now says "open residual moved to `ROADMAP.md` R-nnn" where the sentence was. They were
harvested mechanically by wording ("Not ported", "unported", "remain open", "not yet ..."), so **some are stale**: per
`CLAUDE.md`, re-check each against the code and every available Java source before working it, and delete the entry (moving
the correction to the row's file) when it turns out to be closed. Find the source row with
`grep -rn "<subject words>" coverage/`.

- [ ] **R013** _(Fixed-seed Java-vs-port fixture coverage remains incomplete.)_ The stale broad claim that parity fixtures are simply “open” is corrected: `tools/parity/README.md` now documents fixed-seed Java comparisons for combat, mob stats/loot chances, loot, quests, level generation, rewards and boss damage/phase seams. **Still open:** broaden those fixtures to gameplay paths outside the current harnesses, especially end-to-end action/actor turns, inventory/equipment, status effects and UI/presentation; each harness currently compares a bounded mechanic seam and documents omitted integration or visuals. **Progress 2026-10-06:** new `brute` stage - the real `Brute/ArmoredBrute.triggerEnrage()` plus `BruteRage/ArmoredRage.act()` decay loops (normal + ascended) vs `bruteRevival`/`bruteRageDrain`/the armored 3-tick gate; deterministic with no RNG draws, so no seed is needed; the heal-detach case is reported as a stated residual rather than gated. **Progress 2026-10-06:** new `dot` stage - the real `Burning/Poison/Bleeding.act()` loops (zero-armor dummy, fixed seeds) vs `advanceBuffs`; every per-tick figure plus the detach tick matches across 8 cases (16 trace checks green, `tools/parityDotTrace.ts`). The hero item-burn and Bleeding-splash presentation branches stay reported-but-ungated reductions. **Progress 2026-10-07:** new `herogear` stage - the inventory/equipment seam's formula extremes, complementing the broad per-class `gear` stage: Java's real `STRReq` grid (one plain weapon per tier 1-5, the Greataxe/Pickaxe overrides, MissileWeapon's -1, every armor tier; levels 0-14; mastery on/off), every armor tier's `DRMin/DRMax` under each augment (the EVASION `lvl > max` collapse included) and the encumbrance powers (`1.5^enc`/`1.2^enc`/`2*enc`), 624 cases vs the port's pure seams (`strReq.ts`, `armorReductionRange`, the `coreSpawnTiles` augmented formula), all green with integers exact and the two pow doubles within 1e-9 (`tools/parity/run-parity.mjs --stage herogear`). **Progress 2026-10-08:** new `cleric` stage - the whole `ClericSpell.getAllSpells()` roster's `chargeUse(hero)` across talent ranks 0-3 plus the Trinity imbue spells' public statics (`BodyForm.duration()`, `MindForm.itemLevel()`, `SpiritForm.ringLevel()/artifactLevel()`), driven on a real headless v3.3.8 hero with injected talent points vs the port's pure seams in `simulation/clericSpells.ts`: 112/112 cases match exactly (`tools/parity/run-parity.mjs --stage cleric`, `ClericSpellHarness.java` + `tools/parityClericSpellsTrace.ts`). The buff-dependent charge overrides (Stasis's free recast, GuidingLight's priest cooldown, Flash's rising Ascended cost) stay unit-pinned in `verifyClericSpells` against the same sources.

  - [x] **R058a** _(Generalise the single-branch boolean)_ Replace `miningBranchActive` with a branch descriptor (`kind: 'mine' | 'vault'`, branch id, depth) in `coreSpawnTiles`, `actorTurnsHazards`, `deathSaveRefresh`, `environmentFireTraps`, `armorAbilityUse`, `beacon`, `transmutation`; behaviour-preserving, pinned by the existing mine verifiers. **Done 2026-10-05:** `src/branches.ts` + `DungeonScene.branch`; "any branch" sites read `inBranch`, mine-only rules keep the derived `miningBranchActive`; see the `PORT_COVERAGE` architecture row.
  - [x] **R058b** _(AmbitiousImpRoom + Imp.Quest.spawn() room insertion)_ City special room 9x9 with the Imp inside, `QuestEntrance`/`EntranceBarrier` custom tiles, `BRANCH_EXIT` at the centre; retire the `maybeSpawnImp()` fallback placement (closes the open B3 RNG-order note on the Imp row). **Done 2026-10-05:** `spdLevelGen/imp.ts` + `rooms/special/ambitiousImpRoom.ts`, `maybeSpawnImp()` removed, `city_quest.png` added, `tools/verifyImpRoom.ts` (`test:imp`); the centre exit refused with `entrance_blocked` until R058c landed (now the Developer Message window).
  - [x] **R058c** _(Entry flow: CityLevel upcoming-quest window, EscapeCrystal; `LostInventory` is not part of the flow)_ Stash/restore the inventory, pause hunger and regeneration (`Hunger.java:70`, `Regeneration.java:118`), `Actor` no-respawn rule, `EscapeCrystal` return teleport. **Done 2026-10-05:** `src/scenes/dungeon/vaultBranch.ts` (window, stash/restore of the belongings, crystal return trip), hunger/regeneration/respawner switched off in the vault, `escapeCrystal` item rows, `tools/browserVault.mjs` live round trip in Chrome and Firefox. Correction of the row text: `LostInventory` is the Ankh-resurrection debuff and is not used by the vault flow in `v3.3.8`; see the `PORT_COVERAGE` row.
  - [x] **R058d** _(GridBuilder + VaultLevel + VaultEntranceRoom/VaultFinalRoom + simple rooms)_ Level generation on the branch-1 seed stream, `VaultLevel.build()`'s ten `randomUsingDefaults` items (uncursed, `levelKnown`), `createMobs()`/`createItems()` overrides, `HighGrass` no-loot rule. **Done 2026-10-05:** `GridBuilder` + `VaultLevel` generation, `tools/verifyVaultLevel.ts` (`test:vault`).
  - [x] **R058e** _(Mobs and hazards)_ `VaultRat`/`VaultMob` AI (investigating state, blind-behind wandering), `VaultSentry` + `VaultLaser` `ConeAOE` scans (needs a port `ConeAOE` visual), `VaultFlameTraps` blob + `VaultLevel.VaultFlameTrap`. **Done 2026-10-06:** `src/scenes/dungeon/vaultActors.ts` (sentries, lasers, `VaultRat` AI, flame blob, overlay), monster rows, live in `tools/browserVault.mjs`; see the `PORT_COVERAGE` monsters row.
  - [x] **R058f** _(Remaining vault rooms and treasure rooms)_ Circle, Cross, Quadrants, Ring(s), EnemyCenter, SimpleEnemyTreasure, AlternatingTraps, Lasers, Long, and the `treasure/*` set (Bookcase, FlamePath, LaserTreasure, ManyScans, Multiple/SingleEnemyTreasure); then replace the "vault branch stays fully absent" guard in `verifySimulation.mjs` with real verifiers. **Done 2026-10-05:** 19 painters in `src/spdLevelGen/rooms/quest/vault/`; the "vault stays absent" guard in `verifySimulation.mjs` is replaced by a "vault actors are ported" check (2026-10-06).

## Definition of done

- Every Java gameplay system has an equivalent TypeScript implementation.
- Every intentional deviation is documented in code and in the `coverage/` rows.
- Fixed-seed gameplay traces produce equivalent results across both versions (`BACKLOG.md` B1-B5).
- `npx tsc --noEmit`, `npm run build`, automated verification, and browser verification pass (`tools/browserTest.mjs`).

See `PORT_COVERAGE.md` for the closed record and its layout.


## Dependency order for the remaining items (2026-10-02 analysis)

Unblockers first - each closes or enables the items listed after it:

1. **R012 exotic potion/scroll families** (closed 2026-10-02: 12 of 12 potions, 10 of 10 scrolls; the slot window closed 2026-10-03) -> unblocked R052 (Wealth mid/high tiers), R045 (exotic scroll effects / Unstable spellbook), R082, the full ExoticCrystals swap and the Storm Clouds / Snap Freeze / Dragon's Breath / Corrosive Gas potions (Storm Cloud blob now exists).
2. **R116 periodic mob respawner (`Level.respawner`)** (closed 2026-10-02) -> unblocked the DimensionalSundial trinket and the wandering-monster pressure the Sundial and resting/search balance assume.
3. **R117 `CursedWand` positiveOnly mode** -> unblocks the WondrousResin trinket (R061 closed the proc tail only).
4. **R118 EbonyMimic mob + Mimic Tooth extra prize item** (closed 2026-10-02) -> finished MimicTooth.
5. **R119 passive-identification progress (`readyToIdentify`)** (worn weapon/armor/ring ported 2026-10-02 with the Shard's Identify; wands and thrown missiles counted 2026-10-03, landed @4ac26012 with verifier sources @e5c99389) -> the ShardOfOblivion's no-passive-ID and manual Identify halves are live.
6. **R120 level-stream prize rooms claiming the trinket catalyst** (closed 2026-10-03; queue before painting).

- [ ] **R124** _(Continue the `SimulationRuntime` migration: the remaining pure rules, then the scheduler/random reconciliation; moved out of BACKLOG B6 on its closure 2026-10-03)_ Thirty-five command types are routed (incl. `trap-trigger`, `on-hit-damage`, `charm-recover`, `shove-step`, `proc-roll`, `hero-mitigation`, `dart-trap-damage`, `fall-landing`, `soak-pools`, `brute-revival`, `life-link-share`, `endure-bonus`, `post-curve-absorbs` and `repulsion-decision`; attack resolution, hero turn, monster turn, hunger step/exertion, hero action plan, movement, search, vertigo step, `attack-gate`, `execute-decision`, `attack-flags`, `talent-bonuses`, `damage-modifiers`, `weapon-affixes`, `glyph-decision`, `defense-cuts`, `natural-regeneration`, `throw-landing`, `buff-apply`, `buff-tick`; each pinned in `test:gates` or its own verifier, with a coverage row in `rows-architecture-mwg-and-simulation.md`). Still scene-bodied, one pure rule plus its pins each: the remaining `attack()` rolls (Friendly, Corrupting, Grim and Lethal Momentum are routed in place since 2026-10-03; their draws never moved, so the stream order is unchanged), monster/ally AI decisions, and the like (fall damage and shop pricing's value rule are pure since 2026-10-03 - the latter as `simulation/shopValue.ts`, not dispatched through the runtime because it needs the MWL content tables; `Mob.Wandering.detectionChance()` is `simulation/mobNotice.ts` since 2026-10-06, likewise undispatched - both scene call sites pass their own `Random` draw). **Random stream reconciled (2026-10-05):** MWG 0.25's `Random.active()` lets the runtime snapshot the same generator that the global `Random` functions draw from; the compatibility check verifies interleaving and restore. The adapter still scopes its richer `SimulationRandom` interface behind `createHandles`, since MWG's raw `Generator` does not expose those helper distributions. `journal: null` remains intentional while callbacks and world queries leave scoped handles that cannot be replayed after dispatch, so journal-complete replay is still open. The runtime also owns a separate `Scheduler` instance: live turn advancement still uses the scene's `Roguelike.Scheduler` through `advanceToInput`, so unifying runtime snapshots with live turn scheduling remains open. **Progress 2026-10-06 (R124, muse):** the `Level.pressCell` trigger gate now rides the runtime as `trap-trigger` (thirty-fifth command, `planTrapTrigger`, pinned in `test:gates`, row `rows-architecture-mwg-and-simulation.md:39`). **Progress 2026-10-07 (R124):** `tools/verifyMobNotice.ts` is wired back into `test:pins` (`e2b6d618` added it and `498c7f26`'s script restructure dropped it, leaving the rule unpinned) and `Mob.Wandering.detectionChance()` finally has its coverage row; `Statue.canAttack()`'s reach half is now the pure `statueCanAttackReach` (`simulation/statueReach.ts` - the scene injects its own straight ray), pinned by `tools/verifyStatueReach.ts` in `test:pins`, with the Java `PathFinder.buildDistanceMap` bend it does not reproduce rowed as a Simplified reduction. (`test:pins` itself currently stops earlier at `verifyBossChallenge`'s ENOENT on the never-committed `src/scenes/dungeon/hero/spiritBow.ts`, pre-existing peer drift from `40c986d3`, untouched here; both new verifiers were run directly and are green.)
