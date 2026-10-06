import type { GroundItem } from '../combat';
import type { DungeonScene } from '../scenes/dungeonScene';
import { has, t } from '../i18n';
import { WAND_KEYS } from '../i18n/spdKeys';
import { isChallengeEnabled } from '../challenges';
import { getArtifact } from '../items/artifacts';
import { wandTypeFromSource } from '../items/wands';
import { artifactCurseParagraph, gearAffixParagraph, gearCurseParagraph, ringOfForceAbilityParagraph, ringStatsInfo, wandInfoTail } from '../items/itemInfoParagraphs';
import { itemDescription, itemStatsLine } from '../items/displayName';
import { potionKindKnown } from '../items/potionKnow';
import { potionRegularCounterpart } from '../items/alchemy';
import { weaponCombat } from '../items/catalog';
import { armorSTRReq, weaponSTRReq } from '../items/strReq';
import { ITEM_DEGRADED_COLOR, ITEM_UPGRADED_COLOR, WINDOW_TITLE_COLOR } from './titledInfoWindow';

type HeapItem = NonNullable<GroundItem['item']>;

/** `Wand.info()`'s first paragraph is the wand class's own `desc`: the `ITEM_KEYS` catalogue has no per-class entry for a heap wand
 * (the port's id is the generic `wand`), so it is read from the class's name key with `.name` swapped for `.desc`. */
function wandDescription(id: string, sourceClass: string | undefined): string {
	if (id !== 'wand') return '';
	const type = wandTypeFromSource(sourceClass);
	const nameKey = type ? WAND_KEYS[type] : undefined;
	const key = nameKey?.endsWith('.name') ? `${nameKey.slice(0, -'.name'.length)}.desc` : undefined;
	return key && has(key) ? t(key) : '';
}

/** `WndInfoItem.fillFields(Item)` (v3.3.8): UPGRADED when `levelKnown && level > 0`, DEGRADED when `levelKnown && level < 0`. */
export function itemTitleColor(item: HeapItem | undefined): number {
	if (!item || !item.identified || item.level === undefined) return WINDOW_TITLE_COLOR;
	return item.level > 0 ? ITEM_UPGRADED_COLOR : item.level < 0 ? ITEM_DEGRADED_COLOR : WINDOW_TITLE_COLOR;
}

/**
 * `Item.info()` (v3.3.8) for the object the cell chooser inspects. The identified/known branch is the description plus the
 * class paragraphs (`itemInfoTail`); the unknown branches are the ones Java's classes override:
 * `Potion.info()`/`Scroll.info()` -> `unknown_desc` until the class is known (`ExoticPotion`/`ExoticScroll` have their
 * own `unknown_desc`); `Ring.info()` -> `unknown_desc` while the type is unknown, plus the `curse_known` / `not_cursed`
 * paragraph from `cursedKnown` and, once the type is known, the ring's `statsInfo()`; `MeleeWeapon`/`Armor` -> the typical
 * `stats_unknown` / `avg_absorb` sentence at level 0 with `probably_too_heavy`, plus the enchantment/glyph and curse paragraphs.
 * A level is never read from an unidentified item.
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
	if (id.startsWith('ring_')) return ringInfoBody(scene, item, false);
	const body = itemDescription(id, item.sourceClass, { warden: scene.subclass() === 'warden', level: item.level, heroMaxHp: scene.hero.maxHp, potionAttrib: (item as { potionAttrib?: string }).potionAttrib }) ?? wandDescription(id, item.sourceClass);
	return body + itemInfoTail(scene, item);
}

/**
 * `Ring.info()`: description (or `unknown_desc` while the type is unknown), the curse lines (`cursed_worn` for the worn ring), then
 * `statsInfo()` once the type is known - `RingOfForce.info()` adds the Duelist ability.
 */
