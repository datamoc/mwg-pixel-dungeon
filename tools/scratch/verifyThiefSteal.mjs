// src/simulation/thiefSteal.ts
var UNIQUE_IDS = /* @__PURE__ */ new Set([
  "amulet",
  "brokenSeal",
  "kingsCrown",
  "tengusMask",
  "lostBackpack",
  "waterskin",
  "cloak",
  "holyTome",
  "spiritBow",
  "pickaxe",
  "trinketCatalyst",
  "ironKey",
  "goldenKey",
  "crystalKey",
  "wornKey",
  "skeletonKey",
  "velvetPouch",
  "scrollHolder",
  "potionBandolier",
  "magicalHolster",
  "potionStrength",
  "potionMastery",
  "elixirMight",
  "elixirOfMight",
  "scrollUpgrade",
  "scrollEnchantment",
  "magicalInfusion",
  "stoneOfEnchantment",
  "candle",
  "corpseDust",
  "darkGold",
  "dwarfToken",
  "embers",
  "escapeCrystal",
  "seedRotberry"
]);
function isUniqueItem(item) {
  return UNIQUE_IDS.has(item.id) || item.id.startsWith("trinket") || item.sourceClass === "MagesStaff";
}
var NOT_IN_BACKPACK = /* @__PURE__ */ new Set(["gold", "energyCrystal"]);
function randomUnequipped(items, pick) {
  return pick(items.filter((item) => !NOT_IN_BACKPACK.has(item.id)));
}
function canBeStolen(item) {
  return !isUniqueItem(item) && (item.level ?? 0) < 1;
}

// tools/verifyThiefSteal.ts
var failed = 0;
var check = (name, ok) => {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}`);
  if (!ok) failed++;
};
check("unique classes are never taken: keys, bags, Strength, Upgrade, quest items, trinkets, the Mage staff", ["ironKey", "goldenKey", "crystalKey", "velvetPouch", "potionStrength", "scrollUpgrade", "stoneOfEnchantment", "corpseDust", "dwarfToken", "trinketRatSkull", "trinketCatalyst", "waterskin", "cloak", "amulet"].every((id) => isUniqueItem({ id })) && isUniqueItem({ id: "weaponReward", sourceClass: "MagesStaff" }));
check("ordinary consumables and the honeypot pair are fair game", ["potionHealing", "scrollIdentify", "food", "seedSungrass", "honeypot", "shatteredPot", "bomb", "stoneOfBlink", "elixirHoneyedHealing"].every((id) => canBeStolen({ id })));
check("level 1+ gear is refused, level 0 and unleveled items are not", !canBeStolen({ id: "weaponReward", level: 1 }) && canBeStolen({ id: "weaponReward", level: 0 }) && canBeStolen({ id: "wand" }) && !canBeStolen({ id: "ring_haste", level: 2 }));
check("randomUnequipped is one uniform pick over the carried stacks - gold and energy are counters, not backpack items", (() => {
  let seen = [];
  const picked = randomUnequipped([{ id: "gold" }, { id: "potionHealing" }, { id: "energyCrystal" }, { id: "food" }], (values) => {
    seen = values.map((v) => v.id);
    return values[1];
  });
  return seen.join() === "potionHealing,food" && picked?.id === "food" && randomUnequipped([{ id: "gold" }], (values) => values[0]) === void 0;
})());
if (failed > 0) {
  console.log(`verifyThiefSteal: ${failed} FAILED`);
  process.exit(1);
}
console.log("verifyThiefSteal: OK");
