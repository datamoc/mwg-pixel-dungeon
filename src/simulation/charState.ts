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
import type { BuffId } from './buffs';
import { NEGATIVE_BUFF_DATA } from './mwlBuffDurations';

/** Every kind of actor the taxonomy covers. Bosses and NPCs ride the same `Char` mechanics in Java. */
export type CharKind = 'hero' | 'mob' | 'boss' | 'npc';

export interface CharState extends Step {
	/** Stable runtime id (`hero-N`/`actor-N`, see `entityId.ts`). */
	id: string;
	kind: CharKind;
	hp: number;
	maxHp: number;
}

/** The hero, the one player-driven kind. Java's `Hero` carries the same vitals plus
 * class/subclass/talent state that stays scene-side; only the shared part lives here. */
export interface HeroState extends CharState {
	kind: 'hero';
}

/** Every non-hero kind - mobs, bosses (`Property.BOSS`) and NPCs (`NPC extends Mob`) ride
 * the same `Char` mechanics in Java, distinguished by kind rather than by class here. */
export interface MobState extends CharState {
	kind: 'mob' | 'boss' | 'npc';
}

export interface DamageResult {
	/** HP after the hit, possibly at or below zero (no clamp - death gates read it). */
	hp: number;
	/** True when the hit took the char to zero HP or below (`Char.damage()` death gate). */
	died: boolean;
}

/** Every actor as an object: the shared state plus the procs that apply to every kind.
 * Stateless callers (hunger, the `fear.ts` import path) use the statics; per-kind code
 * holds an instance and calls the instance methods, which delegate to the same statics. */
export class Char {
	/** `Terror`/`Dread` recovery per damaging hit (see `recoverFear`). */
	static readonly FEAR_RECOVERY = 5;

	/** Shared HP application for every kind: subtract and report, never clamp, so callers
	 * emit their own damage/death events in Java's order (damage first, death gate after). */
	static damage(char: Readonly<Pick<CharState, 'hp'>>, damage: number): DamageResult {
		const hp = char.hp - damage;
		return { hp, died: hp <= 0 };
	}

	/** `Terror.recover()` / `Dread.recover()` (`actors/buffs/Terror.java`, `Dread.java`, tag
	 * `v3.3.8`), called from `Char.damage()` for every damaging hit: each lowers the fear's
	 * remaining time by `FEAR_RECOVERY` and ends it at 0. (`Terror.ignoreNextHit`, which
	 * `Succubus` and the Friendly curse set so their own hit does not shorten it, has no
	 * seam here and is not ported.) */
	static recoverFear(buffs: Record<string, number | undefined>): void {
		for (const id of ['terror', 'dread']) {
			const left = buffs[id];
			if (left === undefined) continue;
			if (left - Char.FEAR_RECOVERY <= 0) delete buffs[id];
			else buffs[id] = left - Char.FEAR_RECOVERY;
		}
	}

	/** The port's hero-side atom: Java spells these branches on the `Hero` type
	 * (the clover alter lives in `Hero.heroDamageIntRange`, `Hero.java:699-705`,
	 * tag `v3.3.8`) where this port reads the projected `isHero` flag. Strict
	 * `=== true` so the optional flag normalizes to a boolean at the class
	 * boundary instead of leaking `boolean | undefined` into every gate.
	 * Family: `isFoe`/`isMob` compose this atom with the ally (and NPC) flags;
	 * single-flag hero gates read it directly so the flag itself can narrow
	 * away with Combatant. */
	static isHero(state: Readonly<{ isHero?: boolean }>): boolean {
		return state.isHero === true;
	}

	/** The port's boss-side atom: Java pairs `Char.hasProp(ch, Property.BOSS)`
	 * with `Property.MINIBOSS` wherever bosshood gates a rule
	 * (`StoneOfAggression`, tag `v3.3.8`, checks both). Strict, like `isHero`,
	 * so the optional flags normalize at the class boundary. Family: the
	 * aggression halve (both paths) and the corruption-immunity gate read it;
	 * the Dread-immunity set stays wider (STATIC kinds, wards, clones ride
	 * along), so that rule keeps its own shape. */
	static isBoss(state: Readonly<{ boss?: boolean; miniboss?: boolean }>): boolean {
		return state.boss === true || state.miniboss === true;
	}

