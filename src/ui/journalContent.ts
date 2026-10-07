import { POTION_CLASS_BY_PORT_ID } from '../items/transmutation';
import { RING_DEFS } from '../items/ringModifiers';
import { MWL_CONSUMABLE_CLASS_ALIASES } from '../mwlContent';
import { t, REGION_KEYS } from '../i18n/index';
import { bestiary } from '../bestiary';
import { adventurersGuide } from '../documents';
import type { JournalPage, JournalTab } from './journalWindow';

export interface JournalContentContext {
	readonly items: readonly { id: string; identified?: boolean }[];
	readonly questStatus: (id: 'sadGhost' | 'wandmaker' | 'blacksmith' | 'imp') => string;
	/** the active stage's objective key (`Rpg.QuestStage.description`, authored in
	 * `questDefinitions` - real data that was authored but never displayed anywhere before this),
	 * or `undefined` outside an active stage that names one. */
	readonly questObjective: (id: 'sadGhost' | 'wandmaker' | 'blacksmith' | 'imp') => string | undefined;
	readonly itemDisplayName: (id: string, identified: boolean) => string;
}

/** Builds journal data; window creation and scene lifetime remain in the UI adapter. */
export function createJournalTabs(context: JournalContentContext): JournalTab[] {
	const regionPages: JournalPage[] = (['sewers', 'prison', 'caves', 'city', 'halls'] as const).map(region => ({
		title: t(REGION_KEYS[region]), body: t(`journal.document.intros.${region}.body`),
	}));
	//`WndJournal.GuideTab.updateList` (tag `v3.3.8`): one row per `Document.ADVENTURERS_GUIDE.pageNames()`; an unfound page shows
	//`guidetab.missing` with no body, a found one its title/body and is marked READ once opened (the window opens one page at a time here).
	const guidePages: JournalPage[] = adventurersGuide.pageNames().map((page) => adventurersGuide.isPageFound(page)
		? { title: t(adventurersGuide.pageTitleKey(page)), body: t(adventurersGuide.pageBodyKey(page)), onRead: () => { adventurersGuide.readPage(page); } }
		: { title: t('windows.wndjournal$guidetab.missing'), body: '' });
	const quests = [
		['sadGhost', 'windows.wndsadghost.title'], ['wandmaker', 'windows.wndwandmaker.title'],
		['blacksmith', 'windows.wndblacksmith.title'], ['imp', 'windows.wndimp.title'],
	] as const;
	const notesPages: JournalPage[] = [{
		title: t('port.ui.journalnotes'),
		body: quests.map(([id, key]) => {
			const line = t('port.journal.queststatus', { quest: t(key), status: t(`port.journal.${context.questStatus(id)}`) });
			const objectiveKey = context.questObjective(id);
			return objectiveKey ? `${line}\n${t(objectiveKey)}` : line;
		}).join('\n\n'),
	}];
	const potionIds = Object.keys(POTION_CLASS_BY_PORT_ID).filter(id => id !== 'potion');
	/** `Catalog.SCROLLS` is seeded from `Generator.Category.SCROLL.classes`, the same 12-scroll list
	 * `consumable-aliases.mwl`'s `category: "scroll"` rows already author - reading it from there
	 * instead of a second hand-typed list keeps both in sync. This port's own list used to hard-code
	 * only 11 (missing Scroll of Transmutation), so the Journal's item checklist never showed it. */
	const scrollIds = MWL_CONSUMABLE_CLASS_ALIASES.filter(alias => alias.category === 'scroll').map(alias => alias.item);
	const known = (id: string): boolean => context.items.some(item => item.id === id && item.identified !== false);
	const itemLine = (id: string): string => `${known(id) ? '✓' : '?'} ${context.itemDisplayName(id, known(id))}`;
	const itemPages: JournalPage[] = [{
		title: t('port.ui.journal.items'),
		body: [t('port.ui.journal.potions'), potionIds.map(itemLine).join('\n'), '', t('port.ui.journal.scrolls'), scrollIds.map(itemLine).join('\n'), '', t('port.ui.journal.rings'), Object.keys(RING_DEFS).map(id => itemLine(`ring_${id}`)).join('\n')].join('\n'),
	}];
	/** `Bestiary` (`journal/Bestiary.java`): one page per seen entry, enemies first, then traps and plants. Enemy pages end with the
	 * defeat count (`catalogtab.enemy_count`), plant pages with the trample count (`plant_count`); Java shows no trap count. */
	const translated = (key: string, fallback: string): string => { const text = t(key); return text === key ? fallback : text; };
	const trapStem = (kind: string): string => ({ confusionGas: 'confusion', corrosionGas: 'corrosion', shockingTrap: 'shocking', stormTrap: 'storm' } as Record<string, string>)[kind] ?? kind.toLowerCase();
	const bestiaryPages: JournalPage[] = [
		...bestiary.seenKeys('monster:').map((key) => {
			const kind = key.slice('monster:'.length);
			const base = `actors.mobs.${kind.toLowerCase()}`;
			return { title: translated(`${base}.name`, kind), body: `${translated(`${base}.desc`, '')}

${t('windows.wndjournal$catalogtab.enemy_count', { 0: bestiary.encounterCount(key) })}`.replace(/_/g, '') };
		}),
		...bestiary.seenKeys('trap:').map((key) => {
			const base = `levels.traps.${trapStem(key.slice('trap:'.length))}trap`;
			return { title: translated(`${base}.name`, key.slice('trap:'.length)), body: translated(`${base}.desc`, '') };
		}),
		...bestiary.seenKeys('plant:').map((key) => {
			const base = `plants.${key.slice('plant:'.length)}`;
			return { title: translated(`${base}.name`, key.slice('plant:'.length)), body: `${translated(`${base}.desc`, '')}

${t('windows.wndjournal$catalogtab.plant_count', { 0: bestiary.encounterCount(key) })}`.replace(/_/g, '') };
		}),
	];
	return [
		{ label: t('port.ui.journal.guide'), pages: guidePages },
		{ label: t('port.ui.journalnotes'), pages: [...regionPages, ...notesPages] },
		{ label: t('port.ui.journal.items'), pages: itemPages },
		{ label: t('windows.wndjournal$catalogtab.title_bestiary'), pages: bestiaryPages.length ? bestiaryPages : [{ title: t('windows.wndjournal$catalogtab.title_bestiary'), body: t('windows.wndjournal$catalogtab.not_seen_enemy') }] },
	];
}

