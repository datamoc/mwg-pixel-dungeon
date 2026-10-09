import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import ts from 'typescript';

/**
 * Roadmap R132: the journal documents (`journal/Document.java`), the Guidebook and page
 * items with their drops (`items/journal/*`, `RegularLevel`/`LaboratoryRoom`/`EntranceRoom`
 * placement) and the `flashForDocument` sites - all as scene-free modules under
 * `src/journal/`, so this suite pins the state machine and the drop math directly.
 */
export function verifyJournalDocs(require, check) {
	const document = require('./document');
	const drops = require('./pageDrops');
	const items = require('./pageItems');

	check('fresh documents start unfound except the dungeon intro', () => {
		document.resetDocuments();
		assert.equal(document.isPageRead('intros', 'Dungeon'), true);
		assert.equal(document.anyPagesFound('adventurersGuide'), false);
		assert.equal(document.anyPagesFound('alchemyGuide'), false);
		assert.equal(document.anyPagesFound('sewersGuard'), false);
		assert.equal(document.allPagesFound('adventurersGuide'), false);
	});

	check('adventurer pages keep Java insertion order', () => {
		assert.deepEqual(document.pageNames('adventurersGuide').slice(0, 8), [
			'Intro', 'Examining', 'Surprise_Attacks', 'Identifying', 'Food', 'Alchemy', 'Dieing', 'Searching',
		]);
		assert.deepEqual(document.pageNames('alchemyGuide').slice(0, 3), ['Potions', 'Stones', 'Energy_Food']);
		assert.equal(document.pageIndexOf('adventurersGuide', 'Magic'), 13);
		assert.equal(document.pageIndexOf('adventurersGuide', 'Nope'), -1);
	});

	//`Messages.get` lowercases the whole key (tag `v3.3.8`); the flashing journal button's story window showed
	//`...adventurers_guide.Dieing.title` raw when the page name was not lowercased.
	check('page title/body keys are lowercased and exist in the generated catalog', () => {
		assert.equal(document.docPageTitleKey('adventurersGuide', 'Dieing'), 'journal.document.adventurers_guide.dieing.title');
		assert.equal(document.docPageBodyKey('adventurersGuide', 'Surprise_Attacks'), 'journal.document.adventurers_guide.surprise_attacks.body');
		const catalog = readFileSync(new URL('../src/generated/spdMessages.ts', import.meta.url), 'utf8');
		for (const page of document.pageNames('adventurersGuide')) {
			for (const key of [document.docPageTitleKey('adventurersGuide', page), document.docPageBodyKey('adventurersGuide', page)]) {
				assert.ok(catalog.includes(`"${key}"`) || catalog.includes(`'${key}'`), `catalog has no ${key}`);
			}
		}
	});

	check('find/read/delete/unread move single pages through FOUND and READ', () => {
		document.resetDocuments();
		assert.equal(document.findPage('adventurersGuide', 'Intro'), true);
		assert.equal(document.findPage('adventurersGuide', 'Intro'), false);
		assert.equal(document.findPage('adventurersGuide', 'Nope'), false);
		assert.equal(document.isPageFound('adventurersGuide', 'Intro'), true);
		assert.equal(document.isPageRead('adventurersGuide', 'Intro'), false);
		assert.equal(document.readPage('adventurersGuide', 'Intro'), true);
		assert.equal(document.isPageRead('adventurersGuide', 'Intro'), true);
		assert.equal(document.unreadPage('adventurersGuide', 'Intro'), true);
		assert.equal(document.isPageFound('adventurersGuide', 'Intro'), true);
		assert.equal(document.isPageRead('adventurersGuide', 'Intro'), false);
		assert.equal(document.deletePage('adventurersGuide', 'Intro'), true);
		assert.equal(document.isPageFound('adventurersGuide', 'Intro'), false);
		assert.equal(document.deletePage('adventurersGuide', 'Intro'), false);
	});

	check('unreadPageIdx restores FOUND instead of repeating the int-overload bug', () => {
		document.resetDocuments();
		document.findPageIdx('adventurersGuide', 0);
		document.readPageIdx('adventurersGuide', 0);
		// Java's unreadPage(int) calls deletePage by mistake; the port unreads instead.
		assert.equal(document.unreadPageIdx('adventurersGuide', 0), true);
		assert.equal(document.isPageFoundIdx('adventurersGuide', 0), true);
		assert.equal(document.isPageReadIdx('adventurersGuide', 0), false);
		assert.equal(document.findPageIdx('adventurersGuide', 99), false);
	});

	check('guidebook pickup finds the seven starting pages', () => {
		assert.deepEqual([...items.GUIDEBOOK_PICKUP_PAGES], [
			'Intro', 'Examining', 'Surprise_Attacks', 'Identifying', 'Food', 'Alchemy', 'Dieing',
		]);
	});

	check('entrance drops gate on read and found state', () => {
		assert.equal(drops.entranceGuidebookDrops(1, false, false), true);
		assert.equal(drops.entranceGuidebookDrops(1, true, false), false);
		assert.equal(drops.entranceGuidebookDrops(1, true, true), true);
		assert.equal(drops.entranceGuidebookDrops(2, false, true), false);
		assert.equal(drops.entranceSearchingDrops(2, false), true);
		assert.equal(drops.entranceSearchingDrops(2, true), false);
		assert.equal(drops.entranceSearchingDrops(1, false), false);
	});

	check('guide drops scale 0/25/50/75/100% and skip Searching', () => {
		document.resetDocuments();
		assert.equal(drops.selectGuideDrop(1, 0), null);
		assert.equal(drops.selectGuideDrop(2, 0), 'Intro');
		assert.equal(drops.selectGuideDrop(2, 0.3), null);
		assert.equal(drops.selectGuideDrop(5, 0.99), 'Intro');
		// Searching never drops randomly even while missing.
		for (const page of document.pageNames('adventurersGuide')) {
			if (page !== 'Searching') document.findPage('adventurersGuide', page);
		}
		assert.equal(drops.selectGuideDrop(5, 0), null);
	});

	check('lore regions map 1-5 to their documents and nowhere past the Halls', () => {
		assert.equal(drops.regionLoreDoc(1), 'sewersGuard');
		assert.equal(drops.regionLoreDoc(5), 'sewersGuard');
		assert.equal(drops.regionLoreDoc(6), 'prisonWarden');
		assert.equal(drops.regionLoreDoc(11), 'cavesExplorer');
		assert.equal(drops.regionLoreDoc(16), 'cityWarlock');
		assert.equal(drops.regionLoreDoc(21), 'hallsKing');
		assert.equal(drops.regionLoreDoc(25), 'hallsKing');
		assert.equal(drops.regionLoreDoc(26), null);
	});

	check('lore drops wait for a complete guide and pace by found fraction', () => {
		document.resetDocuments();
		assert.equal(drops.selectLoreDrop(1), null);
		for (const page of document.pageNames('adventurersGuide')) document.findPage('adventurersGuide', page);
		assert.deepEqual(drops.selectLoreDrop(1), { doc: 'sewersGuard', page: 'new_position' });
		// 3/6 sewers pages found paces the next one to floor 1+round(3*0.5) = 3.
		document.findPage('sewersGuard', 'new_position');
		document.findPage('sewersGuard', 'dangerous');
		document.findPage('sewersGuard', 'crabs');
		assert.equal(drops.selectLoreDrop(1), null);
		assert.deepEqual(drops.selectLoreDrop(3), { doc: 'sewersGuard', page: 'guild' });
		// The per-run limiter closes the document once its page lands.
		document.markLoreDropLimited('sewersGuard');
		assert.equal(drops.selectLoreDrop(3), null);
	});

	check('laboratory chapters drop 1 page in the Sewers and up to 3 by depth 10', () => {
		assert.equal(drops.countLabPages(1, 10), 1);
		assert.equal(drops.countLabPages(4, 10), 1);
		assert.equal(drops.countLabPages(5, 10), 2);
		assert.equal(drops.countLabPages(10, 10), 3);
		assert.equal(drops.countLabPages(2, 3), 0);
		assert.equal(drops.countLabPages(6, 3), 1);
		assert.equal(drops.countLabPages(6, 0), 0);
	});

	check('ground heaps resolve to their document page, legacy kinds included', () => {
		document.resetDocuments();
		assert.deepEqual(items.resolveJournalPage('guidebook'), { kind: 'guidebook', doc: 'adventurersGuide', page: null });
		assert.deepEqual(items.resolveJournalPage('guidePageSearching'), { kind: 'guidepage', doc: 'adventurersGuide', page: 'Searching' });
		assert.deepEqual(items.resolveJournalPage('guidepage', 'Examining'), { kind: 'guidepage', doc: 'adventurersGuide', page: 'Examining' });
		assert.deepEqual(items.resolveJournalPage('alchemypage', 'Bombs'), { kind: 'alchemypage', doc: 'alchemyGuide', page: 'Bombs' });
		assert.deepEqual(items.resolveJournalPage('lorepage', 'PRISON_WARDEN:mines'), { kind: 'lorepage', doc: 'prisonWarden', page: 'mines' });
		assert.deepEqual(items.resolveJournalPage('lorepage', 'cavesExplorer:gold'), { kind: 'lorepage', doc: 'cavesExplorer', page: 'gold' });
		assert.equal(items.loreFrameForSource('cityWarlock:resistance'), 501);
		assert.equal(items.loreFrameForSource('HALLS_KING:amulet'), 502);
		assert.equal(items.loreFrameForSource(undefined), undefined);
		assert.deepEqual(items.resolveJournalPage('alchemyPage'), { kind: 'alchemypage', doc: 'alchemyGuide', page: 'Potions' });
		assert.equal(items.resolveJournalPage('scroll'), null);
	});

	check('store and restore round-trip found pages and the lore limiter', () => {
		document.resetDocuments();
		document.findPage('adventurersGuide', 'Intro');
		document.readPage('alchemyGuide', 'Potions');
		document.markLoreDropLimited('sewersGuard');
		const stored = document.storeDocuments();
		document.resetDocuments();
		assert.equal(document.isPageFound('adventurersGuide', 'Intro'), false);
		document.restoreDocuments(stored);
		assert.equal(document.isPageFound('adventurersGuide', 'Intro'), true);
		assert.equal(document.isPageRead('alchemyGuide', 'Potions'), true);
		assert.equal(document.loreDropLimited('sewersGuard'), true);
		assert.equal(document.loreDropLimited('prisonWarden'), false);
		document.restoreDocuments(null);
		assert.equal(document.isPageFound('adventurersGuide', 'Intro'), false);
	});

	check('journal tabs point guide pages at 0 and lore pages at the catalog', () => {
		assert.equal(items.journalTabForDoc('adventurersGuide'), 0);
		assert.equal(items.journalTabForDoc('alchemyGuide'), 0);
		assert.equal(items.journalTabForDoc('sewersGuard'), 3);
		assert.equal(items.journalTabForDoc('hallsKing'), 3);
	});

	check('snake dodges flash every second visible dodge while unread', () => {
		document.resetDocuments();
		items.resetSnakeDodges();
		assert.equal(items.noteSnakeDodge(false, false), false);
		assert.equal(items.noteSnakeDodge(true, false), false);
		assert.equal(items.noteSnakeDodge(true, false), true);
		assert.equal(items.noteSnakeDodge(true, false), false);
		assert.equal(items.noteSnakeDodge(true, false), true);
		// Reading the page silences the 2-dodge flash; the badge-locked 4-dodge backstop stays.
		document.findPage('adventurersGuide', 'Surprise_Attacks');
		document.readPage('adventurersGuide', 'Surprise_Attacks');
		assert.equal(items.noteSnakeDodge(true, false), false);
		assert.equal(items.noteSnakeDodge(true, false), false);
		assert.equal(items.noteSnakeDodge(true, false), false);
		assert.equal(items.noteSnakeDodge(true, false), true);
		// Once the first boss has fallen the backstop goes quiet too.
		assert.equal(items.noteSnakeDodge(true, true), false);
		assert.equal(items.noteSnakeDodge(true, true), false);
		assert.equal(items.noteSnakeDodge(true, true), false);
		assert.equal(items.noteSnakeDodge(true, true), false);
	});

	check('the miss branch, entrance room and lab room call the shared helpers (no inline copies)', () => {
		const combat = readFileSync(new URL('../src/scenes/dungeon/combatResolution.ts', import.meta.url), 'utf8');
		assert.match(combat, /defender\.kind === 'snake' && noteSnakeDodge\(this\.fov\.isVisible\(defender\.x, defender\.y\), this\.badges\.unlocked\('boss1'\)\)/);
		const entrance = readFileSync(new URL('../src/spdLevelGen/rooms/standard/entranceRoom.ts', import.meta.url), 'utf8');
		assert.match(entrance, /entranceGuidebookDrops\(entranceRoomContext\.depth, isPageRead\('adventurersGuide', 'Intro'\), entranceRoomContext\.introMode\)/);
		assert.match(entrance, /entranceSearchingDrops\(entranceRoomContext\.depth, isPageFound\('adventurersGuide', 'Searching'\)\)/);
		const lab = readFileSync(new URL('../src/spdLevelGen/rooms/special/laboratoryRoom.ts', import.meta.url), 'utf8');
		assert.match(lab, /const pagesToDrop = countLabPages\(depth, missing\.length\);/);
		assert.doesNotMatch(lab, /const chapterTarget =/);
	});
}

