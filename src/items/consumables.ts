import { Random, type Actors } from 'mwg';
import { addBuff, reigniteBuff, type Creature } from '../combat';
import { directTomeCharge, findHolyTome } from './holyTome';
import { enlighteningMealCharge } from '../simulation/clericSpells';
import { cachedRationChance, shieldingDewGain } from '../talentEffects';
import { isChallengeEnabled } from '../challenges';
import { t } from '../i18n';
import type { ClassId } from '../classes';
import { WATERSKIN_MAX } from '../dungeonConstants';
import { MWL_CONSUMABLE_STATS, mwlItemEffectValue } from '../mwlContent';
import { BUFF_DURATION_DATA } from '../simulation/mwlBuffDurations';
import { DRINKABLE_ELIXIR_IDS, POTION_QUAFF_ANONYMOUS } from './potionKnow';
import { cookedFruitInstanceId, isCookedFruit, findFruitStack, removeFruitUnits } from './blandfruit';

interface BarrierLike {
	total: number;
	add(amount: number): void;
}

export interface ConsumableContext {
	readonly bag: Actors.Inventory;
	readonly hero: Creature;
	readonly heroClass: ClassId;
	readonly requestedItemId: string | null;
	readonly requestedItemInstanceId?: string;
	hunger: number;
	waterskin: number;
	ammo: number;
	freeTurnNext: boolean;
	 wandBonusDamage: number;
	physicalBonusDamage: number;
	physicalBonusAttacks: number;
	readonly heroBarrier: BarrierLike;
	readonly subclass: () => string | null;
	readonly talentRank: (id: string) => number;
	readonly eatBerrySeedPayout: () => void;
	readonly grantHeroShield: (amount: number, cap: number) => void;
	/** Java Barrier.setShield keeps the larger shield and resets its fractional decay. */
	readonly setHeroBarrier?: (amount: number) => void;
	/** `Barrier.delay(turns)`: postpones the shield's decay (`heroBarrierDelay`). */
	readonly delayHeroBarrier?: (turns: number) => void;
	readonly wandCharges: { refund(amount: number): void };
	showHeal(target: Creature, amount: number): void;
	say(line: string, level?: 'info' | 'positive' | 'negative' | 'warning'): void;
	applyPotionEffect(id: string, opts?: { anonymous?: boolean }): void;
	/** `PotionOfMastery`'s item picker; the potion is spent when an item is chosen, so the quaff does not pre-consume it. */
	readonly startMasteryPick?: (instanceId: string | undefined) => boolean;
	/** `PotionOfDragonsBreath`'s cell picker + cone; spent when a cell is chosen. */
	readonly startDragonsBreath?: (instanceId: string | undefined) => boolean;
	/** `PotionOfDivineInspiration`'s tier picker; spent when a tier is chosen. */
	readonly startDivineInspiration?: (instanceId: string | undefined) => boolean;
	/** The carried Vial of Blood's hooks on a multi-drop drink (`Waterskin.execute()` / `Dewdrop.consumeDew`), absent in test doubles. */
	readonly vial?: {
		/** A Vial of Blood is carried (`VialOfBlood.delayBurstHealing()`). */
		carried(): boolean;
		/** `dropsNeeded /= totalHealMultiplier()` when more than one drop is needed. */
		dropsNeeded(dropsNeeded: number): number;
		/** Turns the heal into a capped heal-over-time; false with no vial (heal instantly). */
		delayedHeal(amount: number): boolean;
		/** `VialOfBlood.totalHealMultiplier()` (1 with none). */
		totalHealMultiplier(): number;
	};
}

/** `MysteryMeat.effect(hero)` (tag `v3.3.8`): `Random.Int(5)` over burning
 * (`reignite`), roots at `Roots.DURATION*2`, poison `set(HT/5)`, slow, or nothing.
 * Slow has no speed-factor buff in this port, so that case stays unmodeled (see
 * `PORT_COVERAGE.md`); the other four run with Java's own durations. The poison seed
 * `total = 1` is the t=1 tick, which always deals `floor(1/3)+1` - without it the loop
 * stops one turn late (HT 20 gives clock 4 dealing 6, not clock 3 dealing exactly 4).
 * The roll is the full `Int(5)`: case 3 (slow, unmodeled) and case 4 (Java's own
 * no-op) both land on nothing, so each modeled effect stays at its real 20%. */
