import { gl } from './gl';

export const NEAREST = 0x2600;
export const LINEAR = 0x2601;

export const REPEAT = 0x2901;
export const MIRROR = 0x8370;
export const CLAMP = 0x812f;

export class Texture {
	id: WebGLTexture | null = null;
	premultiplied = false;

	private static boundId: WebGLTexture | null = null;

	protected generate(): void {
		this.id = gl().createTexture();
	}

	static activate(index: number): void {
		gl().activeTexture(gl().TEXTURE0 + index);
	}

	bind(): void {
		if (this.id === null) {
			this.generate();
		}
		if (this.id !== Texture.boundId) {
			gl().bindTexture(gl().TEXTURE_2D, this.id);
			Texture.boundId = this.id;
		}
	}

	static clear(): void {
		Texture.boundId = null;
	}

	filter(minMode: number, maxMode: number): void {
		this.bind();
		gl().texParameteri(gl().TEXTURE_2D, gl().TEXTURE_MIN_FILTER, minMode);
		gl().texParameteri(gl().TEXTURE_2D, gl().TEXTURE_MAG_FILTER, maxMode);
	}

	wrap(s: number, t: number): void {
		this.bind();
		gl().texParameteri(gl().TEXTURE_2D, gl().TEXTURE_WRAP_S, s);
		gl().texParameteri(gl().TEXTURE_2D, gl().TEXTURE_WRAP_T, t);
	}

	delete(): void {
		if (Texture.boundId === this.id) Texture.boundId = null;
		if (this.id) gl().deleteTexture(this.id);
		this.id = null;
	}

	/** uploads a decoded image; this is where every sprite in the game comes from */
	bitmap(image: TexImageSource): void {
		this.bind();

		// the engine keeps straight alpha and the shader does its own colour maths, so the
		// browser must not premultiply on upload
		gl().pixelStorei(gl().UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
		// images upload with their first row first, matching the java texture coordinates
		gl().pixelStorei(gl().UNPACK_FLIP_Y_WEBGL, false);

		gl().texImage2D(gl().TEXTURE_2D, 0, gl().RGBA, gl().RGBA, gl().UNSIGNED_BYTE, image);

		this.premultiplied = false;
	}

	/** uploads raw RGBA bytes, for textures the game generates rather than loads */
	pixels(w: number, h: number, pixels: Uint8Array): void {
		this.bind();
		gl().pixelStorei(gl().UNPACK_ALIGNMENT, 1);
		gl().texImage2D(gl().TEXTURE_2D, 0, gl().RGBA, w, h, 0, gl().RGBA, gl().UNSIGNED_BYTE, pixels);
	}

	/**
	 * Uploads a single-channel mask, used by the font and tile-mask code.
	 *
	 * The Java version uploads these as GL_ALPHA. That format is gone in WebGL2, and
	 * WebGL2 does not expose texture swizzling either, so the mask is expanded to white
	 * pixels carrying the mask in their alpha. Masks are small and built once, so the
	 * extra memory is not worth a second shader to avoid.
	 */
	alphaPixels(w: number, h: number, pixels: Uint8Array): void {
		const rgba = new Uint8Array(w * h * 4);
		for (let i = 0; i < w * h; i++) {
			rgba[i * 4] = 0xff;
			rgba[i * 4 + 1] = 0xff;
			rgba[i * 4 + 2] = 0xff;
			rgba[i * 4 + 3] = pixels[i];
		}
		this.pixels(w, h, rgba);
	}
}
