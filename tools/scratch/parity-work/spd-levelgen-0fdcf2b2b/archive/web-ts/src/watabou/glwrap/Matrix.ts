/** 4x4 column-major matrices, held as plain Float32Array to hand straight to WebGL */

export const G2RAD = 0.01745329251994329576923690768489;

const IDENTITY = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

export function create(): Float32Array {
	return new Float32Array(IDENTITY);
}

export function clone(m: Float32Array): Float32Array {
	return new Float32Array(m);
}

export function copy(src: Float32Array, dst: Float32Array): void {
	dst.set(src);
}

export function setIdentity(m: Float32Array): void {
	m.set(IDENTITY);
}

export function rotate(m: Float32Array, a: number): void {
	a *= G2RAD;
	const sin = Math.sin(a);
	const cos = Math.cos(a);
	const m0 = m[0];
	const m1 = m[1];
	const m4 = m[4];
	const m5 = m[5];
	m[0] = m0 * cos + m4 * sin;
	m[1] = m1 * cos + m5 * sin;
	m[4] = -m0 * sin + m4 * cos;
	m[5] = -m1 * sin + m5 * cos;
}

export function skewX(m: Float32Array, a: number): void {
	const t = Math.tan(a * G2RAD);
	m[4] += -m[0] * t;
	m[5] += -m[1] * t;
}

export function skewY(m: Float32Array, a: number): void {
	const t = Math.tan(a * G2RAD);
	m[0] += m[4] * t;
	m[1] += m[5] * t;
}

export function scale(m: Float32Array, x: number, y: number): void {
	m[0] *= x;
	m[1] *= x;
	m[2] *= x;
	m[3] *= x;
	m[4] *= y;
	m[5] *= y;
	m[6] *= y;
	m[7] *= y;
}

export function translate(m: Float32Array, x: number, y: number): void {
	m[12] += m[0] * x + m[4] * y;
	m[13] += m[1] * x + m[5] * y;
}