function applyMysteryMeatEffect(scene: ConsumableContext): void {
	switch (Random.int(0, 5)) {
		case 0:
			reigniteBuff(scene.hero, 'burning', 8);
			break;
		case 1:
			addBuff(scene.hero, 'roots', 10);
			break;
		case 2: {
			// `Poison.set(HT/5)` is a damage pool, not a turn count, while this port's
			// poison clock deals `floor(t/3)+1` per remaining turn - so take the clock
			// whose cumulative damage first reaches `HT/5`.
			const target = scene.hero.maxHp / 5;
			let clock = 1;
			let total = 1;
			while (total < target) {
				clock++;
				total += Math.floor(clock / 3) + 1;
			}
			addBuff(scene.hero, 'poison', clock);
			break;
		}
		case 3:
			break;
		default:
			break;
	}
}

/** `Talent.onFoodEaten()` (tag `v3.3.8`): every class/meal talent that reacts to the
 * hero being fed - shared by ordinary food (`eatFood` below) and by
 * `HornOfPlenty.doEatEffect()`, which calls it with the horn as the food source. The
 * per-talent shapes are the port's own established simplifications (flat bonuses instead
 * of Java's `WandEmpower`/`Recharging`/`Haste`/`PhysicalEmpower` buffs - see the talent
 * families that ported each meal talent); what matters here is *when* they fire, and
 * Java fires all of them for horn meals exactly as for food. Returns the total healing
 * applied on top of `baseHeal`, so callers can show it; messaging stays with the caller
 * (food's eat lines vs the horn's own `eat` line). */
export function applyMealEatenEffects(scene: ConsumableContext, baseHeal: number): number {
	let heal = baseHeal;
	//`Talent.onFoodEaten()` (v3.3.8) first checks hasTalent(HEARTY_MEAL).
	//Rank zero must not grant the formula's base 2 HP; metamorphosed talents
	//also work on other classes, so the rank, rather than class, is the gate.
	const heartyMeal = scene.talentRank('hearty_meal');
	if (heartyMeal > 0 && scene.hero.hp / scene.hero.maxHp < 0.334) heal += 2 + 2 * heartyMeal;
	scene.wandBonusDamage = Math.max(scene.wandBonusDamage, 2 * scene.talentRank('empowering_meal'));
	if (scene.talentRank('energizing_meal') > 0) scene.wandCharges.refund(scene.talentRank('energizing_meal') === 1 ? 5 : 8);
	if (scene.talentRank('focused_meal') > 0) scene.ammo += scene.talentRank('focused_meal') === 1 ? 1 : 2;
	if (scene.talentRank('mystical_meal') > 0) scene.hero.buffs['cloak'] = 9999;
	if (scene.talentRank('invigorating_meal') > 0) scene.freeTurnNext = true;
	if (scene.talentRank('strengthening_meal') > 0) {
		scene.physicalBonusDamage = 3;
		scene.physicalBonusAttacks = scene.talentRank('strengthening_meal') + 1;
	}
	//`Talent.onFoodEaten()`'s `SATIATED_SPELLS` half (`actors/hero/Talent.java`, tag
	//`v3.3.8`): a Cleric with the talent gains the `SatiatedSpellsTracker`, which the
	//next spell cast converts to shielding. The non-Cleric half (a delayed 3/5 Barrier
	//via metamorphosis) needs a system this port has none of.
	if (scene.talentRank('satiated_spells') > 0) {
		if (scene.heroClass === 'cleric') addBuff(scene.hero, 'satiatedSpells');
		else {
			//Any other class (Metamorphosed talent): a `1 + 2*points` Barrier (`setShield` keeps the larger of the current shield and the new
			//amount) whose decay is postponed to start about ten turns later (`b.delay(max(10 - cooldown, 0))`).
			const amount = 1 + 2 * scene.talentRank('satiated_spells');
			if (scene.heroBarrier.total <= amount) {
				scene.grantHeroShield(amount - scene.heroBarrier.total, amount);
				scene.delayHeroBarrier?.(10);
			}
		}
	}
	//`ENLIGHTENING_MEAL`'s Cleric half (same method): eating grants the carried tome
	//`(1+points)/3` of a charge with no exp (`HolyTome.directCharge`). The -2 eat time
	//joins every other meal talent's eating-time half as unported (eating takes the
	//same turn here regardless of class or talents), as do the non-Cleric
	//`Recharging`/`ArtifactRecharge` turns via metamorphosis.
	if (scene.talentRank('enlightening_meal') > 0) {
		const mealTome = findHolyTome(scene.bag);
		if (mealTome) {
			const charged = directTomeCharge(mealTome.charge ?? 0, mealTome.partialCharge ?? 0, mealTome.level ?? 0,
				enlighteningMealCharge(scene.talentRank('enlightening_meal')));
			mealTome.charge = charged.charge;
			mealTome.partialCharge = charged.partialCharge;
		}
	}
	scene.hero.hp = Math.min(scene.hero.maxHp, scene.hero.hp + heal);
	return heal;
}

