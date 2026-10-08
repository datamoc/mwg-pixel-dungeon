#!/usr/bin/env node
/**
 * Mandatory smoke test for the packaged *desktop* release artifact - the zip the release carries,
 * booted from its own executable.
 *
 *   node tools/smokeDesktop.mjs [--zip <path> | --dir release/desktop] [--out tools/scratch/smoke]
 *
 * Structure first (the exe, the self-contained .NET runtime, the WebView2 assemblies, the `web`
 * folder the host loads), then a real boot: the executable is started with WebView2's documented
 * `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=...` (Microsoft Learn, "WebView2
 * browser flags" - `remote-debugging-port` is an allowed flag), the page it opens is attached over
 * CDP with tools/cdpAttach.mjs, and the same `openGame` + `smoke` choreography as
 * `npm run browser:test` runs against it - title screen to level 1, no console errors, non-blank
 * pixels. The host process is killed tree-and-all afterwards.
 *
 * The boot needs Windows (the artifact is a win-x64 executable) and the WebView2 Evergreen Runtime
 * (present on every current Windows 10/11 and on the `windows-latest` runner the release workflow
 * pins). Anywhere else the boot checks fail loudly rather than being skipped: this is a release
 * gate, and a gate that could not check must not report success.
 */
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdtempSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pickFreePort } from 'mwg/tools/browser-driver';
import { attachCdp, waitForPageTarget } from './cdpAttach.mjs';
import { openGame, smoke } from './browserTest.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function arg(name, fallback) {
	const index = process.argv.indexOf(`--${name}`);
	return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

const zip = arg('zip', null) ? resolve(arg('zip')) : null;
const dir = arg('dir', null) ? resolve(arg('dir')) : resolve(ROOT, join('release', 'desktop'));
const out = resolve(ROOT, arg('out', join('tools', 'scratch', 'smoke')));

const results = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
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

/** the runner's own archiver both ways: Compress-Archive packed it, tar (bsdtar) reads zip too */
function extractZip(zipPath) {
	const target = mkdtempSync(join(tmpdir(), 'mwgpd-smoke-desktop-'));
	const r = spawnSync('tar', ['-xf', zipPath, '-C', target], { encoding: 'utf8' });
	if (r.status !== 0) throw new Error(`${zipPath} did not extract: ${(r.stderr ?? '').trim() || `exit ${r.status}`}`);
	return target;
}

