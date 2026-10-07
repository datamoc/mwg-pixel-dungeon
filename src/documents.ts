import { SaveSystem } from 'mwg';

/**
 * `journal/Document.java` (tag `v3.3.8`), the `ADVENTURERS_GUIDE` document only: each page is NOT_FOUND, FOUND or READ,
 * persisted account-wide like `Journal.saveGlobal()` (here its own `SaveSystem` namespace). `findPage`/`readPage`/`isPageFound`/
 * `isPageRead`/`allPagesFound` keep Java's semantics (`findPage` only upgrades NOT_FOUND, `readPage` sets READ from any state).
 *
 * Divergence (documented in `coverage/rows-ui-visual-audio-and-i18n.md`): Java starts every page NOT_FOUND and the player gets
 * them from the `Guidebook` pickup (six pages) and `GuidePage` floor drops (`RegularLevel.createItems`, 0/25/50/75/100% on
 * depths 1-5+). This port has neither item, so a fresh state starts with every page FOUND (unread) - the tab keeps listing the
 * whole guide as it always did here, while the READ state and the flashes are real. The `ALCHEMY_GUIDE` and the lore
 * documents (`INTROS`, `SEWERS_GUARD`, ...) are not ported as documents.
 */
export const GUIDE_INTRO = 'Intro';
export const GUIDE_EXAMINING = 'Examining';
export const GUIDE_SURPRISE_ATKS = 'Surprise_Attacks';
export const GUIDE_IDING = 'Identifying';
export const GUIDE_FOOD = 'Food';
export const GUIDE_DIEING = 'Dieing';
export const GUIDE_SEARCHING = 'Searching';
/** `Document.ADVENTURERS_GUIDE.pagesStates`' key order. */
export const ADVENTURERS_GUIDE_PAGES = [
	GUIDE_INTRO, GUIDE_EXAMINING, GUIDE_SURPRISE_ATKS, GUIDE_IDING, GUIDE_FOOD, GUIDE_DIEING, GUIDE_SEARCHING,
	'Strength', 'Upgrades', 'Looting', 'Levelling', 'Positioning', 'Magic',
] as const;

export const NOT_FOUND = 0;
export const FOUND = 1;
export const READ = 2;
type PageState = typeof NOT_FOUND | typeof FOUND | typeof READ;
interface DocumentShape { pages: [string, number][] }

export class AdventurersGuide {
	private readonly states = new Map<string, PageState>(ADVENTURERS_GUIDE_PAGES.map((page) => [page, FOUND]));
	private readonly store = new SaveSystem<DocumentShape>({ namespace: 'spd-documents', version: 1 });
	private loaded = false;

	private load(): void {
		if (this.loaded) return;
		this.loaded = true;
		try {
			for (const [page, state] of this.store.load('adventurers_guide')?.state.pages ?? []) {
				if (this.states.has(page) && (state === NOT_FOUND || state === FOUND || state === READ)) this.states.set(page, state);
			}
		} catch { /* unreadable storage: keep the defaults */ }
	}

	private save(): void {
		try { this.store.save('adventurers_guide', { pages: [...this.states] }); } catch { /* storage blocked: session-only */ }
	}

	pageNames(): readonly string[] { return ADVENTURERS_GUIDE_PAGES; }

	findPage(page: string): boolean {
		this.load();
		if (this.states.get(page) !== NOT_FOUND) return false;
		this.states.set(page, FOUND); this.save(); return true;
	}

	isPageFound(page: string): boolean { this.load(); return (this.states.get(page) ?? NOT_FOUND) > NOT_FOUND; }

	readPage(page: string): boolean {
		this.load();
		if (!this.states.has(page)) return false;
		if (this.states.get(page) !== READ) { this.states.set(page, READ); this.save(); }
		return true;
	}

	isPageRead(page: string): boolean { this.load(); return this.states.get(page) === READ; }

	allPagesFound(): boolean { this.load(); return [...this.states.values()].every((state) => state !== NOT_FOUND); }

	pageTitleKey(page: string): string { return `journal.document.adventurers_guide.${page.toLowerCase()}.title`; }
	pageBodyKey(page: string): string { return `journal.document.adventurers_guide.${page.toLowerCase()}.body`; }
}

/** The one account-wide guide (`Document.ADVENTURERS_GUIDE`). */
export const adventurersGuide = new AdventurersGuide();