// Self-run: `node tools/verifyJournalDocs.mjs` transpiles the three scene-free journal
// modules into a temp tree (no game imports) and runs every check.
{
	const out = mkdtempSync(join(tmpdir(), 'spd-journal-'));
	writeFileSync(join(out, 'package.json'), '{"type":"commonjs"}');
	writeFileSync(join(out, 'harness.cjs'), 'module.exports = {};');
	const transpile = (name) => {
		const target = join(out, `${name}.js`);
		mkdirSync(dirname(target), { recursive: true });
		writeFileSync(target, ts.transpileModule(readFileSync(new URL(`../src/journal/${name}.ts`, import.meta.url), 'utf8'), {
			compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, rewriteRelativeImportExtensions: true },
		}).outputText);
	};
	for (const name of ['document', 'pageDrops', 'pageItems']) transpile(name);
	const shim = createRequire(join(out, 'harness.cjs'));
	let failed = 0;
	verifyJournalDocs(shim, (name, fn) => {
		try { fn(); console.log(`PASS ${name}`); }
		catch (error) { failed += 1; console.log(`FAIL ${name}: ${error.message}`); }
	});
	if (failed > 0) { console.log(`verifyJournalDocs: ${failed} FAILED`); process.exit(1); }
	console.log('verifyJournalDocs: OK');
}