async function main() {
	if (process.argv.includes('--help') || process.argv.includes('-h')) {
		console.log('usage: node tools/smokeDesktop.mjs [--zip <path> | --dir release/desktop] [--out tools/scratch/smoke]');
		return 0;
	}

	//---- structure: the artifact's own bytes ----
	const appRoot = zip ? extractZip(zip) : dir;
	console.log(`smokeDesktop: app=${appRoot}${zip ? ` (from ${zip})` : ''}`);
	await check('host executable present and non-trivial', () => {
		const exe = join(appRoot, 'MwgDesktopHost.exe');
		if (!existsSync(exe)) throw new Error(`${exe} is missing`);
		const size = statSync(exe).size;
		if (size < 50 * 1024) throw new Error(`${exe} is only ${size} bytes`);
		return `${(size / 1024).toFixed(0)} KB`;
	});
	await check('self-contained .NET runtime shipped', () => {
		//coreclr.dll only exists in a self-contained publish; a framework-dependent one would make
		//the player install a runtime, which pack-desktop.mjs refuses to do
		if (!existsSync(join(appRoot, 'coreclr.dll'))) throw new Error(`${appRoot}/coreclr.dll is missing - not a self-contained publish`);
		if (!existsSync(join(appRoot, 'MwgDesktopHost.dll'))) throw new Error(`${appRoot}/MwgDesktopHost.dll is missing`);
		return 'coreclr.dll + MwgDesktopHost.dll';
	});
	await check('WebView2 assemblies shipped', () => {
		if (!existsSync(join(appRoot, 'Microsoft.Web.WebView2.Core.dll'))) throw new Error(`${appRoot}/Microsoft.Web.WebView2.Core.dll is missing`);
		return 'Microsoft.Web.WebView2.Core.dll';
	});
	const structureOk = await check('web folder carries the playable build', () => {
		if (!existsSync(join(appRoot, 'web', 'index.html'))) throw new Error(`${appRoot}/web/index.html is missing`);
		const gameJs = join(appRoot, 'web', 'game.js');
		const size = statSync(gameJs).size;
		if (size < 1024 * 1024) throw new Error(`${gameJs} is only ${size} bytes`);
		return `${(size / 1024 / 1024).toFixed(2)} MB game.js`;
	});

	//---- boot: start the exe, probe the live game ----
	if (!structureOk) {
		console.log('\nstructure failed - skipping the boot (a broken tree cannot boot)');
	} else if (process.platform !== 'win32') {
		for (const label of ['exe boots and the game plays (WebView2, CDP)', 'host exits cleanly on kill']) {
			results.push({ label, ok: false, note: 'the desktop artifact is win-x64; boot it on Windows (the release workflow runs this on windows-latest)' });
		}
	} else {
		let lastChild = null;
		await check('exe boots and the game plays (WebView2, CDP)', async () => {
			const port = await pickFreePort();
			//a throwaway WebView2 profile: Program.cs honours this over its default per-user
			//location, so a host the developer left open cannot lock the smoke out and the smoke
			//cannot write its half-finished game into that profile
			const profile = mkdtempSync(join(tmpdir(), 'mwgpd-webview2-'));
			const output = [];
			const child = spawn(join(appRoot, 'MwgDesktopHost.exe'), [], {
				cwd: appRoot,
				env: {
					...process.env,
					WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${port}`,
					MWG_DESKTOP_USER_DATA: profile,
				},
				stdio: ['ignore', 'pipe', 'pipe'],
			});
			lastChild = child;
			for (const stream of [child.stdout, child.stderr]) {
				stream?.on('data', (chunk) => {
					output.push(chunk);
					if (output.length > 64) output.shift();
				});
			}
			const tail = () => Buffer.concat(output.map((c) => (Buffer.isBuffer(c) ? c : Buffer.from(c)))).toString('utf8').slice(-2048).trim();
			let driver;
			try {
				const target = await Promise.race([
					//the host navigates itself; its game page is the one to attach (game.mwg.local),
					//with any other page as fallback
					waitForPageTarget(`http://127.0.0.1:${port}`, { timeoutMs: 90000, prefer: /game\.mwg\.local/ }),
					new Promise((_resolve, reject) => {
						child.once('exit', (code, signal) =>
							reject(new Error(`MwgDesktopHost.exe exited (code ${code}, signal ${signal}) before exposing a debuggable page; host output:\n${tail() || '(none)'}`)));
					}),
				]);
				driver = await attachCdp({ wsUrl: target.webSocketDebuggerUrl, kind: 'webview2' });
				const game = await openGame({ browser: 'webview2', driver });
				if (!(await smoke(game, out))) throw new Error('smoke checks failed - see the FAIL lines above');
			} finally {
				await driver?.close().catch(() => {});
				if (child.exitCode === null) {
					//tree-kill: WebView2 helper processes are children of the host
					spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
				}
			}
			return `debug port ${port}, host output tail: ${tail() || '(empty)'}`;
		});
		await check('host process is gone after the kill', async () => {
			if (!lastChild) throw new Error('no host process was started');
			if (lastChild.exitCode === null && lastChild.signalCode === null) {
				await Promise.race([once(lastChild, 'exit'), sleep(5000)]);
			}
			if (lastChild.exitCode === null && lastChild.signalCode === null) throw new Error('the host is still running after taskkill /T /F');
			return lastChild.exitCode === null ? `terminated by signal ${lastChild.signalCode}` : `exit code ${lastChild.exitCode}`;
		});
	}

	const failed = results.filter((r) => !r.ok);
	for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.label}${r.note ? ` - ${r.note}` : ''}`);
	console.log(`\nsmokeDesktop: ${results.length - failed.length}/${results.length} checks passed`);
	return failed.length ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	main().then((code) => process.exit(code), (e) => { console.error(e); process.exit(1); });
}
