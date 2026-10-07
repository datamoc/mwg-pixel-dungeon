import { Actors } from 'mwg';
import { ITEM_KEYS, RING_KEYS, WAND_KEYS, has, t } from '../i18n';
import { wandTypeFromSource, type WandType } from './wands';
import { ARMOR_NAME_BY_CLASS, STARTING_WEAPON_CLASS, WEAPON_NAME_BY_CLASS, armorAugmentedRange, isClassArmorId, weaponCombat, type ArmorAugmentKind } from './catalog';
import { tippedDartNameKey, missileDamageRange, crossbowDartRange } from './missiles';
import { getCurse } from './itemCurses';
import { appearanceKindOf, potionRegularCounterpart, scrollRegularCounterpart } from './alchemy';
import { isTrinketId } from '../simulation/trinkets';
import { trinketInfoText } from './trinketInfo';
import { potionKindKnown } from './potionKnow';
import { armorSTRReq, missileSTRReq, weaponSTRReq } from './strReq';
import { TOME_SPELL_COST, type SubclassSpellId, type TalentSpellId, type TomeSpellId } from '../simulation/clericSpells';
import { tomeSpellKey } from './holyTome';
import { normalizePlantKindName, seedInfoBody } from './plantText';
import { FRUIT_NAME_KEYS, fruitDescBody } from './blandfruit';
import { MWL_CONSUMABLE_DESCRIPTION_KEYS, MWL_EQUIPMENT_DESCRIPTION_KEYS, MWL_MISSILE_BY_CLASS, MWL_MISSILE_DESCRIPTION_KEYS, MWL_MISSILE_NAME_KEYS } from '../mwlContent';

/**
 * `Item.desc()` for a bag id: the flavour text Java's item-info window prints as its body.
 *
 * Resolution order: the MWL tables' own `descriptionKey`s (authored per consumable, equipment and
 * missile row), then the SPD catalogue at the same class path as the name - the `ITEM_KEYS` name key
 * with its `.name` tail swapped for `.desc`, so a name and its description can never resolve to
 * different classes. Some artifact names are *level-indexed* (`name_1`/`name_2`): those are skipped
 * on purpose, since the matching `desc` keys do not exist.
 *
 * `sourceClass` is what the port's *heap* ids carry instead of a class of their own: a shop's
 * generated weapon is stored as `weaponReward` with `sourceClass: 'shortsword'`, and the MWL tables
 * (like Java's own `Messages.get(Weapon.class, ...)`) are keyed by the class. So it is tried first
 * when given, which is what lets a generated-gear heap show the gear's own description.
 *
 * `undefined` when nothing has one for the id (a picker's synthetic action id, say). Callers then
 * show no body rather than the key.
 *
 * `opts.known` answers Java's identity gate for the three families whose `desc()` branches
 * (`Potion.desc()`/`Scroll.desc()`/`Ring.desc()`, tag `v3.3.8`): `false` swaps the body for the
 * family's `unknown_desc` paragraph. Left undefined the real description resolves as before,
 * which is also what Java does outside those families - `Item.desc()` never branches.
 */
