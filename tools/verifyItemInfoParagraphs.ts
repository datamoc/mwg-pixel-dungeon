// Pins the Item.info() paragraphs of items/itemInfoParagraphs.ts (tag v3.3.8): ring statsInfo for all twelve rings, RingOfForce's
// tier/min/max and Duelist paragraph, Wand.statsDesc per class, the enchantment/glyph and curse lines, Artifact.info's curse
// lines and SpiritBow.min()/max(). Run through `npm run test:pins`.
import {
	artifactCurseParagraph, gearAffixParagraph, gearCurseParagraph, ringOfForceAbilityParagraph, ringOfForceTier, ringStatsInfo,
	spiritBowInfoTail, spiritBowRange, wandInfoTail, wandStatsDesc,
} from '../src/items/itemInfoParagraphs';
import { LANGUAGES, setLanguage } from '../src/i18n';
setLanguage(LANGUAGES[0]);

let failed = 0;
const check = (name: string, ok: boolean): void => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; };
const ring = (suffix: string, level: number, over: { cursed?: boolean; identified?: boolean } = {}) => ({ suffix, level, cursed: over.cursed ?? false, identified: over.identified ?? true });

//Ring.statsInfo(): percent = 100 * (base^solo - 1), solo = level + 1 (uncursed) or min(0, level - 2) (cursed).
check('accuracy +0 -> 30%, +2 -> 119.7%', ringStatsInfo(ring('accuracy', 0), 12).includes('30%') && ringStatsInfo(ring('accuracy', 2), 12).includes('119.7%'));
check('elements +1 -> 31.94% resistance (1 - 0.825^2)', ringStatsInfo(ring('elements', 1), 12).includes('31.94%'));
check('tenacity +0 -> 15% (1 - 0.85)', ringStatsInfo(ring('tenacity', 0), 12).includes('15%'));
check('furor +0 -> 9.05% (1.09051 - 1)', ringStatsInfo(ring('furor', 0), 12).includes('9.05%'));
check('a cursed +0 ring is min(0, -2) = -2: haste 1.175^-2 - 1 = -27.57%', ringStatsInfo(ring('haste', 0, { cursed: true }), 12).includes('-27.57%'));
check('might and sharpshooting also print the bonus level', ringStatsInfo(ring('might', 2), 12).includes('3') && ringStatsInfo(ring('sharpshooting', 0), 12).includes('1'));
check('unidentified ring: typical_stats (17.5% for arcana, 3.5 for might with level 1)', ringStatsInfo(ring('arcana', 4, { identified: false }), 12).includes('17.5%')
	&& ringStatsInfo(ring('might', 4, { identified: false }), 12).includes('3.5'));
for (const suffix of ['accuracy', 'arcana', 'elements', 'energy', 'evasion', 'force', 'furor', 'haste', 'might', 'sharpshooting', 'tenacity', 'wealth']) {
	check(`${suffix}: both statsInfo forms exist`, ringStatsInfo(ring(suffix, 0), 12) !== '' && ringStatsInfo(ring(suffix, 0, { identified: false }), 12) !== '');
}

//RingOfForce: tier = max(1, (str - 8) / 2), each point past tier 5 counts half; min = round(tier + lvl), max = round(5 (tier + 1) + lvl (tier + 1)).
check('force tier: str 12 -> 2, str 10 -> 1, str 20 -> 5 + 1/2... (str 20: (20-8)/2 = 6 -> 5.5)', ringOfForceTier(12) === 2 && ringOfForceTier(10) === 1 && ringOfForceTier(8) === 1 && ringOfForceTier(20) === 5.5);
check('force identified +0 at STR 12 -> 3-18 damage, +1 bonus', /3-18/.test(ringStatsInfo(ring('force', 0), 12)) && ringStatsInfo(ring('force', 0), 12).includes('_1._'));
check('force Duelist paragraph only for the Duelist and an identified or worn ring', ringOfForceAbilityParagraph(ring('force', 0), 12, 'warrior', true) === ''
	&& ringOfForceAbilityParagraph(ring('force', 0, { identified: false }), 12, 'duelist', false) === ''
	&& ringOfForceAbilityParagraph(ring('force', 0), 12, 'duelist', false).includes('9-24'));

//Wand.statsDesc(): damage wands min()/max() at level (0 while unidentified).
check('magic missile level 0 prints 2-8, unidentified level 3 still prints 2-8', wandStatsDesc({ type: 'magicMissile', level: 0, known: true, heroMaxHp: 20 }).includes('2-8')
	&& wandStatsDesc({ type: 'magicMissile', level: 3, known: false, heroMaxHp: 20 }).includes('2-8'));
