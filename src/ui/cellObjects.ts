import type { Creature, GroundItem } from '../combat';
import { bestiary } from '../bestiary';
import type { DungeonScene } from '../scenes/dungeonScene';
import type { TrapKind } from '../dungeonConstants';
import { CLASS_KEYS, GROUND_ITEM_KEYS, MOB_KEYS, TRAP_KEYS, WAND_KEYS, capitalize, has, t } from '../i18n';
import { itemDescription, itemDisplayName, itemStatsLine } from '../items/displayName';
import { ARMOR_NAME_BY_CLASS, WEAPON_NAME_BY_CLASS } from '../items/catalog';
import { wandTypeFromSource } from '../items/wands';
import { plantDesc, plantName } from '../items/plantText';
import { potionKindKnown } from '../items/potionKnow';
import { getShopPrice } from '../items/shopPricing';
import { InfoWindow } from './infoWindow';
import { showChoiceWindow, showInfoWindow } from './portWindows';

export type CellObject =
	| { kind: 'hero' }
	| { kind: 'mob'; mob: Creature }
	| { kind: 'heap'; heap: GroundItem }
	| { kind: 'plant'; plant: string }
	| { kind: 'trap'; trap: TrapKind };

/** GameScene.getObjectsAtCell (v3.3.8): order matters to the chooser. */
export function getCellObjects(scene: DungeonScene, x: number, y: number): CellObject[] {
	const objects: CellObject[] = [];
	if (!scene.level.inside(x, y)) return objects;
	const cell = scene.level.index(x, y);
	if (scene.hero.x === x && scene.hero.y === y) objects.push({ kind: 'hero' });
	else if (scene.fov.isVisible(x, y)) {
		const mob = scene.creatureAt(x, y);
		if (mob && mob.hp > 0) objects.push({ kind: 'mob', mob });
	}
	// The port stores a heap's entries as separate objects; Java exposes Heap.peek().
	const entries = scene.groundItems.filter(item => item.x === x && item.y === y);
	const heap = entries.at(-1);
	if (heap && (entries.some(item => item.seen) || scene.fov.isVisible(x, y))) objects.push({ kind: 'heap', heap });
	const plant = scene.plantKindAt(cell);
	if (plant !== undefined) objects.push({ kind: 'plant', plant });
	const trap = scene.trapKinds.get(cell);
	if (trap !== undefined && !scene.secrets.isSecret(x, y)) objects.push({ kind: 'trap', trap });
	return objects;
}

function trapNameKey(trap: TrapKind): string {
	// TenguDartTrap inherits PoisonDartTrap.name (v3.3.8 Messages superclass lookup).
	if (trap === 'tenguDart') return 'levels.traps.poisondarttrap.name';
	const key = TRAP_KEYS[trap];
	if (key) return key;
	return `levels.traps.${trap.toLowerCase()}${trap.endsWith('Trap') ? '' : 'trap'}.name`;
}

