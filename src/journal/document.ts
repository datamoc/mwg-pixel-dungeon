/**
 * `journal/Document.java` (tag `v3.3.8`): the journal's document state machine.
 *
 * Each document holds an insertion-ordered page table with one of three states per page -
 * `NOT_FOUND` (0), `FOUND` (1), `READ` (2). Picking up a page item marks it found, opening a
 * found page in the journal marks it read, and level generation consults the table to decide
 * which pages may still drop. All values, page names and order come from Java's own static
 * initializer; only the debug-build shortcut (`DeviceCompat.isDebug()` starting pages READ)
 * has no expression here - a release build never takes it either.
 *
 * Two deliberate divergences from Java, both stated:
 * - Java's `unreadPage(int)` calls `deletePage(...)` instead of `unreadPage(...)` - a real
 *   bug in `Document.java`. This port calls the right one; no caller in Java's tree reaches
 *   the overload, so no behavior is lost.
 * - `Badges.validateCatalogBadges()` (called by `findPage`/`readPage`) awards the
 *   RESEARCHER catalog-progress badges. This port's badge catalogue has no RESEARCHER rows,
 *   so the call is a registrable `onCatalogProgress` seam that defaults to a no-op - see the
 *   coverage row.
 */

export const NOT_FOUND = 0;
export const FOUND = 1;
export const READ = 2;

export type PageState = 0 | 1 | 2;

export type JournalDocId =
	| 'adventurersGuide'
	| 'alchemyGuide'
	| 'intros'
	| 'sewersGuard'
	| 'prisonWarden'
	| 'cavesExplorer'
	| 'cityWarlock'
	| 'hallsKing';

export const JOURNAL_DOCS: readonly JournalDocId[] = [
	'adventurersGuide', 'alchemyGuide', 'intros',
	'sewersGuard', 'prisonWarden', 'cavesExplorer', 'cityWarlock', 'hallsKing',
];

/** `Document.GUIDE_*` page-name constants (`Document.java`, tag `v3.3.8`). */
export const GUIDE_INTRO = 'Intro';
export const GUIDE_EXAMINING = 'Examining';
export const GUIDE_SURPRISE_ATKS = 'Surprise_Attacks';
export const GUIDE_IDING = 'Identifying';
export const GUIDE_FOOD = 'Food';
export const GUIDE_ALCHEMY = 'Alchemy';
export const GUIDE_DIEING = 'Dieing';
export const GUIDE_SEARCHING = 'Searching';
export const KING_ATTRITION = 'attrition';

/**
 * The page tables in Java's own insertion order. `intros.Dungeon` starts READ - it is the
 * only page Java pre-reads on a non-debug build.
 */
const PAGE_TABLES: Record<JournalDocId, readonly string[]> = {
	adventurersGuide: [GUIDE_INTRO, GUIDE_EXAMINING, GUIDE_SURPRISE_ATKS, GUIDE_IDING, GUIDE_FOOD, GUIDE_ALCHEMY, GUIDE_DIEING, GUIDE_SEARCHING, 'Strength', 'Upgrades', 'Looting', 'Levelling', 'Positioning', 'Magic'],
	alchemyGuide: ['Potions', 'Stones', 'Energy_Food', 'Exotic_Potions', 'Exotic_Scrolls', 'Bombs', 'Weapons', 'Brews_Elixirs', 'Spells'],
	intros: ['Dungeon', 'Sewers', 'Prison', 'Caves', 'City', 'Halls'],
	sewersGuard: ['new_position', 'dangerous', 'crabs', 'guild', 'lost', 'not_worth'],
	prisonWarden: ['journal', 'recruits', 'mines', 'rotberry', 'no_support', 'letter'],
	cavesExplorer: ['expedition', 'gold', 'troll', 'city', 'alive', 'report'],
	cityWarlock: ['old_king', 'resistance', 'failure', 'more_powerful', 'new_power', 'seen_it'],
	hallsKing: ['Rejection', 'amulet', 'ritual', 'new_king', 'thing', KING_ATTRITION],
};

const LORE_DOCS: ReadonlySet<JournalDocId> = new Set(['intros', 'sewersGuard', 'prisonWarden', 'cavesExplorer', 'cityWarlock', 'hallsKing']);

/** `Document.isLoreDoc()` - everything but the two guides. */
export function isLoreDoc(doc: JournalDocId): boolean {
	return LORE_DOCS.has(doc);
}

