var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res, err) => function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
};
var __export = (target2, all) => {
  for (var name in all)
    __defProp(target2, name, { get: all[name], enumerable: true });
};

// ../../Users/miche/dev/mwg-pixel-dungeon/node_modules/mwg/dist/core/Random.js
var Random_exports = {};
__export(Random_exports, {
  Generator: () => Generator,
  MersenneTwister: () => MersenneTwister,
  RandomStreams: () => RandomStreams,
  active: () => active,
  chance: () => chance,
  element: () => element,
  float: () => float,
  int: () => int,
  normalRange: () => normalRange,
  pop: () => pop,
  push: () => push,
  range: () => range,
  reset: () => reset,
  shuffle: () => shuffle,
  weighted: () => weighted,
  weightedKey: () => weightedKey,
  withSeed: () => withSeed
});
function active() {
  return current();
}
function push(seed) {
  const generator = new Generator(seed);
  stack.push(generator);
  return generator;
}
function pop() {
  if (stack.length === 1) {
    throw new Error("the base random generator cannot be popped");
  }
  stack.pop();
}
function withSeed(seed, body) {
  push(seed);
  try {
    return body();
  } finally {
    pop();
  }
}
function reset() {
  stack.length = 0;
  stack.push(new Generator());
}
function float(min, max, source) {
  const draw = source ?? current();
  if (min === void 0)
    return draw.float();
  if (max === void 0)
    return draw.float() * min;
  return min + draw.float() * (max - min);
}
function int(min, max, source) {
  const draw = source ?? current();
  if (max === void 0)
    return draw.int(min);
  return min + draw.int(max - min);
}
function range(min, max, source) {
  return min + (source ?? current()).int(max - min + 1);
}
function normalRange(min, max, source) {
  const draw = source ?? current();
  return min + Math.floor((draw.float() + draw.float()) * (max - min + 1) / 2);
}
function chance(probability, source) {
  return (source ?? current()).float() < probability;
}
function element(items, source) {
  return items.length > 0 ? items[(source ?? current()).int(items.length)] : null;
}
function weighted(weights, source) {
  let total = 0;
  for (const w of weights)
    total += w;
  if (total <= 0)
    return null;
  let value = (source ?? current()).float() * total;
  for (let i = 0; i < weights.length; i++) {
    value -= weights[i];
    if (value < 0)
      return i;
  }
  return weights.length - 1;
}
function weightedKey(weights, source) {
  const keys = [...weights.keys()];
  const index = weighted(keys.map((k) => weights.get(k) ?? 0), source);
  return index === null ? null : keys[index];
}
function shuffle(items, source) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = (source ?? current()).int(i + 1);
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}
function fnv1a(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash >>> 0;
}
var Generator, stack, current, MT_N, MT_M, MT_MATRIX_A, MT_UPPER_MASK, MT_LOWER_MASK, MersenneTwister, RandomStreams;
var init_Random = __esm({
  "../../Users/miche/dev/mwg-pixel-dungeon/node_modules/mwg/dist/core/Random.js"() {
    Generator = class {
      constructor(seed) {
        this.s0 = 0;
        this.s1 = 0;
        this.s2 = 0;
        this.s3 = 0;
        this.seed = seed === void 0 ? Math.random() * 4294967296 >>> 0 : seed >>> 0;
        let a = this.seed;
        const next = () => {
          a = a + 2654435769 >>> 0;
          let t = a;
          t = Math.imul(t ^ t >>> 16, 569420461);
          t = Math.imul(t ^ t >>> 15, 1935289751);
          return (t ^ t >>> 15) >>> 0;
        };
        this.s0 = next();
        this.s1 = next();
        this.s2 = next();
        this.s3 = next();
        if ((this.s0 | this.s1 | this.s2 | this.s3) === 0)
          this.s0 = 1;
      }
      /** the raw generator: a uniformly distributed unsigned 32-bit integer */
      nextUint32() {
        const result = Math.imul(this.rotl(Math.imul(this.s1, 5), 7), 9) >>> 0 >>> 0;
        const t = this.s1 << 9 >>> 0;
        this.s2 ^= this.s0;
        this.s3 ^= this.s1;
        this.s1 ^= this.s2;
        this.s0 ^= this.s3;
        this.s2 ^= t;
        this.s3 = this.rotl(this.s3, 11);
        return result;
      }
      /** a float in [0, 1), with 32 bits of resolution */
      float() {
        return this.nextUint32() / 4294967296;
      }
      /**
       * An integer in [0, bound), without modulo bias.
       *
       * The naive `nextUint32() % bound` favours the low values whenever bound does not
       * divide 2^32; this rejects the unfair tail of the range instead.
       */
      int(bound) {
        if (bound <= 0)
          return 0;
        const limit = 4294967296 - 4294967296 % bound;
        let value = this.nextUint32();
        while (value >= limit) {
          value = this.nextUint32();
        }
        return value % bound;
      }
      /** captures the generator state, so a save file can resume the same stream */
      getState() {
        return [this.s0, this.s1, this.s2, this.s3];
      }
      setState(state) {
        [this.s0, this.s1, this.s2, this.s3] = state;
      }
      rotl(x, k) {
        return (x << k | x >>> 32 - k) >>> 0;
      }
    };
    stack = [new Generator()];
    current = () => stack[stack.length - 1];
    MT_N = 624;
    MT_M = 397;
    MT_MATRIX_A = 2567483615;
    MT_UPPER_MASK = 2147483648;
    MT_LOWER_MASK = 2147483647;
    MersenneTwister = class {
      constructor(seed = 5489) {
        this.state = new Uint32Array(MT_N);
        this.index = MT_N;
        this.seedValue = 5489;
        this.produced = 0;
        this.seed(seed);
      }
      /** re-seeds the engine and resets the discard count, as `mt_rng::seed` does */
      seed(seed) {
        this.seedValue = seed >>> 0;
        this.state[0] = this.seedValue;
        for (let i = 1; i < MT_N; i++) {
          const previous = this.state[i - 1] ^ this.state[i - 1] >>> 30;
          this.state[i] = Math.imul(1812433253, previous) + i >>> 0;
        }
        this.index = MT_N;
        this.produced = 0;
      }
      generate() {
        for (let i = 0; i < MT_N; i++) {
          const y = this.state[i] & MT_UPPER_MASK | this.state[(i + 1) % MT_N] & MT_LOWER_MASK;
          let value = this.state[(i + MT_M) % MT_N] ^ y >>> 1;
          if (y & 1)
            value ^= MT_MATRIX_A;
          this.state[i] = value >>> 0;
        }
        this.index = 0;
      }
      /** the raw generator, tempered as MT19937 specifies */
      nextUint32() {
        if (this.index >= MT_N)
          this.generate();
        let y = this.state[this.index++];
        y ^= y >>> 11;
        y ^= y << 7 & 2636928640;
        y ^= y << 15 & 4022730752;
        y ^= y >>> 18;
        this.produced++;
        return y >>> 0;
      }
      /** a float in [0, 1), with 32 bits of resolution */
      float() {
        return this.nextUint32() / 4294967296;
      }
      /** an integer in [0, bound), without modulo bias (the same rule `Generator.int` uses) */
      int(bound) {
        if (bound <= 0)
          return 0;
        const limit = 4294967296 - 4294967296 % bound;
        let value = this.nextUint32();
        while (value >= limit) {
          value = this.nextUint32();
        }
        return value % bound;
      }
      /** advances the engine without using the values, as `mt_rng::discard` does */
      discard(count) {
        for (let i = 0; i < count; i++)
          this.nextUint32();
      }
      /** how many values have been produced since the last seed - `get_discard()`'s number */
      get discardCount() {
        return this.produced;
      }
      getState() {
        return { seed: this.seedValue, state: [...this.state], index: this.index, discard: this.produced };
      }
      setState(state) {
        this.seedValue = state.seed >>> 0;
        for (let i = 0; i < MT_N; i++)
          this.state[i] = (state.state[i] ?? 0) >>> 0;
        this.index = state.index;
        this.produced = state.discard;
      }
    };
    RandomStreams = class {
      constructor(seed = 0) {
        this.streams = /* @__PURE__ */ new Map();
        this.baseSeed = seed >>> 0;
      }
      /** the stream named `name`, created from the base seed on first use and kept after that */
      stream(name) {
        let entry = this.streams.get(name);
        if (!entry) {
          const seed = (this.baseSeed ^ fnv1a(name)) >>> 0;
          entry = { seed, engine: new MersenneTwister(seed) };
          this.streams.set(name, entry);
        }
        return entry.engine;
      }
      /** the seed a stream was created from; undefined for one that has never been asked for */
      seedOf(name) {
        return this.streams.get(name)?.seed;
      }
      /** drops every stream and re-bases future ones; existing streams are gone, not reset */
      reseed(seed) {
        this.baseSeed = seed >>> 0;
        this.streams.clear();
      }
      /** the names that have been asked for, in creation order */
      names() {
        return [...this.streams.keys()];
      }
      getState() {
        const out = {};
        for (const [name, entry] of this.streams)
          out[name] = entry.engine.getState();
        return out;
      }
      /** restores what `getState` wrote; a stream missing from `state` stays as it was */
      setState(state) {
        for (const [name, saved] of Object.entries(state)) {
          const engine = new MersenneTwister(saved.seed);
          engine.setState(saved);
          this.streams.set(name, { seed: saved.seed, engine });
        }
      }
    };
  }
});

