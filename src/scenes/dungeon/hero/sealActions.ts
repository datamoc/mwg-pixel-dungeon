import { t, titleCase } from '../../../i18n/index';
import { getCurse } from '../../../items/itemCurses';
import { isClassArmorId } from '../../../items/catalog';
import { affixSealToArmor, detachSealFromArmor, sealAffixCheck, type SealArmorView, type SealView } from '../../../items/brokenSeal';
import { showChoiceWindow, showConfirmWindow } from '../../../ui/portWindows';
import type { DungeonScene } from '../../dungeonScene';

/**
 * The Warrior's `BrokenSeal` actions on the live scene (`Armor.AC_DETACH` / `BrokenSeal.AC_AFFIX` / `Armor.doEquip()`'s seal
 * offer, tag `v3.3.8`); the rules themselves are `items/brokenSeal.ts`. Differences, kept on purpose: the seal's glyph is
 * always the armor's glyph (Java mirrors it on every `Armor.inscribe()`, but a seal affixed with the armor's own glyph
 * chosen in the choose window keeps no glyph of its own, so it could not transfer it later - not modeled); `Armor.upgrade()`
 * sets a level-0 seal to level 1 (`armorSealLevel`) and detaching an upgraded seal degrades the armor, as in Java.
 */
type BagArmor = { id: string; quantity: number; instanceId?: string; level?: number; affix?: string; cursed?: boolean; cursedKnown?: boolean; seal?: boolean; sealLevel?: number };
interface ArmorRef { view: SealArmorView; write(view: SealArmorView): void; name: string }

const glyphName = (id: string): string => t(`items.armor.glyphs.${id}.name`, { '0': '' }).trim();

function wornRef(scene: DungeonScene): ArmorRef {
	return {
		//Java's `Armor.doEquip()` sets `cursedKnown = true` on the worn piece, so a worn armor never trips `unknown_armor`.
		view: { level: scene.armorLevel, glyph: scene.armorGlyph, sealed: scene.armorSealed, sealLevel: scene.armorSealLevel, cursed: scene.armorCursed, cursedKnown: true },
		write: (view) => {
			scene.armorLevel = view.level;
			if (view.glyph !== scene.armorGlyph) scene.setArmorGlyph(view.glyph);
			scene.armorSealed = view.sealed;
			scene.armorSealLevel = view.sealLevel;
		},
		name: scene.itemDisplayName(scene.armorId, true, scene.armorInstanceId),
	};
}

function bagRef(scene: DungeonScene, item: BagArmor): ArmorRef {
	return {
		view: { level: item.level ?? 0, glyph: item.affix ?? null, sealed: item.seal === true, sealLevel: item.sealLevel ?? 0, cursed: item.cursed === true, cursedKnown: item.cursedKnown === true },
		write: (view) => {
			item.level = view.level;
			item.affix = view.glyph ?? undefined;
			item.seal = view.sealed;
			item.sealLevel = view.sealLevel;
		},
		name: scene.itemDisplayName(item.id, true, item.instanceId),
	};
}

const isArmorId = (id: string): boolean => id === 'armorReward' || id === 'armor' || id === 'clothArmor' || isClassArmorId(id);

/** `Armor.execute(AC_DETACH)`: the seal goes to the backpack carrying its level and, with Runic Transference, the armor's glyph. */
export function detachWornSeal(scene: DungeonScene): void {
	if (!scene.armorSealed) return;
	const ref = wornRef(scene);
	const seal = detachSealFromArmor(ref.view, scene.talentRank('runic_transference'));
	ref.write(ref.view);
	scene.bag.add({ id: 'brokenSeal', quantity: 1, identified: true, instanceId: scene.newItemInstanceId('brokenSeal'), level: seal.level, ...(seal.glyph ? { affix: seal.glyph } : {}) });
	scene.say(t('items.armor.armor.detach_seal'));
	scene.syncHeroFromStats();
	scene.refreshInventoryPanel();
}

/**
 * `BrokenSeal.affixToArmor(armor, outgoing)`: the checks, the glyph choice and the move. `pre` is the seal as it stands
 * before `detachOutgoing` runs (the glyph choice and the cursed gate read it first, like Java), and `detachOutgoing`
 * removes the seal from its current holder and returns what is actually attached (an old armor's `detachSeal()` may drop
 * the glyph and its `+1`).
 */
