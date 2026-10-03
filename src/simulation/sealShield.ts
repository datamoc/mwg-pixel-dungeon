/**
 * The Warrior's `BrokenSeal.WarriorShield` (`items/BrokenSeal.java`, `actors/Char.damage()`, tag `v3.3.8`;
 * identical in `4.0.0-beta` and `v4.0.0`) as pure functions. The shield is not a regenerating pool: it
 * ACTIVATES in one go when the hero is hit down to half HP, then cools down for 150 turns and is dropped
 * once the hero has seen no enemy for five turns. The scene keeps the state and the shield pool itself.
 */

export const SEAL_COOLDOWN_START = 150;

/**
 * The status-pane face of `WarriorShield` (`BrokenSeal.java` 263-315, tag `v3.3.8`): `icon()` shows `SEAL_SHIELD` only while cooling down,
 * shielding or on a negative cooldown; `tintIcon()` dims a cooling-down icon with no shield (brightness 0.3); `iconFadePercent()` drains with
 * the shield used up, else with the cooldown; `iconTextDisplay()` is the shield left, else the cooldown. Pure, so the pane and the buff info
 * window read one answer.
 */
export interface SealIconState {
	cooldown: number;
	shielding: number;
	initialShield: number;
}

export function sealIconVisible(s: SealIconState): boolean {
	return s.cooldown > 0 || s.shielding > 0 || s.cooldown < 0;
}

/** `tintIcon()`: 'dim' while cooling down with the shield gone, 'invert' on a negative cooldown, else untouched. */
export function sealIconTint(s: SealIconState): 'dim' | 'invert' | 'none' {
	if (s.cooldown > 0 && s.shielding === 0) return 'dim';
	if (s.cooldown < 0) return 'invert';
	return 'none';
}

export function sealIconFade(s: SealIconState): number {
	const gate = (v: number) => Math.min(1, Math.max(0, v));
	if (s.shielding > 0) return gate(1 - s.shielding / Math.max(1, s.initialShield));
	if (s.cooldown > 0) return gate(s.cooldown / SEAL_COOLDOWN_START);
	if (s.cooldown < 0) return gate((SEAL_COOLDOWN_START + s.cooldown) / SEAL_COOLDOWN_START);
	return 0;
}

export function sealIconText(s: SealIconState): string {
	if (s.shielding > 0) return String(Math.trunc(s.shielding));
	if (s.cooldown > 0 || s.cooldown < 0) return String(s.cooldown);
	return '';
}

/** `desc()`: which of the three messages applies, with its arguments (`{0}` shield, `{1}` cooldown; the others take the cooldown as `{0}`). */
export function sealDescription(s: SealIconState): { key: 'desc_active' | 'desc_negative_cooldown' | 'desc_cooldown'; args: Record<string, number> } {
	if (s.shielding > 0) return { key: 'desc_active', args: { 0: Math.trunc(s.shielding), 1: s.cooldown } };
	if (s.cooldown < 0) return { key: 'desc_negative_cooldown', args: { 0: s.cooldown } };
	return { key: 'desc_cooldown', args: { 0: s.cooldown } };
}

export interface SealState {
	cooldown: number;
	turnsSinceEnemies: number;
	initialShield: number;
}

/** `BrokenSeal.maxShield(armTier, armLvl)` (`BrokenSeal.java`, tag `v3.3.8`): a worn Warrior seal
 * grants 3 + 2 x armor tier + Iron Will; another class that gained Iron Will through Metamorphosis
 * gets only the talent points as its shield cap, with no armor seal required. Armor level is unused. */
export function sealMaxShield(armorTier: number, ironWillRank: number, warriorSeal = true): number {
	return warriorSeal ? 3 + 2 * armorTier + ironWillRank : Math.max(0, Math.trunc(ironWillRank));
}

/**
 * `Char.damage()`'s trigger: a real (non-Hunger) hit, while HP is already half or below or the hit brings it to half
 * or below counting the shield already up, and the seal is off cooldown.
 */
export function sealShouldActivate(args: { damage: number; hp: number; maxHp: number; shielding: number; coolingDown: boolean }): boolean {
	const half = Math.trunc(args.maxHp / 2);
	return args.damage > 0 && !args.coolingDown && (args.hp <= half || args.hp + args.shielding - args.damage <= half);
}

/** `activate()`: the fresh shield amount is added by the caller; the cooldown is set and the idle counter reset. */
export function sealActivate(state: SealState, maxShield: number): SealState {
	return { cooldown: Math.max(0, state.cooldown + SEAL_COOLDOWN_START), turnsSinceEnemies: 0, initialShield: maxShield };
}

/**
 * `act()` for one turn. Cooldown ticks down while regeneration is on. With shield up: no visible enemy and no Combo
 * for five turns drops the whole shield and refunds up to half the remaining cooldown in proportion to what was left
 * (`int` cast); any enemy in view resets the count. The idle count grows by `decayFactor` (Java's
 * `HoldFast.buffDecayFactor`, default 1) instead of a flat 1.
 */
export function sealTick(state: SealState, args: { regenOn: boolean; shielding: number; enemiesVisible: boolean; comboActive: boolean; decayFactor?: number }): { state: SealState; dropShield: boolean } {
	let { cooldown, turnsSinceEnemies } = state;
	const { initialShield } = state;
	if (cooldown > 0 && args.regenOn) cooldown--;
	let dropShield = false;
	if (args.shielding > 0) {
		if (!args.enemiesVisible && !args.comboActive) {
			turnsSinceEnemies += args.decayFactor ?? 1; //`HoldFast.buffDecayFactor(target)`: 0.5/0.25/0 holding the wait cell
			if (turnsSinceEnemies >= 5) {
				if (cooldown > 0) {
					const percentLeft = args.shielding / initialShield;
					cooldown = Math.max(0, Math.trunc(cooldown - SEAL_COOLDOWN_START * (percentLeft / 2)));
				}
				dropShield = true;
			}
		} else {
			turnsSinceEnemies = 0;
		}
	}
	return { state: { cooldown, turnsSinceEnemies, initialShield }, dropShield };
}

/** `reduceCooldown(percentage)` (Lethal Defense): `cooldown -= round(150 x percentage)`, never below -150. */
export function sealReduceCooldown(cooldown: number, percentage: number): number {
	return Math.max(cooldown - Math.round(SEAL_COOLDOWN_START * percentage), -SEAL_COOLDOWN_START);
}