	/** The port's NPC-side atom: Java spells these branches on the `NPC` type
	 * (`NPC.java`, tag `v3.3.8`) where this port reads the projected `isNPC`
	 * flag. Strict, like `isHero`, so the optional flag normalizes at the
	 * class boundary. Family: `isMob` composes this atom with the hero and
	 * ally flags; single-flag NPC gates (brew/targeting eligibility, the
	 * shocker spare) read it directly so the flag itself can narrow away
	 * with Combatant. */
	static isNPC(state: Readonly<{ isNPC?: boolean }>): boolean {
		return state.isNPC === true;
	}

	/** The port's ally-side atom: Java spells these branches on `Alignment.ALLY`
	 * (`Alignment.java`, tag `v3.3.8`) where this port reads the projected `isAlly`
	 * flag. Strict, like `isHero`, so the optional flag normalizes at the
	 * class boundary. Family: `isFoe`/`isMob` compose this atom with the hero
	 * (and NPC) flags; single-flag ally gates (targeting candidacy, wand
	 * eligibility, the bee-conversion check) read it directly so the flag
	 * itself can narrow away with Combatant. */
	static isAlly(state: Readonly<{ isAlly?: boolean }>): boolean {
		return state.isAlly === true;
	}

	/** The port's kind-gate composite for an ordinary enemy: not the hero, not an ally,
	 * not an NPC (the three non-`Mob` cases of the `Hero`/`Mob`/`NPC` tree above).
	 * Forty-two gates share it across items, simulation and the scene pipeline
	 * (respawn counts, targeting filters, proc/conversion gates, adjacency and censer
	 * rules, death/beckon sweeps, challenge refusals, time-stasis rejection,
	 * feint/corrupting/kinetic gates, combo victim, endure count, thorns attacker,
	 * unstable-spell census, ally hostiles, armor/aura alignment, ascension beckon,
	 * vulnerable targeting);
	 * pairs like the swarm beckon
	 * (no ally check) are deliberately different rules. Reads the flags so the hot
	 * scene-pipeline sites can follow without changing shape; the flags themselves
	 * go away with Combatant narrowing. */
	static isMob(state: Readonly<{ isHero?: boolean; isAlly?: boolean; isNPC?: boolean }>): boolean {
		return !state.isHero && !state.isAlly && !state.isNPC;
	}

	/** The negative-buff kind list, canonical home: every buff Java files as
	 * `buffType.NEGATIVE` (checked against each buff's own Java class at tag `v3.3.8`:
	 * `Poison`/`Burning`/`Cripple`/`Weakness`/`Vulnerable`/`Doom`/`Paralysis`/`Roots`/
	 * `Terror`/`Ooze`/`Charm`/`Degrade`/`Daze`/`Hex` all set `type = buffType.NEGATIVE`).
	 * Drives `Mob.Sleeping.act()`'s "debuffs cause mobs to wake as well" check and
	 * `Hero.add(Buff)`'s TimeStasis rejection. `focus`/`cloak`/`lethalHasteCooldown`
	 * are this port's own invented stand-ins with no real monster-facing negative
	 * equivalent, so they're excluded; `frostImbue`/`fireImbue` are real Java buffs
	 * (`FrostImbue.java`/`FireImbue.java`) but hero-side-only positives, excluded for
	 * the same reason. Authored in MWL (`NEGATIVE_BUFF_DATA`); `buffs.ts` keeps the
	 * historical `NEGATIVE_BUFFS` path as an alias. */
	static readonly negativeBuffs: ReadonlySet<BuffId> = new Set<BuffId>(
		NEGATIVE_BUFF_DATA as unknown as BuffId[],
	);

	/** The enemy side of the port's `Alignment.ALLY` pair check: not the hero and not
	 * an ally. Neutrals/NPCs read as foes here - none of the sharing rules excludes
	 * them; the stricter enemy set is `isFoe && !isNPC` (see `isMob`, which folds
	 * that third flag in, and `elementalStrikeAbility.ts`' own `foeInCone`/`foeIsEnemy`
	 * split). Family: aggression same-alignment, elemental cone, ratsistance gate,
	 * ooze, warding local, eye beam, terror/judgement hero-side skips (as `!isFoe`)
	 * (the unstable-spell census adds the NPC flag too, so it reads `isMob`). */
	static isFoe(state: Readonly<{ isHero?: boolean; isAlly?: boolean }>): boolean {
		return !state.isHero && !state.isAlly;
	}

