// Pins `armorAugmentedRange` (Armor.DRMin/DRMax with Augment.defenseFactor, tag v3.3.8) and the Armor.info() `curr_absorb` line that prints it. Run through `npm run test:pins`.
import { armorAugmentedRange } from '../src/items/catalog';
import { itemStatsLine } from '../src/items/displayName';
import { LANGUAGES, setLanguage } from '../src/i18n';
setLanguage(LANGUAGES[0]);

let failed = 0;
const check = (name: string, ok: boolean): void => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; };
const eq = (a: number[], b: number[]): boolean => a[0] === b[0] && a[1] === b[1];

check('no augment keeps the plain [lvl, tier*(2+lvl)] range', eq(armorAugmentedRange(3, 2, 'none'), [2, 12]) && eq(armorAugmentedRange(3, 2, null), [2, 12]));
check('DEFENSE adds round(2+lvl) to the ceiling', eq(armorAugmentedRange(3, 2, 'defense'), [2, 16]));
check('EVASION subtracts it', eq(armorAugmentedRange(3, 2, 'evasion'), [2, 8]));
check('a ceiling below the level collapses to ((lvl-max)+1)/2 and min = lvl-max when lvl >= max', eq(armorAugmentedRange(1, 10, 'evasion'), [5, 5]));
check('NO_ARMOR is [0, 1+tier+lvl+defenseFactor]', eq(armorAugmentedRange(3, 2, 'defense', true), [0, 10]) && eq(armorAugmentedRange(3, 2, 'evasion', true), [0, 2]));
const line = (augment: 'defense' | 'evasion' | 'none'): string => itemStatsLine('armor', { tier: 3, level: 2, armorAugment: augment }) ?? '';
check('the info line prints the augmented range', /\b16\b/.test(line('defense')) && /\b8\b/.test(line('evasion')) && /\b12\b/.test(line('none')));

if (failed > 0) { console.log(`verifyArmorAugmentInfo: ${failed} FAILED`); process.exit(1); }
console.log('verifyArmorAugmentInfo: OK');
