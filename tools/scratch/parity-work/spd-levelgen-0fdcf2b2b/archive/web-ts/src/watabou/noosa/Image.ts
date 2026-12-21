import { Visual } from './Visual';
import { RectF } from '../utils/RectF';
import * as Quad from '../glwrap/Quad';
import { Vertexbuffer } from '../glwrap/Vertexbuffer';
import { SmartTexture } from '../gltextures/SmartTexture';
import * as TextureCache from '../gltextures/TextureCache';
import { NoosaScript } from './NoosaScript';

/** a textured quad: the thing almost everything on screen actually is */
export class Image extends Visual {
	texture: SmartTexture | null = null;
	protected frameRect: RectF = new RectF(0, 0, 1, 1);

	flipHorizontal = false;
	flipVertical = false;

	protected vertices = Quad.create();
	protected buffer: Vertexbuffer | null = null;

	protected dirty = true;

	constructor(src?: string | SmartTexture | Image) {
		super(0, 0, 0, 0);

		if (src instanceof Image) {
			this.copy(src);
		} else if (src !== undefined) {
			this.setTexture(src);
		}
	}

	setTexture(tx: string | SmartTexture): void {
		this.texture = TextureCache.get(tx);
		this.frame(new RectF(0, 0, 1, 1));
	}

	frame(frame: RectF): void {
		this.frameRect = frame;

		this.width = frame.width() * this.texture!.width;
		this.height = frame.height() * this.texture!.height;

		this.updateFrame();
		this.updateVertices();
	}

	/** the frame in pixels within the texture, which is how sprite sheets are indexed */
	framePixels(left: number, top: number, width: number, height: number): void {
		this.frame(this.texture!.uvRect(left, top, left + width, top + height));
	}

	getFrame(): RectF {
		return RectF.from(this.frameRect);
	}

	copy(other: Image): void {
		this.texture = other.texture;
		this.frameRect = RectF.from(other.frameRect);

		this.width = other.width;
		this.height = other.height;

		this.scale = other.scale;

		this.updateFrame();
		this.updateVertices();
	}

	protected updateFrame(): void {
		const f = this.frameRect;

		if (this.flipHorizontal) {
			this.vertices[2] = f.right;
			this.vertices[6] = f.left;
			this.vertices[10] = f.left;
			this.vertices[14] = f.right;
		} else {
			this.vertices[2] = f.left;
			this.vertices[6] = f.right;
			this.vertices[10] = f.right;
			this.vertices[14] = f.left;
		}

		if (this.flipVertical) {
			this.vertices[3] = f.bottom;
			this.vertices[7] = f.bottom;
			this.vertices[11] = f.top;
			this.vertices[15] = f.top;
		} else {
			this.vertices[3] = f.top;
			this.vertices[7] = f.top;
			this.vertices[11] = f.bottom;
			this.vertices[15] = f.bottom;
		}

		this.dirty = true;
	}

	protected updateVertices(): void {
		this.vertices[0] = 0;
		this.vertices[1] = 0;

		this.vertices[4] = this.width;
		this.vertices[5] = 0;

		this.vertices[8] = this.width;
		this.vertices[9] = this.height;

		this.vertices[12] = 0;
		this.vertices[13] = this.height;

		this.dirty = true;
	}

	override draw(): void {
		if (this.texture === null || (!this.dirty && this.buffer === null)) {
			return;
		}

		super.draw();

		if (this.dirty) {
			if (this.buffer === null) {
				this.buffer = new Vertexbuffer(this.vertices);
			} else {
				this.buffer.updateVertices(this.vertices);
			}
			this.dirty = false;
		}

		const script = this.script();

		this.texture.bind();

		script.camera(this.camera());

		script.uModel.valueM4(this.matrix);
		script.lighting(this.rm, this.gm, this.bm, this.am, this.ra, this.ga, this.ba, this.aa);

		script.drawQuad(this.buffer!);
	}

	protected script(): NoosaScript {
		return NoosaScript.get();
	}

	override destroy(): void {
		super.destroy();
		this.buffer?.delete();
		this.buffer = null;
	}
}
