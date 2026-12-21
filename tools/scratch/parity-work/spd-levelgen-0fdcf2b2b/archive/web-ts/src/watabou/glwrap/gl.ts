/**
 * The WebGL context, standing in for libGDX's Gdx.gl.
 *
 * WebGL2 is used for its guaranteed non-power-of-two texture support and instancing
 * headroom, but the shaders stay GLSL ES 1.00 so they are the same source the Java build
 * runs. Every browser that can run this has WebGL2.
 */
let context: WebGL2RenderingContext | null = null;

export function init(canvas: HTMLCanvasElement): WebGL2RenderingContext {
	const ctx = canvas.getContext('webgl2', {
		alpha: false,
		antialias: false,
		depth: false,
		stencil: false,
		//the game redraws the whole screen every frame, so the buffer need not be kept
		preserveDrawingBuffer: false,
		powerPreference: 'high-performance',
	});
	if (!ctx) {
		throw new Error('WebGL2 is not available in this browser');
	}
	context = ctx;
	return ctx;
}

export function gl(): WebGL2RenderingContext {
	if (!context) {
		throw new Error('the GL context has not been created yet');
	}
	return context;
}
