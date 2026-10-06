import type { DungeonScene } from '../scenes/dungeonScene';
import { STARTING_WEAPON_CLASS } from '../items/catalog';
import { itemDescription } from '../items/displayName';
import { sealMaxShield } from '../simulation/sealShield';
import { t } from '../i18n';
import { itemStatsBlock } from './itemInfoText';

type StatsItem = Parameters<typeof itemStatsBlock>[1];

/**
 * `Item.info()` for a bag row or a worn slot in the inventory window (v3.3.8): the description, then the
 * `MeleeWeapon.info()` / `Armor.info()` / `MissileWeapon.info()` stats sentence with the worn slot's augment note,
 * and for the worn sealed armor the `seal_attached` paragraph (`Armor.info()` prints it last).
 * Before this the window printed the description alone; the sentence only reached floor and shop info.
 */
export function inventoryItemInfo(scene: DungeonScene, id: string, instanceId: string | undefined, equipped?: 'weapon'): string | undefined {
	const bagItem = scene.bag.items.find((entry) => entry.id === id && entry.instanceId === instanceId) as
		(typeof scene.bag.items[number] & { sourceClass?: string; potionAttrib?: string; tier?: number }) | undefined;
	//The worn cloth armor also keeps a hidden duplicate in the bag (scene start), so the slot key alone decides.
	const armorIsWorn = id === scene.armorId && instanceId === scene.armorInstanceId;
	const base = equipped === 'weapon' ? undefined
		: itemDescription(id, bagItem?.sourceClass ?? (armorIsWorn ? scene.armorSourceClass : undefined),
			{ warden: scene.subclass() === 'warden', potionAttrib: bagItem?.potionAttrib });
	let item: StatsItem | undefined;
	if (equipped === 'weapon') {
		const startClass = STARTING_WEAPON_CLASS[scene.heroClass];
		item = { id: 'weaponReward', identified: true, level: scene.weaponLevel, tier: scene.weaponTier,
			sourceClass: scene.weaponSourceClass === undefined || scene.weaponSourceClass === 'startingWeapon' ? startClass : scene.weaponSourceClass } as StatsItem;
	} else if (armorIsWorn) {
		item = { id, identified: true, level: scene.armorLevel, tier: scene.armorTier, sourceClass: scene.armorSourceClass } as StatsItem;
	} else if (bagItem && (bagItem.tier !== undefined || id.startsWith('missile_'))) {
		item = bagItem as unknown as StatsItem;
	}
	let body = base ?? '';
	if (item) {
		body += itemStatsBlock(scene, item, {
			weaponAugment: equipped === 'weapon' ? scene.weaponAugment : null,
			armorAugment: armorIsWorn ? scene.armorAugment : null,
		});
		if (armorIsWorn && scene.armorSealed) {
			body += `\n\n${t('items.armor.armor.seal_attached', { '0': sealMaxShield(scene.armorTier, scene.talentRank('iron_will')) })}`;
		}
	}
	return body === '' ? undefined : body;
}
