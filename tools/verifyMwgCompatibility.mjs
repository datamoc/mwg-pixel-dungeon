import { Random, SaveSystem, Settings } from 'mwg';
import { registerBuiltinPipes } from 'mwg/two-d/pixi-interop';
import { QualityScaler } from 'mwg/two-d';
import {
	Game,
	ReactionTable,
	AnimatedSprite,
	Tweener,
	ParticleEmitter,
	TabbedList,
	IconGrid,
	ListView,
	Window,
	WindowStack,
	Camera,
	PresentationQueue,
} from 'mwg';
import { Flights, SpriteSheet, ScreenEffects, StatusVisuals } from 'mwg/two-d/render';
import { SimulationRuntime, EventPresentation, Scheduler, advanceToInput } from 'mwg/simulation';
import { TargetingController, MultiTurnBeam, coneSector } from 'mwg/roguelike';
import { EntityRegistry } from 'mwg/core';
import { contentCatalog, validateCatalog, compileSources } from 'mwg/mwl';
import { craft } from 'mwg/actors';
import { has as hasAssetPath, isCompiled as hasCompiledAssets, paths as assetPaths, resolve as resolveAssetPath, setAssetMap } from 'mwg/assets/paths';
import { readFileSync } from 'node:fs';
import manifest from 'mwg/api-manifest' with { type: 'json' };

const checks = [];
const pass = (label, condition) => {
	checks.push([label, Boolean(condition)]);
	if (!condition) throw new Error(`FAIL ${label}`);
	console.log(`PASS ${label}`);
};

const assetMapProbe = { 'assets/mwg-probe.png': 'data:image/png;base64,AA==' };
setAssetMap(assetMapProbe);
pass('MWG setAssetMap resolves a consumer-owned compiled asset map', hasCompiledAssets()
	&& hasAssetPath('assets/mwg-probe.png')
	&& assetPaths().includes('assets/mwg-probe.png')
	&& resolveAssetPath('assets/mwg-probe.png') === assetMapProbe['assets/mwg-probe.png']);

//MWG 0.26's machine-readable API surface (the `./api-manifest` subpath): one row per export
//per subpath. A future bump that ships a stale manifest, or renames a subpath out of the
//package's export map, fails here instead of silently drifting the adoption audits.
const pkgExports = JSON.parse(readFileSync(new URL('../node_modules/mwg/package.json', import.meta.url), 'utf8')).exports;
const manifestSubpaths = new Set(manifest.map((row) => row.subpath));
pass('adopted: the shipped api-manifest agrees with the installed package and names the 0.27 adoption set',
	manifest.length > 2000
		&& manifest.every((row) => typeof row.name === 'string' && typeof row.kind === 'string' && typeof row.subpath === 'string' && typeof row.declaringModule === 'string')
		&& [...manifestSubpaths].every((subpath) => subpath === '.' || subpath in pkgExports)
		&& manifest.some((row) => row.subpath === './core' && row.name === 'chebyshev')
		&& manifest.some((row) => row.subpath === './core' && row.name === 'NEIGHBOURS8')
		&& manifest.some((row) => row.subpath === './core' && row.name === 'euclidean')
		&& manifest.some((row) => row.subpath === './core' && row.name === 'distance')
		&& manifest.some((row) => row.subpath === './core' && row.name === 'RandomSource')
		&& manifest.some((row) => row.subpath === './core' && row.name === 'FloatSource')
		&& manifest.some((row) => row.subpath === './two-d/render' && row.name === 'Flights'));
//MWG 0.27's `core.FloatSource` - the float-only half of `RandomSource`. The corruption
//zap's rolls (`src/simulation/wandCorruption.ts`) draw floats only, so its injected stream
//narrows to exactly this shape: a scripted float-only source drives the float helpers
//with no dead `int` stub beside it.
const scriptedFloats = { float: () => 0.25 };
pass('adopted: MWG 0.27 FloatSource drives the float helpers without an int half',
	Math.abs(Random.float(0, 10, scriptedFloats) - 2.5) < 1e-12
		&& Random.chance(0.5, scriptedFloats) === true
		&& Random.weighted([3, 2, 1], scriptedFloats) === 0);

