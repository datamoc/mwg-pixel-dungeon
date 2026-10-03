import type { Creature } from '../../combat';
import type { SaveShape } from './shared';

const HERO_DISGUISE_CLASSES = ['warrior', 'mage', 'rogue', 'huntress', 'duelist', 'cleric'] as const;

/** Java persists `HeroDisguise` with its selected class and remaining buff duration. */
export function heroDisguiseSaveState(hero: Creature): Pick<SaveShape, 'heroDisguiseClass'> {
	return {
		heroDisguiseClass: hero.buffs['heroDisguise'] !== undefined ? hero.heroDisguiseClass ?? null : null,
	};
}

/** Older saves have no class field; keep only a known disguise while its duration buff is live. */
export function restoreHeroDisguise(hero: Creature, saved: Pick<SaveShape, 'heroDisguiseClass'>): void {
	const disguiseClass = saved.heroDisguiseClass;
	if (hero.buffs['heroDisguise'] !== undefined && disguiseClass != null && HERO_DISGUISE_CLASSES.includes(disguiseClass)) {
		hero.heroDisguiseClass = disguiseClass;
	} else {
		delete hero.heroDisguiseClass;
	}
}
