import { capitalize, has, t } from '../i18n';
import { getCurse } from './itemCurses';
import { regrowthChargeLimit, wandDamageRange, type WandType } from './wands';

/**
 * The `Item.info()` paragraphs (tag `v3.3.8`) that sit below the description for gear, wands, rings and artifacts:
 * `Weapon.info()`/`Armor.info()`'s enchantment/glyph and curse lines, `Wand.info()`'s `statsDesc()`, `Ring.info()`'s
 * `statsInfo()` (all twelve rings, `RingOfForce` with its Duelist ability), `Artifact.info()`'s curse lines, `MagesStaff.info()`
 * and `SpiritBow.info()`. Pure functions of an explicit view of the item and the hero so the cell chooser, the inventory
 * window and the headless pin share them. Every returned paragraph carries its leading blank line, '' when absent.
 */
export type GearKind = 'weapon' | 'armor';

/** `Java's` `DecimalFormat("#.##")`: at most two decimals, no trailing zeros. */
const decimal = (value: number): string => String(Number(value.toFixed(2)));

/** `Enchantment.name()` / `Glyph.name()` with no item word: `curse()` picks the curse wording, as Java does. */
function affixName(kind: GearKind, id: string): string {
	const curse = getCurse(id) !== undefined;
	if (kind === 'weapon') return curse ? t(`items.weapon.curses.${id}.name`, { '0': t('items.item.curse') }) : t(`items.weapon.enchantments.${id}.name`, { '0': t('items.weapon.weapon$enchantment.enchant') });
	return curse ? t(`items.armor.curses.${id}.name`, { '0': t('items.item.curse') }) : t(`items.armor.glyphs.${id}.name`, { '0': t('items.armor.armor$glyph.glyph') });
}
function affixDesc(kind: GearKind, id: string): string | undefined {
	const curse = getCurse(id) !== undefined;
	const key = kind === 'weapon' ? `items.weapon.${curse ? 'curses' : 'enchantments'}.${id}.desc` : `items.armor.${curse ? 'curses' : 'glyphs'}.${id}.desc`;
	return has(key) ? t(key) : undefined;
}

export interface GearAffixView { affix?: string | null; hardened?: boolean; cursed?: boolean; cursedKnown?: boolean; identified?: boolean }

/** `Weapon.info()` / `Armor.info()`: `enchanted` / `inscribed` with the affix's `desc()` (hidden while an unknown curse),
 * `enchant_hardened`, or `hardened_no_enchant` / `hardened_no_glyph` when only the hardening is left. */
export function gearAffixParagraph(kind: GearKind, item: GearAffixView): string {
	const affix = item.affix ?? null;
	const visible = affix !== null && (item.cursedKnown === true || getCurse(affix) === undefined);
	if (visible) {
		const sentence = capitalize(t(kind === 'weapon' ? 'items.weapon.weapon.enchanted' : 'items.armor.armor.inscribed', { '0': affixName(kind, affix!) }));
		const hardened = item.hardened ? ` ${t(kind === 'weapon' ? 'items.weapon.weapon.enchant_hardened' : 'items.armor.armor.glyph_hardened')}` : '';
		const desc = affixDesc(kind, affix!);
		return `\n\n${sentence}${hardened}${desc ? ` ${desc}` : ''}`;
	}
	if (item.hardened) return `\n\n${t(kind === 'weapon' ? 'items.weapon.weapon.hardened_no_enchant' : 'items.armor.armor.hardened_no_glyph')}`;
	return '';
}

/** The curse lines shared by weapon and armor: `cursed_worn` for a worn cursed piece, `cursed` once known, and for an
 * unidentified piece with known curse state `weak_cursed` (a curse affix) or `not_cursed`. */
export function gearCurseParagraph(kind: GearKind, item: GearAffixView, worn = false): string {
	const prefix = kind === 'weapon' ? 'items.weapon.weapon' : 'items.armor.armor';
	if (item.cursed && worn) return `\n\n${t(`${prefix}.cursed_worn`)}`;
	if (item.cursedKnown && item.cursed) return `\n\n${t(`${prefix}.cursed`)}`;
	if (!item.identified && item.cursedKnown) return `\n\n${t(`${prefix}.${item.affix && getCurse(item.affix) ? 'weak_cursed' : 'not_cursed'}`)}`;
	return '';
}

/** `Artifact.info()`: a known curse on a carried (unworn) artifact, or an unidentified artifact known to be clean. */
export function artifactCurseParagraph(item: { cursed?: boolean; cursedKnown?: boolean; identified?: boolean }, worn = false): string {
	if (worn) return '';
	if (item.cursed && item.cursedKnown) return `\n\n${t('items.artifacts.artifact.curse_known')}`;
	if (!item.identified && item.cursedKnown) return `\n\n${t('items.artifacts.artifact.not_cursed')}`;
	return '';
}