function affixSeal(scene: DungeonScene, pre: SealView, target: ArmorRef, detachOutgoing: () => SealView): void {
	const check = sealAffixCheck(target.view, pre, scene.talentRank('runic_transference'));
	if (check === 'unknown_armor') { scene.say(t('items.brokenseal.unknown_armor'), 'warning'); return; }
	if (check === 'cursed_armor') { scene.say(t('items.brokenseal.cursed_armor'), 'warning'); return; }
	const attach = (keepArmorGlyph: boolean): void => {
		const seal = detachOutgoing();
		const view = { ...target.view };
		affixSealToArmor(view, seal, keepArmorGlyph);
		target.write(view);
		scene.say(t('items.brokenseal.affix'), 'positive');
		scene.syncHeroFromStats();
		scene.refreshInventoryPanel();
	};
	if (check === 'choose') {
		showChoiceWindow(scene.gameWindows, t('items.brokenseal.choose_title'),
			t('items.brokenseal.choose_desc', { '0': glyphName(target.view.glyph!), '1': glyphName(pre.glyph!) }),
			[{ label: glyphName(target.view.glyph!), onPick: () => attach(true) }, { label: glyphName(pre.glyph!), onPick: () => attach(false) }]);
		return;
	}
	attach(false);
}

/** `BrokenSeal.execute(AC_AFFIX)`: pick an armor (worn or carried), then `affixToArmor(armor, the seal item)`. */
export function startAffixSeal(scene: DungeonScene, sealInstanceId: string | undefined): void {
	const sealItem = scene.bag.find('brokenSeal', sealInstanceId) as (BagArmor & { affix?: string }) | undefined;
	if (!sealItem) return;
	const rows: { id: string; instanceId?: string; identified?: boolean; quantity: number }[] = [];
	if (scene.armorId !== 'startingArmor') rows.push({ id: scene.armorId, instanceId: scene.armorInstanceId, identified: true, quantity: 1 });
	for (const item of scene.bag.items as unknown as BagArmor[]) {
		if (item.quantity > 0 && isArmorId(item.id) && !(item.id === scene.armorId && item.instanceId === scene.armorInstanceId)) rows.push({ id: item.id, instanceId: item.instanceId, identified: (item as { identified?: boolean }).identified, quantity: 1 });
	}
	if (rows.length === 0) { scene.say(t('items.brokenseal.prompt'), 'negative'); return; }
	scene.openItemPicker(t('items.brokenseal.prompt'), rows, (pick) => {
		const seal = scene.bag.find('brokenSeal', sealInstanceId) as (BagArmor & { affix?: string }) | undefined;
		if (!seal) return;
		const pre: SealView = { level: seal.level ?? 0, glyph: seal.affix ?? null };
		const worn = pick.id === scene.armorId && pick.instanceId === scene.armorInstanceId;
		const target = worn ? wornRef(scene) : (() => {
			const found = (scene.bag.items as unknown as BagArmor[]).find((i) => i.id === pick.id && i.instanceId === pick.instanceId);
			return found ? bagRef(scene, found) : null;
		})();
		if (!target) return;
		affixSeal(scene, pre, target, () => { scene.bag.remove('brokenSeal', 1, sealInstanceId); return pre; });
	});
}

/** `Armor.doEquip()`'s Warrior offer (`Armor.java` 261-283): after swapping armor, the old piece's seal may move to the new one. */
export function offerSealTransferFlow(scene: DungeonScene, outgoingWasSealed: boolean, incomingCursed: boolean, sealGlyph: string | null, outgoingInstanceId: string | undefined, outgoingId: string): void {
	if (scene.heroClass !== 'warrior' || !outgoingWasSealed || scene.armorSealed) return;
	const old = (scene.bag.items as unknown as BagArmor[]).find((i) => i.id === outgoingId && i.instanceId === outgoingInstanceId && i.seal === true);
	if (!old) return;
	//`Armor.doEquip()` offers only when `!cursed || the seal's glyph is a curse`; otherwise it just ends the action (no message).
	if (incomingCursed && !getCurse(sealGlyph ?? '')) return;
	showConfirmWindow(scene.gameWindows, titleCase(t('items.brokenseal.name')), t('items.armor.armor.seal_transfer'), t('items.armor.armor.seal_transfer_yes'), t('items.armor.armor.seal_transfer_no'),
		() => {
			const oldRef = bagRef(scene, old);
			const pre: SealView = { level: oldRef.view.sealLevel, glyph: oldRef.view.glyph };
			affixSeal(scene, pre, wornRef(scene), () => {
				const seal = detachSealFromArmor(oldRef.view, scene.talentRank('runic_transference'));
				oldRef.write(oldRef.view);
				return seal;
			});
		});
}
