// Pins `simulation/shopValue.ts` (the port's `Item.value()`) over synthetic tables, independent of the MWL content. Run through `npm run test:pins`.
import { readFileSync } from 'node:fs';
import { shopItemValue, type ShopTables } from '../src/simulation/shopValue';

let failed = 0;
const check = (name: string, ok: boolean): void => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; };
const tables: ShopTables = {
	unitValues: { torch: 8, ring: 75, ankh: 50 },
	missileTiers: new Map([['missile_throwingclub', 2]]),
	generatedGear: { basePerTier: 20, positiveAffixMultiplier: 1.5, knownCurseMultiplier: 0.5, identifiedLevelBase: 1 },
};
const v = (id: string, q = 1, identified = true, meta = {}): number => shopItemValue(tables, id, q, identified, meta);

check('a plain item is its per-unit value times quantity; unknown ids are worth nothing', v('torch', 3) === 24 && v('ankh') === 50 && v('chunks') === 0);
check('every ring id takes the ring family value', v('ring_haste') === 75 && v('ring_force', 2) === 150);
check('an unidentified upgrade or transmutation scroll is worth 30 each, however many', v('scrollUpgrade', 2, false) === 60 && v('scrollTransmutation', 1, false) === 30);
check('a seal is worth nothing', v('torch', 1, true, { seal: true }) === 0);
check('a missile is 5 x tier x quantity, x1.5 with a good enchant, halved when known cursed, x(level+1) when identified, never under 1', v('missile_throwingclub') === 10 && v('missile_throwingclub', 3) === 30 && v('missile_throwingclub', 1, true, { affix: 'blocking' }) === 15 && v('missile_throwingclub', 1, true, { affix: 'sacrificial curse', cursedKnown: true }) === 5 && v('missile_throwingclub', 1, true, { level: 2 }) === 30 && v('missile_throwingclub', 1, false, { level: 2 }) === 10);
check('a generated weapon or armor prices by tier with the affix, curse and level terms, times quantity', v('weaponReward', 1, true, { tier: 3 }) === 60 && v('armorReward', 2, true, { tier: 2, affix: 'viscosity' }) === 120 && v('weaponReward', 1, true, { tier: 2, cursed: true, cursedKnown: true }) === 20 && v('weaponReward', 1, true, { tier: 1, level: 2 }) === 60 && v('weaponReward') === 20);
check('a generated piece with no pricing rule is an error, but other items never need it', (() => { const bare: ShopTables = { ...tables, generatedGear: undefined }; let threw = false; try { shopItemValue(bare, 'weaponReward'); } catch { threw = true; } return threw && shopItemValue(bare, 'torch') === 8; })());
check('shopPricing delegates to the rule and keeps only the shelf, sell and buyback wrappers', (() => { const s = readFileSync('src/items/shopPricing.ts', 'utf8'); return /return shopItemValue\(TABLES/.test(s) && !/5 \* missileTier/.test(s) && !/basePerTier/.test(s) && /itemValue\(itemId, quantity, identified, meta\) \* 5/.test(s); })());

if (failed > 0) { console.log(`verifyShopValue: ${failed} FAILED`); process.exit(1); }
console.log('verifyShopValue: OK');
