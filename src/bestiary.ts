import { SaveSystem } from 'mwg';

/**
 * `journal/Bestiary.java` (tag `v3.3.8`), the account-wide record of which enemies, traps and plants the player has met.
 * Java keeps one `seen` flag and one `encounterCount` per entity class, and writes them with the global journal; this port
 * keys entries `monster:<kind>`, `trap:<kind>` and `plant:<kind>` and persists them in their own `SaveSystem` namespace so
 * they outlive a run, like `Journal.saveGlobal()`. Producers (each calls `bestiary.setSeen` + `countEncounter` as the Java
 * site does): `Mob.die()` for an ENEMY-aligned kill, `Trap.trigger()` and `Plant.trigger()`. The examine window's producers (`GameScene.examineObject`, plant and trap) are ported in `ui/cellObjects.ts`. Not ported: the other
 * one-off producers (Ratmogrify, AllyBuff, Sheep, NPC, SentryRoom, ...), the catalogs other than the bestiary, and
 * the per-category tab layout - the journal lists every seen entry on one paged tab.
 */
interface BestiaryShape { entries: [string, number][] }

export class Bestiary {
	private readonly counts = new Map<string, number>();
	private readonly store = new SaveSystem<BestiaryShape>({ namespace: 'spd-bestiary', version: 1 });
	private loaded = false;

	private load(): void {
		if (this.loaded) return;
		this.loaded = true;
		try {
			const saved = this.store.load('bestiary');
			for (const [key, count] of saved?.state.entries ?? []) this.counts.set(key, count);
		} catch { /* unreadable storage: start empty, the next write recreates it */ }
	}

	private save(): void {
		try { this.store.save('bestiary', { entries: [...this.counts] }); } catch { /* storage blocked: the record is session-only */ }
	}

	/** `Bestiary.setSeen(cls)`: an entry present with count 0 is seen but never defeated / triggered. */
	setSeen(key: string): void {
		this.load();
		if (!this.counts.has(key)) { this.counts.set(key, 0); this.save(); }
	}

	/** `Bestiary.countEncounter(cls)`: one more kill / trigger. */
	countEncounter(key: string): void {
		this.load();
		this.counts.set(key, (this.counts.get(key) ?? 0) + 1);
		this.save();
	}

	/** Seen = present in the map. */
	isSeen(key: string): boolean {
		this.load();
		return this.counts.has(key);
	}

	encounterCount(key: string): number {
		this.load();
		return this.counts.get(key) ?? 0;
	}

	/** Every seen key with the given prefix, in first-seen order. */
	seenKeys(prefix: string): string[] {
		this.load();
		return [...this.counts.keys()].filter((key) => key.startsWith(prefix));
	}

	/** Test seam: forget everything (storage included). */
	clear(): void {
		this.counts.clear();
		this.loaded = true;
		this.save();
	}
}

export const bestiary = new Bestiary();

/** Java `Bestiary.setSeen(x); countEncounter(x)` pair. */
export function recordEncounter(key: string): void {
	bestiary.setSeen(key);
	bestiary.countEncounter(key);
}
