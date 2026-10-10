import { capitalize, t } from '../i18n/index';
import { SPECIALTY_BOMB_IDS } from '../items/itemKinds';
import { generatorItemOrder } from '../items/generator';
import { InventoryWindow, type InventoryEntry } from './inventoryWindow';
import type { InventoryDock } from './inventoryDock';
import { MWL_CONSUMABLE_DESCRIPTION_KEYS, MWL_EQUIPMENT_DESCRIPTION_KEYS, MWL_ITEM_ACTION_RULES, MWL_ITEM_FRAMES, MWL_ITEM_SPECIFIC_FRAMES, MWL_MISSILE_BY_CLASS, MWL_MISSILE_DESCRIPTION_KEYS } from '../mwlContent';
import { missileFlightArt } from '../items/missiles';
import { getArtifact, getAllArtifactIds } from '../items/artifacts';
import { isClassArmorId } from '../items/catalog';
import { fruitGlowColor } from '../items/blandfruit';

/** Real artifact ids, derived from the same `artifacts.mwl` roster `generatedInventoryItem`'s
 * generation switch routes to (see `getAllArtifactIds`), plus `holyTome` - a Cleric equip-slot
 * item, not one of the 13 real SPD artifacts, but occupying the same dedicated slot below.
 * Previously this only recognized `cloak`/`hourglass`/`holyTome` by hand: a carried Chalice of
 * Blood, Cape of Thorns, or Alchemist's Toolkit rendered correctly in the carried list but never
 * took the dedicated artifact equip-slot icon in the bag UI (confirmed by live browser testing) -
 * fixed here by deriving the set from the one place new artifact ids are already wired, instead
 * of hand-maintaining a third duplicate list that silently falls out of sync with it. */
const ARTIFACT_SLOT_IDS = new Set([...getAllArtifactIds(), 'holyTome']);

interface InventoryItem {
	id: string; quantity?: number; instanceId?: string; level?: number; identified?: boolean; potionAttrib?: string;
	cursed?: boolean; sourceClass?: string; wealthDropTier?: 1 | 2 | 3 | 4;
}

export interface InventoryPanelContext {
	readonly panel: InventoryWindow | null;
	readonly open: boolean;
	readonly items: readonly InventoryItem[];
	readonly armorId: string;
	readonly armorInstanceId?: string;
	readonly armorLevel: number;
	readonly armorSealed: boolean;
	readonly weaponInstanceId?: string;
	readonly weaponName: string;
	readonly unarmed?: boolean;
	/** The docked pane (`InventoryPane`), when the large interface shows it, and the strength readouts its slots print. */
	readonly dock: InventoryDock | null;
	readonly weaponLevel: number;
	readonly weaponStrReq: number;
	readonly armorStrReq: number;
	readonly heroStr: number;
	readonly weaponFrame: number;
	/** `MeleeWeapon.info()`: the equipped weapon's own flavour text, plus - for a Duelist,
	 * `!(this instanceof MagesStaff)` - its real `ability_desc` (this port has no MagesStaff
	 * item, so that half of Java's exclusion never applies here). `undefined` when the weapon's
	 * class has neither key (e.g. the class default before any real class name is known). See
	 * `dungeonScene.ts`'s `refreshInventoryPanel` for the resolution. */
	readonly weaponDescription?: string;
	readonly equippedRing: InventoryItem | null;
	/** `Belongings.misc` holding a ring (R131): drawn in the fourth equipment slot, the one Java keeps between the artifact and the ring. */
	readonly equippedRing2?: InventoryItem | null;
	readonly gold: number;
	/** `Waterskin.status()` (`volume/MAX_VOLUME`), the label `ItemSlot` prints on the waterskin. */
	readonly waterskinStatus?: string;
	/** `SPDSettings.interfaceSize()`: large mode gets the wide 10-column bag grid. */
	readonly wide: boolean;
	readonly itemDisplayName: (id: string, identified: boolean, instanceId?: string) => string;
	/** Per-appearance sprite frame (`Potion.reset()`'s shuffled look); absent when the
	 * context has no appearance table, in which case potions/scrolls keep the generic
	 * family frame below. */
	readonly appearanceFrame?: (id: string) => number | undefined;
	readonly itemDescription?: (id: string, identified: boolean, instanceId?: string) => string | undefined;
	/** Which extra verbs (`AC_DROP`, `AC_THROW`, a guarded drink) a carried entry offers. */
	readonly itemVerbs?: (id: string, known: boolean) => { drop: boolean; throw: boolean; drink: boolean };
	readonly addToStage: (panel: InventoryWindow) => void;
	readonly positionInterface: () => void;
}

/** The `items.png` cell an id draws with: the bag row's own frame rule (specific frame,
 * specialty-bomb/stone family frames, shuffled potion/scroll appearance when supplied),
 * shared so the toolbar quickslots draw exactly what the bag shows. */
export function quickslotItemFrame(id: string, appearanceFrame?: (id: string) => number | undefined): number {
	let frame = MWL_ITEM_SPECIFIC_FRAMES[id] ?? 0;
	if (SPECIALTY_BOMB_IDS.has(id)) frame = MWL_ITEM_FRAMES.bomb ?? frame;
	if (id.startsWith('stoneOf')) frame = MWL_ITEM_FRAMES.stone ?? frame;
	if (id.startsWith('potion')) frame = appearanceFrame?.(id) ?? MWL_ITEM_FRAMES.potion ?? frame;
	else if (id.startsWith('scroll')) frame = appearanceFrame?.(id) ?? MWL_ITEM_FRAMES.scroll ?? frame;
	else if (id.startsWith('ring_')) frame = MWL_ITEM_FRAMES.ring ?? frame;
	//A carried missile stack shows its own item art (the same frame it flies with): no authored per-id frame exists, so it rendered as the unknown-item "?" (R129 made a bag stack usable from a quickslot).
	else if (frame === 0 && id.startsWith('missile_')) {
		for (const definition of MWL_MISSILE_BY_CLASS.values()) if (definition.id === id) frame = missileFlightArt(definition.sourceClass)?.frame ?? frame;
	}
	return frame;
}