/**
 * `FrozenCarpaccio.effect()` (tag `v3.3.8`): `Random.Int(5)` picks invisibility (20 turns), Barkskin `HT/4` for one
 * step, `PotionOfHealing.cure()`, an immediate `HT/4` heal, or nothing (case 4 has no branch). Returns the heal so
 * the caller can fold it into the meal's own.
 */
function applyFrozenCarpaccioEffect(scene: ConsumableContext): number {
	switch (Random.int(0, 5)) {
		case 0:
			scene.say(t('items.food.frozencarpaccio.invis'));
			addBuff(scene.hero, 'invisibility', BUFF_DURATION_DATA.invisibility);
			return 0;
		case 1: {
			scene.say(t('items.food.frozencarpaccio.hard'));
			const barkskin = Math.floor(scene.hero.maxHp / 4);
			if ((scene.hero.barkskinLevel ?? 0) <= barkskin) {
				scene.hero.barkskinLevel = barkskin;
				scene.hero.barkskinInterval = 1;
				scene.hero.barkskinCooldown = 1;
			}
			return 0;
		}
		case 2:
			scene.say(t('items.food.frozencarpaccio.refresh'));
			for (const buff of POTION_OF_HEALING_CURED_BUFFS) delete scene.hero.buffs[buff];
			return 0;
		case 3:
			scene.say(t('items.food.frozencarpaccio.better'));
			return Math.floor(scene.hero.maxHp / 4);
		default:
			return 0;
	}
}

// `PotionOfHealing.cure()` (tag `v3.3.8`) detaches Poison, Cripple, Weakness, Vulnerable,
// Bleeding, Blindness, Drowsy, Slow, and Vertigo. Both foods call it in Java. Slow has no
// BuffId in this port yet; clear every represented debuff, including Vertigo, in both paths.
const POTION_OF_HEALING_CURED_BUFFS = [
	'poison', 'bleeding', 'weakness', 'vulnerable', 'cripple', 'drowsy', 'blindness', 'vertigo',
] as const;

