import { Texture, NEAREST, CLAMP } from '../glwrap/Texture';
import { RectF } from '../utils/RectF';

/**
 * A texture that remembers the image it was built from, so it can be re-uploaded after a
 * lost GL context and can be read back pixel by pixel.
 *
 * Reading pixels needs a 2D canvas copy: unlike libGDX's Pixmap there is no CPU-side
 * buffer once an image is decoded. The copy is made lazily, because most textures are
 * never read.
 */
export class SmartTexture extends Texture {
	width = 0;
	height = 0;

	fModeMin: number;
	fModeMax: number;

	wModeH: number;
	wModeV: number;

	image: TexImageSource | null;

	private pixelData: ImageData | null = null;

	constructor(image: TexImageSource, filtering = NEAREST, wrapping = CLAMP, premultiplied = false) {
		super();

		this.image = image;
		const size = sizeOf(image);
		this.width = size.width;
		this.height = size.height;
		this.fModeMin = this.fModeMax = filtering;
		this.wModeH = this.wModeV = wrapping;
		this.premultiplied = premultiplied;
	}

	protected override generate(): void {
		super.generate();
		this.bitmap(this.image!);
		this.filter(this.fModeMin, this.fModeMax);
		this.wrap(this.wModeH, this.wModeV);
	}

	override filter(minMode: number, maxMode: number): void {
		this.fModeMin = minMode;
		this.fModeMax = maxMode;
		if (this.id !== null) super.filter(minMode, maxMode);
	}

	override wrap(s: number, t: number): void {
		this.wModeH = s;
		this.wModeV = t;
		if (this.id !== null) super.wrap(s, t);
	}

	override bitmap(image: TexImageSource): void {
		super.bitmap(image);

		this.image = image;
		const size = sizeOf(image);
		this.width = size.width;
		this.height = size.height;
		this.pixelData = null;
	}

	/** returns the pixel at x,y as 0xAARRGGBB, matching the java Pixmap convention */
	getPixel(x: number, y: number): number {
		const data = this.readPixels();
		const i = (y * this.width + x) * 4;
		const r = data.data[i];
		const g = data.data[i + 1];
		const b = data.data[i + 2];
		const a = data.data[i + 3];
		return ((a << 24) | (r << 16) | (g << 8) | b) >>> 0;
	}

	private readPixels(): ImageData {
		if (this.pixelData) return this.pixelData;
		if (!this.image) throw new Error('this texture no longer holds its source image');

		const canvas = document.createElement('canvas');
		canvas.width = this.width;
		canvas.height = this.height;
		const ctx = canvas.getContext('2d', { willReadFrequently: true });
		if (!ctx) throw new Error('could not create a 2d context to read texture pixels');
		ctx.drawImage(this.image as CanvasImageSource, 0, 0);
		this.pixelData = ctx.getImageData(0, 0, this.width, this.height);
		return this.pixelData;
	}

	reload(): void {
		this.id = null;
		this.generate();
	}

	override delete(): void {
		super.delete();
		this.image = null;
		this.pixelData = null;
	}

	uvRect(left: number, top: number, right: number, bottom: number): RectF {
		return new RectF(left / this.width, top / this.height, right / this.width, bottom / this.height);
	}
}

function sizeOf(image: TexImageSource): { width: number; height: number } {
	if (image instanceof HTMLImageElement) {
		return { width: image.naturalWidth, height: image.naturalHeight };
	}
	if (image instanceof HTMLVideoElement) {
		return { width: image.videoWidth, height: image.videoHeight };
	}
	const sized = image as { width: number; height: number };
	return { width: sized.width, height: sized.height };
}
