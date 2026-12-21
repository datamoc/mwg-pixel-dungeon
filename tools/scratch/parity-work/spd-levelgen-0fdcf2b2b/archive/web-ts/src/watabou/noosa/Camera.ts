import { Gizmo } from './Gizmo';
import { PointF } from '../utils/PointF';
import { Point } from '../utils/Point';
import * as Matrix from '../glwrap/Matrix';
import { Float } from '../utils/Random';
import { Game } from './Game';
import type { Visual } from './Visual';

/**
 * A view onto the scene.
 *
 * The game runs several at once: one for the dungeon that pans and zooms, and a
 * fullscreen one for the interface that never moves.
 */
export class Camera extends Gizmo {
	private static all: Camera[] = [];

	private static invW2 = 0;
	private static invH2 = 0;

	static main: Camera;

	fullScreen = false;

	zoom: number;

	x: number;
	y: number;
	width: number;
	height: number;

	screenWidth: number;
	screenHeight: number;

	matrix = Matrix.create();

	scroll = new PointF();
	centerOffset = new PointF();

	private shakeMagX = 10;
	private shakeMagY = 10;
	private shakeTime = 0;
	private shakeDuration = 1;

	protected shakeX = 0;
	protected shakeY = 0;

	private followTarget: Visual | null = null;
	private panTarget: PointF | null = null;
	//the camera pans fast enough to reach its target in 1/intensity seconds, but the speed
	//keeps decreasing as it closes in, so the real pan takes longer
	private panIntensity = 0;

	//how much of the screen to leave alone when following: 0 keeps the target dead centre
	private followDeadzone = 0;

	constructor(x: number, y: number, width: number, height: number, zoom: number) {
		super();
		this.x = x;
		this.y = y;
		this.width = width;
		this.height = height;
		this.zoom = zoom;
		this.screenWidth = Math.trunc(width * zoom);
		this.screenHeight = Math.trunc(height * zoom);
		this.updateMatrix();
	}

	static reset(newCamera: Camera = Camera.createFullscreen(1)): Camera {
		Camera.invW2 = 2 / Game.width;
		Camera.invH2 = 2 / Game.height;

		for (const c of Camera.all) c.destroy();
		Camera.all.length = 0;

		Camera.main = Camera.add(newCamera);
		return Camera.main;
	}

	static add(camera: Camera): Camera {
		Camera.all.push(camera);
		return camera;
	}

	static remove(camera: Camera): Camera {
		const i = Camera.all.indexOf(camera);
		if (i !== -1) Camera.all.splice(i, 1);
		return camera;
	}

	static updateAll(): void {
		for (const c of Camera.all) {
			if (c.exists && c.active) c.update();
		}
	}

	static createFullscreen(zoom: number): Camera {
		const w = Math.ceil(Game.width / zoom);
		const h = Math.ceil(Game.height / zoom);
		const c = new Camera(
			Math.trunc((Game.width - w * zoom) / 2),
			Math.trunc((Game.height - h * zoom) / 2),
			w,
			h,
			zoom
		);
		c.fullScreen = true;
		return c;
	}

	resize(width: number, height: number): void {
		this.width = width;
		this.height = height;
		this.screenWidth = Math.trunc(width * this.zoom);
		this.screenHeight = Math.trunc(height * this.zoom);
	}

	override update(): void {
		super.update();

		let deadX = 0;
		let deadY = 0;
		if (this.followTarget !== null) {
			this.panTarget = this.followTarget.center().offsetPoint(this.centerOffset);
			deadX = (this.width * this.followDeadzone) / 2;
			deadY = (this.height * this.followDeadzone) / 2;
		}

		if (this.panIntensity > 0 && this.panTarget !== null) {
			const panMove = new PointF();
			panMove.x = this.panTarget.x - (this.scroll.x + this.width / 2);
			panMove.y = this.panTarget.y - (this.scroll.y + this.height / 2);

			if (panMove.x > deadX) panMove.x -= deadX;
			else if (panMove.x < -deadX) panMove.x += deadX;
			else panMove.x = 0;

			if (panMove.y > deadY) panMove.y -= deadY;
			else if (panMove.y < -deadY) panMove.y += deadY;
			else panMove.y = 0;

			panMove.scale(Math.min(1, Game.elapsed * this.panIntensity));
			this.scroll.offsetPoint(panMove);
		}

		this.shakeTime -= Game.elapsed;
		if (this.shakeTime > 0) {
			const damping = this.shakeTime / this.shakeDuration;
			this.shakeX = Float(-this.shakeMagX, +this.shakeMagX) * damping;
			this.shakeY = Float(-this.shakeMagY, +this.shakeMagY) * damping;
		} else {
			this.shakeX = 0;
			this.shakeY = 0;
		}

		this.updateMatrix();
	}

	center(): PointF {
		return new PointF(this.width / 2, this.height / 2);
	}

	hitTest(x: number, y: number): boolean {
		return x >= this.x && y >= this.y && x < this.x + this.screenWidth && y < this.y + this.screenHeight;
	}

	shift(point: PointF): void {
		this.scroll.offsetPoint(point);
		this.panIntensity = 0;
	}

	setCenterOffset(x: number, y: number): void {
		this.scroll.x += x - this.centerOffset.x;
		this.scroll.y += y - this.centerOffset.y;
		if (this.panTarget !== null) {
			this.panTarget.x += x - this.centerOffset.x;
			this.panTarget.y += y - this.centerOffset.y;
		}
		this.centerOffset.set(x, y);
	}

	snapTo(x: number, y: number): void {
		this.scroll.set(x - this.width / 2, y - this.height / 2).offsetPoint(this.centerOffset);
		this.panIntensity = 0;
		this.followTarget = null;
	}

	panTo(dst: PointF, intensity: number): void {
		this.panTarget = dst.offsetPoint(this.centerOffset);
		this.panIntensity = intensity;
		this.followTarget = null;
	}

	panFollow(target: Visual, intensity: number): void {
		this.followTarget = target;
		this.panIntensity = intensity;
	}

	setFollowDeadzone(deadzone: number): void {
		this.followDeadzone = deadzone;
	}

	screenToCamera(x: number, y: number): PointF {
		return new PointF((x - this.x) / this.zoom + this.scroll.x, (y - this.y) / this.zoom + this.scroll.y);
	}

	cameraToScreen(x: number, y: number): Point {
		return new Point(
			Math.trunc((x - this.scroll.x) * this.zoom + this.x),
			Math.trunc((y - this.scroll.y) * this.zoom + this.y)
		);
	}

	/**
	 * Builds the projection directly rather than composing translate/scale calls, because
	 * this runs for every camera every frame. It maps camera space to clip space, with y
	 * pointing down as the game expects.
	 */
	protected updateMatrix(): void {
		this.matrix[0] = +this.zoom * Camera.invW2;
		this.matrix[5] = -this.zoom * Camera.invH2;

		this.matrix[12] = -1 + this.x * Camera.invW2 - (this.scroll.x + this.shakeX) * this.matrix[0];
		this.matrix[13] = +1 - this.y * Camera.invH2 - (this.scroll.y + this.shakeY) * this.matrix[5];
	}

	shake(magnitude: number, duration: number): void {
		this.shakeMagX = this.shakeMagY = magnitude;
		this.shakeTime = this.shakeDuration = duration;
	}
}