/** Food.satisfy() and the class talents that react to eating. */
export function eatFood(scene: ConsumableContext): boolean {
	const food = scene.requestedItemId
		? scene.requestedItemId === 'blandfruit' ? findFruitStack(scene.bag, scene.requestedItemInstanceId) : scene.bag.find(scene.requestedItemId, scene.requestedItemInstanceId)
		: scene.bag.find('food') ?? scene.bag.find('smallRation') ?? scene.bag.find('meat');
	if (!food) {
		scene.say(t('port.log.nothingtoeat'), 'negative');
		return false;
	}
	//`Blandfruit.execute()` (tag `v3.3.8`): a cooked fruit feeds at STARVING
	//through the shared meal tail below, then runs the imbued potion's own
	//`apply(hero)` - anonymized like `imbuePotion()`'s potion, so the class
	//is never revealed by the meal (R112's `!anonymous` gate). The brew removal
	//carries the instance id: plain and cooked fruits share one bag id.
	const fruitBrew = isCookedFruit(food as typeof food & { potionAttrib?: string })
		? (food as typeof food & { potionAttrib?: string }).potionAttrib!
		: undefined;
	if (food.id === 'blandfruit' && fruitBrew === undefined) {
		//A plain (uncooked, potionAttrib-less) fruit refuses `AC_EAT` with the
		//`raw` line instead of feeding - refuse before consuming, exactly like
		//Java's early return ahead of `super.execute()`.
		scene.say(t('items.food.blandfruit.raw'), 'negative');
		return false;
	}
	if (food.id === 'blandfruit') {
		if (!removeFruitUnits(scene.bag, food, 1)) return false;
	} else scene.bag.remove(food.id, 1);
	if (food.id === 'meat') applyMysteryMeatEffect(scene);
	if (food.id === 'berry') {
		// `Berry.SeedCounter` (tag `v3.3.8`) is revive-persistent and drops a random
		// seed after the second berry; the scene owns the persisted counter and drop seam.
		scene.eatBerrySeedPayout();
	}
	const cached = cachedRationChance(scene.heroClass, scene.talentRank('cached_rations'));
	if (cached > 0 && Random.chance(cached)) scene.bag.add({ id: food.id, quantity: 1, stackable: true, identified: food.identified, ...(fruitBrew !== undefined ? { potionAttrib: fruitBrew, instanceId: cookedFruitInstanceId(fruitBrew) } : {}) });
	const stats = MWL_CONSUMABLE_STATS[food.id] ?? MWL_CONSUMABLE_STATS.food;
	if (!stats) throw new Error(`MWL consumable stats are missing food fallback`);
	const energy = stats.hunger;
	scene.hunger = Math.max(0, scene.hunger - (isChallengeEnabled('no_food') ? energy / 3 : energy));
	if (food.id === 'meatPie') {
		// `MeatPie.satisfy()` -> `Buff.affect(hero, WellFed.class).reset()` (tag `v3.3.8`)
		// suppresses Hunger.act() and heals 1 HP every 18 turns. WellFed.reset() starts at
		// Hunger.STARVING (450), or at 450/3 under NO_FOOD; its scene-owned tick is handled
		// by `hungerStep()` rather than the generic creature-buff clock.
		scene.hero.buffs['wellFed'] = isChallengeEnabled('no_food') ? 150 : 450;
	}
	let mealHeal = stats.heal;
	if (food.id === 'phantomMeat') {
		// `PhantomMeat.effect()` (tag `v3.3.8`) applies Barkskin(HT/4, 1),
		// Invisibility, an immediate HT/4 heal, and PotionOfHealing.cure(). The
		// combat model already carries Barkskin's payload, so keep-max the Java
		// armor roll here; its buff clock decays on the next actor turn.
		const barkskin = Math.floor(scene.hero.maxHp / 4);
		if ((scene.hero.barkskinLevel ?? 0) <= barkskin) {
			scene.hero.barkskinLevel = barkskin;
			scene.hero.barkskinInterval = 1;
			scene.hero.barkskinCooldown = 1;
		}
		addBuff(scene.hero, 'invisibility', BUFF_DURATION_DATA.invisibility);
		mealHeal = barkskin;
		// `PotionOfHealing.cure()` (tag `v3.3.8`) clears the shared complete debuff list.
		for (const buff of POTION_OF_HEALING_CURED_BUFFS) delete scene.hero.buffs[buff];
	}
	if (food.id === 'frozenCarpaccio') mealHeal += applyFrozenCarpaccioEffect(scene);
	const heal = applyMealEatenEffects(scene, mealHeal);
	if (food.id === 'supplyRation') {
		// `SupplyRation.satisfy()` (tag `v3.3.8`) directly charges a carried Cloak
		// and then calls ScrollOfRecharging. The port has no equipped-artifact slot,
		// so the carried cloak is the corresponding Java item lookup.
		const cloak = scene.bag.find('cloak') as (typeof food & { charges?: number; level?: number }) | undefined;
		if (cloak) {
			const cap = Math.min((cloak.level ?? 0) + 3, 10);
			cloak.charges = Math.min(cap, (cloak.charges ?? cap) + 1);
			addBuff(scene.hero, 'recharging', BUFF_DURATION_DATA.recharging);
		}
	}
	scene.showHeal(scene.hero, heal);
	scene.say(food.id === 'meat'
		? t(heal > 5 ? 'port.log.eatmeathearty' : 'port.log.eatmeat', { heal })
		: t(heal > 0 ? 'port.log.eathearty' : 'port.log.eat', { heal }), 'positive');
	if (fruitBrew !== undefined) scene.applyPotionEffect(fruitBrew, { anonymous: true });
	return true;
}

