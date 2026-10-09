import { Random } from 'mwg';
import { runDrawInt } from '../../adapters/gameSimulation';
import { t } from '../../i18n/index';
import { isUpgradableItem } from '../../items/itemKinds';
import { rollUpgradeAffixLoss, upgradeEquippedSlot, type UpgradeGearContext } from '../../items/scrollEffects';
import { upgradeItem } from '../../items/itemWorkflows';
import { sealLevelAfterArmorUpgrade } from '../../items/brokenSeal';
import { isClassArmorId } from '../../items/catalog';
import { refreshRingMight } from '../../items/equipment';
import type { DungeonScene } from '../dungeonScene';

/**
 * `ScrollOfUpgrade`'s item picker (`InventoryScroll` + `usableOnItem(item) { return item.isUpgradable(); }`, tag `v3.3.8`).
 * Offers the worn weapon, worn armor, the wielded missile pile, the worn ring and every carried weapon, armor, ring and
 * wand, and applies each class's own `upgrade()`:
 *  - weapons and armor run `Weapon.upgrade()` / `Armor.upgrade()`'s curse and affix-loss rolls (`rollUpgradeAffixLoss`),
 *    a carried piece through an adapter that points the weapon/armor fields at the bag payload;
 *  - rings and wands run `Ring.upgrade()` / `Wand.upgrade()`: +1 level and `Random.Int(3) == 0` clears the curse, with
 *    `ScrollOfUpgrade.removeCurse` announced only when the curse was known.
 * Differences, kept on purpose: the read's turn is spent when the picker opens (the caller returns true, like the
 * transmutation and enchantment picks) and a cancel keeps the scroll; Java's `WndUpgrade` confirmation/preview window is
 * not shown; a carried (not wielded) missile stack is not offered; a carried wand has no charge pool of its own here, so
 * `Wand.upgrade()`'s `curCharges + 1` has nothing to act on; and `Armor.upgrade()`'s seal upgrade is not modeled.
 */
type Slot = 'weapon' | 'armor' | 'ring' | 'ammo' | 'bagGear' | 'bagMisc' | 'seal';
type BagPayload = { id: string; quantity: number; instanceId?: string; level?: number; affix?: string; cursed?: boolean; cursedKnown?: boolean; hardened?: boolean; identified?: boolean; seal?: boolean; sealLevel?: number };
interface Row { id: string; instanceId?: string; identified?: boolean; quantity: number; slot: Slot; payload?: BagPayload }

const isArmorId = (id: string): boolean => id === 'armorReward' || id === 'armor' || id === 'clothArmor' || isClassArmorId(id);
const key = (id: string, instanceId: string | undefined): string => `${id}|${instanceId ?? ''}`;

/** `UpgradeGearContext` seen through one carried payload: `rollUpgradeAffixLoss(.., slot)` reads and writes the bag item. */
function carriedGearContext(base: UpgradeGearContext, item: BagPayload): UpgradeGearContext {
	const ctx = Object.create(base) as UpgradeGearContext;
	const accessors = (prefix: 'weapon' | 'armor', affixName: 'Affix' | 'Glyph'): void => {
		Object.defineProperty(ctx, `${prefix}Level`, { get: () => item.level ?? 0, set: (value: number) => { item.level = value; } });
		Object.defineProperty(ctx, `${prefix}${affixName}`, { get: () => item.affix ?? null, set: (value: string | null) => { item.affix = value ?? undefined; } });
		Object.defineProperty(ctx, `${prefix}Cursed`, { get: () => item.cursed === true, set: (value: boolean) => { item.cursed = value; } });
		Object.defineProperty(ctx, `${prefix}CursedKnown`, { get: () => item.cursedKnown === true });
		Object.defineProperty(ctx, `${prefix}Hardened`, { get: () => item.hardened === true, set: (value: boolean) => { item.hardened = value; } });
	};
	accessors('weapon', 'Affix');
	accessors('armor', 'Glyph');
	return ctx;
}