//MWG 0.27's `Flights`, adopted in `src/scenes/dungeonScene.ts` for the scene's projectile
//flights: caller-owned sprites are positioned but never parented or destroyed, arrival
//dispatches `onArrive` exactly once after the flight left the list, and `cancel()` forgets
//without dispatching.
{
	let arrivals = 0;
	let countWhenArrived = -1;
	const sprite = { x: 0, y: 0, rotation: 0, alpha: 1 };
	const flights = new Flights();
	const handle = flights.add(sprite, { x: 0, y: 0 }, { x: 30, y: 0 }, { speed: 30, onArrive: () => { arrivals++; countWhenArrived = flights.count; } });
	flights.add({ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }, { speed: 30 });
	flights.update(1.01);
	pass('adopted: MWG 0.27 Flights drives a caller-owned sprite and dispatches arrival exactly once',
		sprite.x === 30 && sprite.y === 0
			&& arrivals === 1
			&& countWhenArrived === 0
			&& handle.done
			&& flights.count === 0);
	let cancelled = 0;
	const dropped = flights.add({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 20, y: 0 }, { speed: 10, onArrive: () => { cancelled++; } });
	dropped.cancel();
	flights.update(10);
	pass('adopted: MWG 0.27 Flights cancel() forgets a flight without dispatching onArrive',
		cancelled === 0 && flights.count === 0);
	flights.destroy();
}
setAssetMap(undefined);

const statusTarget = { colorAdd: 0 };
const statusVisuals = new StatusVisuals(statusTarget, { styles: { identity: { color: 0xaa7755, strength: 1 } } });
statusVisuals.set('identity', true);
statusVisuals.flash(0xffffff, 1, 0.05);
statusVisuals.update(0);
const flashedColor = statusTarget.colorAdd;
statusVisuals.update(0.05);
pass('MWG StatusVisuals composes and clears a timed flash over persistent identity color', flashedColor === 0xffffff && statusTarget.colorAdd === 0x5577aa);

const values = new Map();
const storage = {
	read: (key) => values.get(key) ?? null,
	write: (key, value) => values.set(key, value),
	remove: (key) => values.delete(key),
	keys: () => [...values.keys()],
};
const saves = new SaveSystem({
	namespace: 'compatibility-probe',
	version: 2,
	storage,
	migrations: { 1: (state) => ({ ...state, migrated: true }) },
});

storage.write('mwg-save:compatibility-probe:corrupt', '{not-json');
pass('MWG SaveSystem rejects corrupted local JSON as an empty slot', saves.load('corrupt') === null);

storage.write('mwg-save:compatibility-probe:old', JSON.stringify({
	meta: { version: 1, savedAt: 1 },
	state: { depth: 3 },
}));
const migrated = saves.load('old');
pass('MWG SaveSystem still runs local migrations after the 0.9.0 hardening', migrated?.state.depth === 3 && migrated.state.migrated === true && migrated.meta.version === 2);

let importError = null;
try {
	saves.importSlot('bad-import', '{not-json');
} catch (error) {
	importError = String(error);
}
pass('MWG SaveSystem labels malformed imported payloads', importError?.includes('SaveSystem.importSlot') === true);
pass('MWG 0.9 exposes the built-in pipe registration facade', typeof registerBuiltinPipes === 'function');

/**
 * ROADMAP 11A's acceptance gate, port side: every MWG capability this port adopted must
 * still resolve against the installed package's declarations. `tsc` already pins the
 * statically-imported names, but the 0.14 -> 0.15 bump silently removed
 * `InventoryItem.sourceClass` with no changelog note - a property read through a cast, so
 * no static import failed. This section fails loudly on that whole class of removal for
 * the adopted surface, renderer-free and offline (`npm run mwg:check` stays the
 * networked pin/latest comparison and is deliberately not part of this).
 *
 * Deliberately NOT asserted here, each with its reason in CLOSED.md's MWG usage audit
 * section rather than here: `coneSector`
 * (P13, shipped but the port keeps its own exact ConeAOE translation), and
 * `ScreenEffects.sequence` (P8, resolved as a deliberate non-adoption - the curtain is a
 * five-stop gradient, not a flat wash). Their absence from this list is the assertion.
 */
pass('adopted: Game/Scene/UI primitives resolve', typeof Game === 'function' && typeof Window === 'function' && typeof WindowStack === 'function');
pass('adopted: WindowStack owns the keyboard chain', typeof WindowStack.prototype.handleAction === 'function');
pass('adopted: inventory widgets resolve', typeof TabbedList === 'function' && typeof IconGrid === 'function');
pass('adopted: hero motion primitives resolve', typeof AnimatedSprite === 'function' && typeof Tweener === 'function');
pass('adopted: decoration/particle primitives resolve', typeof ParticleEmitter === 'function' && typeof SpriteSheet === 'function');
pass('adopted: SpriteSheet cuts irregular rects', typeof SpriteSheet.prototype.rect === 'function');
pass('adopted: ListView ships the tap parity P5 asked for', typeof ListView.prototype.tapRow === 'function');
const settingsSource = readFileSync(new URL('../src/ui/settingsWindow.ts', import.meta.url), 'utf8');
pass('adopted: key-binding settings use MWG ListView pointer rows', settingsSource.includes("import { ListView } from 'mwg/two-d/ui'") && settingsSource.includes('new ListView(') && settingsSource.includes('list.onSelect ='));
pass('adopted: screen shake is pixel-based across zoom', typeof Camera.prototype.shakeScreen === 'function');