check('fireblast level 2 consumes 1 charge and deals 3-6', wandStatsDesc({ type: 'fireblast', level: 2, known: true, heroMaxHp: 20 }).includes('1 charges') && wandStatsDesc({ type: 'fireblast', level: 2, known: true, heroMaxHp: 20 }).includes('3-6'));
check('corrosion starts at 2 + level, warding shows 2 + level', wandStatsDesc({ type: 'corrosion', level: 3, known: true, heroMaxHp: 20 }).includes('5')
	&& wandStatsDesc({ type: 'warding', level: 0, known: false, heroMaxHp: 20 }).includes('2'));
check('transfusion self damage is round(5% max HP)', wandStatsDesc({ type: 'transfusion', level: 0, known: true, heroMaxHp: 60 }).includes('3 of the user'));
check('wand tail: cursed line only when known, not_cursed only when unidentified and curse state known', wandInfoTail({ type: 'frost', level: 0, known: false, heroMaxHp: 20 }, { cursed: true, cursedKnown: true }, false).includes('cursed')
	&& wandInfoTail({ type: 'frost', level: 0, known: false, heroMaxHp: 20 }, { cursedKnown: true, identified: false }, false).includes('free of malevolent')
	&& !wandInfoTail({ type: 'frost', level: 0, known: false, heroMaxHp: 20 }, { cursed: true }, false).includes('cursed'));

//Weapon.info()/Armor.info(): the affix is shown unless it is a still-unknown curse; hardening prints either way.
check('good enchant shows, unknown curse hides', gearAffixParagraph('weapon', { affix: 'blazing' }).includes('blazing') && gearAffixParagraph('weapon', { affix: 'annoying' }) === ''
	&& gearAffixParagraph('weapon', { affix: 'annoying', cursedKnown: true }).includes('annoying'));
check('hardened: with the enchant it appends enchant_hardened, alone it prints hardened_no_enchant / hardened_no_glyph', gearAffixParagraph('weapon', { affix: 'blazing', hardened: true }).includes('hardened')
	&& gearAffixParagraph('armor', { hardened: true }).includes('hardened') && gearAffixParagraph('armor', { affix: 'swiftness' }).includes('swiftness'));
check('curse lines: cursed_worn, cursed (known), weak_cursed (curse affix) and not_cursed', gearCurseParagraph('armor', { cursed: true }, true).includes('powerless')
	&& gearCurseParagraph('weapon', { cursed: true, cursedKnown: true }).includes('malevolent')
	&& gearCurseParagraph('weapon', { affix: 'annoying', cursedKnown: true }).includes('Despite')
	&& gearCurseParagraph('weapon', { cursedKnown: true }).includes('free of')
	&& gearCurseParagraph('weapon', { cursedKnown: true, identified: true }) === '');
check('artifact curse lines apply to a carried artifact only', artifactCurseParagraph({ cursed: true, cursedKnown: true }).includes('malevolent')
	&& artifactCurseParagraph({ cursedKnown: true }).includes('free of') && artifactCurseParagraph({ cursed: true, cursedKnown: true }, true) === '');

//SpiritBow.min()/max(): 1 + lvl/5 + sharpshooting, 6 + lvl/2.5 + 2 x sharpshooting.
check('spirit bow range: level 10 -> 3-10, +1 sharpshooting -> 4-12, curse infusion adds 1 + lvl/30 and 1 + lvl/15',
	spiritBowRange({ heroLevel: 10, sharpshooting: 0, curseInfusionBonus: false }).join('-') === '3-10'
	&& spiritBowRange({ heroLevel: 10, sharpshooting: 1, curseInfusionBonus: false }).join('-') === '4-12'
	&& spiritBowRange({ heroLevel: 10, sharpshooting: 0, curseInfusionBonus: true }).join('-') === '4-11');
check('spirit bow info: speed augment scales by 0.7 and appends faster, then the closing distance paragraph', spiritBowInfoTail({ heroLevel: 10, sharpshooting: 0, curseInfusionBonus: false, augment: 'speed', heroStr: 10 }).includes('2-7')
	&& spiritBowInfoTail({ heroLevel: 10, sharpshooting: 0, curseInfusionBonus: false, augment: 'none', heroStr: 12 }).includes('excess'));

if (failed > 0) { console.log(`verifyItemInfoParagraphs: ${failed} FAILED`); process.exit(1); }
console.log('verifyItemInfoParagraphs: OK');