// ../../Users/miche/dev/mwg-pixel-dungeon/node_modules/mwg/dist/core/index.js
init_Random();

// src/simulation/wandCorruption.ts
var MAJOR_DEBUFF_WEAKEN = 1 / 2;
var MINOR_DEBUFF_WEAKEN = 1 / 4;
var MINOR_DEBUFF_WEIGHTS = [
  ["weakness", 2],
  ["vulnerable", 2],
  ["cripple", 1],
  ["blindness", 1],
  ["terror", 1]
];
var MAJOR_DEBUFF_WEIGHTS = [
  ["amok", 3],
  ["hex", 2],
  ["paralysis", 1]
];
var MINOR_DEBUFF_IDS = /* @__PURE__ */ new Set([
  ...MINOR_DEBUFF_WEIGHTS.map(([id]) => id),
  "chill",
  "ooze",
  "roots",
  "vertigo",
  "drowsy",
  "bleeding",
  "burning",
  "poison"
]);
var MAJOR_DEBUFF_IDS = /* @__PURE__ */ new Set([
  ...MAJOR_DEBUFF_WEIGHTS.map(([id]) => id),
  "daze",
  "charm",
  "magicalSleep",
  "soulmark",
  "frost",
  "doom"
]);
function corruptingPower(wandLevel) {
  return 3 + wandLevel / 3;
}
function corruptionResistance(target2, depth, isNegativeBuff) {
  let resist;
  if (target2.kind === "mimic" || target2.kind === "statue" || target2.kind === "armoredStatue") resist = 1 + depth;
  else if (target2.kind === "piranha" || target2.kind === "bee") resist = 1 + depth / 2;
  else if (target2.kind === "wraith") resist = (1 + depth / 4) / 5;
  else if (target2.kind === "swarm") resist = 1 + target2.exp === 1 ? 1 + 3 : 1 + target2.exp;
  else resist = 1 + target2.exp;
  resist *= 1 + 4 * Math.pow(target2.hp / target2.maxHp, 2);
  for (const id of Object.keys(target2.buffs)) {
    if (MAJOR_DEBUFF_IDS.has(id)) resist *= 1 - MAJOR_DEBUFF_WEAKEN;
    else if (MINOR_DEBUFF_IDS.has(id) || isNegativeBuff(id)) resist *= 1 - MINOR_DEBUFF_WEAKEN;
  }
  return resist;
}
function resolveCorruptionZap(args) {
  const { resistance, buffs, alreadyDoomed, corruptionImmune: corruptionImmune2, immune, rolls: rolls2 } = args;
  const power = alreadyDoomed ? resistance - 1e-3 : args.power;
  const corruptEnemy = () => alreadyDoomed ? { kind: "refuse" } : corruptionImmune2 ? { kind: "doom" } : { kind: "corrupt" };
  const debuffEnemy = (major) => {
    const table = major ? MAJOR_DEBUFF_WEIGHTS : MINOR_DEBUFF_WEIGHTS;
    const usable = table.map(([id2, weight]) => [id2, buffs[id2] !== void 0 || immune(id2) ? 0 : weight]);
    const ids = usable.map(([id2]) => id2);
    const index = Random_exports.weighted(usable.map(([, weight]) => weight), rolls2);
    const id = index === null ? void 0 : ids[index];
    if (id !== void 0) return { kind: "debuff", id };
    return major ? corruptEnemy() : debuffEnemy(true);
  };
  if (power > resistance) return corruptEnemy();
  return debuffEnemy(rolls2.float() < power / resistance);
}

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
var CORRUPTION_IMMUNE_KINDS = /* @__PURE__ */ new Set([
  "crystalSpire",
  "demonSpawner",
  "pylon",
  "rotHeart",
  "yog"
]);
var CORRUPTION_IMMUNE_ALLIES = /* @__PURE__ */ new Set([
  "mirror",
  "prismatic",
  "shadowClone",
  "spiritHawk",
  "ninjaLog",
  "earthGuardian",
  "ward",
  "lightAlly",
  "lotus"
]);
function corruptionImmune(defender) {
  if (Char.isBoss(defender)) return true;
  if (defender.kind !== void 0 && CORRUPTION_IMMUNE_KINDS.has(defender.kind)) return true;
  if (defender.allyKind !== void 0 && CORRUPTION_IMMUNE_ALLIES.has(defender.allyKind)) return true;
  return false;
}
var NEGATIVE_BUFFS = Char.negativeBuffs;