export function itemDescription(id: string, sourceClass?: string, opts: { warden?: boolean; potionAttrib?: string; level?: number; heroMaxHp?: number; known?: boolean } = {}): string | undefined {
	//`Potion.desc()`/`Scroll.desc()`/`Ring.desc()` (`Potion.java:387-390`, `Scroll.java:245-252`,
	//`Ring.java:172-179`, tag `v3.3.8`): unidentified, the whole body is the base class's
	//`unknown_desc`, so looking at a floor potion/scroll/ring shows the mystery paragraph rather
	//than nothing (the Look window used to blank its body here). Checked before the resolution
	//order below, since Java swaps the body outright instead of prefixing it.
	if (opts.known === false) {
		const unknownKey = unknownDescKey(id);
		if (unknownKey !== undefined) return has(unknownKey) ? t(unknownKey) : undefined;
	}
	//The HolyTome is not one of the 13 real artifacts (no `artifacts.mwl` row, so no
	//authored description key): its body is SPD's own tag-`v3.3.8`
	//`items.artifacts.holytome.desc` under a `port.*` key (see `portStrings.ts`).
	if (id === 'holyTome' && !sourceClass) return has('port.desc.holytome') ? t('port.desc.holytome') : undefined;
	//`Plant.Seed.info()` (tag `v3.3.8`): the body is the plant's own `desc` wrapped in
	//`plants.plant$seed.info`, with the `warden_desc` paragraph for a Warden - every
	//seed the port mints carries its plant class in `sourceClass`, which is what names
	//the plant kind. Bag seeds previously rendered no body at all (R113).
	if (id === 'seed') {
		const kind = normalizePlantKindName(sourceClass);
		const info = kind === undefined ? undefined : seedInfoBody(kind, opts.warden === true);
		if (info !== undefined) return info;
	}
	//`Blandfruit.desc()` (tag `v3.3.8`): a cooked fruit reads `desc_cooked` plus
	//`desc_throw` for a volatile brew, else `desc_eat` - the plain fruit keeps its
	//catalogue body below.
	if (id === 'blandfruit' && opts.potionAttrib !== undefined) {
		return fruitDescBody(opts.potionAttrib);
	}
	const resolve = (candidate: string | undefined): string | undefined => {
		if (!candidate) return undefined;
		const authored = MWL_CONSUMABLE_DESCRIPTION_KEYS[candidate]
			?? MWL_EQUIPMENT_DESCRIPTION_KEYS[candidate] ?? MWL_MISSILE_DESCRIPTION_KEYS[candidate];
		if (authored) return has(authored) ? t(authored) : undefined;
		const nameKey = ITEM_KEYS[candidate];
		if (!nameKey || !nameKey.endsWith('.name')) return undefined;
		const key = `${nameKey.slice(0, -'.name'.length)}.desc`;
		return has(key) ? t(key) : undefined;
	};
	const described = resolve(sourceClass) ?? resolve(id);
	//`SkeletonKey.desc()`: an equipped key appends `desc_worn` (this port carries artifacts rather than
	//slotting them, so a carried key counts as worn; the cursed variant `desc_cursed` needs the item's own state).
	if (described !== undefined && (id === 'skeletonkey' || sourceClass?.toLowerCase() === 'skeletonkey') && has('port.skeletonkey.desc_worn')) {
		return `${described}

${t('port.skeletonkey.desc_worn')}`;
	}
	//`Trinket.info()`: the flavour text plus the level-dependent `statsDesc()` paragraph.
	if (isTrinketId(id)) return trinketInfoText(id, opts.level ?? 0, opts.heroMaxHp ?? 20, described);
	return described;
}

/**
 * The family `unknown_desc` key an unidentified item reads through, or `undefined` for the
 * families Java does not branch.
 *
 * `Potion.desc()`, `Scroll.desc()` and `Ring.desc()` (tag `v3.3.8`) each answer
 * `isKnown() ? super.desc() : Messages.get(this, "unknown_desc")`, and `Messages.get` walks up
 * to the base class bundle, so every potion reads `items.potions.potion.unknown_desc`, every
 * exotic one `items.potions.exotic.exoticpotion.unknown_desc`, and so on for scrolls and rings.
 * Exotic ids are recognised the way `appearanceKindOf` does it - the exotic map's own values.
 */
export function unknownDescKey(id: string): string | undefined {
	if (id.startsWith('potion')) return potionRegularCounterpart(id) !== undefined
		? 'items.potions.exotic.exoticpotion.unknown_desc' : 'items.potions.potion.unknown_desc';
	if (id.startsWith('scroll')) return scrollRegularCounterpart(id) !== undefined
		? 'items.scrolls.exotic.exoticscroll.unknown_desc' : 'items.scrolls.scroll.unknown_desc';
	if (id.startsWith('ring')) return 'items.rings.ring.unknown_desc';
	return undefined;
}

