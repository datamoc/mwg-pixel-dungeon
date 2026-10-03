/** The rank limit each Java TalentButton reads from `Talent.maxPoints()`. */
export interface ShuffleTalent {
	readonly maxRank: number;
}

/**
 * `TalentsPane.TalentTierPane` (`ui/TalentsPane.java`, tag `v3.3.8`) repeatedly
 * chooses from the full tier button list, including maxed talents, until each open
 * point is spent. The picker is injected so this rule can be checked deterministically.
 */
export function distributeRandomTalentPoints<T extends ShuffleTalent>(
	talents: readonly T[],
	pointsAvailable: number,
	rankOf: (talent: T) => number,
	choose: (talents: readonly T[]) => T | null,
	upgrade: (talent: T) => boolean,
	onlyOne: boolean,
): number {
	let remaining = Math.max(0, Math.floor(pointsAvailable));
	let spent = 0;
	while (remaining > 0) {
		// Unlike Java's unguarded while-loop, stop safely if inconsistent saved talent data
		// leaves open points but every button is already maxed (a state the live tier tables avoid).
		if (!talents.some((talent) => rankOf(talent) < talent.maxRank)) break;
		const talent = choose(talents);
		if (!talent) break;
		if (rankOf(talent) >= talent.maxRank) continue;
		if (!upgrade(talent)) break;
		remaining--;
		spent++;
		if (onlyOne) break;
	}
	return spent;
}
