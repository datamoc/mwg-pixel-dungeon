// tools/verifyBurningTick.ts
import { readFileSync } from "node:fs";

// src/simulation/mwlBuffDurations.ts
var BUFF_DURATION_DATA = {
  "bless": 30,
  "hex": 30,
  "daze": 5,
  "blindness": 10,
  "scrollEmpower": 9999,
  "monkEnergy": 9999,
  "doom": 9999,
  "combo": 5,
  "vertigo": 10,
  "chill": 10,
  "frost": 10,
  "drowsy": 5,
  "magicalSleep": 0,
  "timeStasis": 100,
  "hourglassStasis": 10,
  "fury": 9999,
  "berserk": 9999,
  "weakness": 20,
  "vulnerable": 20,
  "burning": 8,
  "poison": 6,
  "bleeding": 0,
  "cripple": 10,
  "paralysis": 10,
  "roots": 5,
  "levitation": 20,
  "featherFall": 50,
  "invisibility": 20,
  "cloak": 9999,
  "focus": 9999,
  "recharging": 30,
  "artifactRecharge": 30,
  "wellFed": 450,
  "frostImbue": 15,
  "fireImbue": 15,
  "toxicImbue": 15,
  "blobImmunity": 10,
  "adrenalineSurge": 200,
  "mindvision": 20,
  "terror": 20,
  "dread": 20,
  "amok": 5,
  "aggression": 20,
  "awareness": 2,
  "haste": 20,
  "stamina": 100,
  "challengeArena": 100,
  "foresight": 400,
  "magicImmune": 20,
  "magicalSight": 50,
  "degrade": 30,
  "ooze": 20,
  "wayward": 10,
  "soulmark": 10,
  "charm": 10,
  "lethalHasteCooldown": 100,
  "light": 250,
  "invulnerability": 3,
  "feintConfusion": 2,
  "counterAbility": 3,
  "hazardAssist": 50,
  "spectatorFreeze": 10,
  "duelParticipant": 10,
  "eliminationMatch": 3,
  "luckyTracker": 9999,
  "prismaticGuard": 9999,
  "holyWeapon": 50,
  "holyWard": 50,
  "powerOfMany": 100,
  "illuminated": 9999,
  "wasIlluminated": 9999,
  "satiatedSpells": 9999,
  "shieldOfLight": 5,
  "divineSense": 50,
  "recallUsed": 10,
  "cleanseImmunity": 5,
  "sunrayUsed": 9999,
  "sunrayRecent": 4,
  "lanceCooldown": 30,
  "auraProtection": 20,
  "smiteTracker": 1,
  "guidingPriestCooldown": 50,
  "searingLightCooldown": 20,
  "lightWallActive": 20,
  "rejuvenatingStepsCooldown": 10,
  "rejuvenatingStepsFurrow": 9999,
  "burningActed": 9999,
  "oozeActed": 9999,
  "beamingRayBoost": 10,
  "lifeLink": 10,
  "lifeLinkSpellBuff": 10,
  "stasisBuff": 60,
  "momentum": 9999
};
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