/**
 * `WndInfoItem`'s per-class stats line below the description: Java's real
 * `stats_known`/`curr_absorb`/`stats` sentences (`MeleeWeapon.info()`, `Armor.info()`,
 * `MissileWeapon.info()`), with damage/DR from the same tier/level formulas the combat
 * sync reads and STR from the three functions above. The `too_heavy`/`excess_str`
 * suffixes compare against `heroStr` when given (Java reads `Dungeon.hero.STR()`).
 * Stated gap: wand charges are not shown because Java does not show them either (`WndTradeItem`
 * renders `item.info()`, and `Wand.info()` is desc + class text - charges live in `status()`,
 * the quickslot line, which has no equivalent here). See `PORT_COVERAGE.md`'s shop row.
 *
 * `opts.levelKnown` is Java's own gate on those two halves (`MeleeWeapon.info()`,
 * `Armor.info()`, `MissileWeapon.info()` all read `if (levelKnown) ... else ...`): the unknown
 * branch quotes base (level 0) numbers over the `stats_unknown`/`avg_absorb` sentences plus the
 * single `probably_too_heavy` note, while the known branch keeps `stats_known`/`curr_absorb`
 * with `too_heavy`/`excess_str`. It defaults to known, which is what every existing caller
 * (shop goods, the bag) already assumed; Look passes the payload's real flag.
 */
export function itemStatsLine(id: string, opts: { tier?: number; level?: number; sourceClass?: string; heroStr?: number; levelKnown?: boolean; armorAugment?: ArmorAugmentKind; noArmor?: boolean; weaponAugment?: 'speed' | 'damage' | 'none' | null;
	/** A wielded Crossbow (or a second-slot one): `Dart.info()` prices its damage with `Crossbow.dartMin/dartMax` - R125. `level` is the bow's `buffedLvl()`, already 0 for an unidentified bow (Java builds a temporary `new Crossbow()` for the text). */
	crossbow?: { level: number; charged: boolean } } = {}): string | undefined {
	const level = opts.level ?? 0;
	const levelKnown = opts.levelKnown !== false;
	const heavySuffix = (req: number, heavyKey: string, excessKey?: string): string => {
		if (opts.heroStr === undefined) return '';
		if (req > opts.heroStr) return ' ' + t(heavyKey);
		if (excessKey !== undefined && opts.heroStr > req) return ' ' + t(excessKey, { '0': opts.heroStr - req });
		return '';
	};
	if (id === 'weaponReward' || id === 'startingWeapon') {
		const tier = opts.tier ?? 1;
		if (!levelKnown) {
			//`MeleeWeapon.info()`'s `stats_unknown` branch: base (level 0) damage and STR,
			//plus the single `probably_too_heavy` note (Java adds no `excess_str` here).
			const { min, max } = weaponCombat(opts.sourceClass ?? '', tier, 0);
			const req = weaponSTRReq(tier, 0);
			return t('items.weapon.melee.meleeweapon.stats_unknown', { '0': tier, '1': min, '2': max, '3': req })
				+ heavySuffix(req, 'items.weapon.melee.meleeweapon.probably_too_heavy');
		}
		const { min, max } = weaponCombat(opts.sourceClass ?? '', tier, level);
		const req = weaponSTRReq(tier, level);
		//`MeleeWeapon.info()` prints `augment.damageFactor(min())` / `damageFactor(max())` (`Math.round(dmg * factor)`,
		//SPEED 0.7, DAMAGE 1.5, `Weapon.Augment`) and `faster` / `stronger` after the strength sentence.
		const dmgFactor = opts.weaponAugment === 'speed' ? 0.7 : opts.weaponAugment === 'damage' ? 1.5 : 1;
		const augmentNote = opts.weaponAugment === 'speed' ? ` ${t('items.weapon.weapon.faster')}`
			: opts.weaponAugment === 'damage' ? ` ${t('items.weapon.weapon.stronger')}` : '';
		return t('items.weapon.melee.meleeweapon.stats_known', { '0': tier, '1': Math.round(min * dmgFactor), '2': Math.round(max * dmgFactor), '3': req })
			+ heavySuffix(req, 'items.weapon.weapon.too_heavy', 'items.weapon.weapon.excess_str') + augmentNote;
	}
	if (id === 'armor' || id === 'armorReward' || id === 'clothArmor' || id === 'startingArmor' || isClassArmorId(id)) {
		const tier = opts.tier ?? 1;
		if (!levelKnown) {
			//`Armor.info()`'s `avg_absorb` branch: `DRMin(0)`/`DRMax(0)`/`STRReq(0)`, so the
			//port's own DR formulas read at level 0 (0..tier*2) as Java's do.
			const req = armorSTRReq(tier, 0);
			return t('items.armor.armor.avg_absorb', { '0': tier, '1': 0, '2': tier * 2, '3': req })
				+ heavySuffix(req, 'items.armor.armor.probably_too_heavy');
		}
				//`Armor.info()` prints `DRMin()`/`DRMax()`, which include the DEFENSE/EVASION augment
		//(`Armor.java` 289-322); `armorAugment` is the equipped slot's augment, shop and floor armor has none.
		const [drMin, drMax] = armorAugmentedRange(tier, level, opts.armorAugment, opts.noArmor);
		const req = armorSTRReq(tier, level);
		const augmentNote = opts.armorAugment === 'evasion' ? ` ${t('items.armor.armor.evasion')}`
			: opts.armorAugment === 'defense' ? ` ${t('items.armor.armor.defense')}` : '';
		return t('items.armor.armor.curr_absorb', { '0': tier, '1': drMin, '2': drMax, '3': req })
			+ heavySuffix(req, 'items.armor.armor.too_heavy') + augmentNote;
	}
	const missileClass = opts.sourceClass ? MWL_MISSILE_BY_CLASS.get(opts.sourceClass) : undefined;
	if (missileClass || id.startsWith('missile_')) {
		try {
			const isDart = opts.sourceClass === 'Dart' || opts.sourceClass === 'TippedDart';
			const [min, max] = opts.crossbow && isDart
				? crossbowDartRange(opts.crossbow.level, level, opts.crossbow.charged && opts.sourceClass === 'Dart')
				: missileDamageRange(opts.sourceClass ?? 'ThrowingStone', level);
			const tier = opts.tier ?? 1;
			if (!levelKnown) {
				//`MissileWeapon.info()`'s unknown branch reads level 0 (tag `v3.3.8`); a wielded Crossbow still prices its dart.
				const [min0, max0] = opts.crossbow && isDart
					? crossbowDartRange(opts.crossbow.level, 0, opts.crossbow.charged && opts.sourceClass === 'Dart')
					: missileDamageRange(opts.sourceClass ?? 'ThrowingStone', 0);
				const req0 = missileSTRReq(tier, 0);
				return t('items.weapon.missiles.missileweapon.stats_unknown', { '0': tier, '1': min0, '2': max0, '3': req0 })
					+ heavySuffix(req0, 'items.weapon.missiles.missileweapon.probably_too_heavy');
			}
			const req = missileSTRReq(tier, level);
			return t('items.weapon.missiles.missileweapon.stats', { '0': tier, '1': min, '2': max, '3': req })
				+ heavySuffix(req, 'items.weapon.weapon.too_heavy', 'items.weapon.weapon.excess_str');
		} catch { return undefined; }
	}
	return undefined;
}

