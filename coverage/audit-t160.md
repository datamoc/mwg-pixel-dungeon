# T160: R001-R069 register reconciliation (2026-10-09)

T160 audits the register, rather than requiring every remaining parity fixture to be implemented.
All 69 identifiers now have a disposition: 67 retain their implementation/correction closure;
R013 remains open with owner `michel/codex/gpt-6` in coord **T179**, and R033 is reopened
with the same owner in **T181**. Focused browser evidence
still owed by the R051/R059/R067 closure records is separately assigned to the same owner in
**T180**. Those gates are not passed by the general browser smoke.

This reconciliation reads the current implementation destinations and coverage records alongside
the prior Java audits (coord DOC51 and the individual closure histories in `CLOSED.md`). It does
not claim to have rerun every historical gameplay/browser test. A closed register item can carry
a documented Simplified/Divergence result; it does not establish complete Java parity.

The target remains `v3.3.8` (`7b8b845`); the available `4.0.0-beta` (`b81422080`)
and `v4.0.0` (`2bb34a4e`) are comparison refs, not replacement specifications. In particular,
R058's v3.3.8 development vault and the later real Imp quest are different scopes. Java's
unimplemented FUNGI quest does not turn R014/R053 into missing live gameplay.

## Corrections

- R011's closure from `5ed540af` was lost from the current archive; restore that existing
  record. `useChalice` and its recharge/regen rules remain implemented. The four relevant
  Chalice/scroll source files have no diff from v3.3.8 to BETA-4; the scroll paths also have
  no intervening v3.3.8-to-v4.0.0 source-history changes.
- R034 was deleted from ROADMAP by `1cac57fb` without a CLOSED entry. Restore the history;
  the three dedicated dispatches remain in `items/scrollEffects.ts`, with the existing
  correction row in `rows-items-consumables-and-crafting.md`.
- R057's archive still said its colours/audio were unported, although `f931142b` and coord
  T177 had closed them. Correct that contradictory closure sentence.
- R033's supposedly unreachable no-weapon case is now represented by DisarmingTrap and
  LostInventory's `startingWeapon` fallback. The armed Force bonus remains on that path;
  reopen the item and correct its code comment/coverage instead of retaining a false closure.
- R017's historical absence claim and R063's no-trinket-carrier row predate the implemented
  exotic scrolls/trinkets. Correct their current documentation; PsionicBlast explicitly zeroes
  a MagicImmune victim's raw damage and the Censer has a real carrier.
- R013's fixture-map summary predates `heroturn`. Update it to distinguish covered
  hunger/regen/Burning curves from still-uncovered actor scheduling and other use chains.
- Duplicate historical entries for R006/R009/R051/R059/R067 remain historical evidence,
  not additional register items. Later progress must be read with earlier closure text;
  explicitly recorded NLV gates remain owned by T180.

## Per-item disposition

Evidence keys link the current row files: [combat](rows-monsters-bosses-and-combat.md),
[quests](rows-monsters-and-quests.md), [hero](rows-hero-and-armor-abilities.md),
[items](rows-items-consumables-and-crafting.md), [gear](rows-items-equipment-and-artifacts.md),
[terrain](rows-terrain-traps-and-levelgen.md), [UI](rows-ui-visual-audio-and-i18n.md),
[misc](rows-misc.md), [architecture](rows-architecture-mwg-and-simulation.md).
Each ID's detailed source methods, reductions and historical tests remain in `../CLOSED.md`
and the named evidence row. Destinations below are relative to `src/`.

