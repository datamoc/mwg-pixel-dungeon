import { combinedLethalityTest } from './duelistAbilities';
import { preparationCanKo } from './preparation';

/**
 * The gates that stop an attack before any roll (`Char.attack()` -> `Char.damage()` / `isInvulnerable()` / `Monk.defenseSkill()`, tag `v3.3.8`), as a
 * pure decision. The scene keeps every presentation line and mutation (the log line, waking the defender, spending the Monk's focus) and just
 * switches on the answer; the ORDER here is the order the scene used, and it is observable: a focused Monk dodges before Yog's shield is read, and a
 * supercharged DM-300 only matters once the pylon/fist gates have passed.
 *
 * The two guards that have side effects of their own (`yogShielded`, `fistGuarded` log and may redirect) are passed as thunks so they only run when
 * the earlier gates did not already decide the attack.
 */
export type AttackGate = 'monkFocus' | 'yogShielded' | 'fistGuarded' | 'pylonInert' | 'dm300Supercharged' | null;

export interface GateDefender {
	kind?: string | undefined;
	buffs: Readonly<Record<string, number | undefined>>;
	pylonActive?: boolean | undefined;
	dmSupercharged?: boolean | undefined;
}

export function attackGate(defender: GateDefender, checks: { yogShielded: () => boolean; fistGuarded: () => boolean }): AttackGate {
	//`Monk.defenseSkill()`: the first attack against a focused monk (and its Senior) always misses and spends the focus.
	if ((defender.kind === 'monk' || defender.kind === 'senior') && defender.buffs['focus']) return 'monkFocus';
	//`YogDzewa.isInvulnerable()` while any fist lives; `YogFist` proximity guard.
	if (defender.kind === 'yog' && checks.yogShielded()) return 'yogShielded';
	if (defender.kind === 'yogFist' && checks.fistGuarded()) return 'fistGuarded';
	//`Pylon.isInvulnerable()`: a neutral pylon cannot be damaged until the DM-300 gate activates it.
	if (defender.kind === 'pylon' && !defender.pylonActive) return 'pylonInert';
	//`DM300.isInvulnerable()`: a supercharged boss ignores every incoming effect until an active pylon is destroyed.
	if (defender.kind === 'dm300' && defender.dmSupercharged) return 'dm300Supercharged';
	return null;
}

/**
 * `Mob.surprisedBy(enemy)` (tag `v3.3.8`) from the attacker's side: only the hero surprises, only when `Hero.canSurpriseAttack()` holds, and the target
 * must be asleep, not have seen the hero on its last turn (never true of the hero itself), or the attacker must be invisible. Invisibility is read
 * here BEFORE `Invisibility.dispel()`, which Java runs only after the whole attack returns.
 */
export function isSurpriseAttack(a: {
	attackerIsHero: boolean; canSurprise: boolean; defenderSleeping: boolean; defenderIsHero: boolean; defenderSeesHero: boolean; attackerInvisible: boolean;
}): boolean {
	return a.attackerIsHero && a.canSurprise && (a.defenderSleeping || (!a.defenderIsHero && !a.defenderSeesHero) || a.attackerInvisible);
}

/**
 * The attacks that always connect, riding the surprise channel (`INFINITE_ACCURACY` inside `rollHit`): a `Crossbow.ChargedShot` throw, a spinning flail,
 * a weapon ability's guaranteed hit, a crossbow melee swing with an armed shot (`Crossbow.proc`), and an attack on an illuminated mob by an attacker
 * `Mob.defenseSkill()` zeroes its defense against (GuidingLight's own guaranteed hit).
 */
export function isForcedHit(a: {
	chargedShotThrow: boolean; heroSpinning: boolean; abilityForceHit: boolean; crossbowMeleeWithShot: boolean; illuminatedGuaranteed: boolean;
}): boolean {
	return a.chargedShotThrow || a.heroSpinning || a.abilityForceHit || a.crossbowMeleeWithShot || a.illuminatedGuaranteed;
}