export interface ItemDisplayContext {
	readonly bag: Actors.Inventory;
	readonly appearances: Actors.Appearances;
	readonly wandType: WandType;
	readonly weaponId: string; readonly weaponInstanceId?: string; readonly weaponHardened: boolean;
	readonly armorId: string; readonly armorInstanceId?: string; readonly armorHardened: boolean;
	/** The equipped slot's class tracker (`weaponSourceClass`/`armorSourceClass`) - the fallback
	 * for an EQUIPPED minted `weaponReward`/`armorReward`, which `bag.find` cannot answer for
	 * because Java's slot holds the item object itself while the port's worn piece is not in the
	 * bag. Optional so callers without a scene (plain bag lookups) stay valid. */
	readonly weaponSourceClass?: string;
	readonly armorSourceClass?: string;
	/** The hero class for run-start gear names (R110) - the wielded `startingWeapon`
	 * names its Java class per hero class, like the slot trackers above. */
	readonly heroClass?: string;
	/** Live imbuement state for the equipped-gear labels (`Weapon.name()` /
	 * `Armor.name()`, tag `v3.3.8`): the wielded/worn affix (for the curse gate)
	 * and whether each holy buff is up. Optional so plain bag lookups stay valid -
	 * Java only relabels the equipped piece, so a context without these simply
	 * never labels. */
	readonly weaponAffix?: string | null;
	readonly armorGlyph?: string | null;
	readonly holyWeaponUp?: boolean;
	readonly holyWardUp?: boolean;
	/** Ring ids whose type stands revealed while level/curse stay hidden (Thief's Intuition rank 1). */
	readonly ringTypesKnown: ReadonlySet<string>;
	/** Potion ids whose class stands revealed run-wide (`Potion.isKnown()` - quaff/identify/energize, R112). */
	readonly potionKindsKnown: ReadonlySet<string>;
}

