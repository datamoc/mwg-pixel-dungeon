// Pins the BrokenSeal attach/detach rules (items/BrokenSeal.java, items/armor/Armor.java, tag v3.3.8): Runic Transference's
// glyph transfer, the seal's +1 level, the affix pre-checks and Armor.upgrade()'s level-0 seal feed. Run through `npm run test:seal`.
import { affixSealToArmor, detachSealFromArmor, sealAffixCheck, sealCanTransferGlyph, sealLevelAfterArmorUpgrade, type SealArmorView } from '../src/items/brokenSeal';

let failed = 0;
const check = (name: string, ok: boolean): void => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; };
const armor = (over: Partial<SealArmorView> = {}): SealArmorView => ({ level: 2, glyph: null, sealed: true, sealLevel: 0, cursed: false, cursedKnown: true, ...over });

//canTransferGlyph(): rank 2 any glyph, rank 1 only the common/uncommon pools, rank 0 never, no glyph never.
check('no glyph never transfers', !sealCanTransferGlyph(2, null));
check('rank 0 never transfers', !sealCanTransferGlyph(0, 'obfuscation'));
check('rank 1 transfers common and uncommon glyphs only', sealCanTransferGlyph(1, 'swiftness') && sealCanTransferGlyph(1, 'camouflage') && !sealCanTransferGlyph(1, 'thorns') && !sealCanTransferGlyph(1, 'bulk'));
check('rank 2 transfers rare and curse glyphs', sealCanTransferGlyph(2, 'thorns') && sealCanTransferGlyph(2, 'bulk'));

//detachSeal(): glyph moves to the seal only when transferable, else the seal drops it and the armor keeps its own.
{
	const a = armor({ glyph: 'swiftness' });
	const seal = detachSealFromArmor(a, 1);
	check('detach with transfer: seal carries the glyph, armor loses it', seal.glyph === 'swiftness' && a.glyph === null && !a.sealed);
}
{
	const a = armor({ glyph: 'thorns' });
	const seal = detachSealFromArmor(a, 1);
	check('detach without transfer: seal glyph dropped, armor keeps its glyph', seal.glyph === null && a.glyph === 'thorns');
}
{
	const a = armor({ level: 3, sealLevel: 1 });
	const seal = detachSealFromArmor(a, 0);
	check('detaching an upgraded seal degrades the armor and keeps the seal level', a.level === 2 && seal.level === 1 && a.sealLevel === 0);
}

//affixSeal(): an upgraded seal adds +1 to the armor and its glyph is inscribed.
{
	const a = armor({ sealed: false, level: 1, glyph: 'stone' });
	affixSealToArmor(a, { level: 1, glyph: 'swiftness' });
	check('affix: +1 level, seal glyph replaces the armor glyph, level recorded', a.level === 2 && a.glyph === 'swiftness' && a.sealed && a.sealLevel === 1);
	const b = armor({ sealed: false, level: 1, glyph: 'stone' });
	affixSealToArmor(b, { level: 0, glyph: 'swiftness' }, true);
	check('affix with the armor glyph kept (choose window option 1): no inscribe', b.glyph === 'stone' && b.level === 1);
}

//affixToArmor() pre-checks, in Java order.
check('unknown curse state refuses first', sealAffixCheck({ glyph: null, cursed: true, cursedKnown: false }, { level: 0, glyph: null }, 0) === 'unknown_armor');
check('cursed armor refuses unless the seal carries a curse glyph', sealAffixCheck({ glyph: null, cursed: true, cursedKnown: true }, { level: 0, glyph: null }, 0) === 'cursed_armor'
	&& sealAffixCheck({ glyph: null, cursed: true, cursedKnown: true }, { level: 0, glyph: 'bulk' }, 0) === 'ok');
check('a glyph clash opens the choose window only when the seal glyph can transfer', sealAffixCheck({ glyph: 'stone', cursed: false, cursedKnown: true }, { level: 0, glyph: 'swiftness' }, 1) === 'choose'
	&& sealAffixCheck({ glyph: 'stone', cursed: false, cursedKnown: true }, { level: 0, glyph: 'swiftness' }, 0) === 'ok'
	&& sealAffixCheck({ glyph: 'swiftness', cursed: false, cursedKnown: true }, { level: 0, glyph: 'swiftness' }, 2) === 'ok');

//Armor.upgrade(): a level-0 seal goes to 1, only while attached.
check('upgrading sealed armor feeds a level-0 seal once', sealLevelAfterArmorUpgrade(true, 0) === 1 && sealLevelAfterArmorUpgrade(true, 1) === 1 && sealLevelAfterArmorUpgrade(false, 0) === 0);

if (failed > 0) { console.log(`verifyBrokenSeal: ${failed} FAILED`); process.exit(1); }
console.log('verifyBrokenSeal: OK');
