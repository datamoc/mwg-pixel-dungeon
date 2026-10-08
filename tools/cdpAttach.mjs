/**
 * Attaches to a Chromium page that is already running somewhere this repository cannot spawn -
 * the Windows desktop host's WebView2, or an Android WebView reached through an `adb forward` -
 * and returns the same driver surface `mwg/tools/browser-driver`'s `driveChrome` returns, so
 * `openGame` and `smoke` from `tools/browserTest.mjs` run unchanged against a *shipped artifact's
 * own* web view:
 *
 *   const target = await waitForPageTarget('http://127.0.0.1:9222');
 *   const driver = await attachCdp({ wsUrl: target.webSocketDebuggerUrl });
 *
 * The channel mirrors the framework driver's CDP implementation (`cdpChannel`, `evaluate`,
 * `script`, `tap`, `screenshot`, the three console-error channels) - same message shapes, same
 * 20 s command timeout - plus `Emulation.setDeviceMetricsOverride`, which is what lets a
 * 1280x720 desktop window or a portrait phone report the 1568x779 viewport the hero-slot
 * choreography in `browserTest.mjs` was measured against (P41 applies the same override to
 * headed Chrome runs; here it is what makes the shared `startGame` taps land anywhere).
 *
 * `close()` closes the websocket and nothing else: the host process belongs to the caller, which
 * is also the only thing that can kill it (a WebView2 or an Android app outlives any one page
 * target). Node 22+ for the global `WebSocket` - the release jobs, the deploy workflow's browser
 * smoke and local runs all have it.
 */
import { buildTapSequence, readinessExpression } from 'mwg/tools/browser-driver';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function withTimeout(work, timeoutMs, label) {
	let timer;
	const timeout = new Promise((_resolve, reject) => {
		timer = setTimeout(() => reject(new Error(`${label} timed out after ${timeoutMs} ms`)), timeoutMs);
		//the loser must not hold the event loop: a smoke that hit its deadline exits promptly
		timer.unref?.();
	});
	return Promise.race([work.finally(() => clearTimeout(timer)), timeout]);
}

/** a JSON-RPC channel over one WebSocket: `send(method, params)` awaits its reply, `onEvent`
 * receives the rest. Mirrors `cdpChannel` in mwg's tools/browser-driver.mjs. */
function cdpChannel(socket) {
	let nextId = 1;
	const pending = new Map();
	const listeners = new Map();

	socket.addEventListener('message', (event) => {
		const frame = JSON.parse(event.data.toString());
		if (frame.id !== undefined && pending.has(frame.id)) {
			const { resolveFrame, rejectFrame } = pending.get(frame.id);
			pending.delete(frame.id);
			if (frame.error) rejectFrame(new Error(`CDP ${frame.error.message ?? JSON.stringify(frame.error)}`));
			else resolveFrame(frame.result ?? {});
		} else if (frame.method) {
			for (const listener of listeners.get(frame.method) ?? []) listener(frame.params ?? {});
		}
	});

	return {
		send: (method, params = {}) =>
			withTimeout(
				new Promise((resolveFrame, rejectFrame) => {
					const id = nextId++;
					pending.set(id, { resolveFrame, rejectFrame });
					socket.send(JSON.stringify({ id, method, params }));
				}),
				20000,
				`CDP ${method} timed out`,
			),
		onEvent: (method, listener) => {
			if (!listeners.has(method)) listeners.set(method, []);
			listeners.get(method).push(listener);
		},
	};
}

/** same console-argument text extraction as the framework driver's `cdpTextOf` */
function cdpTextOf(args) {
	return args
		.map((arg) => {
			if (typeof arg?.value === 'string') return arg.value;
			if (typeof arg?.description === 'string') return arg.description;
			return JSON.stringify(arg?.value ?? null);
		})
		.join(' ');
}

function openSocket(url, timeoutMs = 10000) {
	return new Promise((resolveSocket, reject) => {
		const socket = new WebSocket(url);
		const timer = setTimeout(() => {
			try {
				socket.close();
			} catch {
				// already gone; the rejection below is what matters
			}
			reject(new Error(`CDP websocket did not open within ${timeoutMs} ms: ${url}`));
		}, timeoutMs);
		timer.unref?.();
		socket.addEventListener('open', () => {
			clearTimeout(timer);
			resolveSocket(socket);
		});
		socket.addEventListener('error', () => {
			clearTimeout(timer);
			reject(new Error(`CDP websocket error connecting to ${url}`));
		}, { once: true });
	});
}

/**
 * Polls a Chromium debugging endpoint (`http://127.0.0.1:<port>`) until `/json/list` shows a
 * page target, optionally preferring one whose URL matches `prefer` (a host app can list more
 * than one page - e.g. an untouched `about:blank` beside the game). Throws with the last
 * observed state rather than returning null, so a failed smoke names what was missing.
 */