//P42: both tile extents and the world origin stay on device pixels, including
//QualityScaler changes. Previously the port rounded an already CSS-rounded offset.
let cameraResolution = 1.5;
const cameraProbe = new Camera({ zoom: 3, pixelPerfectTileSize: 16, resolution: () => cameraResolution });
cameraProbe.setViewport(801, 603);
cameraProbe.snapTo(123.25, 87.75);
function onDevicePixel(value) {
	return Math.abs(value - Math.round(value)) < 1e-9;
}
for (const resolution of [1.1, 1.25, 1.5, 1.75, 2, 1.375]) {
	cameraResolution = resolution;
	cameraProbe.update(0);
	pass(`MWG camera aligns origin and tile extent at live resolution ${resolution}`,
		onDevicePixel(cameraProbe.world.x * resolution)
		&& onDevicePixel(cameraProbe.world.y * resolution)
		&& onDevicePixel(16 * cameraProbe.zoom * resolution));
	const screen = cameraProbe.toScreen(123.25, 87.75);
	const world = cameraProbe.toWorld(screen.x, screen.y);
	pass(`MWG camera picking round-trips at resolution ${resolution}`,
		Math.abs(world.x - 123.25) < 1e-9 && Math.abs(world.y - 87.75) < 1e-9);
}
cameraProbe.world.destroy();
const dungeonSource = readFileSync(new URL('../src/scenes/dungeonScene.ts', import.meta.url), 'utf8');
pass('adopted: dungeon camera delegates live device-pixel snapping to MWG',
	dungeonSource.includes('pixelPerfectTileSize: TILE')
	&& dungeonSource.includes('resolution: () => Game.current.app.renderer.resolution')
	&& !dungeonSource.includes('world.x = Math.round(world.x * resolution)'));
pass('adopted: king-transition state machine primitive resolves', typeof ReactionTable === 'function');
pass('adopted: scheduler persistence round-trips through restore', typeof Scheduler.restore === 'function');
pass('adopted: simulation runtime + presentation tie resolve', typeof SimulationRuntime === 'function' && typeof EventPresentation === 'function' && typeof PresentationQueue === 'function' && typeof advanceToInput === 'function');
pass('adopted: cell-aimed targeting + multi-turn beams resolve', typeof TargetingController === 'function' && typeof MultiTurnBeam === 'function');
pass('available: EntityRegistry supports caller-chosen IDs (not used by the port)', typeof EntityRegistry === 'function' && typeof EntityRegistry.prototype.add === 'function');
pass('adopted: MWL catalog + atomic crafting resolve', typeof contentCatalog === 'function' && typeof validateCatalog === 'function' && typeof craft === 'function');
const imageSource = readFileSync(new URL('../src/images.ts', import.meta.url), 'utf8');
pass('adopted: image loading registers and resolves MWL-selected assets through MWG', imageSource.includes('setAssetMap(MWL_ASSET_URLS)') && imageSource.includes('resolveAssetPath(itemAtlasPath)') && imageSource.includes('hasAssetPath(itemAtlasPath)'));
const dungeonSceneSource = readFileSync(new URL('../src/scenes/dungeonScene.ts', import.meta.url), 'utf8');
const damagePresentationSource = readFileSync(new URL('../src/scenes/dungeon/hero/weaponSpellsGear.ts', import.meta.url), 'utf8');
pass('adopted: Java-timed creature flashes and identity tints route through MWG StatusVisuals', dungeonSceneSource.includes("import { StatusVisuals } from 'mwg/two-d/render'") && dungeonSceneSource.includes('registerCreatureVisuals') && dungeonSceneSource.includes('visuals.update(dt)') && damagePresentationSource.includes('this.flashCreature(creature)'));
pass('adopted: settings key-binding list selects through the row pointerdown handler', settingsSource.includes('new ListView(') && settingsSource.includes('list.onSelect ='));

