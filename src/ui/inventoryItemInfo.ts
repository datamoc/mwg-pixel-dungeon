import type { DungeonScene } from '../scenes/dungeonScene';
import { STARTING_WEAPON_CLASS } from '../items/catalog';
import { itemDescription } from '../items/displayName';
import { gearAffixParagraph, gearCurseParagraph, magesStaffInfoTail, spiritBowInfoTail } from '../items/itemInfoParagraphs';
import { getCurse } from '../items/itemCurses';
import { ringSharpshootingBonus } from '../items/ringModifiers';
import { WAND_KEYS } from '../i18n/spdKeys';
import { sealMaxShield } from '../simulation/sealShield';
import { t } from '../i18n';
import { itemInfoBody, itemStatsBlock, ringInfoBody } from './itemInfoText';

type StatsItem = Parameters<typeof itemStatsBlock>[1];

/**
 * `Item.info()` for a bag row or a worn slot in the inventory window (v3.3.8). A carried item reads exactly like the item the
 * cell chooser inspects (`itemInfoBody`: description, the stats sentence, enchantment/glyph and curse lines, wand and ring
 * paragraphs, unknown-class text for an unidentified flask or scroll). The worn slots add what only a worn item shows: the
 * augment note, `cursed_worn`, the sealed armor's `seal_attached`, the worn ring's `cursed_worn`, the Mage's imbued wand
 * (`MagesStaff.info()`) and the Huntress's bow (`SpiritBow.info()`).
 */
export function inventoryItemInfo(scene: DungeonScene, id: string, instanceId: string | undefined, equipped?: 'weapon'): string | undefined {
	const bagItem = scene.bag.items.find((entry) => entry.id === id && entry.instanceId === instanceId) as
		(typeof scene.bag.items[number] & { sourceClass?: string; potionAttrib?: string; tier?: number }) | undefined;
	//The worn cloth armor also keeps a hidden duplicate in the bag (scene start), so the slot key alone decides.
	const armorIsWorn = equipped !== 'weapon' && id === scene.armorId && instanceId === scene.armorInstanceId;
	const ringIsWorn = equipped !== 'weapon' && id.startsWith('ring_') && scene.equippedRing !== null && id === scene.equippedRing.id && instanceId === scene.equippedRing.instanceId;
	if (ringIsWorn) {
		const ring = scene.equippedRing!;
		return ringInfoBody(scene, { id, quantity: 1, identified: ring.identified, level: ring.level, cursed: ring.cursed, cursedKnown: true } as StatsItem, true) || undefined;
	}
	if (equipped === undefined && !armorIsWorn) {
		if (id === 'spiritBow') {
			const bow = itemDescription(id, bagItem?.sourceClass, {}) ?? '';
			return bow + spiritBowInfoTail({
				heroLevel: scene.progression.level, sharpshooting: ringSharpshootingBonus(scene.effectiveRing(), scene.hero.magicImmune, scene.trinitySpiritRing()),
				curseInfusionBonus: false, augment: scene.bowAugment, heroStr: scene.heroStr,
			});
		}
		if (bagItem) return itemInfoBody(scene, bagItem as unknown as StatsItem) || undefined;
		return itemDescription(id, undefined, { warden: scene.subclass() === 'warden' }) || undefined;
	}
	let body = equipped === 'weapon' ? '' : itemDescription(id, armorIsWorn ? scene.armorSourceClass : bagItem?.sourceClass, { warden: scene.subclass() === 'warden', potionAttrib: bagItem?.potionAttrib }) ?? '';
	if (equipped === 'weapon') {
		const startClass = STARTING_WEAPON_CLASS[scene.heroClass];
		const sourceClass = scene.weaponSourceClass === undefined || scene.weaponSourceClass === 'startingWeapon' ? startClass : scene.weaponSourceClass;
		const item = { id: 'weaponReward', identified: true, level: scene.weaponLevel, tier: scene.weaponTier, sourceClass } as StatsItem;
		//`Weapon.info()` worn: stats (augment-adjusted), enchantment, `cursed_worn`; a Mage's staff then names its imbued wand.
		const view = { affix: scene.weaponAffix, hardened: scene.weaponHardened, cursed: scene.weaponCursed, cursedKnown: true, identified: true };
		body += itemStatsBlock(scene, item, { weaponAugment: scene.weaponAugment }) + gearAffixParagraph('weapon', view) + gearCurseParagraph('weapon', view, true);
		if (scene.heroClass === 'mage' && (sourceClass ?? '').toLowerCase() === 'magesstaff') {
			const cursedStaff = scene.weaponCursed || (scene.weaponAffix !== null && getCurse(scene.weaponAffix) !== undefined);
			body += magesStaffInfoTail({ type: scene.wandType, level: scene.weaponLevel, known: true, heroMaxHp: scene.hero.maxHp, heroLevel: scene.progression.level, chargesUsed: scene.regrowthTotalChargesUsed },
				t(WAND_KEYS[scene.wandType] ?? WAND_KEYS.magicMissile!), cursedStaff, scene.subclass() === 'battlemage');
		}
	} else {
		const item = { id, identified: true, level: scene.armorLevel, tier: scene.armorTier, sourceClass: scene.armorSourceClass } as StatsItem;
		const view = { affix: scene.armorGlyph, hardened: scene.armorHardened, cursed: scene.armorCursed, cursedKnown: true, identified: true };
		body += itemStatsBlock(scene, item, { armorAugment: scene.armorAugment }) + gearAffixParagraph('armor', view) + gearCurseParagraph('armor', view, true);
		if (scene.armorSealed) body += `\n\n${t('items.armor.armor.seal_attached', { '0': sealMaxShield(scene.armorTier, scene.talentRank('iron_will')) })}`;
	}
	return body === '' ? undefined : body;
}