/** `Dagger`/`Dirk`/`AssassinsBlade` surprise passive (`damageRoll`, tag `v3.3.8`): a surprised enemy is rolled from `min + round(diff x fraction)` to max. */
const DAGGER_SURPRISE_FRACTION: Readonly<Record<string, number>> = { dagger: 0.75, dirk: 0.67, assassinsblade: 0.5 };

/** The fraction for a melee surprise swing with one of the three daggers (0 for anything else, and for thrown attacks - those roll missile damage). */
export function daggerSurpriseFraction(a: { attackerIsHero: boolean; melee: boolean; surprise: boolean; weaponKey: string }): number {
	return a.attackerIsHero && a.melee && a.surprise ? DAGGER_SURPRISE_FRACTION[a.weaponKey] ?? 0 : 0;
}

/** The narrowed `[min, max]` the framework's hero roll uses for one surprised dagger swing. */
export function daggerSurpriseRange(damage: readonly [number, number], fraction: number): [number, number] {
	const [lo, hi] = damage;
	return [lo + Math.round((hi - lo) * fraction), hi];
}

/**
 * `Char.attack()`'s PowerOfMany ally multiplier (tag `v3.3.8`): a powered ally deals 1.25x melee damage, or `1.3 + 0.05 x BEAMING_RAY` when its
 * `BeamingRayBoost` names this victim; both fold into the roll multiplier so they land before the armor subtraction.
 */
export function powerAllyAttackFactor(a: { poweredAlly: boolean; beamingMarkOnVictim: boolean; beamingFactor: number; powerFactor: number }): number {
	return a.poweredAlly ? (a.beamingMarkOnVictim ? a.beamingFactor : a.powerFactor) : 1;
}

/** What `Char.attack()`'s last step reads to decide a hero execute: the Combined Lethality tracker half and the Assassin's Preparation KO half
 * (`Char.java` 524-561, tag `v3.3.8`). Plain numbers only, so the command can be cloned into MWG's journal. */
export interface ExecuteInputs {
	trackerTurns: number;
	storedWeapon: string | null | undefined;
	swingWeapon: string | null | undefined;
	isHeroMelee: boolean;
	targetIsAlly: boolean;
	bossOrMiniboss: boolean;
	combinedLethalityPoints: number;
	prepLevel: number | undefined;
	enhancedLethalityRank: number;
	predictedHp: number;
	maxHp: number;
}

/** `gate`: the Combined Lethality tracker was tested (so it detaches whether or not it fired); `combined` / `assassin`: either half executes the target. */
export interface ExecuteDecision { gate: boolean; combined: boolean; assassin: boolean }

export function executeDecision(i: ExecuteInputs): ExecuteDecision {
	const cl = combinedLethalityTest({
		trackerTurns: i.trackerTurns,
		storedWeapon: i.storedWeapon,
		swingWeapon: i.swingWeapon,
		isHeroMelee: i.isHeroMelee,
		targetIsAlly: i.targetIsAlly,
		targetIsBossOrMiniboss: i.bossOrMiniboss,
		talentPoints: i.combinedLethalityPoints,
		predictedHp: i.predictedHp,
		targetMaxHp: i.maxHp,
	});
	const assassin = i.prepLevel !== undefined && i.predictedHp > 0
		&& preparationCanKo(i.predictedHp, i.maxHp, i.prepLevel, i.enhancedLethalityRank, i.bossOrMiniboss);
	return { gate: cl.tests, combined: cl.executes, assassin };
}

/** Both pre-roll flags `Char.attack()` derives before the hit roll, in one plain-data decision: whether the swing is a surprise attack and whether it always connects. */
export interface AttackFlagInputs {
	surprise: Parameters<typeof isSurpriseAttack>[0];
	forced: Parameters<typeof isForcedHit>[0];
}
export interface AttackFlags { surprise: boolean; forced: boolean }

export function attackFlags(i: AttackFlagInputs): AttackFlags {
	return { surprise: isSurpriseAttack(i.surprise), forced: isForcedHit(i.forced) };
}

