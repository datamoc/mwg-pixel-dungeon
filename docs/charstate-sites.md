# CharState migration sites (ROADMAP R128)

Where the kind-flags live that the shared actor taxonomy must absorb. Method:
`git grep -c` over tracked `src/**/*.ts`, measured 2026-10-06; counts are matching
lines per file (roughly one branch site each). The worktree moves daily -
regenerate before cutting a slice: `git grep -c 'isHero\|isAlly' -- 'src/**/*.ts'`.

Totals: `isHero` in ~60 files, `isAlly` in 48 files, `isBoss`/`miniboss` in ~24
files (all low single-digit counts - migrate with their file's hero/ally sites).

## Hot clusters (migrate first, when their regions are free)

| file | isHero | isAlly | region note (2026-10-06) |
|---|---|---|---|
| scenes/dungeon/attackSeams.ts | 28 | 6 | peer R001-badges WIP, untracked |
| scenes/dungeon/environmentFireTraps.ts | 27 | 2 | - |
| scenes/dungeon/combatResolution.ts | 25 | 9 | MM-held |
| scenes/dungeon/turnLoopAiming.ts | 18 | 18 | - |
| scenes/dungeon/monsters/monsterAi.ts | 17 | 3 | MM area |
| scenes/dungeon/deathSaveRefresh.ts | 17 | 9 | - |
| scenes/mobOnHit.ts | 16 | 1 | - |
| scenes/dungeon/bosses/bossLogic.ts | 14 | 0 | - |
| scenes/dungeon/hero/cursedWandCast.ts | 12 | 10 | - |
| scenes/dungeon/actorTurnsHazards.ts | 11 | 17 | MM-touched |
| scenes/dungeon/hero/armorAbilityUse.ts | 11 | 16 | - |
| scenes/dungeon/hero/inventoryQuickslot.ts | 10 | 8 | - |
| scenes/dungeon/coreSpawnTiles.ts | 6 | 10 | - |

## Long tail (single digits each, migrate with their rule)

- `items/`: scrollEffects (7/6), weaponSpellsGear (7/5), tippedDartEffects (6/5),
  armband/beacon/stones/talisman/wandEffects (2-3 each), the rest 1-2.
- `hero/` flows: clericSpellFlows (5/6), skeletonKeyScene, comboMoves,
  elementalStrikeAbility, powerOfMany, monkAbilities, dropThrowScene (1-3 each).
- Traps/panels/mines: panelsSingleUse (4/1), pitfallCollapse, sirensSong,
  trinkets, gnollMine, crystalMine, shatteredPot, levelExplorePercent (1-4 each).
- `simulation/`: buffs, combat, attackGates, attackTalentBonuses,
  attackWeaponAffixes and a dozen more at 1-2 sites each - these are the
  pure-side switches the charState core absorbs first (no scene edits needed).
- Boss flags concentrate in `actors/monsterSpawn.ts` (6), `scenes/monsterSpawn.ts` (4),
  `deathSaveRefresh.ts` (4), `wealthDrops.ts` (4), `monsters.ts` catalogue (3).

## Rules for cutting slices

- Rule-by-rule with pins before and after (per the R128 item); no flag is removed
  without a behavior pin on the migrated rule.
- Respect live regions: check coord claims and worktree heat before each slice;
  MM-held and peer-WIP files go last.
- Done looks like: the table above regenerates empty, `Combatant` carries no
  kind flags, and every migrated rule cites `charState.ts` as its home.
