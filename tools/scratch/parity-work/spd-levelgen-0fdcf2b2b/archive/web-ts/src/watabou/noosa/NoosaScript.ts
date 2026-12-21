import { Script } from '../glscripts/Script';
import { Attribute, Uniform } from '../glwrap/Program';
import { Vertexbuffer } from '../glwrap/Vertexbuffer';
import * as Quad from '../glwrap/Quad';
import { gl } from '../glwrap/gl';
import { Camera } from './Camera';
import { Game } from './Game';

/**
 * The shader everything is drawn with.
 *
 * It takes a texel and applies the per-visual colour transform: texel * uColorM + uColorA.
 * That one operation covers tinting, fading, flashing white on hit, and the darkness of
 * unlit tiles, which is why the whole game needs so few shaders.
 */
export class NoosaScript extends Script {
	readonly aXY: Attribute;
	readonly aUV: Attribute;
	readonly uModel: Uniform;
	readonly uCamera: Uniform;
	readonly uColorM: Uniform;
	readonly uColorA: Uniform;
	readonly uTex: Uniform;

	private lastCamera: Camera | null = null;

	//one scratch buffer per script, reused for draws that do not own a Vertexbuffer
	private scratchVertices: Vertexbuffer | null = null;
	private scratchCapacity = 0;

	constructor() {
		super();
		this.compile(this.shader());

		this.aXY = this.attribute('aXYZW');
		this.aUV = this.attribute('aUV');
		this.uModel = this.uniform('uModel');
		this.uCamera = this.uniform('uCamera');
		this.uColorM = this.uniform('uColorM');
		this.uColorA = this.uniform('uColorA');
		this.uTex = this.uniform('uTex');

		this.aXY.enable();
		this.aUV.enable();
	}

	override use(): void {
		super.use();
		this.aXY.enable();
		this.aUV.enable();
	}

	/**
	 * WebGL has no client-side vertex arrays, so vertex data always goes through a buffer
	 * on the GPU. The desktop build can point straight at a java array here.
	 */
	private bindVertices(vertices: Float32Array): void {
		if (this.scratchVertices === null || this.scratchCapacity < vertices.length) {
			this.scratchVertices?.delete();
			this.scratchVertices = new Vertexbuffer(vertices);
			this.scratchCapacity = vertices.length;
		} else {
			this.scratchVertices.updateVertices(vertices);
		}
		this.scratchVertices.updateGLData();

		this.scratchVertices.bind();
		this.aXY.vertexBuffer(2, 4, 0);
		this.aUV.vertexBuffer(2, 4, 2);
		this.scratchVertices.release();
	}

	drawQuad(source: Float32Array | Vertexbuffer): void {
		if (source instanceof Vertexbuffer) {
			source.updateGLData();
			source.bind();
			this.aXY.vertexBuffer(2, 4, 0);
			this.aUV.vertexBuffer(2, 4, 2);
			source.release();
		} else {
			this.bindVertices(source);
		}

		Quad.bindIndices();
		gl().drawElements(gl().TRIANGLES, Quad.SIZE, gl().UNSIGNED_SHORT, 0);
	}

	drawQuadSet(source: Float32Array | Vertexbuffer, length: number, offset = 0): void {
		if (length === 0) return;

		if (source instanceof Vertexbuffer) {
			source.updateGLData();
			source.bind();
			this.aXY.vertexBuffer(2, 4, 0);
			this.aUV.vertexBuffer(2, 4, 2);
			source.release();
		} else {
			this.bindVertices(source);
		}

		Quad.bindIndices();
		gl().drawElements(
			gl().TRIANGLES,
			Quad.SIZE * length,
			gl().UNSIGNED_SHORT,
			//element offsets are in bytes, and an index is 2 of them
			Quad.SIZE * 2 * offset
		);
	}

	lighting(rm: number, gm: number, bm: number, am: number, ra: number, ga: number, ba: number, aa: number): void {
		this.uColorM.value4f(rm, gm, bm, am);
		this.uColorA.value4f(ra, ga, ba, aa);
	}

	resetCamera(): void {
		this.lastCamera = null;
	}

	camera(camera: Camera | null): void {
		const cam = camera ?? Camera.main;
		if (cam !== this.lastCamera) {
			this.lastCamera = cam;
			this.uCamera.valueM4(cam.matrix);

			if (!cam.fullScreen) {
				gl().enable(gl().SCISSOR_TEST);

				//the canvas backing store can be larger than the logical size on hidpi
				//displays, and scissor rectangles are in real pixels while everything else
				//is in logical ones
				const xScale = Game.backBufferWidth / Game.width;
				const yScale = Game.backBufferHeight / Game.height;

				gl().scissor(
					Math.round(cam.x * xScale),
					Math.round((Game.height - cam.screenHeight - cam.y) * yScale),
					Math.round(cam.screenWidth * xScale),
					Math.round(cam.screenHeight * yScale)
				);
			} else {
				gl().disable(gl().SCISSOR_TEST);
			}
		}
	}

	static get(): NoosaScript {
		return Script.use(NoosaScript);
	}

	protected shader(): string {
		return SHADER;
	}
}

const SHADER =
	//vertex shader
	'uniform mat4 uCamera;\n' +
	'uniform mat4 uModel;\n' +
	'attribute vec4 aXYZW;\n' +
	'attribute vec2 aUV;\n' +
	'varying vec2 vUV;\n' +
	'void main() {\n' +
	'  gl_Position = uCamera * uModel * aXYZW;\n' +
	'  vUV = aUV;\n' +
	'}\n' +
	//this line separates the two stages, see Program.compile
	'//\n' +
	//fragment shader
	'#ifdef GL_ES\n' +
	'  precision mediump float;\n' +
	'#endif\n' +
	'varying vec2 vUV;\n' +
	'uniform sampler2D uTex;\n' +
	'uniform vec4 uColorM;\n' +
	'uniform vec4 uColorA;\n' +
	'void main() {\n' +
	'  gl_FragColor = texture2D( uTex, vUV ) * uColorM + uColorA;\n' +
	'}\n';
