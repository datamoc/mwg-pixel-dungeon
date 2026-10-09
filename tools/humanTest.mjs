#!/usr/bin/env node
/**
 * Interactive human testing mode: build every artifact a human tester needs, serve the
 * playable build, and give the agent eyes on the human's own browser.
 *
 *   npm run test:human                                         build + pack + serve, print URLs, stay up
 *   npm run test:human -- --no-build                           reuse the existing dist/ + release/
 *   npm run test:human -- --port 8001                          serve dist/ on another port
 *   npm run test:human -- --attach --eval "scene.hero.hp"      evaluate in the human's open game page
 *   npm run test:human -- --attach --shot out.png               screenshot the human's open game page
 *   npm run test:human -- --help                                this text
 *
 * Human testing always starts from both artifacts, built from the same bytes:
 * `dist/index.html` (+ `game.js`, the multi-file build) and
 * `release/spd-on-mwg-<version>-standalone.html` (the whole game in one gzipped file,
 * plus the `selfhost/` tree with `.gz`/`.br` sidecars). The human plays either the served
 * URL or the standalone file directly - both boot from `file://` too (`tools/emit.mjs`
 * rewrites the dist entry for it, and the standalone unpacks itself at load).
 *
 * The agent side attaches to the human's page, never spawns its own browser: the human
 * launches Chrome with `--remote-debugging-port=9222` (the exact command is printed), plays
 * with real input, and the agent inspects on demand with `--attach --eval/--shot` - the same
 * `scene`/`mwg` bridge `tools/browserTest.mjs` uses, over `tools/cdpAttach.mjs`, so state
 * reads and screenshots mean the same thing in both modes. Closing the human's tabs ends
 * their session; Ctrl-C stops the server here.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const RELEASE = join(ROOT, 'release');

function parseArgs(argv) {
	const a = { port: 8000, debugPort: 9222 };
	for (let i = 0; i < argv.length; i++) {
		const k = argv[i];
		if (k === '--no-build') a.noBuild = true;
		else if (k === '--port') a.port = Number(argv[++i]);
		else if (k === '--attach') a.attach = true;
		else if (k === '--debug-port') a.debugPort = Number(argv[++i]);
		else if (k === '--eval') a.eval = argv[++i];
		else if (k === '--shot') a.shot = resolve(argv[++i]);
		else if (k === '--help' || k === '-h') a.help = true;
		else throw new Error(`unknown option ${k}`);
	}
	return a;
}

/** The `?version=`-less tag `tools/pack-web.mjs` names the standalone pages with. */
function releasePrefix() {
	return `spd-on-mwg-${JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version}`;
}

function runStep(label, args) {
	console.log(`\n=== ${label}: ${args.join(' ')} ===`);
	const r = spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', args, { cwd: ROOT, stdio: 'inherit', shell: process.platform === 'win32' });
	if (r.status !== 0) throw new Error(`${args.join(' ')} failed with status ${r.status}`);
}

/** Every file human testing needs, from one build of the current tree. Throws naming what is missing. */
function assertArtifacts() {
	const missing = [];
	for (const file of [join(DIST, 'index.html'), join(DIST, 'game.js')]) {
		if (!existsSync(file)) missing.push(file);
	}
	const standalone = join(RELEASE, `${releasePrefix()}-standalone.html`);
	if (!existsSync(standalone)) missing.push(standalone);
	if (missing.length) {
		throw new Error(`human-testing artifacts missing:\n  ${missing.join('\n  ')}\nrun without --no-build so they are built first`);
	}
	return { standalone };
}

const CONTENT_TYPES = {
	'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
	'.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
	'.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
	'.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav',
	'.wasm': 'application/wasm', '.gz': 'application/gzip', '.br': 'application/x-brotli',
};