/**
 * A dew drop pickup: tops up the `Waterskin` (`WATERSKIN_MAX = 20`, matching
 * `Waterskin.volume`'s real scale), else converts the drop to a small heal plus the
 * Warden `shielding_dew` shield. Moved here verbatim from the scene as the file-size
 * refactor's thirtieth extraction, behavior-identical - the scene keeps the one-line
 * adapter the ground-pickup context calls.
 */
export function collectDewdrop(scene: ConsumableContext, force = false): boolean {
	if (scene.waterskin < WATERSKIN_MAX) {
		scene.waterskin++;
		scene.say(t('port.log.collectdew'), 'positive');
		return true;
	}

	const before = scene.hero.hp;
	const heal = Math.round(scene.hero.maxHp * mwlItemEffectValue('waterskin', 'healFractionPerDrop'));
	const effectiveHeal = Math.min(scene.hero.maxHp - scene.hero.hp, heal);
	if (effectiveHeal <= 0 && !force) return false;
	scene.hero.hp += effectiveHeal;
	scene.showHeal(scene.hero, scene.hero.hp - before);
	scene.grantHeroShield(shieldingDewGain(scene.subclass(), scene.talentRank('shielding_dew')), scene.hero.maxHp);
	scene.say(t('port.log.dewheals', { heal: scene.hero.hp - before }), 'positive');
	return true;
}