/** Resolves the player-facing name of a bag item, including appearances and enhancement notes. */
export function itemDisplayName(scene: ItemDisplayContext, id: string, identified: boolean, instanceId?: string, presentation: 'label' | 'name' = 'label'): string {
	if (id === 'toolkit' && instanceId === 'toolkit-energize') return t('items.artifacts.alchemiststoolkit.ac_energize');
	//`LloydsBeacon.actions()`'s own `AC_ZAP`/`AC_SET`/`AC_RETURN` labels: `useBeaconArtifact`'s
	//picker rows all share the real `beacon` id (so its own icon/frame render correctly), and
	//distinguish themselves only by these synthetic instance ids - the same trick
	//`openAlchemyRecipes`'s `toolkit-energize` row already uses for the toolkit.
	//`AlchemistsToolkit.actions()`/`execute(AC_ENERGIZE)`'s labels (R076), on the same synthetic-id
	//trick: the ENERGIZE row of the pot picker, then its `energize_1` / `energize_all` options
	//(`energize_all:<levels>` carries the level count, the cost is 6 per level).
	if (id === 'toolkit' && instanceId === 'toolkit-energize') return t('items.artifacts.alchemiststoolkit.ac_energize');
	if (id === 'toolkit' && instanceId === 'toolkit-energize-1') return t('items.artifacts.alchemiststoolkit.energize_1');
	if (id === 'toolkit' && instanceId?.startsWith('toolkit-energize-all:')) {
		const levels = Number(instanceId.split(':')[1]);
		return t('items.artifacts.alchemiststoolkit.energize_all', { '0': 6 * levels, '1': levels });
	}
	if (id === 'beacon' && instanceId === 'beacon-zap') return t('items.artifacts.lloydsbeacon.ac_zap');
	if (id === 'beacon' && instanceId === 'beacon-set') return t('items.artifacts.lloydsbeacon.ac_set');
	if (id === 'beacon' && instanceId === 'beacon-return') return t('items.artifacts.lloydsbeacon.ac_return');
	//`HornOfPlenty.actions()`'s own `AC_EAT`/`AC_SNACK`/`AC_STORE` labels: `useHorn`'s picker
	//rows all share the real `horn` id, distinguished only by these synthetic instance ids -
	//the same trick the beacon rows above use.
	if (id === 'horn' && instanceId === 'horn-eat') return t('items.artifacts.hornofplenty.ac_eat');
	if (id === 'horn' && instanceId === 'horn-snack') return t('items.artifacts.hornofplenty.ac_snack');
	if (id === 'horn' && instanceId === 'horn-store') return t('items.artifacts.hornofplenty.ac_store');
	//`SandalsOfNature.actions()`'s own `AC_FEED`/`AC_ROOT` labels, on the same synthetic-id trick
	//the beacon and horn rows above use.
	if (id === 'sandals' && instanceId === 'sandals-feed') return t('items.artifacts.sandalsofnature.ac_feed');
	if (id === 'sandals' && instanceId === 'sandals-root') return t('items.artifacts.sandalsofnature.ac_root');
	//`DriedRose.actions()`'s own `AC_SUMMON`/`AC_DIRECT` labels, on the same synthetic-id trick.
	if (id === 'rose' && instanceId === 'rose-summon') return t('items.artifacts.driedrose.ac_summon');
	if (id === 'rose' && instanceId === 'rose-direct') return t('items.artifacts.driedrose.ac_direct');
	if (id === 'rose' && instanceId === 'rose-outfit') return t('items.artifacts.driedrose.ac_outfit');
	if (id === 'rose' && instanceId === 'rose-outfit-weapon') return t('items.artifacts.driedrose$wndghosthero.weapon_prompt');
	if (id === 'rose' && instanceId === 'rose-outfit-armor') return t('items.artifacts.driedrose$wndghosthero.armor_prompt');
	if (id === 'rose' && instanceId === 'rose-remove-weapon') return t('items.artifacts.driedrose$wndghosthero.weapon_prompt');
	if (id === 'rose' && instanceId === 'rose-remove-armor') return t('items.artifacts.driedrose$wndghosthero.armor_prompt');
	//`UnstableSpellbook.actions()`'s own `AC_READ`/`AC_ADD` labels, on the same synthetic-id trick.
	if (id === 'spellbook' && instanceId === 'spellbook-read') return t('items.artifacts.unstablespellbook.ac_read');
	if (id === 'spellbook' && instanceId === 'spellbook-add') return t('items.artifacts.unstablespellbook.ac_add');
	//`WndClericSpells` rows: every spell shares the tome's own id (so the tome
	//icon/frame render) and names itself plus its charge cost - the same
	//synthetic-id trick the beacon and horn rows above use. The base three keep
	//their long-standing `name (cost)` line byte-identical; talent rows name the
	//spell alone (their `note` already prints the rank-aware cost, which this
	//naming context cannot recompute - no talent rank or tracker rides it).
	if (id === 'holyTome' && instanceId !== undefined && instanceId.startsWith('tome-')) {
		const spell = instanceId.slice('tome-'.length) as TomeSpellId | TalentSpellId | SubclassSpellId;
		const nameKey = spell === 'guidingLight' ? 'port.spell.guidinglight.name'
			: spell === 'holyWeapon' ? 'port.spell.holyweapon.name'
			: spell === 'holyWard' ? 'port.spell.holyward.name' : undefined;
		const cost = spell === 'guidingLight' ? TOME_SPELL_COST.guidingLight
			: spell === 'holyWeapon' ? TOME_SPELL_COST.holyWeapon
			: spell === 'holyWard' ? TOME_SPELL_COST.holyWard : undefined;
		if (nameKey !== undefined && cost !== undefined) return `${t(nameKey)} (${t('port.spell.charge_cost', { cost })})`;
		//Talent and subclass rows name the spell alone (their `note` already prints
		//the rank-aware cost). Unknown suffixes fall through to the generic name.
		if (spell === 'holyIntuition' || spell === 'shieldOfLight' || spell === 'recallInscription'
			|| spell === 'sunray' || spell === 'divineSense' || spell === 'bless' || spell === 'cleanse'
			|| spell === 'radiance' || spell === 'holyLance' || spell === 'mnemonicPrayer'
			|| spell === 'smite' || spell === 'layOnHands' || spell === 'auraOfProtection'
			|| spell === 'hallowedGround' || spell === 'wallOfLight' || spell === 'divineIntervention'
			|| spell === 'judgement' || spell === 'flash' || spell === 'beamingRay' || spell === 'lifeLink' || spell === 'stasis') {
			return t(`port.spell.${tomeSpellKey(spell)}.name`);
		}
	}
	//`SummonElemental`'s two actions (`AC_CAST` is Java's generic spell label, `AC_IMBUE` its own).
	if (id === 'summonElemental' && instanceId === 'summonElemental-cast') return t('items.spells.spell.ac_cast');
	if (id === 'summonElemental' && instanceId === 'summonElemental-imbue') return t('items.spells.summonelemental.ac_imbue');
	//`WndWandmaker`'s two reward rows: both carry the real `wand` id (so the icon and frame render)
	//and name the *class* they offer, which is the whole point of the window - the same synthetic-id
	//convention the artifact action rows above use. `scene.wandType` cannot answer for them: it is
	//the hero's current wand, not the wand being offered.
	if (id === 'wand' && instanceId?.startsWith('wand-reward:')) {
		return t(WAND_KEYS[wandTypeFromSource(instanceId.slice('wand-reward:'.length)) ?? 'magicMissile']);
	}
	if (id.startsWith('ring_')) {
		//`Ring.name()`: the real name shows once the type is known; only a full
		//identify appends the level and curse suffixes.
		if (!identified && !scene.ringTypesKnown.has(id)) return t('port.name.ring');
		const ring = scene.bag.find(id, instanceId);
		if (!identified) return `${t(RING_KEYS[id.slice(5)] ?? id)}`;
		// Item.name() excludes Item.title()'s level and inventory-only curse notes.
		if (presentation === 'name') return t(RING_KEYS[id.slice(5)] ?? id);
		const curse = ring?.cursed ? ` (${t('port.name.cursed')})` : '';
		return `${t(RING_KEYS[id.slice(5)] ?? id)} +${ring?.level ?? 0}${curse}`;
	}
	//`Potion.isIdentified()` (tag `v3.3.8`) returns `isKnown()`: for potions the instance
	//flag IS the run-wide class state, so a known class projects onto every instance of
	//that class - including pickups minted after the class was learned (R112's acquisition
	//projection). `ExoticPotion.isKnown()` shares its regular counterpart's entry, which
	//`potionKindKnown` resolves the same way.
	if (id.startsWith('potion')) identified = identified || potionKindKnown(scene.potionKindsKnown, id);
	if (identified) {
		const item = scene.bag.find(id, instanceId);
		//Matches the queried (id, instanceId) against a worn slot - Java's slots hold the item
		//object itself, which is what makes a name resolvable there; the port's worn piece is out
		//of the bag instead.
		const isEquipped = (slotId: string, slotInstanceId: string | undefined): boolean =>
			id === slotId && (instanceId === undefined ? slotInstanceId === undefined : instanceId === slotInstanceId);
		//`sourceClass` is the port's own minted-id payload field (`InventoryItem` does not declare it)
		const sourceClass = (item as (typeof item | undefined) & { sourceClass?: string })?.sourceClass
			//An EQUIPPED minted payload is no longer in the bag (`equipWeapon`/`equipArmor` removed
			//it on equip), so its class comes from the slot tracker instead - consulted only for
			//`weaponReward`/`armorReward`, the two ids that cannot name a class; every other
			//equipped id (`clothArmor`, a class armor, ...) names itself through `ITEM_KEYS`.
			?? (id === 'armorReward' && isEquipped(scene.armorId, scene.armorInstanceId) ? scene.armorSourceClass : undefined)
			?? (id === 'weaponReward' && isEquipped(scene.weaponId, scene.weaponInstanceId) ? scene.weaponSourceClass : undefined);
		//`Blandfruit.name()` (tag `v3.3.8`): a cooked fruit reads as its brew
		//(`sunfruit`, `firefruit`, ...) while a plain one keeps the catalogue name.
		if (id === 'blandfruit') {
			const brewed = FRUIT_NAME_KEYS[(item as (typeof item | undefined) & { potionAttrib?: string })?.potionAttrib ?? ''];
			if (brewed) return t(brewed);
		}
		//A carried wand names its *own* class: `scene.wandType` is the hero's wielded wand, so every
		//other wand in the bag used to be labelled as the equipped one. `sourceClass` is the Java
		//class the port minted the entry from (`WandOfFireblast`), which the same `WAND_KEYS` lookup
		//the `wand-reward:<Class>` rows already use can turn into the real name.
		if (id === 'wand') {
			const ownType = sourceClass ? wandTypeFromSource(sourceClass) : undefined;
			return t(WAND_KEYS[ownType ?? scene.wandType] ?? WAND_KEYS.magicMissile);
		}
		//`SandalsOfNature.name()` (tag `v3.3.8`): the artifact renames itself as it grows, from
		//`name` ("sandals of nature") at +0 to `name_1`/`name_2`/`name_3` - "shoes", "boots" and
		//"greaves of nature". Java indexes the +1/+2/+3 keys off `level()` and falls back to the
		//base name below 1, which the `ITEM_KEYS` path at the foot of this function already does.
		if (id === 'sandals') {
			const level = (item as (typeof item | undefined) & { level?: number })?.level ?? 0;
			if (level >= 1) return t(`items.artifacts.sandalsofnature.name_${Math.min(3, level)}`);
		}
		const affix = item?.affix ? ` (${t(`port.affix.${item.affix}`)})` : '';
		const weapon = ['weaponReward', 'startingWeapon'].includes(id);
		const armor = ['armor', 'armorReward', 'clothArmor', 'startingArmor'].includes(id) || isClassArmorId(id);
		//Ammo stacks share the minted id `stone` whatever they throw, so the same minted-id problem
		//applies: a stack of throwing knives read as "throwing stones". The class is the payload's
		//`sourceClass`, which `MWL_MISSILE_BY_CLASS` turns into the authored missile node whose own
		//name key is the real one (the same lookup the boomerang's pickup line already uses).
		const missileClass = sourceClass ? MWL_MISSILE_BY_CLASS.get(sourceClass) : undefined;
		//A tipped dart names its own tip (`TippedDart` + seed → the dart class's own name key,
		//e.g. `items.weapon.missiles.darts.rotdart.name`), not the generic dart node.
		if (sourceClass === 'TippedDart') {
			const tipped = (item as (typeof item | undefined) & { tippedSeed?: string })?.tippedSeed;
			return t(tippedDartNameKey(tipped));
		}
		if (missileClass) return t(MWL_MISSILE_NAME_KEYS[missileClass.id] ?? ITEM_KEYS[id] ?? id);
		//A minted payload names its *class*, not its id: every generated weapon is `weaponReward`
		//and every generated armor `armorReward`, and those two nodes' own name key is the generic
		//"quest weapon"/"quest armor" (`item-rules.mwl`, port strings) - so before this, every
		//procedurally-generated weapon in the game read as "quest weapon". The class comes from
		//`sourceClass`, which is the Java class name lowercased (`WEAPON_NAME_BY_CLASS`'s own key).
		const startClass = id === 'startingWeapon' ? STARTING_WEAPON_CLASS[scene.heroClass ?? ''] : undefined;
		const startKey = startClass === undefined ? undefined
			: startClass === 'cudgel' ? 'port.name.cudgel' : WEAPON_NAME_BY_CLASS[startClass];
		const classKey = startKey ?? (sourceClass
			? (weapon ? WEAPON_NAME_BY_CLASS[sourceClass.toLowerCase()]
				: armor ? ARMOR_NAME_BY_CLASS[sourceClass.toLowerCase()] : undefined)
			: undefined);
		const hardenedFlag = (item as (typeof item | undefined) & { hardened?: boolean })?.hardened;
		const hardened = weapon ? (hardenedFlag ?? (isEquipped(scene.weaponId, scene.weaponInstanceId) ? scene.weaponHardened : false))
			: armor ? (hardenedFlag ?? (isEquipped(scene.armorId, scene.armorInstanceId) ? scene.armorHardened : false)) : false;
		const hardenedNote = hardened ? ` ${t(weapon ? 'port.item.hardened.weapon' : 'port.item.hardened.armor')}` : '';
		//`Weapon.name()` / `Armor.name()` (`Weapon.java` 409-411, `Armor.java` 574-576,
		//tag `v3.3.8`): the equipped, non-cursed piece reads through the real
		//`ench_name` / `glyph_name` keys while its holy buff is up. The slot affix
		//answers the curse gate (the worn piece is out of the bag); a carried
		//duplicate falls back to its own affix. The HOLY glow is unported.
		let base = t(classKey ?? ITEM_KEYS[id] ?? id);
		//`Item.title()`'s `%s %+d`: a trinket (always `levelKnown`) shows its level once above +0.
		if (presentation === 'label' && isTrinketId(id) && (item?.level ?? 0) > 0) base += ` +${item!.level}`;
		if (weapon && isEquipped(scene.weaponId, scene.weaponInstanceId) && scene.holyWeaponUp === true
			&& getCurse(scene.weaponAffix ?? item?.affix ?? '') === undefined) {
			base = t('actors.hero.spells.holyweapon.ench_name', { '0': base });
		} else if (armor && isEquipped(scene.armorId, scene.armorInstanceId) && scene.holyWardUp === true
			&& getCurse(scene.armorGlyph ?? item?.affix ?? '') === undefined) {
			base = t('actors.hero.spells.holyward.glyph_name', { '0': base });
		}
		return `${base}${affix}${hardenedNote}`;
	}
	if (id.startsWith('potion')) return t(scene.appearances.appearanceOf('potion', potionRegularCounterpart(id) ?? id));
	if (id.startsWith('scroll')) return t(scene.appearances.appearanceOf('scroll', appearanceKindOf(id)));
	return t(ITEM_KEYS[id] ?? id);
}
