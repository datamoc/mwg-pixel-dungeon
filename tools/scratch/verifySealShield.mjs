// tools/verifySealShield.ts
import { readFileSync } from "node:fs";
import { join } from "node:path";

// src/simulation/sealShield.ts
var SEAL_COOLDOWN_START = 150;
function sealIconVisible(s) {
  return s.cooldown > 0 || s.shielding > 0 || s.cooldown < 0;
}
function sealIconTint(s) {
  if (s.cooldown > 0 && s.shielding === 0) return "dim";
  if (s.cooldown < 0) return "invert";
  return "none";
}
function sealIconFade(s) {
  const gate = (v) => Math.min(1, Math.max(0, v));
  if (s.shielding > 0) return gate(1 - s.shielding / Math.max(1, s.initialShield));
  if (s.cooldown > 0) return gate(s.cooldown / SEAL_COOLDOWN_START);
  if (s.cooldown < 0) return gate((SEAL_COOLDOWN_START + s.cooldown) / SEAL_COOLDOWN_START);
  return 0;
}
function sealIconText(s) {
  if (s.shielding > 0) return String(Math.trunc(s.shielding));
  if (s.cooldown > 0 || s.cooldown < 0) return String(s.cooldown);
  return "";
}
function sealDescription(s) {
  if (s.shielding > 0) return { key: "desc_active", args: { 0: Math.trunc(s.shielding), 1: s.cooldown } };
  if (s.cooldown < 0) return { key: "desc_negative_cooldown", args: { 0: s.cooldown } };
  return { key: "desc_cooldown", args: { 0: s.cooldown } };
}
function sealMaxShield(armorTier, ironWillRank, warriorSeal = true) {
  return warriorSeal ? 3 + 2 * armorTier + ironWillRank : Math.max(0, Math.trunc(ironWillRank));
}
function sealShouldActivate(args) {
  const half = Math.trunc(args.maxHp / 2);
  return args.damage > 0 && !args.coolingDown && (args.hp <= half || args.hp + args.shielding - args.damage <= half);
}
function sealActivate(state, maxShield) {
  return { cooldown: Math.max(0, state.cooldown + SEAL_COOLDOWN_START), turnsSinceEnemies: 0, initialShield: maxShield };
}
function sealTick(state, args) {
  let { cooldown, turnsSinceEnemies } = state;
  const { initialShield } = state;
  if (cooldown > 0 && args.regenOn) cooldown--;
  let dropShield = false;
  if (args.shielding > 0) {
    if (!args.enemiesVisible && !args.comboActive) {
      turnsSinceEnemies += args.decayFactor ?? 1;
      if (turnsSinceEnemies >= 5) {
        if (cooldown > 0) {
          const percentLeft = args.shielding / initialShield;
          cooldown = Math.max(0, Math.trunc(cooldown - SEAL_COOLDOWN_START * (percentLeft / 2)));
        }
        dropShield = true;
      }
    } else {
      turnsSinceEnemies = 0;
    }
  }
  return { state: { cooldown, turnsSinceEnemies, initialShield }, dropShield };
}
function sealReduceCooldown(cooldown, percentage) {
  return Math.max(cooldown - Math.round(SEAL_COOLDOWN_START * percentage), -SEAL_COOLDOWN_START);
}