/** Java enum-name segment of the message keys, e.g. `ADVENTURERS_GUIDE` for the guide. */
const DOC_ENUM_NAMES: Record<JournalDocId, string> = {
	adventurersGuide: 'ADVENTURERS_GUIDE',
	alchemyGuide: 'ALCHEMY_GUIDE',
	intros: 'INTROS',
	sewersGuard: 'SEWERS_GUARD',
	prisonWarden: 'PRISON_WARDEN',
	cavesExplorer: 'CAVES_EXPLORER',
	cityWarlock: 'CITY_WARLOCK',
	hallsKing: 'HALLS_KING',
};

/**
 * `Messages.get`'s key convention, lowercased the way `tools/i18n-extract.mjs` stores the
 * catalog: `journal.document.<enum>.<page>.title` (verified against the generated catalog,
 * e.g. `journal.document.adventurers_guide.intro.title`).
 */
function docKeyBase(doc: JournalDocId): string {
	return `journal.document.${DOC_ENUM_NAMES[doc]!.toLowerCase()}`;
}

/** `Document.title()` - `Messages.get(this, name() + ".title")`. */
export function docTitleKey(doc: JournalDocId): string {
	return `${docKeyBase(doc)}.title`;
}

/** `Document.discoverHint()` - shown for unfound lore pages. */
export function docDiscoverHintKey(doc: JournalDocId): string {
	return `${docKeyBase(doc)}.discover_hint`;
}

/**
 * `Document.pageTitle(page)` / `pageBody(page)`. The page name is lowercased like the rest of the key:
 * Java's `Messages.get` runs `key.toLowerCase(Locale.ENGLISH)` over the whole key (`Messages.java`, tag
 * `v3.3.8`), and page names such as `Dieing` or `Surprise_Attacks` are mixed-case. Without it the story
 * window opened by the flashing journal button showed the raw key (`...adventurers_guide.Dieing.title`).
 */
export function docPageTitleKey(doc: JournalDocId, page: string): string {
	return `${docKeyBase(doc)}.${page.toLowerCase()}.title`;
}

export function docPageBodyKey(doc: JournalDocId, page: string): string {
	return `${docKeyBase(doc)}.${page.toLowerCase()}.body`;
}

/** `Badges.validateCatalogBadges()` has no RESEARCHER expression here yet - see header. */
let catalogProgressHook: (() => void) | null = null;

export function onCatalogProgress(hook: (() => void) | null): void {
	catalogProgressHook = hook;
}

type DocState = Map<string, PageState>;

const states: Record<JournalDocId, DocState> = {
	adventurersGuide: new Map(), alchemyGuide: new Map(), intros: new Map(),
	sewersGuard: new Map(), prisonWarden: new Map(), cavesExplorer: new Map(),
	cityWarlock: new Map(), hallsKing: new Map(),
};

/**
 * `RegularLevel.limitedDocs` (`RegularLevel.java`, tag `v3.3.8`): each region's lore document
 * drops at most one page per run this way. Kept beside the page tables so the run save
 * carries both in one payload.
 */
const limitedDrops = new Set<JournalDocId>();

/** Fresh-run state: every page NOT_FOUND except the dungeon intro, which starts READ. */
export function resetDocuments(): void {
	for (const doc of JOURNAL_DOCS) {
		const table = states[doc]!;
		table.clear();
		for (const page of PAGE_TABLES[doc]) table.set(page, NOT_FOUND);
	}
	states.intros!.set('Dungeon', READ);
	limitedDrops.clear();
}

function stateOf(doc: JournalDocId, page: string): PageState | undefined {
	return states[doc]!.get(page);
}

/** `Document.findPage(String)` - only a NOT_FOUND page flips, and only then is it new. */
export function findPage(doc: JournalDocId, page: string): boolean {
	if (stateOf(doc, page) === NOT_FOUND) {
		states[doc]!.set(page, FOUND);
		catalogProgressHook?.();
		return true;
	}
	return false;
}

/** `Document.findPage(int)` - index into insertion order, like Java's key-array lookup. */
export function findPageIdx(doc: JournalDocId, pageIdx: number): boolean {
	const page = PAGE_TABLES[doc][pageIdx];
	return page === undefined ? false : findPage(doc, page);
}

/** `Document.deletePage(String)` - used when the floor-1 Guidebook is (re-)dropped. */
export function deletePage(doc: JournalDocId, page: string): boolean {
	const state = stateOf(doc, page);
	if (state !== undefined && state !== NOT_FOUND) {
		states[doc]!.set(page, NOT_FOUND);
		return true;
	}
	return false;
}

export function deletePageIdx(doc: JournalDocId, pageIdx: number): boolean {
	const page = PAGE_TABLES[doc][pageIdx];
	return page === undefined ? false : deletePage(doc, page);
}

