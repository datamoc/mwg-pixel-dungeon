// tools/verifyAttackGates.ts
import { readFileSync } from "node:fs";

// src/talentEffects.ts
function weaponRechargingDamage(damage, rank) {
  return Math.round(damage * 1.025 + 0.025 * rank);
}
function empoweredStrikeBonus(subclass, rank) {
  return subclass === "battlemage" ? rank : 0;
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

// src/simulation/attackTalentBonuses.ts
function resolveAttackTalentBonuses(damage, state, random) {
  let usedSuckerPunch = false;
  let usedPhysicalBonusAttack = false;
  let usedPatientStrike = false;
  let usedFollowup = false;
  let usedDeadlyFollowup = false;
  if (state.isLiveHero) damage += empoweredStrikeBonus(state.subclass, state.empoweredStrikeRank);
  if (Char.isHero(state) && state.surprise && state.suckerPunchRank > 0 && !state.suckerPunchAlreadyUsed) {
    damage += random.range(state.suckerPunchRank, 2);
    usedSuckerPunch = true;
  }
  if (state.isLiveHero && state.physicalBonusAttacks > 0) {
    damage += state.physicalBonusDamage;
    usedPhysicalBonusAttack = true;
  }
  if (state.isLiveHero && state.patientStrikeReady) {
    damage += state.patientStrikeRank;
    usedPatientStrike = true;
  }
  if (state.isLiveHero && state.followupReady) {
    damage += state.followupDamage;
    usedFollowup = true;
  }
  if (state.isLiveHero && state.deadlyFollowupReady) {
    damage = Math.round(damage * (1 + 0.08 * state.deadlyFollowupRank));
    usedDeadlyFollowup = true;
  }
  return { damage, usedSuckerPunch, usedPhysicalBonusAttack, usedPatientStrike, usedFollowup, usedDeadlyFollowup };
}

// src/simulation/attackModifiers.ts
function modifyAttackDamage(damage, state) {
  if (state.charmedTowardDefender || state.defenderSpectatorFrozen) damage = 0;
  if (state.attackerIsHero && state.weaponAugment === "speed") damage = Math.round(damage * 0.7);
  else if (state.attackerIsHero && state.weaponAugment === "damage") damage = Math.round(damage * 1.5);
  if (state.attackerIsHero && state.weaponRechargingRank > 0 && state.rechargingWindow) {
    damage = weaponRechargingDamage(damage, state.weaponRechargingRank);
  }
  if (state.attackerIsHero && !state.monkUnarmedAttack) damage += state.ringForceBonus;
  return damage;
}

// src/simulation/duelistAbilities.ts
function combinedLethalityTest(opts) {
  const tests = opts.trackerTurns > 0 && opts.storedWeapon !== null && opts.storedWeapon !== void 0 && opts.storedWeapon !== opts.swingWeapon && opts.isHeroMelee;
  if (!tests) return { tests: false, executes: false };
  const threshold = opts.targetIsBossOrMiniboss ? 0 : 0.4 * opts.talentPoints / 3;
  const executes = !opts.targetIsAlly && threshold > 0 && opts.predictedHp > 0 && opts.predictedHp <= opts.targetMaxHp * threshold;
  return { tests: true, executes };
}

// src/simulation/preparation.ts
var KO_THRESHOLDS = [
  [0.03, 0.04, 0.05, 0.06],
  [0.1, 0.13, 0.17, 0.2],
  [0.2, 0.27, 0.33, 0.4],
  [0.5, 0.67, 0.83, 1]
];
function preparationKoThreshold(level, enhancedLethalityRank) {
  const row = KO_THRESHOLDS[Math.min(Math.max(level, 1), 4) - 1];
  return row[Math.min(Math.max(enhancedLethalityRank, 0), 3)] ?? row[0];
}
function preparationCanKo(currentHp, maxHp, level, enhancedLethalityRank, bossOrMiniboss) {
  if (maxHp <= 0) return false;
  const threshold = preparationKoThreshold(level, enhancedLethalityRank);
  return currentHp / maxHp < (bossOrMiniboss ? threshold / 5 : threshold);
}

// src/simulation/attackGates.ts
function attackGate(defender, checks) {
  if ((defender.kind === "monk" || defender.kind === "senior") && defender.buffs["focus"]) return "monkFocus";
  if (defender.kind === "yog" && checks.yogShielded()) return "yogShielded";
  if (defender.kind === "yogFist" && checks.fistGuarded()) return "fistGuarded";
  if (defender.kind === "pylon" && !defender.pylonActive) return "pylonInert";
  if (defender.kind === "dm300" && defender.dmSupercharged) return "dm300Supercharged";
  return null;
}
function isSurpriseAttack(a) {
  return a.attackerIsHero && a.canSurprise && (a.defenderSleeping || !a.defenderIsHero && !a.defenderSeesHero || a.attackerInvisible);
}
function isForcedHit(a) {
  return a.chargedShotThrow || a.heroSpinning || a.abilityForceHit || a.crossbowMeleeWithShot || a.illuminatedGuaranteed;
}
var DAGGER_SURPRISE_FRACTION = { dagger: 0.75, dirk: 0.67, assassinsblade: 0.5 };
function daggerSurpriseFraction(a) {
  return a.attackerIsHero && a.melee && a.surprise ? DAGGER_SURPRISE_FRACTION[a.weaponKey] ?? 0 : 0;
}
function daggerSurpriseRange(damage, fraction) {
  const [lo, hi] = damage;
  return [lo + Math.round((hi - lo) * fraction), hi];
}
function powerAllyAttackFactor(a) {
  return a.poweredAlly ? a.beamingMarkOnVictim ? a.beamingFactor : a.powerFactor : 1;
}
function executeDecision(i) {
  const cl = combinedLethalityTest({
    trackerTurns: i.trackerTurns,
    storedWeapon: i.storedWeapon,
    swingWeapon: i.swingWeapon,
    isHeroMelee: i.isHeroMelee,
    targetIsAlly: i.targetIsAlly,
    targetIsBossOrMiniboss: i.bossOrMiniboss,
    talentPoints: i.combinedLethalityPoints,
    predictedHp: i.predictedHp,
    targetMaxHp: i.maxHp
  });
  const assassin = i.prepLevel !== void 0 && i.predictedHp > 0 && preparationCanKo(i.predictedHp, i.maxHp, i.prepLevel, i.enhancedLethalityRank, i.bossOrMiniboss);
  return { gate: cl.tests, combined: cl.executes, assassin };
}
function attackFlags(i) {
  return { surprise: isSurpriseAttack(i.surprise), forced: isForcedHit(i.forced) };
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
function stoneGlyphReduction(accuracy, evasion, procMulti) {
  if (!(accuracy > 0)) return 1;
  const scaled = Math.max(0, evasion) * procMulti;
  const hitChance = scaled >= accuracy ? accuracy / scaled / 2 : 1 - scaled / accuracy / 2;
  return Math.min(1, Math.max(0.25, (1 + 3 * hitChance) / 4));
}
function displacementProcChance(multiplier) {
  return 1 / 20 * multiplier;
}
function repulsionProcChance(level, multiplier) {
  return (level + 1) / (level + 5) * multiplier;
}

// src/simulation/attackGlyphs.ts
function defenderGlyphDecision(i, random) {
  let damage = i.damage;
  if (i.stone && damage > 0) damage = Math.ceil(damage * stoneGlyphReduction(i.attackerAccuracy, i.defenderEvasion, i.procMultiplier));
  const displace = i.displacement && random.chance(displacementProcChance(i.procMultiplier));
  return { damage, displace };
}
function repulsionDecision(level, procMultiplier, random) {
  const chance = repulsionProcChance(level, procMultiplier);
  const proc = random.chance(chance);
  return { proc, power: proc ? Math.round(2 * Math.max(1, chance)) : 0 };
}

// src/simulation/buffs.ts
var BUFF_DURATION = (() => {
  const values = { ...BUFF_DURATION_DATA };
  return values;
})();
function doomDamage(damage, target) {
  if (!(target.hasDoom || target.buffs?.doom !== void 0) || target.isNPC || target.allyKind === "lotus") return damage;
  if (target.kind === "king" && (target.kingPhase ?? 1) > 1) return damage;
  return Math.floor(Math.fround(damage * Math.fround(1.67)) + 0.5);
}
function electricDamageHalved(kind, elementalType, yogFistType) {
  if (kind === "elemental") return (elementalType ?? "fire") === "shock";
  if (kind === "dm100" || kind === "pylon") return true;
  if (kind === "yogFist") return yogFistType === "bright";
  return false;
}
var NEGATIVE_BUFFS = Char.negativeBuffs;
function absorbShield(shield, damage) {
  const blocked = Math.min(shield, damage);
  return { shield: shield - blocked, damage: damage - blocked };
}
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

// src/simulation/clericSpells.ts
var LIFE_LINK_COST = 2;
function lifeLinkDuration(talentRank) {
  return Math.round(6.67 + 3.33 * talentRank);
}
function shieldOfLightRange(talentRank) {
  const min = 1 + Math.max(0, talentRank);
  return [min, 2 * min];
}
function powerOfManyDamageFactor(lifeLinkRank) {
  return lifeLinkRank > 0 ? 0.7 - 0.05 * Math.min(4, lifeLinkRank) : 0.75;
}

// src/simulation/attackDefenseCuts.ts
function defenseCuts(i, random) {
  let damage = i.damage;
  if (i.skeletonWard && damage > 0) damage = Math.max(0, damage - 2);
  if (i.shieldOfLight && damage > 0) {
    const [min, max] = shieldOfLightRange(i.shieldOfLightRank);
    damage = Math.max(0, damage - random.normalRange(min, max));
  }
  return damage;
}

// src/simulation/chasmJump.ts
function heroFallLanding(hp, maxHp, random) {
  const bleedAmount = Math.round(maxHp / (6 + 6 * (hp / maxHp)));
  const half = Math.floor(hp / 2);
  const damage = Math.max(half, random.normalRange(half, Math.floor(maxHp / 4)));
  return { damage, bleedAmount };
}

// src/simulation/trapDamage.ts
function dartTrapDamage(armor, random) {
  const dart = random.normalRange(4, 8);
  return Math.max(0, dart - random.normalRange(armor[0], armor[1]));
}
function trapHitDamage(min, max, armor, random) {
  const hit = random.normalRange(min, max);
  return Math.max(0, hit - random.normalRange(armor[0], armor[1]));
}
function grippingTrapBleed(depth, armor, random) {
  const dr = Math.floor(random.normalRange(armor[0], armor[1]) / 2);
  return Math.max(0, 2 + Math.floor(depth / 2) - dr);
}
function flashingTrapBleed(depth, armor, random) {
  const dr = Math.floor(random.normalRange(armor[0], armor[1]) / 2);
  return Math.max(0, 4 + Math.floor(depth / 2) - dr);
}

// src/simulation/heroMitigation.ts
function heroMitigation(i, random) {
  let scaled = i.tenacityMultiplier < 1 ? Math.ceil(i.amount * i.tenacityMultiplier) : i.amount;
  scaled = doomDamage(scaled, i.doomTarget);
  if (i.antiMagic) {
    const { level, multiplier } = i.antiMagic;
    const reduction = random.normalRange(Math.round(level * multiplier), Math.round((3 + level * 1.5) * multiplier));
    scaled = Math.max(0, scaled - reduction);
  }
  if (i.holyWardCut !== null && scaled > 0) scaled = Math.max(0, scaled - i.holyWardCut);
  let damage = Math.max(0, scaled);
  let deferred = 0;
  if (i.viscosityPercent !== null && damage > 0) {
    const percent = i.viscosityPercent;
    const wouldDefer = percent > 1 ? Math.round(damage / percent) : Math.ceil(damage * percent);
    if (wouldDefer > 0) {
      deferred = wouldDefer;
      damage = percent > 1 ? Math.round(damage / percent) - wouldDefer : damage - wouldDefer;
    }
  }
  return { damage, deferred };
}

// src/simulation/attackWeaponAffixes.ts
function friendlyProcChance(multiplier) {
  return 1 / 10 * multiplier;
}
function grimExecuteChance(level, multiplier, defenderHp, defenderMaxHp) {
  const maxChance = (0.5 + 0.05 * level) * multiplier;
  const missing = defenderMaxHp > 0 ? (defenderMaxHp - defenderHp) / defenderMaxHp : 0;
  return maxChance * missing * missing;
}
function corruptingProcChance(level, multiplier) {
  return (level + 5) / (level + 25) * multiplier;
}
function lethalMomentumChance(talentPoints) {
  return 0.34 + 0.33 * talentPoints;
}

// src/simulation/attackProcRolls.ts
function procChance(i) {
  switch (i.proc) {
    case "friendly":
      return friendlyProcChance(i.multiplier);
    case "corrupting":
      return corruptingProcChance(i.weaponLevel, i.multiplier);
    case "grim":
      return grimExecuteChance(i.weaponLevel, i.multiplier, i.hp, i.maxHp);
    case "lethalMomentum":
      return lethalMomentumChance(i.rank);
    //Nominal probabilities of the two integer-draw rolls (`procRoll` draws `int`, not `chance`).
    case "fireImbue":
      return 1 / 2;
    case "shieldOfLightCut":
      return Math.min(1, (1 + i.rank) / 6);
  }
}
function procRoll(i, random) {
  if (i.proc === "fireImbue") return random.int(0, 2) === 0;
  if (i.proc === "shieldOfLightCut") return random.int(0, 6) < 1 + i.rank;
  return random.chance(procChance(i));
}

// src/simulation/shove.ts
function shoveStep(from, dx, dy, canStep) {
  if (dx === 0 && dy === 0) return null;
  const next = { x: from.x + dx, y: from.y + dy };
  return canStep(next.x, next.y) ? next : null;
}

// src/simulation/charmRecover.ts
var CHARM_RECOVER_TURNS = 5;
function charmRecover(turns) {
  const left = turns - CHARM_RECOVER_TURNS;
  return left > 0 ? left : null;
}

// src/simulation/onHitDamage.ts
function onHitDamage(i) {
  if (i.rule === "mirrorHoly") return i.bonus;
  return electricDamageHalved(i.target.kind, i.target.elementalType, i.target.yogFistType) ? Math.round(i.arcDamage / 2) : i.arcDamage;
}

// src/simulation/capeOfThorns.ts
function capeOfThornsStep(state, damage, k, random) {
  let { level, charge, cooldown, exp } = state;
  let radiated = false;
  let leveledUp = false;
  if (cooldown === 0) {
    charge += damage * (k.chargePerDamageBase + k.chargePerDamagePerLevel * level);
    if (charge >= k.chargeCap) {
      charge = 0;
      cooldown = k.cooldownBase + level;
      radiated = true;
    }
  }
  let remaining = damage;
  let deflected = 0;
  if (cooldown > 0) {
    deflected = random.normalRange(0, damage);
    remaining = damage - deflected;
    exp += deflected;
    const expToLevel = (level + 1) * k.expPerLevelBase;
    if (exp >= expToLevel && level < k.levelCap) {
      exp -= expToLevel;
      level += 1;
      leveledUp = true;
    }
  }
  return { state: { level, charge, cooldown, exp }, remaining, deflected, radiated, leveledUp };
}

// src/simulation/shieldCascade.ts
function shieldCascade(damage, pools) {
  const livingEarth = Math.min(pools.livingEarth, Math.ceil(damage / 2));
  let left = Math.max(0, damage - livingEarth);
  const take = (total) => {
    const blocked = Math.min(total, left);
    left -= blocked;
    return blocked;
  };
  const seal = take(pools.seal);
  const blocking = take(pools.blocking);
  const ascended = take(pools.ascended);
  const base2 = take(pools.base);
  const rage = take(pools.rage);
  return { livingEarth, seal, blocking, ascended, base: base2, rage };
}

// src/simulation/swarmSplit.ts
function swarmSplitCloneHp(preHp, damage) {
  if (preHp < damage + 2) return null;
  return Math.floor((preHp - damage) / 2);
}

// src/simulation/duelLedger.ts
function duelPoolLoss(shieldBefore, shieldAfter, hpLoss) {
  return Math.max(0, shieldBefore - shieldAfter + hpLoss);
}

// src/simulation/tenguDart.ts
function tenguCellBaseFill(hp, maxHp) {
  const half = maxHp / 2;
  return Math.min(0.9, Math.max(0.4, 0.9 - 0.5 * ((hp - half) / half)));
}

// src/simulation/deathResolution.ts
function kingCooldownAfterHit(cooldown, preHp, hp) {
  return cooldown - Math.max(0, preHp - hp) / 8;
}
function capeRetaliationApplies(amount, attackerHp, attackerIsHero, distance) {
  return amount > 0 && attackerHp > 0 && !attackerIsHero && distance <= 1;
}

// src/simulation/plantPools.ts
function absorbEarthrootArmor(level, damage, blocking, moved) {
  if (moved) return { level: null, damage };
  const block = Math.min(damage, blocking);
  if (level <= block) return { level: null, damage: damage - block };
  return { level: level - block, damage: damage - block };
}

// src/simulation/attackSoaks.ts
function bruteRevival(i) {
  if (i.hp > 0 || i.kind !== "brute" && i.kind !== "armoredBrute" || i.hasRaged) return { revive: false, shield: 0, armoredRageTicks: null };
  return i.kind === "armoredBrute" ? { revive: true, shield: Math.floor(i.maxHp / 2) + 1, armoredRageTicks: 0 } : { revive: true, shield: Math.floor(i.maxHp / 2) + 4, armoredRageTicks: null };
}
function lifeLinkShare(role, damage, liveSubjects) {
  if (role === "subject") return Math.ceil(damage / 2);
  return liveSubjects > 0 ? Math.ceil(damage / (liveSubjects + 1)) : damage;
}
function endureBonus(i) {
  if (i.enduring || i.hits <= 0) return { damage: i.damage, hits: i.hits, windowClosed: false };
  const hits = i.hits - 1;
  return { damage: i.damage + i.banked, hits, windowClosed: hits <= 0 };
}
function postCurveAbsorbs(i) {
  let damage = i.damage;
  let earthroot = null;
  if (i.earthroot) {
    const a = absorbEarthrootArmor(i.earthroot.level, damage, i.earthroot.blocking, i.earthroot.moved);
    earthroot = { level: a.level };
    damage = a.damage;
  }
  if (i.phantomRemote) damage = Math.round(damage / 2);
  return { damage, earthroot };
}

// src/simulation/allyShields.ts
var BRUTE_RAGE_ALIVE_HP = 1;
function absorbCreatureShields(creature, damage, ascendedActive) {
  if ((creature.blockShield ?? 0) > 0) {
    const absorbed = absorbShield(creature.blockShield ?? 0, damage);
    creature.blockShield = absorbed.shield;
    damage = absorbed.damage;
  }
  if ((creature.divineShield ?? 0) > 0 && ascendedActive) {
    const absorbed = absorbShield(creature.divineShield ?? 0, damage);
    creature.divineShield = absorbed.shield;
    damage = absorbed.damage;
    if (creature.divineShield <= 0) delete creature.divineShield;
  }
  if (creature.kind === "king" && (creature.kingShield ?? 0) > 0) {
    const absorbed = absorbShield(creature.kingShield ?? 0, damage);
    creature.kingShield = absorbed.shield;
    damage = absorbed.damage;
  }
  if (creature.kind === "dm300" && (creature.dmBarrier ?? 0) > 0) {
    const blocked = Math.min(creature.dmBarrier ?? 0, damage);
    creature.dmBarrier = (creature.dmBarrier ?? 0) - blocked;
    damage -= blocked;
  }
  if ((creature.powerOfManyBarrier ?? 0) > 0) {
    const absorbed = absorbShield(creature.powerOfManyBarrier ?? 0, damage);
    creature.powerOfManyBarrier = absorbed.shield;
    damage = absorbed.damage;
    if (creature.powerOfManyBarrier <= 0) {
      delete creature.powerOfManyBarrier;
      delete creature.powerOfManyBarrierPartial;
    }
  }
  if ((creature.rageShield ?? 0) > 0) {
    const absorbed = absorbShield(creature.rageShield ?? 0, damage);
    creature.rageShield = absorbed.shield;
    damage = absorbed.damage;
    if (creature.rageShield <= 0) {
      delete creature.rageShield;
      creature.hp = 0;
    }
  }
  return damage;
}
function tickBruteRage(creature, amount) {
  if ((creature.hp ?? 0) > BRUTE_RAGE_ALIVE_HP) {
    delete creature.rageShield;
    return { detached: true, died: false };
  }
  const absorbed = absorbShield(creature.rageShield ?? 0, amount);
  creature.rageShield = absorbed.shield;
  if (creature.rageShield <= 0) {
    delete creature.rageShield;
    creature.hp = 0;
    return { detached: false, died: true };
  }
  return { detached: false, died: false };
}
function shieldedDamagePreview(creature, damage, ascendedActive) {
  const probe = { ...creature };
  return absorbCreatureShields(probe, damage, ascendedActive);
}

// tools/verifyAttackGates.ts
var failed = 0;
var check = (name, ok) => {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}`);
  if (!ok) failed++;
};
var never = { yogShielded: () => {
  throw new Error("read too early");
}, fistGuarded: () => {
  throw new Error("read too early");
} };
var open = { yogShielded: () => false, fistGuarded: () => false };
check("a focused Monk or Senior parries first, before any other gate is even read", attackGate({ kind: "monk", buffs: { focus: 3 } }, never) === "monkFocus" && attackGate({ kind: "senior", buffs: { focus: 1 } }, never) === "monkFocus");
check("an unfocused Monk is not gated", attackGate({ kind: "monk", buffs: {} }, never) === null);
check("Yog is gated only while a fist lives, and the fist guard only for a YogFist", attackGate({ kind: "yog", buffs: {} }, { yogShielded: () => true, fistGuarded: never.fistGuarded }) === "yogShielded" && attackGate({ kind: "yog", buffs: {} }, open) === null && attackGate({ kind: "yogFist", buffs: {} }, { yogShielded: never.yogShielded, fistGuarded: () => true }) === "fistGuarded" && attackGate({ kind: "yogFist", buffs: {} }, open) === null);
check("the thunks run lazily: a plain mob reads neither guard", attackGate({ kind: "rat", buffs: {} }, never) === null);
check("a neutral pylon is inert, an active one is not", attackGate({ kind: "pylon", buffs: {}, pylonActive: false }, never) === "pylonInert" && attackGate({ kind: "pylon", buffs: {}, pylonActive: true }, never) === null);
check("a supercharged DM-300 ignores the attack, an ordinary one does not", attackGate({ kind: "dm300", buffs: {}, dmSupercharged: true }, never) === "dm300Supercharged" && attackGate({ kind: "dm300", buffs: {} }, never) === null);
var base = { attackerIsHero: true, canSurprise: true, defenderSleeping: false, defenderIsHero: false, defenderSeesHero: true, attackerInvisible: false };
check("surprise needs a hero attacker that canSurpriseAttack(), then a sleeping or unaware target or an invisible attacker", !isSurpriseAttack(base) && isSurpriseAttack({ ...base, defenderSleeping: true }) && isSurpriseAttack({ ...base, defenderSeesHero: false }) && isSurpriseAttack({ ...base, attackerInvisible: true }) && !isSurpriseAttack({ ...base, defenderSleeping: true, attackerIsHero: false }) && !isSurpriseAttack({ ...base, defenderSleeping: true, canSurprise: false }));
check("a hero target never counts as unaware, only as asleep or via invisibility", !isSurpriseAttack({ ...base, defenderIsHero: true, defenderSeesHero: false }) && isSurpriseAttack({ ...base, defenderIsHero: true, defenderSleeping: true }));
var none = { chargedShotThrow: false, heroSpinning: false, abilityForceHit: false, crossbowMeleeWithShot: false, illuminatedGuaranteed: false };
check("forced hits: each of the five sources alone forces a hit, none forces nothing", !isForcedHit(none) && Object.keys(none).every((key) => isForcedHit({ ...none, [key]: true })));
var dag = { attackerIsHero: true, melee: true, surprise: true, weaponKey: "dagger" };
check("the dagger surprise passive: 75% / 67% / 50% for dagger / dirk / assassins blade, only for a hero melee surprise", daggerSurpriseFraction(dag) === 0.75 && daggerSurpriseFraction({ ...dag, weaponKey: "dirk" }) === 0.67 && daggerSurpriseFraction({ ...dag, weaponKey: "assassinsblade" }) === 0.5 && daggerSurpriseFraction({ ...dag, weaponKey: "sword" }) === 0 && daggerSurpriseFraction({ ...dag, melee: false }) === 0 && daggerSurpriseFraction({ ...dag, surprise: false }) === 0 && daggerSurpriseFraction({ ...dag, attackerIsHero: false }) === 0);
check("a surprised dagger rolls from min + round(diff x fraction) to max", daggerSurpriseRange([2, 6], 0.75).join() === "5,6" && daggerSurpriseRange([1, 10], 0.5).join() === "6,10" && daggerSurpriseRange([4, 4], 0.75).join() === "4,4");
check("the powered ally multiplier: 1 when unpowered, the Beaming Ray factor only on the marked victim, else the PowerOfMany factor", powerAllyAttackFactor({ poweredAlly: false, beamingMarkOnVictim: true, beamingFactor: 1.4, powerFactor: 1.25 }) === 1 && powerAllyAttackFactor({ poweredAlly: true, beamingMarkOnVictim: true, beamingFactor: 1.4, powerFactor: 1.25 }) === 1.4 && powerAllyAttackFactor({ poweredAlly: true, beamingMarkOnVictim: false, beamingFactor: 1.4, powerFactor: 1.25 }) === 1.25);
var talentBase = { isHero: true, isLiveHero: true, surprise: false, subclass: null, empoweredStrikeRank: 0, suckerPunchRank: 0, suckerPunchAlreadyUsed: false, physicalBonusAttacks: 0, physicalBonusDamage: 0, patientStrikeReady: false, patientStrikeRank: 0, followupReady: false, followupDamage: 0, deadlyFollowupReady: false, deadlyFollowupRank: 0 };
var noRandom = { range: () => {
  throw new Error("no roll expected");
} };
check("the talent chain adds Patient Strike, Followup and the physical bonus in order, then Deadly Followup multiplies the lot (rounded)", (() => {
  const r = resolveAttackTalentBonuses(10, { ...talentBase, physicalBonusAttacks: 2, physicalBonusDamage: 3, patientStrikeReady: true, patientStrikeRank: 2, followupReady: true, followupDamage: 4, deadlyFollowupReady: true, deadlyFollowupRank: 2 }, noRandom);
  return r.damage === Math.round((10 + 3 + 2 + 4) * 1.16) && r.usedPhysicalBonusAttack && r.usedPatientStrike && r.usedFollowup && r.usedDeadlyFollowup && !r.usedSuckerPunch;
})());
check("Sucker Punch rolls IntRange(rank, 2) only for a surprised hero hit on a target not already punched", (() => {
  let rolled = null;
  const random = { range: (lo, hi) => {
    rolled = [lo, hi];
    return 2;
  } };
  const hit = resolveAttackTalentBonuses(5, { ...talentBase, surprise: true, suckerPunchRank: 1 }, random);
  const again = resolveAttackTalentBonuses(5, { ...talentBase, surprise: true, suckerPunchRank: 1, suckerPunchAlreadyUsed: true }, noRandom);
  const calm = resolveAttackTalentBonuses(5, { ...talentBase, suckerPunchRank: 1 }, noRandom);
  return hit.damage === 7 && hit.usedSuckerPunch && String(rolled) === "1,2" && again.damage === 5 && calm.damage === 5;
})());
var mod = { charmedTowardDefender: false, defenderSpectatorFrozen: false, attackerIsHero: true, weaponAugment: null, weaponRechargingRank: 0, rechargingWindow: false, ringForceBonus: 0, monkUnarmedAttack: false };
check("pre-armor modifiers: charm or a spectator freeze zeroes the hit, then the augment, Recharging and Ring of Force apply in that order", modifyAttackDamage(9, { ...mod, charmedTowardDefender: true }) === 0 && modifyAttackDamage(9, { ...mod, defenderSpectatorFrozen: true }) === 0 && modifyAttackDamage(10, { ...mod, weaponAugment: "damage", ringForceBonus: 2 }) === 17 && modifyAttackDamage(10, { ...mod, weaponAugment: "speed" }) === 7 && modifyAttackDamage(10, { ...mod, ringForceBonus: 2, monkUnarmedAttack: true }) === 10 && modifyAttackDamage(10, { ...mod, attackerIsHero: false, weaponAugment: "damage", ringForceBonus: 5 }) === 10);
var scene = readFileSync("src/scenes/dungeon/combatResolution.ts", "utf8");
check("the scene resolves these gates through the shared runtime (runAttackGate), with no inline copy of the checks left", /runAttackGate\(defender, \{ yogShielded:/.test(scene) && /runAttackFlags\(\{/.test(scene) && /daggerSurpriseFraction\(\{/.test(scene) && /powerAllyAttackFactor\(\{/.test(scene) && (scene.match(/damage = this\.applyWeaponAffixProcs\(attacker, defender, gearAttacker, damage\)/g) ?? []).length === 2 && !/resolveAttackWeaponAffixes\(/.test(scene) && /const glyphOutcome = this\.applyDefenderGlyphProcs\(attacker, defender, gearAttacker, cloneDefenderGate, damage\)/.test(scene) && !/stoneGlyphReduction\(/.test(scene) && /damage = this\.armStrikeAffix\(attacker, gearAttacker, damage\)/.test(scene) && !/Random\.element\(UNSTABLE_DELEGATES\)/.test(scene) && /damage = this\.scaleAttackDamage\(attacker, defender, damage\)/.test(scene) && !/weaponAugment === 'speed'/.test(scene) && /damage = this\.applyHeroTalentBonuses\(attacker, defender, surprise, damage\)/.test(scene) && !/this\.patientStrikeReady = false/.test(scene) && !/defender\.kind === 'pylon' && !defender\.pylonActive/.test(scene) && !/defender\.kind === 'dm300' && defender\.dmSupercharged\) \{/.test(scene));
var adapter = readFileSync("src/adapters/gameSimulation.ts", "utf8");
check("the adapter dispatches an attack-gate command whose live guards stay behind a numeric handle", /kind: 'attack-gate'; defender: GateDefender; checksId: number/.test(adapter) && /case 'attack-gate':[\s\S]*?attackGate\(command\.defender, checks\)/.test(adapter) && /gateChecks\.with\(checks, \(checksId\) =>/.test(adapter));
check("attack() presents its swing and misses through the seams", /this\.presentAttackSwing\(attacker, defender\)/.test(scene) && (scene.match(/this\.presentAttackMiss\(attacker, subject, object\)/g) ?? []).length === 3 && !/attackerSprite\.play\('attack'/.test(scene));
check("attack() opens a landed hit through openLandedHit (no inline combo/Corrupting/Searing Light)", /damage = this\.openLandedHit\(attacker, defender, gearAttacker, surprise, damage\)/.test(scene) && !/searingLightBonus\(/.test(scene) && !/port\.log\.gladiatorcombo/.test(scene));
check("attack() routes post-curve absorbs and the hero defense chain through the seams", /damage = this\.applyPostCurveAbsorbs\(attacker, defender, damage\)/.test(scene) && /this\.applyHeroDefense\(attacker, defender, damage\)/.test(scene) && !/absorbEarthrootArmor\(defender/.test(scene) && !/applyCapeOfThornsProc\(/.test(scene));
check("attack() routes the boss soak pools and fist overrides through applyBossSoaks", /const soaked = this\.applyBossSoaks\(attacker, defender, damage\)/.test(scene) && !/absorbShield\(/.test(scene) && !/rottingBleedConvert\(/.test(scene));
check("attack() applies the executes, shield absorb, HP write and Grim through applyExecutesAndDamage", /this\.applyExecutesAndDamage\(attacker, defender, gearAttacker, phantomRemote, damage\)/.test(scene) && !/combinedLethalityTest\(/.test(scene) && !/absorbCreatureShields\(/.test(scene));
check("attack() runs the boss damage hooks through runBossDamageHooks", /this\.runBossDamageHooks\(defender, preHp\)/.test(scene) && !/dm300SuperchargeEntry\(/.test(scene) && !/this\.yogDamageHook\(/.test(scene));
var seamsSrc = readFileSync("src/scenes/dungeon/attackSeams.ts", "utf8");
check("attack() resolves death through the seam, which feeds Combo.hit(); a missed blow meets the Parry window; no every-third-hit stand-in", /return this\.resolveAttackDeath\(attacker, defender, damage, preHp, capeRetaliation\)/.test(scene) && /this\.comboParried\(attacker\)/.test(scene) && /this\.comboHit\(defender\)/.test(seamsSrc) && !/gladiatorcombo/.test(seamsSrc + scene) && !/cleaveComboSeed/.test(seamsSrc + scene));
check("attack() runs the post-hit riders through runHitRiders", /this\.runHitRiders\(attacker, defender, damage, charmedForTarget, cloneDefenderGate\)/.test(scene) && !/statueEnchantProc\(/.test(scene) && !/repulsionProcChance\(/.test(scene));
check("attack() presents the hit and dispatches the on-hit hooks through the seams (Berserker rage builds on the seam path)", /this\.presentLandedHit\(attacker, defender, surprise, subject, object, damage\)/.test(scene) && /this\.runOnHitHooks\(attacker, defender, damage, roseArmorGate, cloneDefenderGate, cloneGearSwing, roseWeaponSwing\)/.test(scene) && /this\.rageOnDamage\(damage\)/.test(seamsSrc) && !/planShockElementalArc\(/.test(scene));
check("Berserker rage and Monk Meditate are wired into the hero damage path (fe659b12 had dropped them)", /rageEnchantFactor\(multi, this\.rageState\.power/.test(scene) && /this\.rageBarrier\.absorb\(/.test(scene) && /this\.rageSurvivesDeath\(\)/.test(scene) && /amount = Math\.round\(amount \* MONK_MEDITATE_DAMAGE_FACTOR\)/.test(scene));
var sceneSrc = readFileSync("src/scenes/dungeonScene.ts", "utf8");
var ifaceMixins = new Set([...sceneSrc.match(/Mixed<typeof (\w+)>/g) ?? []].map((x) => x.replace(/Mixed<typeof (\w+)>/, "$1")));
var assignLine = (sceneSrc.match(/Object\.assign\(DungeonScene\.prototype, ([^)]*)\)/) ?? [, ""])[1];
var assignedMixins = new Set(assignLine.split(",").map((x) => x.trim()).filter(Boolean));
check("every mixin the DungeonScene interface declares is also assigned onto the prototype (a missing assign type-checks but throws at runtime)", ifaceMixins.size > 20 && [...ifaceMixins].every((n) => assignedMixins.has(n)) && [...assignedMixins].every((n) => ifaceMixins.has(n)));
var exec = { trackerTurns: 5, storedWeapon: "a", swingWeapon: "b", isHeroMelee: true, targetIsAlly: false, bossOrMiniboss: false, combinedLethalityPoints: 3, prepLevel: void 0, enhancedLethalityRank: 0, predictedHp: 3, maxHp: 10 };
check("executeDecision: Combined Lethality tests on a different melee weapon and executes at or under 0.4 x points/3 of max HP (never a boss, never an ally)", (() => {
  const r = executeDecision(exec);
  return r.gate && r.combined && !r.assassin && !executeDecision({ ...exec, predictedHp: 5 }).combined && executeDecision({ ...exec, predictedHp: 5 }).gate && !executeDecision({ ...exec, bossOrMiniboss: true }).combined && executeDecision({ ...exec, bossOrMiniboss: true }).gate && !executeDecision({ ...exec, targetIsAlly: true }).combined && !executeDecision({ ...exec, swingWeapon: "a" }).gate && !executeDecision({ ...exec, isHeroMelee: false }).gate && !executeDecision({ ...exec, trackerTurns: 0 }).gate;
})());
check("executeDecision: the Assassin KO half needs a live Preparation, a surviving hit and follows preparationCanKo exactly", (() => {
  let ok = true;
  for (const hp of [1, 2, 3, 5, 9]) for (const level of [1, 2, 3, 4]) for (const boss of [false, true]) {
    const got = executeDecision({ ...exec, combinedLethalityPoints: 0, predictedHp: hp, prepLevel: level, enhancedLethalityRank: 1, bossOrMiniboss: boss }).assassin;
    if (got !== preparationCanKo(hp, 10, level, 1, boss)) ok = false;
  }
  return ok && !executeDecision({ ...exec, prepLevel: 2, predictedHp: 0 }).assassin && !executeDecision({ ...exec, prepLevel: void 0 }).assassin;
})());
check("the execute decision is dispatched through the shared runtime and the seam keeps no inline copy", /kind: 'execute-decision'; inputs: ExecuteInputs/.test(adapter) && /case 'execute-decision':[\s\S]*?executeDecision\(command\.inputs\)/.test(adapter) && /runExecuteDecision\(\{/.test(seamsSrc) && !/combinedLethalityTest\(/.test(seamsSrc) && !/preparationCanKo\(/.test(seamsSrc));
check("attackFlags composes isSurpriseAttack and isForcedHit unchanged", (() => {
  const base2 = { surprise: { attackerIsHero: true, canSurprise: true, defenderSleeping: false, defenderIsHero: false, defenderSeesHero: false, attackerInvisible: false }, forced: { chargedShotThrow: false, heroSpinning: false, abilityForceHit: false, crossbowMeleeWithShot: false, illuminatedGuaranteed: false } };
  const f = (o, g) => attackFlags({ surprise: { ...base2.surprise, ...o }, forced: { ...base2.forced, ...g } });
  return f({}, {}).surprise && !f({}, {}).forced && !f({ defenderSeesHero: true }, {}).surprise && f({ defenderSeesHero: true, attackerInvisible: true }, {}).surprise && f({}, { heroSpinning: true }).forced && f({}, { illuminatedGuaranteed: true }).forced && !f({ canSurprise: false }, {}).surprise;
})());
check("the surprise and forced-hit flags are dispatched through the shared runtime from attack()", /kind: 'attack-flags'; inputs: AttackFlagInputs/.test(adapter) && /case 'attack-flags':[\s\S]*?attackFlags\(command\.inputs\)/.test(adapter) && /const flags = runAttackFlags\(\{/.test(scene) && !/isSurpriseAttack\(/.test(scene) && !/isForcedHit\(/.test(scene));
check("the hero talent damage chain is dispatched through the shared runtime (the random source stays behind a handle)", /kind: 'talent-bonuses'; damage: number; state: AttackTalentState; randomId: number/.test(adapter) && /case 'talent-bonuses':[\s\S]*?resolveAttackTalentBonuses\(command\.damage, command\.state, random\)/.test(adapter) && /runTalentBonuses\(damage, \{/.test(seamsSrc) && !/resolveAttackTalentBonuses\(/.test(seamsSrc));
check("the pre-armor damage chain is dispatched through the shared runtime", /kind: 'damage-modifiers'; damage: number; state: AttackModifierState/.test(adapter) && /case 'damage-modifiers':[\s\S]*?modifyAttackDamage\(command\.damage, command\.state\)/.test(adapter) && /return runDamageModifiers\(damage, \{/.test(seamsSrc) && !/modifyAttackDamage\(/.test(seamsSrc));
check("the Polarized / Sacrificial / Displacing rolls are dispatched through the shared runtime", /kind: 'weapon-affixes'; damage: number; state: WeaponAffixState; randomId: number/.test(adapter) && /case 'weapon-affixes':[\s\S]*?resolveAttackWeaponAffixes\(command\.damage, command\.state, random\)/.test(adapter) && /runWeaponAffixes\(damage, \{/.test(seamsSrc) && !/resolveAttackWeaponAffixes\(/.test(seamsSrc));
check("defenderGlyphDecision: Stone cuts by ceil(damage x stoneGlyphReduction) only while worn and the hit is positive; Displacement rolls only while worn, in that order", (() => {
  const draws = [];
  const r = { float: () => 0, normalRange: () => 0, range: () => 0, int: () => 0, chance: (p) => {
    draws.push(p);
    return true;
  } };
  const base2 = { stone: true, displacement: false, damage: 10, attackerAccuracy: 10, defenderEvasion: 5, procMultiplier: 1 };
  const a = defenderGlyphDecision(base2, r);
  const b = defenderGlyphDecision({ ...base2, stone: false, displacement: true }, r);
  const c = defenderGlyphDecision({ ...base2, damage: 0 }, r);
  const d = defenderGlyphDecision({ ...base2, stone: false }, r);
  return a.damage === Math.ceil(10 * stoneGlyphReduction(10, 5, 1)) && !a.displace && b.damage === 10 && b.displace && draws.length === 1 && Math.abs(draws[0] - 1 / 20) < 1e-9 && c.damage === 0 && !d.displace && d.damage === 10;
})());
check("the defender-glyph decisions are dispatched through the shared runtime and the seam keeps no inline copy", /kind: 'glyph-decision'; inputs: DefenderGlyphInputs; randomId: number/.test(adapter) && /case 'glyph-decision':[\s\S]*?defenderGlyphDecision\(command\.inputs, random\)/.test(adapter) && /runGlyphDecision\(\{/.test(seamsSrc) && !/stoneGlyphReduction\(/.test(seamsSrc) && !/displacementProcChance\(/.test(seamsSrc));
check("the hit cue plays from presentLandedHit, not from a resolution seam", (() => {
  const i = seamsSrc.indexOf("openLandedHit(this");
  const j = seamsSrc.indexOf("applyPostCurveAbsorbs(this");
  const k = seamsSrc.indexOf("presentLandedHit(this");
  return i > 0 && !/audio\.cue\('hit'/.test(seamsSrc.slice(i, j)) && /audio\.cue\('hit'/.test(seamsSrc.slice(k, k + 2400));
})());
check("defenseCuts: the Skeleton ward takes 2 (floored at 0), ShieldOfLight then takes NormalIntRange(1+r, 2+2r), each only while the hit is positive", (() => {
  const draws = [];
  const r = { float: () => 0, normalRange: (a, b) => {
    draws.push([a, b]);
    return 3;
  }, range: () => 0, int: () => 0, chance: () => true };
  const base2 = { damage: 10, skeletonWard: false, shieldOfLight: false, shieldOfLightRank: 2 };
  return defenseCuts({ ...base2, skeletonWard: true }, r) === 8 && defenseCuts({ ...base2, damage: 1, skeletonWard: true }, r) === 0 && draws.length === 0 && defenseCuts({ ...base2, shieldOfLight: true }, r) === 7 && draws.length === 1 && draws[0][0] === 3 && draws[0][1] === 6 && defenseCuts({ ...base2, damage: 2, skeletonWard: true, shieldOfLight: true }, r) === 0 && draws.length === 1 && defenseCuts(base2, r) === 10;
})());
check("the hero and ally defense cuts are dispatched through the shared runtime and the seam keeps no inline copy", /kind: 'defense-cuts'; inputs: DefenseCutInputs; randomId: number/.test(adapter) && /case 'defense-cuts':[\s\S]*?defenseCuts\(command\.inputs, random\)/.test(adapter) && (seamsSrc.match(/runDefenseCuts\(\{/g) ?? []).length === 2 && !/shieldOfLightRange\(/.test(seamsSrc));
check("the natural-regeneration tick (heal + LockedFloor clock) is dispatched through the shared runtime and the scene keeps no inline copy", /kind: 'natural-regeneration'; inputs: NaturalRegenerationInput/.test(adapter) && /case 'natural-regeneration':[\s\S]*?naturalRegenerationTurn\(command\.inputs\)/.test(adapter) && (() => {
  const loop = readFileSync("src/scenes/dungeon/turnLoopAiming.ts", "utf8");
  return /runNaturalRegeneration\(\{/.test(loop) && !/tickLockedFloor\(/.test(loop) && !/regenerationDelay\(/.test(loop);
})());
check("where a thrown item lands is dispatched through the shared runtime (the level predicates stay behind a handle)", /kind: 'throw-landing'; path: Cell\[\]; worldId: number/.test(adapter) && /case 'throw-landing':[\s\S]*?throwLanding\(command\.path, world\.blocked, world\.occupied\)/.test(adapter) && (() => {
  const t = readFileSync("src/scenes/dungeon/hero/dropThrowScene.ts", "utf8");
  return /runThrowLanding\(path, \{/.test(t) && !/throwLanding\(path/.test(t.replace(/runThrowLanding/g, ""));
})());
check("buff apply / reignite / tick are dispatched through the shared runtime from the combat adapter", /kind: 'buff-apply'; buffs: BuffState/.test(adapter) && /kind: 'buff-tick'; buffs: BuffState/.test(adapter) && /case 'buff-apply':[\s\S]*?reigniteBuff\(command\.buffs[\s\S]*?applyBuff\(command\.buffs/.test(adapter) && /case 'buff-tick':[\s\S]*?advanceBuffs\(command\.buffs, random/.test(adapter) && (() => {
  const c = readFileSync("src/adapters/combatSimulation.ts", "utf8");
  return /runBuffApply\(c\.buffs, id, duration, false\)/.test(c) && /runBuffApply\(c\.buffs, id, duration, true\)/.test(c) && /runBuffTick\(c\.buffs, random, scalingDepth/.test(c) && !/advanceBuffs\(/.test(c);
})());
check("every Java bloodBurstA caller has a port site: Combo crush splash, DeathMark, CrystalSpire, GnollGeomancer and both dart traps (the hit-path and WarpBeacon ones already existed)", (() => {
  const r = (p) => readFileSync(p, "utf8");
  const traps = r("src/scenes/dungeon/environmentFireTraps.ts");
  return /spawnBloodBurst\(this, primary, other, damage\)/.test(r("src/scenes/dungeon/hero/comboMoves.ts")) && /spawnBloodBurst\(this, this\.hero, spire, dmg\)/.test(r("src/scenes/dungeon/monsters/crystalMine.ts")) && /spawnBloodBurst\(this, this\.hero, geomancer, dmg\)/.test(r("src/scenes/dungeon/monsters/gnollMine.ts")) && /spawnBloodBurst\(this, monster, monster, monster\.maxHp \* 2\)/.test(r("src/scenes/dungeon/hero/armorAbilityUse.ts")) && (traps.match(/spawnBloodBurst\(this, monster, monster, damage\)/g) ?? []).length === 2;
})());
check("shield pools (R001): a Blocking shield (priority 2) drains first, then the King shield, then the charged DM-300 barrier, each only for its owner, all in the shared absorbCreatureShields", (() => {
  const base2 = () => ({ kind: "rat", kingShield: 5, blockShield: 3, dmBarrier: 7 });
  const a = base2();
  a.kind = "king";
  const ra = absorbCreatureShields(a, 10, false);
  const b = base2();
  const rb = absorbCreatureShields(b, 10, false);
  const c = base2();
  c.kind = "dm300";
  const rc = absorbCreatureShields(c, 10, false);
  const d = base2();
  d.kind = "king";
  const rd = absorbCreatureShields(d, 4, false);
  const e = base2();
  const pv = shieldedDamagePreview(e, 10, false);
  return ra === 2 && a.kingShield === 0 && a.blockShield === 0 && a.dmBarrier === 7 && rb === 7 && b.kingShield === 5 && b.blockShield === 0 && rc === 0 && c.dmBarrier === 0 && c.blockShield === 0 && rd === 0 && d.blockShield === 0 && d.kingShield === 4 && pv === 7 && e.blockShield === 3;
})());
check("bruteRevival: the first lethal blow on a Brute grants a HT/2+4 BruteRage shield pool (ArmoredBrute HT/2+1 with a fresh decay counter); only a raged or a live Brute never revives - a hero execute no longer vetoes the first rage", (() => {
  const base2 = { kind: "brute", maxHp: 41, hp: 0, hasRaged: false };
  const a = bruteRevival(base2);
  const b = bruteRevival({ ...base2, kind: "armoredBrute" });
  return a.revive && a.shield === 24 && a.armoredRageTicks === null && b.revive && b.shield === 21 && b.armoredRageTicks === 0 && !bruteRevival({ ...base2, hasRaged: true }).revive && !bruteRevival({ ...base2, hp: 3 }).revive && !bruteRevival({ ...base2, kind: "rat" }).revive;
})());
check("BruteRage is a real ShieldBuff pool: it absorbs ahead of HP, an emptied pool drops hp to 0 (Brute.isAlive() false), decay drains it without Doom, and a healed Brute detaches it", (() => {
  const brute = () => ({ rageShield: 24, hp: BRUTE_RAGE_ALIVE_HP, powerOfManyBarrier: void 0 });
  const a = brute();
  const left = absorbCreatureShields(a, 10, false);
  const b = brute();
  const over = absorbCreatureShields(b, 30, false);
  const c = brute();
  const exact = absorbCreatureShields(c, 24, false);
  const d = brute();
  const t1 = tickBruteRage(d, 4);
  const e = { rageShield: 3, hp: BRUTE_RAGE_ALIVE_HP };
  const t2 = tickBruteRage(e, 4);
  const f = { rageShield: 20, hp: 7 };
  const t3 = tickBruteRage(f, 4);
  return left === 0 && a.rageShield === 14 && a.hp === BRUTE_RAGE_ALIVE_HP && over === 6 && b.rageShield === void 0 && b.hp === 0 && exact === 0 && c.rageShield === void 0 && c.hp === 0 && !t1.died && d.rageShield === 20 && t2.died && e.hp === 0 && e.rageShield === void 0 && t3.detached && !t3.died && f.rageShield === void 0 && f.hp === 7;
})());
check("the Brute revival is dispatched through the shared runtime, the seams keep no inline copy, and the soak-pools command is gone (pools live in absorbCreatureShields)", /kind: 'brute-revival'; inputs: BruteRevivalInputs/.test(adapter) && !/soak-pools|soakPools/.test(adapter) && /runBruteRevival\(\{/.test(seamsSrc) && !/absorbShield\(/.test(seamsSrc.replace(/^import.*$/gm, "")));
check("applyBossSoaks runs link, PowerBuff, Doom, element, curves, sapper quarter, deferral, Rotting, Soiled, Phantom half in the dispatch order", (() => {
  const bossSoaks = seamsSrc.slice(seamsSrc.indexOf("applyBossSoaks(this: DungeonScene"));
  const panels = readFileSync("src/scenes/dungeon/panelsSingleUse.ts", "utf8");
  const dispatchSrc2 = panels.slice(panels.indexOf("applyCharacterDamage(this: DungeonScene"), panels.indexOf("detonateGroundBomb("));
  const order = ["applyLifeLinkSplit(", "powerOfManyDamageFactor(", "doomDamage(", "applyDefenderDamageCurves(", "gnollMineDamageTaken(", "deferMonsterDamage(", "rottingBleedConvert(", "soiledGrassCut("];
  const idx = (src) => order.map((token) => src.indexOf(token));
  const inOrder = (xs) => xs.every((x, k) => x >= 0 && (k === 0 || x > xs[k - 1]));
  const phantomLast = bossSoaks.indexOf("isPhantomRemoteHit(") > bossSoaks.indexOf("soiledGrassCut(") && dispatchSrc2.indexOf("phantomPiranhaDamage(") > dispatchSrc2.indexOf("soiledGrassCut(");
  return inOrder(idx(bossSoaks)) && inOrder(idx(dispatchSrc2)) && phantomLast && !/applyDefenderDamageCurves\(/.test(scene);
})());
check("lifeLinkShare: a subject splits the hit in two with the King, the King divides by 1 + his live subjects, alone he takes it all", lifeLinkShare("subject", 7, 0) === 4 && lifeLinkShare("subject", 8, 5) === 4 && lifeLinkShare("king", 10, 3) === 3 && lifeLinkShare("king", 9, 2) === 3 && lifeLinkShare("king", 9, 0) === 9);
check("endureBonus: nothing while the window is open or no hits are banked, then +banked per hit and the tracker closes on the last", (() => {
  const base2 = { enduring: false, hits: 2, banked: 5, damage: 10 };
  const a = endureBonus(base2);
  const b = endureBonus({ ...base2, hits: 1 });
  return a.damage === 15 && a.hits === 1 && !a.windowClosed && b.damage === 15 && b.hits === 0 && b.windowClosed && endureBonus({ ...base2, enduring: true }).damage === 10 && endureBonus({ ...base2, hits: 0 }).damage === 10;
})());
check("the LifeLink share and the Endure bonus are dispatched through the shared runtime", /kind: 'life-link-share'/.test(adapter) && /kind: 'endure-bonus'/.test(adapter) && (seamsSrc.match(/runLifeLinkShare\(/g) ?? []).length === 3 && !/Math\.ceil\(damage \/ 2\)/.test(seamsSrc) && !/Math\.ceil\(damage \/ \(live\.length/.test(seamsSrc) && /runEndureBonus\(\{/.test(readFileSync("src/scenes/dungeon/hero/weaponSpellsGear.ts", "utf8")));
check("postCurveAbsorbs: Earthroot takes min(damage, blocking) and detaches when spent or moved, then a non-adjacent PhantomPiranha hit is halved (rounded)", (() => {
  const e = { level: 20, blocking: 5, moved: false };
  const a = postCurveAbsorbs({ damage: 10, earthroot: e, phantomRemote: false });
  const b = postCurveAbsorbs({ damage: 10, earthroot: { ...e, level: 3 }, phantomRemote: false });
  const c = postCurveAbsorbs({ damage: 10, earthroot: { ...e, moved: true }, phantomRemote: false });
  const d = postCurveAbsorbs({ damage: 5, phantomRemote: true });
  const f = postCurveAbsorbs({ damage: 10, earthroot: e, phantomRemote: true });
  return a.damage === 5 && a.earthroot?.level === 15 && b.damage === 5 && b.earthroot?.level === null && c.damage === 10 && c.earthroot?.level === null && d.damage === 3 && d.earthroot === null && f.damage === 3 && f.earthroot?.level === 15;
})());
check("the post-curve absorbs are dispatched through the shared runtime and the seam keeps no inline copy", /kind: 'post-curve-absorbs'; inputs: PostCurveInputs/.test(adapter) && /runPostCurveAbsorbs\(\{/.test(seamsSrc) && !/absorbEarthrootArmor\(/.test(seamsSrc));
check("repulsionDecision: one roll at (level+1)/(level+5) x arcana, pushing round(2 x max(1, chance)) cells only on a proc", (() => {
  const draws = [];
  const yes = { float: () => 0, normalRange: () => 0, range: () => 0, int: () => 0, chance: (p) => {
    draws.push(p);
    return true;
  } };
  const no = { ...yes, chance: () => false };
  const a = repulsionDecision(3, 1, yes);
  const b = repulsionDecision(3, 1, no);
  const c = repulsionDecision(0, 5, yes);
  return a.proc && Math.abs(draws[0] - 4 / 8) < 1e-9 && a.power === 2 && !b.proc && b.power === 0 && c.proc && c.power === Math.round(2 * Math.max(1, 1 / 5 * 5));
})());
check("Repulsion is dispatched through the shared runtime and the seam keeps no inline roll", /kind: 'repulsion-decision'/.test(adapter) && /runRepulsionDecision\(level/.test(seamsSrc) && !/repulsionProcChance\(/.test(seamsSrc));
check("heroFallLanding: damage is max(HP/2, NormalIntRange(HP/2, HT/4)) and the bleed round(HT / (6 + 6 HP/HT)), both from the HP at landing, with a single draw", (() => {
  const draws = [];
  const r = (v) => ({ float: () => 0, normalRange: (a2, b2) => {
    draws.push([a2, b2]);
    return v;
  }, range: () => 0, int: () => 0, chance: () => true });
  const a = heroFallLanding(40, 40, r(3));
  const b = heroFallLanding(40, 40, r(30));
  const c = heroFallLanding(10, 40, r(1));
  return a.damage === 20 && b.damage === 30 && a.bleedAmount === Math.round(40 / 12) && c.damage === 5 && c.bleedAmount === Math.round(40 / (6 + 6 * 0.25)) && draws.length === 3 && draws[0][0] === 20 && draws[0][1] === 10;
})());
check("the chasm landing is dispatched through the shared runtime and the scene keeps no inline formula", /kind: 'fall-landing'/.test(adapter) && (() => {
  const h = readFileSync("src/scenes/dungeon/actorTurnsHazards.ts", "utf8");
  return /runFallLanding\(this\.hero\.hp, this\.hero\.maxHp, simulationRandom\)/.test(h) && !/6 \+ 6 \* \(this\.hero\.hp/.test(h);
})());
check("dartTrapDamage: NormalIntRange(4, 8) minus the full armor roll, floored at 0, dart drawn before armor", (() => {
  const order = [];
  const mk = (dart, arm) => ({ float: () => 0, normalRange: (a, b) => {
    order.push(a === 4 && b === 8 ? "dart" : "armor");
    return a === 4 && b === 8 ? dart : arm;
  }, range: () => 0, int: () => 0, chance: () => true });
  return dartTrapDamage([2, 5], mk(7, 3)) === 4 && dartTrapDamage([2, 5], mk(5, 9)) === 0 && order.slice(0, 2).join() === "dart,armor";
})());
check("the dart trap damage is dispatched through the shared runtime at all five sites (hero and mob, poison and worn, plus the retarget strike in targetedTraps)", /kind: 'dart-trap-damage'/.test(adapter) && (() => {
  const t = readFileSync("src/scenes/dungeon/environmentFireTraps.ts", "utf8");
  const tt = readFileSync("src/scenes/dungeon/targetedTraps.ts", "utf8");
  return (t.match(/runDartTrapDamage\(/g) ?? []).length + (tt.match(/runDartTrapDamage\(/g) ?? []).length === 5 && !/Random\.normalRange\(4, 8\) - Random/.test(t);
})());
check("heroMitigation: Tenacity, Doom, AntiMagic (the one draw), Holy Ward then Viscosity, in order", (() => {
  const draws = [];
  const r = (v) => ({ float: () => 0, normalRange: (a, b) => {
    draws.push([a, b]);
    return v;
  }, range: () => 0, int: () => 0, chance: () => true });
  const base2 = { amount: 10, tenacityMultiplier: 1, doomTarget: { buffs: {} }, antiMagic: null, holyWardCut: null, viscosityPercent: null };
  const plain = heroMitigation(base2, r(0));
  const plainDraws = draws.length;
  const ten = heroMitigation({ ...base2, tenacityMultiplier: 0.75 }, r(0));
  const doom = heroMitigation({ ...base2, doomTarget: { buffs: { doom: 9999 } } }, r(0));
  const am = heroMitigation({ ...base2, antiMagic: { level: 2, multiplier: 1 } }, r(4));
  const hw = heroMitigation({ ...base2, holyWardCut: 3 }, r(0));
  const vis = heroMitigation({ ...base2, viscosityPercent: 0.5 }, r(0));
  const visHigh = heroMitigation({ ...base2, viscosityPercent: 2 }, r(0));
  return plain.damage === 10 && plain.deferred === 0 && plainDraws === 0 && ten.damage === Math.ceil(7.5) && doom.damage > 10 && am.damage === 6 && draws.length === 1 && draws[0][0] === 2 && draws[0][1] === 6 && hw.damage === 7 && vis.damage === 5 && vis.deferred === 5 && visHigh.deferred === 5 && visHigh.damage === 0 && heroMitigation({ ...base2, amount: 0, viscosityPercent: 0.5 }, r(0)).deferred === 0;
})());
check("the hero mitigation chain is dispatched through the shared runtime and the scene keeps no inline copy", /kind: 'hero-mitigation'/.test(adapter) && (() => {
  const c = readFileSync("src/scenes/dungeon/combatResolution.ts", "utf8");
  return /runHeroMitigation\(\{/.test(c) && !/Math\.ceil\(amount \* tenacityMultiplier\)/.test(c) && !/viscosityDamage \/ percent/.test(c);
})());
check("procRoll: Friendly 1/12-style, Corrupting (level+5)/(level+25), Grim and Lethal Momentum chances come from the weapon-affix rules and each roll is one draw", (() => {
  const draws = [];
  const r = { float: () => 0, normalRange: () => 0, range: () => 0, int: () => 0, chance: (p) => {
    draws.push(p);
    return true;
  } };
  const c = procChance({ proc: "corrupting", weaponLevel: 0, multiplier: 1 });
  const lm = procChance({ proc: "lethalMomentum", rank: 1 });
  const fr = procChance({ proc: "friendly", multiplier: 1 });
  const g = procChance({ proc: "grim", weaponLevel: 2, multiplier: 1, hp: 5, maxHp: 10 });
  const ok = procRoll({ proc: "corrupting", weaponLevel: 0, multiplier: 1 }, r) && draws.length === 1 && draws[0] === c;
  return Math.abs(c - 5 / 25) < 1e-12 && Math.abs(lm - 0.67) < 1e-12 && fr > 0 && fr < 1 && g > 0 && g < 1 && ok;
})());
check("the single-draw attack() proc rolls are dispatched through the shared runtime in place (short-circuit order kept)", /kind: 'proc-roll'/.test(adapter) && (() => {
  const c = readFileSync("src/scenes/dungeon/combatResolution.ts", "utf8");
  const k = seamsSrc;
  return (k.match(/runProcRoll\(\{/g) ?? []).length === 5 && (c.match(/runProcRoll\(\{/g) ?? []).length === 3 && !/Random\.chance\(\s*(friendlyProcChance|corruptingProcChance)/.test(k + c) && !/Random\.chance\(lethalMomentumChance/.test(k);
})());
check("shoveStep: the next cell along (dx, dy), null for no direction or a cell that cannot be entered, one step at a time from the real position", (() => {
  const open2 = () => true;
  const wall = (x) => x !== 5;
  const a = shoveStep({ x: 2, y: 3 }, 1, 0, open2);
  const b = shoveStep({ x: 2, y: 3 }, 0, 0, open2);
  const c = shoveStep({ x: 4, y: 3 }, 1, 0, wall);
  const d = shoveStep({ x: 5, y: 3 }, 1, 1, open2);
  return a?.x === 3 && a.y === 3 && b === null && c === null && d?.x === 6 && d.y === 4;
})());
check("Crossbow knockback, the Spear/Glaive spike and Repulsion shove cell by cell through the shared runtime", /kind: 'shove-step'/.test(adapter) && (seamsSrc.match(/runShoveStep\(/g) ?? []).length === 3 && !/Math\.sign\(defender\.x - this\.hero\.x\);[\s\S]{0,120}const next = \{/.test(seamsSrc));
check("charmRecover: five turns come off a contact, the charm detaches (null) once spent", charmRecover(10) === 5 && charmRecover(6) === 1 && charmRecover(5) === null && charmRecover(2) === null);
check("charm recovery is dispatched through the shared runtime", /kind: 'charm-recover'/.test(adapter) && /runCharmRecover\(attacker\.buffs\.charm\)/.test(seamsSrc) && !/attacker\.buffs\.charm -= 5/.test(seamsSrc));
check("onHitDamage: the Mirror Image holy bonus is the flat number (Doom comes from the Char.damage dispatch it is handed to); the Shocking arc is halved (rounded) for every ELECTRIC holder only", (() => {
  return onHitDamage({ rule: "mirrorHoly", bonus: 6 }) === 6 && onHitDamage({ rule: "shockArc", arcDamage: 5, target: { kind: "elemental", elementalType: "shock" } }) === 3 && onHitDamage({ rule: "shockArc", arcDamage: 5, target: { kind: "pylon" } }) === 3 && onHitDamage({ rule: "shockArc", arcDamage: 5, target: { kind: "yogFist", yogFistType: "bright" } }) === 3 && onHitDamage({ rule: "shockArc", arcDamage: 5, target: { kind: "rat" } }) === 5 && onHitDamage({ rule: "shockArc", arcDamage: 5, target: { kind: "elemental", elementalType: "fire" } }) === 5;
})());
check("the mirror holy bonus and the shock arc are dispatched through the shared runtime", /kind: 'on-hit-damage'/.test(adapter) && /runOnHitDamage\(\{ rule: 'mirrorHoly'/.test(seamsSrc) && /runOnHitDamage\(\{ rule: 'shockArc'/.test(seamsSrc) && !/electricDamageHalved\(/.test(seamsSrc));
check("shieldCascade: Living Earth blocks at most the ceil half, then seal, blocking, ascended, base and rage each take min(total, what is left); the scene keeps no inline copy", (() => {
  const z = { livingEarth: 0, seal: 0, blocking: 0, ascended: 0, base: 0, rage: 0 };
  const a = shieldCascade(9, { ...z, livingEarth: 99, seal: 2, base: 10 });
  const b = shieldCascade(4, { ...z, seal: 1, blocking: 1, ascended: 1, base: 1, rage: 5 });
  const c = shieldCascade(0, { ...z, seal: 3 });
  const src = readFileSync("src/scenes/dungeon/combatResolution.ts", "utf8");
  return a.livingEarth === 5 && a.seal === 2 && a.base === 2 && a.rage === 0 && b.seal === 1 && b.blocking === 1 && b.ascended === 1 && b.base === 1 && b.rage === 0 && c.seal === 0 && /shieldCascade\(viscosityDamage/.test(src) && !/afterLivingEarth/.test(src);
})());
check("swarmSplitCloneHp: no split below damage+2 pre-hit HP, else half the post-hit HP rounded down; the scene calls it", swarmSplitCloneHp(5, 4) === null && swarmSplitCloneHp(6, 4) === 1 && swarmSplitCloneHp(20, 3) === 8 && /swarmSplitCloneHp\(preHp, damage\)/.test(readFileSync("src/scenes/dungeon/combatResolution.ts", "utf8")));
check("deathResolution: King phase-1 cooldowns drop by taken/8; Cape retaliation needs amount, a living non-hero attacker and adjacency; the seam calls both", kingCooldownAfterHit(10, 50, 34) === 8 && kingCooldownAfterHit(10, 5, 9) === 10 && capeRetaliationApplies(3, 5, false, 1) && !capeRetaliationApplies(0, 5, false, 1) && !capeRetaliationApplies(3, 0, false, 1) && !capeRetaliationApplies(3, 5, true, 1) && !capeRetaliationApplies(3, 5, false, 2) && (() => {
  const s = readFileSync("src/scenes/dungeon/attackSeams.ts", "utf8");
  return /capeRetaliationApplies\(capeRetaliation/.test(s) && /kingCooldownAfterHit\(/.test(s);
})());
check("tenguCellBaseFill: 0.4 at full health ramping to 0.9 at half, clamped; the scene calls it", tenguCellBaseFill(100, 100) === 0.4 && tenguCellBaseFill(50, 100) === 0.9 && Math.abs(tenguCellBaseFill(75, 100) - 0.65) < 1e-9 && tenguCellBaseFill(10, 100) === 0.9 && /tenguCellBaseFill\(tengu\.hp/.test(readFileSync("src/scenes/dungeon/monsters/monsterAi.ts", "utf8")));
check("the hero Earthroot pool uses the shared absorbEarthrootArmor rule, not an inline copy", (() => {
  const c = readFileSync("src/scenes/dungeon/combatResolution.ts", "utf8");
  return /absorbEarthrootArmor\(this\.earthrootArmor\.level/.test(c) && !/this\.earthrootArmor\.level -= blocked/.test(c);
})());
check("duelPoolLoss: shield soak plus HP loss, never negative; the scene calls it", duelPoolLoss(10, 4, 3) === 9 && duelPoolLoss(0, 0, 5) === 5 && duelPoolLoss(3, 8, 0) === 0 && /duelPoolLoss\(shieldBefore/.test(readFileSync("src/scenes/dungeon/combatResolution.ts", "utf8")));
check("trapHitDamage and grippingTrapBleed: the trap roll comes before the armor roll, hits floor at zero, and the scene keeps no inline copy", (() => {
  const seq = (values) => {
    const calls = [];
    const r = { float: () => 0, normalRange: (a2, b2) => {
      calls.push([a2, b2]);
      return values.shift() ?? 0;
    }, range: () => 0, int: () => 0, chance: () => true };
    return { r, calls };
  };
  const a = seq([10, 4]);
  const hit = trapHitDamage(5, 12, [1, 6], a.r);
  const b = seq([3, 9]);
  const none2 = trapHitDamage(5, 12, [1, 6], b.r);
  const c = seq([7]);
  const bleed = grippingTrapBleed(6, [0, 8], c.r);
  const d = seq([30]);
  const zero = grippingTrapBleed(2, [0, 40], d.r);
  const s = readFileSync("src/scenes/dungeon/environmentFireTraps.ts", "utf8");
  return hit === 6 && a.calls[0][0] === 5 && a.calls[1][0] === 1 && none2 === 0 && bleed === 2 + 3 - 3 && zero === 0 && c.calls.length === 1 && (s.match(/runTrapHitDamage\(/g) ?? []).length === 4 && /runTrapBleed\('gripping', this\.depth/.test(s) && !/Random\.normalRange\(5 \+ this\.depth/.test(s);
})());
check("capeOfThornsStep: charge fills at the cap and starts radiation, the radiating hit is split with one draw and feeds the cape, which levels up at (level+1) x the exp base", (() => {
  const k = { chargePerDamageBase: 1, chargePerDamagePerLevel: 0.5, chargeCap: 10, cooldownBase: 20, levelCap: 3, expPerLevelBase: 5 };
  let draws = 0;
  const r = (v) => ({ float: () => 0, normalRange: () => {
    draws++;
    return v;
  }, range: () => 0, int: () => 0, chance: () => true });
  const idle = capeOfThornsStep({ level: 0, charge: 2, cooldown: 0, exp: 0 }, 4, k, r(0));
  const idleDraws = draws;
  const fill = capeOfThornsStep({ level: 1, charge: 8, cooldown: 0, exp: 0 }, 4, k, r(3));
  const radiating = capeOfThornsStep({ level: 0, charge: 0, cooldown: 5, exp: 4 }, 6, k, r(2));
  return idle.state.charge === 6 && idle.remaining === 4 && idle.deflected === 0 && !idle.radiated && idleDraws === 0 && fill.radiated && fill.state.charge === 0 && fill.state.cooldown === 21 && fill.deflected === 3 && fill.remaining === 1 && radiating.leveledUp && radiating.state.level === 1 && radiating.state.exp === 1 && radiating.remaining === 4 && draws === 2;
})());
check("flashingTrapBleed: 4 + depth/2 minus half the armor roll, floored at zero, one armor draw; the scene calls it", (() => {
  let draws = 0;
  const r = (v) => ({ float: () => 0, normalRange: () => {
    draws++;
    return v;
  }, range: () => 0, int: () => 0, chance: () => true });
  const bleed = flashingTrapBleed(7, [0, 8], r(5));
  const zero = flashingTrapBleed(2, [0, 40], r(30));
  return bleed === 4 + 3 - 2 && zero === 0 && draws === 2 && /runTrapBleed\('flashing', scene\.depth/.test(readFileSync("src/scenes/dungeon/cityHallsTraps.ts", "utf8"));
})());
check("Trap.trigger() TRAP cue: every trigger seam (hero, mob, the Tengu-dart retarget branch that returns early, unattended) plays it when the trap cell is in the hero FOV", (() => {
  const src = readFileSync("src/scenes/dungeon/environmentFireTraps.ts", "utf8");
  return (src.match(/this\.fov\.isVisible\([^)]*\)\) runState\.audio\.cue\('trap', 0\.7\)/g) ?? []).length === 4;
})());
check("Metamorphosed ShieldOfLight: a non-Cleric hero cuts 1 damage from its current target on a Random.Int(6) < 1 + rank roll", (() => {
  const src = readFileSync("src/scenes/dungeon/attackSeams.ts", "utf8");
  return src.includes("this.talentRank('shield_of_light') > 0 && this.censerTarget === attacker") && src.includes("runProcRoll({ proc: 'shieldOfLightCut', rank: this.talentRank('shield_of_light') }, simulationRandom)");
})());
var dispatchSrc = readFileSync("src/scenes/dungeon/panelsSingleUse.ts", "utf8");
var killSrc = readFileSync("src/scenes/dungeon/deathSaveRefresh.ts", "utf8");
check("attack()'s landed-hit tail and applyCharacterDamage share ONE shield/HP-write/fade tail (commitCharacterHp); neither keeps a hand-rolled copy", /commitCharacterHp\(this: DungeonScene, c: Creature/.test(dispatchSrc) && /this\.commitCharacterHp\(c, damage, phantomDirect \? \{\} : null\)/.test(dispatchSrc) && /this\.commitCharacterHp\(defender, damage, phantomRemote \? \{ attacker \} : null\)/.test(seamsSrc) && !/defender\.hp -= damage;/.test(seamsSrc) && !/fadeMirrorOnDamage\(/.test(seamsSrc));
check("LifeLink is Char.damage()'s own block: the dispatch splits every non-LifeLink source and a share re-enters it with lifeLink: true (the recursion's base case); attack() uses the same helper", /if \(!options\.lifeLink\) damage = this\.applyLifeLinkSplit\(c, damage\)\.damage/.test(dispatchSrc) && (seamsSrc.match(/lifeLink: true \}\)/g) ?? []).length === 2 && /const link = this\.applyLifeLinkSplit\(defender, damage\)/.test(seamsSrc));
var attackSrc = readFileSync("src/scenes/dungeon/combatResolution.ts", "utf8");
check("the Holy Weapon bonus, the Blazing burn and the Mirror Image holy bonus are Char.damage() calls (the shared dispatch, Doom inside it), not defender.hp writes", /this\.applyCharacterDamage\(defender, holy, \{ pierceArmor: true, cause: 'foe', deferKill: true \}\)/.test(attackSrc) && /this\.applyCharacterDamage\(defender, burnDamage, \{ pierceArmor: true, cause: 'fire', deferKill: true \}\)/.test(attackSrc) && /this\.applyCharacterDamage\(defender, dealt, \{ pierceArmor: true, cause: 'foe', deferKill: true \}\)/.test(seamsSrc) && !/defender\.hp -= (holy|burnDamage|dealt)/.test(attackSrc + seamsSrc));
check("Grim's in-damage() execute is one shared roll (grimExecuteBonus), carries no Doom amp and never targets an enraged Brute", /const extra = this\.grimExecuteBonus\(defender, gearAttacker\)/.test(seamsSrc) && /defender\.rageShield === undefined && !defender\.magicImmune/.test(attackSrc) && !/doomDamage\(resisted/.test(attackSrc + seamsSrc));
check("Brute.isAlive() is asked by every lethal seam: kill() carries the enrage backstop, the attack tail and kill() share enrageBrute, and BruteRage decays through tickBruteRage", /this\.enrageBrute\(creature\)/.test(killSrc) && /if \(this\.enrageBrute\(defender\)\) return true/.test(seamsSrc) && /tickBruteRage\(monster, amount\)/.test(readFileSync("src/scenes/dungeon/actorTurnsHazards.ts", "utf8")));
check("LifeLinkSpell: 2 charges, round(6.67 + 3.33*rank) turns = 10/13/17/20, and the PowerOfMany factor is 0.75 without the protection buff, 0.70 - 0.05*rank with it", LIFE_LINK_COST === 2 && [1, 2, 3, 4].map(lifeLinkDuration).join() === "10,13,17,20" && powerOfManyDamageFactor(0) === 0.75 && Math.abs(powerOfManyDamageFactor(2) - 0.6) < 1e-9);
check("PowerBuff.act(): a PowerOfMany clock does not count down while the holder carries a LifeLinkSpellBuff or a BeamingRayBoost", (() => {
  const rnd = { float: () => 0.5, int: () => 0, range: () => 0 };
  const held = advanceBuffs({ powerOfMany: 50, lifeLinkSpellBuff: 5 }, rnd).buffs;
  const held2 = advanceBuffs({ powerOfMany: 50, beamingRayBoost: 5 }, rnd).buffs;
  const free = advanceBuffs({ powerOfMany: 50 }, rnd).buffs;
  return held.powerOfMany === 50 && held.lifeLinkSpellBuff === 4 && held2.powerOfMany === 50 && free.powerOfMany === 49;
})());
check("the link is one split shared by every damage route: attack() splits the hero before absorbHeroDamage, the dispatch before its hero chain, both skip a lifeLink-sourced share", /applyLifeLinkSplit\(defender, damage\)\.damage;\s*damage = this\.absorbHeroDamage\(damage, false, true\)/.test(seamsSrc) && /if \(!options\.lifeLink\) damage = this\.applyLifeLinkSplit\(this\.hero, damage\)\.damage;/.test(readFileSync("src/scenes/dungeon/panelsSingleUse.ts", "utf8")) && /spellLifeLinkPartner\(this: DungeonScene/.test(seamsSrc));
if (failed > 0) {
  console.log(`verifyAttackGates: ${failed} FAILED`);
  process.exit(1);
}
console.log("verifyAttackGates: OK");
