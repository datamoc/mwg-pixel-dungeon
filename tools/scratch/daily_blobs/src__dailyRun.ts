/**
 * `HeroSelectScene`'s Daily Run bookkeeping (`HeroSelectScene.java` 692-796, `Dungeon.initSeed()` 216-224, `SPDSettings.lastDaily`,
 * tag `v3.3.8`). A daily is one dungeon per UTC day, shared by everyone on the same game version: its seed is the day's
 * start in epoch milliseconds plus `DungeonSeed.TOTAL_SEEDS` (so it can never collide with a user-enterable seed) and its
 * label is the `yyyy-MM-dd` date. `lastDaily` is the start of the last day a *ranked* daily was begun; a second attempt
 * the same day is a practice replay of the same seed. Persistence is a plain `localStorage` key, the same way the language
 * override is kept (`LANGUAGE_KEY`), wrapped because storage can be absent or blocked.
 */
export const DAY_MS = 24 * 60 * 60 * 1000;
/** `DungeonSeed.TOTAL_SEEDS`: 26^9, the number of nine-letter codes. */
export const TOTAL_SEEDS = 5429503678976n;
/** Java: "earliest possible daily for v3.0.1 is Mar 01 2025, 20,148 days after Jan 1 1970". */
export const EARLIEST_DAILY_MS = 20_148 * DAY_MS;
const LAST_DAILY_KEY = 'spd-on-mwg.lastDaily';

export function lastDaily(): number {
	try {
		const stored = Number(localStorage.getItem(LAST_DAILY_KEY));
		return Number.isFinite(stored) ? stored : 0;
	} catch { return 0; }
}

export function setLastDaily(value: number): void {
	try { localStorage.setItem(LAST_DAILY_KEY, String(value)); } catch { /* storage unavailable: the daily simply stays available */ }
}

/** `(lastDaily + DAY) - realTime`: > 0 means today's ranked daily is spent, > 24h means a daily dated in the future. */
export function dailyDiff(now: number): number {
	return lastDaily() + DAY_MS - now;
}

/** `Dungeon.initSeed()`'s daily branch for a given day start. */
export function dailySeed(dayStart: number): { seed: bigint; label: string } {
	return { seed: BigInt(dayStart) + TOTAL_SEEDS, label: new Date(dayStart).toISOString().slice(0, 10) };
}

/** The day start a fresh ranked daily records: today 00:00 UTC, never before the earliest daily. */
export function todayStart(now: number): number {
	return Math.max(now - (now % DAY_MS), EARLIEST_DAILY_MS);
}

/** The button's `HH:mm:ss` countdown, capped like Java at `30:00:00+`. */
export function dailyCountdown(diff: number): string {
	if (diff > 30 * 60 * 60 * 1000) return '30:00:00+';
	const s = Math.floor(diff / 1000);
	const pad = (n: number): string => String(n).padStart(2, '0');
	return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}