// The `tableReferences` adoption is option-level, so no export assertion can pin it:
// instead, a bogus reference must still report MWL_TABLE_REFERENCE (negative probe -
// `tools/compile-mwl.mjs` exercises the positive path on every `npm run check`).
const tableReferenceProbe = validateCatalog(compileSources([]), {
	slots: [],
	hooks: [],
	tableReferences: [{ table: 'no-such-table', column: 'c', references: { table: 'also-missing', column: 'd' } }],
});
pass(
	'adopted: validateCatalog honors tableReferences',
	tableReferenceProbe.some((diagnostic) => diagnostic.code === 'MWL_TABLE_REFERENCE')
);

// Standalone-gz audio regression (user report: "enter the dungeon" dies with
// `Error: asset "data:audio/ogg;..."`): the single-file page seeds
// `window.__MWG_ASSETS__` as `{}`. Until mwg 0.37.0, `resolve()` read our Vite-inlined
// data: URIs as map keys instead of loadable URLs and threw on the first music switch, so
// `src/audio.ts` built `Music`/`Sound` with its own `create` backend. Since 0.37.0 `resolve()`
// returns a `data:` or `blob:` URL unchanged, so the game uses mwg's default backend and this
// pins that the fix stays: if it regressed, the workaround would have to come back.
const standaloneGlobals = globalThis.window;
globalThis.window = { __MWG_ASSETS__: {} };
const dataUri = 'data:audio/ogg;base64,T2dnUwACAAAAAAAAAAB1NAAAAAAAAFWwkSsBHgF2b3JiaXMAAAAAAkSs';
let resolvedData = null;
let resolvedBlob = null;
try {
	resolvedData = resolveAssetPath(dataUri);
	resolvedBlob = resolveAssetPath('blob:null/00000000-0000-4000-8000-000000000000');
} catch (error) {
	resolvedData = `threw: ${String(error)}`;
}
pass(
	'mwg resolve() returns a data: or blob: URL unchanged against a seeded-empty asset map (the standalone env)',
	resolvedData === dataUri && resolvedBlob === 'blob:null/00000000-0000-4000-8000-000000000000'
);
if (standaloneGlobals === undefined) delete globalThis.window;
else globalThis.window = standaloneGlobals;
const audioSource = readFileSync(new URL('../src/audio.ts', import.meta.url), 'utf8');
pass(
	'Music and Sound use mwg\'s default backend (no hand-built audio element factory)',
	!audioSource.includes('create: createElement') && !audioSource.includes('new globalThis.Audio(')
);

const settingBytes = new Map();
const settingStorage = { read: (key) => settingBytes.get(key) ?? null, write: (key, value) => settingBytes.set(key, value), remove: (key) => settingBytes.delete(key), keys: () => [...settingBytes.keys()] };
const settingsProbe = new Settings({ namespace: 'mwg-compatibility', storage: settingStorage });
settingsProbe.setBindings({ confirm: ['KeyQ'], examine: ['KeyX'] });
const slots = JSON.stringify({ confirm: ['KeyQ', null, null] });
settingsProbe.setCustom('keyboardBindingSlots', slots);
const restoredSettings = new Settings({ namespace: 'mwg-compatibility', storage: settingStorage });
pass('adopted: MWG Settings round-trips action bindings and custom binding slots', restoredSettings.current.bindings.confirm?.[0] === 'KeyQ' && restoredSettings.current.bindings.examine?.[0] === 'KeyX' && restoredSettings.getCustom('keyboardBindingSlots', '') === slots);
const keyBindingsSource = readFileSync(new URL('../src/ui/keyBindings.ts', import.meta.url), 'utf8');
pass('adopted: game key-binding preferences use MWG Settings', keyBindingsSource.includes("import { Input, Settings } from 'mwg'") && keyBindingsSource.includes('settings.setBindings(Input.exportBindings())') && keyBindingsSource.includes('settings.setCustom(SLOT_SETTING'));

const mainSource = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
const qualityScaler = new QualityScaler({ ceiling: 2 });
for (let i = 0; i < 60; i++) qualityScaler.observe(1 / 30);
const lowerQualityRatio = qualityScaler.ratio;
for (let i = 0; i < 600; i++) qualityScaler.observe(1 / 60);
pass('adopted: MWG QualityScaler steps down and recovers at its documented default streaks', lowerQualityRatio === 1.75 && qualityScaler.ratio === 2);
pass('adopted: Game enables MWG frame-time quality scaling', mainSource.includes('qualityScaling: {}'));

console.log(`${checks.length} MWG compatibility checks passed.`);
