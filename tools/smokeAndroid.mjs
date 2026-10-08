#!/usr/bin/env node
/**
 * Mandatory smoke test for the packaged *Android* release artifact - the APK the release carries.
 *
 *   node tools/smokeAndroid.mjs [--apk <path>] [--version <tag>] [--boot] [--sdk <sdk root>]
 *        [--adb <path>] [--out tools/scratch/smoke]
 *
 * Static checks always run (no device needed): `aapt dump badging` for the package identity
 * (appId from capacitor.config.json), the stamped versionName/versionCode against the tag
 * (through `deriveVersion`, the same derivation tools/stamp-android-version.mjs stamped in - the
 * check is worthless if the two schemes can drift), the launchable activity, and that the web
 * build Capacitor embedded is the real one (`assets/public/index.html` + `game.js`); then
 * `apksigner verify` for the signature.
 *
 * `--boot` adds the device half, which the release workflow runs on an emulator
 * (reactivecircus/android-emulator-runner): install, launch, then probe the *live game* through
 * the WebView's own DevTools socket (`adb forward tcp:... localabstract:webview_devtools_remote_
 * <pid>` - a debug APK gets it because Capacitor's CapConfig defaults `webContentsDebuggingEnabled`
 * to `isDebug`). The same `openGame` choreography as `npm run browser:test` runs over that
 * channel, minus `smoke()`'s screenshot step: WebView's DevTools `Page.captureScreenshot` returns
 * a black frame on the emulator (probed 2026-10-08), so the *device* framebuffer capture is the
 * pixel proof. Then the logcat window cleared before launch is scanned for a crash. No device or
 * SDK means the affected checks fail loudly: this is a release gate, and a gate that could not
 * check must not report success.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pickFreePort } from 'mwg/tools/browser-driver';
import { deriveVersion } from './stamp-android-version.mjs';
import { attachCdp, waitForPageTarget } from './cdpAttach.mjs';
import { openGame } from './browserTest.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function arg(name, fallback) {
	const index = process.argv.indexOf(`--${name}`);
	return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

const version = arg('version', null);
const boot = process.argv.includes('--boot');
const out = resolve(ROOT, arg('out', join('tools', 'scratch', 'smoke')));

const results = [];
async function check(label, fn) {
	try {
		const note = await fn();
		results.push({ label, ok: true, note: note ?? '' });
		return true;
	} catch (e) {
		results.push({ label, ok: false, note: e?.message ?? String(e) });
		return false;
	}
}

function run(file, args) {
	const r = spawnSync(file, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
	if (r.error) throw new Error(`${file} could not run: ${r.error.message}`);
	return r;
}

/** the SDK root the Android tooling lives under, or null when only PATH copies exist */
function sdkRoot() {
	return (
		(arg('sdk', null) ? resolve(arg('sdk')) : null) ??
		process.env.ANDROID_SDK_ROOT ??
		process.env.ANDROID_HOME ??
		(process.platform === 'win32' ? join(process.env.LOCALAPPDATA ?? '', 'Android', 'Sdk') : null)
	);
}

/** highest installed build-tools version, numeric per segment - aapt/apksigner come from there */
function buildTools() {
	const root = sdkRoot();
	const dir = root ? join(root, 'build-tools') : null;
	if (!dir || !existsSync(dir)) throw new Error(`no build-tools under ${dir ?? 'the SDK root'} - pass --sdk or set ANDROID_SDK_ROOT/ANDROID_HOME`);
	const ranked = readdirSync(dir).sort((a, b) => {
		const pa = a.split('.').map(Number);
		const pb = b.split('.').map(Number);
		for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
			if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pb[i] ?? 0) - (pa[i] ?? 0);
		}
		return 0;
	});
	if (!ranked.length) throw new Error(`${dir} is empty - install build-tools (the workflow uses 36.0.0)`);
	return join(dir, ranked[0]);
}

