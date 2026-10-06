import { ENCHANT_TIERS } from './enchantScroll';
import { getCurse } from './itemCurses';

/**
 * The Warrior's `BrokenSeal` attach/detach rules (`items/BrokenSeal.java`, `items/armor/Armor.java`, tag `v3.3.8`), as pure
 * functions over a small armor view so the live scene, the bag payloads and the headless pin share one implementation.
 *
 * A seal carries at most a glyph and a level (0 or 1: `Armor.upgrade()` feeds a level-0 seal once, and a seal item is
 * itself upgradable once). While attached, `Armor.inscribe()` mirrors the armor's glyph onto the seal, so the seal's glyph
 * IS the armor's glyph here.
 */
export interface SealArmorView {
	level: number;
	glyph: string | null;
	sealed: boolean;
	sealLevel: number;
	cursed: boolean;
	cursedKnown: boolean;
}
export interface SealView { level: number; glyph: string | null }

/** `BrokenSeal.canTransferGlyph()`: Runic Transference rank 2 transfers any glyph, rank 1 only the common/uncommon ones. */
export function sealCanTransferGlyph(runicTransferenceRank: number, glyph: string | null): boolean {
	if (glyph === null) return false;
	if (runicTransferenceRank >= 2) return true;
	if (runicTransferenceRank === 1) return ENCHANT_TIERS.armor.common.includes(glyph) || ENCHANT_TIERS.armor.uncommon.includes(glyph);
	return false;
}

/**
 * `Armor.detachSeal()`: the armor loses the seal's `+1` (`degrade()`) when the seal was upgraded, and the glyph moves onto
 * the seal only when `canTransferGlyph()` (the armor is then `inscribe(null)`); otherwise the seal drops its glyph and the
 * armor keeps its own. Mutates `armor` and returns the detached seal.
 */
export function detachSealFromArmor(armor: SealArmorView, runicTransferenceRank: number): SealView {
	const seal: SealView = { level: armor.sealLevel, glyph: armor.glyph };
	armor.sealed = false;
	armor.sealLevel = 0;
	if (seal.level > 0) armor.level -= 1;
	if (sealCanTransferGlyph(runicTransferenceRank, seal.glyph)) armor.glyph = null;
	else seal.glyph = null;
	return seal;
}

/** `BrokenSeal.affixToArmor()`'s pre-checks, in Java's order: an unknown-curse armor is refused (`unknown_armor`), a cursed
 * armor unless the seal carries a curse glyph (`cursed_armor`), and a glyph clash that Runic Transference could resolve
 * opens the choose window (`choose`); everything else attaches directly. */
export function sealAffixCheck(armor: Pick<SealArmorView, 'glyph' | 'cursed' | 'cursedKnown'>, seal: SealView, runicTransferenceRank: number): 'unknown_armor' | 'cursed_armor' | 'choose' | 'ok' {
	if (!armor.cursedKnown) return 'unknown_armor';
	if (armor.cursed && (seal.glyph === null || !getCurse(seal.glyph))) return 'cursed_armor';
	if (armor.glyph !== null && seal.glyph !== null && sealCanTransferGlyph(runicTransferenceRank, seal.glyph) && armor.glyph !== seal.glyph) return 'choose';
	return 'ok';
}

/** `Armor.affixSeal()`: an upgraded seal adds its `+1` (no upgrade logic, so no affix loss), and the seal's glyph is
 * inscribed. `keepArmorGlyph` is the choose window's first option (`setGlyph(null)` on the seal before attaching). */
export function affixSealToArmor(armor: SealArmorView, seal: SealView, keepArmorGlyph = false): void {
	armor.sealed = true;
	armor.sealLevel = seal.level;
	if (seal.level > 0) armor.level += 1;
	if (seal.glyph !== null && !keepArmorGlyph) armor.glyph = seal.glyph;
}

/** `Armor.upgrade()` line 492: `if (seal != null && seal.level() == 0) seal.upgrade()`, run before the armor's own `+1`. */
export function sealLevelAfterArmorUpgrade(sealed: boolean, sealLevel: number): number {
	return sealed && sealLevel === 0 ? 1 : sealLevel;
}
