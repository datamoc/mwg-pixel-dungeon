# CharState migration sites (ROADMAP R128)

Where the kind-flags live that the shared actor taxonomy must absorb. Method:
per-file `git grep -c` over tracked `src/**/*.ts`, measured 2026-10-07 (was
2026-10-06); counts are matching lines per file (roughly one branch site each).
The worktree moves daily - regenerate before cutting a slice.

Totals: `isHero` in 54 files (was ~60), `isAlly` in 44 files (was 48),
`isBoss`/`miniboss` in ~24 files (all low single-digit counts - migrate with
their file's hero/ally sites).

## Migrated since 2026-10-06 (home: `src/simulation/charState.ts`)

- `Char.isHero` (single-flag hero reads, value-identical: the flag was already
  strict): combat.ts surprise-accuracy + clover gates, attackTalentBonuses
  sucker-punch gate (27648-row probe identical), tippedDartEffects
  charged-shot spares + healing pool, cursedWandCast blast hero grant
  (2026-10-06; the `?.isHero` null-safe read at VeryRare gating stays - the
  optional chain is null-safety, not kind logic).
- `!Char.isFoe` for the hero-or-ally branch pair: clericSpellFlows prayer
  extend vs illuminate and hallowed-ground heal vs roots (2026-10-06;
  `target === this.hero` identity reads inside the branches stay - they gate
  hero-only bookkeeping, not kind).
- `Char.isBoss` (boss-or-miniboss pair, Java-spelled as the `hasProp(BOSS) ||
  hasProp(MINIBOSS)` composite in `StoneOfAggression`): the aggression halve
  and the corruption-immunity gate (2026-10-06; the eye-beam twin in
  MM-area `monsterAi.ts` keeps its pair until that region frees).

- `Char.isMob` (38 gates): the `!isHero && !isAlly && !isNPC` triple, incl.
  respawn counts, targeting filters, proc/conversion gates, censer rules,
  death/beckon sweeps, stasis rejection, combo victim, census filters.
- `Char.isFoe` (7 gates): the `!isHero && !isAlly` enemy-side pair (aggression
  both paths, elemental cone, ratsistance, ooze, warding local, eye beam).
  The port's own `foeInCone`/`foeIsEnemy` split backs the foe-vs-enemy divide.
- Negative-buff taxonomy (5 ops on one canonical set): `negativeBuffs`,
  `isNegativeBuff`, `removeNegativeBuffs` (returns detached flag),
  `extendNegativeBuffs`, `hasAnyNegativeBuff`; `buffs.ts` keeps the
  `NEGATIVE_BUFFS` alias. All wake/cleanse/extend/stasis sites share them.
- Spatial tables: `NEIGHBOURS8`, `CIRCLE8` canonical (key, dm300, ripper,
  wandering share them).
- Audited, deliberately NOT unified: the `!isHero && !isNPC` 6-pack (lullaby,
  fear/deepsleep stones, fire cone, both imbues) - Java hits `alignment !=
  ALLY` for Fear and all mobs for Lullaby, so the port's ally-in/NPC-out shape
  is per-rule divergence needing behavior review, not a family. Seventh
  shape-instance 2026-10-06, but Java-MATCHING, unlike the divergent six:
  the sheep-polymorph gates (`cursedWandCast.ts`) mirror
  `SheepPolymorph.valid()` (`!(ch instanceof Hero)`, no BOSS, no neutral
  NPC) - the port cannot spell Java's neutral-only NPC exclusion without an
  alignment concept, so the whole-NPC spare stays as the closest port shape.
- Audited 2026-10-06, same NPC-spare divergence, not a family: the
  `isHero || isNPC` skips in `items/scrollEffects.ts` rage (line 70) and
  retribution (line 226) and `clericSpellFlows.ts` smite (line 425) - Java
  hits NPCs in all three (Rage: every non-ALLY mob incl. neutrals;
  Retribution: every FOV mob unfiltered; Smite: any non-hero char), so the
  port spares NPCs Java would hit. Behavior review pending like the 6-pack;
  no behavior change, no predicate to mint. Fourth instance 2026-10-06:
  hallowed-ground roots spares NPCs (`clericSpellFlows.ts`) while Java roots
  every non-ALLY char - same divergence, same pending review.
- Audited 2026-10-06, deliberately NOT unified: the doom-damage `isNPC`/lotus
  pair (`simulation/buffs.ts` `doomDamage`) - Java amplifies iff the buff is
  present and `!isImmune(Doom.class)`, the King phase gate matches
  `DwarfKing.isImmune()` exactly, but `NPC.java` has no `isImmune` override
  and `Lotus extends NPC`, so neither immunity exists in Java; the pair guards
  states the attach funnel already rejects (`buffBlocked`, no direct doom
  writes, `hasDoom` hero-only), and `verifyCombat.mjs` pins them. Per-rule.
- Not kind reads at all: `ExecuteInputs.isHeroMelee`/`targetIsAlly`/
  `bossOrMiniboss` (`simulation/attackGates.ts`) are a journal-cloneable
  combat-context snapshot (plain numbers for MWG's journal), precomputed by
  the caller - no creature flags to absorb.

## Hot clusters (migrate first, when their regions are free)

| file | isHero | isAlly | region note (2026-10-07) |
|---|---|---|---|
| scenes/dungeon/attackSeams.ts | 27 | 4 | peer R001-badges WIP, untracked |
| scenes/dungeon/environmentFireTraps.ts | 27 | 2 | - |
| scenes/dungeon/combatResolution.ts | 22 | 6 | MM-held |
| scenes/dungeon/turnLoopAiming.ts | 14 | 14 | - |
| scenes/dungeon/actorTurnsHazards.ts | 10 | 16 | MM-touched |
| scenes/dungeon/deathSaveRefresh.ts | 15 | 7 | - |
| scenes/dungeon/hero/cursedWandCast.ts | 10 | 8 | - |
| scenes/dungeon/monsters/monsterAi.ts | 16 | 2 | MM area |
| scenes/dungeon/hero/armorAbilityUse.ts | 6 | 11 | - |
| scenes/dungeon/coreSpawnTiles.ts | 6 | 10 | - |
| scenes/dungeon/hero/inventoryQuickslot.ts | 9 | 7 | - |
| scenes/mobOnHit.ts | 15 | 0 | - |
| scenes/dungeon/bosses/bossLogic.ts | 14 | 0 | - |
| scenes/dungeon/hero/tippedDartEffects.ts | 6 | 5 | - |
| items/scrollEffects.ts | 5 | 4 | - |
| scenes/dungeon/hero/clericSpellFlows.ts | 3 | 4 | - |

## Long tail (single digits each, migrate with their rule)

- `items/`: weaponSpellsGear (done: foe gates, census), stones/talisman/wandEffects
  (2-3 each, pair shapes), the rest 1-2.
- `simulation/`: buffs, combat, attackGates, attackTalentBonuses,
  attackWeaponAffixes and a dozen more at 1-2 sites each - the pure-side
  switches the charState core absorbs first (no scene edits needed). Done:
  aggression gate, stasis gate, mobCount (already shared), combat.ts
  surprise-accuracy + clover gates via `Char.isHero` (2026-10-06, combat.ts
  now flag-free outside comment prose), attackTalentBonuses sucker-punch gate
  (2026-10-06, 27648-row differential probe identical; scene-side builder in
  peer-WIP attackSeams left for its owner).
- Boss flags concentrate in `actors/monsterSpawn.ts` (6), `scenes/monsterSpawn.ts` (4),
  `deathSaveRefresh.ts` (4), `wealthDrops.ts` (4), `monsters.ts` catalogue (3).

## Rules for cutting slices

- Rule-by-rule with pins before and after (per the R128 item); no flag is removed
  without a behavior pin on the migrated rule.
- Respect live regions: check coord claims and worktree heat before each slice;
  MM-held and peer-WIP files go last. Slices through live drift must prove
  HEAD+mine blobs (no peer bytes in the commit).
- Audit Java (`v3.3.8` tag) before minting a predicate for a shape with no
  port-side name; a non-uniform family stays per-rule (see the 6-pack above).
- Done looks like: the table above regenerates empty, `Combatant` carries no
  kind flags, and every migrated rule cites `charState.ts` as its home.