// tools/verifySealShield.ts
var failed = 0;
var check = (name, ok) => {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}`);
  if (!ok) failed++;
};
check("max shield is 3 + 2 x armor tier + Iron Will (5-15), armor level is irrelevant", sealMaxShield(1, 0) === 5 && sealMaxShield(5, 3) === 16 && sealMaxShield(3, 2) === 11);
check("Metamorphosed Iron Will gives a non-Warrior only its talent rank (including rank 3), with no armor tier", sealMaxShield(5, 1, false) === 1 && sealMaxShield(0, 2, false) === 2 && sealMaxShield(4, 3, false) === 3 && sealMaxShield(2, 0, false) === 0);
var project = (...parts) => readFileSync(join(process.cwd(), ...parts), "utf8");
var damageSource = project("src", "scenes", "dungeon", "combatResolution.ts");
var tickSource = project("src", "scenes", "dungeon", "turnLoopAiming.ts");
var paneSource = project("src", "scenes", "dungeon", "panelsSingleUse.ts");
check(
  "Metamorphosed non-Warrior Iron Will reaches damage, turn-tick and icon state",
  /this\.armorSealed\s*\|\|\s*\(!warriorSeal\s*&&\s*ironWillRank > 0\)/.test(damageSource) && /this\.heroClass !== 'warrior' && this\.talentRank\('iron_will'\) > 0/.test(tickSource) && /this\.heroClass !== 'warrior' && this\.talentRank\('iron_will'\) > 0/.test(paneSource)
);
check("activates when HP is already half or below, or the hit (net of shield) takes it there", sealShouldActivate({ damage: 1, hp: 10, maxHp: 20, shielding: 0, coolingDown: false }) && sealShouldActivate({ damage: 5, hp: 15, maxHp: 20, shielding: 0, coolingDown: false }) && !sealShouldActivate({ damage: 4, hp: 15, maxHp: 20, shielding: 0, coolingDown: false }) && !sealShouldActivate({ damage: 5, hp: 15, maxHp: 20, shielding: 3, coolingDown: false }));
check("never with a zero hit or while cooling down", !sealShouldActivate({ damage: 0, hp: 5, maxHp: 20, shielding: 0, coolingDown: false }) && !sealShouldActivate({ damage: 3, hp: 5, maxHp: 20, shielding: 0, coolingDown: true }));
check("activate: cooldown +150 (kept if already negative-floored at 0), counter reset, initial shield remembered", (() => {
  const s = sealActivate({ cooldown: 0, turnsSinceEnemies: 4, initialShield: 0 }, 9);
  const n = sealActivate({ cooldown: -100, turnsSinceEnemies: 4, initialShield: 0 }, 9);
  return s.cooldown === SEAL_COOLDOWN_START && s.turnsSinceEnemies === 0 && s.initialShield === 9 && n.cooldown === 50;
})());
check("cooldown ticks only while regeneration is on", sealTick({ cooldown: 10, turnsSinceEnemies: 0, initialShield: 5 }, { regenOn: true, shielding: 0, enemiesVisible: false, comboActive: false }).state.cooldown === 9 && sealTick({ cooldown: 10, turnsSinceEnemies: 0, initialShield: 5 }, { regenOn: false, shielding: 0, enemiesVisible: false, comboActive: false }).state.cooldown === 10);
check("five quiet turns with shield up drop it, refunding cooldown by 150 x (left/initial)/2", (() => {
  let state = { cooldown: 150, turnsSinceEnemies: 0, initialShield: 10 };
  let dropped = false;
  for (let i = 0; i < 5; i++) {
    const r = sealTick(state, { regenOn: true, shielding: 5, enemiesVisible: false, comboActive: false });
    state = r.state;
    dropped = r.dropShield;
  }
  return dropped && state.cooldown === 107;
})());
check("an enemy in view or a live Combo keeps the count at zero", sealTick({ cooldown: 5, turnsSinceEnemies: 4, initialShield: 5 }, { regenOn: true, shielding: 3, enemiesVisible: true, comboActive: false }).state.turnsSinceEnemies === 0 && sealTick({ cooldown: 5, turnsSinceEnemies: 4, initialShield: 5 }, { regenOn: true, shielding: 3, enemiesVisible: false, comboActive: true }).state.turnsSinceEnemies === 0);
check("Hold Fast scales the idle count: rank 3 (0) never drops the shield, rank 1 (0.5) takes ten quiet turns", (() => {
  const run = (decayFactor, turns) => {
    let state = { cooldown: 0, turnsSinceEnemies: 0, initialShield: 10 };
    let dropped = false;
    for (let i = 0; i < turns && !dropped; i++) {
      const r = sealTick(state, { regenOn: true, shielding: 5, enemiesVisible: false, comboActive: false, decayFactor });
      state = r.state;
      dropped = r.dropShield;
    }
    return dropped;
  };
  return !run(0, 100) && !run(0.5, 9) && run(0.5, 10) && run(0.25, 20) && !run(0.25, 19);
})());
check("lethal defense cools down by round(150 x rank/3), floored at -150", sealReduceCooldown(100, 1 / 3) === 50 && sealReduceCooldown(100, 1) === -50 && sealReduceCooldown(-140, 1) === -150);
var idle = { cooldown: 0, shielding: 0, initialShield: 0 };
check("icon is hidden unless cooling down, shielding or on a negative cooldown", !sealIconVisible(idle) && sealIconVisible({ ...idle, cooldown: 1 }) && sealIconVisible({ ...idle, shielding: 2, initialShield: 5 }) && sealIconVisible({ ...idle, cooldown: -20 }));
check("tint: dim while cooling down with no shield, invert on a negative cooldown, untouched while shielded", sealIconTint({ cooldown: 90, shielding: 0, initialShield: 9 }) === "dim" && sealIconTint({ cooldown: 90, shielding: 4, initialShield: 9 }) === "none" && sealIconTint({ cooldown: -5, shielding: 0, initialShield: 9 }) === "invert");
check("fade: shield used up while shielded, else cooldown/150, else (150+cooldown)/150 when negative", sealIconFade({ cooldown: 100, shielding: 3, initialShield: 12 }) === 0.75 && sealIconFade({ cooldown: 75, shielding: 0, initialShield: 12 }) === 0.5 && sealIconFade({ cooldown: -30, shielding: 0, initialShield: 12 }) === 0.8 && sealIconFade(idle) === 0);
check("text: shield left, else the cooldown (negative included), else empty", sealIconText({ cooldown: 100, shielding: 7, initialShield: 9 }) === "7" && sealIconText({ cooldown: 100, shielding: 0, initialShield: 9 }) === "100" && sealIconText({ cooldown: -12, shielding: 0, initialShield: 9 }) === "-12" && sealIconText(idle) === "");
check("desc picks active (shield, cooldown), negative_cooldown, or cooldown text", (() => {
  const a = sealDescription({ cooldown: 40, shielding: 6, initialShield: 9 });
  const n = sealDescription({ cooldown: -9, shielding: 0, initialShield: 9 });
  const c = sealDescription({ cooldown: 40, shielding: 0, initialShield: 9 });
  return a.key === "desc_active" && a.args[0] === 6 && a.args[1] === 40 && n.key === "desc_negative_cooldown" && n.args[0] === -9 && c.key === "desc_cooldown" && c.args[0] === 40;
})());
if (failed > 0) {
  console.log(`verifySealShield: ${failed} FAILED`);
  process.exit(1);
}
console.log("verifySealShield: OK");