export interface WandView {
	type: WandType; level: number; known: boolean; heroMaxHp: number;
	/** Regrowth's `degradation` sentence: the hero's level and this wand's `totChrgUsed`. Left out, the sentence is omitted. */
	heroLevel?: number; chargesUsed?: number;
}

/**
 * `Wand.statsDesc()` per class (v3.3.8): the damage wands print `min()`/`max()` at the wand's level (level 0 while it is
 * unidentified), Fireblast adds the charges a cast consumes, Corrosion/Warding their level-scaled number, Transfusion its self
 * damage, heal and shield. A wand the hero is not holding has `curCharges` at its initial two, so `chargesPerCast()` reads 1 -
 * the port keeps no per-wand charge count for a carried wand. Regrowth's `degradation` sentence (identified wands only) is
 * `chargeLimit(heroLvl, level()) - totChrgUsed`, floored at 0, appended when under 10000: a carried wand has never been zapped
 * here (zapping first wields it, which moves it out of the bag), so its `totChrgUsed` is the caller's `chargesUsed` (0), and
 * the wielded staff's wand passes the scene's running total.
 */
export function wandStatsDesc(view: WandView): string {
	const level = view.known ? Math.max(0, view.level) : 0;
	const key = `items.wands.wandof${view.type.toLowerCase()}.stats_desc`;
	const damage = (type: WandType): [number, number] => wandDamageRange(type, level);
	switch (view.type) {
		case 'fireblast': { const charges = 1; return t(key, { '0': charges, '1': (1 + level) * charges, '2': 2 + 2 * level }); }
		case 'corrosion': return t(key, { '0': 2 + level });
		case 'warding': return t(key, { '0': 2 + level });
		case 'regrowth': {
			const base = t(key, { '0': 1 });
			if (!view.known || view.heroLevel === undefined) return base;
			const left = regrowthChargeLimit(view.heroLevel, view.level) - (view.chargesUsed ?? 0);
			return left < 10000 ? `${base} ${t('items.wands.wandofregrowth.degradation', { '0': Math.max(left, 0) })}` : base;
		}
		case 'corruption': return t(key);
		case 'transfusion': {
			const self = Math.round(view.heroMaxHp * 0.05);
			const [min, max] = damage('transfusion');
			return t(key, { '0': self, '1': self + 3 * level, '2': 5 + level, '3': min, '4': max });
		}
		default: { const [min, max] = damage(view.type); return t(key, { '0': min, '1': max }); }
	}
}

/** `Wand.info()` below the description: `statsDesc()`, the cursed lines and the Battlemage line (`bmage_desc`). */
export function wandInfoTail(view: WandView, item: { cursed?: boolean; cursedKnown?: boolean; identified?: boolean }, battlemage: boolean): string {
	let tail = `\n\n${wandStatsDesc(view)}`;
	if (item.cursed && item.cursedKnown) tail += `\n\n${t('items.wands.wand.cursed')}`;
	else if (!item.identified && item.cursedKnown) tail += `\n\n${t('items.wands.wand.not_cursed')}`;
	if (battlemage) tail += `\n\n${t(`items.wands.wandof${view.type.toLowerCase()}.bmage_desc`)}`;
	return tail;
}

/** `MagesStaff.info()`: `has_wand` with the imbued wand's name, then its `statsDesc()` (or `cursed_wand` for a known curse), and the Battlemage line. */
export function magesStaffInfoTail(view: WandView, wandName: string, cursedKnownCurse: boolean, battlemage: boolean): string {
	let tail = `\n\n${t('items.weapon.melee.magesstaff.has_wand', { '0': wandName })} ${cursedKnownCurse ? t('items.weapon.melee.magesstaff.cursed_wand') : wandStatsDesc(view)}`;
	if (battlemage) tail += `\n\n${t(`items.wands.wandof${view.type.toLowerCase()}.bmage_desc`)}`;
	return tail;
}

// --- Rings ---------------------------------------------------------------------------------------------------------

/** `Ring.soloBonus()` for a ring that is not worn: `level + 1`, or `min(0, level - 2)` while cursed. */
export function ringSoloBonus(level: number, cursed: boolean): number {
	return cursed ? Math.min(0, level - 2) : level + 1;
}

/** The formula behind each ring's `statsInfo()`: percent = `100 * (base^bonus - 1)` ('gain') or `100 * (1 - base^bonus)` ('loss'), with the
 * typical (unidentified) percent printed as `typical`. Might and Sharpshooting print the bonus level too (see `ringStatsInfo`). */
