// tools/verifyVertigo.ts
import { readFileSync } from "node:fs";

// src/simulation/combatState.ts
function chebyshevDistance(a, b) {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
}

// src/simulation/mwlBuffDurations.ts
var NEGATIVE_BUFF_DATA = [
  "poison",
  "burning",
  "bleeding",
  "cripple",
  "weakness",
  "vulnerable",
  "paralysis",
  "roots",
  "terror",
  "dread",
  "amok",
  "aggression",
  "ooze",
  "charm",
  "degrade",
  "daze",
  "vertigo",
  "chill",
  "frost",
  "hex",
  "wayward",
  "blindness",
  "feintConfusion",
  "soulmark",
  "illuminated",
  "doom"
];

// src/simulation/charState.ts
var Char = class _Char {
  constructor(state) {
    this.state = state;
  }
  static {
    /** `Terror`/`Dread` recovery per damaging hit (see `recoverFear`). */
    this.FEAR_RECOVERY = 5;
  }
  /** Shared HP application for every kind: subtract and report, never clamp, so callers
   * emit their own damage/death events in Java's order (damage first, death gate after). */
  static damage(char, damage) {
    const hp = char.hp - damage;
    return { hp, died: hp <= 0 };
  }
  /** `Terror.recover()` / `Dread.recover()` (`actors/buffs/Terror.java`, `Dread.java`, tag
   * `v3.3.8`), called from `Char.damage()` for every damaging hit: each lowers the fear's
   * remaining time by `FEAR_RECOVERY` and ends it at 0. (`Terror.ignoreNextHit`, which
   * `Succubus` and the Friendly curse set so their own hit does not shorten it, has no
   * seam here and is not ported.) */
  static recoverFear(buffs) {
    for (const id of ["terror", "dread"]) {
      const left = buffs[id];
      if (left === void 0) continue;
      if (left - _Char.FEAR_RECOVERY <= 0) delete buffs[id];
      else buffs[id] = left - _Char.FEAR_RECOVERY;
    }
  }
  /** The port's hero-side atom: Java spells these branches on the `Hero` type
   * (the clover alter lives in `Hero.heroDamageIntRange`, `Hero.java:699-705`,
   * tag `v3.3.8`) where this port reads the projected `isHero` flag. Strict
   * `=== true` so the optional flag normalizes to a boolean at the class
   * boundary instead of leaking `boolean | undefined` into every gate.
   * Family: `isFoe`/`isMob` compose this atom with the ally (and NPC) flags;
   * single-flag hero gates read it directly so the flag itself can narrow
   * away with Combatant. */
  static isHero(state) {
    return state.isHero === true;
  }
  /** The port's boss-side atom: Java pairs `Char.hasProp(ch, Property.BOSS)`
   * with `Property.MINIBOSS` wherever bosshood gates a rule
   * (`StoneOfAggression`, tag `v3.3.8`, checks both). Strict, like `isHero`,
   * so the optional flags normalize at the class boundary. Family: the
   * aggression halve (both paths) and the corruption-immunity gate read it;
   * the Dread-immunity set stays wider (STATIC kinds, wards, clones ride
   * along), so that rule keeps its own shape. */
  static isBoss(state) {
    return state.boss === true || state.miniboss === true;
  }
  /** The port's NPC-side atom: Java spells these branches on the `NPC` type
   * (`NPC.java`, tag `v3.3.8`) where this port reads the projected `isNPC`
   * flag. Strict, like `isHero`, so the optional flag normalizes at the
   * class boundary. Family: `isMob` composes this atom with the hero and
   * ally flags; single-flag NPC gates (brew/targeting eligibility, the
   * shocker spare) read it directly so the flag itself can narrow away
   * with Combatant. */
  static isNPC(state) {
    return state.isNPC === true;
  }
  /** The port's ally-side atom: Java spells these branches on `Alignment.ALLY`
   * (`Alignment.java`, tag `v3.3.8`) where this port reads the projected `isAlly`
   * flag. Strict, like `isHero`, so the optional flag normalizes at the
   * class boundary. Family: `isFoe`/`isMob` compose this atom with the hero
   * (and NPC) flags; single-flag ally gates (targeting candidacy, wand
   * eligibility, the bee-conversion check) read it directly so the flag
   * itself can narrow away with Combatant. */
  static isAlly(state) {
    return state.isAlly === true;
  }
  /** The port's kind-gate composite for an ordinary enemy: not the hero, not an ally,
   * not an NPC (the three non-`Mob` cases of the `Hero`/`Mob`/`NPC` tree above).
   * Forty-two gates share it across items, simulation and the scene pipeline
   * (respawn counts, targeting filters, proc/conversion gates, adjacency and censer
   * rules, death/beckon sweeps, challenge refusals, time-stasis rejection,
   * feint/corrupting/kinetic gates, combo victim, endure count, thorns attacker,
   * unstable-spell census, ally hostiles, armor/aura alignment, ascension beckon,
   * vulnerable targeting);
   * pairs like the swarm beckon
   * (no ally check) are deliberately different rules. Reads the flags so the hot
   * scene-pipeline sites can follow without changing shape; the flags themselves
   * go away with Combatant narrowing. */
  static isMob(state) {
    return !state.isHero && !state.isAlly && !state.isNPC;
  }
  static {
    /** The negative-buff kind list, canonical home: every buff Java files as
     * `buffType.NEGATIVE` (checked against each buff's own Java class at tag `v3.3.8`:
     * `Poison`/`Burning`/`Cripple`/`Weakness`/`Vulnerable`/`Doom`/`Paralysis`/`Roots`/
     * `Terror`/`Ooze`/`Charm`/`Degrade`/`Daze`/`Hex` all set `type = buffType.NEGATIVE`).
     * Drives `Mob.Sleeping.act()`'s "debuffs cause mobs to wake as well" check and
     * `Hero.add(Buff)`'s TimeStasis rejection. `focus`/`cloak`/`lethalHasteCooldown`
     * are this port's own invented stand-ins with no real monster-facing negative
     * equivalent, so they're excluded; `frostImbue`/`fireImbue` are real Java buffs
     * (`FrostImbue.java`/`FireImbue.java`) but hero-side-only positives, excluded for
     * the same reason. Authored in MWL (`NEGATIVE_BUFF_DATA`); `buffs.ts` keeps the
     * historical `NEGATIVE_BUFFS` path as an alias. */
    this.negativeBuffs = new Set(
      NEGATIVE_BUFF_DATA
    );
  }
  /** The enemy side of the port's `Alignment.ALLY` pair check: not the hero and not
   * an ally. Neutrals/NPCs read as foes here - none of the sharing rules excludes
   * them; the stricter enemy set is `isFoe && !isNPC` (see `isMob`, which folds
   * that third flag in, and `elementalStrikeAbility.ts`' own `foeInCone`/`foeIsEnemy`
   * split). Family: aggression same-alignment, elemental cone, ratsistance gate,
   * ooze, warding local, eye beam, terror/judgement hero-side skips (as `!isFoe`)
   * (the unstable-spell census adds the NPC flag too, so it reads `isMob`). */
  static isFoe(state) {
    return !state.isHero && !state.isAlly;
  }
  /** `Level.trueDistance` (tag `v3.3.8`): plain Euclidean distance between two
   * cells. Only orderings ever read it (targeting, knockback rings, aura radii);
   * the Chebyshev ruler used elsewhere is the separate `chebyshevDistance`. */
  static trueDistance(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }
  /** Whether Java files this buff as `buffType.NEGATIVE` (same set as above). */
  static isNegativeBuff(id) {
    return _Char.negativeBuffs.has(id);
  }
  /** Remove every negative-type buff (same set as above) - the Corrupting
   * conversion's "clear negative buffs" step beside the full heal and ally mark.
   * Returns whether anything detached (the Cleanse flare fires only then). */
  static removeNegativeBuffs(buffs) {
    let removed = false;
    for (const id of _Char.negativeBuffs) {
      if (buffs[id] !== void 0) {
        delete buffs[id];
        removed = true;
      }
    }
    return removed;
  }
  /** Whether any negative-type buff is active (same set as above) - the
   * `Mob.Sleeping` debuff wake check. */
  static hasAnyNegativeBuff(buffs) {
    for (const id of _Char.negativeBuffs) {
      if (buffs[id] !== void 0) return true;
    }
    return false;
  }
  /** Extend every *active* negative-type buff by the given turns, leaving
   * absent ones absent - Mnemonic Prayer's enemy branch re-extends the
   * target's running debuffs instead of granting new ones. */
  static extendNegativeBuffs(buffs, turns) {
    for (const id of _Char.negativeBuffs) {
      const remaining = buffs[id];
      if (remaining !== void 0) buffs[id] = remaining + turns;
    }
  }
  get alive() {
    return this.state.hp > 0;
  }
  damage(amount) {
    const outcome = _Char.damage(this.state, amount);
    this.state.hp = outcome.hp;
    return outcome;
  }
  recoverFear(buffs) {
    _Char.recoverFear(buffs);
  }
};
var NEIGHBOURS8 = [
  [-1, -1],
  [0, -1],
  [1, -1],
  [-1, 0],
  [1, 0],
  [-1, 1],
  [0, 1],
  [1, 1]
];

