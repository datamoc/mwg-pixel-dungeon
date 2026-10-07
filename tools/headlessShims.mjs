import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';

/**
 * The P29 switch: the CommonJS temp-tree harnesses' `mwg` shim set is whatever the installed
 * package's `mwg/headless` entry lists, not a hand-picked subset. The entry IS the framework's
 * contract for "loads in bare Node with no renderer" (verified by MWG's own headless-smoke
 * test), so deriving the shims from it means a framework module joining the entry needs no
 * harness edit here - the old hand-listed set silently missed a re-export once (see
 * `verifySimulation.mjs`'s own comment), and the same miss could happen again per entry.
 *
 * The members are namespace exports (`export * as core from ...`), so `require()` of the ESM
 * entry enumerates them directly on Node >= 22.12 - the same bridge the shims themselves use.
 * The two renderer-free asset halves live at `assets/paths` / `assets/binary` in the package's
 * export map, not under their entry names; every other member maps to its own subpath.
 */
const MEMBER_SUBPATHS = { assetPaths: join('assets', 'paths.js'), assetBinary: join('assets', 'binary.js') };

/** one delegation shim: a CommonJS file whose whole body is `require()` of the real ESM file */
export function shim(destination, source) {
	mkdirSync(dirname(destination), { recursive: true });
	writeFileSync(destination, `module.exports = require(${JSON.stringify(source)});\n`);
}

/** shims `node_modules/mwg/<every headless member>` into the temp tree rooted at `out` */
export function shimHeadlessMwg(out, dist) {
	const require = createRequire(import.meta.url);
	const headless = require(join(dist, 'headless', 'index.js'));
	for (const member of Object.keys(headless)) {
		const relative = MEMBER_SUBPATHS[member] ?? join(member, 'index.js');
		shim(join(out, 'node_modules', 'mwg', relative), join(dist, relative));
	}
}