/** `Document.unreadPage(String)` - READ back to FOUND. */
export function unreadPage(doc: JournalDocId, page: string): boolean {
	if (stateOf(doc, page) === READ) {
		states[doc]!.set(page, FOUND);
		return true;
	}
	return false;
}

/**
 * `Document.unreadPage(int)` - Java's overload calls `deletePage(...)` by mistake (see the
 * header divergence); this one calls the matching method.
 */
export function unreadPageIdx(doc: JournalDocId, pageIdx: number): boolean {
	const page = PAGE_TABLES[doc][pageIdx];
	return page === undefined ? false : unreadPage(doc, page);
}

/** `Document.isPageFound(String)` - FOUND or READ. */
export function isPageFound(doc: JournalDocId, page: string): boolean {
	const state = stateOf(doc, page);
	return state !== undefined && state > NOT_FOUND;
}

export function isPageFoundIdx(doc: JournalDocId, pageIdx: number): boolean {
	const page = PAGE_TABLES[doc][pageIdx];
	return page === undefined ? false : isPageFound(doc, page);
}

/** `Document.readPage(String)` - viewing a found page in the journal. */
export function readPage(doc: JournalDocId, page: string): boolean {
	if (stateOf(doc, page) !== undefined) {
		states[doc]!.set(page, READ);
		catalogProgressHook?.();
		return true;
	}
	return false;
}

export function readPageIdx(doc: JournalDocId, pageIdx: number): boolean {
	const page = PAGE_TABLES[doc][pageIdx];
	return page === undefined ? false : readPage(doc, page);
}

/** `Document.isPageRead(String)`. */
export function isPageRead(doc: JournalDocId, page: string): boolean {
	return stateOf(doc, page) === READ;
}

export function isPageReadIdx(doc: JournalDocId, pageIdx: number): boolean {
	const page = PAGE_TABLES[doc][pageIdx];
	return page === undefined ? false : isPageRead(doc, page);
}

/** `Document.pageNames()` - insertion order, shared by drops and the journal tabs. */
export function pageNames(doc: JournalDocId): readonly string[] {
	return PAGE_TABLES[doc];
}

/** `Document.pageIdx(name)` - -1 for an unknown page, like Java. */
export function pageIndexOf(doc: JournalDocId, name: string): number {
	return PAGE_TABLES[doc].indexOf(name);
}

/** `Document.anyPagesFound()` / `Document.allPagesFound()`. */
export function anyPagesFound(doc: JournalDocId): boolean {
	for (const state of states[doc]!.values()) if (state !== NOT_FOUND) return true;
	return false;
}

export function allPagesFound(doc: JournalDocId): boolean {
	for (const state of states[doc]!.values()) if (state === NOT_FOUND) return false;
	return true;
}

/** The run-scoped lore-drop limiter (`RegularLevel.limitedDocs`). */
export function loreDropLimited(doc: JournalDocId): boolean {
	return limitedDrops.has(doc);
}

export function markLoreDropLimited(doc: JournalDocId): void {
	limitedDrops.add(doc);
}

export interface StoredDocuments {
	pages: Partial<Record<JournalDocId, Record<string, PageState>>>;
	limited: JournalDocId[];
}

/**
 * `Document.store(Bundle)` - only non-NOT_FOUND pages are written, so a fresh run's payload
 * stays nearly empty, exactly like Java's `empty` skip.
 */
export function storeDocuments(): StoredDocuments {
	const pages: Partial<Record<JournalDocId, Record<string, PageState>>> = {};
	for (const doc of JOURNAL_DOCS) {
		let record: Record<string, PageState> | null = null;
		for (const [page, state] of states[doc]!) {
			if (state !== NOT_FOUND) (record ??= {})[page] = state;
		}
		if (record) pages[doc] = record;
	}
	return { pages, limited: [...limitedDrops] };
}

/** `Document.restore(Bundle)` - missing pages keep their fresh-run state. */
export function restoreDocuments(stored: StoredDocuments | undefined | null): void {
	resetDocuments();
	if (!stored) return;
	for (const doc of JOURNAL_DOCS) {
		const record = stored.pages[doc];
		if (!record) continue;
		for (const page of PAGE_TABLES[doc]) {
			const state = record[page];
			if (state === FOUND || state === READ) states[doc]!.set(page, state);
		}
	}
	for (const doc of stored.limited ?? []) if (PAGE_TABLES[doc]) limitedDrops.add(doc);
}

resetDocuments();