	/** `Level.trueDistance` (tag `v3.3.8`): plain Euclidean distance between two
	 * cells. Only orderings ever read it (targeting, knockback rings, aura radii);
	 * the Chebyshev ruler used elsewhere is the separate `chebyshevDistance`. */
	static trueDistance(a: Readonly<{ x: number; y: number }>, b: Readonly<{ x: number; y: number }>): number {
		return Math.hypot(a.x - b.x, a.y - b.y);
	}

	/** Whether Java files this buff as `buffType.NEGATIVE` (same set as above). */
	static isNegativeBuff(id: string): boolean {
		return Char.negativeBuffs.has(id as BuffId);
	}

	/** Remove every negative-type buff (same set as above) - the Corrupting
	 * conversion's "clear negative buffs" step beside the full heal and ally mark.
	 * Returns whether anything detached (the Cleanse flare fires only then). */
	static removeNegativeBuffs(buffs: Record<string, number | undefined>): boolean {
		let removed = false;
		for (const id of Char.negativeBuffs) {
			if (buffs[id] !== undefined) {
				delete buffs[id];
				removed = true;
			}
		}
		return removed;
	}

	/** Whether any negative-type buff is active (same set as above) - the
	 * `Mob.Sleeping` debuff wake check. */
	static hasAnyNegativeBuff(buffs: Record<string, number | undefined>): boolean {
		for (const id of Char.negativeBuffs) {
			if (buffs[id] !== undefined) return true;
		}
		return false;
	}

	/** Extend every *active* negative-type buff by the given turns, leaving
	 * absent ones absent - Mnemonic Prayer's enemy branch re-extends the
	 * target's running debuffs instead of granting new ones. */
	static extendNegativeBuffs(buffs: Record<string, number | undefined>, turns: number): void {
		for (const id of Char.negativeBuffs) {
			const remaining = buffs[id];
			if (remaining !== undefined) buffs[id] = remaining + turns;
		}
	}

	constructor(readonly state: CharState) {}

	get alive(): boolean {
		return this.state.hp > 0;
	}

	damage(amount: number): DamageResult {
		const outcome = Char.damage(this.state, amount);
		this.state.hp = outcome.hp;
		return outcome;
	}

	recoverFear(buffs: Record<string, number | undefined>): void {
		Char.recoverFear(buffs);
	}
}

/** The 8-neighbourhood every kind steps on (`PathFinder.NEIGHBOURS8`, tag `v3.3.8`; `Char.move()`
 * re-rolls an adjacent step to `pos + NEIGHBOURS8[Random.Int(8)]`). Moved here verbatim from
 * `vertigo.ts` (identical table); `dm300Boss.ts` maps it to its `Step` shape beside its
 * `NEIGHBOURS9` derivation, and `skeletonKey.ts` scans this table for its door-lock push. */
export const NEIGHBOURS8: readonly (readonly [number, number])[] = [
	[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1],
];

/** The ring every kind is knocked around on (`PathFinder.CIRCLE8`, `watabou.utils.PathFinder`,
 * tag `v3.3.8`): the eight neighbours clockwise from the north-west, even indices diagonal.
 * Moved here verbatim from the three identical copies: `items/skeletonKey` (knockback ring),
 * `simulation/ripperLeap` (landing prediction, diametric `(i + 4) % 8`) and
 * `simulation/wandering` (pylon shock rotation cursor). */
export const CIRCLE8: readonly (readonly [number, number])[] = [
	[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0],
];

/**
 * `Terror.recover()` / `Dread.recover()` (`actors/buffs/Terror.java`, `Dread.java`, tag `v3.3.8`), called from `Char.damage()` for every
 * damaging hit: each lowers the fear's remaining time by 5 and ends it at 0. (`Terror.ignoreNextHit`, which `Succubus` and the
 * Friendly curse set so their own hit does not shorten it, has no seam here and is not ported.)
 * Moved into `Char` above; `fear.ts` keeps the import path.
 */
