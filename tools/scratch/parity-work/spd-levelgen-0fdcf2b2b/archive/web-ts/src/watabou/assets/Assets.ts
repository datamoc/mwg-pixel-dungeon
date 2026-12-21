/**
 * Asset access.
 *
 * Resources are compiled at build time into scripts that load before the game does
 * (`dist/assets/*.js`), so by the time any game code runs, every byte is already in
 * memory. `boot()` then decodes all of it once, up front.
 *
 * The point of that is compatibility with the Java source: after boot, looking up a
 * texture or a message is an ordinary synchronous call, exactly as it is on the other
 * platforms. Nothing in the ported game code has to know that a browser loads things
 * asynchronously.
 */

declare global {
	interface Window {
		__SPD_ASSETS__?: Record<string, string>;
		__SPD_MESSAGES__?: Record<string, Record<string, string>>;
	}
}

const IMAGE_EXTENSIONS = ['.png', '.jpg', '.jpeg'];

const images = new Map<string, HTMLImageElement>();
let booted = false;

function assets(): Record<string, string> {
	return window.__SPD_ASSETS__ ?? {};
}

export function paths(): string[] {
	return Object.keys(assets());
}

export function has(path: string): boolean {
	return path in assets();
}

/** the raw source for an asset, usable as an <img> or <audio> src */
export function url(path: string): string {
	const found = assets()[path];
	if (found === undefined) {
		throw new Error(`no such asset: ${path}`);
	}
	return found;
}

/**
 * Decodes every packaged image once.
 *
 * This is the only asynchronous step in the whole engine. It runs before the first scene
 * exists, so everything after it can stay synchronous.
 */
export async function boot(onProgress?: (done: number, total: number) => void): Promise<void> {
	if (booted) return;

	const toDecode = paths().filter((p) => IMAGE_EXTENSIONS.some((ext) => p.endsWith(ext)));
	let done = 0;

	await Promise.all(
		toDecode.map(
			(path) =>
				new Promise<void>((resolve, reject) => {
					const img = new Image();
					img.onload = () => {
						images.set(path, img);
						onProgress?.(++done, toDecode.length);
						resolve();
					};
					img.onerror = () => reject(new Error(`could not decode image: ${path}`));
					img.src = url(path);
				})
		)
	);

	booted = true;
}

/** a decoded image; synchronous, because boot() has already done the decoding */
export function image(path: string): HTMLImageElement {
	const found = images.get(path);
	if (!found) {
		if (!booted) throw new Error('Assets.boot() has not finished yet');
		throw new Error(`no such image asset: ${path}`);
	}
	return found;
}

/** the compiled message tables, keyed by locale then by message key */
export function messages(): Record<string, Record<string, string>> {
	return window.__SPD_MESSAGES__ ?? {};
}
