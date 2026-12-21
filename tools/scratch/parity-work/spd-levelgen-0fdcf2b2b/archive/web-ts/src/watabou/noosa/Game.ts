import { Scene } from './Scene';
import { Camera } from './Camera';
import { init as initGL, gl } from '../glwrap/gl';
import * as Blending from '../glwrap/Blending';
import * as Quad from '../glwrap/Quad';
import { Vertexbuffer } from '../glwrap/Vertexbuffer';
import { Texture } from '../glwrap/Texture';
import * as TextureCache from '../gltextures/TextureCache';
import { Script } from '../glscripts/Script';
import { NoosaScript } from './NoosaScript';
import { NoosaScriptNoLighting } from './NoosaScriptNoLighting';

export type SceneClass = new () => Scene;

/**
 * The game loop and the owner of the GL context.
 *
 * The Java version implements libGDX's ApplicationListener; here the same phases are
 * driven by requestAnimationFrame and a ResizeObserver.
 */
export class Game {
	static instance: Game | null = null;

	//logical size the game draws at, in css pixels
	static width = 0;
	static height = 0;

	//size of the drawing buffer, which is larger on hidpi displays
	static backBufferWidth = 0;
	static backBufferHeight = 0;

	static density = 1;

	static version = '';
	static versionCode = 0;

	static timeScale = 1;
	static elapsed = 0;
	static timeTotal = 0;
	static realTime = 0;

	private canvas: HTMLCanvasElement;

	private scene: Scene | null = null;
	private sceneClass: SceneClass;
	private requestedSceneClass: SceneClass | null;

	private lastFrame = 0;
	private running = false;
	private frameHandle = 0;

	constructor(canvas: HTMLCanvasElement, sceneClass: SceneClass) {
		this.canvas = canvas;
		this.sceneClass = sceneClass;
		this.requestedSceneClass = sceneClass;
		Game.instance = this;
	}

	async start(): Promise<void> {
		initGL(this.canvas);

		Game.density = window.devicePixelRatio || 1;
		this.resize();

		Blending.useDefault();
		Quad.setupIndices();
		gl().clearColor(0, 0, 0, 1);

		//a lost context invalidates every texture and buffer, so both are re-uploaded
		this.canvas.addEventListener('webglcontextlost', (e) => {
			e.preventDefault();
			this.running = false;
		});
		this.canvas.addEventListener('webglcontextrestored', () => {
			Texture.clear();
			Script.reset();
			Blending.useDefault();
			Quad.setupIndices();
			TextureCache.reload();
			Vertexbuffer.reload();
			this.running = true;
		});

		new ResizeObserver(() => this.resize()).observe(this.canvas);

		this.switchSceneNow();

		this.running = true;
		this.lastFrame = performance.now();
		this.frameHandle = requestAnimationFrame(this.frame);
	}

	private resize(): void {
		const rect = this.canvas.getBoundingClientRect();
		const width = Math.max(1, Math.round(rect.width));
		const height = Math.max(1, Math.round(rect.height));

		if (width === Game.width && height === Game.height) return;

		Game.width = width;
		Game.height = height;

		//draw at the display's real resolution so pixel art lands on whole device pixels
		Game.backBufferWidth = Math.round(width * Game.density);
		Game.backBufferHeight = Math.round(height * Game.density);
		this.canvas.width = Game.backBufferWidth;
		this.canvas.height = Game.backBufferHeight;

		if (this.scene !== null) {
			//the scene is rebuilt at the new size, as the java version does
			this.requestedSceneClass = this.sceneClass;
		}
	}

	private frame = (now: number): void => {
		this.frameHandle = requestAnimationFrame(this.frame);
		if (!this.running) return;

		//a tab that was in the background can report a huge delta, which would teleport
		//everything that moves; clamp it to something a slow frame could plausibly be
		const delta = Math.min((now - this.lastFrame) / 1000, 0.25);
		this.lastFrame = now;

		Game.elapsed = Game.timeScale * delta;
		Game.timeTotal += Game.elapsed;
		Game.realTime = Date.now();

		if (this.requestedSceneClass !== null) {
			const requested = this.requestedSceneClass;
			this.requestedSceneClass = null;
			this.switchSceneNow(requested);
		}

		if (this.scene === null) return;

		NoosaScript.get().resetCamera();
		NoosaScriptNoLighting.get().resetCamera();

		gl().viewport(0, 0, Game.backBufferWidth, Game.backBufferHeight);
		gl().disable(gl().SCISSOR_TEST);
		gl().clear(gl().COLOR_BUFFER_BIT);

		this.scene.draw();

		gl().disable(gl().SCISSOR_TEST);

		this.scene.update();
		Camera.updateAll();
	};

	private switchSceneNow(sceneClass: SceneClass = this.sceneClass): void {
		this.sceneClass = sceneClass;

		Camera.reset();

		this.scene?.destroy();
		//any vertex buffers the old scene left behind belong to nothing now
		Vertexbuffer.clear();

		const scene = new sceneClass();
		this.scene = scene;
		scene.create();

		Game.elapsed = 0;
		Game.timeScale = 1;
		Game.timeTotal = 0;
		this.lastFrame = performance.now();
	}

	static switchScene(c: SceneClass): void {
		if (Game.instance) {
			Game.instance.requestedSceneClass = c;
		}
	}

	static resetScene(): void {
		if (Game.instance) {
			Game.instance.requestedSceneClass = Game.instance.sceneClass;
		}
	}

	static scene(): Scene | null {
		return Game.instance?.scene ?? null;
	}

	destroy(): void {
		this.running = false;
		cancelAnimationFrame(this.frameHandle);
		this.scene?.destroy();
		this.scene = null;
	}

	static reportException(err: unknown): void {
		console.error(err);
	}
}
