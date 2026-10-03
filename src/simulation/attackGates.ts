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
