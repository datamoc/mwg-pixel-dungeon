/**
 * `Actor`'s default act priorities (`actors/Actor.java`, tag `v3.3.8`): when two actors are scheduled at the
 * same `time`, the higher priority acts first - the hero before blobs, blobs before mobs, mobs before buffs
 * (`VFX_PRIO` 100 is presentation only). The scene registers the hero and every mob with the Java values on
 * mwg's `Scheduler.add(actor, delay, priority)`; blobs and buffs are not queue entries in this port (they
 * tick inside the hero's turn end), so only the first two classes are used live. The R013 `actors` parity
 * stage (`tools/parity/run-parity.mjs --stage actors`) compares these constants and the resulting order
 * with the real `Actor.process()`.
 *
 * Before this, every actor was queued at priority 0, so a tie between the hero and a mob (a mob that
 * finishes on a whole turn exactly when the hero does) went to whichever acted earlier, where Java always
 * lets the hero go first.
 */
export const HERO_PRIO = 0;
export const BLOB_PRIO = -10;
export const MOB_PRIO = -20;
export const BUFF_PRIO = -30;

/**
 * A mob's `actPriority`: `Mob` sets `MOB_PRIO`; `DirectableAlly` (Spirit Hawk, Shadow Clone, the Dried Rose
 * ghost, Power of Many's light ally), `MirrorImage` and `PrismaticImage` set `MOB_PRIO + 1`; `CrystalSpire`,
 * `GnollGeomancer` and `GnollSapper` set `MOB_PRIO - 1`. `actors/mobs/**` in `v3.3.8` is the whole list.
 */
const ALLY_KINDS_AHEAD: ReadonlySet<string> = new Set(['mirror', 'prismatic', 'lightAlly', 'spiritHawk', 'shadowClone', 'ghost']);
const MOB_KINDS_BEHIND: ReadonlySet<string> = new Set(['crystalSpire', 'gnollGeomancer', 'gnollSapper']);

export function mobActPriority(kind: string | undefined, allyKind: string | undefined): number {
	if (allyKind !== undefined && ALLY_KINDS_AHEAD.has(allyKind)) return MOB_PRIO + 1;
	if (kind !== undefined && MOB_KINDS_BEHIND.has(kind)) return MOB_PRIO - 1;
	return MOB_PRIO;
}
