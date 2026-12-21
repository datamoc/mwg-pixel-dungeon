// src/simulation/subclassPassives.ts
function berserkMaxPower(endlessRageRank) {
  return 1 + 0.1667 * Math.max(0, endlessRageRank);
}
function berserkAccruePower(power, damage, maxHp, maxPower) {
  if (maxHp <= 0) return power;
  return Math.min(maxPower, power + damage / maxHp / 4);
}
var clamp = (lo, v, hi) => Math.min(hi, Math.max(lo, v));
function berserkDecayPower(power, hp, maxHp) {
  if (maxHp <= 0) return power;
  const ratio = hp / maxHp;
  return power - clamp(0.1, power, 1) * 0.05 * ratio * ratio;
}
function berserkShieldBoost(hp, maxHp, armorBuffedLevel, power) {
  if (maxHp <= 0) return 0;
  const missing = 1 - hp / maxHp;
  const multiplier = (1 + 2 * missing * missing * missing) * (power > 1 ? power : 1);
  return Math.round((8 + 2 * Math.max(0, armorBuffedLevel)) * multiplier);
}
function berserkShieldDrain(shielding) {
  return Math.ceil(Math.max(0, shielding) * 0.025);
}
var BERSERK_TURN_RECOVERY_START = 100;
var BERSERK_LEVEL_RECOVERY_START = 4;

// src/simulation/berserkRage.ts
var NEW_RAGE = { mode: "normal", power: 0, powerLossBuffer: 0, levelRecovery: 0, turnRecovery: 0 };
function rageTakeDamage(rage, damage, maxHp, endlessRageRank) {
  if (rage.mode !== "normal") return rage;
  return { ...rage, power: berserkAccruePower(rage.power, damage, maxHp, berserkMaxPower(endlessRageRank)), powerLossBuffer: 3 };
}
function rageTick(rage, args) {
  const factor = args.decayFactor ?? 1;
  if (rage.mode === "berserk") {
    if (args.shielding > 0) {
      let dmg = berserkShieldDrain(args.shielding) * factor;
      if (args.roll < dmg % 1) dmg++;
      const drain = Math.trunc(dmg);
      const ended = args.shielding - drain <= 0;
      return { rage: ended ? { ...rage, mode: "recovering", power: 0 } : rage, drain, detach: false, ended };
    }
    return { rage: { ...rage, mode: "recovering", power: 0 }, drain: 0, detach: false, ended: true };
  }
  if (rage.mode === "normal") {
    if (rage.powerLossBuffer > 0) return { rage: { ...rage, powerLossBuffer: rage.powerLossBuffer - 1 }, drain: 0, detach: false, ended: false };
    const power = berserkDecayPower(rage.power, args.hp, args.maxHp);
    return { rage: { ...rage, power }, drain: 0, detach: power <= 0, ended: false };
  }
  if (rage.levelRecovery === 0 && args.regenOn) {
    const turnRecovery = rage.turnRecovery - 1;
    return turnRecovery <= 0 ? { rage: { ...rage, turnRecovery: 0, mode: "normal" }, drain: 0, detach: false, ended: false } : { rage: { ...rage, turnRecovery }, drain: 0, detach: false, ended: false };
  }
  return { rage, drain: 0, detach: false, ended: false };
}
function rageStart(rage, args) {
  let levelRecovery;
  let turnRecovery;
  if (args.hp > 0) {
    turnRecovery = BERSERK_TURN_RECOVERY_START;
    levelRecovery = 0;
  } else {
    levelRecovery = BERSERK_LEVEL_RECOVERY_START - args.deathlessFuryRank;
    turnRecovery = 0;
  }
  if (rage.power > 1) {
    levelRecovery *= 2 - rage.power;
    turnRecovery *= 2 - rage.power;
  }
  const shield = berserkShieldBoost(args.hp, args.maxHp, args.armorBuffedLevel, rage.power);
  return { rage: { ...rage, mode: "berserk", levelRecovery, turnRecovery }, shield };
}
function rageRecover(rage, percent) {
  if (rage.mode !== "recovering" || rage.levelRecovery <= 0) return rage;
  const levelRecovery = rage.levelRecovery - percent;
  if (levelRecovery > 0) return { ...rage, levelRecovery };
  return { ...rage, levelRecovery: 0, mode: rage.turnRecovery === 0 ? "normal" : rage.mode };
}
function rageEnchantFactor(chance, power, enragedCatalystRank) {
  return chance + Math.min(1, power) * 0.15 * enragedCatalystRank;
}
function rageDeathless(rage, deathlessFuryRank) {
  return rage.mode === "normal" && rage.power >= 1 && deathlessFuryRank > 0;
}