const RING_STATS: Readonly<Record<string, { base: number; form: 'gain' | 'loss'; typical: number; double?: boolean }>> = {
	accuracy: { base: 1.3, form: 'gain', typical: 30 },
	arcana: { base: 1.175, form: 'gain', typical: 17.5 },
	elements: { base: 0.825, form: 'loss', typical: 17.5 },
	energy: { base: 1.175, form: 'gain', typical: 17.5 },
	evasion: { base: 1.125, form: 'gain', typical: 12.5 },
	furor: { base: 1.09051, form: 'gain', typical: 9.051 },
	haste: { base: 1.175, form: 'gain', typical: 17.5 },
	might: { base: 1.035, form: 'gain', typical: 3.5, double: true },
	sharpshooting: { base: 1.2, form: 'gain', typical: 20, double: true },
	tenacity: { base: 0.85, form: 'loss', typical: 15 },
	wealth: { base: 1.2, form: 'gain', typical: 20 },
};

/** `RingOfForce.tier(str)`: the weapon tier the ring's unarmed damage scales like; each strength point past 18 counts half. */
export function ringOfForceTier(str: number): number {
	let tier = Math.max(1, (str - 8) / 2);
	if (tier > 5) tier = 5 + (tier - 5) / 2;
	return tier;
}
const forceMin = (level: number, tier: number): number => { if (level <= 0) tier = 1; return Math.max(0, Math.round(tier + level)); };
const forceMax = (level: number, tier: number): number => { if (level <= 0) tier = 1; return Math.max(0, Math.round(5 * (tier + 1) + level * (tier + 1))); };

export interface RingView {
	suffix: string; level: number; cursed: boolean; identified: boolean;
	/** `Talent.ENHANCED_RINGS`' +1 `buffedLvl()` while it runs; `soloBuffedBonus()` reads it, `soloBonus()` does not. */
	buffedBoost?: number;
	/**
	 * The OTHER worn ring of this ring's class, set only when this ring is itself worn: `Ring.combinedBonus()`/`combinedBuffedBonus()`
	 * add the two slots' solo bonuses, and `statsInfo()` prints `combined_stats` when that differs from this ring's own (R131).
	 */
	partner?: { level: number; cursed: boolean } | null;
}

/**
 * `Ring.statsInfo()` of a ring whose type is known (v3.3.8): the identified `stats` sentence from the ring's solo bonus, or the
 * `typical_stats` one. Might and Sharpshooting also print the bonus level; Force prints its unarmed `min`-`max` damage at the hero's
 * strength and the damage added with a weapon. A worn ring with a same-class partner in the other slot appends `combined_stats`
 * (`soloBuffedBonus() != combinedBuffedBonus(hero)`). The Might line's combined strength is `getBonus()` = the summed solo bonuses
 * (Java's MagicImmune zero and spirit-form fallback are not reflected in this window text).
 */
export function ringStatsInfo(view: RingView, heroStr: number): string {
	const base = `items.rings.ringof${view.suffix}`;
	const boost = view.buffedBoost ?? 0;
	const solo = ringSoloBonus(view.level, view.cursed);
	const soloBuffed = ringSoloBonus(view.level + boost, view.cursed);
	const partnerSolo = view.partner ? ringSoloBonus(view.partner.level, view.partner.cursed) : 0;
	const partnerBuffed = view.partner ? ringSoloBonus(view.partner.level + boost, view.partner.cursed) : 0;
	const combined = solo + partnerSolo;
	const combinedBuffed = soloBuffed + partnerBuffed;
	const showCombined = view.identified && view.partner != null && soloBuffed !== combinedBuffed;
	if (view.suffix === 'force') {
		const tier = ringOfForceTier(heroStr);
		if (!view.identified) return t(`${base}.typical_stats`, { '0': forceMin(1, tier), '1': forceMax(1, tier), '2': 1 });
		let info = t(`${base}.stats`, { '0': forceMin(soloBuffed, tier), '1': forceMax(soloBuffed, tier), '2': soloBuffed });
		if (showCombined) info += `\n\n${t(`${base}.combined_stats`, { '0': forceMin(combinedBuffed, tier), '1': forceMax(combinedBuffed, tier), '2': combinedBuffed })}`;
		return info;
	}
	const spec = RING_STATS[view.suffix];
	if (!spec) return '';
	//Java passes float literals (`1.3f`, `0.825f`, ...) to `Math.pow` widened to double, except Might (`1.035`) and Sharpshooting (`1.2`).
	const powBase = spec.double ? spec.base : Math.fround(spec.base);
	const percent = (bonus: number): string => decimal(spec.form === 'gain' ? 100 * (Math.pow(powBase, bonus) - 1) : 100 * (1 - Math.pow(powBase, bonus)));
	if (!view.identified) {
		return view.suffix === 'might' || view.suffix === 'sharpshooting'
			? t(`${base}.typical_stats`, { '0': 1, '1': decimal(spec.typical) }) : t(`${base}.typical_stats`, { '0': decimal(spec.typical) });
	}
	//Per ring: what `stats` / `combined_stats` print (Java mixes the buffed and unbuffed bonus per ring - Might: `soloBonus()` and the
	//buffed percent; Sharpshooting: the buffed level and the UNbuffed durability percent).
	let stats: string;
	let combinedStats: string;
	if (view.suffix === 'might') {
		stats = t(`${base}.stats`, { '0': solo, '1': percent(soloBuffed) });
		combinedStats = t(`${base}.combined_stats`, { '0': combined, '1': percent(combinedBuffed) });
	} else if (view.suffix === 'sharpshooting') {
		stats = t(`${base}.stats`, { '0': soloBuffed, '1': percent(solo) });
		combinedStats = t(`${base}.combined_stats`, { '0': combinedBuffed, '1': percent(combined) });
	} else {
		stats = t(`${base}.stats`, { '0': percent(soloBuffed) });
		combinedStats = t(`${base}.combined_stats`, { '0': percent(combinedBuffed) });
	}
	return showCombined ? `${stats}\n\n${combinedStats}` : stats;
}

