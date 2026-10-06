// tools/parityBruteTrace.ts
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
  "paralysis": 3,
  "roots": 3,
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

// src/simulation/attackSoaks.ts
function bruteRevival(i) {
  if (i.hp > 0 || i.kind !== "brute" && i.kind !== "armoredBrute" || i.hasRaged || i.heroExecuted) return { revive: false, hp: i.hp, armoredRageTicks: null };
  return i.kind === "armoredBrute" ? { revive: true, hp: Math.round(i.maxHp / 2 + 1), armoredRageTicks: 0 } : { revive: true, hp: Math.round(i.maxHp / 2 + 4), armoredRageTicks: null };
}

// src/simulation/trinkets.ts
var TRINKETS = [
  { id: "trinketRatSkull", cls: "RatSkull", key: "ratskull" },
  { id: "trinketParchmentScrap", cls: "ParchmentScrap", key: "parchmentscrap" },
  { id: "trinketPetrifiedSeed", cls: "PetrifiedSeed", key: "petrifiedseed" },
  { id: "trinketExoticCrystals", cls: "ExoticCrystals", key: "exoticcrystals" },
  { id: "trinketMossyClump", cls: "MossyClump", key: "mossyclump" },
  { id: "trinketDimensionalSundial", cls: "DimensionalSundial", key: "dimensionalsundial" },
  { id: "trinketThirteenLeafClover", cls: "ThirteenLeafClover", key: "thirteenleafclover" },
  { id: "trinketTrapMechanism", cls: "TrapMechanism", key: "trapmechanism" },
  { id: "trinketMimicTooth", cls: "MimicTooth", key: "mimictooth" },
  { id: "trinketWondrousResin", cls: "WondrousResin", key: "wondrousresin" },
  { id: "trinketEyeOfNewt", cls: "EyeOfNewt", key: "eyeofnewt" },
  { id: "trinketSaltCube", cls: "SaltCube", key: "saltcube" },
  { id: "trinketVialOfBlood", cls: "VialOfBlood", key: "vialofblood" },
  { id: "trinketShardOfOblivion", cls: "ShardOfOblivion", key: "shardofoblivion" },
  { id: "trinketChaoticCenser", cls: "ChaoticCenser", key: "chaoticcenser" },
  { id: "trinketFerretTuft", cls: "FerretTuft", key: "ferrettuft" },
  { id: "trinketCrackedSpyglass", cls: "CrackedSpyglass", key: "crackedspyglass" }
];
var BY_ID = new Map(TRINKETS.map((trinket) => [trinket.id, trinket]));
var BY_CLASS = new Map(TRINKETS.map((trinket) => [trinket.cls, trinket]));

// src/simulation/combat.ts
var ASCENSION_MOD = {
  rat: 10,
  albino: 10,
  fetidRat: 10,
  snake: 9,
  gnoll: 9,
  gnollTrickster: 9,
  gnollExile: 9,
  swarm: 8.5,
  crab: 8,
  greatCrab: 8,
  hermitCrab: 8,
  slime: 8,
  causticSlime: 8,
  skeleton: 5,
  necroSkeleton: 5,
  thief: 5,
  bandit: 5,
  dm100: 4.5,
  guard: 4,
  necromancer: 4,
  spectralNecromancer: 4,
  bat: 2.5,
  brute: 2.25,
  armoredBrute: 2.25,
  shaman: 2.25,
  spinner: 2,
  dm200: 2,
  dm201: 2,
  ghoul: 1.67,
  elemental: 1.67,
  newbornElemental: 1.67,
  warlock: 1.5,
  monk: 1.5,
  senior: 1.5,
  golem: 1.33,
  ripperDemon: 1.2,
  succubus: 1.2,
  eye: 1.1,
  scorpio: 1.1,
  acidic: 1.1
};
var ascensionActive = false;
function setAscensionActive(active) {
  ascensionActive = active;
}
var ascensionOn = () => ascensionActive;
function ascensionModFor(c) {
  if (!ascensionOn() || !c.kind || c.ascensionBuffBlocked) return 1;
  return ASCENSION_MOD[c.kind] ?? 1;
}
function bruteRageDrain(c) {
  const base = c.kind === "armoredBrute" ? 1 : c.kind === "brute" ? 4 : NaN;
  if (!Number.isFinite(base)) throw new Error(`MWL brute rage drain is missing: ${c.kind}`);
  return Math.round(base * ascensionModFor(c));
}

