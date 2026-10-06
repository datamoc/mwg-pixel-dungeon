/**
 * Journal item behaviors (`items/journal/Guidebook.java`, `DocumentPage.java`,
 * `GuidePage.java`, `AlchemyPage.java`, `RegionLorePage.java`, tag `v3.3.8`) and the shared
 * `GameScene.flashForDocument` presentation behind every flash site.
 *
 * Ground kinds are `guidebook`, `guidepage`, `alchemypage` and `lorepage` (see `portItemKind`);
 * the page rides the existing `kind|page` pipe as the payload's `sourceClass`, so lore pages
 * additionally encode their document (`lorepage|SEWERS_GUARD:lost`). Two legacy kinds from
 * before this port had a journal system normalize here: bare `guidePageSearching` (the old
 * floor-2 drop) and page-less `alchemyPage` (the old lab drop, resolved to the first missing
 * alchemy page - Java's lab pages always carry one).
 *
 * Stated reductions (each has a coverage row):
 * - Journal pickups never enter the bag - Java's `pickUpJournal` only plays the heap
 *   animation - so the branch removes the heap without `addItem`.
 * - `GameLog.wipe()` has no expression; the pickup line and the tutorial line both show.
 * - `hero.spendAndNext(pickupDelay())` has no expression: stepping onto the cell already is
 *   the pick-up action here, so journal pickups cost no extra turn.
 * - The desktop tutorial/hint `{0}` (Java's physical JOURNAL key name) uses SPD's own
 *   `windows.wndkeybindings.journal` action name - this port registers no JOURNAL binding.
 * - The journal-button flash is a steady highlight while a flash is pending (cleared when the
 *   button is tapped), not Java's alpha blink. Tapping it shows the flashed page as a story
 *   window (`MenuPane`'s flashing-page branch) and reads that page only - except alchemy
 *   flashes, which open the journal index like Java (`last_index = 2`); with no alchemy tab
 *   the index opens on the remembered guide tab instead. `AlchemyTab.currentPageIdx` and
 *   `CatalogTab.currentItemIdx` have no expression (no alchemy tab, no catalog cursor).
 * - Viewing the journal marks every found page READ at once - the port shows all bodies, so
 *   there is no per-page click for Java's `readPage`-on-view to attach to.
 */
import {
	GUIDE_ALCHEMY, GUIDE_DIEING, GUIDE_EXAMINING, GUIDE_FOOD, GUIDE_IDING, GUIDE_INTRO,
	GUIDE_SURPRISE_ATKS, docPageTitleKey, findPage, isPageFound, isPageRead, pageNames, readPage,
	type JournalDocId,
} from './document';

export type JournalGroundKind = 'guidebook' | 'guidepage' | 'alchemypage' | 'lorepage';

const JOURNAL_KINDS: ReadonlySet<string> = new Set(['guidebook', 'guidepage', 'alchemypage', 'lorepage', 'guidePageSearching', 'alchemyPage']);

export function isJournalGroundKind(kind: string): boolean {
	return JOURNAL_KINDS.has(kind);
}

/** The seven pages `Guidebook.doPickUp` finds at once. */
export const GUIDEBOOK_PICKUP_PAGES = [GUIDE_INTRO, GUIDE_EXAMINING, GUIDE_SURPRISE_ATKS, GUIDE_IDING, GUIDE_FOOD, GUIDE_ALCHEMY, GUIDE_DIEING] as const;

export interface JournalPageRef {
	kind: JournalGroundKind;
	doc: JournalDocId;
	/** null only for a legacy page-less alchemy heap - resolved to the first missing page. */
	page: string | null;
}

/** `RegionLorePage.pageForDoc` - the lore document behind each region heap. */
export function loreDocForRegionDoc(doc: JournalDocId): boolean {
	return doc === 'sewersGuard' || doc === 'prisonWarden' || doc === 'cavesExplorer' || doc === 'cityWarlock' || doc === 'hallsKing';
}

const LORE_DOC_BY_SHORT: Record<string, JournalDocId> = {
	sewers: 'sewersGuard', prison: 'prisonWarden', caves: 'cavesExplorer', city: 'cityWarlock', halls: 'hallsKing',
};

const SHORT_BY_LORE_DOC: Record<string, string> = {
	sewersGuard: 'sewers', prisonWarden: 'prison', cavesExplorer: 'caves', cityWarlock: 'city', hallsKing: 'halls',
};

/** `items/journal/RegionLorePage$*.java` message-key infix per lore document. */
export function loreDocShort(doc: JournalDocId): string {
	return SHORT_BY_LORE_DOC[doc] ?? 'sewers';
}

/** Heap sprite frames (`ItemSpriteSheet`, tag `v3.3.8`) per lore document. */
export const LORE_PAGE_FRAMES: Record<string, number> = {
	sewersGuard: 498, prisonWarden: 499, cavesExplorer: 500, cityWarlock: 501, hallsKing: 502,
};

