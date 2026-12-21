import { Gizmo } from './Gizmo';
import { PointF } from '../utils/PointF';
import type { Point } from '../utils/Point';
import * as Matrix from '../glwrap/Matrix';
import { Game } from './Game';

/** anything with a position, a size and a colour transform */
export class Visual extends Gizmo {
	x: number;
	y: number;
	width: number;
	height: number;

	scale = new PointF(1, 1);
	origin = new PointF();

	protected matrix = Matrix.create();

	//colour transform: the shader computes texel * (rm,gm,bm,am) + (ra,ga,ba,aa)
	rm = 1;
	gm = 1;
	bm = 1;
	am = 1;
	ra = 0;
	ga = 0;
	ba = 0;
	aa = 0;

	speed = new PointF();
	acc = new PointF();

	angle = 0;
	angularSpeed = 0;

	//rebuilding the matrix every frame is measurably expensive, so it is only rebuilt when
	//one of the inputs actually changed
	private lastX = NaN;
	private lastY = NaN;
	private lastW = NaN;
	private lastH = NaN;
	private lastA = NaN;
	private lastScale = new PointF(NaN, NaN);
	private lastOrigin = new PointF(NaN, NaN);

	constructor(x: number, y: number, width: number, height: number) {
		super();
		this.x = x;
		this.y = y;
		this.width = width;
		this.height = height;
	}

	override update(): void {
		this.updateMotion();
	}

	override draw(): void {
		if (
			this.lastX !== this.x ||
			this.lastY !== this.y ||
			this.lastW !== this.width ||
			this.lastH !== this.height ||
			this.lastA !== this.angle ||
			this.lastScale.x !== this.scale.x ||
			this.lastScale.y !== this.scale.y ||
			this.lastOrigin.x !== this.origin.x ||
			this.lastOrigin.y !== this.origin.y
		) {
			this.lastX = this.x;
			this.lastY = this.y;
			this.lastW = this.width;
			this.lastH = this.height;
			this.lastA = this.angle;
			this.lastScale.set(this.scale.x, this.scale.y);
			this.lastOrigin.set(this.origin.x, this.origin.y);

			this.updateMatrix();
		}
	}

	protected updateMatrix(): void {
		Matrix.setIdentity(this.matrix);
		Matrix.translate(this.matrix, this.x, this.y);
		if (this.origin.x !== 0 || this.origin.y !== 0) {
			Matrix.translate(this.matrix, this.origin.x, this.origin.y);
		}
		if (this.angle !== 0) {
			Matrix.rotate(this.matrix, this.angle);
		}
		if (this.scale.x !== 1 || this.scale.y !== 1) {
			Matrix.scale(this.matrix, this.scale.x, this.scale.y);
		}
		if (this.origin.x !== 0 || this.origin.y !== 0) {
			Matrix.translate(this.matrix, -this.origin.x, -this.origin.y);
		}
	}

	point(): PointF {
		return new PointF(this.x, this.y);
	}

	setPoint(p: PointF | Point): void {
		this.x = p.x;
		this.y = p.y;
	}

	center(): PointF {
		return new PointF(this.x + this.realWidth() / 2, this.y + this.realHeight() / 2);
	}

	setCenter(p: PointF): void {
		this.x = p.x - this.realWidth() / 2;
		this.y = p.y - this.realHeight() / 2;
	}

	/** the point that would centre `v` on this visual */
	centerOf(v: Visual): PointF {
		return new PointF(
			this.x + (this.realWidth() - v.realWidth()) / 2,
			this.y + (this.realHeight() - v.realHeight()) / 2
		);
	}

	originToCenter(): void {
		this.origin.set(this.width / 2, this.height / 2);
	}

	/** width after scaling; the java engine calls this width() and the field width */
	realWidth(): number {
		return this.width * this.scale.x;
	}

	realHeight(): number {
		return this.height * this.scale.y;
	}

	protected updateMotion(): void {
		if (this.acc.x !== 0) this.speed.x += this.acc.x * Game.elapsed;
		if (this.speed.x !== 0) this.x += this.speed.x * Game.elapsed;

		if (this.acc.y !== 0) this.speed.y += this.acc.y * Game.elapsed;
		if (this.speed.y !== 0) this.y += this.speed.y * Game.elapsed;

		if (this.angularSpeed !== 0) this.angle += this.angularSpeed * Game.elapsed;
	}

	setAlpha(value: number): void {
		this.am = value;
		this.aa = 0;
	}

	alpha(): number {
		return this.am + this.aa;
	}

	invert(): void {
		this.rm = this.gm = this.bm = -1;
		this.ra = this.ga = this.ba = 1;
	}

	lightness(value: number): void {
		if (value < 0.5) {
			this.rm = this.gm = this.bm = value * 2;
			this.ra = this.ga = this.ba = 0;
		} else {
			this.rm = this.gm = this.bm = 2 - value * 2;
			this.ra = this.ga = this.ba = value * 2 - 1;
		}
	}

	brightness(value: number): void {
		this.rm = this.gm = this.bm = value;
	}

	tint(r: number, g: number, b: number, strength: number): void {
		this.rm = this.gm = this.bm = 1 - strength;
		this.ra = r * strength;
		this.ga = g * strength;
		this.ba = b * strength;
	}

	tintRGB(color: number, strength: number): void {
		this.tint(
			((color >> 16) & 0xff) / 255,
			((color >> 8) & 0xff) / 255,
			(color & 0xff) / 255,
			strength
		);
	}

	/** colour with an alpha component, e.g. 0x80ff0000 is red at half strength */
	tintARGB(color: number): void {
		this.tintRGB(color & 0xffffff, ((color >> 24) & 0xff) / 0xff);
	}

	color(r: number, g: number, b: number): void {
		this.rm = this.gm = this.bm = 0;
		this.ra = r;
		this.ga = g;
		this.ba = b;
	}

	colorRGB(color: number): void {
		this.color(((color >> 16) & 0xff) / 255, ((color >> 8) & 0xff) / 255, (color & 0xff) / 255);
	}

	hardlight(r: number, g: number, b: number): void {
		this.ra = this.ga = this.ba = 0;
		this.rm = r;
		this.gm = g;
		this.bm = b;
	}

	hardlightRGB(color: number): void {
		this.hardlight(
			((color >> 16) & 0xff) / 255,
			((color >> 8) & 0xff) / 255,
			(color & 0xff) / 255
		);
	}

	resetColor(): void {
		this.rm = this.gm = this.bm = this.am = 1;
		this.ra = this.ga = this.ba = this.aa = 0;
	}

	overlapsPoint(x: number, y: number): boolean {
		return (
			x >= this.x &&
			x < this.x + this.width * this.scale.x &&
			y >= this.y &&
			y < this.y + this.height * this.scale.y
		);
	}

	overlapsScreenPoint(x: number, y: number): boolean {
		const c = this.camera();
		if (c === null || !c.hitTest(x, y)) return false;

		const p = c.screenToCamera(x, y);
		return this.overlapsPoint(p.x, p.y);
	}

	/** true if the bounding box intersects the camera's bounds */
	override isVisible(): boolean {
		const c = this.camera();
		if (c === null || !this.visible) return false;

		//the checks below ignore rotation, so a rotated visual is always assumed visible
		if (this.angle !== 0) return true;

		if (this.x > c.scroll.x + c.width) return false;
		if (!(this.x >= c.scroll.x || this.x + this.realWidth() >= c.scroll.x)) return false;

		if (this.y > c.scroll.y + c.height) return false;
		if (!(this.y >= c.scroll.y || this.y + this.realHeight() >= c.scroll.y)) return false;

		return true;
	}
}
