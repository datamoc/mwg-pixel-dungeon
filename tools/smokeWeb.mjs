#!/usr/bin/env node
/**
 * Mandatory smoke test for the packaged *web* release artifacts - the bytes the release actually
 * carries, not the `dist/` they were built from.
 *
 *   node tools/smokeWeb.mjs [--release release] [--zip <selfhost zip>] [--version <tag>]
 *        [--out tools/scratch/smoke]
 *
 * Structure first (cheap, no browser), then the artifacts a player actually opens:
 *
 * - the gzip standalone page boots from `file://` in **Chrome** and plays - true distribution
 *   mode, the emailed-attachment case, scripts unpacked at load through `DecompressionStream`;
 * - both standalone pages' embedded payloads are unpacked with Node's zlib and required to be
 *   byte-identical to the self-host tree's files. That proves the pages' unpack contract
 *   browser-free, and it is the *only* integrity check the brotli page gets: no engine on the
 *   probe matrix accepts the `DecompressionStream('br')` string the page passes (probed
 *   2026-10-08: Chrome 155 rejects both 'br' and 'brotli'; Firefox 157 accepts only the
 *   non-standard 'brotli', which the page does not send - see mwg's own note in
 *   tools/single-file.mjs), so the brotli page cannot boot live here;
 * - the self-host tree boots over HTTP in Chrome - and when `--zip` is given, from the extracted
 *   *zip the release will attach*, so a corrupted or wrongly-archived container fails here.
 *
 * Any structure failure skips the boots (a broken tree cannot boot, and the browsers cost
 * minutes). Every check prints `PASS`/`FAIL` and the exit code is non-zero on any failure, which
 * is what makes the release workflow's gate mandatory: this tool runs *before* `upload-artifact`,
 * so a red smoke blocks the upload, and with it the release job.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { brotliDecompressSync, gunzipSync } from 'node:zlib';
import { openGame, smoke } from './browserTest.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function arg(name, fallback) {
	const index = process.argv.indexOf(`--${name}`);
	return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

const release = resolve(ROOT, arg('release', 'release'));
const zip = arg('zip', null) ? resolve(arg('zip')) : null;
const version = arg('version', JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version);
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

/** unzip without this repository carrying archive code: the runner's own tools, like the packing. */
function extractZip(zipPath) {
	const dir = mkdtempSync(join(tmpdir(), 'mwgpd-smoke-zip-'));
	const r = process.platform === 'win32'
		? spawnSync('powershell', ['-NoProfile', '-Command', `Expand-Archive -LiteralPath '${zipPath}' -DestinationPath '${dir}' -Force`], { encoding: 'utf8' })
		: spawnSync('unzip', ['-q', '-o', zipPath, '-d', dir], { encoding: 'utf8' });
	if (r.status !== 0) throw new Error(`${zipPath} did not extract: ${(r.stderr ?? '').trim() || `exit ${r.status}`}`);
	return dir;
}

/** every file gets byte-identical `.gz`/`.br` siblings back (the self-host contract from pack-web) */
function verifySidecars(dir) {
	const files = readdirSync(dir, { recursive: true, withFileTypes: true })
		.filter((entry) => entry.isFile() && !entry.name.endsWith('.gz') && !entry.name.endsWith('.br'))
		.map((entry) => join(entry.parentPath ?? entry.path, entry.name).slice(dir.length + 1));
	for (const f of files) {
		const base = readFileSync(join(dir, f));
		for (const [ext, decompress] of [['.gz', gunzipSync], ['.br', brotliDecompressSync]]) {
			const sidecar = join(dir, `${f}${ext}`);
			if (!existsSync(sidecar)) throw new Error(`${f}${ext} is missing`);
			if (!decompress(readFileSync(sidecar)).equals(base)) throw new Error(`${f}${ext} decompresses to different bytes than ${f}`);
		}
	}
	return `${files.length} file(s), .gz/.br verified byte-identical`;
}