/** Resolves a lore payload's `DOC:page` sourceClass to its heap frame, if it names a lore document. */
export function loreFrameForSource(sourceClass: string | undefined): number | undefined {
	if (!sourceClass) return undefined;
	const doc = loreDocFromEnum(sourceClass.split(':')[0] ?? '');
	return loreDocForRegionDoc(doc) ? LORE_PAGE_FRAMES[doc] : undefined;
}

/**
 * Resolves a ground heap to its journal page. `sourceClass` carries the pipe identity
 * (`guidepage|Examining`, `lorepage|SEWERS_GUARD:lost`); without one, the first missing
 * page of the family document is used, matching Java's always-first-missing selection.
 */
export function resolveJournalPage(kind: string, sourceClass?: string): JournalPageRef | null {
	if (kind === 'guidebook') return { kind: 'guidebook', doc: 'adventurersGuide', page: null };
	const fromPipe = sourceClass !== undefined && sourceClass.length > 0 ? sourceClass : kind.includes('|') ? kind.split('|')[1]! : undefined;
	if (kind === 'guidePageSearching') return { kind: 'guidepage', doc: 'adventurersGuide', page: 'Searching' };
	if (kind === 'guidepage') {
		if (fromPipe === 'Searching') return { kind, doc: 'adventurersGuide', page: 'Searching' };
		const page = fromPipe ?? firstMissing('adventurersGuide');
		return page === null ? null : { kind, doc: 'adventurersGuide', page };
	}
	if (kind === 'alchemypage' || kind === 'alchemyPage') {
		const page = fromPipe ?? firstMissing('alchemyGuide');
		return page === null ? null : { kind: 'alchemypage', doc: 'alchemyGuide', page };
	}
	if (kind === 'lorepage') {
		const [docPart, pagePart] = (fromPipe ?? ':').split(':');
		const doc = docPart !== undefined && docPart.length > 0
			? loreDocFromEnum(docPart)
			: 'sewersGuard';
		if (!loreDocForRegionDoc(doc)) return null;
		const page = pagePart !== undefined && pagePart.length > 0 ? pagePart : firstMissing(doc);
		return page === null ? null : { kind, doc, page };
	}
	return null;
}

function loreDocFromEnum(name: string): JournalDocId {
	switch (name) {
		case 'SEWERS_GUARD':
		case 'sewersGuard': return 'sewersGuard';
		case 'PRISON_WARDEN':
		case 'prisonWarden': return 'prisonWarden';
		case 'CAVES_EXPLORER':
		case 'cavesExplorer': return 'cavesExplorer';
		case 'CITY_WARLOCK':
		case 'cityWarlock': return 'cityWarlock';
		case 'HALLS_KING':
		case 'hallsKing': return 'hallsKing';
		default: {
			const lower = name.toLowerCase();
			return LORE_DOC_BY_SHORT[lower] ?? 'sewersGuard';
		}
	}
}

function firstMissing(doc: JournalDocId): string | null {
	for (const page of pageNames(doc)) if (!isPageFound(doc, page)) return page;
	return null;
}

export interface FlashFx {
	say(messageKey: string, level: 'info' | 'positive' | 'negative' | 'warning', args?: Record<string, string | number>): void;
	sayText(text: string, level: 'info' | 'positive' | 'negative' | 'warning'): void;
	showStatus(messageKey: string): void;
	interfaceSize: 0 | 1;
	journalKeyName: string;
	pageTitle(doc: JournalDocId, page: string): string;
}

export interface JournalFx extends FlashFx {
	playItemSound(): void;
	removeGround(): void;
	/** The full `you_now_have` line for the Guidebook, formatted by the caller. */
	guidebookLine: string;
}

/**
 * `GameScene.flashForDocument`: the hint line for non-intro guide pages, the hero floater
 * for every guide flash, and the pending journal-button flash for all of them.
 */
export function flashForDocument(doc: JournalDocId, page: string, fx: FlashFx): void {
	if (doc === 'adventurersGuide') {
		if (page !== GUIDE_INTRO) {
			if (fx.interfaceSize === 0) fx.say('items.journal.guidebook.hint_mobile', 'positive');
			else fx.say('items.journal.guidebook.hint_desktop', 'positive', { '0': fx.journalKeyName });
		}
		fx.showStatus('items.journal.guidebook.hint_status');
	}
	queueJournalFlash(doc, page);
}

let pendingFlash: { doc: JournalDocId; page: string } | null = null;

function queueJournalFlash(doc: JournalDocId, page: string): void {
	pendingFlash = { doc, page };
}

/**
 * `WndJournal.last_index`: a page pickup points the journal at its tab for the next plain
 * open (the Guidebook itself sets no tab - only its flash does). Never consumed, like Java.
 */
let journalTab = 0;

export function currentJournalTab(): number {
	return journalTab;
}

export function resetJournalTab(): void {
	journalTab = 0;
}

