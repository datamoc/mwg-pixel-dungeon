import { gl } from './gl';

export class Attribute {
	readonly location: number;

	constructor(location: number) {
		this.location = location;
	}

	enable(): void {
		gl().enableVertexAttribArray(this.location);
	}

	disable(): void {
		gl().disableVertexAttribArray(this.location);
	}

	/** stride and offset are counted in floats, as in the java original, not in bytes */
	vertexBuffer(size: number, stride: number, offset: number): void {
		gl().vertexAttribPointer(this.location, size, gl().FLOAT, false, stride * 4, offset * 4);
	}
}

export class Uniform {
	readonly location: WebGLUniformLocation | null;

	constructor(location: WebGLUniformLocation | null) {
		this.location = location;
	}

	value1f(value: number): void {
		gl().uniform1f(this.location, value);
	}

	value1i(value: number): void {
		gl().uniform1i(this.location, value);
	}

	value2f(v1: number, v2: number): void {
		gl().uniform2f(this.location, v1, v2);
	}

	value4f(v1: number, v2: number, v3: number, v4: number): void {
		gl().uniform4f(this.location, v1, v2, v3, v4);
	}

	valueM3(value: Float32Array): void {
		gl().uniformMatrix3fv(this.location, false, value);
	}

	valueM4(value: Float32Array): void {
		gl().uniformMatrix4fv(this.location, false, value);
	}
}

function compileShader(type: number, src: string): WebGLShader {
	const shader = gl().createShader(type);
	if (!shader) throw new Error('could not create a shader');
	gl().shaderSource(shader, src);
	gl().compileShader(shader);
	if (!gl().getShaderParameter(shader, gl().COMPILE_STATUS)) {
		throw new Error(gl().getShaderInfoLog(shader) ?? 'shader failed to compile');
	}
	return shader;
}

export class Program {
	readonly handle: WebGLProgram;

	constructor() {
		const handle = gl().createProgram();
		if (!handle) throw new Error('could not create a GL program');
		this.handle = handle;
	}

	/**
	 * Compiles a combined shader source. The vertex and fragment stages are separated by a
	 * line holding only a comment marker, the same convention the Java engine uses, so
	 * shader text carries over unchanged.
	 */
	compile(src: string): void {
		const parts = src.split(SHADER_SEPARATOR);
		if (parts.length !== 2) {
			throw new Error('shader source must hold exactly one separator line');
		}
		gl().attachShader(this.handle, compileShader(gl().VERTEX_SHADER, parts[0]));
		gl().attachShader(this.handle, compileShader(gl().FRAGMENT_SHADER, parts[1]));
		this.link();
	}

	link(): void {
		gl().linkProgram(this.handle);
		if (!gl().getProgramParameter(this.handle, gl().LINK_STATUS)) {
			throw new Error(gl().getProgramInfoLog(this.handle) ?? 'program failed to link');
		}
	}

	attribute(name: string): Attribute {
		return new Attribute(gl().getAttribLocation(this.handle, name));
	}

	uniform(name: string): Uniform {
		return new Uniform(gl().getUniformLocation(this.handle, name));
	}

	use(): void {
		gl().useProgram(this.handle);
	}

	delete(): void {
		gl().deleteProgram(this.handle);
	}
}

export const SHADER_SEPARATOR = '//\n';
