import { RectF } from '../utils/RectF';
import * as TextureCache from '../gltextures/TextureCache';
import type { SmartTexture } from '../gltextures/SmartTexture';

const FULL = new RectF(0, 0, 1, 1);

/**
 * Names the frames within a sprite sheet.
 *
 * Almost every sheet in the game is a regular grid, so the common case is
 * `new TextureFilm(path, w, h)`, which numbers the cells left to right, top to bottom.
 */
export class TextureFilm {
	private texWidth: number;
	private texHeight: number;

	protected frames = new Map<unknown, RectF>();

	private constructor(texWidth: number, texHeight: number) {
		this.texWidth = texWidth;
		this.texHeight = texHeight;
	}

	/** the whole texture as a single unnamed frame */
	static whole(tx: string | SmartTexture): TextureFilm {
		const texture = TextureCache.get(tx);
		const film = new TextureFilm(texture.width, texture.height);
		film.add(null, FULL);
		return film;
	}

	/** a regular grid of cells, numbered from 0 */
	static grid(tx: string | SmartTexture, width: number, height?: number): TextureFilm {
		const texture = TextureCache.get(tx);
		const film = new TextureFilm(texture.width, texture.height);
		const h = height ?? texture.height;

		const uw = width / film.texWidth;
		const vh = h / film.texHeight;
		const cols = Math.trunc(film.texWidth / width);
		const rows = Math.trunc(film.texHeight / h);

		for (let i = 0; i < rows; i++) {
			for (let j = 0; j < cols; j++) {
				film.add(i * cols + j, new RectF(j * uw, i * vh, (j + 1) * uw, (i + 1) * vh));
			}
		}
		return film;
	}

	/** a grid carved out of one frame of another film */
	static subGrid(atlas: TextureFilm, key: unknown, width: number, height: number): TextureFilm {
		const film = new TextureFilm(atlas.texWidth, atlas.texHeight);

		const patch = atlas.get(key);
		if (!patch) throw new Error(`no such frame in the atlas: ${String(key)}`);

		const uw = width / film.texWidth;
		const vh = height / film.texHeight;
		const cols = Math.trunc(atlas.widthOf(patch) / width);
		const rows = Math.trunc(atlas.heightOf(patch) / height);

		for (let i = 0; i < rows; i++) {
			for (let j = 0; j < cols; j++) {
				const rect = new RectF(j * uw, i * vh, (j + 1) * uw, (i + 1) * vh);
				film.add(i * cols + j, rect.shift(patch.left, patch.top));
			}
		}
		return film;
	}

	add(id: unknown, rect: RectF): void {
		this.frames.set(id, rect);
	}

	/** adds a frame given in texture pixels rather than uv coordinates */
	addPixels(id: unknown, left: number, top: number, right: number, bottom: number): void {
		this.frames.set(
			id,
			new RectF(left / this.texWidth, top / this.texHeight, right / this.texWidth, bottom / this.texHeight)
		);
	}

	get(id: unknown): RectF | undefined {
		return this.frames.get(id);
	}

	widthOf(frame: RectF): number {
		return frame.width() * this.texWidth;
	}

	heightOf(frame: RectF): number {
		return frame.height() * this.texHeight;
	}
}
