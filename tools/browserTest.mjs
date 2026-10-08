#!/usr/bin/env node
/**
 * Browser test harness for the built game (`dist/`), for humans and agents.
 *
 * A thin consumer over the shipped driver (`mwg/tools/browser-driver`, P32): the framework owns
 * serving the build on an OS-chosen free port (so the Windows excluded-port-range pitfall in
 * CLAUDE.md cannot bite), driving headless Chrome over CDP and Firefox over WebDriver BiDi -
 * real input taps, page-error capture, screenshots, close-and-cleanup - and this file keeps only
 * the game choreography: the title/class-select start sequence, label-driven button lookup
 * through the Pixi tree, the eval bridge, and the smoke test.
 *
 * CLI (run `npm run build` first, or pass --build):
 *   node tools/browserTest.mjs                       smoke test in Chrome: boot, start a Warrior, screenshot
 *   node tools/browserTest.mjs --browser firefox     same in Firefox
 *   node tools/browserTest.mjs --browser both        both, one after the other
 *   node tools/browserTest.mjs --eval "scene.hero.hp"        evaluate in the running game and print JSON
 *   node tools/browserTest.mjs --script my-check.mjs         run `export default async (game) => {...}`
 *   options: --dist <dir> --hero <0-5> --width 1568 --height 779 --out <dir> --build
 *            --no-start (stop at the title screen) --headed (P41: the driver's own option)
 *
 * Library:
 *   import { openGame } from './browserTest.mjs';
 *   const game = await openGame({ browser: 'chrome' });   // or 'firefox'
 *   await game.startGame();                                // title -> class select -> Warrior -> level ready
 *   await game.eval('scene.hero.hp');                      // expression, or a body with `return`; `scene` is
 *                                                          // window.__MWG__.currentScene, `mwg` is window.__MWG__
 *   await game.tap(0.44, 0.52);                            // real pointer sequence at a canvas fraction
 *   await game.screenshot('out/a.png');
 *   game.consoleErrors();                                  // page errors / console.error since load
 *   await game.close();
 *
 * Keyboard and console logs, the two driver channels the shipped surface does not have:
 * `press` dispatches synthetic KeyboardEvents on `window` through the driver's own `script`
 * channel - the element `mwg`'s Input listens on (it attaches to `window` and reads
 * `key`/`code` with no `isTrusted` gate), the same mechanism `bt-seed.mjs` types through;
 * `consoleLogs` installs a page-side console wrapper once the page is ready, so it misses
 * anything logged before that point (nothing in the suites reads it - the debug probes do;
 * `consoleErrors` comes from the driver and sees everything).
 *
 * A `game.eval` result must be JSON-serialisable. Exit code is non-zero when the smoke test fails.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { driveChrome, driveFirefox, serveDir as driveServeDir } from 'mwg/tools/browser-driver';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Serves `dir` through the shipped driver's static server; its `index.html` must exist - run `npm run build` first (or pass --build). */
export async function serveDir(dir) {
	const base = resolve(dir);
	if (!existsSync(join(base, 'index.html'))) throw new Error(`no index.html in ${base} - run "npm run build" first (or pass --build)`);
	return driveServeDir(base);
}

/* Security note: evaluating caller-supplied code inside the page under test is this tool's whole purpose
 * (like DevTools' console). The page is our own build served from 127.0.0.1 in a throwaway browser profile;
 * nothing here evaluates untrusted remote input, and the `--eval`/`--script` code comes from the invoking user. */
/** Runs user code in the page as an expression, or - failing to parse as one - as an async body. */
const EVAL_BRIDGE = async (src) => {
	const mwg = window.__MWG__, scene = mwg && mwg.currentScene;
	const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
	let fn;
	try { fn = new AsyncFunction('mwg', 'scene', 'return (' + src + '\n);'); } catch (e) { fn = new AsyncFunction('mwg', 'scene', src); }
	const v = await fn(mwg, scene);
	return JSON.stringify(v === undefined ? null : v);
};