// src/simulation/buffs.ts
var BUFF_DURATION = (() => {
  const values = { ...BUFF_DURATION_DATA };
  return values;
})();
var NEGATIVE_BUFFS = Char.negativeBuffs;
function advanceBuffs(previous, random, scalingDepth = 0, poisonResistant = false, onBleed) {
  const buffs = { ...previous };
  let damage = 0;
  for (const id of Object.keys(buffs)) {
    const left = buffs[id];
    if (left === void 0) continue;
    if (id === "wellFed") continue;
    if (id === "burningActed" || id === "oozeActed") continue;
    if (id === "doom") continue;
    if (id === "rejuvenatingStepsFurrow") continue;
    if (id === "powerOfMany" && (previous.beamingRayBoost !== void 0 || previous.lifeLinkSpellBuff !== void 0)) continue;
    if (id === "burning") {
      delete buffs.chill;
      damage += burningTickDamage(scalingDepth, () => random.float(1));
      buffs.burningActed = 1;
    }
    if (id === "poison") {
      const tick = Math.floor(left / 3) + 1;
      damage += poisonResistant ? Math.round(tick / 2) : tick;
    }
    if (id === "magicalSleep") continue;
    if (id === "bleeding") {
      const span = left / 2;
      const next = span + (random.float(span) + random.float(span)) / 2;
      const tick = Math.round(next);
      if (tick > 0) {
        damage += tick;
        onBleed?.(tick);
        buffs[id] = next;
      } else delete buffs[id];
      continue;
    }
    if (left <= 1) {
      delete buffs[id];
      if (id === "burning") delete buffs.burningActed;
      if (id === "ooze") delete buffs.oozeActed;
    } else buffs[id] = left - 1;
  }
  return { buffs, damage };
}
function burningTickDamage(scalingDepth, float01) {
  const burnMax = 3 + Math.floor(scalingDepth / 4);
  return 1 + Math.trunc((float01() + float01()) * burnMax / 2);
}
function oozeTickDamage(scalingDepth, coinFlip) {
  if (scalingDepth > 5) return 1 + Math.floor(scalingDepth / 5);
  if (scalingDepth === 5) return 1;
  return coinFlip() ? 1 : 0;
}

// src/simulation/burnCook.ts
function burnCookGate(increment, roll3) {
  const next = increment + 1;
  if (roll3() < next - 3) return { cook: true, next: 0 };
  return { cook: false, next };
}
function burnCookCandidates(items) {
  return items.filter((item) => item.quantity > 0 && (item.id === "scroll" || item.id.startsWith("scroll") || item.id === "meat") && item.id !== "scrollUpgrade");
}

