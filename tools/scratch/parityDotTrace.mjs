// tools/parityDotTrace.ts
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
    if (id === "burning") {
      delete buffs.chill;
      const burnMax = 3 + Math.floor(scalingDepth / 4);
      damage += 1 + Math.trunc((random.float(1) + random.float(1)) * burnMax / 2);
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

// node_modules/mwg/dist/core/JavaRandom.js
var MULTIPLIER = 0x5deece66dn;
var ADDEND = 0xbn;
var MASK = (1n << 48n) - 1n;
var JavaRandom = class {
  constructor(seed = 0, options = {}) {
    this.state = 0n;
    this.onDraw = options.onDraw;
    this.setSeed(seed);
  }
  /** restarts the sequence, as `Random.setSeed` does */
  setSeed(seed) {
    this.state = (BigInt.asIntN(64, BigInt(seed)) ^ MULTIPLIER) & MASK;
  }
  /** the next `bits` (1 to 32) pseudorandom bits; a 32-bit draw is signed, as in Java */
  next(bits) {
    if (!Number.isInteger(bits) || bits < 1 || bits > 32)
      throw new Error(`next needs 1 to 32 bits, got ${bits}`);
    this.state = this.state * MULTIPLIER + ADDEND & MASK;
    const top = Number(this.state >> BigInt(48 - bits));
    const value = bits === 32 ? top | 0 : top;
    this.onDraw?.({ bits, value });
    return value;
  }
  /**
   * With no argument, any int (`nextInt()`); with a positive `bound`, an int in
   * `[0, bound)` (`nextInt(bound)`), drawn without modulo bias the way Java does.
   */
  nextInt(bound) {
    if (bound === void 0)
      return this.next(32);
    if (!Number.isInteger(bound) || bound <= 0 || bound > 2147483647) {
      throw new Error(`nextInt needs a bound from 1 to 2147483647, got ${bound}`);
    }
    if ((bound & -bound) === bound)
      return Math.floor(bound * this.next(31) / 2147483648);
    let bits;
    let value;
    do {
      bits = this.next(31);
      value = bits % bound;
    } while (bits - value + (bound - 1) > 2147483647);
    return value;
  }
  /** a signed 64-bit integer, two 32-bit draws combined as Java does */
  nextLong() {
    const high = BigInt(this.next(32));
    const low = BigInt(this.next(32));
    return BigInt.asIntN(64, (high << 32n) + low);
  }
  /** a double in `[0, 1)` from 53 random bits */
  nextDouble() {
    return (this.next(26) * 134217728 + this.next(27)) / 2 ** 53;
  }
  /** a float in `[0, 1)` from 24 random bits */
  nextFloat() {
    return this.next(24) / 16777216;
  }
  nextBoolean() {
    return this.next(1) !== 0;
  }
};

// src/spdRng.ts
var U64 = (1n << 64n) - 1n;
function u64(value) {
  return value & U64;
}
var traceDrawLog = null;
var traceDrawCount = 0;
var traceStackWindow = null;
var traceStacks = [];
function traceDraw(draw) {
  if (traceDrawLog === null) return;
  traceDrawLog.push(`${draw.bits}:${draw.value}`);
  if (traceStackWindow !== null && traceDrawCount >= traceStackWindow[0] && traceDrawCount <= traceStackWindow[1]) {
    traceStacks.push(`#${traceDrawCount} ${draw.bits}:${draw.value} :: ${(new Error().stack ?? "").split("\n").slice(2, 9).join(" <- ")}`);
  }
  traceDrawCount++;
}
var SpdJavaRandom = class extends JavaRandom {
  constructor(seed) {
    super(seed, { onDraw: traceDraw });
  }
  nextInt(bound) {
    if (bound !== void 0 && bound <= 0) return 0;
    return super.nextInt(bound);
  }
};
function spdScramble(seed) {
  let value = u64(seed);
  value = u64((value ^ value >> 32n) * 0xbea225f9eb34556dn);
  value = u64((value ^ value >> 29n) * 0xbea225f9eb34556dn);
  value = u64((value ^ value >> 32n) * 0xbea225f9eb34556dn);
  return u64(value ^ value >> 29n);
}
var SpdRandom = class {
  static {
    this.stack = [new SpdJavaRandom(BigInt(Math.floor(Math.random() * 2 ** 48)))];
  }
  static top() {
    return this.stack[this.stack.length - 1];
  }
  static pushGenerator(seed) {
    this.stack.push(seed === void 0 ? new SpdJavaRandom(BigInt(Math.floor(Math.random() * 2 ** 48))) : new SpdJavaRandom(spdScramble(seed)));
  }
  static popGenerator() {
    if (this.stack.length > 1) this.stack.pop();
  }
  /**
   * `Random.Float()`: `nextFloat()`'s output (n/2^24 for n < 2^24) is always exactly
   * representable in a JS double, so no `Math.fround` is needed here - but every arithmetic
   * op Java performs ON that float (multiply by a range, add a min, sum into an accumulator)
   * IS float-precision and must be frounded at each step, since Java narrows at every `float`
   * assignment/operator, not just at a final cast. Missing this class of narrowing was the
   * root cause of a real seed-42-depth-3 desync in `spdLevelGen`'s builder (see its own
   * float-precision comments) - fixed at the root here so every caller benefits.
   */
  static float() {
    return this.top().nextFloat();
  }
  /** `Random.Float(float max)`: `Float() * max`, float*float=float. */
  static floatMax(max) {
    return Math.fround(this.float() * max);
  }
  /** `Random.Float(float min, float max)`: `min + Float(max - min)`, each op float-precision. */
  static floatRange(min, max) {
    return Math.fround(min + this.floatMax(Math.fround(max - min)));
  }
  /** `Random.NormalFloat`: two independent float draws, summed/halved/added at float precision. */
  static normalFloat(min, max) {
    const range = Math.fround(max - min);
    const a = this.floatMax(range);
    const b = this.floatMax(range);
    return Math.fround(min + Math.fround(Math.fround(a + b) / 2));
  }
  static int(max) {
    return max > 0 ? this.top().nextInt(max) : 0;
  }
  static intRange0(min, max) {
    return min + this.int(max - min);
  }
  static intRange(min, max) {
    return min + this.int(max - min + 1);
  }
  /**
   * Random.NormalIntRange: min + (int)((Float() + Float()) * (max - min + 1) / 2f) -
   * every op is float in Java, then a truncating (int) cast. The double-precision
   * version this replaced could land on the other side of an integer boundary from
   * Java’s float-rounded value, flipping a setSize() dimension by one.
   */
  static normalIntRange(min, max) {
    const sum = Math.fround(this.float() + this.float());
    const scaled = Math.fround(sum * (max - min + 1));
    return min + Math.trunc(scaled / 2);
  }
  static long() {
    return this.top().nextLong();
  }
  /**
   * `Random.chances(float[])`: cumulative-sum weighted pick, -1 (mapped to 0 by callers'
   * clamp) if none. Java's `sum`/running `acc` are both `float` locals, so each `+=` narrows -
   * fround per step, not just at the end, since the accumulated rounding error can differ.
   */
  static chances(weights) {
    let sum = 0;
    for (const w of weights) sum = Math.fround(sum + w);
    const value = this.floatRange(0, sum);
    let acc = 0;
    for (let i = 0; i < weights.length; i++) {
      acc = Math.fround(acc + weights[i]);
      if (value < acc) return i;
    }
    return -1;
  }
  static element(arr) {
    return arr[this.int(arr.length)];
  }
  /** `Random.shuffle(List)` -> `Collections.shuffle`: back-to-front swap with `nextInt(i+1)`. */
  static shuffle(list) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = this.int(i + 1);
      const tmp = list[i];
      list[i] = list[j];
      list[j] = tmp;
    }
  }
  /** `Random.shuffle(T[] array)`: SPD's own forward-swap variant, distinct from `Collections.shuffle`. */
  static shuffleArrayForward(arr) {
    for (let i = 0; i < arr.length - 1; i++) {
      const j = this.intRange0(i, arr.length);
      if (j !== i) {
        const tmp = arr[i];
        arr[i] = arr[j];
        arr[j] = tmp;
      }
    }
  }
};

