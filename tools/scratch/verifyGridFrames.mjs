// ../../Users/miche/dev/mwg-pixel-dungeon/node_modules/mwg/dist/core/JavaRandom.js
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
   * v3.3.8's version treats a negative weight as 0 and returns -1 BEFORE drawing when the total
   * is not positive (an exhausted `Generator` deck): the older source this port first followed
   * drew a throw-away float there, which the standalone Generator parity stage (2026-10-06)
   * showed shifted the pick that follows every deck refill.
   */
  static chances(weights) {
    let sum = 0;
    for (const w of weights) sum = Math.fround(sum + Math.max(0, w));
    if (sum <= 0) return -1;
    const value = this.floatRange(0, sum);
    let acc = 0;
    for (let i = 0; i < weights.length; i++) {
      acc = Math.fround(acc + Math.max(0, weights[i]));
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

// src/spdLevelGen/paintLevel.ts
var Terrain = {
  CHASM: 0,
  EMPTY: 1,
  GRASS: 2,
  EMPTY_WELL: 3,
  WALL: 4,
  DOOR: 5,
  ENTRANCE: 7,
  EXIT: 8,
  EMBERS: 9,
  LOCKED_DOOR: 10,
  PEDESTAL: 11,
  WALL_DECO: 12,
  BARRICADE: 13,
  EMPTY_SP: 14,
  HIGH_GRASS: 15,
  FURROWED_GRASS: 30,
  SECRET_DOOR: 16,
  SECRET_TRAP: 17,
  TRAP: 18,
  INACTIVE_TRAP: 19,
  EMPTY_DECO: 20,
  /** SOLID in Java; no room this port paints places it, but `canMerge` must still stop at it. */
  LOCKED_EXIT: 21,
  UNLOCKED_EXIT: 22,
  SIGN: 23,
  WELL: 24,
  STATUE: 25,
  STATUE_SP: 26,
  BOOKSHELF: 27,
  ALCHEMY: 28,
  WATER: 29,
  CRYSTAL_DOOR: 31,
  REGION_DECO: 33,
  REGION_DECO_ALT: 34,
  /** `MiningLevel`'s two quest terrains (tag `v3.3.8`): both `SOLID` only - they block movement
   *  but not sight, and a pickaxe mines them like a wall. */
  MINE_CRYSTAL: 35,
  MINE_BOULDER: 36
};
var PASSABLE_TERRAIN = /* @__PURE__ */ new Set([
  Terrain.EMPTY,
  Terrain.GRASS,
  Terrain.EMPTY_WELL,
  Terrain.WATER,
  Terrain.DOOR,
  Terrain.ENTRANCE,
  Terrain.EXIT,
  Terrain.UNLOCKED_EXIT,
  Terrain.EMBERS,
  Terrain.PEDESTAL,
  Terrain.EMPTY_SP,
  Terrain.HIGH_GRASS,
  Terrain.SECRET_TRAP,
  Terrain.INACTIVE_TRAP,
  Terrain.EMPTY_DECO
]);

// src/scenes/dungeonGridFrames.ts
var FLOOR_TERRAIN = /* @__PURE__ */ new Set([
  Terrain.EMPTY,
  Terrain.GRASS,
  Terrain.EMPTY_WELL,
  Terrain.ENTRANCE,
  Terrain.EXIT,
  Terrain.EMBERS,
  Terrain.PEDESTAL,
  Terrain.EMPTY_SP,
  Terrain.SECRET_TRAP,
  Terrain.TRAP,
  Terrain.INACTIVE_TRAP,
  Terrain.EMPTY_DECO,
  Terrain.LOCKED_EXIT,
  Terrain.WELL,
  Terrain.WATER,
  Terrain.HIGH_GRASS,
  Terrain.FURROWED_GRASS
]);
var DOOR_TERRAIN = /* @__PURE__ */ new Set([Terrain.DOOR, Terrain.LOCKED_DOOR, Terrain.CRYSTAL_DOOR]);
var STITCHED_WALL = /* @__PURE__ */ new Set([Terrain.WALL, Terrain.WALL_DECO, Terrain.SECRET_DOOR, Terrain.LOCKED_EXIT, Terrain.BOOKSHELF]);
function gridFrames(context2, setting) {
  const frames = new Array(context2.width * context2.height).fill(-1);
  if (setting < 0) return frames;
  for (let y = 0; y < context2.height; y++) {
    for (let x = 0; x < context2.width; x++) {
      if (x % 2 !== y % 2) continue;
      const raw = context2.rawTerrainAt(x, y);
      if (raw === void 0) continue;
      if (FLOOR_TERRAIN.has(raw)) frames[x + y * context2.width] = setting;
      else if (DOOR_TERRAIN.has(raw)) {
        const above = y > 0 ? context2.rawTerrainAt(x, y - 1) : void 0;
        frames[x + y * context2.width] = above !== void 0 && STITCHED_WALL.has(above) ? 12 + setting : 4 + setting;
      }
    }
  }
  return frames;
}

// tools/verifyGridFrames.ts
var failed = 0;
var check = (name, ok) => {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}`);
  if (!ok) failed++;
};
var W = 4;
var H = 3;
var map = [
  Terrain.WALL,
  Terrain.WALL,
  Terrain.WALL,
  Terrain.WALL,
  Terrain.EMPTY,
  Terrain.DOOR,
  Terrain.GRASS,
  Terrain.WATER,
  Terrain.WALL_DECO,
  Terrain.HIGH_GRASS,
  Terrain.EMPTY,
  Terrain.WALL
];
var context = {
  width: W,
  height: H,
  tileVariance: new Array(W * H).fill(0),
  terrainAt: () => 0,
  visualTerrainAt: (x, y) => map[x + y * W],
  rawTerrainAt: (x, y) => x >= 0 && y >= 0 && x < W && y < H ? map[x + y * W] : void 0,
  inside: (x, y) => x >= 0 && y >= 0 && x < W && y < H
};
var at = (frames, x, y) => frames[x + y * W];
var off = gridFrames(context, -1);
check("grid off draws nothing", off.every((f) => f === -1));
var on = gridFrames(context, 2);
check("walls never get a grid frame", [0, 1, 2, 3].every((x) => at(on, x, 0) === -1));
check("checkerboard: (0,1) is off-parity", at(on, 0, 1) === -1);
check("checkerboard: (1,1) floor-like door takes 12+setting under a wall", at(on, 1, 1) === 14);
check("checkerboard: (3,1) water shows the setting", at(on, 3, 1) === 2);
check("checkerboard: (2,1) grass is off-parity", at(on, 2, 1) === -1);
check("high grass on-parity (1,2)? parity 1 vs 2 is off", at(on, 1, 2) === -1);
check("empty floor on-parity (2,2) shows the setting", at(on, 2, 2) === 2);
check("setting 0 uses frame 0 and door 12", at(gridFrames(context, 0), 3, 1) === 0 && at(gridFrames(context, 0), 1, 1) === 12);
var map2 = [Terrain.EMPTY, Terrain.EMPTY, Terrain.EMPTY, Terrain.DOOR];
var ctx2 = { ...context, width: 2, height: 2, tileVariance: [0, 0, 0, 0], rawTerrainAt: (x, y) => x >= 0 && y >= 0 && x < 2 && y < 2 ? map2[x + y * 2] : void 0 };
check("door under floor takes 4+setting", gridFrames(ctx2, 1)[3] === 5);
if (failed > 0) {
  console.error(`${failed} grid check(s) failed`);
  process.exit(1);
}
console.log("verifyGridFrames: OK");
