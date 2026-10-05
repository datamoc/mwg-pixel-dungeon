import { Rectangle, Texture } from 'mwg/two-d/pixi-interop';
import type { GroundItem } from '../combat';
import type { DungeonScene } from '../scenes/dungeonScene';
import { GROUND_ITEM_KEYS, ITEM_KEYS, WAND_KEYS } from '../i18n';
import { MWL_TABLE_ROWS } from '../mwlContent';
import { runState } from '../runState';
import { appearanceKindOf, potionRegularCounterpart, scrollRegularCounterpart } from '../items/alchemy';
import { STARTING_WEAPON_CLASS } from '../items/catalog';
import { tippedDartNameKey } from '../items/missiles';
import { normalizePlantKindName } from '../items/plantText';

const frames = new Map(MWL_TABLE_ROWS('itemInfoFrames', 'image').map(row => {
	const frame = Number(row.frame);
	const width = Number(row.width);
	const height = Number(row.height);
	if (![frame, width, height].every(Number.isInteger) || frame < 0 || frame >= 512 || width < 1 || width > 16 || height < 1 || height > 16) {
		throw new Error(`Invalid item-info crop: ${String(row.image)}`);
	}
	return [String(row.image), { frame, width, height }] as const;
}));
const classImages = new Map(MWL_TABLE_ROWS('itemInfoClassImages', 'className').map(row => [String(row.className), String(row.image)]));
for (const image of classImages.values()) if (!frames.has(image)) throw new Error(`Missing item-info image: ${image}`);
const textures = new Map<string, Texture>();

function containerImage(heap: GroundItem): string | undefined {
	if (heap.tomb) return 'TOMB';
	switch (heap.chest) {
		case 'normal': return 'CHEST';
		case 'locked': return 'LOCKED_CHEST';
		case 'crystal': return 'CRYSTAL_CHEST';
		case 'skeleton': return 'BONES';
		case 'remains': return 'REMAINS';
	}
	return undefined;
}

function nameClass(key: string | undefined): string | undefined {
	const parts = key?.split('.');
	const last = parts?.at(-1);
	return last === 'name' || last?.startsWith('name_') ? parts?.at(-2) : last;
}

// Images of supported nested items are assigned in their outer Java files,
// so the filename-based class table cannot distinguish them (v3.3.8).
const nestedImages: Readonly<Record<string, string>> = {
	petal: 'PETAL', 'driedrose$petal': 'PETAL',
	sandbag: 'SANDBAG', 'timekeepershourglass$sandbag': 'SANDBAG',
	shatteredpot: 'SHATTPOT', 'honeypot$shatteredpot': 'SHATTPOT',
	doublebomb: 'DBL_BOMB', 'bomb$doublebomb': 'DBL_BOMB',
	'blandfruit$chunks': 'BLAND_CHUNKS',
};

/** ItemSprite.view(Item/Heap), v3.3.8: class art and state-dependent image(). */
function itemImage(scene: DungeonScene, heap: GroundItem): string | undefined {
	const container = containerImage(heap);
	if (container) return container;
	const item = heap.item;
	if (!item) {
		const name = nameClass(GROUND_ITEM_KEYS[heap.kind]) ?? '';
		return nestedImages[name] ?? classImages.get(name);
	}
	const level = item.level ?? 0;
	// Sandals/Chalice upgrade/restoreFromBundle; Horn's inline charge branches.
	if (item.id === 'sandals') {
		if (level >= 3) return 'ARTIFACT_GREAVES';
		if (level === 2) return 'ARTIFACT_BOOTS';
		if (level === 1) return 'ARTIFACT_SHOES';
		return 'ARTIFACT_SANDALS';
	}
	if (item.id === 'chalice') {
		if (level >= 7) return 'ARTIFACT_CHALICE3';
		if (level >= 3) return 'ARTIFACT_CHALICE2';
		return 'ARTIFACT_CHALICE1';
	}
	if (item.id === 'horn') {
		const charge = (item as typeof item & { charge?: number }).charge ?? 0;
		if (charge >= 8) return 'ARTIFACT_HORN4';
		if (charge >= 5) return 'ARTIFACT_HORN3';
		if (charge >= 2) return 'ARTIFACT_HORN2';
		return 'ARTIFACT_HORN1';
	}
	// DriedRose.upgrade switches at resulting levels 5 and 10.
	if (item.id === 'rose') {
		if (level >= 10) return 'ARTIFACT_ROSE3';
		if (level >= 5) return 'ARTIFACT_ROSE2';
		return 'ARTIFACT_ROSE1';
	}
	let sourceClass = item.sourceClass?.split('.').at(-1)?.toLowerCase();
	if (item.id === 'startingWeapon') sourceClass = STARTING_WEAPON_CLASS[scene.heroClass];
	if (item.id === 'seed') sourceClass = normalizePlantKindName(item.sourceClass);
	if (item.sourceClass === 'TippedDart') sourceClass = nameClass(tippedDartNameKey(item.tippedSeed));
	const key = ITEM_KEYS[item.id] ?? (item.id === 'wand' ? WAND_KEYS[scene.wandType] : undefined);
	const className = sourceClass ?? nameClass(key) ?? '';
	const image = nestedImages[item.id.toLowerCase()] ?? nestedImages[className] ?? classImages.get(className);
	// Potion/Scroll.reset and ExoticPotion/ExoticScroll.reset retain the same
	// dealt colour/rune before AND after identification; never select by identity.
	if (item.id.startsWith('potion') && (!image || image === 'POTION_HOLDER')) {
		const label = scene.appearances.appearanceOf('potion', appearanceKindOf(item.id)).split('.').at(-1)!.toUpperCase();
		return `${potionRegularCounterpart(item.id) === undefined ? 'POTION' : 'EXOTIC'}_${label}`;
	}
	if (item.id.startsWith('scroll') && (!image || image === 'SCROLL_HOLDER')) {
		const label = scene.appearances.appearanceOf('scroll', appearanceKindOf(item.id)).split('.').at(-1)!.toUpperCase();
		return `${scrollRegularCounterpart(item.id) === undefined ? 'SCROLL' : 'EXOTIC'}_${label}`;
	}
	// Java rings wear a shuffled gem; the port does not deal ring appearances.
	// Keep its existing generic ring rather than inventing a gem/identity mapping.
	if (item.id.startsWith('ring_') || image === 'RING_HOLDER' || image === 'SOMETHING') return undefined;
	// Pasty.reset chooses holiday-specific food art. Holiday names/effects are
	// not modeled by the port, so its ordinary PASTY image remains here too.
	return image;
}

export function itemInfoTexture(scene: DungeonScene, heap: GroundItem): Texture | undefined {
	// Java ItemSprite also runs glowing/emitter effects (including cooked fruit).
	// This static header currently supplies art/crops only; effect timing remains
	// unported rather than borrowing the map sprite's transient tint or emitters.
	const image = itemImage(scene, heap);
	if (image === undefined) {
		// Legacy/scripted heaps may lack a concrete Java class. Their existing
		// gameplay icon remains the stated fallback, not a guessed class image.
		return scene.spriteFor.get(heap.id)?.texture;
	}
	const crop = frames.get(image);
	if (!crop) throw new Error(`Unmapped item-info image: ${image}`);
	let texture = textures.get(image);
	if (!texture) {
		texture = new Texture({ source: runState.sprites.itemInfo.source,
			frame: new Rectangle((crop.frame % 16) * 16, Math.floor(crop.frame / 16) * 16, crop.width, crop.height) });
		textures.set(image, texture);
	}
	return texture;
}