// tools/parityDotTrace.ts
var javaPath = process.argv[process.argv.indexOf("--java") + 1];
if (!javaPath) {
  console.error("usage: parityDotTrace.mjs --java <dump>");
  process.exit(2);
}
var lines = readFileSync(javaPath, "utf8").split("\n").filter((line) => line.trim().length > 0);
var header = JSON.parse(lines[0]);
if (header.tool !== "parityDotTrace-java") {
  console.error(`not a DoT dump: ${javaPath}`);
  process.exit(2);
}
var cases = lines.slice(1).map((line) => JSON.parse(line));
var failed = 0;
var gate = (name, ok, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`);
  if (!ok) failed++;
};
for (const c of cases) {
  const seed = BigInt(c.seed ?? "1");
  const rng = new SpdJavaRandom(spdScramble(seed));
  const unused = (name) => {
    throw new Error(`DoT trace: SimulationRandom.${name} has no draw here`);
  };
  const random = {
    float: (max) => rng.nextFloat() * max,
    normalRange: () => unused("normalRange"),
    range: () => unused("range"),
    int: () => unused("int"),
    chance: () => unused("chance")
  };
  const id = c.buff === "burning" || c.buff === "poison" || c.buff === "bleeding" ? c.buff : null;
  if (id === null) {
    gate(`${c.buff} case known`, false, "unknown buff");
    continue;
  }
  let buffs;
  if (id === "burning") buffs = { burning: c.start ?? 8 };
  else if (id === "poison") buffs = { poison: c.start ?? 6 };
  else buffs = { bleeding: c.start ?? 12 };
  const ticks = [];
  for (let i = 0; i < 120 && buffs[id] !== void 0; i++) {
    const result = advanceBuffs(buffs, random, c.depth ?? 0);
    ticks.push(result.damage);
    buffs = result.buffs;
  }
  const want = c.ticks ?? [];
  const same = ticks.length === want.length && ticks.every((tick, i) => tick === want[i]);
  gate(
    `${c.buff} start=${c.start} depth=${c.depth} seed=${c.seed}: ${ticks.length} ticks match Java`,
    same,
    same ? `total=${ticks.reduce((a, b) => a + b, 0)}` : `java=[${want.join(",")}] ts=[${ticks.join(",")}]`
  );
  gate(
    `${c.buff} start=${c.start} depth=${c.depth} seed=${c.seed}: detach matches`,
    buffs[id] === void 0 === (c.detached === true)
  );
}
if (failed > 0) {
  console.error(`${failed} DoT check(s) failed`);
  process.exit(1);
}
console.log("DoT ticks: all checks pass");