/** The page-side console wrapper `consoleLogs()` reads back (installed once the page is ready - see the header). */
const INSTALL_LOG_COLLECTOR = () => {
	window.__mwgpdLogs = [];
	for (const level of ['log', 'info', 'warn', 'error']) {
		const original = console[level].bind(console);
		console[level] = (...args) => { window.__mwgpdLogs.push({ type: level, text: args.map((a) => String(a?.stack ?? a)).join(' ') }); original(...args); };
	}
};

/** Dispatches the full pointer sequence Pixi's event system needs (a bare click is not
 * enough - see CLAUDE.md) at a canvas fraction. Kept consumer-side by measurement (P41
 * switch, 2026-10-08): the shipped 0.30 driver's own tap - a real CDP
 * Input.dispatchMouseEvent sequence on Chrome - does not reach this page's Pixi
 * EventSystem (the title screen never advances; the in-page synthetic sequence
 * does, both engines), so `tap` routes through the driver's script channel with
 * this sequence instead. The driver's Firefox tap (the same in-page synthetic)
 * would work; keeping one measured path for both engines. */
const TAP_CANVAS = (fx, fy) => {
	const c = document.querySelector('canvas'); if (!c) throw new Error('no canvas');
	const r = c.getBoundingClientRect();
	const o = { clientX: r.left + fx * r.width, clientY: r.top + fy * r.height, bubbles: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons: 1 };
	for (const t of ['pointermove', 'pointerdown', 'pointerup', 'click']) c.dispatchEvent(new PointerEvent(t, o));
	return true;
};

/** Dispatches one synthetic keydown/keyup pair on `window`, `hold` ms apart. Kept
 * consumer-side by measurement (P41 switch, 2026-10-08): the shipped 0.30 driver's
 * trusted key channels - CDP Input.dispatchKeyEvent on Chrome, WebDriver key
 * actions on Firefox - do not reach this page's key handling (four arrow
 * presses with every neighbour passable move the hero nowhere; the same
 * keydown/keyup pair dispatched on `window` does), so `press` routes through the
 * driver's script channel with this pair instead. Recorded for the framework as
 * the follow-up ask: a focused-window / trusted-input form that reaches pages
 * like this one. */
const PRESS_KEY = async (key, code, hold) => {
	const init = { key, code, bubbles: true };
	window.dispatchEvent(new KeyboardEvent('keydown', init));
	await new Promise((r) => setTimeout(r, hold));
	window.dispatchEvent(new KeyboardEvent('keyup', init));
};

// Keyboard: name -> [key, code] for the synthetic KeyboardEvent pair.
const KEYS = {
	ArrowUp: ['ArrowUp', 'ArrowUp'], ArrowDown: ['ArrowDown', 'ArrowDown'],
	ArrowLeft: ['ArrowLeft', 'ArrowLeft'], ArrowRight: ['ArrowRight', 'ArrowRight'],
	Enter: ['Enter', 'Enter'], Escape: ['Escape', 'Escape'],
	Space: [' ', 'Space'], Shift: ['Shift', 'ShiftLeft'], Tab: ['Tab', 'Tab'],
	F5: ['F5', 'F5'], F9: ['F9', 'F9'],
};
function keyInfo(name) {
	if (KEYS[name]) return KEYS[name];
	if (name.length === 1 && /[a-z0-9]/i.test(name)) {
		return [name, /[0-9]/.test(name) ? `Digit${name}` : `Key${name.toUpperCase()}`];
	}
	throw new Error(`unknown key ${name}`);
}

/** Firefox profile prefs: the BiDi protocol, quiet startup, and the WebGL forcing headless Firefox needs. */
const FIREFOX_PREFS = [
	'user_pref("remote.active-protocols", 3);',
	'user_pref("browser.shell.checkDefaultBrowser", false);',
	'user_pref("browser.startup.homepage_override.mstone", "ignore");',
	'user_pref("datareporting.policy.dataSubmissionEnabled", false);',
	'user_pref("app.update.enabled", false);',
	'user_pref("webgl.force-enabled", true);',
	'user_pref("layers.acceleration.disabled", true);',
];

