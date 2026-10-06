import type { GroundItem } from '../combat';
import type { DungeonScene } from '../scenes/dungeonScene';
import { t } from '../i18n';
import { isChallengeEnabled } from '../challenges';
import { itemDescription, itemStatsLine } from '../items/displayName';
import { potionKindKnown } from '../items/potionKnow';
import { potionRegularCounterpart } from '../items/alchemy';
import { weaponCombat } from '../items/catalog';
import { armorSTRReq, weaponSTRReq } from '../items/strReq';
import { ITEM_DEGRADED_COLOR, ITEM_UPGRADED_COLOR, WINDOW_TITLE_COLOR } from './titledInfoWindow';

type HeapItem = NonNullable<GroundItem['item']>;

/** `WndInfoItem.fillFields(Item)` (v3.3.8): UPGRADED when `levelKnown && level > 0`, DEGRADED when `levelKnown && level < 0`. */
export function itemTitleColor(item: HeapItem | undefined): number {
	if (!item || !item.identified || item.level === undefined) return WINDOW_TITLE_COLOR;
	return item.level > 0 ? ITEM_UPGRADED_COLOR : item.level < 0 ? ITEM_DEGRADED_COLOR : WINDOW_TITLE_COLOR;
}

/**
 * `Item.info()` (v3.3.8) for the object the cell chooser inspects. The identified/known branch is the description plus the
 * class stats line; the unknown branches are the ones Java's classes override:
 * `Potion.info()`/`Scroll.info()` -> `unknown_desc` until the class is known (`ExoticPotion`/`ExoticScroll` have their
 * own `unknown_desc`); `Ring.info()` -> `unknown_desc` while the type is unknown, plus the `curse_known` / `not_cursed`
 * paragraph from `cursedKnown`; `MeleeWeapon`/`Armor` -> the typical `stats_unknown` / `avg_absorb` sentence at level 0
 * with `probably_too_heavy`, plus the same curse paragraphs. A level is never read from an unidentified item.
 */
export function itemInfoBody(scene: DungeonScene, item: HeapItem): string {
	const ctx = scene.itemDisplayContext();
	const id = item.id;
	const potion = id.startsWith('potion');
	const scroll = id.startsWith('scroll');
	if (potion || scroll) {
		const known = potion ? item.identified || potionKindKnown(ctx.potionKindsKnown, id) : item.identified;
		if (!known) {
			const exotic = potion ? potionRegularCounterpart(id) !== undefined : false;
			return t(potion ? (exotic ? 'items.potions.exotic.exoticpotion.unknown_desc' : 'items.potions.potion.unknown_desc')
				: 'items.scrolls.scroll.unknown_desc');
		}
	}
	const cursedParagraph = (kind: 'weapon' | 'armor' | 'ring'): string => {
		const prefix = kind === 'weapon' ? 'items.weapon.weapon' : kind === 'armor' ? 'items.armor.armor' : 'items.rings.ring';
		if (item.cursed && item.cursedKnown) return `\n\n${t(`${prefix}.${kind === 'ring' ? 'curse_known' : 'cursed'}`)}`;
		if (!item.identified && item.cursedKnown) return `\n\n${t(`${prefix}.not_cursed`)}`;
		return '';
	};
	if (id.startsWith('ring_')) {
		const typeKnown = item.identified || ctx.ringTypesKnown.has(id);
		const known = typeKnown ? itemDescription(id, item.sourceClass) : undefined;
		return (known ?? t('items.rings.ring.unknown_desc')) + cursedParagraph('ring');
	}
	const body = itemDescription(id, item.sourceClass, { warden: scene.subclass() === 'warden', level: item.level, heroMaxHp: scene.hero.maxHp }) ?? '';
	return body + itemStatsBlock(scene, item, { cursedParagraph });
}

/**
 * The paragraphs `MeleeWeapon.info()` / `Armor.info()` add below the description (v3.3.8): the known `stats_known` /
 * `curr_absorb` sentence (with the `too_heavy` / `excess_str` suffix and the `faster` / `stronger` or `evasion` /
 * `defense` augment note) or, for an unidentified piece, the typical `stats_unknown` / `avg_absorb` sentence at level 0.
 * Returns the text with its leading blank line, or '' when the item has none. The inventory window and the cell chooser
 * share it; `opts` carries the worn slot's augment (the port keeps augments scene-wide, so a carried piece has none).
 */
export function itemStatsBlock(scene: DungeonScene, item: HeapItem, opts: {
	weaponAugment?: 'speed' | 'damage' | 'none' | null; armorAugment?: 'evasion' | 'defense' | 'none' | null;
	cursedParagraph?: (kind: 'weapon' | 'armor' | 'ring') => string;
} = {}): string {
	const id = item.id;
	const cursedParagraph = opts.cursedParagraph ?? (() => '');
	if (item.identified) {
		const stats = itemStatsLine(id, { ...item, heroStr: scene.heroStr, weaponAugment: opts.weaponAugment, armorAugment: opts.armorAugment, noArmor: isChallengeEnabled('no_armor') });
		return stats ? `\n\n${stats}` : '';
	}
	let body = '';
	const tier = item.tier ?? 1;
	if (id === 'weaponReward' || id === 'startingWeapon') {
		const { min, max } = weaponCombat(item.sourceClass ?? '', tier, 0);
		const req = weaponSTRReq(tier, 0);
		body += `\n\n${t('items.weapon.melee.meleeweapon.stats_unknown', { '0': tier, '1': min, '2': max, '3': req })}`;
		if (req > scene.heroStr) body += ` ${t('items.weapon.melee.meleeweapon.probably_too_heavy')}`;
		return body + cursedParagraph('weapon');
	}
	if (id === 'armorReward' || id === 'armor') {
		const req = armorSTRReq(tier, 0);
		body += `\n\n${t('items.armor.armor.avg_absorb', { '0': tier, '1': 0, '2': tier * 2, '3': req })}`;
		if (req > scene.heroStr) body += ` ${t('items.armor.armor.probably_too_heavy')}`;
		return body + cursedParagraph('armor');
	}
	return body;
}