| ID | Scope / current implementation destination | Disposition and evidence |
|---|---|---|
| R001 | PowerOfMany, shared damage dispatch | Retain closure; combat. R109 owns BeamingRay. |
| R002 | Environmental damage and shield ordering | Retain closure; combat/terrain. |
| R003 | SummonElemental, imbue/save and scroll hooks | Retain closure; combat/items. |
| R004 | CurseInfusion, staff/bow eligibility and virtual levels | Retain closure; items. |
| R005 | Alarm/Teleportation/Summoning traps | Retain closure; terrain. Failed heap landing deliberately preserves payload. |
| R006 | Frost/Warping/Gripping/Rockfall/Pitfall traps | Retain closure; terrain; occupancy sequel R106 is also closed. |
| R007 | HazardAssistTracker producers | Retain closure; terrain; trap-family work was scoped as R126. |
| R008 | Blandfruit actions/recipe/glow | Retain closure; items; pulse reduction documented. |
| R009 | Heap explosion, pots, tomb/skeleton/remains | Retain closure; items; Disarming sequel belongs to trap scope. |
| R010 | Fire/Web/FurrowedGrass, `simulation/fireSpread.ts` | Retain closure; terrain. |
| R011 | Chalice, `items/artifactActions.ts` / `artifactRecharge.ts` | Restore lost closure; gear and extraction note. |
| R012 | `items/alchemySlots.ts`, `ui/alchemyWindow.ts` | Retain closure; items; modal/UI reductions documented. |
| R013 | `tools/parity/` fixtures | Keep open; architecture; owner T179. |
| R014 | Blacksmith FUNGI-only actors | Retain correction; quests; not in live v3.3.8 quest roll. |
| R015 | Boss/quest/exploration scores, `rankings.ts` | Retain closure; terrain/hero; score pins. |
| R016 | ChampionEnemy death fire | Retain closure; combat; `deathSaveRefresh.ts`. |
| R017 | PsionicBlast MagicImmune guard | Retain harvest correction; items; current scroll implementation supersedes historical absence. |
| R018 | WarpBeacon ability | Retain stale-gap closure; hero. |
| R019 | GnollExile/HermitCrab swaps | Retain closure; combat; historical no-trinket wording predates current trinkets. |
| R020 | Amulet/ascent/surface outcome | Retain closure; terrain; illustrated-scene reduction documented. |
| R021 | Ascension speed/cost | Retain Simplified closure; hero; scheduler follow-up R124. |
| R022 | Four Elemental kits | Retain closure; combat; no invented Blazing buff. |
| R023 | Depth keys, `items/skeletonKey.ts` | Retain closure; gear. |
| R024 | Chasm/Sacrificial/Harvest consequences | Retain closure; terrain/combat. |
| R025 | Claimed Chasm blood splash | Retain source correction; terrain; Java has no such call. |
| R026 | Bleeding sources and death attribution | Retain closure; combat. |
| R027 | DeathMark post-zero-HP branch | Retain correction; combat; read with later DeathMark coverage. |
| R028 | `simulation/clericSpells.ts`, `hero/clericSpellFlows.ts` | Retain closure; hero; quickcast and ally shares are implemented. |
| R029 | Cleric tier-one hooks | Retain closure; hero. |
| R030 | Ally status clocks | Retain stale-gap closure; hero/combat. |
| R031 | BrokenSeal/armor curse-glyph transfer | Retain closure; gear. |
| R032 | Ring effects | Retain closure; gear. |
| R033 | RingOfForce unarmed override | Reopen reachable residual; gear; disarm/lost-gear fallback still receives armed bonus; owner T181. |
| R034 | `items/scrollEffects.ts` Terror/Retribution/Transmutation | Restore omitted closure; items. |
| R035 | Frost potion | Retain stale-gap closure; items. |
| R036 | Wand passive filtering and SoulMark | Retain closure; gear/combat. |
| R037 | Broad wand/artifact/alchemy claim | Retain scoped closure; gear; recipe work separated as R082. |
| R038 | Frost shatter / Freezing | Retain closure; items. |
| R039 | Gear progression/shops/generation/arenas | Retain scoped closure; gear/terrain. |
| R040 | Settings audio/input/camera | Retain closure; UI. |
| R041 | Hero selection/info panes | Retain Simplified closure; misc/UI. |
| R042 | `items/rose.ts`, ghost gear/persistence | Retain closure; hero/gear. |
| R043 | `items/artifactRecharge.ts`, WildEnergy | Retain closure; gear. |
| R044 | `items/talisman.ts`, artifact talent hooks | Retain closure; gear. |
| R045 | Spellbook regular/exotic reads | Retain closure; gear; dismiss behavior documented. |
| R046 | Toolkit warm-up/energy | Retain Simplified closure; gear; carried-artifact gate documented. |
| R047 | `items/beacon.ts`, recharge gates | Retain Simplified closure; gear. |
| R048 | Armband confirmed-target transaction | Retain Simplified closure; gear; callback timing documented. |
| R049 | `items/horn.ts`, fast eating | Retain closure; gear. |
| R050 | `items/chains.ts`, artifact talent hooks | Retain scoped closure; gear; later R028/R029 close talent follow-ups. |
| R051 | `items/missiles.ts`, `hero/sniperMark.ts` | Retain implementation closure; gear; focused specials LV owned by T180. |
| R052 | Wealth bonus generator/counters | Retain closure; gear. |
| R053 | Aggression MINIBOSS membership | Retain correction; items/quests; FUNGI is unreachable in target quest roll. |
| R054 | Goo water heal/LockedFloor | Retain closure; combat; `goo` Java stage covers numeric seam. |
| R055 | GNOLL mine actors/persistence | Retain closure; quests/combat; current persistence pins supersede carried stale state. |
| R056 | CRYSTAL mine actors/persistence | Retain closure; combat/quests. |
| R057 | Shaman colour/zap/debuff presentation | Correct stale archive; combat; T177 done at f931142b. |
| R058 | `vaultBranch.ts`, `vaultActors.ts`, vault room painters | Retain closure; terrain/combat; target is v3.3.8 development vault. |
| R059 | Continuous summoning/charge auras | Retain implementation closure; UI; remote summoning LV owned by T180. |
| R060 | `simulation/cursedWand.ts` VeryRare tier | Retain closure; gear. |
| R061 | CursedWand proc-eligible wandProc tail | Retain closure; gear; fourteen source-specific callers. |
| R062 | Alchemy energize selector | Retain closure; items; UI reductions documented. |
| R063 | `simulation/trinkets.ts`, ChaoticCenser | Retain closure; gear; historical follow-ups have independent R117-R120 records. |
| R064 | Warrior seal shield / Metamorphosed IronWill | Retain closure; hero/gear. |
| R065 | `simulation/berserkRage.ts`, contextual rage | Retain closure; hero. |
| R066 | Ally swap/AllyWarp | Retain scoped closure; combat; Momentum sequel R115. |
| R067 | `ui/talentPane.ts`, `talentUpgradeEffects.ts` | Retain implementation closure; UI; burst/pulse LV owned by T180. |
| R068 | `ui/itemPicker.ts` | Retain Simplified closure; UI; generic confirm layout documented. |
| R069 | `hero/elementalStrikeAbility.ts` | Retain closure; hero/UI; rim bolts and audio live evidence recorded. |

## Verification limits

The restored records and corrected comments change no gameplay or Java-derived formulas. Existing source comments and
coverage rows continue to define each deliberate deviation. The general build/browser gates
validate that the current shared tree boots; they cannot establish the missing T179 fixtures
or the focused T180 visuals. No closure here relies on an absent local Java ref as proof.

Current-tree checks: `npx tsc --noEmit`, `npm run build`, `npm run test:items`, and Chrome
`npm run browser:test` pass. The delayed Warrior screenshot was inspected after the interlevel
curtain cleared (`tools/scratch/browser-test/t160-dungeon.png`); no console errors. The
hourly MWG check reports pin/installed/latest 0.30.0, with no dependency change by this audit.
