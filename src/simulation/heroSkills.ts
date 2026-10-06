/**
 * The closed-form tails of `Hero.attackSkill()`, `Hero.defenseSkill()` and `Hero.attackDelay()` (tag `v3.3.8`), computed in
 * Java's float32 steps so the shared scene code and the Java-vs-port parity stage (`tools/parityGearTrace.ts`, kinds
 * `herodef`/`herowep`, ROADMAP R013) read one definition. Pure: every buff, ring and talent term is an input.
 */
const fround = Math.fround;

/** Java's `Math.round(float)`: `floor(x + 0.5)` (negative halves round toward positive infinity). */
export const javaRound = (value: number): number => Math.floor(value + 0.5);

/**
 * `Hero.attackSkill()`'s final line: `Math.max(1, Math.round(attackSkill * accuracy * wep.accuracyFactor(...)))`. `skill` is the
 * hero's `attackSkill` (times any ring/talent `accuracy` already folded in), `accFactor` the weapon's `ACC` (and any other
 * factor), `encumbrance` the `STRReq() - STR()` shortfall: `Weapon.accuracyFactor()` is `(float)(ACC / Math.pow(1.5, enc))`.
 */
export function scaledAttackSkill(skill: number, accFactor: number, encumbrance: number): number {
	const factor = fround(fround(accFactor) / Math.pow(1.5, Math.max(0, encumbrance)));
	return Math.max(1, javaRound(fround(skill * factor)));
}

export interface HeroDefenseInput {
	/** `defenseSkill` field after the ring multiplier, Liquid Agility, stance (x3) and paralysis (/2) - everything before the armor. */
	evasion: number;
	/** `Armor.STRReq() - Hero.STR()` (may be negative: no penalty). */
	armorEncumbrance: number;
	/** `Momentum.evasionBonus()` (0 outside a freerun). */
	momentumBonus?: number;
	/** `Armor.Augment.evasionFactor(buffedLvl())`: `round((2 + level) * 2)` for EVASION, `-` that for DEFENSE, else 0. */
	augmentTerm?: number;
}

/** `Armor.evasionFactor()` then `Hero.defenseSkill()`'s `Math.max(1, Math.round(evasion))`. */
export function heroDefenseSkill(input: HeroDefenseInput): number {
	let evasion = fround(input.evasion);
	if (input.armorEncumbrance > 0) evasion = fround(evasion / Math.pow(1.5, input.armorEncumbrance));
	evasion = fround(evasion + (input.momentumBonus ?? 0));
	evasion = fround(evasion + (input.augmentTerm ?? 0));
	return Math.max(1, javaRound(evasion));
}

/** `Armor.Augment.evasionFactor(level)` (`Math.round((2 + level) * evasionFactor)`, EVASION 2, DEFENSE -2). */
export function armorAugmentEvasionTerm(augment: 'evasion' | 'defense' | 'none' | null | undefined, level: number): number {
	const factor = augment === 'evasion' ? 2 : augment === 'defense' ? -2 : 0;
	return javaRound(fround((2 + level) * factor));
}

export interface HeroAttackDelayInput {
	/** `Weapon.DLY`. */
	dly: number;
	augment?: 'speed' | 'damage' | 'none' | null;
	/** `Weapon.STRReq() - Hero.STR()` (positive = under-strength: `delay *= 1.2^enc`). */
	encumbrance: number;
	/** `RingOfFuror.attackSpeedMultiplier()`. */
	furor?: number;
	/** `Scimitar.SwordDance` adds 0.6 to the speed multiplier. */
	swordDance?: boolean;
}

/** `Hero.attackDelay()` for a weapon: `Weapon.delayFactor()` = `baseDelay() * (1 / speedMultiplier())`, `Augment.delayFactor` SPEED 2/3, DAMAGE 5/3. */
export function heroAttackDelay(input: HeroAttackDelayInput): number {
	const augmentFactor = input.augment === 'speed' ? fround(2 / 3) : input.augment === 'damage' ? fround(5 / 3) : 1;
	let delay = fround(fround(input.dly) * augmentFactor);
	if (input.encumbrance > 0) delay = fround(delay * Math.pow(1.2, input.encumbrance));
	const speed = fround(fround(input.furor ?? 1) + (input.swordDance ? fround(0.6) : 0));
	return fround(delay * fround(1 / speed));
}