export async function waitForPageTarget(httpBase, { timeoutMs = 60000, prefer } = {}) {
	const started = Date.now();
	let last = 'no attempt yet';
	for (;;) {
		try {
			const response = await fetch(`${httpBase}/json/list`);
			if (response.ok) {
				const targets = await response.json();
				const pages = (Array.isArray(targets) ? targets : []).filter((t) => t.type === 'page' && t.webSocketDebuggerUrl);
				const chosen = (prefer && pages.find((t) => prefer.test(t.url ?? ''))) ?? pages[0];
				if (chosen) return chosen;
				last = `${(Array.isArray(targets) ? targets : []).length} target(s), none of type "page"`;
			} else {
				last = `/json/list answered ${response.status}`;
			}
		} catch (e) {
			last = e?.message ?? String(e);
		}
		if (Date.now() - started > timeoutMs) {
			throw new Error(`no debuggable page appeared at ${httpBase} within ${Math.round(timeoutMs / 1000)} s (last: ${last})`);
		}
		await sleep(200);
	}
}

/**
 * Attaches to `wsUrl` (a `webSocketDebuggerUrl` from `waitForPageTarget`) and returns a
 * `BrowserDriver`-shaped object. `viewport` is applied through `Emulation.setDeviceMetricsOverride`
 * immediately, before the readiness poll - the shared choreography assumes 1568x779, and applying
 * it early gives the page's own resize handling time to lay out before `waitReady` returns.
 */
export async function attachCdp({ wsUrl, viewport = { width: 1568, height: 779 }, kind = 'chrome-cdp' } = {}) {
	const socket = await openSocket(wsUrl);
	const cdp = cdpChannel(socket);
	const errors = [];
	//the same three channels the framework driver collects, so `consoleErrors` means the same thing
	cdp.onEvent('Runtime.consoleAPICalled', (params) => {
		if (params.type === 'error') errors.push(cdpTextOf(params.args ?? []));
	});
	cdp.onEvent('Log.entryAdded', (params) => {
		if (params.entry?.level === 'error') errors.push(params.entry.text ?? JSON.stringify(params.entry));
	});
	cdp.onEvent('Runtime.exceptionThrown', (params) => {
		errors.push(params.exceptionDetails?.text ?? params.exceptionDetails?.exception?.description ?? 'exception');
	});
	await cdp.send('Page.enable');
	await cdp.send('Runtime.enable');
	await cdp.send('Log.enable');
	await cdp.send('Emulation.setDeviceMetricsOverride', {
		width: viewport.width,
		height: viewport.height,
		deviceScaleFactor: 1,
		mobile: false,
	});

	//mirrors the driver's `evaluate`: parens-wrapped, value by value, promise-awaiting on request
	const evaluate = async (expression, awaitPromise = false) => {
		const { result } = await cdp.send('Runtime.evaluate', {
			expression: `(${expression})`,
			returnByValue: true,
			awaitPromise,
		});
		if (result?.subtype === 'error' || result?.type === 'error') {
			throw new Error(`page evaluation threw: ${result.description ?? expression}`);
		}
		return result?.value;
	};

	let closed = false;
	return {
		kind,
		//an attached page is the host app's own, already loading where it means to - navigating is
		//only for a caller that passes a url
		goto: (url) => (url ? cdp.send('Page.navigate', { url }).then(() => undefined) : undefined),
		//same readiness predicate and timeout shape as the driver, but a failed evaluation reads as
		//"not ready yet": attaching mid-boot races the host's own navigation, and a swapped
		//execution context is exactly that, not a dead page
		waitReady: async (_url, timeoutMs = 60000) => {
			const started = Date.now();
			for (;;) {
				let ready = false;
				try {
					ready = (await evaluate(readinessExpression())) === true;
				} catch {
					ready = false;
				}
				if (ready) return;
				if (Date.now() - started > timeoutMs) {
					const suffix = errors.length ? `; page errors: ${errors.join('; ')}` : '';
					throw new Error(`no mwg game became ready within ${Math.round(timeoutMs / 1000)} s (window.__MWG__ and a sized canvas)${suffix}`);
				}
				await sleep(100);
			}
		},
		evaluate,
		script: (fn, ...args) => evaluate(`(${fn.toString()})(...${JSON.stringify(args)})`, true),
		tap: async (xFraction, yFraction) => {
			const point = await evaluate(
				'(() => { const box = document.querySelector("canvas").getBoundingClientRect(); return { x: box.x, y: box.y, w: box.width, h: box.height }; })()',
			);
			const x = Math.round(point.x + point.w * xFraction);
			const y = Math.round(point.y + point.h * yFraction);
			//the driver's own CDP tap sequence, via its published helper
			const { buildTapSequence } = await import('mwg/tools/browser-driver');
			for (const event of buildTapSequence(x, y)) {
				await cdp.send('Input.dispatchMouseEvent', event);
			}
		},
		screenshot: async () => {
			const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true });
			return Buffer.from(data, 'base64');
		},
		consoleErrors: () => [...errors],
		close: async () => {
			if (closed) return;
			closed = true;
			try {
				socket.close();
			} catch {
				// already closed
			}
		},
	};
}