export function startUpgradeScrollPick(scene: DungeonScene): boolean {
	const upgradeContext = scene.upgradeGearContext();
	if (!scene.bag.find('scrollUpgrade')) {
		scene.say(t('port.log.noupgrade'), 'negative');
		return false;
	}
	const rows: Row[] = [];
	const worn = new Set<string>();
	rows.push({ id: scene.weaponId, instanceId: scene.weaponInstanceId, identified: true, quantity: 1, slot: 'weapon' });
	worn.add(key(scene.weaponId, scene.weaponInstanceId));
	if (scene.armorId !== 'startingArmor') {
		rows.push({ id: scene.armorId, instanceId: scene.armorInstanceId, identified: true, quantity: 1, slot: 'armor' });
		worn.add(key(scene.armorId, scene.armorInstanceId));
	}
	//Both worn rings (`Belongings.ring`/`misc`) are offered, like every equipped item in Java's picker.
	for (const wornRing of scene.wornRings()) {
		rows.push({ id: wornRing.id, instanceId: wornRing.instanceId, identified: wornRing.identified, quantity: 1, slot: 'ring' });
		worn.add(key(wornRing.id, wornRing.instanceId));
	}
	if (scene.ammo > 0) {
		const wielded = scene.wieldedMissilePayload(scene.ammo) as { id: string; instanceId?: string };
		rows.push({ id: wielded.id, instanceId: wielded.instanceId, identified: true, quantity: 1, slot: 'ammo' });
		worn.add(key(wielded.id, wielded.instanceId));
	}
	for (const item of scene.bag.items as unknown as BagPayload[]) {
		if (item.quantity <= 0 || worn.has(key(item.id, item.instanceId))) continue;
		if (!isUpgradableItem(item as never)) continue;
		//Carried missile stacks stay out (see the header); every other upgradable payload is offered.
		if (item.id === 'weaponReward' || isArmorId(item.id)) rows.push({ id: item.id, instanceId: item.instanceId, identified: item.identified, quantity: 1, slot: 'bagGear', payload: item });
		//`BrokenSeal.isUpgradable()` is `level() == 0`: a carried seal takes the scroll once.
		else if (item.id === 'brokenSeal' && (item.level ?? 0) === 0) rows.push({ id: item.id, instanceId: item.instanceId, identified: true, quantity: 1, slot: 'seal', payload: item });
		else if (item.id.startsWith('ring_') || item.id === 'wand') rows.push({ id: item.id, instanceId: item.instanceId, identified: item.identified, quantity: 1, slot: 'bagMisc', payload: item });
	}
	scene.openItemPicker(t('items.scrolls.scrollofupgrade.inv_title'), rows, (pick) => {
		const row = rows.find((candidate) => key(candidate.id, candidate.instanceId) === key(pick.id, pick.instanceId));
		if (!row || !scene.bag.find('scrollUpgrade')) return;
		const finish = (): void => { scene.syncHeroFromStats(); scene.refreshInventoryPanel?.(); };
		switch (row.slot) {
			case 'weapon': upgradeEquippedSlot(upgradeContext, 'weapon'); return;
			case 'armor': upgradeEquippedSlot(upgradeContext, 'armor'); return;
			case 'ammo': upgradeEquippedSlot(upgradeContext, 'missile'); return;
			case 'ring': {
				const ring = scene.wornRings().find((candidate) => key(candidate.id, candidate.instanceId) === key(row.id, row.instanceId));
				if (!ring) return;
				upgradeRingOrWand(scene, ring, true);
				//A Might ring's level is part of `Hero.updateHT()`'s multiplier.
				refreshRingMight(scene);
				finish();
				return;
			}
			case 'bagGear': {
				const item = row.payload!;
				scene.bag.remove('scrollUpgrade', 1);
				rollUpgradeAffixLoss(carriedGearContext(upgradeContext, item), item.id === 'weaponReward' ? 'weapon' : 'armor');
				if (item.id !== 'weaponReward' && item.seal) item.sealLevel = sealLevelAfterArmorUpgrade(true, item.sealLevel ?? 0);
				item.level = (item.level ?? 0) + 1;
				scene.onScrollUsed(2);
				finish();
				return;
			}
			case 'seal': {
				scene.bag.remove('scrollUpgrade', 1);
				row.payload!.level = 1; //`Item.upgrade()`
				scene.onScrollUsed(2);
				finish();
				return;
			}
			case 'bagMisc': {
				upgradeRingOrWand(scene, row.payload!, false);
				finish();
				return;
			}
		}
	});
	return true;
}

/** `Ring.upgrade()` / `Wand.upgrade()` (`super.upgrade()`, then `Random.Int(3) == 0` clears `cursed`) plus the scroll's
 * `removeCurse` announcement when the curse was known. Consumes the scroll. */
function upgradeRingOrWand(scene: DungeonScene, item: { level?: number; cursed?: boolean; cursedKnown?: boolean }, worn: boolean): void {
	scene.bag.remove('scrollUpgrade', 1);
	const wasCursed = item.cursed === true;
	upgradeItem(item as never, 1, 'keep');
	if (runDrawInt(0, 3) === 0) item.cursed = false;
	//The port reveals a worn ring's curse on equip; a carried one needs `cursedKnown`.
	const known = worn || item.cursedKnown === true;
	if (wasCursed && !item.cursed && known) scene.say(t('items.scrolls.scrollofupgrade.remove_curse'), 'positive');
	scene.onScrollUsed(2);
}