// tools/parityBruteTrace.ts
var javaPath = process.argv[process.argv.indexOf("--java") + 1];
if (!javaPath) {
  console.error("usage: parityBruteTrace.mjs --java <dump>");
  process.exit(2);
}
var lines = readFileSync(javaPath, "utf8").split("\n").filter((line) => line.trim().length > 0);
var header = JSON.parse(lines[0]);
if (header.tool !== "parityBruteTrace-java") {
  console.error(`not a brute dump: ${javaPath}`);
  process.exit(2);
}
var cases = lines.slice(1).map((line) => JSON.parse(line));
var failed = 0;
var gate = (name, ok, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`);
  if (!ok) failed++;
};
var hazards = readFileSync(new URL("../../src/scenes/dungeon/actorTurnsHazards.ts", import.meta.url), "utf8");
gate(
  "armored decay runs every third monster turn like spend(3*TICK)",
  /armoredRageTicks >= 3/.test(hazards)
);
for (const c of cases) {
  if (c.kind === "revive") {
    const revived = bruteRevival({
      kind: c.armored === true ? "armoredBrute" : "brute",
      maxHp: c.ht ?? 0,
      hp: 0,
      hasRaged: false,
      heroExecuted: false
    });
    gate(
      `${c.armored === true ? "armored" : "brute"} revival shield is HT/2${c.armored === true ? "+1" : "+4"}`,
      revived.revive && revived.hp === c.shield,
      `java=${c.shield} ts=${revived.hp}`
    );
    gate(
      `${c.armored === true ? "armored" : "brute"} revival sets hasRaged and stays alive`,
      c.hasRaged === true && c.alive === true
    );
  } else if (c.kind === "decay") {
    setAscensionActive(c.ascended === true);
    const drain = bruteRageDrain({ kind: c.armored === true ? "armoredBrute" : "brute", ascensionBuffBlocked: false });
    const drains = c.drains ?? [];
    gate(
      `${c.armored === true ? "armored" : "brute"}${c.ascended === true ? " ascended" : ""} per-act drain is ${drain}`,
      drains.length > 0 && drains.every((d) => d === drain) && c.perAct === drain,
      `java=[${drains.join(",")}] ts=${drain}`
    );
    const start = c.start ?? 0;
    const left = c.shieldLeft ?? -1;
    gate(
      `${c.armored === true ? "armored" : "brute"}${c.ascended === true ? " ascended" : ""} decay empties in ceil(start/drain) acts`,
      left > 0 && left <= drain && start - left === drain * drains.length,
      `start=${start} acts=${drains.length} left=${left}`
    );
    gate(
      `${c.armored === true ? "armored" : "brute"} act cadence is ${c.armored === true ? "3x (spend 3*TICK)" : "1x (spend TICK)"}`,
      c.cooldownPerAct === (c.armored === true ? 3 : 1),
      `cooldown=${c.cooldownPerAct}`
    );
  } else if (c.kind === "heal-detach") {
    console.log(`INFO ${c.armored === true ? "armored" : "brute"} heal-detach: java detached=${c.detached} shielding=${c.shielding} (port residual, see the Brute row)`);
  }
}
setAscensionActive(false);
if (failed > 0) {
  console.error(`brute parity: ${failed} gate(s) failed`);
  process.exit(1);
}
console.log("brute parity: all gates pass");