// src/simulation/vertigo.ts
function canDefaultPlaceSwap(state) {
  if (!state.allyCellPassable && !state.heroFlying) return false;
  if (state.heroImmovable || state.allyImmovable) return false;
  return !(state.heroParalysed || state.allyParalysed || state.heroRooted || state.allyRooted || state.heroVertigo || state.allyVertigo);
}
function vertigoStep(from2, intended, roll, passable, occupied) {
  if (chebyshevDistance(intended, from2) !== 1) return intended;
  const [dx, dy] = NEIGHBOURS8[roll];
  const cell = { x: from2.x + dx, y: from2.y + dy };
  if (!passable(cell) || occupied(cell)) return null;
  return cell;
}

// tools/verifyVertigo.ts
var failed = 0;
var check = (name, ok) => {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}`);
  if (!ok) failed++;
};
var open = () => true;
var free = () => false;
var from = { x: 5, y: 5 };
check("an adjacent step is re-rolled to pos + NEIGHBOURS8[roll]", vertigoStep(from, { x: 6, y: 5 }, 0, open, free)?.x === 4 && vertigoStep(from, { x: 6, y: 5 }, 0, open, free)?.y === 4);
check("all eight rolls reach eight distinct neighbours", new Set([0, 1, 2, 3, 4, 5, 6, 7].map((r) => {
  const c = vertigoStep(from, { x: 6, y: 5 }, r, open, free);
  return `${c.x},${c.y}`;
})).size === 8);
check("a blocked rolled cell means no movement", vertigoStep(from, { x: 6, y: 5 }, 4, () => false, free) === null);
check("an occupied rolled cell means no movement", vertigoStep(from, { x: 6, y: 5 }, 4, open, () => true) === null);
check("a non-adjacent (travelling) move is untouched", vertigoStep(from, { x: 8, y: 5 }, 3, open, free)?.x === 8);
var placeSwap = {
  allyCellPassable: true,
  heroFlying: false,
  heroImmovable: false,
  allyImmovable: false,
  heroParalysed: false,
  allyParalysed: false,
  heroRooted: false,
  allyRooted: false,
  heroVertigo: false,
  allyVertigo: false
};
check("default Char.interact swaps when both characters may move", canDefaultPlaceSwap(placeSwap));
check("either character paralysis, roots or Vertigo blocks default swaps", [
  { heroParalysed: true },
  { allyParalysed: true },
  { heroRooted: true },
  { allyRooted: true },
  { heroVertigo: true },
  { allyVertigo: true }
].every((change) => !canDefaultPlaceSwap({ ...placeSwap, ...change })));
check(
  "default swaps refuse immovable characters and unsafe cells unless the hero flies",
  !canDefaultPlaceSwap({ ...placeSwap, allyImmovable: true }) && !canDefaultPlaceSwap({ ...placeSwap, allyCellPassable: false }) && canDefaultPlaceSwap({ ...placeSwap, allyCellPassable: false, heroFlying: true })
);
var read = (p) => readFileSync(p.replace("../", ""), "utf8").split(String.fromCharCode(13)).join("");
var rules = read("../src/content/buff-rules.mwl");
check("vertigo is a 10-turn negative buff", /buff: "vertigo",\s*duration: 10/.test(rules) && /degrade,daze,vertigo,chill/.test(rules));
check("ConfusionGas and Stormvine grant vertigo, not the daze stand-in", read("../src/simulation/environmentalBlobs.ts").includes("context.addBuff(target, 'vertigo', 2)") && read("../src/simulation/plantTriggers.ts").includes("ctx.grantBuff(hero, 'vertigo', 10)") && read("../src/simulation/plantTriggers.ts").includes("ctx.grantBuff(creature, 'vertigo', 10)"));
check("Healing cure detaches vertigo", read("../src/items/potionEffects.ts").includes("'blindness', 'vertigo'] as BuffId[]"));
check("the hero and monster step funnels both apply it", read("../src/scenes/dungeon/actorTurnsHazards.ts").includes("this.hero.buffs['vertigo'] !== undefined") && read("../src/scenes/dungeon/bosses/bossLogic.ts").includes("monster.buffs['vertigo'] !== undefined"));
var swaps = read("../src/scenes/dungeon/actorTurnsHazards.ts");
check(
  "default ally bump binds Java's passability, paralysis, roots, Vertigo and IMMOVABLE gates",
  swaps.includes("allyCellPassable: this.level.passable(ally.x, ally.y)") && swaps.includes("ally.allyKind === 'ward' || ally.allyKind === 'lotus'") && swaps.includes("ally.kind !== undefined && IMMOVABLE_KINDS.has(ally.kind)") && swaps.includes("heroVertigo: (this.hero.buffs['vertigo'] ?? 0) > 0") && swaps.includes("if (occupant!.allyKind !== 'sheep')") && swaps.includes("this.tryDefaultAllyPlaceSwap(occupant!)")
);
var noStaleVertigoDaze = [
  "../src/scenes/dungeonScene.ts",
  "../src/scenes/dungeon/environmentFireTraps.ts",
  "../src/simulation/environmentalBlobs.ts"
].every((p) => {
  const src = read(p);
  return !/Vertigo effect uses the port's daze stand-in/.test(src) && !/is Vertigo's stand-in/.test(src) && !/two-turn Vertigo shape through the port's daze stand-in/.test(src);
});
check('no stale "daze stand-in" comments remain on Vertigo paths', noStaleVertigoDaze);
check("ALLY_WARP precedes the default swap gate (Java Char.interact order)", read("../src/scenes/dungeon/hero/armorAbilityUse.ts").includes("ally warp is") && read("../src/scenes/dungeon/hero/armorAbilityUse.ts").includes("intentionally not Vertigo-gated") && read("../src/scenes/dungeon/actorTurnsHazards.ts").includes("tryDefaultAllyPlaceSwap(occupant!)"));
check("Combo clobber prolong-3 is documented as ported", read("../src/content/buff-rules.mwl").includes("Combo") && !read("../src/content/buff-rules.mwl").includes("no Combo move system") && read("../src/content/buff-rules.mwl").includes("Combo.java:381"));
check("healing-potion cure comment no longer claims Vertigo is a daze stand-in", !read("../src/items/potionEffects.ts").includes("Blindness/Vertigo stand-in"));
var vertigoFunnels = read("../src/scenes/dungeon/actorTurnsHazards.ts") + read("../src/scenes/dungeon/bosses/bossLogic.ts");
check(
  "both Vertigo steps dispatch through the shared runtime",
  (vertigoFunnels.match(/runVertigoStep\(/g) ?? []).length === 2 && !/[^\w]vertigoStep\(/.test(vertigoFunnels)
);
if (failed > 0) {
  console.error(`${failed} vertigo check(s) failed`);
  process.exit(1);
}
console.log("verifyVertigo: OK");
