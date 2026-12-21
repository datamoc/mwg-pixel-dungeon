import { NoosaScript } from './NoosaScript';
import { Script } from '../glscripts/Script';

/**
 * The same shader without the colour transform.
 *
 * Most of what is on screen at any moment is drawn with no tint at all, and skipping the
 * two multiplies per fragment is worth a separate program on weaker GPUs.
 */
export class NoosaScriptNoLighting extends NoosaScript {
	override lighting(): void {
		//deliberately empty: this shader has no colour uniforms to set
	}

	static override get(): NoosaScriptNoLighting {
		return Script.use(NoosaScriptNoLighting);
	}

	protected override shader(): string {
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
	'//\n' +
	//fragment shader
	'#ifdef GL_ES\n' +
	'  precision mediump float;\n' +
	'#endif\n' +
	'varying vec2 vUV;\n' +
	'uniform sampler2D uTex;\n' +
	'void main() {\n' +
	'  gl_FragColor = texture2D( uTex, vUV );\n' +
	'}\n';