export function ringInfoBody(scene: DungeonScene, item: HeapItem, worn: boolean): string {
	const id = item.id;
	const typeKnown = item.identified || scene.itemDisplayContext().ringTypesKnown.has(id);
	let ring = (typeKnown ? itemDescription(id, item.sourceClass) : undefined) ?? t('items.rings.ring.unknown_desc');
	if (item.cursed && worn) ring += `\n\n${t('items.rings.ring.cursed_worn')}`;
	else if (item.cursed && item.cursedKnown) ring += `\n\n${t('items.rings.ring.curse_known')}`;
	else if (!item.identified && item.cursedKnown) ring += `\n\n${t('items.rings.ring.not_cursed')}`;
	if (typeKnown) {
		//`isEquipped(hero) && soloBuffedBonus() != combinedBuffedBonus(hero)`: a worn ring sees the other worn ring of its class.
		const other = worn ? scene.wornRings().find((candidate) => candidate.id === id && candidate.instanceId !== item.instanceId) : undefined;
		const view = { suffix: id.slice('ring_'.length), level: item.level ?? 0, cursed: item.cursed === true, identified: item.identified === true,
			buffedBoost: scene.enhancedRingsTurns > 0 ? 1 : 0, partner: other ? { level: other.level, cursed: other.cursed === true } : null };
		const stats = ringStatsInfo(view, scene.heroStr);
		if (stats) ring += `\n\n${stats}`;
		if (view.suffix === 'force') ring += ringOfForceAbilityParagraph(view, scene.heroStr, scene.heroClass, worn);
	}
	return ring;
}

/**
 * Everything `Item.info()` appends below the description for a floor item: the weapon/armor stats sentence then its
 * enchantment/glyph and curse lines (`Weapon.info()`/`Armor.info()`), a wand's `statsDesc()` and curse lines (`Wand.info()`),
 * an artifact's curse lines (`Artifact.info()`).
 */
export function itemInfoTail(scene: DungeonScene, item: HeapItem): string {
	const id = item.id;
	const weapon = id === 'weaponReward' || id === 'startingWeapon';
	const armor = id === 'armorReward' || id === 'armor' || id === 'clothArmor';
	if (weapon || armor) {
		const kind = weapon ? 'weapon' : 'armor';
		const view = { affix: item.affix, hardened: item.hardened, cursed: item.cursed, cursedKnown: item.cursedKnown, identified: item.identified };
		return itemStatsBlock(scene, item) + gearAffixParagraph(kind, view) + gearCurseParagraph(kind, view);
	}
	if (id === 'wand') {
		const type = wandTypeFromSource(item.sourceClass);
		if (!type) return '';
		return wandInfoTail({ type, level: item.level ?? 0, known: item.identified === true, heroMaxHp: scene.hero.maxHp, heroLevel: scene.progression.level, chargesUsed: 0 }, item, scene.subclass() === 'battlemage');
	}
	if (getArtifact(id) || id === 'holyTome') return artifactCurseParagraph(item);
	return itemStatsBlock(scene, item);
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
} = {}): string {
	const id = item.id;
	if (item.identified) {
		const stats = itemStatsLine(id, { ...item, heroStr: scene.heroStr, weaponAugment: opts.weaponAugment, armorAugment: opts.armorAugment, noArmor: isChallengeEnabled('no_armor'),
			crossbow: scene.weaponMeleeKey() === 'crossbow' ? { level: scene.weaponIdentified ? scene.degradedLevel(scene.weaponLevel) : 0, charged: scene.chargedShotArmed === true } : undefined });
		return stats ? `\n\n${stats}` : '';
	}
	let body = '';
	const tier = item.tier ?? 1;
	if (id === 'weaponReward' || id === 'startingWeapon') {
		const { min, max } = weaponCombat(item.sourceClass ?? '', tier, 0);
		const req = weaponSTRReq(tier, 0);
		body += `\n\n${t('items.weapon.melee.meleeweapon.stats_unknown', { '0': tier, '1': min, '2': max, '3': req })}`;
		if (req > scene.heroStr) body += ` ${t('items.weapon.melee.meleeweapon.probably_too_heavy')}`;
		return body;
	}
	if (id === 'armorReward' || id === 'armor') {
		const req = armorSTRReq(tier, 0);
		body += `\n\n${t('items.armor.armor.avg_absorb', { '0': tier, '1': 0, '2': tier * 2, '3': req })}`;
		if (req > scene.heroStr) body += ` ${t('items.armor.armor.probably_too_heavy')}`;
		return body;
	}
	return body;
}