// tools/verifyBurningTick.ts
var failed = 0;
var check = (name, ok) => {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}`);
  if (!ok) failed++;
};
check("min roll is 1 at every depth", [0, 4, 8, 20, 24].every((d) => burningTickDamage(d, () => 0) === 1));
check("depth 0 burnMax is 3: (0.5+0.5)*3/2 truncates to 1, total 2", burningTickDamage(0, () => 0.5) === 2);
check("depth 8 burnMax is 5: (0.4+0.6)*5/2 = 2.5 truncates to 2, total 3", burningTickDamage(8, () => 0) === 1 && burningTickDamage(8, /* @__PURE__ */ ((order) => () => [0.4, 0.6][order++])(0)) === 1 + Math.trunc((0.4 + 0.6) * 5 / 2));
check("depth 24 burnMax is 9: (1+1)*9/2 caps below 1+9=10", burningTickDamage(24, () => 0.999999) === 1 + Math.trunc(0.999999 * 2 * 9 / 2));
check("the depth scaling is floor (depth 7 still burns with burnMax 4)", burningTickDamage(7, () => 0.5) === 1 + Math.trunc(4 / 2));
{
  let calls = 0;
  burningTickDamage(1, () => {
    calls++;
    return 0;
  });
  check("the rule draws exactly two floats", calls === 2);
}
{
  let i = 0;
  const random = {
    float: () => [0.75, 0.25][i++ % 2],
    normalRange: () => {
      throw new Error("unused");
    },
    range: () => {
      throw new Error("unused");
    },
    int: () => {
      throw new Error("unused");
    },
    chance: () => {
      throw new Error("unused");
    }
  };
  let buffs = { burning: 8 };
  let total = 0;
  let ticks = 0;
  while (buffs.burning !== void 0) {
    const r = advanceBuffs(buffs, random, 0);
    total += r.damage;
    ticks++;
    buffs = r.buffs;
  }
  check("advanceBuffs burns through burningTickDamage (8 ticks x 2)", ticks === 8 && total === 16);
}
{
  const occ = readFileSync("src/scenes/dungeon/environmentFireTraps.ts", "utf8");
  check("occupyTeleportedCharacter burns through burningTickDamage", /const raw = burningTickDamage\(this\.depth, \(\) => runDrawFloat\(1\)\);/.test(occ));
  check("the old uniform int(1, 4 + depth/4) roll is gone", !occ.includes("Random.int(1, 4 + Math.floor(this.depth / 4))"));
}
{
  const files = [
    "src/scenes/dungeon/actorTurnsHazards.ts",
    "src/scenes/dungeon/environmentFireTraps.ts",
    "src/scenes/dungeon/turnLoopAiming.ts"
  ];
  const scenes = files.map((f) => readFileSync(f, "utf8"));
  const helperCalls = scenes.filter((s) => /oozeTickDamage\(this\.depth, \(\) => (?:Random\.int\(2\)|runDrawInt\(0, 2\)) === 0\)/.test(s));
  check("all three scene ooze sites call the shared rule with Java's Int(2) flip", helperCalls.length === 3);
  check("no inline depth-tier ternary copy remains", scenes.every((s) => !s.includes("this.depth === 5 ? 1 :")));
  check("no chance(0.5) ooze flip remains", scenes.every((s) => !/oozeTickDamage\(this\.depth, \(\) => Random\.chance\(0\.5\)\)/.test(s)));
  check("oozeTickDamage tiers: coin below 5, flat 1 at 5, 1+depth/5 above", (() => {
    const noDraw = () => {
      throw new Error("drawn outside the sewers");
    };
    return oozeTickDamage(5, noDraw) === 1 && oozeTickDamage(6, noDraw) === 2 && oozeTickDamage(13, noDraw) === 3 && oozeTickDamage(3, () => true) === 1 && oozeTickDamage(3, () => false) === 0;
  })());
}
check("burnCookGate never fires before the 4th damaging tick", (() => {
  return [0, 1, 2].every((roll) => {
    const r = burnCookGate(2, () => roll);
    return !r.cook && r.next === 3;
  });
})());
check("burnCookGate: one third at the 4th tick, two thirds at the 5th, certain after", (() => {
  const fire = (inc, roll) => burnCookGate(inc, () => roll).cook;
  return fire(3, 0) && !fire(3, 1) && !fire(3, 2) && fire(4, 0) && fire(4, 1) && !fire(4, 2) && fire(5, 0) && fire(5, 1) && fire(5, 2);
})());
check("burnCookGate resets the counter on fire and counts on a miss", (() => {
  return burnCookGate(4, () => 0).next === 0 && burnCookGate(4, () => 2).next === 5;
})());
check("burnCookGate draws exactly one Int(3) per tick", (() => {
  let calls = 0;
  burnCookGate(0, () => {
    calls++;
    return 0;
  });
  return calls === 1;
})());
check("burnCookCandidates: the unique scrollUpgrade never burns, meat and burnable scrolls do", (() => {
  const bag = [
    { id: "scrollUpgrade", quantity: 1 },
    { id: "scrollIdentify", quantity: 2 },
    { id: "scroll", quantity: 1 },
    { id: "meat", quantity: 3 },
    { id: "mace", quantity: 1 },
    { id: "scrollEmpty", quantity: 0 }
  ];
  const out = burnCookCandidates(bag);
  return out.length === 3 && out[0].id === "scrollIdentify" && out[1].id === "scroll" && out[2].id === "meat";
})());
{
  const az = readFileSync("src/scenes/dungeon/actorTurnsHazards.ts", "utf8");
  check("burnHeroInventoryItem scans through burnCookCandidates", az.includes("const candidates = burnCookCandidates(this.bag.items);"));
  const tl = readFileSync("src/scenes/dungeon/turnLoopAiming.ts", "utf8");
  const occ = readFileSync("src/scenes/dungeon/environmentFireTraps.ts", "utf8");
  check("both cook-gate sites route through burnCookGate with Java's int(0, 3)", (() => {
    return /burnCookGate\(this\.burningIncrement, \(\) => (?:Random\.int\(0, 3\)|runDrawInt\(0, 3\))\)/.test(tl) && /burnCookGate\(this\.burningIncrement, \(\) => (?:Random\.int\(0, 3\)|runDrawInt\(0, 3\))\)/.test(occ);
  })());
  check("the old int(0, 2) gate rolls are gone", !tl.includes("Random.int(0, 2) < this.burningIncrement") && !occ.includes("Random.int(0, 2) < this.burningIncrement"));
}
if (failed > 0) {
  console.log(`verifyBurningTick: ${failed} FAILED`);
  process.exit(1);
}
console.log("verifyBurningTick: OK");