// ---------------------------------------------------------------- game session

async function pollText(game, pattern, timeout) {
	const end = Date.now() + timeout;
	while (Date.now() < end) {
		const hit = await game.findText(pattern).catch(() => null);
		if (hit) return hit;
		await sleep(300);
	}
	throw new Error(`no visible text matching /${pattern}/ within ${timeout}ms`);
}

/**
 * Opens the built game in a real browser. `dist` defaults to `<repo>/dist`; pass `url` to test an
 * already-running server instead. Returns the session described at the top of this file.
 */
export async function openGame({ browser = 'chrome', driver, dist = join(ROOT, 'dist'), url, width = 1568, height = 779, headed = false } = {}) {
	//`driver` supplies an already-running page - the artifact smoke tools build one with
	//tools/cdpAttach.mjs against a shipped app's own web view (WebView2, Android WebView), so the
	//whole choreography below runs unchanged there; only an internally spawned browser needs a
	//server of its own.
	const server = driver || url ? null : await serveDir(dist);
	const target = url ?? server?.url;
	//The class-select hero-slot fractions and the visual baselines are measured against the default
	//1568x779 window. P41 (MWG 0.30): the driver's own `viewport` option applies the inner size
	//through the protocol (CDP Emulation.setDeviceMetricsOverride / BiDi browsingContext.setViewport)
	//instead of the old window-flag + fixed-chrome-overhead compensation, and `headed` passes
	//through for debugging. MWG_BROWSER_ARGS still passes through, as the driver's own
	//MWG_DRIVER_* do; the viewport assertion below stays as the loud guard that a driver or
	//browser update cannot silently produce off-size screenshots.
	const extraArgs = (process.env.MWG_BROWSER_ARGS ?? '').split(' ').filter(Boolean);
	const firefoxArgs = extraArgs;
	const chromeArgs = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', ...extraArgs];
	//Firefox's profile is consumer-owned in the shipped driver (its default would be
	//`<cwd>/.example-check/...`, which belongs to the framework's own example), and the prefs
	//above ride in a consumer-written user.js.
	const profile = browser === 'firefox' ? mkdtempSync(join(tmpdir(), 'mwgpd-firefox-')) : undefined;
	if (profile) writeFileSync(join(profile, 'user.js'), FIREFOX_PREFS.join('\n'));
	const b = driver ?? await (browser === 'firefox'
		? driveFirefox({ profileDir: profile, firefoxArgs, viewport: { width, height }, ...(headed ? { headed: true } : {}) })
		: driveChrome({ chromeArgs, viewport: { width, height }, ...(headed ? { headed: true } : {}) }));
	//an injected driver's page is the host app's own and already loading where it means to; a
	//spawned browser still needs the goto it was built for
	if (!driver) await b.goto(target);
	//The shipped readiness gate: `window.__MWG__` and a sized canvas (browser-smoke's contract).
	await b.waitReady(target, 60000);
	const viewport = await b.evaluate('[window.innerWidth, window.innerHeight]');
	if (viewport[0] !== width || viewport[1] !== height) {
		await b.close();
		throw new Error(`${browser} viewport is ${viewport[0]}x${viewport[1]}, not the ${width}x${height} the choreography and baselines are measured against - the driver's protocol viewport failed to apply`);
	}
	await b.script(INSTALL_LOG_COLLECTOR);
	const game = {
		browser, url: target, width, height,
		async eval(code) { const raw = await b.script(EVAL_BRIDGE, code); return raw === undefined || raw === null ? null : JSON.parse(raw); },
		/** Presses and releases a key (ArrowUp/Down/Left/Right, Enter, Escape, Space, Shift,
		 * Tab, F5, F9, letters, digits) - the consumer-side PRESS_KEY synthetic, per that
		 * function's own measured note (the driver's trusted key channels do not reach
		 * this page's key handling). */
		async press(name, { hold = 60, times = 1, gap = 120 } = {}) {
			const [key, code] = keyInfo(name);
			for (let i = 0; i < times; i++) { await b.script(PRESS_KEY, key, code, hold); if (i + 1 < times) await sleep(gap); }
		},
		/** Pointer sequence at a fraction (0-1) of the canvas - the consumer-side TAP_CANVAS
		 * synthetic, per that function's own measured note (the driver's real-input Chrome tap
		 * does not advance this page). */
		tap: (fx, fy) => b.script(TAP_CANVAS, fx, fy),
		async screenshot(path) {
			const png = await b.screenshot();
			if (path) { mkdirSync(dirname(resolve(path)), { recursive: true }); writeFileSync(path, png); }
			return png;
		},
		async waitFor(code, { timeout = 30000, interval = 250 } = {}) {
			const end = Date.now() + timeout; let last;
			while (Date.now() < end) {
				try { last = await game.eval(code); if (last) return last; } catch { /* page still booting */ }
				await sleep(interval);
			}
			throw new Error(`waitFor timed out after ${timeout}ms: ${code}`);
		},
		consoleErrors: () => b.consoleErrors(),
		/** Post-readiness console calls only - see the header for why this channel is page-side. */
		consoleLogs: () => b.evaluate('window.__mwgpdLogs ?? []'),
		/** Centre of the first visible Pixi Text whose string matches `pattern` (RegExp source), as canvas fractions. */
		findText(pattern, flags = 'i') {
			return game.eval(`(() => {
				const re = new RegExp(${JSON.stringify(pattern)}, ${JSON.stringify(flags)}), stage = mwg.app.stage, screen = mwg.app.renderer.screen;
				let hit = null;
				const walk = (n) => {
					if (hit) return;
					if (n.text !== undefined && n.visible !== false && re.test(String(n.text))) { const b = n.getBounds(); if (b.width > 0) hit = { text: String(n.text), fx: (b.x + b.width / 2) / screen.width, fy: (b.y + b.height / 2) / screen.height }; }
					for (const c of (n.children || [])) walk(c);
				};
				walk(stage); return hit;
			})()`);
		},
		/** Waits for a visible Text matching `pattern`, then taps its centre. */
		async tapText(pattern, { timeout = 30000 } = {}) {
			const hit = await pollText(game, pattern, timeout);
			await game.tap(hit.fx, hit.fy);
			return hit;
		},
		/** Title -> class select -> hero slot -> Start, then waits until a level scene with a hero exists.
		 * Button labels are found in the Pixi display tree (French or English), so layout changes do not matter;
		 * the six hero slots have no text and use fixed fractions of the default 1568x779 viewport. */
		async startGame({ hero = 0, timeout = 90000 } = {}) {
			await game.tapText('entrer dans le donjon|enter the dungeon|enter dungeon', { timeout });
			await pollText(game, 'choisissez votre h|choose your hero', timeout);
			await sleep(800);
			const slots = [[0.098, 0.344], [0.169, 0.344], [0.236, 0.344], [0.098, 0.475], [0.169, 0.475], [0.236, 0.475]];
			await game.tap(...slots[hero % 6]);
			await sleep(800);
			await game.tapText('^commencer$|^start$', { timeout });
			return game.waitFor('!!(window.__MWG__.currentScene && window.__MWG__.currentScene["hero"] && window.__MWG__.currentScene["creatures"])', { timeout });
		},
		async close() {
			await b.close(); if (server) await server.close();
			//Firefox releases its profile files briefly after the kill; a lone rmSync hits EPERM.
			if (profile) for (let i = 0; i < 10; i++) { try { rmSync(profile, { recursive: true, force: true }); return; } catch { await sleep(300); } }
		},
	};
	return game;
}

