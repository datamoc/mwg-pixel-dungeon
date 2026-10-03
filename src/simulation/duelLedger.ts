/**
 * `Hero.damage()`'s `DuelParticipant.addDamage(effectiveDamage)` amount (tag `v3.3.8`): what a hit cost the hero's HP-plus-shield pool, `preHP - postHP` with
 * overkill included. `shieldBefore - shieldAfter` is what the pools soaked, `hpLoss` what reached HP. Only a positive loss feeds the ledger.
 */
export function duelPoolLoss(shieldBefore: number, shieldAfter: number, hpLoss: number): number {
	return Math.max(0, shieldBefore - shieldAfter + hpLoss);
}