/** `RingOfForce.info()`'s Duelist paragraph (`ability_desc` / `typical_ability_desc`): the brawler's-stance damage, shown for an
 * identified ring (or a worn one). Level 0 for an unidentified ring. */
export function ringOfForceAbilityParagraph(view: RingView, heroStr: number, heroClass: string, worn: boolean): string {
	if (heroClass !== 'duelist' || !(view.identified || worn)) return '';
	const level = view.identified ? ringSoloBonus(view.level, view.cursed) : 0;
	const tier = ringOfForceTier(heroStr);
	const boost = Math.round(3 + tier + level * ((4 + 2 * tier) / 8));
	return `\n\n${t(`items.rings.ringofforce.${view.identified ? 'ability_desc' : 'typical_ability_desc'}`, { '0': forceMin(level, tier) + boost, '1': forceMax(level, tier) + boost })}`;
}

// --- Spirit bow -----------------------------------------------------------------------------------------------------

export interface SpiritBowView { heroLevel: number; sharpshooting: number; curseInfusionBonus: boolean; augment: 'speed' | 'damage' | 'none' | null | undefined; heroStr: number }

/** `SpiritBow.min()` / `max()` (v3.3.8): `1 + lvl/5 + RingOfSharpshooting` and `6 + lvl/2.5 + 2 x that ring bonus`, with the curse infusion's `1 + lvl/30` / `1 + lvl/15` extra. */
export function spiritBowRange(view: Pick<SpiritBowView, 'heroLevel' | 'sharpshooting' | 'curseInfusionBonus'>): [number, number] {
	const lvl = view.heroLevel;
	const min = 1 + Math.floor(lvl / 5) + view.sharpshooting + (view.curseInfusionBonus ? 1 + Math.floor(lvl / 30) : 0);
	const max = 6 + Math.trunc(lvl / 2.5) + 2 * view.sharpshooting + (view.curseInfusionBonus ? 1 + Math.floor(lvl / 15) : 0);
	return [Math.max(0, min), Math.max(0, max)];
}

/** `SpiritBow.info()` below the description: the `stats` sentence with `too_heavy` / `excess_str`, the augment line and the closing `distance` paragraph. */
export function spiritBowInfoTail(view: SpiritBowView): string {
	const [min, max] = spiritBowRange(view);
	const factor = view.augment === 'speed' ? 0.7 : view.augment === 'damage' ? 1.5 : 1;
	const req = 10; //STRReq(1, 0): tier 1, level 0
	let tail = `\n\n${t('items.weapon.spiritbow.stats', { '0': Math.round(min * factor), '1': Math.round(max * factor), '2': req })}`;
	if (req > view.heroStr) tail += ` ${t('items.weapon.weapon.too_heavy')}`;
	else if (view.heroStr > req) tail += ` ${t('items.weapon.weapon.excess_str', { '0': view.heroStr - req })}`;
	if (view.augment === 'speed') tail += `\n\n${t('items.weapon.weapon.faster')}`;
	else if (view.augment === 'damage') tail += `\n\n${t('items.weapon.weapon.stronger')}`;
	tail += `\n\n${t('items.weapon.missiles.missileweapon.distance')}`;
	return tail;
}