function findApk() {
	const explicit = arg('apk', null);
	if (explicit) return resolve(explicit);
	const renamed = readdirSync(process.cwd())
		.filter((f) => /^spd-on-mwg-.*-debug\.apk$/.test(f))
		.sort();
	if (renamed.length) return resolve(renamed.at(-1));
	return resolve(ROOT, join('android', 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk'));
}

function findAdb() {
	const explicit = arg('adb', null);
	if (explicit) return resolve(explicit);
	const root = sdkRoot();
	const name = process.platform === 'win32' ? 'adb.exe' : 'adb';
	const fromSdk = root ? join(root, 'platform-tools', name) : null;
	if (fromSdk && existsSync(fromSdk)) return fromSdk;
	return 'adb'; // PATH: the emulator action puts platform-tools on it
}

async function main() {
	if (process.argv.includes('--help') || process.argv.includes('-h')) {
		console.log('usage: node tools/smokeAndroid.mjs [--apk <path>] [--version <tag>] [--boot] [--sdk <sdk root>] [--adb <path>] [--out tools/scratch/smoke]');
		return 0;
	}
	const apk = findApk();
	const appId = JSON.parse(readFileSync(join(ROOT, 'capacitor.config.json'), 'utf8')).appId;
	console.log(`smokeAndroid: apk=${apk}${version ? `, version=${version}` : ''}${boot ? ' (+ boot)' : ''}`);

	//---- static: the artifact's own bytes ----
	let badging = null;
	await check('APK present and non-trivial', () => {
		if (!existsSync(apk)) throw new Error(`${apk} is missing - build it first (see RELEASING.md)`);
		const size = statSync(apk).size;
		if (size < 1024 * 1024) throw new Error(`${apk} is only ${size} bytes`);
		return `${(size / 1024 / 1024).toFixed(1)} MB`;
	});
	await check('badging: package identity', () => {
		const bt = buildTools();
		const r = run(join(bt, process.platform === 'win32' ? 'aapt.exe' : 'aapt'), ['dump', 'badging', apk]);
		if (r.status !== 0) throw new Error(`aapt dump badging failed: ${(r.stderr ?? '').trim() || `exit ${r.status}`}`);
		badging = r.stdout;
		const name = /package: name='([^']+)'/.exec(badging)?.[1];
		if (name !== appId) throw new Error(`package is ${name}, capacitor.config.json says ${appId}`);
		return name;
	});
	await check('badging: version stamped from the tag', () => {
		if (!badging) throw new Error('no badging to read');
		const reportedName = /versionName='([^']*)'/.exec(badging)?.[1];
		const reportedCode = Number(/versionCode='(\d+)'/.exec(badging)?.[1]);
		if (!version) return `versionName ${reportedName}, versionCode ${reportedCode} (no --version to compare against)`;
		const { versionName, versionCode } = deriveVersion(version);
		if (reportedName !== versionName || reportedCode !== versionCode) {
			throw new Error(`APK reports ${reportedName}/${reportedCode}, tag ${version} stamps ${versionName}/${versionCode}`);
		}
		return `${versionName} / ${versionCode} (from ${version})`;
	});
	await check('badging: launchable activity', () => {
		if (!badging) throw new Error('no badging to read');
		const activity = /launchable-activity: name='([^']+)'/.exec(badging)?.[1];
		if (!activity) throw new Error('no launchable-activity in the badging');
		if (!activity.endsWith('.MainActivity')) throw new Error(`unexpected launcher ${activity}`);
		return activity;
	});
	await check('embedded web build is the real one', () => {
		const r = run(join(buildTools(), process.platform === 'win32' ? 'aapt.exe' : 'aapt'), ['list', apk]);
		const entries = new Set(r.stdout.split('\n').map((line) => line.trim()));
		for (const required of ['assets/public/index.html', 'assets/public/game.js', 'assets/capacitor.config.json']) {
			if (!entries.has(required)) throw new Error(`${required} is missing from the APK`);
		}
		return 'assets/public/{index.html,game.js}, capacitor.config.json';
	});
	await check('signature verifies', () => {
		const apksigner = join(buildTools(), process.platform === 'win32' ? 'apksigner.bat' : 'apksigner');
		//apksigner is a script on both platforms; cmd /c runs the .bat with the arguments verbatim
		const r = process.platform === 'win32'
			? run('cmd', ['/c', apksigner, 'verify', apk])
			: run(apksigner, ['verify', apk]);
		if (r.status !== 0) throw new Error(`apksigner verify failed: ${(r.stderr ?? '').trim() || `exit ${r.status}`}`);
		return 'apksigner verify';
	});

	//---- boot: install, launch, probe the live game ----
	if (!boot) {
		console.log('\nstatic checks only - pass --boot to install and probe a device/emulator');
	} else {
		let pkg = null;
		let activity = null;
		let pid = null;
		const adb = findAdb();
		await check('a device is reachable', () => {
			const r = run(adb, ['get-state']);
			if (r.status !== 0 || !/device/.test(r.stdout ?? '')) throw new Error(`adb get-state: ${(r.stderr ?? r.stdout ?? '').trim()} - is an emulator running?`);
			return (r.stdout ?? '').trim();
		});
		await check('APK installs', () => {
			const r = run(adb, ['install', '-r', apk]);
			if (r.status !== 0 || !/Success/.test(r.stdout ?? '')) throw new Error(`adb install failed: ${(r.stderr ?? r.stdout ?? '').trim()}`);
			return 'adb install -r';
		});
		const launched = await check('app launches and its process stays up', async () => {
			if (!badging) throw new Error('no badging to read - the launcher component is unknown');
			pkg = /package: name='([^']+)'/.exec(badging)[1];
			activity = /launchable-activity: name='([^']+)'/.exec(badging)[1];
			run(adb, ['logcat', '-c']); //the crash scan below reads only this launch's window
			const start = run(adb, ['shell', 'am', 'start', '-n', `${pkg}/${activity}`]);
			if (start.status !== 0 || /Error/.test(start.stdout ?? '')) throw new Error(`am start failed: ${(start.stdout ?? start.stderr ?? '').trim()}`);
			const until = Date.now() + 30000;
			for (;;) {
				pid = (run(adb, ['shell', 'pidof', pkg]).stdout ?? '').trim();
				if (/^\d+$/.test(pid)) return `pid ${pid}`;
				if (Date.now() > until) throw new Error(`${pkg} has no process 30 s after am start`);
				await sleep(500);
			}
		});
		await check('live game plays through the WebView DevTools socket', async () => {
			if (!launched) throw new Error('the app never started');
			const port = await pickFreePort();
			//the WebView registers one abstract socket per app process; prefer this pid's, fall
			//back to the only one (the usual single-process case). /proc/net/unix prefixes the
			//name with '@', which adb forward must not see
			const until = Date.now() + 60000;
			let socket = null;
			for (;;) {
				const unix = run(adb, ['shell', 'cat', '/proc/net/unix']).stdout ?? '';
				const sockets = unix.split('\n').map((line) => line.trim().split(/\s+/).pop()?.replace(/^@/, '')).filter((p) => p?.includes('webview_devtools_remote'));
				socket = sockets.find((p) => p.endsWith(`_${pid}`)) ?? sockets.at(-1) ?? null;
				if (socket) break;
				if (Date.now() > until) throw new Error(`no webview_devtools_remote socket60 s after launch - is the APK debug-signed? (Capacitor only enables WebView debugging for debuggable builds)`);
				await sleep(500);
			}
			const forward = run(adb, ['forward', `tcp:${port}`, `localabstract:${socket}`]);
			if (forward.status !== 0) throw new Error(`adb forward failed: ${(forward.stderr ?? '').trim()}`);
			const target = await waitForPageTarget(`http://127.0.0.1:${port}`, { timeoutMs: 60000 });
			const driver = await attachCdp({ wsUrl: target.webSocketDebuggerUrl, kind: 'android-webview' });
			try {
				const game = await openGame({ browser: 'android-webview', driver });
				//`smoke()` minus its screenshot step: Android WebView's DevTools
				//`Page.captureScreenshot` returns a black frame on the emulator (probed
				//2026-10-08 - the game is verifiably running, the capture is empty), so pixels
				//are proven by the device framebuffer capture below instead. The rest of
				//smoke()'s contract - start a game, a live scene with the hero, no console
				//errors - is reproduced here.
				const started = await game.startGame().catch((e) => e);
				const state = await game.eval('({ hero: scene && scene.hero ? [scene.hero.x, scene.hero.y, scene.hero.hp] : null, creatures: scene && scene.creatures ? scene.creatures.length : null })').catch(() => null);
				const stateOk = !!state?.hero;
				console.log(`${stateOk ? 'PASS' : 'FAIL'} [android-webview] a level scene with a hero is running${stateOk ? ` - ${JSON.stringify(state)}` : ` - startGame: ${started?.message ?? started}; state: ${JSON.stringify(state)}`}`);
				const errors = game.consoleErrors();
				console.log(`${errors.length === 0 ? 'PASS' : 'FAIL'} [android-webview] no console errors${errors.length ? ` - ${errors.slice(0, 3).join(' | ')}` : ''}`);
				if (!stateOk || errors.length) throw new Error('game checks failed - see the FAIL lines above');
			} finally {
				await driver.close().catch(() => {});
				run(adb, ['forward', '--remove', `tcp:${port}`]);
			}
			return `socket ${socket}, port ${port}`;
		});
		await check('no crash in the launch log window', () => {
			const r = run(adb, ['logcat', '-d', '-s', 'AndroidRuntime:E']);
			const fatal = (r.stdout ?? '').split('\n').filter((line) => /FATAL (?:EXCEPTION|SIGNAL)/.test(line));
			if (fatal.length) {
				const excerpt = (r.stdout ?? '').split('\n').slice(-20).join('\n');
				throw new Error(`AndroidRuntime reported a crash:\n${excerpt}`);
			}
			return 'logcat -d -s AndroidRuntime:E clean';
		});
		await check('device framebuffer shows content', () => {
			const r = spawnSync(adb, ['exec-out', 'screencap', '-p'], { maxBuffer: 64 * 1024 * 1024 });
			if (r.error) throw new Error(`screencap failed: ${r.error.message}`);
			if (r.status !== 0) throw new Error(`screencap exited ${r.status}`);
			mkdirSync(out, { recursive: true });
			const file = join(out, 'android-device.png');
			writeFileSync(file, r.stdout);
			//50 KB rather than a token few KB: a rendered 1080x2400 game frame is ~87 KB, while a
			//blank or near-blank one (black screen, stuck splash) compresses under 10 KB - the
			//byte floor is what tells those apart without decoding the PNG
			if (r.stdout.length < 50 * 1024) throw new Error(`${file} is only ${r.stdout.length} bytes - a blank framebuffer compresses that small`);
			return `${(r.stdout.length / 1024).toFixed(0)} KB -> ${file}`;
		});
		await check('app process survived the smoke', () => {
			const alive = (run(adb, ['shell', 'pidof', pkg]).stdout ?? '').trim();
			if (!/^\d+$/.test(alive)) throw new Error(`${pkg} is gone after the smoke`);
			return `pid ${alive}`;
		});
	}

	const failed = results.filter((r) => !r.ok);
	for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.label}${r.note ? ` - ${r.note}` : ''}`);
	console.log(`\nsmokeAndroid: ${results.length - failed.length}/${results.length} checks passed`);
	return failed.length ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	main().then((code) => process.exit(code), (e) => { console.error(e); process.exit(1); });
}
