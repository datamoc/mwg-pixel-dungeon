/**
 * The journal page-drop rules (`RegularLevel.java`, `LaboratoryRoom.java` and
 * `EntranceRoom.java`, tag `v3.3.8`) as pure functions over the `Document` state, so the
 * committed test pins the numbers without generating a floor.
 *
 * Java draws the guide/lore rolls on a pushed `Random` generator precisely so page drops do
 * not disturb the level stream; this port's callers roll them on `Math.random()` instead -
 * the same unseeded choice `paintEntranceRoom` already documents for its own guidebook
 * placement - so a page landing on a grass cell still cannot shift any seeded stream.
 */
import {
	GUIDE_INTRO, GUIDE_SEARCHING, allPagesFound, isPageFound, loreDropLimited, pageNames,
	type JournalDocId,
} from './document';

/** `EntranceRoom.placeEarlyGuidePages`: the floor-1 Guidebook, re-dropped until read. */
export function entranceGuidebookDrops(depth: number, introRead: boolean, introMode: boolean): boolean {
	return depth === 1 && (!introRead || introMode);
}

/** `EntranceRoom.placeEarlyGuidePages`: the floor-2 Searching page, once until found. */
export function entranceSearchingDrops(depth: number, searchingFound: boolean): boolean {
	return depth === 2 && !searchingFound;
}

/**
 * `RegularLevel`'s guide-page roll: SEARCHING is excluded (it has its own floor-2 drop),
 * the chance is 0/25/50/75/100% for floors 1/2/3/4/5+, and the page is always the first
 * still-missing one - "a total of 6 pages drop randomly, the rest are specially dropped".
 */
export function selectGuideDrop(depth: number, roll01: number): string | null {
	const missing = pageNames('adventurersGuide').filter((page) => page !== GUIDE_SEARCHING && !isPageFound('adventurersGuide', page));
	if (missing.length === 0) return null;
	return roll01 < 0.25 * (depth - 1) ? missing[0]! : null;
}

/** `RegularLevel`'s region lore document, `1+(depth-1)/5` with integer division. */
export function regionLoreDoc(depth: number): JournalDocId | null {
	const region = 1 + Math.floor((depth - 1) / 5);
	switch (region) {
		case 1: return 'sewersGuard';
		case 2: return 'prisonWarden';
		case 3: return 'cavesExplorer';
		case 4: return 'cityWarlock';
		case 5: return 'hallsKing';
		default: return null;
	}
}

/**
 * `RegularLevel`'s lore-page rule: lore drops only start once every adventurer's-guide page
 * is found, one page per region per run (`limitedDocs`), paced by `targetFloor` so later
 * pages land deeper - `5*(region-1)+1 + round(3*found/total)` - and the page is always the
 * first still-missing one of that region's document.
 */
export function selectLoreDrop(depth: number): { doc: JournalDocId; page: string } | null {
	if (!allPagesFound('adventurersGuide')) return null;
	const region = 1 + Math.floor((depth - 1) / 5);
	const doc = regionLoreDoc(depth);
	if (doc === null || region < 1 || region > 5 || loreDropLimited(doc)) return null;
	const names = pageNames(doc);
	let found = 0;
	let page: string | null = null;
	for (const name of names) {
		if (isPageFound(doc, name)) found++;
		else if (page === null) page = name;
	}
	if (page === null) return null;
	const targetFloor = 5 * (region - 1) + 1 + Math.round(3 * (found / names.length));
	return depth >= targetFloor ? { doc, page } : null;
}

/**
 * `LaboratoryRoom`: `chapter = 1 + depth/5` (integer division), `chapterTarget` 2 while 5 or
 * fewer alchemy pages are missing else 1, and one extra page per chapter past the target.
 * Dropping never marks a page found, so `missing` here is the live unfound count.
 */
export function countLabPages(depth: number, missing: number): number {
	if (missing <= 0) return 0;
	const chapter = 1 + Math.floor(depth / 5);
	const target = missing <= 5 ? 2 : 1;
	return chapter >= target ? Math.min(missing, chapter - target + 1) : 0;
}

export { GUIDE_INTRO, GUIDE_SEARCHING };
