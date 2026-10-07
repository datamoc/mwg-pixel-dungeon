import type { GroundItem } from '../combat';
import type { DungeonScene } from '../scenes/dungeonScene';
import { GROUND_ITEM_KEYS, WAND_KEYS, has, t } from '../i18n';
import { MWL_ITEM_EFFECT_VALUES } from '../mwlContent';
import { isTrinketId } from '../simulation/trinkets';
import { SPD_TITLE_COLOR } from '../ui/spdTheme';
import { isClassArmorId } from './catalog';
import { itemDisplayName } from './displayName';
import { getCurse } from './itemCurses';
import { getShopPrice } from './shopPricing';
import { wandTypeFromSource } from './wands';

export function heapContainer(heap: GroundItem): string | undefined {
	if (heap.tomb) return 'items.heap.tomb';
	switch (heap.chest) {
		case 'normal': return 'items.heap.chest';
		case 'locked': return 'items.heap.locked_chest';
		case 'crystal': return 'items.heap.crystal_chest';
		case 'skeleton': return 'items.heap.skeleton';
		case 'remains': return 'items.heap.remains';
	}
	return undefined;
}

function heapItemName(scene: DungeonScene, item: NonNullable<GroundItem['item']>): string {
	const weapon = item.id === 'weaponReward' || item.id === 'startingWeapon';
	const armor = ['armor', 'armorReward', 'clothArmor', 'startingArmor'].includes(item.id) || isClassArmorId(item.id);
	// Item.name/trueName reveal equipment class before identification. Strip
	// inventory-only annotations, then apply Weapon.name()/Armor.name() below.
	const namedItem = weapon || armor ? { ...item, affix: undefined, hardened: false } : item;
	// The ground payload is the queried item, never a same-id bag/worn item.
	const bag = new Proxy(scene.bag, { get(target, key, receiver) {
		if (key === 'find') return (id: string, instanceId?: string) =>
			id === item.id && instanceId === item.instanceId ? namedItem : target.find(id, instanceId);
		return Reflect.get(target, key, receiver);
	} });
	if (item.id === 'wand' && item.sourceClass) {
		const wand = wandTypeFromSource(item.sourceClass);
		if (wand != null) return t(WAND_KEYS[wand]);
	}
	let name = itemDisplayName({ ...scene.itemDisplayContext(), bag, weaponId: '', armorId: '' },
		item.id, weapon || armor || (item.identified ?? false), item.instanceId, 'name');
	if ((weapon || armor) && item.affix) {
		// Weapon.name()/Armor.name() (v3.3.8): positive affixes are visible
		// before identify; a curse's name requires cursedKnown.
		const curse = getCurse(item.affix);
		if (!curse || item.cursedKnown || item.identified) {
			const key = curse?.nameKey ?? `items.${weapon ? 'weapon.enchantments' : 'armor.glyphs'}.${item.affix.toLowerCase()}.name`;
			if (has(key)) name = t(key, { '0': name });
		}
	}
	return name;
}

/**
 * `Item.levelKnown` for a floor payload (tag `v3.3.8`): Java tracks it independently of
 * `cursedKnown`/`isIdentified` - it is what hides an upgrade level in `Item.title()` and picks
 * `stats_known` vs `stats_unknown` in `info()`. The port's payload still carries one
 * `identified` flag, so it doubles as `levelKnown`; always-known Trinket levels are preserved,
 * and partially discovered equipment levels remain a stated gap.
 */
export function heapLevelKnown(item: NonNullable<GroundItem['item']>): boolean {
	return item.identified === true || isTrinketId(item.id);
}

/** Item.title(), Artifact.visiblyUpgraded(), Heap.title() (tag v3.3.8). */
export function heapTitle(scene: DungeonScene, heap: GroundItem): string {
	const container = heapContainer(heap);
	if (container !== undefined) return t(container);
	const item = heap.item;
	if (!item) return t(GROUND_ITEM_KEYS[heap.kind] ?? 'scenes.gamescene.dont_know');
	let name = heapItemName(scene, item);
	const level = heapLevelKnown(item) ? item.level ?? 0 : 0;
	// Artifact.java scales the internal level to a visible +0..+10. The three
	// artifacts without authored level-cap rows use their v3.3.8 class constants.
	const cap = MWL_ITEM_EFFECT_VALUES[`${item.id}.levelCap`]
		?? (item.id === 'hourglass' ? 5 : item.id === 'cloak' || item.id === 'holyTome' ? 10 : undefined);
	const visibleLevel = cap === undefined ? level : Math.floor(level * 10 / cap + 0.5);
	if (visibleLevel !== 0) name += ` ${visibleLevel > 0 ? '+' : ''}${visibleLevel}`;
	if (item.quantity > 1) name += ` x${item.quantity}`;
	if (heap.forSale && scene.groundItems.filter(entry => entry.x === heap.x && entry.y === heap.y).length === 1) {
		name = t('items.heap.for_sale', { '0': getShopPrice(item.id, scene.depth, item.quantity, item.identified ?? false, item), '1': name });
	}
	return name;
}

/** WndInfoItem.fillFields: container and FOR_SALE titles stay gold. */
export function heapTitleColor(heap: GroundItem): number {
	if (heap.forSale || heapContainer(heap) !== undefined || !heap.item || !heapLevelKnown(heap.item)) return SPD_TITLE_COLOR;
	const level = heap.item.level ?? 0;
	return level > 0 ? 0x44ff44 : level < 0 ? 0xff4444 : SPD_TITLE_COLOR;
}