/** Plain static server, Node built-ins only - the human's browser fetches, nothing executes here. */
function serveDir(root, port) {
	const server = createServer((req, res) => {
		try {
			const url = new URL(req.url ?? '/', 'http://127.0.0.1');
			let path = decodeURIComponent(url.pathname);
			if (path.endsWith('/')) path += 'index.html';
			const file = resolve(root, `.${path}`);
			if (!file.startsWith(root)) { res.writeHead(403); res.end(); return; }
			const bytes = readFileSync(file);
			res.writeHead(200, { 'Content-Type': CONTENT_TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream' });
			res.end(bytes);
		} catch {
			res.writeHead(404); res.end('not found');
		}
	});
	return new Promise((resolvePromise, reject) => {
		server.on('error', reject);
		server.listen(port, '127.0.0.1', () => resolvePromise(server));
	});
}

/**
 * 8000 has been reliable against Windows' excluded port ranges (see AGENTS.md); an occupied
 * or excluded port fails fast with EADDRINUSE/EACCES, so walk a few before giving up.
 */
async function serveWithFallback(port) {
	for (let attempt = 0; attempt < 10; attempt++) {
		try {
			const server = await serveDir(DIST, port + attempt);
			return { server, port: port + attempt };
		} catch (e) {
			if (e?.code !== 'EADDRINUSE' && e?.code !== 'EACCES') throw e;
		}
	}
	throw new Error(`no servable port in ${port}..${port + 9} - check 'netsh interface ipv4 show excludedportrange protocol=tcp'`);
}

/** Same `scene`/`mwg` bridge `tools/browserTest.mjs` evaluates through, run on an attached page. */
async function attachedEval(driver, src) {
	const bridge = async (code) => {
		const mwg = window.__MWG__, scene = mwg && mwg.currentScene;
		const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
		let fn;
		try { fn = new AsyncFunction('mwg', 'scene', 'return (' + code + '\n);'); }
		catch (e) { fn = new AsyncFunction('mwg', 'scene', code); }
		const v = await fn(mwg, scene);
		return JSON.stringify(v === undefined ? null : v);
	};
	const raw = await driver.script(bridge, src);
	return raw === undefined || raw === null ? null : JSON.parse(raw);
}

async function attach({ debugPort, evalSrc, shot }) {
	const { waitForPageTarget, attachCdp } = await import('./cdpAttach.mjs');
	const base = `http://127.0.0.1:${debugPort}`;
	console.log(`waiting for a debuggable game page at ${base} ...`);
	const target = await waitForPageTarget(base, { prefer: /localhost|127\.0\.0\.1|^file:/ });
	console.log(`attaching to ${target.url}`);
	const driver = await attachCdp({ wsUrl: target.webSocketDebuggerUrl });
	try {
		await driver.waitReady();
		if (evalSrc !== undefined) console.log(JSON.stringify(await attachedEval(driver, evalSrc), null, 2));
		if (shot) {
			mkdirSync(dirname(shot), { recursive: true });
			writeFileSync(shot, await driver.screenshot());
			console.log(`saved ${shot}`);
		}
		if (evalSrc === undefined && !shot) console.log('attached and ready - pass --eval <js> and/or --shot <path>');
		const errors = driver.consoleErrors();
		if (errors.length) console.log(`page console errors:\n  ${errors.join('\n  ')}`);
	} finally {
		await driver.close();
	}
}

async function main() {
	const a = parseArgs(process.argv.slice(2));
	if (a.help) {
		console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('*/')[0].replace(/^#!.*\n/, '').replace(/^\/\*\*|^ \* ?/gm, ''));
		return 0;
	}
	if (a.attach) {
		await attach({ debugPort: a.debugPort, evalSrc: a.eval, shot: a.shot });
		return 0;
	}
	if (!a.noBuild) {
		runStep('build', ['run', 'build']);
		runStep('pack', ['run', 'release:web']);
	}
	const { standalone } = assertArtifacts();
	const standaloneBytes = statSync(standalone).size;
	const { server, port } = await serveWithFallback(a.port);
	const url = `http://127.0.0.1:${port}/`;
	console.log(`\nHuman testing is up - hand these to the tester:`);
	console.log(`  play (served multi-file build): ${url}`);
	console.log(`  play (single gzipped file, also opens from disk): ${pathToFileURL(standalone).href}`);
	console.log(`  standalone size on disk: ${(standaloneBytes / 1024 / 1024).toFixed(2)} MB (embeds its own gzip payload)`);
	console.log(`\nFor agent eyes on the human's play, the human launches Chrome as:`);
	console.log(`  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" --remote-debugging-port=${a.debugPort} --user-data-dir="${join(tmpdir(), 'mwgpd-human-test')}" "${url}"`);
	console.log(`then the agent inspects with:`);
	console.log(`  npm run test:human -- --attach --eval "scene.hero.hp"`);
	console.log(`  npm run test:human -- --attach --shot tools/scratch/human-test/shot.png`);
	console.log(`\nServing ${DIST} on ${url} - Ctrl-C to stop.`);
	process.on('SIGINT', () => server.close(() => process.exit(0)));
	await new Promise(() => {});
	return 0;
}

main().then((code) => process.exit(code), (e) => { console.error(`FAIL ${e.stack ?? e}`); process.exit(1); });