/** Potion selection plus Waterskin.DRINK; concrete potion effects remain scene services. */
export function quaffPotion(scene: ConsumableContext): boolean {
	const hurt = scene.hero.hp < scene.hero.maxHp;
	const ids = scene.requestedItemId === 'waterskin'
		? []
		: scene.bag.items.filter((i) => (i.id.startsWith('potion') || DRINKABLE_ELIXIR_IDS.has(i.id)) && i.quantity > 0).map((i) => i.id);
	if (ids.length === 0) {
		if (scene.waterskin <= 0) {
			scene.say(t('port.log.nothingtodrink'), 'negative');
			return false;
		}
		const rank = scene.talentRank('shielding_dew');
		let missingHealthPercent = 1 - scene.hero.hp / scene.hero.maxHp;
		if (rank > 0) {
			const maxShield = Math.round(scene.hero.maxHp * 0.2 * rank);
			const missingShieldPercent = Math.max(0, 1 - scene.heroBarrier.total / Math.max(1, maxShield)) * 0.2 * rank;
			missingHealthPercent += missingShieldPercent;
		}
		const healFraction = mwlItemEffectValue('waterskin', 'healFractionPerDrop');
		const rawDrops = scene.vial ? scene.vial.dropsNeeded(missingHealthPercent / healFraction) : missingHealthPercent / healFraction;
		const dropsNeeded = Math.max(1, Math.min(scene.waterskin, Math.ceil(rawDrops - 0.01)));
		const heal = Math.round(scene.hero.maxHp * healFraction * dropsNeeded);
		let effectiveHeal = Math.min(scene.hero.maxHp - scene.hero.hp, heal);
		//`Dewdrop.consumeDew(quantity > 1)`: with a vial the heal pool is capped heal-over-time, and the Shielding Dew
		//split reserves only the share the boosted pool will actually need (`heal / totalHealMultiplier`).
		const delayed = dropsNeeded > 1 && scene.vial?.carried() === true;
		if (delayed && rank > 0 && effectiveHeal < heal) effectiveHeal = Math.round(effectiveHeal / scene.vial!.totalHealMultiplier());
		if (delayed && effectiveHeal > 0 && scene.vial!.delayedHeal(effectiveHeal)) {
			//the pool pays out over later turns; the shield share below still lands now
		} else scene.hero.hp += effectiveHeal;
		if (rank > 0 && heal > effectiveHeal) {
			const maxShield = Math.round(scene.hero.maxHp * 0.2 * rank);
			scene.heroBarrier.add(Math.min(heal - effectiveHeal, Math.max(0, maxShield - scene.heroBarrier.total)));
		}
		scene.waterskin -= dropsNeeded;
		scene.say(t('port.log.drinkwaterskin', { heal: effectiveHeal }), 'positive');
		return true;
	}
	let id = scene.requestedItemId && ids.includes(scene.requestedItemId) ? scene.requestedItemId : ids[0];
	if (!scene.requestedItemId && hurt && ids.includes('potion')) id = 'potion';
	else if (!scene.requestedItemId && hurt && ids.includes('potionHealing')) id = 'potionHealing';
	else if (!scene.requestedItemId && ids.includes('potionStrength')) id = 'potionStrength';
	else if (!scene.requestedItemId && !hurt && (id === 'potion' || id === 'potionHealing') && ids.length === 1) {
		scene.say(t('port.log.savedraught'));
		return false;
	}
	if (id === 'potionDivineInspiration' && scene.startDivineInspiration) return scene.startDivineInspiration(scene.requestedItemInstanceId);
	if (id === 'potionDragonsBreath' && scene.startDragonsBreath) return scene.startDragonsBreath(scene.requestedItemInstanceId);
	if (id === 'potionMastery' && scene.startMasteryPick) return scene.startMasteryPick(scene.requestedItemInstanceId);
	scene.bag.remove(id, 1, scene.requestedItemInstanceId);
	//Quaffs whose Java `apply()` never calls `identify()` stay anonymous through
	//the shared dispatch (`Potion.setKnown()`'s `!anonymous` gate, R112) - today
	//only the aquatic elixir; the UnstableBrew's anonymized rolls pass their own
	//flag from its drink flow instead of routing through here.
	scene.applyPotionEffect(id, { anonymous: POTION_QUAFF_ANONYMOUS.has(id) });
	//`Potion.drink()`'s tail (v3.3.8): `Talent.onPotionUsed()` for every
	//non-anonymous quaff. Identification anonymity above is separate from
	//`Potion.anonymous`: exotics and elixirs inherit the ordinary drink flow,
	//so they fire the drinking talents even though the aquatic elixir
	//identifies no class. Strength/Experience drink with talentFactor 2.
	applyLiquidWillpower(scene, id === 'potionStrength' || id === 'potionExperience' ? 2 : 1);
	return true;
}

/** `Talent.onPotionUsed()`'s `LIQUID_WILLPOWER` half (`actors/hero/Talent.java`, tag
 * `v3.3.8`): `round(factor * HT * (0.030f + 0.035f*points))` shield through
 * `Barrier.setShield` (keeps the larger shield and resets the fractional decay).
 * Java fires it at both potion call sites - `Potion.drink()` and `Potion.onThrow()`
 * (the hero's thrown flask; the well/chasm drop returns before it, and a cooked
 * Blandfruit routes through `potionAttrib.shatter()` alone, so neither of those
 * fires it here either). Every base potion's own talentChance is 1, so the
 * `Random.Float() < talentChance` gate always passes; the brews' fractional
 * output chances and the exotic pickers' own `Talent.onPotionUsed` tails keep
 * their per-item shapes where those flows exist. Rank zero never shields. */
export function applyLiquidWillpower(scene: ConsumableContext, factor: number): void {
	const willpower = scene.talentRank('liquid_willpower');
	if (willpower <= 0) return;
	const rate = Math.fround(Math.fround(0.030) + Math.fround(Math.fround(0.035) * willpower));
	const amount = Math.round(Math.fround(Math.fround(factor * scene.hero.maxHp) * rate));
	if (scene.setHeroBarrier) scene.setHeroBarrier(amount);
	else if (scene.heroBarrier.total < amount) scene.heroBarrier.add(amount - scene.heroBarrier.total);
}
