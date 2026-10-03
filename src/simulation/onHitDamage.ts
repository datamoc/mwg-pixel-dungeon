import { doomDamage, electricDamageHalved, type BuffState } from './buffs';

/**
 * The two flat on-hit damage rules left in `Char.attack()`'s tail (tag `v3.3.8`): a Mirror Image's own landed hit deals the Holy Weapon bonus (`MirrorImage.attackProc()`, Doom-scaled on
 * the victim), and a Shock Elemental's arc hits as `Shocking`, which every `Char.Property.ELECTRIC` holder takes halved (`Math.round`).
 */
export type OnHitDamageInputs =
	| { rule: 'mirrorHoly'; bonus: number; target: { buffs: BuffState; kind?: string; kingPhase?: number; allyKind?: string; isNPC?: boolean } }
	| { rule: 'shockArc'; arcDamage: number; target: { kind?: string; elementalType?: string; yogFistType?: string } };

export function onHitDamage(i: OnHitDamageInputs): number {
	if (i.rule === 'mirrorHoly') return doomDamage(i.bonus, i.target);
	return electricDamageHalved(i.target.kind, i.target.elementalType, i.target.yogFistType) ? Math.round(i.arcDamage / 2) : i.arcDamage;
}
