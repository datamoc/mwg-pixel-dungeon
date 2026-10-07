// Pins the R125 Look body: the identity-branched `unknown_desc` paragraphs and the
// `levelKnown`-gated stats paragraph the item window now renders (Java `WndInfoItem.fillFields`
// -> `heap.info()` -> `Item.info()`/`Potion.desc()`/`MeleeWeapon.info()`/... tag `v3.3.8`).
// Run through `npm run test:items`.
import { readFileSync } from 'node:fs';
import { languageByCode, setLanguage, t } from '../src/i18n';
import { itemDescription, itemStatsLine, unknownDescKey } from '../src/items/displayName';
import { POTION_TO_EXOTIC, SCROLL_TO_EXOTIC } from '../src/items/alchemy';
import { weaponCombat } from '../src/items/catalog';
import { armorSTRReq, weaponSTRReq } from '../src/items/strReq';

setLanguage(languageByCode('en')!);

let failed = 0;
const check = (name: string, ok: boolean): void => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; };

//The three families Java branches on, and only those.
check('unknown_desc families: potion, exotic potion, scroll, exotic scroll, ring - nothing else',
	unknownDescKey('potionHealing') === 'items.potions.potion.unknown_desc'
	&& unknownDescKey(Object.values(POTION_TO_EXOTIC)[0]!) === 'items.potions.exotic.exoticpotion.unknown_desc'
	&& unknownDescKey('scrollIdentify') === 'items.scrolls.scroll.unknown_desc'
	&& unknownDescKey(Object.values(SCROLL_TO_EXOTIC)[0]!) === 'items.scrolls.exotic.exoticscroll.unknown_desc'
	&& unknownDescKey('ring_strength') === 'items.rings.ring.unknown_desc'
	&& unknownDescKey('weaponReward') === undefined && unknownDescKey('wand') === undefined
	&& unknownDescKey('seed') === undefined);

const unknownPotion = itemDescription('potionHealing', undefined, { known: false });
check('an unidentified potion reads its family unknown_desc, not its class desc',
	unknownPotion === t('items.potions.potion.unknown_desc')
	&& itemDescription('potionHealing', undefined, { known: true }) !== unknownPotion);
check('an unidentified ring reads the ring unknown_desc',
	itemDescription('ring_strength', undefined, { known: false }) === t('items.rings.ring.unknown_desc')
	&& itemDescription('ring_strength', undefined, { known: true }) !== t('items.rings.ring.unknown_desc'));
check('families outside the three never swap their body (Item.desc() does not branch)',
	itemDescription('weaponReward', 'shortsword', { known: false }) === itemDescription('weaponReward', 'shortsword', { known: true }));

//`MeleeWeapon.info()`: levelKnown picks stats_known (level-applied) vs stats_unknown (level 0).
const knownWeapon = itemStatsLine('weaponReward', { sourceClass: 'shortsword', tier: 1, level: 3, levelKnown: true })!;
const unknownWeapon = itemStatsLine('weaponReward', { sourceClass: 'shortsword', tier: 1, level: 3, levelKnown: false })!;
const lvl0 = weaponCombat('shortsword', 1, 0);
const lvl3 = weaponCombat('shortsword', 1, 3);
check('an unidentified weapon quotes base (level 0) damage and STR over stats_unknown',
	unknownWeapon === t('items.weapon.melee.meleeweapon.stats_unknown', { '0': 1, '1': lvl0.min, '2': lvl0.max, '3': weaponSTRReq(1, 0) })
	&& unknownWeapon !== knownWeapon
	&& knownWeapon === t('items.weapon.melee.meleeweapon.stats_known', { '0': 1, '1': lvl3.min, '2': lvl3.max, '3': weaponSTRReq(1, 3) }));
//The unknown branch carries only probably_too_heavy - Java adds no excess_str there.
check('the unknown weapon keeps probably_too_heavy alone; the known one keeps too_heavy/excess_str',
	itemStatsLine('weaponReward', { sourceClass: 'shortsword', tier: 1, level: 0, heroStr: 5, levelKnown: false })!
		.endsWith(t('items.weapon.melee.meleeweapon.probably_too_heavy'))
	&& itemStatsLine('weaponReward', { sourceClass: 'shortsword', tier: 1, level: 0, heroStr: 20, levelKnown: true })!
		.endsWith(t('items.weapon.weapon.excess_str', { '0': 20 - weaponSTRReq(1, 0) }))
	&& !itemStatsLine('weaponReward', { sourceClass: 'shortsword', tier: 1, level: 0, heroStr: 20, levelKnown: false })!
		.includes(t('items.weapon.weapon.excess_str', { '0': 20 - weaponSTRReq(1, 0) })));

//`Armor.info()`: avg_absorb quotes DRMin(0)/DRMax(0)/STRReq(0) - the port's DR pair at level 0.
check('an unidentified armor quotes DR 0..tier*2 over avg_absorb',
	itemStatsLine('armor', { tier: 2, level: 4, heroStr: 13, levelKnown: false })
		=== t('items.armor.armor.avg_absorb', { '0': 2, '1': 0, '2': 4, '3': armorSTRReq(2, 0) }));

//The Look window itself: no more blank bodies, both gates threaded through.
const look = readFileSync('src/ui/cellObjects.ts', 'utf8');
check('the Look heap branch describes every heap and threads known + levelKnown',
	/item\.identified \|\| potionKindKnown\(/.test(look) === false
	&& /known \|\| unknownDescKey/.test(look) === false
	&& /itemDescription\(item\.id, item\.sourceClass, \{[^}]*known \}\)/.test(look)
	&& /levelKnown: heapLevelKnown\(item\)/.test(look)
	&& /ctx\.ringTypesKnown\.has\(item\.id\)/.test(look));
check('test:items runs this verifier', /verifyLookInfo/.test(readFileSync('package.json', 'utf8')));

if (failed > 0) { console.log(`verifyLookInfo: ${failed} FAILED`); process.exit(1); }
console.log('verifyLookInfo: OK');