// tools/verifyBerserkRage.ts
var failed = 0;
var check = (name, ok) => {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}`);
  if (!ok) failed++;
};
var near = (a, b) => Math.abs(a - b) < 1e-9;
var tick = (r, over = {}) => rageTick(r, { hp: 40, maxHp: 40, shielding: 0, regenOn: true, roll: 0.99, ...over });
check("damage builds (damage/HT)/4, capped by Endless Rage, and re-arms the 3-turn grace; not outside NORMAL", (() => {
  const a = rageTakeDamage(NEW_RAGE, 20, 40, 0);
  const capped = rageTakeDamage({ ...NEW_RAGE, power: 0.95 }, 40, 40, 0);
  const over = rageTakeDamage({ ...NEW_RAGE, power: 1.4 }, 40, 40, 3);
  const off = rageTakeDamage({ ...NEW_RAGE, mode: "recovering" }, 20, 40, 0);
  return near(a.power, 0.125) && a.powerLossBuffer === 3 && near(capped.power, 1) && near(over.power, 1.5001) && off.power === 0;
})());
check("the grace counts down, then the power fades by gate(0.1,p,1) x 0.05 x (HP/HT)^2 and detaches at zero", (() => {
  const grace = tick({ ...NEW_RAGE, power: 0.5, powerLossBuffer: 2 });
  const fade = tick({ ...NEW_RAGE, power: 1 });
  const gone = tick({ ...NEW_RAGE, power: 1e-3 });
  return grace.rage.powerLossBuffer === 1 && grace.rage.power === 0.5 && near(fade.rage.power, 0.95) && !fade.detach && gone.detach;
})());
check("berserk drains ceil(2.5%) of the shield a turn and an empty shield ends it into RECOVERING with no power", (() => {
  const r = { ...NEW_RAGE, mode: "berserk", power: 1 };
  const d = tick(r, { shielding: 100 });
  const last = tick(r, { shielding: 1 });
  const none = tick(r, { shielding: 0 });
  return d.drain === 3 && !d.ended && last.drain === 1 && last.ended && last.rage.mode === "recovering" && last.rage.power === 0 && none.ended;
})());
check("start: shield boost 1x..3x by missing HP, recovery 100 turns at HP > 0 or (4 - Deathless Fury) levels at 0 HP", (() => {
  const up = rageStart({ ...NEW_RAGE, power: 1 }, { hp: 40, maxHp: 40, armorBuffedLevel: 0, deathlessFuryRank: 2 });
  const down = rageStart({ ...NEW_RAGE, power: 1 }, { hp: 0, maxHp: 40, armorBuffedLevel: 0, deathlessFuryRank: 2 });
  return up.shield === 8 && up.rage.turnRecovery === 100 && up.rage.levelRecovery === 0 && down.shield === 24 && down.rage.levelRecovery === 2 && down.rage.turnRecovery === 0 && down.rage.mode === "berserk";
})());
check("over-cap power (Endless Rage) scales the shield and shortens the recovery by 2 - power", (() => {
  const s = rageStart({ ...NEW_RAGE, power: 1.5 }, { hp: 40, maxHp: 40, armorBuffedLevel: 0, deathlessFuryRank: 0 });
  return s.shield === 12 && s.rage.turnRecovery === 50;
})());
check("recovering: turns count down only with regen on and no level debt; levels are paid by XP, then NORMAL", (() => {
  const r = { ...NEW_RAGE, mode: "recovering", turnRecovery: 2 };
  const one = tick(r);
  const paused = tick(r, { regenOn: false });
  const done = tick({ ...r, turnRecovery: 1 });
  const debt = tick({ ...r, levelRecovery: 2 });
  const half = rageRecover({ ...r, levelRecovery: 2 }, 0.5);
  const paid = rageRecover({ ...NEW_RAGE, mode: "recovering", levelRecovery: 0.3, turnRecovery: 0 }, 0.5);
  return one.rage.turnRecovery === 1 && paused.rage.turnRecovery === 2 && done.rage.mode === "normal" && debt.rage.turnRecovery === 2 && near(half.levelRecovery, 1.5) && paid.mode === "normal";
})());
check(
  "enchant factor adds min(1, power) x 15% x Enraged Catalyst; deathless needs NORMAL, power >= 1 and the talent",
  near(rageEnchantFactor(1, 0.5, 2), 1.15) && near(rageEnchantFactor(1, 3, 2), 1.3) && rageDeathless({ ...NEW_RAGE, power: 1 }, 1) && !rageDeathless({ ...NEW_RAGE, power: 0.99 }, 1) && !rageDeathless({ ...NEW_RAGE, power: 1 }, 0) && !rageDeathless({ ...NEW_RAGE, mode: "berserk", power: 1 }, 1)
);
if (failed > 0) {
  console.log(`verifyBerserkRage: ${failed} FAILED`);
  process.exit(1);
}
console.log("verifyBerserkRage: OK");