/** UI-only projection from live inventory state into the SPD-style inventory window. */
export function refreshInventoryPanel(context: InventoryPanelContext): void {
	const panel = context.panel;
	if (!panel) return;
	panel.visible = context.open;
	if (!context.open && !context.dock) return;
	const entry = (item: InventoryItem): InventoryEntry => {
		const id = item.id;
		const frame = quickslotItemFrame(id, context.appearanceFrame);
		let action: string | undefined;
		const authoredAction = MWL_ITEM_ACTION_RULES[id]
			?? (id.startsWith('potion') ? MWL_ITEM_ACTION_RULES.potion : undefined)
			?? (id.startsWith('scroll') ? MWL_ITEM_ACTION_RULES.scroll : undefined)
			?? (SPECIALTY_BOMB_IDS.has(id) ? MWL_ITEM_ACTION_RULES.bomb : undefined)
			?? (id.startsWith('stoneOf') ? MWL_ITEM_ACTION_RULES.stone : undefined)
			?? (id.startsWith('ring_') ? MWL_ITEM_ACTION_RULES.ring : undefined);
		if (authoredAction) {
			const translated = t(authoredAction.actionKey);
			action = authoredAction.capitalize ? capitalize(translated) : translated;
		}
		const description = context.itemDescription?.(id, item.identified ?? false, item.instanceId)
			?? (MWL_CONSUMABLE_DESCRIPTION_KEYS[id] ? t(MWL_CONSUMABLE_DESCRIPTION_KEYS[id]!) : undefined)
			?? (MWL_MISSILE_DESCRIPTION_KEYS[id] ? t(MWL_MISSILE_DESCRIPTION_KEYS[id]!) : undefined)
			?? (MWL_EQUIPMENT_DESCRIPTION_KEYS[id] ? t(MWL_EQUIPMENT_DESCRIPTION_KEYS[id]!) : undefined)
			?? (getArtifact(id) ? t(getArtifact(id)!.descriptionKey) : undefined);
		return { ...item, ...(id === 'waterskin' && context.waterskinStatus ? { status: context.waterskinStatus } : {}), quantity: item.quantity ?? 1, name: context.itemDisplayName(id, item.identified ?? false, item.instanceId), frame, action, description,
			...(id === 'blandfruit' && fruitGlowColor(item.potionAttrib) !== undefined ? { glowColor: fruitGlowColor(item.potionAttrib) } : {}) };
	};
	const rows = context.items.filter(item => (item.quantity ?? 0) > 0).map(entry)
		.map((row) => ({ ...row, verbs: context.itemVerbs?.(row.id, row.identified === true) }))
		.sort((a, b) => generatorItemOrder(a.sourceClass, a.id, a.frame) - generatorItemOrder(b.sourceClass, b.id, b.frame));
	const armor = context.armorId === 'startingArmor' ? null : entry({ id: context.armorId, instanceId: context.armorInstanceId, quantity: 1, identified: true, level: context.armorLevel });
	// Java lists both AC_DETACH and AC_TRANSFER; the compact detail window has one action button,
	// so a sealed class armor exposes detach first, then exposes transfer after the seal is removed.
	if (armor) armor.action = context.armorSealed ? t('items.armor.armor.detach_seal') : isClassArmorId(context.armorId) ? t('items.armor.classarmor.ac_transfer') : undefined;
	const artifact = rows.find(item => ARTIFACT_SLOT_IDS.has(item.id)) ?? null;
	const weapon: InventoryEntry | null = context.unarmed ? null : { id: 'equippedWeapon', instanceId: context.weaponInstanceId, name: context.weaponName,
		frame: context.weaponFrame, quantity: 1, identified: true, description: context.weaponDescription, level: context.weaponLevel };
	//`ItemSlot.updateText()`: `:%d` strength requirement, red when the hero is too weak for it.
	const strain = (req: number) => ({ extra: `:${req}`, extraColor: req > context.heroStr ? 0xff4444 : 0xffffff });
	if (weapon) Object.assign(weapon, strain(context.weaponStrReq));
	if (armor) Object.assign(armor, strain(context.armorStrReq));
	const ring = context.equippedRing ? entry({ ...context.equippedRing, quantity: 1, identified: true }) : null;
	if (ring) ring.action = undefined;
	const misc = context.equippedRing2 ? entry({ ...context.equippedRing2, quantity: 1, identified: true }) : null;
	if (misc) misc.action = undefined;
	//Only the WORN instance leaves the carried list (scene start keeps the worn cloth armor in
	//the bag as well, so its bag copy must stay hidden while equipped). Filtering by id alone,
	//as this did, hid EVERY `armorReward` row while one was worn - a second generated armor was
	//unreachable in the UI (Java lists both; the worn piece simply is not in the backpack).
	const carried = rows.filter(item => item !== artifact
		&& !(item.id === context.armorId && item.instanceId === context.armorInstanceId));
	if (context.dock) context.dock.setItems([weapon, armor, artifact, misc, ring], carried, context.gold);
	if (context.open) {
		panel.setWide(context.wide);
		panel.setItems([weapon, armor, artifact, misc, ring], carried, context.gold);
	}
	context.addToStage(panel);
	context.positionInterface();
}
