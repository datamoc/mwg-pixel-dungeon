import { Image } from './Image';
import { Game } from './Game';
import type { RectF } from '../utils/RectF';
import type { TextureFilm } from './TextureFilm';
import type { SmartTexture } from '../gltextures/SmartTexture';

/** an animated Image: every character and most effects in the game are one of these */
export class MovieClip extends Image {
	protected curAnim: Animation | null = null;
	protected curFrame = 0;
	protected frameTimer = 0;
	protected finished = false;

	paused = false;

	listener: ((anim: Animation) => void) | null = null;

	constructor(src?: string | SmartTexture | Image) {
		super(src);
	}

	override update(): void {
		super.update();
		if (!this.paused) {
			this.updateAnimation();
		}
	}

	looping(): boolean {
		return this.curAnim !== null && this.curAnim.looped;
	}

	protected updateAnimation(): void {
		const anim = this.curAnim;
		if (anim === null || anim.delay <= 0 || (!anim.looped && this.finished)) {
			return;
		}

		const lastFrame = this.curFrame;

		this.frameTimer += Game.elapsed;
		while (this.frameTimer > anim.delay) {
			this.frameTimer -= anim.delay;
			if (this.curFrame >= anim.frames.length - 1) {
				this.curFrame = anim.looped ? 0 : anim.frames.length - 1;
				this.finished = true;
				if (this.listener !== null) {
					this.listener(anim);
					//the listener is free to start another animation, or none at all
					if (this.curAnim === null) return;
				}
			} else {
				this.curFrame++;
			}
		}

		if (this.curFrame !== lastFrame) {
			this.frame(anim.frames[this.curFrame]);
		}
	}

	play(anim: Animation | null, force = false): void {
		if (!force && this.curAnim !== null && this.curAnim === anim && (this.curAnim.looped || !this.finished)) {
			return;
		}

		this.curAnim = anim;
		this.curFrame = 0;
		this.finished = false;
		this.frameTimer = 0;

		if (anim !== null) {
			this.frame(anim.frames[this.curFrame]);
		}
	}
}

export class Animation {
	delay: number;
	looped: boolean;
	frames: RectF[] = [];

	constructor(fps: number, looped: boolean) {
		this.delay = 1 / fps;
		this.looped = looped;
	}

	/** picks frames out of a film by key, the way every sprite in the game declares them */
	setFrames(film: TextureFilm, ...keys: unknown[]): this {
		this.frames = keys.map((key) => {
			const frame = film.get(key);
			if (!frame) throw new Error(`no such frame in the film: ${String(key)}`);
			return frame;
		});
		return this;
	}

	setRects(...frames: RectF[]): this {
		this.frames = frames;
		return this;
	}

	clone(): Animation {
		return new Animation(Math.round(1 / this.delay), this.looped).setRects(...this.frames);
	}
}
