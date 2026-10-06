import { t } from '../../i18n/index';
import { masteredItemsFor } from '../../items/mastery';
import { missileMasteryKey, missileStackId } from '../../items/missiles';
import { MWL_MISSILE_BY_CLASS } from '../../mwlContent';
import { markPotionKindsKnown } from '../../items/potionKnow';
import type { DungeonScene } from '../dungeonScene';

/**
 * `PotionOfMastery.drink()` + its item selector (`items/potions/exotic/PotionOfMastery.java`, tag `v3.3.8`): pick a weapon or armor
 * that does not have the bonus yet and set its `masteryPotionBonus` (-2 strength requirement, `items/mastery.ts`), log the
 * `weapon_easier` / `armor_easier` line, and spend the potion. The selectable set includes carried and currently wielded missile
 * stacks as Java's `MissileWeapon extends Weapon` does. The port keys those by stable missile-set id so mastery survives level
 * changes; ordinary gear remains keyed by instance id. Run-start weapon/armor phantoms still have no instance id. Backing out
 * keeps the potion instead of Java's unidentified-item confirmation. The read's turn is spent when the picker opens.
 */
export function startMasteryPick(scene: DungeonScene, potionInstanceId: string | undefined): boolean {
	const mastered = masteredItemsFor(scene);
	const entries: Array<{ id: string; instanceId?: string; quantity: number; identified?: boolean; level?: number; tier?: number; sourceClass?: string; missileSet?: string }> = scene.bag.items
		.filter((item) => {
			if (item.quantity <= 0) return false;
			const missile = item as typeof item & { sourceClass?: string; missileSet?: string };
			if (missile.sourceClass && MWL_MISSILE_BY_CLASS.has(missile.sourceClass)) {
				return !mastered.has(missileMasteryKey(missile.missileSet ?? missile.instanceId ?? ''));
			}
			return (item.id === 'weaponReward' || item.id === 'armorReward') && !(item.instanceId && mastered.has(item.instanceId));
		})
		.map((item) => item as typeof item & { level?: number; tier?: number });
	if (scene.weaponInstanceId && !mastered.has(scene.weaponInstanceId)) entries.push({ id: scene.weaponId, instanceId: scene.weaponInstanceId, quantity: 1, identified: scene.weaponIdentified, level: scene.weaponLevel, tier: scene.weaponTier });
	if (scene.armorInstanceId && !mastered.has(scene.armorInstanceId)) entries.push({ id: scene.armorId, instanceId: scene.armorInstanceId, quantity: 1, identified: scene.armorIdentified, level: scene.armorLevel, tier: scene.armorTier });
	const activeMissileId = scene.ammoSourceClass ? `missile_${scene.ammoSourceClass.toLowerCase()}` : '';
	const activeMissileInstance = scene.ammoSetId ? missileStackId(scene.ammoSetId, scene.missileLevel, scene.ammoTippedSeed) : undefined;
	if (scene.ammo > 0 && scene.ammoSourceClass && MWL_MISSILE_BY_CLASS.has(scene.ammoSourceClass) && scene.ammoSetId
		&& !mastered.has(missileMasteryKey(scene.ammoSetId))) {
		entries.push({ id: activeMissileId, instanceId: activeMissileInstance, quantity: scene.ammo,
			identified: true, level: scene.missileLevel, sourceClass: scene.ammoSourceClass, missileSet: scene.ammoSetId });
	}
	if (entries.length === 0) {
		scene.say(t('items.scrolls.scrolloftransmutation.nothing'), 'negative');
		return false;
	}
	scene.openItemPicker(t('items.potions.exotic.potionofmastery.prompt'), entries, (pick) => {
		if (!pick.instanceId) return;
		const isArmor = pick.id === 'armorReward' || pick.instanceId === scene.armorInstanceId;
		const carriedMissile = scene.bag.find(pick.id, pick.instanceId) as (typeof scene.bag.items[number] & { sourceClass?: string; missileSet?: string }) | undefined;
		const activeMissile = pick.id === activeMissileId && pick.instanceId === activeMissileInstance && scene.ammoSetId;
		mastered.add(carriedMissile?.sourceClass && MWL_MISSILE_BY_CLASS.has(carriedMissile.sourceClass)
			? missileMasteryKey(carriedMissile.missileSet ?? carriedMissile.instanceId ?? pick.instanceId)
			: activeMissile ? missileMasteryKey(scene.ammoSetId!) : pick.instanceId);
		scene.bag.remove('potionMastery', 1, potionInstanceId);
		markPotionKindsKnown(scene, ['potionMastery']);
		scene.say(t(isArmor ? 'items.potions.exotic.potionofmastery.armor_easier' : 'items.potions.exotic.potionofmastery.weapon_easier'), 'positive');
		scene.syncHeroFromStats();
		scene.refreshInventoryPanel?.();
	});
	return true;
}