/** a single-file page that still fetches anything over the network would not survive `file://` */
function verifySelfContained(html, file) {
	const external = html.match(/<(?:script|link)\b[^>]*?(?:src|href)=["']https?:\/\//gi);
	if (external) throw new Error(`${file} still references ${external.length} external URL(s), e.g. ${external[0]}`);
	return 'all scripts/styles inlined';
}

/**
 * The page's own unpack contract, verified without a browser: parse `var FORMAT`/`var PAYLOADS`
 * out of the bootstrap (rendered by mwg's tools/single-file.mjs), decompress every base64
 * payload with Node's zlib, and require it byte-identical to the same-named file in the
 * self-host tree - the very dist bytes the page inlined at pack time.
 */
function verifyEmbeddedPayloads(html, file, sourceDir, expectedFormat) {
	const formatMatch = /var FORMAT=(".*?");/.exec(html);
	if (!formatMatch) throw new Error(`${file}: no bootstrap FORMAT found - not a single-file page?`);
	const format = JSON.parse(formatMatch[1]);
	if (format !== expectedFormat) throw new Error(`${file}: FORMAT is ${JSON.stringify(format)}, expected ${JSON.stringify(expectedFormat)}`);
	const payloadsMatch = /var PAYLOADS=(\[.*?\]);/.exec(html);
	if (!payloadsMatch) throw new Error(`${file}: no bootstrap PAYLOADS found`);
	const payloads = JSON.parse(payloadsMatch[1]);
	if (!payloads.length) throw new Error(`${file}: PAYLOADS is empty`);
	const decompress = format === 'gzip' ? gunzipSync : format === 'br' ? brotliDecompressSync : null;
	if (!decompress) throw new Error(`${file}: unexpected FORMAT ${JSON.stringify(format)}`);
	for (const payload of payloads) {
		const source = join(sourceDir, payload.name);
		if (!existsSync(source)) throw new Error(`${file}: embedded script ${payload.name} has no counterpart in ${sourceDir}`);
		if (!decompress(Buffer.from(payload.b64, 'base64')).equals(readFileSync(source))) {
			throw new Error(`${file}: embedded ${payload.name} unpacks to different bytes than ${sourceDir}/${payload.name}`);
		}
	}
	return `${payloads.length} embedded script(s), FORMAT=${format}, unpack byte-identical to the self-host tree`;
}

async function bootAndPlay(label, options) {
	let game;
	try {
		game = await openGame(options);
		if (!(await smoke(game, out))) throw new Error(`smoke checks failed for ${label} - see the FAIL lines above`);
	} finally {
		await game?.close();
	}
}

async function main() {
	if (process.argv.includes('--help') || process.argv.includes('-h')) {
		console.log('usage: node tools/smokeWeb.mjs [--release release] [--zip <selfhost zip>] [--version <tag>] [--out tools/scratch/smoke]');
		return 0;
	}
	const prefix = `spd-on-mwg-${version}`;
	const gzipPage = join(release, `${prefix}-standalone.html`);
	const brotliPage = join(release, `${prefix}-standalone-brotli.html`);
	console.log(`smokeWeb: release=${release}, version=${version}${zip ? `, zip=${zip}` : ''}`);

	//---- structure: the release's own bytes ----
	let ok = await check('gzip standalone page present and non-trivial', () => {
		if (!existsSync(gzipPage)) throw new Error(`${gzipPage} is missing - run npm run release:web with this version first`);
		const size = statSync(gzipPage).size;
		if (size < 1024 * 1024) throw new Error(`${gzipPage} is only ${size} bytes`);
		return `${(size / 1024 / 1024).toFixed(2)} MB`;
	});
	if (ok) ok = await check('gzip standalone page is self-contained', () => verifySelfContained(readFileSync(gzipPage, 'utf8'), gzipPage));
	ok = await check('brotli standalone page present and non-trivial', () => {
		if (!existsSync(brotliPage)) throw new Error(`${brotliPage} is missing - run npm run release:web with this version first`);
		const size = statSync(brotliPage).size;
		if (size < 1024 * 1024) throw new Error(`${brotliPage} is only ${size} bytes`);
		return `${(size / 1024 / 1024).toFixed(2)} MB`;
	}) && ok;
	if (ok) ok = await check('brotli standalone page is self-contained', () => verifySelfContained(readFileSync(brotliPage, 'utf8'), brotliPage));

	//the self-host tree: from the release zip when the workflow hands one over (that is the exact
	//container the release attaches), otherwise from the directory the zip would be made of
	let selfhost = null;
	if (zip) {
		ok = await check('self-host zip extracts', () => {
			const dir = extractZip(zip);
			const tree = join(dir, 'selfhost');
			if (!existsSync(tree)) throw new Error(`${zip} has no selfhost/ folder at its root`);
			selfhost = tree;
			return tree;
		}) && ok;
	} else {
		selfhost = join(release, 'selfhost');
		ok = await check('selfhost tree present', () => {
			if (!existsSync(selfhost)) throw new Error(`${selfhost} is missing - run npm run release:web with this version first (or pass --zip)`);
			return selfhost;
		}) && ok;
	}
	if (ok) ok = await check('selfhost carries the playable build', () => {
		const gameJs = join(selfhost, 'game.js');
		if (!existsSync(join(selfhost, 'index.html'))) throw new Error(`${selfhost}/index.html is missing`);
		const size = statSync(gameJs).size;
		if (size < 1024 * 1024) throw new Error(`${gameJs} is only ${size} bytes`);
		return `${(size / 1024 / 1024).toFixed(2)} MB game.js`;
	});
	if (ok) ok = await check('selfhost sidecars decompress byte-identical', () => verifySidecars(selfhost));
	if (ok) ok = await check('gzip standalone payload unpacks to the same game.js', () =>
		verifyEmbeddedPayloads(readFileSync(gzipPage, 'utf8'), gzipPage, selfhost, 'gzip'));
	if (ok) ok = await check('brotli standalone payload unpacks to the same game.js', () =>
		verifyEmbeddedPayloads(readFileSync(brotliPage, 'utf8'), brotliPage, selfhost, 'br'));

	//---- boots: the artifacts a player actually opens ----
	if (!ok) {
		console.log('\nstructure failed - skipping the browser boots (a broken tree cannot boot)');
	} else {
		await check('gzip standalone boots and plays (Chrome, file://)', () =>
			bootAndPlay('gzip standalone', { browser: 'chrome', url: pathToFileURL(gzipPage).href }));
		await check('selfhost tree boots and plays (Chrome, HTTP)', () =>
			bootAndPlay('selfhost', { browser: 'chrome', dist: selfhost }));
	}

	const failed = results.filter((r) => !r.ok);
	for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.label}${r.note ? ` - ${r.note}` : ''}`);
	console.log(`\nsmokeWeb: ${results.length - failed.length}/${results.length} checks passed`);
	return failed.length ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	main().then((code) => process.exit(code), (e) => { console.error(e); process.exit(1); });
}
