import type { Creature, GroundItem } from '../combat';
import { bestiary } from '../bestiary';
import { Char } from '../simulation/charState';
import type { DungeonScene } from '../scenes/dungeonScene';
import type { TrapKind } from '../dungeonConstants';
import { CLASS_KEYS, MOB_KEYS, TRAP_KEYS, capitalize, has, language, t, titleCase } from '../i18n';
import { GUIDE_SURPRISE_ATKS, docPageTitleKey, isPageRead } from '../journal/document';
import { flashForDocument } from '../journal/pageItems';
import { SPD_STATUS_COLOR } from './spdTheme';
import { itemDescription, itemStatsLine } from '../items/displayName';
import { heapContainer, heapLevelKnown, heapTitle, heapTitleColor } from '../items/heapInfo';
import { showObjectInfoWindow } from './objectInfoWindow';
import { itemInfoTexture } from './itemInfoTexture';
import { plantDesc, plantName } from '../items/plantText';
import { potionKindKnown } from '../items/potionKnow';
import { InfoWindow } from './infoWindow';
import { showTitledInfoWindow, smallBuffTexture } from './titledInfoWindow';
import type { Texture } from 'mwg/two-d/pixi-interop';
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

export function trapNameKey(trap: TrapKind): string {
	// TenguDartTrap inherits PoisonDartTrap.name (v3.3.8 Messages superclass lookup).
	if (trap === 'tenguDart') return 'levels.traps.poisondarttrap.name';
	const key = TRAP_KEYS[trap];
	if (key) return key;
	return `levels.traps.${trap.toLowerCase()}${trap.endsWith('Trap') ? '' : 'trap'}.name`;
}

/**
 * `Mob.info()` (tag `v3.3.8`): `description()` plus, for each ChampionEnemy buff, a paragraph of its
 * title-cased name and desc. Growing's desc interpolates `(int)(100*(multiplier-1))` and
 * `(int)(100*(1-1/multiplier))` from its live multiplier (the port's `championPower`, start 1.19).
 * Java wraps the name in `_x_` highlight markup, which this port's plain label does not render,
 * so the name line is emitted without underscores.
 */
function championInfo(mob: Creature): string {
	const champion = mob.champion;
	if (!champion) return '';
	const base = 'actors.buffs.championenemy$' + champion;
	const m = mob.championPower ?? 1.19;
	const desc = t(base + '.desc', { '0': Math.trunc(100 * (m - 1)), '1': Math.trunc(100 * (1 - 1 / m)) });
	return '\n\n' + titleCase(t(base + '.name')) + '\n' + desc;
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
	// GameScene.examineObject (v3.3.8) discovers plants/traps. This port also
	// discovers examined hostile mobs; Java discovers them from encounter state.
	if (object.kind === 'plant') bestiary.setSeen(`plant:${object.plant}`);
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
			if (object.mob.kind !== undefined && Char.isMob(object.mob)) bestiary.setSeen(`monster:${object.mob.kind}`);
			const name = object.mob.kind === undefined ? undefined : MOB_KEYS[object.mob.kind];
			const desc = name?.replace(/\.name$/, '.desc');
			// Java WndInfoMob also shows subtype-specific buff descriptions, its sprite
			// and health bar/buff icons. Those are not represented by this text window.
			//`WndInfoMob`/`MobTitle` (tag `v3.3.8`): the mob's sprite beside its title-cased name, a 2px `HealthBar`
			//(`level(Char)`: hp, shielding, max(hp+shield, HT)) and the small `BuffIndicator` icons right of the
			//name, then `Mob.info()`. The sprite is a still of the live sprite's current frame (Java adds the
			//animated CharSprite); the shield sums the port's per-creature pools (block/divine/king/dm/rock) and
			//buff icons are the creature's buffs that have a `BuffIndicator` icon in this port.
			const mob = object.mob;
			const shield = (mob.blockShield ?? 0) + (mob.divineShield ?? 0) + (mob.kingShield ?? 0)
				+ (mob.dmBarrier ?? 0) + (mob.rockArmor ?? 0);
			const buffIcons = Object.entries(mob.buffs).filter(([, turns]) => Boolean(turns))
				.map(([id]) => smallBuffTexture(id)).filter((tex): tex is Texture => tex !== undefined);
			showTitledInfoWindow(scene.gameWindows, {
				title: titleCase(mob.name), icon: scene.spriteFor.get(mob.id)?.texture,
				healthBar: { hp: Math.max(0, mob.hp), shield, max: mob.maxHp }, buffIcons,
				body: (desc && has(desc) ? t(desc) : t('scenes.gamescene.dont_know')) + championInfo(mob),
			});
			//`GameScene.examineObject`'s snake branch (`GameScene.java`, tag `v3.3.8`):
			//examining a snake flashes the surprise-attacks guide page while it is unread.
			if (object.mob.kind === 'snake' && !isPageRead('adventurersGuide', GUIDE_SURPRISE_ATKS)) {
				flashForDocument('adventurersGuide', GUIDE_SURPRISE_ATKS, {
					say: (key, level, args) => scene.say(t(key, args), level),
					sayText: (text, level) => scene.say(text, level),
					showStatus: (key) => { if (language().code === 'en') scene.showStatus(scene.hero, t(key), SPD_STATUS_COLOR.neutral); },
					interfaceSize: scene.interfaceSize,
					journalKeyName: t('windows.wndkeybindings.journal'),
					pageTitle: (doc, page) => t(docPageTitleKey(doc, page)),
				});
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
			} else if (item) {
				//`WndInfoItem.fillFields` prints `heap.info()` (which is `peek().info()`) for
				//every heap - Java never blanks the body. Two identity gates shape what it says:
				//`Potion.desc()`/`Scroll.desc()`/`Ring.desc()` swap in the family `unknown_desc`
				//while unidentified (`known: false`), and every other family keeps its real
				//`Item.desc()` plus the `levelKnown`-gated stats paragraph below it.
				const ctx = scene.itemDisplayContext();
				const known = (item.identified ?? false)
					|| potionKindKnown(ctx.potionKindsKnown, item.id)
					|| ctx.ringTypesKnown.has(item.id);
				//Divergence: Java's `Wand` overrides neither `name()` nor `desc()`, so an
				//unidentified floor wand's window would spell out its class - which is why the
				//port's own name gate reads a bare "wand" until identify. A body quoting the
				//hidden class would contradict that, so wands keep their empty body here
				//(`Wand.info()`'s class text + `stats_desc` stay unported; R125 row).
				if (item.id !== 'wand' || known) {
					body = itemDescription(item.id, item.sourceClass, { warden: scene.subclass() === 'warden', level: item.level, heroMaxHp: scene.hero.maxHp, known }) ?? '';
					const stats = itemStatsLine(item.id, { ...item, heroStr: scene.heroStr, levelKnown: heapLevelKnown(item) });
					if (stats) body += `\n\n${stats}`;
				}
			}
			// The header uses the class/appearance art and tight crops from the v3.3.8 atlas.
			showObjectInfoWindow(scene.gameWindows, title, body, heapTitleColor(object.heap),
				itemInfoTexture(scene, object.heap), (container !== undefined || object.heap.forSale) && object.heap.hidden);
			return;
		}
		case 'plant':
			// Java additionally renders the plant sprite; this remains a text window.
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
