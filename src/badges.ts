import { Achievements, SaveSystem } from 'mwg';
import { CLASS_BADGE, type ClassId } from './classes';
import { cell, MWL_CONTENT, uniqueRows } from './mwlContent';
import { badgeCatalogueRows } from './generated/mwlTableTypes';

/**
 * Badges (`Badges.java`) as `mwg/core` Achievements: one boss badge per chapter, victory, plus
 * the five weapon-only `BOSS_CHALLENGE_1..5` badges, four class unlocks, five death causes. Unlock badges follow Java's own triggers where
 * this port can observe them (upgrade scroll used, surprise hit landed, special thrown,
 * weapon at +2); the Cleric has no Java unlock (predates it), so first victory opens it -
 * a stated port rule, not a Java one.
 */
const BADGE_ROWS = uniqueRows('badgeCatalogue', 'id', badgeCatalogueRows(MWL_CONTENT));
export const BADGE_DEFS: { id: string; counter: string; target: number; description: string }[] = BADGE_ROWS.map((row) => ({
	id: cell('badgeCatalogue', 'id', row.id),
	counter: cell('badgeCatalogue', 'counter', row.counter),
	target: cell('badgeCatalogue', 'target', row.target),
	description: cell('badgeCatalogue', 'description', row.description),
}));
//`Badge.VICTORY_RANDOM` (`Badges.validateVictory`, tag `v3.3.8`): the amulet with a Randomize-picked hero whose talents, subclass and armor ability were all
//chosen at random. Not in `badgeCatalogue` yet - added here with Java's own description (`badges$badge.victory_random.desc`).
BADGE_DEFS.push({ id: 'victory_random', counter: 'victory_random', target: 1, description: 'Obtain the Amulet of Yendor with a randomized hero, talent upgrades, subclass, and armor ability' });

/** `Badges` stores the English source description; the badge window resolves its display text by this key. */
export function badgeDescriptionKey(id: string): string {
	//`CHAMPION_1..3` are real SPD badges with real, already-translated text (`misc.properties`'
	//`badges$badge.champion_N.desc`), so they borrow SPD's key instead of a port-authored one.
	if (id.startsWith('champion_')) return `badges$badge.${id}.desc`;
	//`DEATH_FROM_FRIENDLY_MAGIC` likewise has real SPD text under its Java enum name.
	if (id === 'death_friendly_magic') return 'badges$badge.death_from_friendly_magic.desc';
	//`BOSS_SLAIN_REMAINS` (`Badges.BOSS_SLAIN_REMAINS`, tag `v3.3.8`, silver badge 33) is real
	//SPD content with real translated text (`misc.properties`' `badges$badge.boss_slain_remains.desc`).
	if (id === 'boss_slain_remains') return 'badges$badge.boss_slain_remains.desc';
	if (id === 'victory_random') return 'badges$badge.victory_random.desc';
	return `port.badges.${id}.description`;
}

/**
 * `Badges.Badge.image` - the real 16x16-cell index each of `BADGE_DEFS`' entries cuts from
 * `badges.png`. Not a 1:1 mapping: `BADGE_DEFS` is its own smaller, invented set of
 * achievements (see its own comment), so several entries approximate the closest real Java
 * badge rather than reproducing an exact match - `death_trap` borrows `DEATH_FROM_GRIM_TRAP`
 * (Java has no single generic "died to a trap" badge, only per-cause ones), and `death_foe`
 * borrows `DEATH_FROM_ALL`'s icon (a generic skull) since Java has no "killed by a monster"
 * badge at all - every other entry below is an exact match.
 */
export const BADGE_ICON: Record<string, number> = { ...Object.fromEntries(BADGE_ROWS.map((row) => [String(row.id), Number(row.icon)])), victory_random: 100 };

/** badges earned across runs, shared by the title, select and game scenes */
export function loadBadges(): Achievements {
	const badges = new Achievements();
	for (const badge of BADGE_DEFS) badges.define(badge);
	const meta = new SaveSystem<{ counts: [string, number][] }>({ namespace: 'spd-meta', version: 1 });
	const stored = meta.load('meta');
	return stored ? Achievements.fromJSON(BADGE_DEFS, stored.state) : badges;
}

export function classUnlocked(id: ClassId, badges: Achievements): boolean {
	const badge = CLASS_BADGE[id];
	return badge === null || badges.unlocked(badge);
}
