import { doomDamage, type BuffState } from './buffs';
import type { SimulationRandom } from './random';

/** The plain facts of the hero's scaling chain from Tenacity to Viscosity (`Hero.damage()` / `Char.damage()` / the armor glyph procs, tag `v3.3.8`). */
export interface HeroMitigationInputs {
	amount: number;
	/** `RingOfTenacity.damageMultiplier()` (1 = none): `ceil(dmg x multiplier)` below 1. */
	tenacityMultiplier: number;
	/** The hero's own state `Doom` multiplies the hit by (`Char.damage()`). */
	doomTarget: { buffs: BuffState; kind?: string; kingPhase?: number; allyKind?: string; isNPC?: boolean };
	/** Present only when the source is a listed magical one and an AntiMagic glyph (worn or lent by BodyForm) applies: `NormalIntRange(round(level x arcana), round((3 + 1.5 level) x arcana))`. */
	antiMagic: { level: number; multiplier: number } | null;
	/** `Armor.proc()`'s HolyArmBuff clause, already scaled by the defend-side multiplier (`round(block x multiplier)`), or null without a Holy Ward / when the hook is skipped. */
	holyWardCut: number | null;
	/** Present only when a Viscosity glyph applies and no deferred damage is being paid out: `(level+1)/(level+6) x arcana`. */
	viscosityPercent: number | null;
}

export interface HeroMitigation {
	/** What lands now, never below zero. */
	damage: number;
	/** What `Viscosity` defers to later turns (0 without the glyph). */
	deferred: number;
}

/**
 * The pure stretch of `absorbHeroDamage` between Earthroot and the shield pools: Tenacity, Doom, AntiMagic's `drRoll()` (the chain's only draw), the Holy Ward cut, then
 * Viscosity's split - `ceil(dmg x percent)` is deferred, or `round(dmg / percent)` when Arcana pushes the fraction above 1.
 */
export function heroMitigation(i: HeroMitigationInputs, random: SimulationRandom): HeroMitigation {
	let scaled = i.tenacityMultiplier < 1 ? Math.ceil(i.amount * i.tenacityMultiplier) : i.amount;
	scaled = doomDamage(scaled, i.doomTarget);
	if (i.antiMagic) {
		const { level, multiplier } = i.antiMagic;
		const reduction = random.normalRange(Math.round(level * multiplier), Math.round((3 + level * 1.5) * multiplier));
		scaled = Math.max(0, scaled - reduction);
	}
	if (i.holyWardCut !== null && scaled > 0) scaled = Math.max(0, scaled - i.holyWardCut);
	let damage = Math.max(0, scaled);
	let deferred = 0;
	if (i.viscosityPercent !== null && damage > 0) {
		const percent = i.viscosityPercent;
		const wouldDefer = percent > 1 ? Math.round(damage / percent) : Math.ceil(damage * percent);
		if (wouldDefer > 0) {
			deferred = wouldDefer;
			damage = percent > 1 ? Math.round(damage / percent) - wouldDefer : damage - wouldDefer;
		}
	}
	return { damage, deferred };
}
