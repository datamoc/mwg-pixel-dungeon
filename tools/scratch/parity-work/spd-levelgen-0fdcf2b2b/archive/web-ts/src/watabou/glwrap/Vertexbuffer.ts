import { gl } from './gl';

/**
 * A GPU-side vertex buffer.
 *
 * WebGL has no client-side vertex arrays, so unlike the desktop build every draw has to
 * go through one of these. Buffers register themselves so a lost GL context can be
 * recovered by re-uploading all of them.
 */
const buffers = new Set<Vertexbuffer>();

export class Vertexbuffer {
	private id: WebGLBuffer | null;
	private vertices: Float32Array;
	private updateStart: number;
	private updateEnd: number;

	constructor(vertices: Float32Array) {
		this.id = gl().createBuffer();
		this.vertices = vertices;
		this.updateStart = 0;
		this.updateEnd = vertices.length;
		buffers.add(this);
	}

	/** flags a range for re-upload; with no arguments, the whole buffer */
	updateVertices(vertices: Float32Array = this.vertices, start = 0, end = vertices.length): void {
		this.vertices = vertices;

		this.updateStart = this.updateStart === -1 ? start : Math.min(start, this.updateStart);
		this.updateEnd = this.updateEnd === -1 ? end : Math.max(end, this.updateEnd);
	}

	updateGLData(): void {
		if (this.updateStart === -1) return;

		this.bind();

		if (this.updateStart === 0 && this.updateEnd === this.vertices.length) {
			gl().bufferData(gl().ARRAY_BUFFER, this.vertices, gl().DYNAMIC_DRAW);
		} else {
			gl().bufferSubData(
				gl().ARRAY_BUFFER,
				this.updateStart * 4,
				this.vertices.subarray(this.updateStart, this.updateEnd)
			);
		}

		this.release();
		this.updateStart = this.updateEnd = -1;
	}

	bind(): void {
		gl().bindBuffer(gl().ARRAY_BUFFER, this.id);
	}

	release(): void {
		gl().bindBuffer(gl().ARRAY_BUFFER, null);
	}

	delete(): void {
		if (this.id) gl().deleteBuffer(this.id);
		this.id = null;
		buffers.delete(this);
	}

	static clear(): void {
		for (const buf of [...buffers]) buf.delete();
	}

	/** re-uploads every buffer, after the GL context has been lost and restored */
	static reload(): void {
		for (const buf of buffers) {
			buf.id = gl().createBuffer();
			buf.updateVertices();
			buf.updateGLData();
		}
	}
}