// ---------------------------------------------------------------- smoke test + CLI

/** Boot, start a game, check the scene is alive, no console errors, non-blank pixels. */
export async function smoke(game, out) {
	const checks = [];
	const check = (name, ok, detail = '') => { checks.push({ name, ok: !!ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'} [${game.browser}] ${name}${detail ? ` - ${detail}` : ''}`); };
	await game.startGame().catch((e) => check('game starts (title -> level)', false, e.message));
	const state = await game.eval('({ hero: scene && scene.hero ? [scene.hero.x, scene.hero.y, scene.hero.hp] : null, creatures: scene && scene.creatures ? scene.creatures.length : null })').catch(() => null);
	check('a level scene with a hero is running', state?.hero, state ? JSON.stringify(state) : 'no state');
	await sleep(1500);
	const png = await game.screenshot(join(out, `${game.browser}.png`));
	check('screenshot captured', png.length > 5000, `${png.length} bytes -> ${join(out, `${game.browser}.png`)}`);
	const errors = game.consoleErrors();
	check('no console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
	return checks.every((c) => c.ok);
}

function parseArgs(argv) {
	const a = { browser: 'chrome', dist: join(ROOT, 'dist'), out: join(ROOT, 'tools', 'scratch', 'browser-test'), hero: 0, width: 1568, height: 779 };
	for (let i = 0; i < argv.length; i++) {
		const k = argv[i];
		if (k === '--browser') a.browser = argv[++i]; else if (k === '--dist') a.dist = resolve(argv[++i]); else if (k === '--out') a.out = resolve(argv[++i]);
		else if (k === '--hero') a.hero = Number(argv[++i]); else if (k === '--width') a.width = Number(argv[++i]); else if (k === '--height') a.height = Number(argv[++i]);
		else if (k === '--eval') a.eval = argv[++i]; else if (k === '--script') a.script = resolve(argv[++i]); else if (k === '--url') a.url = argv[++i];
		else if (k === '--screenshot') a.screenshot = resolve(argv[++i]); else if (k === '--build') a.build = true; else if (k === '--no-start') a.noStart = true;
		else if (k === '--headed') a.headed = true;
		else if (k === '--help' || k === '-h') a.help = true; else throw new Error(`unknown option ${k}`);
	}
	return a;
}

async function main() {
	const a = parseArgs(process.argv.slice(2));
	if (a.help) { console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('*/')[0].replace(/^#!.*\n/, '').replace(/^\/\*\*|^ \* ?/gm, '')); return 0; }
	if (a.build) {
		const r = spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', 'build'], { cwd: ROOT, stdio: 'inherit', shell: process.platform === 'win32' });
		if (r.status !== 0) return 1;
	}
	const kinds = a.browser === 'both' ? ['chrome', 'firefox'] : [a.browser];
	let failed = false;
	for (const browser of kinds) {
		let game;
		try {
			game = await openGame({ browser, dist: a.dist, url: a.url, width: a.width, height: a.height, headed: a.headed === true });
			if (a.script) {
				const mod = await import(pathToFileURL(a.script).href);
				await mod.default(game);
			} else if (a.eval !== undefined) {
				if (!a.noStart) await game.startGame({ hero: a.hero });
				console.log(JSON.stringify(await game.eval(a.eval), null, 2));
			} else if (a.screenshot) {
				if (!a.noStart) await game.startGame({ hero: a.hero });
				await game.screenshot(a.screenshot); console.log(`saved ${a.screenshot}`);
			} else if (!(await smoke(game, a.out))) failed = true;
		} catch (e) {
			console.error(`FAIL [${browser}] ${e.stack ?? e}`); failed = true;
		} finally {
			await game?.close();
		}
	}
	return failed ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	main().then((code) => process.exit(code), (e) => { console.error(e); process.exit(1); });
}