/** The journal-button flash, consumed when the journal opens. */
export function consumeJournalFlash(): { doc: JournalDocId; page: string } | null {
	const flash = pendingFlash;
	pendingFlash = null;
	return flash;
}

export function hasJournalFlash(): boolean {
	return pendingFlash !== null;
}

/**
 * `Guidebook.doPickUp`: finds the seven starting pages, announces the book, prints the
 * tutorial line and flashes the intro page.
 */
export function pickupGuidebook(fx: JournalFx): void {
	for (const page of GUIDEBOOK_PICKUP_PAGES) findPage('adventurersGuide', page);
	fx.playItemSound();
	fx.removeGround();
	fx.sayText(fx.guidebookLine, 'info');
	if (fx.interfaceSize === 0) fx.say('scenes.gamescene.tutorial_guidebook_mobile', 'positive');
	else fx.say('scenes.gamescene.tutorial_guidebook_desktop', 'positive', { '0': fx.journalKeyName });
	flashForDocument('adventurersGuide', GUIDE_INTRO, fx);
}

/**
 * `DocumentPage.doPickUp`: flashes for the page, points the journal at the right tab, then
 * finds the page. Returns the resolved page, or null when the family is already complete
 * (a legacy page-less heap with nothing missing no-ops instead of crashing).
 */
export function pickupJournalPage(ref: JournalPageRef, fx: JournalFx): JournalPageRef | null {
	const page = ref.page ?? firstMissing(ref.doc);
	if (page === null) return null;
	journalTab = journalTabForDoc(ref.doc);
	flashForDocument(ref.doc, page, fx);
	findPage(ref.doc, page);
	fx.playItemSound();
	fx.removeGround();
	return { kind: ref.kind, doc: ref.doc, page };
}

/**
 * `WndJournal` tab index behind `DocumentPage.doPickUp`'s `last_index` writes: guide pages
 * open tab 0, lore pages tab 3 (the bestiary/catalog tab); alchemy pages open tab 0 too -
 * there is no alchemy tab to point at (see the header reduction).
 */
export function journalTabForDoc(doc: JournalDocId): number {
	if (doc === 'adventurersGuide' || doc === 'alchemyGuide') return 0;
	return 3;
}

/**
 * Journal-open read marking (see the header reduction): every found page reads as viewed.
 * Returns the two entrance-room signals the scene mirrors into its cross-run progress.
 */
export function markViewedPagesRead(): { introRead: boolean; searchingFound: boolean } {
	for (const doc of ['adventurersGuide', 'alchemyGuide', 'intros', 'sewersGuard', 'prisonWarden', 'cavesExplorer', 'cityWarlock', 'hallsKing'] as const) {
		for (const page of pageNames(doc)) if (isPageFound(doc, page)) readPage(doc, page);
	}
	return { introRead: isPageRead('adventurersGuide', GUIDE_INTRO), searchingFound: isPageFound('adventurersGuide', 'Searching') };
}

let snakeDodges = 0;

/**
 * `Snake.defenseVerb()` (`actors/mobs/Snake.java`, tag `v3.3.8`): a shared counter over
 * every snake's visible dodge - every 2nd dodge flashes the surprise-attacks page while it
 * is unread, every 4th flashes again while the first boss badge is still locked - resetting
 * whenever a flash fires. Returns true when the caller should flash.
 */
export function noteSnakeDodge(visible: boolean, firstBossSlain: boolean): boolean {
	if (visible) snakeDodges++;
	if ((snakeDodges >= 2 && !isPageRead('adventurersGuide', GUIDE_SURPRISE_ATKS))
		|| (snakeDodges >= 4 && !firstBossSlain)) {
		snakeDodges = 0;
		return true;
	}
	return false;
}

export function resetSnakeDodges(): void {
	snakeDodges = 0;
}

/** Heap description keys: `DocumentPage.desc`, `GuidePage.desc`, `AlchemyPage.desc`. */
export function journalDescKey(kind: JournalGroundKind, doc: JournalDocId): string {
	if (kind === 'guidepage') return 'items.journal.guidepage.desc';
	if (kind === 'alchemypage') return 'items.journal.alchemypage.desc';
	if (kind === 'lorepage') return `items.journal.regionlorepage$${loreDocShort(doc)}.desc`;
	return 'items.journal.documentpage.desc';
}

/** Heap names: `Guidebook.name`, `GuidePage.name`, `AlchemyPage.name`, `RegionLorePage$*.name`. */
export function journalNameKey(kind: JournalGroundKind, doc: JournalDocId): string {
	if (kind === 'guidebook') return 'items.journal.guidebook.name';
	if (kind === 'guidepage') return 'items.journal.guidepage.name';
	if (kind === 'alchemypage') return 'items.journal.alchemypage.name';
	return `items.journal.regionlorepage$${loreDocShort(doc)}.name`;
}

export { docPageTitleKey };
