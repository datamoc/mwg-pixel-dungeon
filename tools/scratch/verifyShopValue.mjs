// tools/verifyShopValue.ts
import { readFileSync } from "node:fs";

// src/simulation/shopValue.ts
function shopItemValue(tables2, itemId, quantity = 1, identified = true, meta = {}) {
  if ((itemId === "scrollUpgrade" || itemId === "scrollTransmutation") && !identified) {
    return 30 * quantity;
  }
  if (meta.seal) return 0;
  if (itemId === "weaponReward" || itemId === "armorReward") {
    const rule = tables2.generatedGear;
    if (!rule) throw new Error("MWL equipment value rule is missing: generatedGear");
    let price = rule.basePerTier * Math.max(1, meta.tier ?? 1);
    if (meta.affix && !meta.affix.toLowerCase().includes("curse")) price *= rule.positiveAffixMultiplier;
    if (meta.cursedKnown && (meta.cursed || meta.affix?.toLowerCase().includes("curse"))) price *= rule.knownCurseMultiplier;
    if (identified && (meta.level ?? 0) > 0) price *= rule.identifiedLevelBase + meta.level;
    return Math.max(1, Math.floor(price)) * quantity;
  }
  const missileTier = tables2.missileTiers.get(itemId);
  if (missileTier !== void 0) {
    let price = 5 * missileTier * quantity;
    if (meta.affix && !meta.affix.toLowerCase().includes("curse")) price *= 1.5;
    if (meta.cursedKnown && (meta.cursed || meta.affix?.toLowerCase().includes("curse"))) price /= 2;
    if (identified && (meta.level ?? 0) > 0) price *= meta.level + 1;
    price = Math.max(1, Math.floor(price));
    if (itemId === "missile_throwingstone") price = Math.round(price / 2);
    return price;
  }
  const unitValue = itemId.startsWith("ring_") ? tables2.unitValues.ring : tables2.unitValues[itemId];
  return (unitValue ?? 0) * quantity;
}

// tools/verifyShopValue.ts
var failed = 0;
var check = (name, ok) => {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}`);
  if (!ok) failed++;
};
var tables = {
  unitValues: { torch: 8, ring: 75, ankh: 50 },
  missileTiers: /* @__PURE__ */ new Map([["missile_throwingclub", 2]]),
  generatedGear: { basePerTier: 20, positiveAffixMultiplier: 1.5, knownCurseMultiplier: 0.5, identifiedLevelBase: 1 }
};
var v = (id, q = 1, identified = true, meta = {}) => shopItemValue(tables, id, q, identified, meta);
check("a plain item is its per-unit value times quantity; unknown ids are worth nothing", v("torch", 3) === 24 && v("ankh") === 50 && v("chunks") === 0);
check("every ring id takes the ring family value", v("ring_haste") === 75 && v("ring_force", 2) === 150);
check("an unidentified upgrade or transmutation scroll is worth 30 each, however many", v("scrollUpgrade", 2, false) === 60 && v("scrollTransmutation", 1, false) === 30);
check("a seal is worth nothing", v("torch", 1, true, { seal: true }) === 0);
check("a missile is 5 x tier x quantity, x1.5 with a good enchant, halved when known cursed, x(level+1) when identified, never under 1", v("missile_throwingclub") === 10 && v("missile_throwingclub", 3) === 30 && v("missile_throwingclub", 1, true, { affix: "blocking" }) === 15 && v("missile_throwingclub", 1, true, { affix: "sacrificial curse", cursedKnown: true }) === 5 && v("missile_throwingclub", 1, true, { level: 2 }) === 30 && v("missile_throwingclub", 1, false, { level: 2 }) === 10);
check("a generated weapon or armor prices by tier with the affix, curse and level terms, times quantity", v("weaponReward", 1, true, { tier: 3 }) === 60 && v("armorReward", 2, true, { tier: 2, affix: "viscosity" }) === 120 && v("weaponReward", 1, true, { tier: 2, cursed: true, cursedKnown: true }) === 20 && v("weaponReward", 1, true, { tier: 1, level: 2 }) === 60 && v("weaponReward") === 20);
check("a generated piece with no pricing rule is an error, but other items never need it", (() => {
  const bare = { ...tables, generatedGear: void 0 };
  let threw = false;
  try {
    shopItemValue(bare, "weaponReward");
  } catch {
    threw = true;
  }
  return threw && shopItemValue(bare, "torch") === 8;
})());
check("shopPricing delegates to the rule and keeps only the shelf, sell and buyback wrappers", (() => {
  const s = readFileSync("src/items/shopPricing.ts", "utf8");
  return /return shopItemValue\(TABLES/.test(s) && !/5 \* missileTier/.test(s) && !/basePerTier/.test(s) && /itemValue\(itemId, quantity, identified, meta\) \* 5/.test(s);
})());
if (failed > 0) {
  console.log(`verifyShopValue: ${failed} FAILED`);
  process.exit(1);
}
console.log("verifyShopValue: OK");
