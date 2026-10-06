import {
	annoyingProcChance, blazingProcChance, blockingProcChance, bloomingProcChance, chillingProcChance, corruptingProcChance, dazzlingProcChance, displacingProcChance,
	elasticProcChance, friendlyProcChance, luckyProcChance, polarizedProcChance, sacrificialProcChance, shockingProcChance, vampiricHealChance, waywardProcChance,
} from './attackWeaponAffixes';
import { displacementProcChance, repulsionProcChance } from './combat';

/**
 * One table of every enchantment / glyph / curse proc chance the port rolls (tag `v3.3.8`, `items/weapon/enchantments`, `items/weapon/curses`, `items/armor/glyphs`,
 * `items/armor/curses`), keyed by the Java class's simple name. The scene's proc sites and the Java-vs-TS parity stage (`tools/parityGearTrace.ts`, `enchproc` lines)
 * call the same functions, so a drifted formula fails the stage rather than hiding in a second copy. `level` is the clamped `buffedLvl()` (`Math.max(0, ...)`);
 * `multiplier` is Java's `procChanceMultiplier()` (Arcana, plus Berserk / Runic Slash for weapons and the armor aura term); `hp`/`maxHp` are the wielder's, for the
 * two chances that read them. Only the *decision* chance lives here - payloads, gates (killing blow, living mob, adjacency) and the scene effects stay scene-side.
 */
export interface ProcChanceInputs {
	level: number;
	multiplier: number;
	hp?: number;
	maxHp?: number;
}

/** `Thorns.proc()`: `(level+2)/(level+12) x arcana`, 16.7% at 0. */
export function thornsProcChance(level: number, multiplier: number): number {
	return ((level + 2) / (level + 12)) * multiplier;
}

/** `Affection.proc()`: `(level+3)/(level+20) x arcana`, 15% at 0. */
export function affectionProcChance(level: number, multiplier: number): number {
	return ((level + 3) / (level + 20)) * multiplier;
}

/** `Potential.proc()`: `(level+1)/(level+6) x arcana`, 16.7% at 0. */
export function potentialProcChance(level: number, multiplier: number): number {
	return ((level + 1) / (level + 6)) * multiplier;
}

/** `Entanglement.proc()`: flat `1/4 x arcana`. */
export function entanglementProcChance(multiplier: number): number {
	return (1 / 4) * multiplier;
}

/** `Metabolism.proc()`: `1/6 x arcana`. */
export function metabolismProcChance(multiplier: number): number {
	return (1 / 6) * multiplier;
}

/** `AntiEntropy.proc()`: `1/8 x arcana`. */
export function antiEntropyProcChance(multiplier: number): number {
	return (1 / 8) * multiplier;
}

/** `Corrosion.proc()` (armor curse): `1/10 x arcana`. */
export function corrosionProcChance(multiplier: number): number {
	return (1 / 10) * multiplier;
}

/** `Multiplicity.proc()`: `1/20 x arcana`. */
export function multiplicityProcChance(multiplier: number): number {
	return (1 / 20) * multiplier;
}

/** `Overgrowth.proc()`: `1/20 x arcana`. */
export function overgrowthProcChance(multiplier: number): number {
	return (1 / 20) * multiplier;
}

/** `Stench.proc()`: `1/8 x arcana`. */
export function stenchProcChance(multiplier: number): number {
	return (1 / 8) * multiplier;
}

/** Java class simple name -> decision chance, for the classes whose decision is a single `Random.Float() < chance` the parity stage can observe. */
export const PROC_CHANCE_BY_CLASS: Readonly<Record<string, (i: ProcChanceInputs) => number>> = {
	Blazing: (i) => blazingProcChance(i.level, i.multiplier),
	Blocking: (i) => blockingProcChance(i.level, i.multiplier),
	Blooming: (i) => bloomingProcChance(i.level, i.multiplier),
	Chilling: (i) => chillingProcChance(i.level, i.multiplier),
	Elastic: (i) => elasticProcChance(i.level, i.multiplier),
	Lucky: (i) => luckyProcChance(i.level, i.multiplier),
	Shocking: (i) => shockingProcChance(i.multiplier),
	Vampiric: (i) => vampiricHealChance(i.hp ?? 1, i.maxHp ?? 1, i.multiplier),
	Corrupting: (i) => corruptingProcChance(i.level, i.multiplier),
	Annoying: (i) => annoyingProcChance(i.multiplier),
	Dazzling: (i) => dazzlingProcChance(i.multiplier),
	Displacing: (i) => displacingProcChance(i.multiplier),
	Friendly: (i) => friendlyProcChance(i.multiplier),
	Polarized: (i) => polarizedProcChance(i.multiplier),
	Sacrificial: (i) => sacrificialProcChance(i.multiplier),
	Wayward: (i) => waywardProcChance(i.multiplier),
	Affection: (i) => affectionProcChance(i.level, i.multiplier),
	Entanglement: (i) => entanglementProcChance(i.multiplier),
	Potential: (i) => potentialProcChance(i.level, i.multiplier),
	Repulsion: (i) => repulsionProcChance(i.level, i.multiplier),
	Thorns: (i) => thornsProcChance(i.level, i.multiplier),
	AntiEntropy: (i) => antiEntropyProcChance(i.multiplier),
	Corrosion: (i) => corrosionProcChance(i.multiplier),
	Displacement: (i) => displacementProcChance(i.multiplier),
	Metabolism: (i) => metabolismProcChance(i.multiplier),
	Multiplicity: (i) => multiplicityProcChance(i.multiplier),
	Stench: (i) => stenchProcChance(i.multiplier),
};