// tools/verifyWandCorruption.ts
var failed = 0;
var check = (name, ok) => {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}`);
  if (!ok) failed++;
};
var neg = (id) => id === "bleeding" || id === "doom";
var target = (over = {}) => ({ kind: "gnoll", hp: 10, maxHp: 10, exp: 2, buffs: {}, ...over });
var near = (a, b) => Math.abs(a - b) < 1e-9;
check("power is 3 + level/3", near(corruptingPower(0), 3) && near(corruptingPower(6), 5));
check("full health: resist = (1+EXP) * 5; half: *2; quarter: *1.25", near(corruptionResistance(target(), 5, neg), 15) && near(corruptionResistance(target({ hp: 5 }), 5, neg), 6) && near(corruptionResistance(target({ hp: 2.5 }), 5, neg), 3.75));
check("a MAJOR debuff halves, a MINOR (or other negative) costs a quarter, positives cost nothing", near(corruptionResistance(target({ buffs: { amok: 5 } }), 5, neg), 7.5) && near(corruptionResistance(target({ buffs: { weakness: 5 } }), 5, neg), 11.25) && near(corruptionResistance(target({ buffs: { bleeding: 5 } }), 5, neg), 11.25) && near(corruptionResistance(target({ buffs: { haste: 5 } }), 5, neg), 15));
check("mimic/statue use 1+depth; piranha/bee 1+depth/2; wraith (1+depth/4)/5", near(corruptionResistance(target({ kind: "statue" }), 8, neg), 9 * 5) && near(corruptionResistance(target({ kind: "piranha" }), 8, neg), 5 * 5) && near(corruptionResistance(target({ kind: "wraith" }), 8, neg), 3 / 5 * 5));
check("an EXP-less swarm resists as 1+3", near(corruptionResistance(target({ kind: "swarm", exp: 0 }), 5, neg), 4 * 5));
var rolls = (...values) => {
  let i = 0;
  return { float: () => values[i++ % values.length] };
};
var zap = (over = {}) => resolveCorruptionZap({
  power: 3,
  resistance: 15,
  buffs: {},
  alreadyDoomed: false,
  corruptionImmune: false,
  immune: () => false,
  rolls: rolls(0.5),
  ...over
});
check("power above resistance corrupts; a corruption-immune target takes Doom instead", zap({ power: 20 }).kind === "corrupt" && zap({ power: 20, corruptionImmune: true }).kind === "doom");
check("power below resistance: a tier roll under power/resistance is MAJOR, else MINOR", (() => {
  const major = zap({ rolls: rolls(0.1, 0) });
  const minor = zap({ rolls: rolls(0.9, 0) });
  return major.kind === "debuff" && major.id === "amok" && minor.kind === "debuff" && minor.id === "weakness";
})());
check("weights: amok 3 / hex 2 / paralysis 1 (draw 0.49 -> amok, 0.6 -> hex, 0.9 -> paralysis)", ["0.49", "0.6", "0.9"].map((r) => {
  const o = zap({ rolls: rolls(0, Number(r)) });
  return o.kind === "debuff" ? o.id : o.kind;
}).join() === "amok,hex,paralysis");
check("present or immune debuffs drop out; an empty MINOR pool goes up to MAJOR", (() => {
  const all = { weakness: 1, vulnerable: 1, cripple: 1, blindness: 1, terror: 1 };
  const o = zap({ buffs: all, rolls: rolls(0.9, 0) });
  const immune = zap({ immune: (id) => id === "amok", rolls: rolls(0, 0) });
  return o.kind === "debuff" && o.id === "amok" && immune.kind === "debuff" && immune.id === "hex";
})());
check("an exhausted MAJOR pool corrupts", zap({ buffs: { amok: 1, hex: 1, paralysis: 1 }, rolls: rolls(0) }).kind === "corrupt");
check("an already-doomed target is debuffed, and refused once both tiers are spent", zap({ alreadyDoomed: true, rolls: rolls(0, 0) }).kind === "debuff" && zap({ alreadyDoomed: true, buffs: { doom: 1, amok: 1, hex: 1, paralysis: 1 }, rolls: rolls(0) }).kind === "refuse");
check(
  "LightAlly has Java AllyBuff immunity and therefore receives Doom instead of conversion",
  corruptionImmune({ allyKind: "lightAlly" }) && zap({ power: 20, corruptionImmune: corruptionImmune({ allyKind: "lightAlly" }) }).kind === "doom"
);
if (failed > 0) {
  console.log(`verifyWandCorruption: ${failed} FAILED`);
  process.exit(1);
}
console.log("verifyWandCorruption: OK");
