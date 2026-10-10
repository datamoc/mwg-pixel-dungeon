import { Rectangle, Texture } from 'mwg/two-d/pixi-interop';
import { runState } from '../runState';

/**
 * `ItemSpriteSheet.assignItemRect` (tag `v3.3.8`) cuts most item frames down to a rect anchored at the
 * 16x16 cell's top-left, and `ItemSlot.layout()`/`ItemSprite` then centre that smaller sprite in its
 * slot. The art itself sits top-left in the cell, so drawing the whole 16x16 cell centred (what the
 * bag did) leaves a small item visibly off-centre.
 *
 * This port's `items.png` is an older atlas whose cell indices do not line up with the tag's constants,
 * so the per-item width/height table cannot be applied by index. The crop is read from the pixels
 * instead: the smallest top-left-anchored rect holding every non-transparent pixel of the cell, which
 * is the rect Java's table encodes whenever it is tight (a hand-written rect with extra padding keeps
 * that padding in Java and loses it here - a stated approximation, see `coverage/rows-ui-visual-audio-and-i18n.md`).
 */
const CELL = 16;
const COLUMNS = 16;
const cropByFrame = new Map<number, { width: number; height: number }>();
const textureByFrame = new Map<number, Texture>();
let pixels: Uint8ClampedArray | null | undefined;

function sheetPixels(): Uint8ClampedArray | null {
	if (pixels !== undefined) return pixels;
	pixels = null;
	const source = runState.sprites.items.source as { resource?: CanvasImageSource; width: number; height: number };
	const resource = source.resource;
	if (!resource || typeof document === 'undefined') return pixels;
	const canvas = document.createElement('canvas');
	canvas.width = source.width; canvas.height = source.height;
	const context = canvas.getContext('2d', { willReadFrequently: true });
	if (!context) return pixels;
	try {
		context.drawImage(resource, 0, 0);
		pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
	} catch {
		pixels = null; //a tainted canvas: fall back to the full cell
	}
	return pixels;
}

/** Width/height of the top-left-anchored rect around the cell's opaque pixels (the full cell when unreadable or empty). */
export function itemCrop(frame: number): { width: number; height: number } {
	const cached = cropByFrame.get(frame);
	if (cached) return cached;
	let width = CELL, height = CELL;
	const data = sheetPixels();
	if (data) {
		const sheetWidth = runState.sprites.items.source.width;
		const left = (frame % COLUMNS) * CELL, top = Math.floor(frame / COLUMNS) * CELL;
		let maxX = -1, maxY = -1;
		for (let y = 0; y < CELL; y++) {
			for (let x = 0; x < CELL; x++) {
				if (data[((top + y) * sheetWidth + left + x) * 4 + 3]! > 0) { if (x > maxX) maxX = x; if (y > maxY) maxY = y; }
			}
		}
		if (maxX >= 0) { width = maxX + 1; height = maxY + 1; }
	}
	const crop = { width, height };
	cropByFrame.set(frame, crop);
	return crop;
}

/** The frame's texture cut to its crop; centre it with `itemCropOffset`. */
export function itemTexture(frame: number): Texture {
	let texture = textureByFrame.get(frame);
	if (!texture) {
		const { width, height } = itemCrop(frame);
		texture = new Texture({ source: runState.sprites.items.source,
			frame: new Rectangle((frame % COLUMNS) * CELL, Math.floor(frame / COLUMNS) * CELL, width, height) });
		textureByFrame.set(frame, texture);
	}
	return texture;
}

/** Where a cropped item sprite goes so it is centred in a `boxWidth` x `boxHeight` box. */
export function itemCropOffset(frame: number, boxWidth: number, boxHeight: number): { x: number; y: number } {
	const { width, height } = itemCrop(frame);
	return { x: Math.floor((boxWidth - width) / 2), y: Math.floor((boxHeight - height) / 2) };
}

/** `ItemSprite.perspectiveRaise` (tag `v3.3.8`): a heap's sprite stands 5 px above its cell's bottom edge. */
const HEAP_RAISE = 5;

/**
 * Where a heap's cropped sprite goes in its `tile`-px cell, as `ItemSprite.worldToCamera` places it:
 * centred horizontally, bottom edge `HEAP_RAISE` px above the cell's bottom (`(cell + 1) * tile - height - raise`).
 */
export function heapSpriteOffset(frame: number, tile: number): { x: number; y: number } {
	const { width, height } = itemCrop(frame);
	return { x: Math.floor((tile - width) / 2), y: tile - height - HEAP_RAISE };
}
