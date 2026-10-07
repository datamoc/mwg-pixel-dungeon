import type { Creature, GroundItem } from '../combat';
import { bestiary } from '../bestiary';
import { Char } from '../simulation/charState';
import { heapTitle } from '../items/heapInfo';
import type { DungeonScene } from '../scenes/dungeonScene';
import type { TrapKind } from '../dungeonConstants';
import { CLASS_KEYS, GROUND_ITEM_KEYS, MOB_KEYS, TRAP_KEYS, WAND_KEYS, capitalize, has, language, t, titleCase } from '../i18n';
import { plantDesc, plantName } from '../items/plantText';
import { getShopPrice } from '../items/shopPricing';
import { showChoiceWindow, showInfoWindow } from './portWindows';
import { itemInfoBody, itemTitleColor } from './itemInfoText';
import { adventurersGuide, GUIDE_SURPRISE_ATKS } from '../documents';
import { showTitledInfoWindow, smallBuffTexture } from './titledInfoWindow';
import { buildMobInfoPortrait } from '../scenes/monsterSpawn';
import { wardTexture } from '../scenes/dungeon/shared';
import { itemDisplayName } from '../items/displayName';
import { ARMOR_NAME_BY_CLASS, WEAPON_NAME_BY_CLASS } from '../items/catalog';
import { wandTypeFromSource } from '../items/wands';
import type { Texture } from 'mwg/two-d/pixi-interop';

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

/**
 * `Mob.info()` (tag `v3.3.8`): `description()` plus, for each ChampionEnemy buff, a paragraph of its title-cased name and desc.
 * Growing's desc interpolates `(int)(100*(multiplier-1))` and `(int)(100*(1-1/multiplier))` from its live multiplier
 * (the port's `championPower`, start 1.19). Java wraps the name in `_x_` highlight markup, which this port's plain label
 * does not render, so the name line is emitted without underscores.
 */
function championInfo(mob: Creature): string {
	const champion = mob.champion;
	if (!champion) return '';
	const base = `actors.buffs.championenemy$${champion}`;
	const m = mob.championPower ?? 1.19;
	const desc = t(`${base}.desc`, { '0': Math.trunc(100 * (m - 1)), '1': Math.trunc(100 * (1 - 1 / m)) });
	return `\n\n${titleCase(t(`${base}.name`))}\n${desc}`;
}

export function trapNameKey(trap: TrapKind): string {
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
		case 'heap': return capitalize(heapTitle(scene, object.heap));
		case 'plant': return capitalize(plantName(object.plant) ?? (object.plant === 'blandfruitbush' ? t('plants.blandfruitbush.name') : t('scenes.gamescene.dont_know')));
		case 'trap': return capitalize(t(trapNameKey(object.trap)));
	}
}

export function inspectObject(scene: DungeonScene, object: CellObject): void {
	const title = objectName(scene, object);
	//`GameScene.examineObject` (tag `v3.3.8`) marks only a plant or trap seen in the Bestiary. Marking an examined enemy too is a
	//deliberate divergence (Java marks mobs from their own sites, e.g. `Mob.java:848`): a mob you can look at is a mob you have met.
	if (object.kind === 'mob' && object.mob.kind !== undefined && Char.isMob(object.mob) && !object.mob.vault) bestiary.setSeen(`monster:${object.mob.kind}`);
	else if (object.kind === 'plant') bestiary.setSeen(`plant:${object.plant}`);
	else if (object.kind === 'trap') bestiary.setSeen(`trap:${object.trap}`);
	switch (object.kind) {
		case 'hero':
			//`GameScene.examineObject` opens `new WndHero()` for the hero (tag `v3.3.8`): the tabbed window in `ui/heroWindow.ts`.
			scene.showHeroWindow();
			return;
		case 'mob': {
			const mob = object.mob;
			if (mob.hp <= 0 || !scene.creatures.includes(mob)) return;
			const name = mob.kind === undefined ? undefined : MOB_KEYS[mob.kind];
			const desc = name?.replace(/\.name$/, '.desc');
			//`WndInfoMob`/`MobTitle` (tag `v3.3.8`): the mob's sprite beside its title-cased name, a 2px `HealthBar` under it
			//(`level(Char)`: hp, shielding, max(hp+shield, HT)) and the small `BuffIndicator` icons right of the name, then
			//`Mob.info()`. The sprite is a still of the live sprite's current frame (Java adds the animated CharSprite);
			//the shield sums the port's per-creature pools (block/divine/rage/king shield) and buff icons are the creature's
			//buffs that have a `BuffIndicator` icon in this port.
			const shield = (mob.blockShield ?? 0) + (mob.divineShield ?? 0) + (mob.rageShield ?? 0) + (mob.kingShield ?? 0);
			const buffIcons = Object.entries(mob.buffs).filter(([, turns]) => Boolean(turns))
				.map(([id]) => smallBuffTexture(id)).filter((texture): texture is Texture => texture !== undefined);
			//The sprite itself is Java's `mob.sprite()`: a fresh idle-playing `CharSprite` (`buildMobInfoPortrait`), ticked by
			//the scene while the window is up; a kind without a catalogue entry keeps the still of the live frame.
			const portrait = buildMobInfoPortrait(mob, wardTexture);
			const window = showTitledInfoWindow(scene.gameWindows, {
				title: titleCase(mob.name), icon: scene.spriteFor.get(mob.id)?.texture, animatedIcon: portrait ?? undefined,
				healthBar: { hp: Math.max(0, mob.hp), shield, max: mob.maxHp }, buffIcons,
				body: (mob.kind === 'vaultRat' ? `${t('actors.mobs.rat.desc')}\n\n${t('actors.mobs.vaultrat.desc')}` : desc && has(desc) ? t(desc) : t('scenes.gamescene.dont_know')) + championInfo(mob),
			});
			//`GameScene.examineObject` (tag `v3.3.8`): examining a Snake while the Surprise Attacks page is unread prints the guidebook
			//hint and flashes the journal button for that page.
			if (mob.kind === 'snake' && !adventurersGuide.isPageRead(GUIDE_SURPRISE_ATKS)) scene.flashForGuidePage(GUIDE_SURPRISE_ATKS);
			if (portrait) {
				const tick = (dt: number): void => portrait.update(dt);
				scene.infoPortraits.add(tick);
				window.onClose.add(() => scene.infoPortraits.delete(tick));
			}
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
			} else if (item) body = itemInfoBody(scene, item);
			//`WndInfoItem(Heap)` (tag `v3.3.8`): `IconTitle(heap)` draws the heap's own sprite (a chest/bones picture or the top
			//item's frame, reused here from the live ground sprite) and `fillFields(Item)` recolours the title UPGRADED/DEGRADED
			//from a known level; a container heap keeps TITLE_COLOR.
			showTitledInfoWindow(scene.gameWindows, {
				title, icon: scene.spriteFor.get(object.heap.id)?.texture,
				titleColor: container === undefined ? itemTitleColor(item) : undefined, body,
			});
			return;
		}
		case 'plant':
			// Bestiary.setSeen for the plant is already done at the top of inspectObject.
			showInfoWindow(scene.gameWindows, title, plantDesc(object.plant, scene.subclass() === 'warden')
				?? (object.plant === 'blandfruitbush' ? t('plants.blandfruitbush.desc') : t('scenes.gamescene.dont_know')));
			return;
		case 'trap': {
			// Java also renders the trap's sprite; this remains a text window.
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
