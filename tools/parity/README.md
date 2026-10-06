# Java-vs-TypeScript parity kit (BACKLOG B1, coord T55)

One command rebuilds the Java oracle from source, runs it with fixed seeds and diffs it against this port:

```
node tools/parity/run-parity.mjs                  # all stages (npm run parity:java)
node tools/parity/run-parity.mjs --stage combat   # ~4 min
node tools/parity/run-parity.mjs --stage levelgen
node tools/parity/run-parity.mjs --stage gear     # ~1 min, no RNG
node tools/parity/run-parity.mjs --stage herogear # ~1 min, equipped-gear Char.attack() traces
```

Exit code 0 only when every gate holds. Options and the exact steps are in the header of `run-parity.mjs`.

## What is compared

| Stage | Java side | TS side | Gate |
|---|---|---|---|
| `combat` | `CombatHarness` drives the real `Char.attack()` of SPD **v3.3.8** headlessly (bare Warrior vs Rat/Crab/Dwarf King, no sprites; rounds: plain exchanges, magic, surprise, Bless/Hex/Daze), tracing every raw RNG draw | `tools/parityCombatTrace.ts` runs the same scripted rounds through the pure `resolveAttack` seam with a `Random.java`-formula adapter | scripts 2, 3, 4, 5 x seeds 123456789, 1, 42 (script 5 = a real `DwarfKing` in phase 1 with the hero at 100 HP, the boss `Char.attack()` exchange both ways, ROADMAP R121): outcomes **and** every draw byte-identical (`compare` says `traces identical`) |
| `mobdata` | `MobDataHarness` instantiates every concrete Java `Mob` at depth 1 and samples damage/armor ranges (3000 rolls per mob), using fixed seed 1 | `tools/parity/mobDataParity.ts` compares matched Java classes with `MONSTERS`, `DEPTH_SCALED_STATS`, and `MOB_LOOT` | HP, EXP, max level, attack/defense, damage/armor ranges and loot chance must match or appear in `mobdata-known.json`; undocumented and stale differences fail. Java-only mobs are informational; loot identity, properties, immunities and resistances are not compared. |
| `loot` | `LootHarness` reports `Mob.lootChance()` - the value `rollToDropLoot()` compares its `Random.Float()` against - for 76 cases (plain-field control mobs, the ten `LimitedDrops` decays walked across their counts, and Swarm across three generations) at **v3.3.8** | `tools/parityLootTrace.ts` recomposes the same number from `monsterLoot` + `limitedDropDecay` through the shared `mobLootChance()` the scene's `kill()` funnel runs | every case matches Java's float32 either bit-exactly or within 1e-6 of float32/float64 rounding. `loot-known.json` is the allowlist for documented differences (empty since the swarm-base fix: `Swarm.lootChance()`'s runtime `1/(6*(generation+1))` override is now restored inside `mobLootChance()` instead of composing the authored `0.1667` field), and a documented entry that stops differing fails as stale |
| `quest` | `LevelGenHarness` with `LEVELGEN_QUESTS=true` reports the run-level `Wandmaker.Quest.type` (1 corpse dust / 2 embers / 3 rotberry) after every floor of the same four seeds, resetting all four quests per run exactly as `Dungeon.init()` does, on the **checkout oracle** | `tools/parityQuestTrace.ts` rebuilds each run with `resetPortedRun()` + `primeRunState()` and reads `wandmakerQuestType()` after the same floors | all 36 (seed, depth) lines agree, covering all three quest variants the four seeds roll |
| `levelgen` | `LevelGenHarness` generates floors 1-9 for four seeds on the **checkout oracle** (`0fdcf2b2b`) **plus the S6 deck backport** (`patchOracleDecks.mjs`, build-time, tables from MWL) | `tools/levelgenParity.ts` runs `portedFloor` with the same seeds and draw tracing | the 28 deterministic floors (depths 3-9) are `TRACE-IDENTICAL` and structurally `PARITY` (depths 1-2 stay `TRACE-SKIP`: Java's guidebook pages use an intentionally *unseeded* generator, so even Java-vs-Java is not reproducible there) |
| `ghost` | `GhostRewardHarness` replicates `Ghost.Quest.spawn()`'s RNG sequence per (seed, depth) for 40 seeds x depths 2-4 (spawn gate `Random.Int(5-depth)==0`, `type = depth-1`, tier chances `{0, 0, 10, 6, 3, 1}`, tier deck draw, shared item level, always-rolled enchant/glyph picks, 0.2 keep) at **v3.3.8**, minus the room/position loop (geometry-dependent draws the port places differently) | `tools/parityGhostRewardTrace.ts` runs the port's gate composition + `ghostQuestReward()` on the same seeds with fresh decks | all 612 fields match with empty `ghostreward-known.json` (documented-differences allowlist with stale-entry detection, same convention as loot) |
| `imp` | `ImpRewardHarness` replicates `Imp.Quest.spawn()`'s RNG sequence per seed for 40 seeds (fresh `fullReset`, `Random.Int(20-depth)==0` gates over depths 17-19, depth-switched `alternative`, `do { random(RING) } while (cursed)` + draw-free `upgrade(2)`), minus the room placement (geometry-dependent draws the port places differently); mechanics identical in both trees so it runs on the **checkout oracle plus the S6 deck backport** | `tools/parityImpTrace.ts` runs the port's gate composition + `impQuestReward()` on the same seeds with fresh decks | all 160 fields match with empty `impReward-known.json` (same convention as ghost) |
| `blacksmith` | `BlacksmithRewardHarness` calls Java's own `Blacksmith.Quest.generateRewards(true)` per (seed, depth) for 40 seeds x depths 12-14 (spawn gate `Random.Int(15-depth)==0`, `type = IntRange(1, 2)`, floor-set-3 tier rolls, clash re-roll, shared item level, always-rolled enchant/glyph picks, 0.3 keep) at **v3.3.8**, minus the room placement (geometry-dependent draws the port places differently); no backport needed, the v3.3.8 tree already has the deck mechanics | `tools/parityBlacksmithTrace.ts` runs the port's gate + type composition + `blacksmithSmithRewards()` on the same seeds with fresh decks | all 1350 fields match with empty `blacksmith-known.json` (same convention as ghost) |
| `gear` | `GearHarness` instantiates 31 melee, 5 armor, 15 missile and 77 consumable/bomb/food/stone/misc Java classes at **v3.3.8** and reports tier, `min`/`max`/`DRMin`/`DRMax` per level, `ACC`/`DLY`/`RCH`, `defenseFactor`, `STRReq()` and `value()` (melee/armor levels 0-6, missiles 0-3, scrolls known and unknown); no RNG | `tools/parityGearTrace.ts` reads the same numbers from `weaponCombat()`, `armorReductionRange()`, the `strReq.ts` formulas, `missileDamageRange()` and `itemValue()` (the MWL authored tables) | all 5175 fields (2507 stat/value fields, 2208 `herodef`/`herowep` fields and 460 `tick` fields, see below) match or sit in `gear-known.json` (one documented entry: `MagesStaff.value`); a stale known entry fails. It found Katana defense 3 (port had 4), eight enhanced-bomb and `StoneOfAugmentation` shop values, and `ThrowingStone`'s halved value. 2026-10-06 it also drives the real `Hero` with equipped gear and no RNG: `Hero.defenseSkill()` for 5 armors x levels 0/1/3/5 x augments x STR 7-16, and `Hero.attackSkill()` + `Hero.attackDelay()` for 31 weapons x levels 0/3 x augments x STR 6-16, against `src/simulation/heroSkills.ts` - it found the unrounded hero evasion, the stance-before-armor order and the additive Sword Dance/Furor speed. The same dump also runs the real `Poison.act()`, `Bleeding.act()` and `Burning.act()` on a Crab with a huge HP pool (an invisible bare `CharSprite`; Poison without one, since `Poison.attachTo()` bursts an emitter): per-tick damage to detachment for 9 poison durations, 6 bleed levels x 3 seeds and 8 depths x 3 seeds of burning, seeded like `Random.pushGenerator(seed)`, against the port's production `advanceBuffs()` - 460 fields, all identical (no port error found; the stage pins them) |
| `herogear` | `CombatHarness` scripts 6 and 7 (the `combat` bout against a Crab) with a **real equipped weapon and armor** assigned into `belongings` and `Hero.STR` set at **v3.3.8**: 6 = `Mace` +2 (ACC 1.28) with `MailArmor` +1 at STR 12 (weapon 3 and armor 1 points under-strength), 7 = `Dagger` +1 with `LeatherArmor` +2 at STR 14 (excess-strength damage bonus, no penalty); plain, magic and surprise rounds, every raw RNG draw traced | `tools/parityCombatTrace.ts` scripts 6 and 7: the hero is composed from the port's shared formulas (`weaponCombat()` min/max/ACC, `armorReductionRange()`, `strReq.ts` encumbrance helpers, `canSurpriseAttack()`) and run through the same `resolveAttack` seam | scripts 6, 7 x seeds 123456789, 1, 42: outcomes **and** every draw byte-identical. It found three real port errors (2026-10-05): the excess-strength damage bonus was a uniform `IntRange(0, exStr)` where `MeleeWeapon.damageRoll()` rolls `Hero.heroDamageIntRange(0, exStr)` (a clover-aware triangular `NormalIntRange`); the under-strength accuracy penalty divided the finished hit roll instead of the attack-skill stat (`Hero.attackSkill()` is `max(1, round(skill * accuracy * ACC/1.5^enc))`, then `Random.Float` of that); fixed in `rollHit`/`rollDamage`. Not compared: enchantment/glyph procs, the delay (`1.2^enc`) penalty, ring/talent accuracy terms, `Hero.defenseSkill`'s final `Math.round` and Momentum/augment evasion terms (the harness hero has none), weapon `defenseFactor` above 0 |

The levelgen oracle is the SPD checkout's own tables, not v3.3.8 (decision recorded 2026-09-26 with B2: the port's room
tables are byte-identical to the checkout's; v3.3.8 has a different room roster and matches nothing).
The Ghost stage (2026-09-30) forced the port onto v3.3.8 decks; the S6 backport the same day re-pointed the levelgen oracle at those mechanics (checkout rooms + v3.3.8 deck draws), so `--stage levelgen` is green (28/28) and `--stage ghost` stays the v3.3.8-true gate for quests.
2026-09-30: keep the v3.3.8 mechanics).

The `imp` stage also calls v3.3.8's actual `Imp.Quest.complete()` after initializing a stored reward and a nonzero
score. It asserts that Java clears the stored reward, then compares the completion score and completed-state route
in the production TypeScript scene path, in addition to the 160 spawn/reward fields. The NPC confirmation window
remains an explicitly documented UI simplification in the port.

The `blacksmith` stage calls Java's actual `Blacksmith.Quest.complete()` for ten carried-DarkGold/boss-beaten
combinations. The production `blacksmithTurnInFavor()` matches the Java favor and score delta; checks also cover
consuming the ore, retaining the quest pickaxe, completion state, and the 2500-favor free-pickaxe threshold (60 completion fields),
in addition to its 1350 spawn/reward fields.

The `tengu` stage calls Java's actual `Tengu.damage()` for 102 HP-bracket cases and nine FIGHT_START half-HP
phase-edge cases (360 compared fields total). The phase fixture's `PrisonBossLevel` subclass records the real
override's `progress()` call and switches to FIGHT_PAUSE; it does not run arena map/layout presentation.
The companion Chrome check `node tools/verifyTenguArena.mjs` drives the port's full cell-start, pause-to-arena
handoff, arena paint, phase-two bracket jump and saved arena state. Java removes Tengu during the pause map and
re-adds him when the hero reaches the hallway; this port keeps him live and delays its repaint/teleport until the
hero retreats, avoiding actor/sprite removal and restoration during the fight.

The `king` stage calls Java's actual `DwarfKing.damage()` for six phase-2 threshold/clamp cases
(normal and STRONGER_BOSSES), one phase-2-to-phase-3 crossing using Java's permitted
`KingDamager` source, and one phase-3 crossing below 20 HP through Java's own
`Viscosity.DeferedDamage`. It compares HP, phase, summon counters, full-HT barrier, transition yell,
and the boss-bar bleeding flag against `dwarfKingPhase.ts` across eight live cases. The launcher
supplies a real `MobSprite` in a `Group`; the test double replaces camera placement and provides
emitters/yell counting. It does not visually compare the emitter, audio, or boss-bar presentation.

The `goo` stage invokes Java's actual `Goo.doAttack()` for 64 fixed-seed cases: HP 200/201 around the enrage boundary, normal and STRONGER_BOSSES, and seeds 0-15. It checks the Java `Random.Int(2|5)` bound/roll, resulting pump target, attack-animation call, and actor spend against `gooBoss.ts`. Thirty-two more seeded cases call Java's actual `attackSkill()` and `damageRoll()` on a primed Goo; the production seam's doubled accuracy, tripled range, pump reset, badge foul and score penalty match. Four cases call real `Goo.act()` on water twice to trace HP cap, heal increment timing, `LockedFloor`, boss-challenge qualification and boss-bar bleeding. Sixteen seeds call Java's actual `Goo.attackProc()` and compare its one-in-three Ooze attach and unchanged damage with the production chance predicate. The sprite test double replaces only presentation callbacks. Java's status text reports the rolled increment; this port deliberately reports the actual HP gained. The full generic `Char.attack()` hit/defense/death exchange and Goo's five-black-particle hit burst remain outside the trace.

The `dm300` stage invokes real Java `DM300.damage()` for ten threshold cases: normal and STRONGER_BOSSES, every pylon count, threshold crossings and non-crossings, a large hit clamped back to the threshold, and the corresponding `LockedFloor` extension. It compares Java's integer threshold arithmetic, charge entry, final HP and lock time to the production seam. The harness overrides only `supercharge()`'s pylon activation, cooldown and presentation effects while retaining its charged/pylon state changes.

The `yog` stage calls actual v3.3.8 `YogDzewa.damage()` for phase-4 floor/cooldown cases, the dormant phase-0 invulnerability return, and phase-1/2/3 threshold crossings (phase 1 in normal and STRONGER_BOSSES modes). It compares HP and cooldowns to `yogDamageResolution`, then checks the Java phase increment and one regular / two challenge fist-add calls. Fixture overrides skip only FOV map observation and actual fist construction; the trace stops at `CellEmitter.get()` because no live GameScene owns the emitters, so later emitter effects and the post-emitter cooldown clamp are not compared. It also calls actual `processFistDeath()` with no remaining fists and matches phase 5, the -15 summon burst cooldown, and the boss-bar bleed latch to the production final-phase path; the scheduled music/finale callback and live fist-kill integration remain outside the trace.

A companion fixture calls real `CavesBossLevel.activatePylon()` and compares the PylonEnergy direct seed set with `dm300PylonEnergySeeds`, including the row-13 lower bound. It also verifies the source excludes the unique closest neutral pylon. The same fixture calls real `DM300.supercharge()` and `loseSupercharge()` in normal and STRONGER_BOSSES modes, while a test sprite suppresses only animation/status rendering. The actual final activation-count branch is also called: charge ends, Java latches boss-bar bleeding, and the finale callback is scheduled. Java `storeInBundle()`/`restoreFromBundle()` also preserves the final-pylon bleed latch. Browser audio is not compared.

## Coverage map and what remains (ROADMAP R013, 2026-10-05)

| Parity area | Fixture | Status |
|---|---|---|
| Char.attack hit/damage/armor rolls | `combat` | covered, bare Warrior vs Rat/Crab only |
| Mob stats, loot chance | `mobdata`, `loot` | covered (loot identity, properties, immunities, resistances not compared) |
| Level generation, quest rooms | `levelgen`, `quest` | covered for depths 3-9, four seeds; depths 1-2 are unseeded in Java |
| Ghost / Imp / Blacksmith / Wandmaker rewards | `ghost`, `imp`, `blacksmith`, `quest` | covered |
| Boss damage and phase seams | `tengu`, `king`, `goo`, `dm300`, `yog` | covered per seam; presentation not compared |
| Weapon/armor/missile stats, STRReq, shop `value()` | `gear` | covered 2026-10-05 |
| Hero damage/accuracy/defense with a real weapon and strength bonus (`Hero.damageRoll`, `attackSkill`, `drRoll`) | `herogear` | covered 2026-10-05 for Mace/Dagger + Mail/Leather at one over- and one under-strength STR (see the stage row); other classes' damage rolls and enchantment procs stay **open** |
| `Hero.defenseSkill` rounding/augment/order, `Hero.attackSkill` accuracy tail, weapon `delayFactor` penalty | `gear` (`herodef`, `herowep`) | covered 2026-10-06 across all 5 armors / 31 melee weapons, levels, augments and strengths (see the stage row); Momentum, Furor and Sword Dance enter as formula inputs but the harness hero has no ring or buff |
| Enchantment/glyph/curse proc chances | `gear` (`enchproc`) | **covered 2026-10-06** for 28 weapon/armor cases at levels 0-8 (600 seeds each; the real `proc()` on a headless hero and sprite-less Crab, seed-by-seed against the port's shared chance functions in `src/simulation/procChances.ts`; it found `Polarized` ignoring the Arcana multiplier). Not compared: `Unstable`, `Grim`, `Kinetic` (no single decision draw), `Overgrowth` (needs a built level), second-stage payload rolls and effect magnitudes; the multiplier is fixed at 1. Curse price modifiers are `value()` terms and are not in this stage |
| Status effects (durations, tick damage, resistances: Burning, Poison, Bleeding, Paralysis, Chill...) | `gear` (`tick`, `duration`) | **partly covered 2026-10-06**: Poison, Bleeding, Burning, Ooze and Corrosion damage ticks on a non-hero target, and the `DURATION` constant of 35 buff classes against `BUFF_DURATION` (it found Paralysis 3 vs 10 and Roots 3 vs 5; the imbue/blob-immunity grants are documented in `gear-known.json`). Still **open**: resistances/immunities, speed/accuracy factors of Chill/Slow/Paralysis, and the hero-side Burning item-burn draws (`Random.Int(3)`, `Random.element`), which need a `Hero.damage()` that tolerates a headless level |
| Actor turn order, `Actor.spend`, hunger/regeneration | none | **open**: `Actor.process()` needs a live scene loop (this port's scheduler is an adapter) |
| Potion/scroll effects, wand charges and zaps, ring/artifact formulas | none | **open**: effects mutate a live level; `gear` covers only `value()` |
| Item generation (`Generator.random()` decks/probabilities) | partly via `levelgen` traces | **open** as a standalone fixture |
| Save/load round-trip | browser gate `tools/verifySaveLoad.mjs` | covered by a different mechanism (no Java bundle comparison) |
| UI, presentation, audio, sprites | none | **not comparable** without a running Java client; the screenshot kit (`tools/parity/screenshots`, `compareScreenshots.mjs`) is the visual route |

## How the Java half is made reproducible

Nothing here modifies your SPD checkout. For each stage the runner:

1. `git archive <ref>` the checkout into a work dir (default `<tmp>/mwg-parity`, reused between runs);
2. copies our harness sources from `java/` (`CombatHarness`, `LevelGenHarness` and their launchers - project-authored, they only call SPD classes);
3. inserts the RNG trace hook (`java/TracingRandom.hook.txt`, our own code) into `Random.java` by text insertion in front of `pushGenerator` and swaps its one `new java.util.Random(...)` for `traceDraws ? new TracingRandom(...) : ...` - it fails loudly if that shape ever changes;
4. registers the Gradle task (`runCombatHarness` / `runHarness`) if the tree lacks it, and runs it offline (`--offline`, needs a warm Gradle cache and JDK 17+);
5. emits the TS traces with the same seed and script and compares.

`--levelgen-tree <dir>` reuses an already-prepared Java tree (for example the checkout itself) instead of exporting one.

## Extending it (B3-B5 consume this)

- **New scripted rounds**: add to both `CombatHarness.java` and `parityCombatTrace.ts` in the same order (they mirror each other) and add the script number to `--scripts`.
- **New traced domains** (remaining boss presentation/integration checks are B3; save/load uses the browser gate `tools/verifySaveLoad.mjs`): add a harness class next to `CombatHarness`, register its launcher in `installHarness`, and a stage in `run-parity.mjs` that emits, compares and gates. Two are already worked examples: the `loot` domain's stage (`LootHarness` + `tools/parityLootTrace.ts`) is a standalone harness whose TS side recomposes the value from the port's tables through production code; the `quest` domain rides the existing levelgen harness under `LEVELGEN_QUESTS=true` because quest rooms roll inside `build()` - that shape fits any outcome the generator itself decides. `loot-known.json` holds documented differences with stale-entry detection in both.
- Known limits: draws are bit-exact but outcomes run in float64 where Java computes float32, so last-ulp flips are what this hunts, not noise; the hero is unarmed (the extracted seam models flat damage only, no weapon rolls).

Licensing: the harness classes are part of this GPL-3.0-or-later port; the exported SPD tree is a build input only and is never stored in the repo.