function heapContainer(heap: GroundItem): string | undefined {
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

function heapName(scene: DungeonScene, heap: GroundItem): string {
	const container = heapContainer(heap);
	if (container !== undefined) return t(container);
	const item = heap.item;
	if (!item) return t(GROUND_ITEM_KEYS[heap.kind] ?? 'scenes.gamescene.dont_know');
	// Item.name/trueName (v3.3.8) expose equipment type even before identification.
	// Resolve minted classes without revealing their level, affix or curse state.
	if (!item.identified && item.sourceClass) {
		const wand = item.id === 'wand' ? wandTypeFromSource(item.sourceClass) : undefined;
		const key = item.id === 'weaponReward' ? WEAPON_NAME_BY_CLASS[item.sourceClass.toLowerCase()]
			: item.id === 'armorReward' ? ARMOR_NAME_BY_CLASS[item.sourceClass.toLowerCase()]
			: wand == null ? undefined : WAND_KEYS[wand];
		if (key) return t(key);
	}
	// Reuse bag naming with the ground payload, without inserting it in the bag or
	// revealing hidden identity/level. Java Heap.title uses the top item's title().
	const bag = new Proxy(scene.bag, { get(target, key, receiver) {
		if (key === 'find') return (id: string, instanceId?: string) =>
			id === item.id && instanceId === item.instanceId ? item : target.find(id, instanceId);
		return Reflect.get(target, key, receiver);
	} });
	const name = itemDisplayName({ ...scene.itemDisplayContext(), bag }, item.id, item.identified ?? false, item.instanceId);
	//`Item.title()` (tag `v3.3.8`): TXT_TO_STRING_X (`%s x%d`) is appended for a stack above one; the level suffix is
	//already in `itemDisplayName` for identified gear. `Heap.title()` FOR_SALE (single-item stand) prefixes
	//`items.heap.for_sale` (`%1$dg: %2$s`) with `Shopkeeper.sellPrice(item)`, priced by the shop's own `getShopPrice`.
	const titled = item.quantity > 1 ? `${name} x${item.quantity}` : name;
	if (!heap.forSale) return titled;
	return t('items.heap.for_sale', { '0': getShopPrice(item.id, scene.depth, item.quantity, item.identified ?? false), '1': titled });
}

function objectName(scene: DungeonScene, object: CellObject): string {
	switch (object.kind) {
		case 'hero': return t(CLASS_KEYS[scene.heroClass]!).toUpperCase();
		case 'mob': return capitalize(object.mob.name);
		case 'heap': return capitalize(heapName(scene, object.heap));
		case 'plant': return capitalize(plantName(object.plant) ?? (object.plant === 'blandfruitbush' ? t('plants.blandfruitbush.name') : t('scenes.gamescene.dont_know')));
		case 'trap': return capitalize(t(trapNameKey(object.trap)));
	}
}

export function inspectObject(scene: DungeonScene, object: CellObject): void {
	const title = objectName(scene, object);
	//`GameScene.examineObject` / `WndInfoMob` (tag `v3.3.8`): examining an enemy, plant or trap marks its class seen in the Bestiary.
	if (object.kind === 'mob' && object.mob.kind !== undefined && !object.mob.isHero && !object.mob.isNPC && !object.mob.isAlly) bestiary.setSeen(`monster:${object.mob.kind}`);
	else if (object.kind === 'plant') bestiary.setSeen(`plant:${object.plant}`);
	else if (object.kind === 'trap') bestiary.setSeen(`trap:${object.trap}`);
	switch (object.kind) {
		case 'hero': {
			// Java opens WndHero's three tabs; use the port's existing stats window.
			const window = new InfoWindow();
			window.show(title, [
				[t('windows.wndhero$statstab.health'), `${Math.max(0, scene.hero.hp)}/${scene.hero.maxHp}`],
				[t('windows.wndhero$statstab.str'), String(scene.heroStr)],
				[t('windows.wndhero$statstab.exp'), String(scene.progression.experience)],
				[t('windows.wndhero$statstab.gold'), String(scene.heroStats.base('gold'))],
				[t('windows.wndhero$statstab.depth'), String(scene.depth)],
				[t('windows.wndhero$statstab.dungeon_seed'), scene.runSeedLabel],
			], scene.windowViewport().width, scene.windowViewport().height);
			scene.gameWindows.push(window);
			return;
		}
		case 'mob': {
			if (object.mob.hp <= 0 || !scene.creatures.includes(object.mob)) return;
			const name = object.mob.kind === undefined ? undefined : MOB_KEYS[object.mob.kind];
			const desc = name?.replace(/\.name$/, '.desc');
			// Java WndInfoMob also shows subtype-specific buff descriptions, its sprite
			// and health bar/buff icons. Those are not represented by this text window.
			showInfoWindow(scene.gameWindows, title, desc && has(desc) ? t(desc) : t('scenes.gamescene.dont_know'));
			return;
		}
		case 'heap': {
			if (!scene.groundItems.includes(object.heap)) return;
			const container = heapContainer(object.heap);
			const item = object.heap.item;
			let body = '';
			if (container !== undefined) {
				// Crystal contents use the known category, not the item's hidden class.
				const category = item?.id === 'wand' ? t('items.heap.wand')
					: item?.id.startsWith('ring') ? t('items.heap.ring') : t('items.heap.artifact');
				body = t(`${container}_desc`, { '0': category });
			} else if (item && (item.identified || potionKindKnown(scene.itemDisplayContext().potionKindsKnown, item.id))) {
				body = itemDescription(item.id, item.sourceClass, { warden: scene.subclass() === 'warden', level: item.level, heroMaxHp: scene.hero.maxHp }) ?? '';
				const stats = itemStatsLine(item.id, { ...item, heroStr: scene.heroStr });
				if (stats) body += `\n\n${stats}`;
			}
			// Java WndInfoItem includes class-specific unknown/stats paragraphs and heap
			// icon and upgrade/degradation title colors. Unknown payloads stay undescribed
			// here to avoid leaking identity; those info paragraphs remain to be ported.
			showInfoWindow(scene.gameWindows, title, body);
			return;
		}
		case 'plant':
			// Java additionally calls Bestiary.setSeen; this port has no Bestiary system.
			showInfoWindow(scene.gameWindows, title, plantDesc(object.plant, scene.subclass() === 'warden')
				?? (object.plant === 'blandfruitbush' ? t('plants.blandfruitbush.desc') : t('scenes.gamescene.dont_know')));
			return;
		case 'trap': {
			// Java additionally calls Bestiary.setSeen and renders the trap's sprite.
			const desc = object.trap === 'tenguDart' ? 'levels.traps.tengudarttrap.desc' : trapNameKey(object.trap).replace(/\.name$/, '.desc');
			showInfoWindow(scene.gameWindows, title, has(desc) ? t(desc) : t('scenes.gamescene.dont_know'));
		}
	}
}

/** GameScene.examineCell (v3.3.8), reached by Look's free cell selector. */
export function examineCell(scene: DungeonScene, x: number, y: number): void {
	if (!scene.level.inside(x, y) || !(scene.fov.isVisible(x, y) || scene.fov.isExplored(x, y))) return;
	const objects = getCellObjects(scene, x, y);
	if (objects.length === 0) scene.examineTile(x, y);
	else if (objects.length === 1) inspectObject(scene, objects[0]!);
	else showChoiceWindow(scene.gameWindows, t('scenes.gamescene.choose_examine'), t('scenes.gamescene.multiple_examine'),
		objects.map(object => ({ label: objectName(scene, object), onPick: () => inspectObject(scene, object) })));
}
