// Pins `simulation/thiefSteal.ts` against `Thief.steal()` / `CrystalMimic.steal()` (tag `v3.3.8`). Run through `npm run test:thief`.
import { canBeStolen, isUniqueItem, randomUnequipped } from '../src/simulation/thiefSteal';

let failed = 0;
const check = (name: string, ok: boolean): void => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; };

check('unique classes are never taken: keys, bags, Strength, Upgrade, quest items, trinkets, the Mage staff', ['ironKey', 'goldenKey', 'crystalKey', 'velvetPouch', 'potionStrength', 'scrollUpgrade', 'stoneOfEnchantment', 'corpseDust', 'dwarfToken', 'trinketRatSkull', 'trinketCatalyst', 'waterskin', 'cloak', 'amulet'].every((id) => isUniqueItem({ id })) && isUniqueItem({ id: 'weaponReward', sourceClass: 'MagesStaff' }));
check('ordinary consumables and the honeypot pair are fair game', ['potionHealing', 'scrollIdentify', 'food', 'seedSungrass', 'honeypot', 'shatteredPot', 'bomb', 'stoneOfBlink', 'elixirHoneyedHealing'].every((id) => canBeStolen({ id })));
check('level 1+ gear is refused, level 0 and unleveled items are not', !canBeStolen({ id: 'weaponReward', level: 1 }) && canBeStolen({ id: 'weaponReward', level: 0 }) && canBeStolen({ id: 'wand' }) && !canBeStolen({ id: 'ring_haste', level: 2 }));
check('randomUnequipped is one uniform pick over the carried stacks - gold and energy are counters, not backpack items', (() => {
	let seen: string[] = [];
	const picked = randomUnequipped([{ id: 'gold' }, { id: 'potionHealing' }, { id: 'energyCrystal' }, { id: 'food' }], (values) => { seen = values.map((v) => v.id); return values[1]; });
	return seen.join() === 'potionHealing,food' && picked?.id === 'food' && randomUnequipped([{ id: 'gold' }], (values) => values[0]) === undefined;
})());

if (failed > 0) { console.log(`verifyThiefSteal: ${failed} FAILED`); process.exit(1); }
console.log('verifyThiefSteal: OK');
