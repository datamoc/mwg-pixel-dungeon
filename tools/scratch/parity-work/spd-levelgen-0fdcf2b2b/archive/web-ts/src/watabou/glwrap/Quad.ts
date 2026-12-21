import { gl } from './gl';

/**
 * Quad geometry helpers.
 *
 * A quad is 4 vertices of (x, y, u, v), drawn as two triangles:
 *
 *   0---1
 *   | \ |
 *   3---2
 */

export const VALUES = [0, 1, 2, 0, 2, 3];
export const SIZE = VALUES.length;

/** vertex data for one quad: 4 vertices x (x, y, u, v) */
export function create(): Float32Array {
	return new Float32Array(16);
}

export function createSet(size: number): Float32Array {
	return new Float32Array(size * 16);
}

let indices: Uint16Array | null = null;
let indexSize = 0;
let indexBuffer: WebGLBuffer | null = null;

/** one shared index buffer, large enough for 16k quads in a single draw call */
export function setupIndices(): void {
	//WebGL indices are unsigned shorts, so vertex 4*n+3 must stay under 65536
	const buf = getIndices(0x3fff);
	if (indexBuffer === null) {
		indexBuffer = gl().createBuffer();
	}
	gl().bindBuffer(gl().ELEMENT_ARRAY_BUFFER, indexBuffer);
	gl().bufferData(gl().ELEMENT_ARRAY_BUFFER, buf, gl().STATIC_DRAW);
	gl().bindBuffer(gl().ELEMENT_ARRAY_BUFFER, null);
}

export function bindIndices(): void {
	gl().bindBuffer(gl().ELEMENT_ARRAY_BUFFER, indexBuffer);
}

export function releaseIndices(): void {
	gl().bindBuffer(gl().ELEMENT_ARRAY_BUFFER, null);
}

export function getIndices(size: number): Uint16Array {
	if (size > indexSize) {
		indexSize = size;
		indices = new Uint16Array(size * SIZE);

		let pos = 0;
		const limit = size * 4;
		for (let ofs = 0; ofs < limit; ofs += 4) {
			indices[pos++] = ofs;
			indices[pos++] = ofs + 1;
			indices[pos++] = ofs + 2;
			indices[pos++] = ofs;
			indices[pos++] = ofs + 2;
			indices[pos++] = ofs + 3;
		}
	}
	return indices!;
}

export function fill(
	v: Float32Array,
	x1: number, x2: number, y1: number, y2: number,
	u1: number, u2: number, v1: number, v2: number
): void {
	v[0] = x1;  v[1] = y1;  v[2] = u1;  v[3] = v1;
	v[4] = x2;  v[5] = y1;  v[6] = u2;  v[7] = v1;
	v[8] = x2;  v[9] = y2;  v[10] = u2; v[11] = v2;
	v[12] = x1; v[13] = y2; v[14] = u1; v[15] = v2;
}

export function fillXY(v: Float32Array, x1: number, x2: number, y1: number, y2: number): void {
	v[0] = x1;  v[1] = y1;
	v[4] = x2;  v[5] = y1;
	v[8] = x2;  v[9] = y2;
	v[12] = x1; v[13] = y2;
}

export function fillUV(v: Float32Array, u1: number, u2: number, v1: number, v2: number): void {
	v[2] = u1;  v[3] = v1;
	v[6] = u2;  v[7] = v1;
	v[10] = u2; v[11] = v2;
	v[14] = u1; v[15] = v2;
}
