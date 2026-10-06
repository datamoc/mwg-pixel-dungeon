/**
 * Shared actor taxonomy (ROADMAP R128 prototype): the characteristics every hero, mob, boss and
 * NPC has because all of them are actors. Java nests them under one tree - `Hero extends Char`,
 * `Mob extends Char`, `NPC extends Mob`, all under `Actor` (`actors/hero/Hero.java`,
 * `actors/Char.java`, `actors/mobs/Mob.java`, `actors/mobs/npcs/NPC.java`, tag `v3.3.8`) - while
 * this port files heroes, monsters and NPCs apart and joins them only as the flat `Combatant`
 * interface with kind flags. This module is the first step back toward one home: the kind
 * discriminator, the shared state shape, and the procs that already apply to every kind (fear
 * recovery runs from `Char.damage()` for any victim; every kind steps on the same
 * 8-neighbourhood). Per-kind drivers (player input vs monster AI) and the scene/simulation
 * boundary are untouched, and nothing here changes behavior - both procs below moved verbatim.
 */
import type { Step } from './combatState';

/** Every kind of actor the taxonomy covers. Bosses and NPCs ride the same `Char` mechanics in Java. */
export type CharKind = 'hero' | 'mob' | 'boss' | 'npc';

export interface CharState extends Step {
	/** Stable runtime id (`hero-N`/`actor-N`, see `entityId.ts`). */
	id: string;
	kind: CharKind;
	hp: number;
	maxHp: number;
}

/** The 8-neighbourhood every kind steps on (`PathFinder.NEIGHBOURS8`, tag `v3.3.8`; `Char.move()`
 * re-rolls an adjacent step to `pos + NEIGHBOURS8[Random.Int(8)]`). Moved here verbatim from
 * `vertigo.ts` (identical table); `dm300Boss.ts` keeps its `Step`-flavoured copy alongside its
 * `NEIGHBOURS9` derivation for now, and `skeletonKey.ts` its exported copy. */
export const NEIGHBOURS8: readonly (readonly [number, number])[] = [
	[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1],
];

/**
 * `Terror.recover()` / `Dread.recover()` (`actors/buffs/Terror.java`, `Dread.java`, tag `v3.3.8`), called from `Char.damage()` for every
 * damaging hit: each lowers the fear's remaining time by 5 and ends it at 0. (`Terror.ignoreNextHit`, which `Succubus` and the
 * Friendly curse set so their own hit does not shorten it, has no seam here and is not ported.)
 * Moved here verbatim from `fear.ts`, which stays as the import path.
 */
export const FEAR_RECOVERY = 5;

export function recoverFromFear(buffs: Record<string, number | undefined>): void {
	for (const id of ['terror', 'dread']) {
		const left = buffs[id];
		if (left === undefined) continue;
		if (left - FEAR_RECOVERY <= 0) delete buffs[id];
		else buffs[id] = left - FEAR_RECOVERY;
	}
}
