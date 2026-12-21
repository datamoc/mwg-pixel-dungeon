import { Program } from '../glwrap/Program';

/**
 * A shader program kept as a singleton per subclass, so switching between the game's few
 * shaders costs one glUseProgram rather than a recompile.
 *
 * The Java version keys this on Class objects; here the constructor function itself is
 * the key, which is the closest equivalent and avoids needing reflection.
 */
export type ScriptClass<T extends Script> = new () => T;

const all = new Map<ScriptClass<Script>, Script>();

let curScript: Script | null = null;
let curScriptClass: ScriptClass<Script> | null = null;

export class Script extends Program {
	static use<T extends Script>(c: ScriptClass<T>): T {
		if (c !== curScriptClass) {
			let script = all.get(c as ScriptClass<Script>);
			if (!script) {
				script = new c();
				all.set(c as ScriptClass<Script>, script);
			}

			curScript = script;
			curScriptClass = c as ScriptClass<Script>;
			curScript.use();
		}

		return curScript as T;
	}

	static unuse(): void {
		curScript = null;
		curScriptClass = null;
	}

	static reset(): void {
		for (const script of all.values()) {
			script.delete();
		}
		all.clear();

		curScript = null;
		curScriptClass = null;
	}
}
