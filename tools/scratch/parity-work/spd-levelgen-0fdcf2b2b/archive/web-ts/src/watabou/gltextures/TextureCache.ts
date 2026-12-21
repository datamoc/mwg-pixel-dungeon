import { SmartTexture } from './SmartTexture';
import { NEAREST, CLAMP } from '../glwrap/Texture';
import * as Assets from '../assets/Assets';

/**
 * The texture cache.
 *
 * `get` is synchronous, matching the Java engine: the image was already decoded by
 * `Assets.boot()`, and the GL upload itself is synchronous, so a texture can be created
 * the first time something asks for it. Ported game code needs no loading step of its own.
 */
const all = new Map<string, SmartTexture>();

export function get(src: string | SmartTexture): SmartTexture {
	if (src instanceof SmartTexture) return src;

	let texture = all.get(src);
	if (!texture) {
		texture = new SmartTexture(Assets.image(src), NEAREST, CLAMP, false);
		all.set(src, texture);
	}
	return texture;
}

export function isLoaded(path: string): boolean {
	return all.has(path);
}

/** registers a texture the game built itself, under a key of its own choosing */
export function add(key: string, texture: SmartTexture): SmartTexture {
	all.set(key, texture);
	return texture;
}

export function remove(key: string): void {
	const texture = all.get(key);
	if (texture) {
		texture.delete();
		all.delete(key);
	}
}

export function clear(): void {
	for (const texture of all.values()) {
		texture.delete();
	}
	all.clear();
}

/** re-uploads every texture after the GL context has been lost and restored */
export function reload(): void {
	for (const texture of all.values()) {
		texture.reload();
	}
}
