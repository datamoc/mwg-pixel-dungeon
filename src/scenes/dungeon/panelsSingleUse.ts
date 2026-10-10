import { PickedUpItems } from '../../ui/pickedUpItem';
import { branchAt } from '../../branches';
import { simulationRandom } from '../../adapters/mwgRandom';
import { runDrawFloat, runDrawInt, runDrawNormal, runPickElement } from '../../adapters/gameSimulation';
import { idProgressFor } from './passiveId';
import { restoreDocuments } from '../../journal/document';
import { masteredItemsFor } from '../../items/mastery';
import { metamorphedFor } from '../../items/metamorphosis';
import { WandCharges } from '../../items/wandChargePool';
import { heroTalentDefinitions } from './metamorphScroll';
import { divineStateFor } from '../../items/divineInspiration';
import { recoverFromFear } from '../../simulation/fear';
import { Char } from '../../simulation/charState';
import type { DungeonScene } from '../dungeonScene';
import type { SaveShape } from './shared';
import { restoreHeroDisguise } from './heroDisguiseSave';
import { fallenItemStore } from './fallenItems';
import { growRegrowthBomb } from './regrowthBomb';
import { showHeroWindow } from '../../ui/heroWindow';
import { buffInfo } from '../../ui/buffInfo';
import { recallTrackedPortId } from '../../items/scrollEffects';
import { getCurse } from '../../items/itemCurses';
import { missileFlightArt } from '../../items/missiles';
import { showBuffInfoWindow } from '../../ui/buffInfoWindow';
import { potDropped } from './shatteredPot';
import { sealIconVisible, type SealIconState } from '../../simulation/sealShield';
import { InventoryWindow } from '../../ui/inventoryWindow';
import { InventoryDock } from '../../ui/inventoryDock';
import { inventoryDocked } from '../../ui/interfaceMode';
import { uiMode } from '../../settings';
import { Container, Graphics, Rectangle, Sprite, Texture } from 'mwg/two-d/pixi-interop';
import { inspectObject } from '../../ui/cellObjects';
import { createBossBarSkin, setSkinVisible, setSkullBleeding, type BossBarSkin } from '../../ui/bossBar';
import { Actors, Bar, Blob, Button, Game, Label, Random, Roguelike, Rpg, Window, WindowStack, theme } from 'mwg';
import { MISSILE_MAX_DURABILITY } from '../../items/missiles';
import { cureHeroBuffs, shatterPotionAt } from '../../items/potionEffects';
import { aimBombFlow, useBomb as useItemBomb, type BombAimContext } from '../../items/bombs';
import { detonateBomb, type BombEffectsContext, type CharacterDamageOptions } from '../../items/bombEffects';
import { sourceElementResisted } from '../../simulation/buffs';
import { isBagId } from '../../items/bags';
import { isResurrectKeepCandidate, partitionResurrectKeeps } from '../../items/resurrect';
import { useStoneOfAggression as useItemStoneOfAggression, useStoneOfAugmentation as useItemStoneOfAugmentation, useStoneOfBlast as useItemStoneOfBlast, useStoneOfBlink as useItemStoneOfBlink, useStoneOfClairvoyance as useItemStoneOfClairvoyance, useStoneOfDeepSleep as useItemStoneOfDeepSleep, useStoneOfEnchantment as useItemStoneOfEnchantment, useStoneOfFear as useItemStoneOfFear, useStoneOfFlock as useItemStoneOfFlock, useStoneOfShock as useItemStoneOfShock } from '../../items/stones';
import { appearanceKindOf } from '../../items/alchemy';
import { openAlchemySlots, type AlchemySlotsContext } from '../../items/alchemySlots';
import { createAlchemyWindowHost } from '../../ui/alchemyWindow';
import { applyDefenderDamageCurves } from '../../simulation/defenderDamageCurves';
import { shadowCloneArmorProc } from '../../simulation/rogueAbilities';
import { absorbCreatureShields } from '../../simulation/allyShields';
import { rollGeneratedAffix } from '../../items/itemKinds';
import { ENCHANT_TABLE, GLYPH_TABLE } from '../../items/itemAffixes';
import { ringBonusLevel, ringDef, ringElementsBuffDurationMultiplier, ringFurorMultiplier, ringHasteMultiplier, type EquippedRing } from '../../items/ringModifiers';
import { capitalize, has, t, titleCase } from '../../i18n/index';
import { SPD_STATUS_COLOR } from '../../ui/spdTheme';
import { GameLog } from '../../ui/gameLog';
import { Compass } from '../../ui/compass';
import { BadgeBannerLayer } from '../../ui/badgeBanner';
import { SpdToolbar } from '../../ui/toolbar';
import { StatusPane } from '../../ui/statusPane';
import { DungeonHud } from '../../ui/dungeonHud';
import { lightCloakArtifactBonus, lightCloakRechargeRate } from '../../talentEffects';
import { resetPortedRun } from '../../spdLevelGen/gameBridge';
import { spawnTrapSpecks } from '../../ui/effectBursts';
import { runState } from '../../runState';
import { isChallengeEnabled, restoreRunChallenges } from '../../challenges';
import { CLASS_TALENTS, TALENT_TIERS, armorTalentDefinitions, hasClassTier3Row, subclassTalentDefinitions, talentDescKey, talentTitleKey, type TalentDefinition } from '../../talents';
import { powerOfManyDamageFactor, recallTrackerDuration } from '../../simulation/clericSpells';
import { ARMOR_CHARGE_START, armorAbilitiesFor, armorAbilityDef, armorAbilityKey, isKnownArmorAbility } from '../../armorAbilities';
import { prismaticGuardMaxHp } from '../../simulation/prismatic';
import { ignoresCrystalGuardianBeckon } from '../../simulation/crystalSpire';
import { markRingTypesKnown } from '../../simulation/ringKnow';
import { restoreMindFormDiscoveries } from '../../items/mindFormDiscovery';
import { markPotionKindsKnown } from '../../items/potionKnow';
import { isWandType, setStaffImbue } from '../../items/wands';
import { CLASSES } from '../../classes';
import { showChallengesWindow, showChoiceWindow } from '../../ui/portWindows';
import { rollUnstableBrewDrink, rollUnstableBrewShatter, useBrewFlow, type BrewFlowContext } from '../../simulation/brews';
import { useHoneypotFlow, type HoneypotFlowContext } from '../../items/honeypot';
import { useAnkhFlow, type AnkhContext } from '../../items/selfUse';
import { isRemainsId, keepBiggerPhysicalEmpower, REMAINS_IDS, useRemainsFlow, type RemainsContext } from '../../items/remainsUse';
import { Banner } from '../../ui/banner';
import { showDefeatPanel as showDefeatPanelUi, showVictoryPanel as showVictoryPanelUi } from '../../ui/endPanels';
import { createItemPickerWindow } from '../../ui/itemPicker';
import { itemFrameFor } from '../../ui/itemFrame';
import { itemDescription } from '../../items/displayName';
import { createTalentInfoWindow, talentTierPane } from '../../ui/talentPane';
import { burstTalentStars } from '../../ui/talentUpgradeEffects';
import { distributeRandomTalentPoints } from '../../simulation/talentShuffle';
import { ScrollBox } from 'mwg/two-d/ui';
import { appearanceItemFrame } from '../../items/appearanceFrames';
import { CLASS_ARMOR_ID_BY_CLASS, isClassArmorId, weaponCombat } from '../../items/catalog';
import { MWL_HERO_BASE_STATS, mwlItemEffectValue } from '../../mwlContent';
import { useAlchemizeFlow, useStylusFlow, type AlchemizeContext, type StylusContext } from '../../items/spells';
import { useStoneById as routeStoneAction, type StoneActionContext } from '../../items/stoneActions';
import { setWandmakerQuestType, setWandmakerQuestWands, wandmakerQuestType } from '../../spdLevelGen/wandmaker';
import { WATER } from '../../dungeonConstants';
import { BUFF_DURATION, addBuff, doomDamage, npcHasNoOpDamageAndBuff, setAnnounceBuff, setAttachBacklash, setBuffDurationModifier, type BuffId, type Creature, type GroundItem, type Step } from '../../combat';
import { BOSSES } from '../../monsters';
import { APPEARANCE_TABLES, AUGMENT_OPTIONS, BLACKSMITH_QUEST, IMP_QUEST, SAD_GHOST_QUEST, SPD_LEVEL_CURVE, SUBCLASS_OPTIONS, SUBCLASS_TRACK, WANDMAKER_QUEST } from './shared';
import { armorSpeedCostFactor, heroWeaponEncumbrance } from './strengthGear';
import { heroAttackDelay } from '../../simulation/heroSkills';
import { addBossScore, scoreStateFor } from '../../rankings';

/**
 * Java's `RemainsItem` subclasses (`items/remains/`, tag `v3.3.8`) whose presence in
 * `belongings` earns `HAPPY_END_REMAINS` at the surface win - modeled in this port as
 * `items/remainsUse.ts`'s six signature items, so the surface-win gate below is live and
 * fillable.
 */
const PORTED_REMAINS_IDS: readonly string[] = REMAINS_IDS;

/** `DM300`'s buff-class duration resistances (`DM300.java` 676-683, tag `v3.3.8`): `Char.resist()`'s static 50% per matching class, at the shared `resistedBuffDuration` boundary. */
const DM300_RESISTED_BUFFS: ReadonlySet<string> = new Set(['terror', 'charm', 'vertigo', 'cripple', 'chill', 'frost', 'roots', 'slow']);

/**
 * `WndEnergizeItem.energize()`'s identify tail (`windows/WndEnergizeItem.java:168`, tag `v3.3.8`), shared by the
 * two ways an item gets scrapped here: the Alchemize cast (`energize()`'s GameScene branch, which runs
 * `item.identify()` before its `GLog`) and the alchemy window's `+` (`AlchemyScene.showIdentify`, guarded on
 * unidentified - identifying twice is a no-op either way). For potions `Potion.identify -> setKnown` marks the
 * CLASS run-wide, and since the instance is about to leave the bag that class record is the part that survives;
 * for everything else only the instance flag survives (R112).
 */
function identifyEnergized(
	scene: DungeonScene,
	target: { id: string; instanceId?: string | undefined; identified?: boolean },
): void {
	target.identified = true;
	if (target.id.startsWith('potion')) markPotionKindsKnown(scene, [target.id]);
}

/** DungeonScene methods, moved verbatim from `dungeonScene.ts` (group `panelsSingleUse`). Each takes the scene as 	his`;
 * `dungeonScene.ts` merges them back onto the class prototype. */
export const panelsSingleUseMethods = {
	loadRun(this: DungeonScene): void {
		const data = this.saves.load('run');
		if (!data) {
			this.say(t('port.log.nosave'), 'negative');
			return;
		}
		const s = data.state;
		// The scene may currently hold a different run. Never capture it under the loaded depth
		// while `enterLevel` tears it down; replace the entire floor-state cache first.
		this.activeFloorDepth = null;
		this.floorStates = new Map(s.floors ?? []);
		const fallenStore = fallenItemStore(this);
		fallenStore.clear();
		for (const [depth, entries] of s.fallenItems ?? []) fallenStore.set(depth, entries);
		resetPortedRun();
		//`Dungeon.loadGame`: the run keeps the challenges it started with, not whatever the setup screen says now.
		restoreRunChallenges(s.challengeIds);
		this.runSeedLong = s.runSeedLong ? BigInt(s.runSeedLong) : BigInt(s.runSeed ?? this.runSeed);
		this.runSeed = Number(this.runSeedLong % 4294967296n) >>> 0;
		this.runSeedLabel = s.runSeedLong ?? String(this.runSeed);
		this.seededRun = s.seededRun ?? false;
		if (s.appearances) this.appearances = Actors.Appearances.fromJSON(APPEARANCE_TABLES, s.appearances);
		this.depth = s.depth;
		this.deepestDepth = Math.max(this.depth, s.deepestDepth ?? this.depth);
		this.mobsToChampion = s.mobsToChampion ?? 0;
		this.branch = (s.branch ?? (s.miningBranchActive ? 1 : 0)) === 1 ? branchAt(this.depth) : null;
		this.vaultStash = s.vaultStash ?? null;
		this.heroStr = s.str ?? MWL_HERO_BASE_STATS.strength;
		this.alchemyEnergy = s.alchemyEnergy ?? 0;
		this.reclaimedTrap = s.reclaimedTrap ?? null;
		this.heroAttackSkill = s.attackSkill ?? MWL_HERO_BASE_STATS.attackSkill;
		this.heroDefenseSkill = s.defenseSkill ?? MWL_HERO_BASE_STATS.defenseSkill;
		this.talentAccuracy = s.talentAccuracy ?? 0;
		this.talentEvasion = s.talentEvasion ?? 0;
		this.talentRanks = Object.fromEntries(s.talents ?? []);
		this.heroBarrier = s.heroBarrierState
			? Actors.Barrier.fromJSON(s.heroBarrierState)
			: new Actors.Barrier();
		this.ascendedBarrier = s.ascendedBarrierState
			? Actors.Barrier.fromJSON(s.ascendedBarrierState)
			: new Actors.Barrier();
		this.ascendedTurns = s.ascendedTurns ?? 0;
		this.ascendedSpellCasts = s.ascendedSpellCasts ?? 0;
		this.ascendedFlashCasts = s.ascendedFlashCasts ?? 0;
		this.ascendedDivineCast = s.ascendedDivineCast ?? false;
		this.trinityForm = s.trinityForm ?? null;
		this.trinityTurns = s.trinityTurns ?? 0;
		this.trinityBodyAffix = s.trinityBodyAffix ?? null;
		this.trinityBodyGlyph = s.trinityBodyGlyph ?? null;
		this.trinitySpiritEffect = s.trinitySpiritEffect ?? null;
		this.trinityStoredBody = s.trinityStoredBody ?? null;
		this.trinityStoredSpirit = s.trinityStoredSpirit ?? null;
		this.trinityMindEffect = s.trinityMindEffect ?? null;
		this.boomerangReturns = (s.boomerangReturns ?? (s.boomerangReturn ? [s.boomerangReturn] : [])).map((pending) => ({
			...pending,
			branch: pending.branch ?? false,
			spawnedForEffect: pending.spawnedForEffect ?? false,
			inFlight: false,
		}));
		this.skeletonKeyTracker = s.skeletonKeyTracker ?? null;
		this.livingEarthArmor = s.livingEarthArmor ?? 0;
		this.livingEarthWandLevel = s.livingEarthWandLevel ?? 0;
		this.earthrootArmor = (s.earthrootArmorLevel ?? 0) > 0 ? { level: s.earthrootArmorLevel!, pos: s.earthrootArmorPos ?? -1 } : null;
		this.hero.barkskinLevel = s.barkskinLevel;
		this.hero.barkskinInterval = s.barkskinInterval;
		this.hero.barkskinCooldown = s.barkskinCooldown;
		this.regrowthTotalChargesUsed = s.regrowthTotalChargesUsed ?? 0;
		this.regrowthChargesOverLimit = s.regrowthChargesOverLimit ?? 0;
		if (!s.heroBarrierState && s.heroShield) this.heroBarrier.add(s.heroShield);
		this.barrierPartialLoss = s.barrierPartialLoss ?? 0;
		this.heroBarrierDelay = s.heroBarrierDelay ?? 0;
		this.regeneration = { partial: s.regenPartial ?? 0, lockLeft: s.lockedFloorLeft ?? null, lockCarry: 0 };
		this.blockingBarrier = s.blockingBarrierState
			? Actors.Barrier.fromJSON(s.blockingBarrierState)
			: new Actors.Barrier();
		if (!s.blockingBarrierState && (s.blockingShieldLeft ?? 0) > 0) {
			//Pre-two-pool saves kept Blocking's share inside the shared pool: carve it back
			//out so totals are preserved exactly across the migration.
			const moved = Math.min(s.blockingShieldLeft ?? 0, this.heroBarrier.total);
			this.heroBarrier.absorb(moved);
			if (moved > 0) this.blockingBarrier.add(moved);
		}
		this.blockingTurnsLeft = s.blockingTurnsLeft ?? 0;
		this.sealBarrier = s.sealBarrierState
			? Actors.Barrier.fromJSON(s.sealBarrierState)
			: new Actors.Barrier();
		this.sealState = { cooldown: 0, turnsSinceEnemies: 0, initialShield: 0, ...(s.sealState ?? {}) };
		//Pre-seal saves have no record either way; treat a Warrior's pre-existing run as unsealed
		//rather than guessing whether the equipped armor is still the original starting piece.
		this.armorSealed = s.armorSealed ?? false;
		this.armorSealLevel = this.armorSealed ? s.armorSealLevel ?? 0 : 0;
		this.stealthTalentTicks = s.stealthTalentTicks ?? 0;
		this.empoweredZaps = s.empoweredZaps ?? 0;
		this.inscribedPowerZaps = s.inscribedPowerZaps ?? 0;
		this.enhancedRingsTurns = s.enhancedRingsTurns ?? 0;
		this.seerShotCooldown = s.seerShotCooldown ?? 0;
		this.seerCells = new Map((s.seerCells ?? []) as [number, number][]);
		this.cloakChargeProgress = s.cloakChargeProgress ?? 0;
		this.cloakStealthTurnsToCost = s.cloakStealthTurnsToCost ?? 0;
		this.natureBerriesDropped = s.natureBerriesDropped ?? 0;
		this.berryCounter = s.berryCounter ?? 0;
		this.burningIncrement = s.burningIncrement ?? 0;
		this.intuitionTracker = s.intuitionTracker ?? false;
		this.wandBonusDamage = s.wandBonusDamage ?? 0;
		this.physicalBonusDamage = s.physicalBonusDamage ?? 0;
		this.physicalBonusAttacks = s.physicalBonusAttacks ?? 0;
		this.patientStrikeReady = s.patientStrikeReady ?? false;
		this.holdFastX = s.holdFastX ?? null;
		this.holdFastY = s.holdFastY ?? null;
		this.preciseAssaultReady = s.preciseAssaultReady ?? false;
		this.healingEvasionTurns = s.healingEvasionTurns ?? 0;
		this.sungrassHealing = s.sungrassHealing ?? 0;
		this.sungrassPartial = s.sungrassPartial ?? 0;
		this.aquaHealingLeft = s.aquaHealingLeft ?? 0;
		this.healingLeft = s.healingLeft ?? 0;
		//Pre-`healingPercent` saves with an active heal were always on the potion's 25%.
		this.healingPercent = s.healingPercent ?? (this.healingLeft > 0 ? 0.25 : 0);
		this.healingFlat = s.healingFlat ?? 0;
		this.healingLimited = s.healingLimited ?? false;
		this.sungrassPos = s.sungrassPos ?? -1;
		this.deathlessFuryUsed = s.deathlessFuryUsed ?? false;
		this.momentumState = {
			attached: s.momentumState?.attached ?? false,
			stacks: s.momentumState?.stacks ?? 0,
			freerunTurns: s.momentumState?.freerunTurns ?? 0,
			freerunCooldown: s.momentumState?.freerunCooldown ?? 0,
			//Java's Momentum.restoreFromBundle does not bundle movedLastTurn; it remains false.
			movedLastTurn: false,
		};
		this.rageState = { mode: 'normal', power: 0, powerLossBuffer: 0, levelRecovery: 0, turnRecovery: 0, zeroHp: false, ...(s.rageState ?? {}) };
		//`SnipersMark.restoreFromBundle` (`SnipersMark.java`, tag `v3.3.8`): object, bonus, turns.
		this.sniperMark = s.sniperMark ? { ...s.sniperMark } : null;
		this.spiritBowAugment = s.spiritBowAugment ?? 'none';
		this.rageBarrier = s.rageBarrierState ? Actors.Barrier.fromJSON(s.rageBarrierState) : new Actors.Barrier();
		this.weaponLevel = s.weaponLevel;
		this.weaponTier = s.weaponTier ?? 1;
		this.armorLevel = s.armorLevel;
		this.armorTier = s.armorTier ?? 1;
		this.weaponId = s.weaponId ?? 'startingWeapon';
		this.weaponInstanceId = s.weaponInstanceId;
		this.weaponSourceClass = (s as { weaponSourceClass?: string }).weaponSourceClass ?? this.weaponId;
		this.armorId = s.armorId ?? 'clothArmor';
		this.armorInstanceId = s.armorInstanceId;
		this.armorSourceClass = (s as { armorSourceClass?: string }).armorSourceClass ?? this.armorId;
		this.weaponAffix = s.weaponAffix ?? null;
		//Older saves carried no independent equipped-item curse bit. Their former equip gate
		//treated a cursed enchant/glyph as the binding state, so use that only as a migration
		//fallback; all saves written now persist `weaponCursed`/`armorCursed` separately.
		this.weaponCursed = s.weaponCursed ?? Boolean(getCurse(this.weaponAffix ?? ''));
		this.weaponCursedKnown = s.weaponCursedKnown ?? false;
		//`Swiftness` exists in real Java only as an armor glyph (`Armor.Glyphs.Swiftness` -
		//checked tag `v3.3.8`: no `Weapon.Enchantments.Swiftness` class at all); this port
		//previously modeled a phantom 0.9x weapon version too, now removed with no equivalent
		//to map to, so a pre-correction weapon `swiftness` id is dropped rather than kept.
		if (this.weaponAffix === 'swiftness') this.weaponAffix = null;
		this.weaponCurseDurability = s.weaponCurseDurability ?? 100;
		this.weaponAugment = s.weaponAugment ?? null;
		this.armorAugment = s.armorAugment ?? null;
		this.qualifiedForRandomVictory = s.qualifiedForRandomVictory ?? false;
		this.bowAugment = s.bowAugment ?? null;
		//`SnipersMark.storeInBundle`/`restoreFromBundle` keep the target id and the bonus; the mark's remaining clock rides the buff itself.
		this.sniperMark = s.sniperMark ?? null;
		this.charmTargets = new Map(s.charmTargets ?? []);
		this.charmIgnoreNextHit = new Set(s.charmIgnoreNextHit ?? []);
		this.armorGlyph = s.armorGlyph ?? null;
		this.armorCursed = s.armorCursed ?? Boolean(getCurse(this.armorGlyph ?? ''));
		this.armorCursedKnown = s.armorCursedKnown ?? false;
		//A save written before the real armor abilities carries the invented `warding`/`arcane`
		//capstone (see `SUBCLASS_TRACK`); those ids are not abilities any more, so they are dropped
		//and the hero can choose a real one at the next King's Crown. `ratmogrify` and every real
		//ability id survive.
		this.armorAbility = s.armorAbility && isKnownArmorAbility(s.armorAbility) ? s.armorAbility : null;
		this.armorCharge = s.armorCharge ?? (this.armorAbility ? ARMOR_CHARGE_START : 0);
		this.endureTurns = s.endureTurns ?? 0;
		this.endureEnduring = s.endureEnduring ?? false;
		this.endureBanked = s.endureBanked ?? 0;
		this.endureHits = s.endureHits ?? 0;
		this.doubleJumpTurns = s.doubleJumpTurns ?? 0;
		this.naturesPowerTurns = s.naturesPowerTurns ?? 0;
		this.naturesPowerExtensions = s.naturesPowerExtensions ?? 0;
		//Java's 0.01-duration latch never survives a save/load round trip (it acts out
		//immediately on restore), so an armed latch in an old save is dropped, not honored.
		this.doubleMarkArmed = false;
		this.warpBeacon = s.warpBeacon ? { ...s.warpBeacon } : null;
		//`Fragile` never existed in real Java (the 8th armor curse is `Stench` - see the
		//affix-table comment); saves from before the correction carry it here and on bag
		//items, so both migrate to `stench` on load rather than silently losing their curse.
		if (this.armorGlyph === 'fragile') this.armorGlyph = 'stench';
		this.kineticStored = s.kineticStored ?? 0;
		this.elementalFurrow = s.elementalFurrow ?? 0;
		this.timeBubbleTurns = s.timeBubbleTurns ?? 0;
		this.superNova = s.superNova ?? null;
		this.gravityChaos = s.gravityChaos ?? null;
		this.timeBubblePresses = new Set(s.timeBubblePresses ?? []);
		this.mnemonicExtended = s.mnemonicExtended ?? [];
		this.hourglassFreeze = s.hourglassFreeze ?? false;
		this.hourglassTurnsToCost = s.hourglassTurnsToCost ?? mwlItemEffectValue('hourglass', 'turnsToCost');
		this.waterskin = s.waterskin;
		this.hunger = s.hunger;
		this.hungerPartialDamage = s.hungerPartialDamage ?? 0;
		this.ammo = s.ammo;
		this.ammoSourceClass = s.ammoSourceClass ?? CLASSES[this.heroClass].special.sourceClass ?? '';
		this.ammoTippedSeed = (s as { ammoTippedSeed?: string }).ammoTippedSeed;
		this.ammoDurability = s.ammoDurability ?? MISSILE_MAX_DURABILITY;
		this.missileLevel = s.missileLevel ?? 0;
		//A pre-2026-09-16 save holds Java-style numeric set ids; the keys are stringified on load,
		//or a numeric key would never match a string lookup and the dust rule would silently stop.
		this.ammoSetId = s.ammoSetId === undefined ? '' : String(s.ammoSetId);
		this.missileThresholds = new Map((s.missileThresholds ?? []).map(([setId, level]) => [String(setId), level]));
		this.dustSpawnPower = s.dustSpawnPower ?? 0;
		this.frostWand = s.frostWand;
		this.wandType = s.wandType ?? (this.frostWand ? 'frost' : 'magicMissile');
		this.ghostSpawned = s.ghostSpawned;
		this.ghostType = s.ghostType;
		this.wandmakerSpawned = s.wandmakerSpawned;
		this.wandmakerType = s.wandmakerQuestType ?? 0;
		setWandmakerQuestWands(s.wandmakerWands ?? null);
		if (this.wandmakerType !== 0) setWandmakerQuestType(this.wandmakerType);
		this.shopStocks.clear();
		this.shopBuybackShelves.clear();
		this.shopSpawnedDepths = new Set(s.shopSpawnedDepths ?? (s.shopkeeperSpawned ? [6] : []));
		for (const [depth, shop] of s.shops ?? []) {
			this.shopSpawnedDepths.add(depth);
			//Rebuilt at exactly the saved counts - never through `shopStockFor`, whose
			//first-touch seeding would resurrect a shelf the save recorded depleted.
			const stock = new Actors.Inventory();
			if (shop.potions > 0) stock.add({ id: 'potion', quantity: shop.potions, stackable: true, identified: true });
			if (shop.identifies > 0) stock.add({ id: 'scrollIdentify', quantity: shop.identifies, stackable: true, identified: true });
			this.shopStocks.set(depth, stock);
			this.shopBuybackShelves.set(depth, (shop.buyback ?? []).slice(0, 3));
		}
		this.shopkeeperWarned = s.shopkeeperWarned ?? false;
		this.blacksmithSpawned = s.blacksmithSpawned ?? this.blacksmithSpawned;
		this.impSpawned = s.impSpawned ?? this.impSpawned;
		//Java persists `Imp.Quest.alternative`; this is the port's equivalent 5/4-token variant.
		this.impNeed = s.impNeed ?? this.impNeed;
		//Java bundles `Imp.Quest.reward`; older port saves generated it at turn-in and have no field.
		this.impReward = s.impReward ?? null;
		this.limitedDrops = Object.fromEntries(s.limitedDrops ?? []);
		//Pre-bag saves carry no flags; velvet is the `initHero()` invariant, and any shop
		//already visited will not rebuild its shelf (see the load path above), so it cannot
		//re-offer what it already sold.
		this.droppedBags = (s.droppedBags ?? ['velvetPouch']).filter(isBagId);
		this.wealthTriesToDrop = s.wealthTriesToDrop ?? -1;
		//R015: older saves predate the score tables and start them fresh.
		const scores = scoreStateFor(this);
		scores.questScores = [0, 1, 2, 3, 4].map((i) => s.questScores?.[i] ?? 0);
		scores.bossScores = [0, 1, 2, 3, 4].map((i) => s.bossScores?.[i] ?? 0);
		scores.goldCollected = s.goldCollected ?? 0;
		scores.floorsExplored = { ...(s.floorsExplored ?? {}) };
		this.wealthDropsToEquip = s.wealthDropsToEquip ?? -1;
		this.suckerPunchTargets = new Set(s.suckerPunchTargets ?? []);
		this.upgradeScrollDrops = s.upgradeScrollDrops ?? 0;
		this.trinketCatalystDropped = s.trinketCatalystDropped ?? false;
		this.cookingHpCount = s.cookingHpCount ?? 0;
		//`Journal.restore` (`Document.restore`): older saves carry no documents and reopen a
		//fresh journal on load.
		restoreDocuments(s.documents);
		this.blacksmithAlternative = s.blacksmithAlternative ?? this.blacksmithAlternative;
		this.blacksmithQuestType = s.blacksmithQuestType ?? this.blacksmithQuestType;
		//A save from before the entry prompt existed and already inside the quest keeps its access.
		this.blacksmithQuestStarted = s.blacksmithQuestStarted ?? (s.blacksmithQuestType !== undefined ? false : this.quests.status('blacksmith') === 'active');
		this.blacksmithFavor = s.blacksmithFavor ?? 0;
		this.blacksmithBossBeaten = s.blacksmithBossBeaten ?? false;
		this.hallsBossSealed = s.hallsBossSealed ?? false;
		this.cavesBossSealed = s.cavesBossSealed ?? false;
		this.sewerBossSealed = s.sewerBossSealed ?? false;
		this.cityBossSealed = s.cityBossSealed ?? false;
		this.bossUnsealedDepths = new Set(s.bossUnsealedDepths ?? []);
		this.tenguFightStarted = s.tenguFightStarted ?? false;
		this.qualifiedForBossChallenge = (s as { qualifiedForBossChallenge?: boolean }).qualifiedForBossChallenge ?? false;
		this.qualifiedForBossRemains = (s as { qualifiedForBossRemains?: boolean }).qualifiedForBossRemains ?? false;
		this.resurrectPending = (s as { resurrectPending?: boolean }).resurrectPending ?? false;
		this.interfaceSize = ((s as { interfaceSize?: number }).interfaceSize === 1 ? 1 : 0);
		this.quickslots = ((s as { quickslots?: ({ id: string; instanceId?: string } | null)[] }).quickslots ?? [null, null, null, null, null, null]).slice(0, 6);
		while (this.quickslots.length < 6) this.quickslots.push(null);
		this.weaponCharge = (s as { weaponCharge?: number }).weaponCharge ?? 2;
		this.weaponPartialCharge = (s as { weaponPartialCharge?: number }).weaponPartialCharge ?? 0;
		this.spinSpins = (s as { spinSpins?: number }).spinSpins ?? 0;
		this.spinTurns = (s as { spinTurns?: number }).spinTurns ?? 0;
		this.cleaveFreeTurns = (s as { cleaveFreeTurns?: number }).cleaveFreeTurns ?? 0;
		this.guardTurns = (s as { guardTurns?: number }).guardTurns ?? 0;
		this.comboClobberUsed = (s as { comboClobberUsed?: boolean }).comboClobberUsed ?? false;
		this.monk.energy = (s as { monkEnergy?: number }).monkEnergy ?? 0;
		this.monkEnsureBuff();
		this.comboParryUsed = (s as { comboParryUsed?: boolean }).comboParryUsed ?? false;
		this.comboInitialTime = (s as { comboInitialTime?: number }).comboInitialTime ?? 0;
		this.swordDanceTurns = (s as { swordDanceTurns?: number }).swordDanceTurns ?? 0;
		this.defensiveStanceTurns = (s as { defensiveStanceTurns?: number }).defensiveStanceTurns ?? 0;
		this.chargedShotArmed = (s as { chargedShotArmed?: boolean }).chargedShotArmed ?? false;
		this.clAbilityWeaponClass = (s as { clAbilityWeaponClass?: string | null }).clAbilityWeaponClass ?? null;
		this.clAbilityWeaponInstanceId = (s as { clAbilityWeaponInstanceId?: string }).clAbilityWeaponInstanceId ?? undefined;
		this.clAbilityTurns = (s as { clAbilityTurns?: number }).clAbilityTurns ?? 0;
		//Pre-2026-09-19 saves may carry `clTriggerTurns` (the deleted second tracker);
		//it is ignored, not restored - the single ability tracker above is the whole state.
		this.heroActionClock = (s as { heroActionClock?: number }).heroActionClock ?? 0;
		this.recentHitClocks = (s as { recentHitClocks?: number[] }).recentHitClocks ?? [];
		this.blacksmithPickaxeAvailable = s.blacksmithPickaxeAvailable ?? false;
		this.blacksmithPickaxeFree = s.blacksmithPickaxeFree ?? false;
		this.blacksmithReforges = s.blacksmithReforges ?? 0;
		this.blacksmithHardens = s.blacksmithHardens ?? 0;
		this.blacksmithUpgrades = s.blacksmithUpgrades ?? 0;
		this.blacksmithSmiths = s.blacksmithSmiths ?? 0;
		this.weaponHardened = s.weaponHardened ?? false;
		this.weaponIdentified = s.weaponIdentified ?? true;
		this.armorIdentified = s.armorIdentified ?? true;
		this.armorHardened = s.armorHardened ?? false;
		this.equippedRing = s.equippedRing ?? null;
		this.equippedRing2 = s.equippedRing2 ?? null;
		markRingTypesKnown(this, s.ringTypesKnown ?? []);
		restoreMindFormDiscoveries(this, s.mindFormDiscoveredTypes ?? []);
		markPotionKindsKnown(this, s.potionKindsKnown ?? []);
		for (const instanceId of s.masteryItems ?? []) masteredItemsFor(this).add(instanceId);
		{ const map = idProgressFor(this); map.clear(); for (const [id, p] of Object.entries(s.idProgress ?? {})) map.set(id, { ...p }); }
		{ const map = metamorphedFor(this); for (const key of Object.keys(map)) delete map[key]; Object.assign(map, s.metamorphedTalents ?? {}); }
		{ const state = divineStateFor(this); state.boosted = [...(s.divineInspiration?.boosted ?? [])]; state.granted = [...(s.divineInspiration?.granted ?? [])]; }
		this.ringHtBonus = s.ringHtBonus ?? 0;
		this.advancement = s.advancement ? Actors.Advancement.fromJSON(SUBCLASS_TRACK, s.advancement) : new Actors.Advancement(SUBCLASS_TRACK);
		//No subclass window is re-opened on load either: the choice belongs to the Tengu's mask, not to a level.
		this.subclassChoiceOpen = false;
		//No armor-ability window is re-opened on load: the choice belongs to the King's Crown
		//(`KingsCrown.WEAR`), not to a level, so there is nothing pending to restore.
		this.armorChoiceOpen = false;
		this.talentOpen = this.subclassChoiceOpen || this.armorChoiceOpen;
		this.itemPickerOpen = false;
		this.itemPickerEntries = [];
		this.itemPickerOnPick = null;
		const classDef = CLASSES[this.heroClass];
		this.heroStats = s.heroStatsState
			? Actors.StatBlock.fromJSON({ base: { accuracy: classDef.accuracy, evasion: MWL_HERO_BASE_STATS.baseEvasion, gold: MWL_HERO_BASE_STATS.baseGold } }, s.heroStatsState)
			: this.heroStats;
		this.heroStats.setBase('gold', s.heroStatsState?.base.gold ?? s.gold);
		//A save from before the per-tier talent-point split (see 	alentPoints`'s own comment)
		//has no 	alentPoints` array, only the old single pool's remaining count
		//(`skillPointsState.points`/`skillPoints`) - dumped into the T1 bucket as a one-time
		//migration, since the old save has no record of which tier those leftover points came
		//from. A save already on the new format just restores its array directly.
		this.talentPoints = s.talentPoints ?? [s.skillPointsState?.points ?? s.skillPoints ?? 0, 0, 0, 0];
		//T4's bucket is new with the real armor abilities: an older save's array is 3 long, and a
		//save from before those existed has no ability either, so its T4 bucket starts at 0.
		while (this.talentPoints.length < 4) this.talentPoints.push(0);
		//Pre-imbue saves carry no staff class; the staff starts on Magic Missile.
		if (isWandType(s.staffImbue)) setStaffImbue(this, s.staffImbue);
		this.itemSerial = s.itemSerial ?? 0;
		if (s.bagState && s.bagDefinitions) {
			this.bag = Actors.Inventory.fromJSON(new Map(s.bagDefinitions), s.bagState);
			for (const item of this.bag.items) {
				const source = s.bagSources?.find((saved) => saved.id === item.id && saved.instanceId === item.instanceId);
				if (source?.sourceClass) (item as typeof item & { sourceClass?: string }).sourceClass = source.sourceClass;
				if (source?.potionAttrib !== undefined) (item as typeof item & { potionAttrib?: string }).potionAttrib = source.potionAttrib;
				if (source?.wealthDropTier !== undefined) (item as typeof item & { wealthDropTier?: 1 | 2 | 3 | 4 }).wealthDropTier = source.wealthDropTier;
				const gearState = item as typeof item & { tier?: number; affix?: string; cursed?: boolean; level?: number; hardened?: boolean; curseInfusionBonus?: boolean; ghostWeapon?: SaveShape['bag'][number]['ghostWeapon']; ghostArmor?: SaveShape['bag'][number]['ghostArmor'] };
				if (source?.level !== undefined) gearState.level = source.level;
				if (source?.tier !== undefined) gearState.tier = source.tier;
				if (source?.affix !== undefined) gearState.affix = source.affix;
				if (source?.cursed !== undefined) gearState.cursed = source.cursed;
				if (source?.hardened !== undefined) gearState.hardened = source.hardened;
				if (source?.curseInfusionBonus !== undefined) gearState.curseInfusionBonus = source.curseInfusionBonus;
				if (source?.ghostWeapon !== undefined) gearState.ghostWeapon = source.ghostWeapon;
				if (source?.ghostArmor !== undefined) gearState.ghostArmor = source.ghostArmor;
				if (source?.sandBags !== undefined) (item as typeof item & { sandBags?: number }).sandBags = source.sandBags;
				if (source?.charges !== undefined) (item as typeof item & { charges?: number }).charges = source.charges;
				if (source?.wandCur !== undefined) (item as typeof item & { wandCur?: number }).wandCur = source.wandCur;
				if (source?.wandPartial !== undefined) (item as typeof item & { wandPartial?: number }).wandPartial = source.wandPartial;
				if (source?.wandMax !== undefined) (item as typeof item & { wandMax?: number }).wandMax = source.wandMax;
				if (source?.cursedKnown !== undefined) (item as typeof item & { cursedKnown?: boolean }).cursedKnown = source.cursedKnown;
				const state = item as typeof item & { usesLeftToIdentify?: number; availableUsesToIdentify?: number; durability?: number; maxDurability?: number; seal?: boolean };
				if (source?.usesLeftToIdentify !== undefined) state.usesLeftToIdentify = source.usesLeftToIdentify;
				if (source?.availableUsesToIdentify !== undefined) state.availableUsesToIdentify = source.availableUsesToIdentify;
				if (source?.durability !== undefined) state.durability = source.durability;
				if (source?.maxDurability !== undefined) state.maxDurability = source.maxDurability;
				if (source?.seal !== undefined) state.seal = source.seal;
				if (source?.blessed !== undefined) (item as typeof item & { blessed?: boolean }).blessed = source.blessed;
				const beacon = item as typeof item & { returnDepth?: number; returnBranch?: number; returnPos?: number; returnX?: number; returnY?: number };
				if (source?.returnDepth !== undefined) beacon.returnDepth = source.returnDepth;
				if (source?.returnBranch !== undefined) beacon.returnBranch = source.returnBranch;
				if (source?.returnPos !== undefined) beacon.returnPos = source.returnPos;
				if (source?.returnX !== undefined) beacon.returnX = source.returnX;
				if (source?.returnY !== undefined) beacon.returnY = source.returnY;
				if (source?.missileSet !== undefined) (item as typeof item & { missileSet?: string }).missileSet = source.missileSet;
				if (source?.tippedSeed !== undefined) (item as typeof item & { tippedSeed?: string }).tippedSeed = source.tippedSeed;
				if (item.id === 'summonElemental' && source?.imbuedElement !== undefined) (item as typeof item & { imbuedElement?: SaveShape['bag'][number]['imbuedElement'] }).imbuedElement = source.imbuedElement;
				//`HolyTome` charge/exp/level (see the save site's comment); only the tome
				//reads these back, so a horn's `charge` saved under the same key is ignored.
				if (item.id === 'holyTome') {
					const tome = item as typeof item & { charge?: number; partialCharge?: number; exp?: number; level?: number; quickSpell?: string | null };
					if (source?.tomeCharge !== undefined) tome.charge = source.tomeCharge;
					if (source?.tomePartialCharge !== undefined) tome.partialCharge = source.tomePartialCharge;
					if (source?.tomeExp !== undefined) tome.exp = source.tomeExp;
					if (source?.tomeLevel !== undefined) tome.level = source.tomeLevel;
					if (source?.tomeQuickSpell !== undefined && source.tomeQuickSpell !== null) tome.quickSpell = source.tomeQuickSpell;
				}
				if (item.id === 'toolkit' && source?.toolkitWarmUpDelay !== undefined) {
					(item as typeof item & { warmUpDelay?: number }).warmUpDelay = source.toolkitWarmUpDelay;
				}
			}
		} else {
			this.bag = new Actors.Inventory();
			for (const item of s.bag) {
				const instanceId = item.instanceId ?? (item.id === 'clothArmor' || item.id === 'armor' || item.id === 'armorReward' || isClassArmorId(item.id) || item.id === 'weaponReward' || item.id.startsWith('ring_') ? this.newItemInstanceId(item.id) : undefined);
				this.bag.add({ ...item, instanceId, stackable: true } as never);
				if (instanceId && s.itemSerial === undefined) this.itemSerial++;
			}
		}
		for (const item of this.bag.items) {
			if ((item as { affix?: string }).affix === 'fragile') (item as { affix?: string }).affix = 'stench';
			//Phantom weapon Swiftness (see the weaponAffix migration above): `swiftness` is only
			//a real id on armor, so a non-armor bag item carrying it is pre-correction residue.
			if ((item as { affix?: string }).affix === 'swiftness'
				&& item.id !== 'clothArmor' && item.id !== 'armor' && item.id !== 'armorReward' && !isClassArmorId(item.id)) delete (item as { affix?: string }).affix;
		}
		this.armorInstanceId ??= this.bag.find(this.armorId)?.instanceId;
		this.gameState = new Rpg.GameState();
		for (const [name, value] of s.switches) this.gameState.setSwitch(name, value);
		//`Hero.buff(AscensionChallenge.class)`'s persistence: Java bundles the buff like any
		//other and it survives a save/load, so this port's own stand-in flag (see
		//`ascensionChallengeActive`'s field comment) does too - `enterLevel()` re-syncs it into
		//`combat.ts` right after this method calls it, below.
		this.ascensionChallengeActive = s.ascensionChallengeActive ?? false;
		//Older port saves have the challenge flag but no separate Stat field; current depth is their best recoverable `highestAscent`.
		this.highestAscent = s.highestAscent ?? (this.ascensionChallengeActive ? this.depth : 0);
		this.roseFirstSummon = s.roseFirstSummon ?? false;
		this.quests = Rpg.QuestLog.fromJSON(
			[SAD_GHOST_QUEST, WANDMAKER_QUEST, BLACKSMITH_QUEST, IMP_QUEST],
			{ stageIndex: s.questStages },
		);
		this.progression = Actors.Progression.fromJSON(SPD_LEVEL_CURVE, s.progressionState ?? { level: s.level, experience: s.experience });
		if (s.charges) {
			this.wandCharges = WandCharges.fromJSON({ max: 4, regenRate: 1 }, { ...s.charges.wand, progress: s.charges.wand.progress > 1 ? s.charges.wand.progress / 12 : s.charges.wand.progress });
			this.tomeCharges = Actors.Charges.fromJSON({ max: 3, regenRate: 20 }, s.charges.tome);
			this.fireCharges = Actors.Charges.fromJSON({ max: 3, current: 0, regenRate: 9999 }, s.charges.fire);
			this.boltCharges = Actors.Charges.fromJSON({ max: 3, current: 0, regenRate: 9999 }, s.charges.bolt);
		}
		this.hero.hp = Math.min(s.hp, s.maxHp);
		this.hero.maxHp = s.maxHp;
		this.hero.buffs = Object.fromEntries(s.buffs ?? []) as Partial<Record<BuffId, number>>;
		//The Stasis ally is re-stored from the saved floor's flagged creature (`restoreFloor`), never carried over from a previous run in this scene.
		this.stasisAlly = undefined;
		restoreHeroDisguise(this.hero, s);
		//Java's Preparation stores its independent `turnsInvis` counter, not only the
		//invisibility buff. Restore it before the derived prep level is synchronized below;
		//old saves have no counter and correctly restart at Preparation level 1.
		this.prepInvisibleTurns = Math.max(0, s.prepInvisibleTurns ?? 0);
		this.hero.deferredDamage = s.deferredDamage ?? 0;
		this.hero.deferredDamageDelay = s.deferredDamageDelay ?? false;
		this.hero.corrosionTurns = s.corrosionTurns;
		this.hero.corrosionDamage = s.corrosionDamage;
		this.hero.prismaticGuardHp = s.prismaticGuardHp ?? undefined;
		if (this.hero.prismaticGuardHp === undefined) delete this.hero.buffs['prismaticGuard'];
		this.hero.shieldOfLightTarget = s.shieldOfLightTarget ?? undefined;
		if (this.hero.shieldOfLightTarget === undefined) delete this.hero.buffs['shieldOfLight'];
		this.hero.recallItemClass = s.recallItemClass ?? undefined;
		if (this.hero.recallItemClass === undefined) delete this.hero.buffs['recallUsed'];
		this.syncHeroFromStats();
		this.momentumSync();
		//Preparation's attack/blink tier is derived from the restored Java `turnsInvis`
		//payload and the restored invisibility buff; rebuild that mirror before the level loads.
		this.syncPreparation();
		//`Hero.restoreFromBundle` keeps `pos`: resume where the run was saved, not on the floor's arrival cell (`enterLevel` falls back to arrival when the cell is
		//no longer passable or occupied, and older saves carry no cell).
		this.loadResumeCell = s.heroCell ? { ...s.heroCell } : null;
		this.enterLevel();
		this.say(t('port.log.loaded', { depth: s.depth, level: s.level }), 'highlight');
	},

	buildInterface(this: DungeonScene): void {
		//StatusPane.java anchors the compact status pane to the bottom-left of the UI camera;
		//the pane's 128x36 native frame is rendered at the port's 2x HUD scale. Its position is
		//reapplied from positionInterface() on every resize so it stays attached to the viewport.
		this.statusPane = new StatusPane(runState.sprites.uiStatusPane, runState.sprites.uiBuffs, runState.sprites.uiLargeBuffs, runState.sprites[this.heroClass], (buff) => this.showBuffInfo(buff));
		this.statusPane.x = 8;
		this.stage.addChild(this.statusPane);
		//GameScene.java's compact top-right chrome is separate from StatusPane: it carries the
		//version, floor label, carried key counters and the entry point for WndGame.
		this.dungeonHud = new DungeonHud(() => this.onAction('gameMenu'), () => this.openJournal(), () => showChallengesWindow(this.gameWindows, false));
		this.stage.addChild(this.dungeonHud);
		//`StatusPane` click -> `WndHero` (`ui/heroWindow.ts`).
		this.statusPane.on('pointertap', () => this.showHeroWindow());

		//StatusPane.java centers the compass around the hero avatar.
		this.compass = new Compass(runState.sprites.uiIcons);
		this.stage.addChild(this.compass);

		this.gameLog = new GameLog(320);
		this.gameLog.x = 8;
		this.gameLog.setInterfaceSize(this.interfaceSize);
		this.stage.addChild(this.gameLog);

		//see announceBuff's comment: the live scene is what turns a landed buff into text
		setAnnounceBuff((creature, id) => this.showStatus(creature, id, SPD_STATUS_COLOR.warning));
		//`Buff.affect`/`append`/`prolong` multiply timed effects by `Char.resist(buffClass)`
		//(`Buff.java:168-193`, tag `v3.3.8`), including RingOfElements' 0.825^bonus factor.
		//This port keeps buff durations as turns-left values on each creature, so apply the ring's
		//factor at the shared attach boundary for represented resisted classes; only the
		//hero can wear a ring here. `DM300`'s own buff-duration resistances complete the
		//mob half: `Char.resist()` (Char.java 1306-1326, tag v3.3.8) halves each matching
		//class, and DM300.java 676-683 is the one v3.3.8 mob with buff-class resistances
		//(the Statue/Eye/YogFist halves are damage-source resistances and ride the
		//dispatch's sourceClassResistHalf/sourceElement options instead).
		setBuffDurationModifier((creature, effect, duration) => {
			if (!Char.isHero(creature) && creature.kind === 'dm300' && DM300_RESISTED_BUFFS.has(effect)) {
				return duration * 0.5;
			}
			return Char.isHero(creature)
				? duration * ringElementsBuffDurationMultiplier(effect, this.effectiveRing(), this.hero.magicImmune, this.trinitySpiritRing())
				: duration;
		});
		//`Elemental.add()` calls `Char.damage(NormalIntRange(HT/2, HT*3/5), buff)` for
		//opposite-element attaches (tag `v3.3.8`). Route the already-rolled amount through
		//the shared damage boundary so Doom, invulnerability, shields, damage hooks and
		//death are handled there instead of subtracting HP at the buff attach seam.
		setAttachBacklash((creature, damage) => {
			this.applyCharacterDamage(creature, damage, { pierceArmor: true, cause: 'foe' });
		});

		//the keybind cheat-sheet used to be concatenated onto the end of the status line,
		//where it was reread every turn for information that never changes. It sits in the
		//corner on its own now; SPD needs no such list because its Toolbar's buttons are the
		//discoverable form of it, which is a later batch (see PORT_COVERAGE.md).
		this.hintLabel = new Label({
			text: t('port.hint.keys'),
			color: theme().color.textDim,
			size: 8,
		});
		this.hintLabel.alpha = 0.55;
		// The pointer toolbar exposes these actions; avoid a second line across its labels.
		this.hintLabel.visible = false;
		this.stage.addChild(this.hintLabel);

		//`Toolbar.java`'s grouped row: six manual quickslots plus search, wait and the
		//backpack. A slot long-press opens the bag to pick that slot's item; tap uses it.
		this.actionBar = new SpdToolbar(
			(action) => {
				if (action === 'inventory') {
					//`Toolbar.btnInventory`: with the docked pane the button toggles the pane, else it opens the bag.
					if (inventoryDocked(this.interfaceSize, uiMode(), Game.current.width, Game.current.height)) this.inventoryDock.shown = !this.inventoryDock.shown;
					else this.inventoryOpen = !this.inventoryOpen;
					this.refreshInventoryPanel();
					this.positionInterface(Game.current.width, Game.current.height);
				} else if (action === 'journal') this.openJournal();
				else this.onAction(action);
			},
			() => this.positionInterface(Game.current.width, Game.current.height),
			{ assignSlot: (slot) => this.openQuickslotPicker(slot) },
		);
		this.stage.addChild(this.actionBar);
		this.pickedUp.destroy({ children: true });
		this.pickedUp = new PickedUpItems();
		this.stage.addChild(this.pickedUp);

		this.inventoryDock = new InventoryDock((entry) => { this.inventoryOpen = true; this.refreshInventoryPanel(); this.inventoryPanel.inspect(entry); });
		this.inventoryDock.visible = false;
		this.stage.addChild(this.inventoryDock);
		this.inventoryPanel = new InventoryWindow(
			(id, instanceId) => this.useItemById(id, instanceId),
			() => { this.inventoryOpen = false; this.quickslotPickSlot = null; this.inventoryPanel.pickHandler = null; this.inventoryPanel.reset(); this.refreshInventoryPanel(); },
			{
				drop: (id, instanceId) => this.dropBagItem(id, instanceId),
				throw: (id, instanceId) => this.throwBagItem(id, instanceId),
				drink: (id, instanceId) => this.drinkBagPotion(id, instanceId),
			},
			{ assignToFree: (id, instanceId) => this.assignBagItemToFree(id, instanceId) },
		);
		this.stage.addChild(this.inventoryPanel);
		this.refreshInventoryPanel();
		//The talent content keeps its SPD-specific layout, but the surrounding modal is a real
		//MWG Window so keyboard ownership, outside-click dismissal and world blocking come from the
		//same WindowStack as every other in-game modal. It is created lazily when first opened.
		this.talentPanel = new Container();
		this.victoryPanel = new Container();
		this.stage.addChild(this.victoryPanel);
		this.victoryPanel.visible = false;
		//BossHealthBar, both layouts (`ui/bossBar.ts`): the small 64x16 and the large 128x30 skins are built once
		//and the scene's `boss*` fields point at the one `refreshHealthBars` selects for the effective interface size.
		this.bossSkins = { small: createBossBarSkin(runState.sprites.uiBossHp, false), large: createBossBarSkin(runState.sprites.uiBossHp, true) };
		for (const skin of [this.bossSkins.small, this.bossSkins.large]) {
			this.stage.addChild(skin.chrome, skin.shield, skin.hp, skin.buffs, skin.label);
			//`bossInfo`'s click -> `WndInfoMob(boss)`: the same mob-info window the Look action opens.
			for (const target of [skin.chrome, skin.hp]) {
				target.eventMode = 'static';
				target.cursor = 'pointer';
				target.on('pointerdown', () => {
					if (!this.currentBoss || this.bossSkin !== skin) return;
					inspectObject(this, { kind: 'mob', mob: this.currentBoss });
				});
			}
		}
		this.useBossBarSkin(this.bossSkins.small);
		this.badgeBanner = new BadgeBannerLayer(runState.sprites.uiBadges);
		this.stage.addChild(this.badgeBanner);
		//last, so a window is always over the HUD and the badge banner
		this.stage.addChild(this.gameWindows);
		this.applyWindowZoom(this.windowZoom);
	},

	/**
	 * Point the scene's `boss*` fields at one `BossHealthBar` skin (`ui/bossBar.ts`) and hide the other;
	 * the caller re-runs `positionInterface` and the next `refreshHealthBars` redraws the live state.
	 */
	useBossBarSkin(this: DungeonScene, skin: BossBarSkin): void {
		for (const other of [this.bossSkins.small, this.bossSkins.large]) if (other !== skin) { setSkinVisible(other, false); setSkullBleeding(other, false); }
		this.bossSkin = skin;
		this.bossChrome = skin.chrome;
		this.bossHealthBar = skin.hp;
		this.bossShieldBar = skin.shield;
		this.bossNameLabel = skin.label;
		//force the colour/bleed state to be re-applied on the new skin
		this.bossBleeding = false;
	},

	/** LastLevel's Amulet pickup ends the run with a visible, restartable result screen. */
	showVictoryPanel(this: DungeonScene, ascended = true): void {
		//`SewerLevel.activateTransition`'s `SURFACE` branch calls `Badges.validateHappyEnd()`
		//before `Dungeon.win` - this panel is that branch's port-side counterpart (its only
		//caller is `beginAscendOneFloor`'s depth-1 win), so the three ascent badges are awarded
		//here with Java's own gates (`Badges.java:1138`, tag `v3.3.8`): `HAPPY_END` unconditionally;
		//`HAPPY_END_REMAINS` while a `RemainsItem` is carried (the six signature items now
		//modeled by `items/remainsUse.ts`, so the gate below fills as in Java);
		//`PACIFIST_ASCENT` while the challenge is active and no boosted kill ever lowered its
		//stacks (`AscensionChallenge.qualifiedForPacifist`). Ordering vs `recordRun` (called just
		//before this panel) is immaterial here: the port's run record carries depth/level/gold
		//only and reads no badge state, unlike Java's badge-scored ranking submit.
		//`AmuletScene`'s immediate `Dungeon.win(Amulet.class)` path does not call
		//`Badges.validateHappyEnd()`; those badges belong only to the actual surface ascent.
		if (ascended) {
			this.awardBadge('happy_end');
			if (PORTED_REMAINS_IDS.some((id) => this.bag.find(id) !== undefined)) this.awardBadge('happy_end_remains');
			if (this.ascensionChallengeActive && !this.ascensionStacksLowered) this.awardBadge('pacifist_ascent');
		}
		showVictoryPanelUi({ panel: this.victoryPanel, level: this.progression.level, depth: this.depth, position: () => this.positionInterface(Game.current.width, Game.current.height) });
	},

	showDefeatPanel(this: DungeonScene): void {
		showDefeatPanelUi({ panel: this.victoryPanel, level: this.progression.level, depth: this.depth, position: () => this.positionInterface(Game.current.width, Game.current.height) });
	},

	/**
	 * `GameScene.showBanner`: centers the banner on screen and tracks it until its FADE_OUT kills
	 * it (the widget removes itself; this only drops the reference). Replaces any live banner -
	 * Java shows one at a time too.
	 */
	showBanner(this: DungeonScene, banner: Banner): void {
		this.banner?.destroy();
		this.banner = banner;
		banner.position.set(Game.current.width / 2, Game.current.height / 2);
		this.stage.addChild(banner);
	},

	/** `BrokenSeal.WarriorShield`'s icon state, or undefined while its `icon()` is `NONE` or no seal is affixed. */
	sealIconState(this: DungeonScene): SealIconState | undefined {
		//Java's Metamorphosed IRON_WILL attaches the same shield buff for non-Warriors without armor.
		if (!this.armorSealed && !(this.heroClass !== 'warrior' && this.talentRank('iron_will') > 0)) return undefined;
		const state = { cooldown: this.sealState.cooldown, shielding: this.sealBarrier.total, initialShield: this.sealState.initialShield };
		return sealIconVisible(state) ? state : undefined;
	},

	/** The hero's `BuffIndicator` entries as the status pane and the `WndHero` buffs tab list them: every buff-map entry plus the scene-owned timers Java keeps as buffs. */
	heroBuffEntries(this: DungeonScene): { id: BuffId; turns: number | undefined }[] {
		//The guard's buff-map value is a re-armed sentinel, not a duration: the
		//status pane (icon text, info window) reads the pool instead, which is
		//what Java's `iconTextDisplay()`/`desc()` show (`(int)HP`, `{0}/{1}`).
		return [...Object.entries(this.hero.buffs).map(([id, turns]) => ({ id: id as BuffId, turns: id === 'prismaticGuard' ? Math.floor(this.hero.prismaticGuardHp ?? 0) : turns as number | undefined })),
			...(this.inscribedPowerZaps > 0 ? [{ id: 'scrollEmpower' as BuffId, turns: this.inscribedPowerZaps }] : []),
			//`ArtifactRecharge` is a scene-owned timer here; expose the same buff identity the HUD uses in Java.
			...(this.artifactRechargeTurns > 0 ? [{ id: 'artifactRecharge' as BuffId, turns: this.artifactRechargeTurns }] : []),
			//`LockedFloor` has no `iconTextDisplay()` override: icon only.
			//`SnipersMark` is the scene-owned `sniperMark` here; Java's `BuffIndicator.MARK` icon, `FlavourBuff` countdown.
			...(this.sniperMark ? [{ id: 'snipersMark' as BuffId, turns: this.sniperMark.turns }] : []),
			...(this.regeneration.lockLeft !== null ? [{ id: 'lockedFloor' as BuffId, turns: undefined }] : [])];
	},

	/** `BuffIndicator` click -> `WndInfoBuff`: shows the clicked icon's real name/description. */
	/** A boss-bar `BuffIndicator` icon click -> `WndInfoBuff` (`BuffIndicator.BuffButton.onClick`): the same
	 * window the hero's row opens, resolved from the boss's own turns - the boss carries none of the hero's
	 * state-dependent contexts, so `buffInfo` gets just the id and the turns left. */
	showBossBuffInfo(this: DungeonScene, id: string, turns: number | undefined): void {
		if (this.buffInfoOpen && !this.buffInfoOpen.closed) this.buffInfoOpen.close();
		const info = buffInfo(id as BuffId, turns);
		if (!info) return;
		const window = showBuffInfoWindow(info);
		this.buffInfoOpen = window;
		window.onClose.add(() => { if (this.buffInfoOpen === window) this.buffInfoOpen = undefined; });
		window.place(this.windowViewport().width, this.windowViewport().height);
		this.gameWindows.push(window);
	},

	showBuffInfo(this: DungeonScene, buff: string): void {
		if (this.buffInfoOpen && !this.buffInfoOpen.closed) this.buffInfoOpen.close();
		const info = this.heroBuffInfo(buff);
		if (!info) return;
		this.openBuffInfoWindow(info);
	},
	openBuffInfoWindow(this: DungeonScene, info: NonNullable<ReturnType<typeof buffInfo>>): void {
		if (this.buffInfoOpen && !this.buffInfoOpen.closed) this.buffInfoOpen.close();
		const window = showBuffInfoWindow(info);
		this.buffInfoOpen = window;
		window.onClose.add(() => { if (this.buffInfoOpen === window) this.buffInfoOpen = undefined; });
		window.place(this.windowViewport().width, this.windowViewport().height);
		this.gameWindows.push(window);
	},

	/** `Buff.name()`/`desc()` for one hero buff icon, resolved from the live state its description reads. */
	heroBuffInfo(this: DungeonScene, buff: string): ReturnType<typeof buffInfo> {
		const turns = buff === 'hungry' || buff === 'starving' ? undefined
			: buff === 'scrollEmpower' ? this.inscribedPowerZaps
			: buff === 'physicalEmpower' ? this.physicalBonusAttacks : buff === 'snipersMark' ? this.sniperMark?.turns
			: buff === 'prismaticGuard' ? Math.floor(this.hero.prismaticGuardHp ?? 0)
			: this.hero.buffs[buff as BuffId];
		const berserk = buff === 'berserk' ? {
			mode: this.rageState.mode,
			power: this.rageState.power,
			shield: this.rageBarrier.total,
			levelRecovery: this.rageState.levelRecovery,
			turnRecovery: this.rageState.turnRecovery,
			hp: this.rageState.zeroHp ? 0 : this.hero.hp,
			maxHp: this.hero.maxHp,
			armorBuffedLevel: Math.max(0, this.degradedLevel(this.armorLevel)),
		} : undefined;
		//`Momentum.desc()` (Momentum.java 165-175) picks its three texts off the live
		//state, so the icon click needs those counters the way berserk passes its rage
		//state; without them `buffInfo` degrades to the title-only fallback (R115).
		const momentum = buff === 'momentum' ? {
			stacks: this.momentumState.stacks,
			freerunTurns: this.momentumState.freerunTurns,
			freerunCooldown: this.momentumState.freerunCooldown,
		} : undefined;
		const info = buffInfo(buff as BuffId | 'hungry' | 'starving' | 'sealShield', turns,
			buff === 'prismaticGuard' ? prismaticGuardMaxHp(this.progression.level) : buff === 'monkEnergy' ? this.monkEnergyCap() : undefined,
			buff === 'recallUsed' ? this.recallTrackedItemName() : buff === 'stasisBuff' ? this.stasisAlly?.name : undefined, berserk, momentum, buff === 'sealShield' ? this.sealIconState() : undefined,
			buff === 'combo' ? this.hero.combo : buff === 'monkEnergy' ? this.monk.energy : undefined,
			buff === 'physicalEmpower' ? this.physicalBonusDamage : undefined);
		return info;
	},

	/** The unlocked talent tiers with their live definitions, in `TalentsPane` order. */
	unlockedTalentTiers(this: DungeonScene): { tier: 1 | 2 | 3 | 4; defs: readonly TalentDefinition[] }[] {
		//Java's tier-3 pane is the single `talents.get(2)` map: class tier-3 talents
		//(Cleric's CLEANSE/LIGHT_READING) beside the subclass three, keyed by
		//talent so the class pair appears once. `heroTalentDefinitions` includes any
		//`ScrollOfMetamorphosis` swaps, so the stacked panes use the live talent maps.
		return ([1, 2, 3, 4] as const).flatMap((tier) => {
			const unlocked = tier === 1
				|| (tier === 2 && this.progression.level >= TALENT_TIERS[2])
				|| (tier === 3 && this.progression.level >= TALENT_TIERS[3]
					&& (!!this.subclass() || hasClassTier3Row(this.heroClass)))
				|| (tier === 4 && this.armorAbility !== null && this.progression.level >= TALENT_TIERS[4] - 1
					&& armorTalentDefinitions(this.armorAbility, this.heroClass).length > 0);
			return unlocked ? [{ tier, defs: heroTalentDefinitions(this, tier) }] : [];
		});
	},

	/** Java's `TalentsPane` (`ui/TalentsPane.java`, tag `v3.3.8`) stacks every unlocked
	 * `TalentTierPane` in one scrolling column. Each tier shows its stars and `TalentButton`
	 * icon tiles; selecting a tile opens `WndInfoTalent`, and its explicit Upgrade button
	 * spends the point. This port uses that stacked scrolling layout and keeps Java's
	 * level/subclass/armor-ability gates below. */
	createTalentWindow(this: DungeonScene): void {
		const window = new Window({ width: 320, height: 220, title: t('port.action.talents'), anchor: 'center', blocker: true });
		window.onClose.add(() => {
			this.talentWindow = undefined;
			this.talentOpen = false;
			this.subclassChoiceOpen = false;
			this.armorChoiceOpen = false;
			this.augmentChoiceOpen = false;
			this.augmentTarget = null;
			this.talentPanel = new Container();
			this.refresh();
		});
		this.talentWindow = window;
		this.talentPanel = window.content;
	},

	refreshTalentPanel(this: DungeonScene): void {
		if (!this.talentPanel) return;
		if (this.talentOpen && (!this.talentWindow || this.talentWindow.closed)) this.createTalentWindow();
		const previousScrollOffset = this.talentPanel.children.find((child) => child instanceof ScrollBox)?.offset ?? 0;
		this.talentPanel.removeChildren().forEach((child) => child.destroy());
		if (!this.talentOpen) {
			if (this.talentWindow && !this.talentWindow.closed) this.talentWindow.close();
			return;
		}
		if (!this.talentWindow || this.talentWindow.closed) return;
		const width = Math.min(320, Math.max(240, this.windowViewport().width - 24));
		if (this.subclassChoiceOpen || this.armorChoiceOpen || this.augmentChoiceOpen) {
			//`WndAugment` (tag `v3.3.8`) offers every augment of the item except the one it already has. The port's stone has no item
			//picker, so the weapon's (speed / damage) and the armor's (evasion / defense) choices share one list and `none` removes
			//whichever augments are set (Java has one Remove button per item).
			//A Huntress picks the item first (`augmentTarget`), so her list is that one item's, like Java's `WndAugment(toAugment)`:
			//Weapon.Augment SPEED/DAMAGE for the bow or the melee weapon, Armor.Augment EVASION/DEFENSE for the armor.
			const target = this.augmentTarget;
			const current = target === 'bow' ? this.bowAugment : target === 'weapon' ? this.weaponAugment : target === 'armor' ? this.armorAugment : null;
			const augmentOptions = target
				? AUGMENT_OPTIONS.filter((option) => (target === 'armor' ? option !== 'speed' && option !== 'damage' : option !== 'evasion' && option !== 'defense')
					&& (option === 'none' ? (current ?? 'none') !== 'none' : option !== current))
				: AUGMENT_OPTIONS.filter((option) => option === 'none'
				? (this.weaponAugment ?? 'none') !== 'none' || (this.armorAugment ?? 'none') !== 'none'
				: option !== this.weaponAugment && option !== this.armorAugment);
			const options: readonly string[] = this.augmentChoiceOpen ? augmentOptions
				: this.armorChoiceOpen ? armorAbilitiesFor(this.heroClass) : (SUBCLASS_OPTIONS[this.heroClass] ?? []);
			//Augment's option text ("Speed (+20% attack speed)") is real Java's own longer wording
			//(the actual button in `WndAugment` just says "Speed"/"Damage"/"None", with the detail
			//living in a separate message block above it) - kept as-is since it already existed in
			//this file before this pass, so it gets one full-width row per option instead of armor/
			//subclass's existing 2-up column layout, which is too narrow for text this long.
			//The armor-ability list is full-width for the same reason `WndChooseAbility` uses
			//full-width buttons: three long names side by side would not fit this panel's width.
			const rows = this.augmentChoiceOpen || this.armorChoiceOpen;
			const rowHeight = this.augmentChoiceOpen ? 30 : 38;
			//The armor panel carries a description block under its three rows plus Java's own cancel
			//row - `WndChooseAbility` ends with a `cancelButton` that just hides the window, and
			//without one the crown would be forced: this panel swallows every action but 	alents`,
			//so there would be no way to close it, save, or change your mind.
			const descriptionHeight = this.armorChoiceOpen ? 46 + 24 : 0;
			const panelHeight = (rows ? 34 + options.length * (rowHeight + 4) : this.subclassChoiceOpen ? 104 : 92) + descriptionHeight;
			this.talentPanel.addChild(new Graphics().roundRect(0, 0, width, panelHeight, 6)
				.fill({ color: 0x101116, alpha: 0.98 }).stroke({ width: 2, color: 0xc9a24c }));
			const title = new Label({
				text: this.augmentChoiceOpen ? t('items.stones.stoneofaugmentation$wndaugment.choice') : this.armorChoiceOpen ? t('port.ui.armorability') : t('port.ui.subclass'),
				size: 13, bold: true, color: theme().color.textHighlight,
			});
			title.position.set(10, 7);
			this.talentPanel.addChild(title);
			const columnWidth = (width - 16) / options.length;
			const abilityDescription = this.armorChoiceOpen
				? new Label({ text: t('actors.hero.abilities.armorability.prompt'), size: 6, wrapWidth: width - 20, color: theme().color.textDim })
				: null;
			if (abilityDescription) {
				abilityDescription.position.set(10, 34 + options.length * (rowHeight + 4));
				this.talentPanel.addChild(abilityDescription);
				//`WndChooseAbility.cancel` is "I'll decide later", not a bare "Cancel" - keep the real
				//line rather than a shorter invented one.
				const cancel = new Button({
					width: width - 16, height: 20, text: t('windows.wndchooseability.cancel'),
					onClick: () => { this.armorChoiceOpen = false; this.talentOpen = false; this.refresh(); },
				});
				cancel.position.set(8, 34 + options.length * (rowHeight + 4) + 40);
				cancel.eventMode = 'static';
				cancel.cursor = 'pointer';
				this.talentPanel.addChild(cancel);
			}
			//`WndChooseSubclass` / `WndChooseAbility` carry a shuffle icon (top right) that chooses at random after a Yes / No prompt and
			//pulses while the run still qualifies for the random-victory badge. The augment picker has none.
			if (!this.augmentChoiceOpen) {
				const randomIcon = new Sprite(new Texture({ source: runState.sprites.uiIconsSpd338.source, frame: new Rectangle(240, 32, 15, 12) }));
				const randomButton = new Container();
				randomButton.addChild(randomIcon);
				randomButton.position.set(width - 24, 6);
				randomButton.hitArea = new Rectangle(-3, -3, 21, 18);
				randomButton.eventMode = 'static';
				randomButton.cursor = 'pointer';
				randomButton.onRender = () => { randomIcon.alpha = this.qualifiedForRandomVictory ? Math.abs(Math.cos(1.5 * Math.PI * performance.now() / 1000) / 2) : 1; };
				const ability = this.armorChoiceOpen;
				randomButton.on('pointertap', () => showChoiceWindow(this.gameWindows,
					t(ability ? 'windows.wndchooseability.random_title' : 'windows.wndchoosesubclass.random_title'),
					t(ability ? 'windows.wndchooseability.random_sure' : 'windows.wndchoosesubclass.random_sure'), [
						{ label: t(ability ? 'windows.wndchooseability.yes' : 'windows.wndchoosesubclass.yes'), onPick: () => {
							const pick = runPickElement(ability ? armorAbilitiesFor(this.heroClass) : (SUBCLASS_OPTIONS[this.heroClass] ?? []), simulationRandom);
							if (pick === null || pick === undefined) return;
							if (ability) this.chooseArmorAbility(pick, true); else this.chooseSubclass(pick, true);
						} },
						{ label: t(ability ? 'windows.wndchooseability.no' : 'windows.wndchoosesubclass.no'), onPick: () => {} },
					]));
				this.talentPanel.addChild(randomButton);
			}
			options.forEach((option, index) => {
				//`actors.hero.abilities.<class>.<id>` is SPD's own key namespace, so the ability's
				//real name and description come translated from the generated catalog.
				const label = this.armorChoiceOpen
					? titleCase(t(`${armorAbilityKey(option, this.heroClass)}.name`))
					: this.augmentChoiceOpen && (option === 'evasion' || option === 'defense') ? t(`items.stones.stoneofaugmentation$wndaugment.${option}`)
					: t(this.augmentChoiceOpen ? `port.ui.augment.${option}` : `port.subclass.${option}`);
				const button = new Button({
					width: rows ? width - 16 : columnWidth - 8, height: rowHeight, text: label,
					onClick: () => this.augmentChoiceOpen ? this.chooseAugment(option as (typeof AUGMENT_OPTIONS)[number])
						: this.armorChoiceOpen ? this.chooseArmorAbility(option) : this.chooseSubclass(option),
				});
				button.on('pointerover', () => {
					abilityDescription?.setText(t(`${armorAbilityKey(option, this.heroClass)}.short_desc`));
				});
				button.position.set(rows ? 8 : 8 + index * columnWidth, rows ? 34 + index * (rowHeight + 4) : 34);
				button.eventMode = 'static';
				button.cursor = 'pointer';
				this.talentPanel.addChild(button);
			});
			if (this.subclassChoiceOpen) {
				//the mask stays in the bag when the choice is put off, like the crown's "I'll decide later"
				const later = new Button({
					width: width - 16, height: 20, text: t('windows.wndchooseability.cancel'),
					onClick: () => { this.subclassChoiceOpen = false; this.talentOpen = false; this.refresh(); },
				});
				later.position.set(8, 34 + rowHeight + 8);
				later.eventMode = 'static';
				later.cursor = 'pointer';
				this.talentPanel.addChild(later);
			}
			this.talentWindow.resize(width, panelHeight + 34);
			this.talentWindow.place(this.windowViewport().width, this.windowViewport().height);
			if (this.gameWindows.top !== this.talentWindow) this.gameWindows.push(this.talentWindow);
			return;
		}
		const unlockedTiers = this.unlockedTalentTiers();
		const paneWidth = width - 16;
		//`TalentsPane.setupStars()` (v3.3.8) includes future threshold points and
		//Hero.bonusTalentPoints(), represented here by the Divine Inspiration tier state.
		const starCapacity = (tier: number): { capacity: number; regularCapacity: number } => {
			const regularCapacity = TALENT_TIERS[tier + 1] - TALENT_TIERS[tier];
			return { regularCapacity, capacity: regularCapacity + (divineStateFor(this).boosted.includes(tier) ? 2 : 0) };
		};
		const rowGap = 8;
		const paneHeights = unlockedTiers.map(({ tier, defs }) => talentTierPane({
			tier, tiles: [], width: paneWidth, open: this.talentPoints[tier - 1] ?? 0,
			spent: defs.reduce((sum, def) => sum + this.talentRank(def.id), 0), onSelect: () => {},
			...starCapacity(tier),
		}).height);
		const contentHeight = paneHeights.reduce((sum, height) => sum + height, 0) + rowGap * Math.max(0, unlockedTiers.length - 1);
		const viewportHeight = Math.min(160, contentHeight);
		const panelHeight = 28 + viewportHeight + 8;
		this.talentPanel.addChild(new Graphics().roundRect(0, 0, width, panelHeight, 6)
			.fill({ color: 0x101116, alpha: 0.96 }).stroke({ width: 2, color: 0x8b7651 }));
		//Java's `TalentsPane` is a single `ScrollPane`, not tier tabs. The viewport fits
		//one or two tiers and scrolls when all unlocked tiers exceed 160px.
		const scroll = new ScrollBox({ width: paneWidth, height: viewportHeight, contentHeight, offset: previousScrollOffset });
		scroll.position.set(8, 28);
		this.talentPanel.addChild(scroll);
		const talentButtons = new Map<string, Container>();
		const spendPoint = (def: TalentDefinition, tier: number, refreshAfter = true): boolean => {
			const rank = this.talentRank(def.id);
			const tierIndex = tier - 1;
			if (rank < def.maxRank && this.talentPoints[tierIndex] > 0) {
				const button = talentButtons.get(def.id);
				if (button) {
					//`TalentButton.upgradeTalent()` emits at the midpoint between old/new fill
					//widths, then cues LEVELUP at 0.7 volume / 1.2 pitch (tag v3.3.8).
					//The window owns the burst; its content pane is rebuilt, but closing the
					//window still destroys the burst like Java's parent-owned emitter.
					const global = button.toGlobal({ x: 2 + ((rank + 0.5) / def.maxRank) * 16, y: 21.5 });
					const local = this.talentWindow!.toLocal(global);
					burstTalentStars(this.talentWindow!, this.effectBursts, runState.sprites.effectSpecksSpd338, local.x, local.y);
				}
				runState.audio.cue('levelup', 0.7, 1.2);
				this.talentPoints[tierIndex]--;
				this.talentRanks[def.id] = rank + 1;
				//`Talent.onTalentUpgraded()`'s rank-2 intuition identify (tag `v3.3.8`):
				//reaching rank 2 identifies whatever's *already* equipped, not just future
				//equips - real Java fires this the instant the point is spent. Equipped
				//gear now carries a real identified flag (`weaponIdentified`/
				//`armorIdentified`/`EquippedRing.identified`, see `items/equipment.ts`),
				//so this has an observable target where it used to have none. Rank 1's
				//Thief's Intuition `setKnown()` (type known, level/curse still hidden)
				//stays unported - this port's binary `identified` ring model has no
				//separate type-known state to set.
				this.identifyOnTalentUpgraded(def.id, rank + 1);
				this.syncHeroFromStats();
				this.say(t('port.log.talentspent', { stat: t(talentTitleKey(def.id)) }), 'positive');
				if (refreshAfter) this.refresh();
				return true;
			}
			return false;
		};
		const shuffleTier = (tier: number, defs: readonly TalentDefinition[], onlyOne: boolean): void => {
			if (!this.talentOpen || !this.talentWindow || this.talentWindow.closed) return;
			const spent = distributeRandomTalentPoints(
				defs,
				this.talentPoints[tier - 1] ?? 0,
				(def) => this.talentRank(def.id),
				Random.element,
				(def) => spendPoint(def, tier, false),
				onlyOne,
			);
			if (spent > 0) this.refresh();
		};
		let y = 0;
		unlockedTiers.forEach(({ tier, defs }, index) => {
			const renderedTier = talentTierPane({
				tier,
				tiles: defs.map((def) => ({ id: def.id, title: t(talentTitleKey(def.id)), rank: this.talentRank(def.id), max: def.maxRank })),
				width: paneWidth,
				open: this.talentPoints[tier - 1] ?? 0,
				spent: defs.reduce((sum, def) => sum + this.talentRank(def.id), 0),
				...starCapacity(tier),
				onSelect: (id) => {
					const def = defs.find((candidate) => candidate.id === id);
					if (!def) return;
					const rank = this.talentRank(id);
					const canUpgrade = rank < def.maxRank && (this.talentPoints[tier - 1] ?? 0) > 0;
					const info = createTalentInfoWindow({ id, title: t(talentTitleKey(id)), rank, description: t(talentDescKey(id)), onUpgrade: canUpgrade ? () => { spendPoint(def, tier); this.qualifiedForRandomVictory = false; } : undefined });
					this.gameWindows.push(info);
				},
				qualified: () => this.qualifiedForRandomVictory && this.progression.level >= 3,
				onShuffle: () => showChoiceWindow(this.gameWindows,
					t('ui.talentspane.random_title'), t('ui.talentspane.random_sure'), [
						{ label: t('ui.talentspane.random_yes'), onPick: () => shuffleTier(tier, defs, false) },
						{ label: t('ui.talentspane.random_one'), onPick: () => shuffleTier(tier, defs, true) },
						{ label: t('ui.talentspane.random_no'), onPick: () => {} },
					]),
			});
			for (const [id, button] of renderedTier.buttons) talentButtons.set(id, button);
			const tierPane = renderedTier.pane;
			tierPane.position.set(0, y);
			scroll.content.addChild(tierPane);
			y += tierPane.height;
			if (index < unlockedTiers.length - 1) {
				scroll.content.addChild(new Graphics().rect(4, y + rowGap / 2, paneWidth - 8, 1).fill({ color: 0x574a34, alpha: 0.9 }));
				y += rowGap;
			}
		});
		this.talentWindow.resize(width, panelHeight + 34);
		this.talentWindow.place(this.windowViewport().width, this.windowViewport().height);
		if (this.gameWindows.top !== this.talentWindow) this.gameWindows.push(this.talentWindow);
	},

	spendTalentPoint(this: DungeonScene, def: TalentDefinition, tier: number, refreshAfter = true): boolean {
		const rank = this.talentRank(def.id);
		const tierIndex = tier - 1;
		if (rank < def.maxRank && this.talentPoints[tierIndex] > 0) {
			this.talentPoints[tierIndex]--;
			this.talentRanks[def.id] = rank + 1;
			//`Talent.onTalentUpgraded()`'s rank-2 intuition identify (tag `v3.3.8`):
			//reaching rank 2 identifies whatever's *already* equipped, not just future
			//equips - real Java fires this the instant the point is spent. Equipped
			//gear now carries a real identified flag (`weaponIdentified`/
			//`armorIdentified`/`EquippedRing.identified`, see `items/equipment.ts`),
			//so this has an observable target where it used to have none. Rank 1's
			//Thief's Intuition `setKnown()` (type known, level/curse still hidden)
			//stays unported - this port's binary `identified` ring model has no
			//separate type-known state to set.
			this.identifyOnTalentUpgraded(def.id, rank + 1);
			this.syncHeroFromStats();
			this.say(t('port.log.talentspent', { stat: t(talentTitleKey(def.id)) }), 'positive');
			if (refreshAfter) this.refresh();
			return true;
		}
		return false;
	},

	/** `TalentsPane`'s random-shuffle action. `needsPanel` keeps the spend window's guard; the embedded WndHero pane passes false. */
	shuffleTalentTier(this: DungeonScene, tier: number, defs: readonly TalentDefinition[], onlyOne: boolean, needsPanel: boolean): void {
		if (needsPanel && (!this.talentOpen || !this.talentWindow || this.talentWindow.closed)) return;
		const spent = distributeRandomTalentPoints(
			defs,
			this.talentPoints[tier - 1] ?? 0,
			(def) => this.talentRank(def.id),
			Random.element,
			(def) => this.spendTalentPoint(def, tier, false),
			onlyOne,
		);
		if (spent > 0) this.refresh();
	},

	talentRank(this: DungeonScene, id: string): number { return this.talentRanks[id] ?? 0; },

	/**
	 * The worn ring as the ring formulas should read it. `Talent.ENHANCED_RINGS` grants +1
	 * *upgrade level* while `enhancedRingsTurns` runs, so the ring is presented one level
	 * higher and the existing `ringBonusLevel` translation (uncursed `level + 1`, cursed
	 * `min(0, level - 2)`, AntiMagic gate) applies unchanged. Write sites (equip, cleanse,
	 * transmute, save) keep using the raw `equippedRing`; every formula read goes here.
	 */
	effectiveRing(this: DungeonScene): EquippedRing | null {
		//Both worn rings feed the formulas (`Ring.getBonus()` sums every worn ring buff): the second
		//rides on the first as `misc` (see `EquippedRing.misc`); with only the misc slot filled it is promoted.
		const boost = this.enhancedRingsTurns > 0 ? 1 : 0;
		const view = (ring: EquippedRing | null): EquippedRing | null => ring ? (boost ? { ...ring, level: ring.level + boost } : ring) : null;
		const first = view(this.equippedRing);
		const second = view(this.equippedRing2);
		if (!first) return second;
		return second ? { ...first, misc: second } : first;
	},

	/** Both worn rings in Java's slot order (`Belongings.ring`, then `Belongings.misc`), nulls dropped. */
	wornRings(this: DungeonScene): EquippedRing[] {
		return [this.equippedRing, this.equippedRing2].filter((ring): ring is EquippedRing => ring !== null);
	},

	/** Whether a ring of this id (`ring_force`) is worn in either slot. */
	wearsRing(this: DungeonScene, id: string): boolean {
		return this.equippedRing?.id === id || this.equippedRing2?.id === id;
	},

	/**
	 * `Trinity.SpiritForm`'s stored ring (`SpiritForm.SpiritFormBuff.ring()`, tag `v3.3.8`):
	 * an *independent* second ring, granted a 20-turn `SpiritFormBuff` regardless of the
	 * hero's own equipped ring slot - but Java's real combination rule is a **fallback, not a
	 * stack**: `Ring.getBuffedBonus()` only adds the spirit ring's bonus when the equipped
	 * ring's own bonus *for that exact stat* is precisely 0 (an equipped ring of a *different*
	 * stat, or none at all, still counts as 0 for the stat the spirit ring provides). Every
	 * ring-formula call site combines both reads through `combinedStatBonusLevel`, never blends
	 * into one `EquippedRing`. Its level is `SpiritForm.ringLevel() = pointsInTalent(SPIRIT_FORM)`
	 * (0-3, cursed never - Trinity's synthetic instance has no curse state), read fresh every
	 * time rather than cached, since the talent rank cannot change while the form is active.
	 * `null` outside an active ring-effect SpiritForm (including the not-yet-offered Chalice
	 * case, which shares this buff but is not a `Ring`).
	 */
	trinitySpiritRing(this: DungeonScene): EquippedRing | null {
		if (this.trinityForm !== 'spirit' || this.trinityTurns <= 0 || !this.trinitySpiritEffect) return null;
		if (!ringDef(this.trinitySpiritEffect)) return null;
		return { id: this.trinitySpiritEffect, level: this.talentRank('spirit_form'), cursed: false };
	},

	/**
	 * `Talent.LIGHT_CLOAK`'s cross-hero half (`meta_desc` in the talent strings): gained by a
	 * non-Rogue, it raises every artifact's charging speed by 7/13/20% at +1/+2/+3. Rogues
	 * get nothing here - their half is the unequipped-use rate, which is moot because a
	 * carried cloak is always usable (see `lightCloakRechargeRate`'s note in
	 * 	alentEffects.ts`). Folded into the existing energy-ring multiplier at helper call
	 * sites (multiplication commutes, so the fold is exact, not an approximation) and
	 * multiplied directly onto the scene-owned per-turn gains. Unreachable through the
	 * class-gated talent pools today - like every other `meta_desc` branch - but live the
	 * moment a rank exists, the same way `effectiveRing()` is.
	 */
	lightCloakChargeMultiplier(this: DungeonScene): number {
		if (this.heroClass === 'rogue') return 1;
		return 1 + lightCloakArtifactBonus(this.talentRank('light_cloak'));
	},

	effectiveZapLevel(this: DungeonScene): number {
		return this.weaponLevel + this.empoweredZapBonus;
	},

	/**
	 * Turn-cost multiplier for hero actions, based on equipped gear and buffs.
	 * <1 = faster actions (Weapon.Augment SPEED, Swiftness glyph)
	 * >1 = slower actions (encumbrance penalties, once modeled)
	 * Default: 1 (no modifier)
	 */
	getActionTurnCostMod(this: DungeonScene): number {
		let mod = 1;
		// Armor.speedFactor()/Swiftness.java (tag v3.3.8): when no hostile actor is
		// within PathFinder distance 3, speed is multiplied by
		// `(1.2 + 0.04 * buffedLvl) * procChanceMultiplier()`. Turn cost is the
		// inverse of speed, so apply that multiplier as a divisor here.
		//`Armor.speedFactor()`'s `speed /= 1.2^encumbrance` for an armor above the hero's strength (the same blanket-cost
		//stand-in as Swiftness, Flow and Bulk below - Java applies `Char.speed()` to movement only).
		mod *= armorSpeedCostFactor(this);
		if ((this.armorGlyphActive() && this.armorGlyph === 'swiftness') || this.trinityBodyGlyphIs('swiftness')) {
			const hasNearbyEnemy = this.hasSwiftnessEnemyNearby();
			if (!hasNearbyEnemy) {
				const level = Math.max(0, this.degradedLevel(this.armorLevel));
				mod /= (1.2 + 0.04 * level) * this.genericProcMultiplier();
			}
		}
		// Armor.speedFactor()/Flow.java (tag v3.3.8): Flow multiplies speed by
		// `(2 + 0.5 * buffedLvl) * procChanceMultiplier()` while the hero stands
		// in water. As with Swiftness above, this speed factor is represented by
		// dividing the shared action cost.
		if (((this.armorGlyphActive() && this.armorGlyph === 'flow') || this.trinityBodyGlyphIs('flow')) && this.level.get(this.hero.x, this.hero.y) === WATER) {
			const level = Math.max(0, this.degradedLevel(this.armorLevel));
			mod /= (2 + 0.5 * level) * this.genericProcMultiplier();
		}
		//`Bulk.speedBoost()` (`items/armor/curses/Bulk.java`, tag `v3.3.8`): the curse
		//has no proc - it fires in `Char.speed()` - and it is a REDUCTION: speed
		//x`(1/3 x Arcana)` in an open or closed doorway ("more of a reduction
		//really"), so arcana mitigates it upward and it never helps. What stood
		//here divided the turn cost by a flat 3 - three times FASTER in doorways,
		//the exact inverse of the curse, with no arcana term at all.
		if (this.armorGlyph === 'bulk' && this.doors.isDoor(this.hero.x, this.hero.y)) mod /= (1 / 3) * this.genericProcMultiplier();
		//Char.speed()'s real `if (buff(Haste.class)) speed *= 3f` (PotionOfHaste).
		if (this.hero.buffs['haste']) mod /= 3;
		//`Char.speed()`'s `if (buff(Stamina.class) != null) speed *= 1.5f` (Char.java:778, PotionOfStamina).
		if (this.hero.buffs['stamina']) mod /= 1.5;
		//`Hero.speed()`'s Nature's-Power line: `speed *= 2 + 0.25*GROWING_POWER` while the tracker is
		//up, expressed as the turn-cost divisor this method uses for every other speed effect.
		mod /= this.naturesPowerSpeedFactor();
		//Chill.speedFactor(): speed falls by 10% per remaining turn, capped at 50%.
		if (this.hero.buffs['chill']) mod /= Math.max(0.5, 1 - this.hero.buffs['chill']! * 0.1);
		//RingOfHaste.speedMultiplier(): a higher Char.speed() means less time per action in
		//real Java; this port's turn-cost multiplier expresses the same relationship inverted.
		mod /= ringHasteMultiplier(this.effectiveRing(), this.hero.magicImmune, this.trinitySpiritRing());
		//`Momentum.speedMultiplier()` applies to every hero action while freerunning,
		//and to invisible SPEEDY_STEALTH rank 3 exactly as Java's Hero.speed() does.
		mod /= this.momentumSpeedFactor();
		return mod;
	},

	/** Java's `PathFinder.buildDistanceMap(hero.pos, passable, 3)` used by
	 * `Swiftness.speedBoost()` (`items/armor/glyphs/Swiftness.java`, tag `v3.3.8`):
	 * eight-way terrain distance, not a raw coordinate radius - an ENEMY-aligned
	 * creature within 3 path steps suppresses the boost. The old flood stopped at
	 * 2, so an enemy exactly 3 steps out wrongly left the hero hasted. */
	hasSwiftnessEnemyNearby(this: DungeonScene): boolean {
		const reachable = new Set<string>([`${this.hero.x},${this.hero.y}`]);
		let frontier: Step[] = [{ x: this.hero.x, y: this.hero.y }];
		for (let distance = 0; distance < 3; distance++) {
			const next: Step[] = [];
			for (const cell of frontier) {
				for (const [dx, dy] of Roguelike.neighbourOffsets(8)) {
					const at = { x: cell.x + dx, y: cell.y + dy };
					const key = `${at.x},${at.y}`;
					if (reachable.has(key) || !this.level.passable(at.x, at.y)) continue;
					reachable.add(key);
					next.push(at);
				}
			}
			frontier = next;
		}
		return this.creatures.some((c) => Char.isMob(c) && reachable.has(`${c.x},${c.y}`));
	},

	/**
	 * `Hero.attackDelay()`'s turn cost: the blanket `getActionTurnCostMod()` divided by
	 * `RingOfFuror.attackSpeedMultiplier()`, times the weapon's own `Augment.delayFactor`
	 * (real Java: `attackDelay() = 1 * weapon.delayFactor(this)`, and
	 * `Weapon.delayFactor()` folds `augment.delayFactor(DLY)` before the Furor-driven
	 * `speedMultiplier` divides it back down - `Weapon.java` at tag `v3.3.8`: `SPEED(0.7f,
	 * 2/3f)`, `DAMAGE(1.5f, 5/3f)`, `NONE(1f, 1f)`). Real Java keeps `attackDelay()` and
	 * `Char.speed()` as two separate cost functions; this port previously had only the
	 * single blanket cost, so Furor (and now the augment's delay half) had no faithful
	 * place to land. Only bump-attacks use this (see the `move` port's enemy pre-check) -
	 * movement, search, and item-use turns keep the blanket cost, matching Java's own split
	 * where neither Furor nor a weapon augment's delay factor ever touches those.
	 * **Found in the 2026-09-09 item-system audit**: this previously applied the augment's
	 * delay as a flat `0.8` on the *blanket* `getActionTurnCostMod()` (speeding up movement
	 * too, not just attacks) and never modeled `DAMAGE`'s real 5/3 delay penalty at all -
	 * both fixed here, alongside `attack()`'s damage-factor numbers (0.7/1.5, not a bare 1.2).
	 */
	getAttackTurnCostMod(this: DungeonScene): number {
		//`Hero.attackDelay()` = `weapon.delayFactor(hero)` = `baseDelay() * (1 / speedMultiplier())`: the class's `DLY` (gloves/sai/gauntlet
		//0.5, scimitar 0.8, spear/glaive 1.5), `Augment.delayFactor` (SPEED 2/3, DAMAGE 5/3), `* 1.2^encumbrance` while under the weapon's
		//STRReq, and the speed multiplier `RingOfFuror + 0.6 (Scimitar sword dance)`. One shared definition (`simulation/heroSkills.ts`,
		//pinned against the real Java by `--stage gear`); the blanket `getActionTurnCostMod()` stays the port's stand-in for `Char.speed()`.
		//Before 2026-10-06 sword dance divided by a flat 1.6 (right only without Furor: Java adds the 0.6 to the Furor multiplier).
		const weaponDelay = heroAttackDelay({
			dly: weaponCombat(this.weaponMeleeKey(), this.weaponTier, 0).delay,
			augment: this.weaponSourceClass === 'unarmed' ? null : this.weaponAugment, encumbrance: heroWeaponEncumbrance(this),
			furor: ringFurorMultiplier(this.effectiveRing(), this.hero.magicImmune, this.trinitySpiritRing()),
			swordDance: this.swordDanceTurns > 0,
		});
		return this.getActionTurnCostMod() * weaponDelay;
	},

	chooseSubclass(this: DungeonScene, option: string, randomly = false): void {
		if (!this.subclassChoiceOpen || !(SUBCLASS_OPTIONS[this.heroClass] ?? []).includes(option)) return;
		//`WndChooseSubclass` clears `qualifiedForRandomVictoryBadge` on a hand-picked subclass only; the Random button leaves it.
		if (!randomly) this.qualifiedForRandomVictory = false;
		//`TengusMask.choose()`: the mask is detached and consumed. Java lets the mask be worn at any
		//level, so the track's level-13 threshold is passed as the choose level rather than the
		//hero's own (the tier-3 talent tab still waits for level 13 itself).
		this.advancement.choose(0, option, Math.max(this.progression.level, SUBCLASS_TRACK.tiers[0]!.threshold));
		this.subclassChoiceOpen = false;
		this.talentOpen = false;
		this.bag.remove('tengusMask', 1);
		this.say(t('items.tengusmask.used'), 'positive');
		this.say(t('port.log.talent', { talent: t(`port.subclass.${option}`) }), 'highlight');
		//`Berserk` attaches on the first blow taken (`Hero.defenseProc`); the always-on buff that stood here is gone.
		//`MonkEnergy` starts empty and carries the status icon; the invented `focus` grant that stood here is gone.
		if (option === 'monk_sub') this.monkEnsureBuff();
		this.syncHeroFromStats();
		this.momentumSync();
		this.refresh();
		//`TengusMask.choose()`: `curUser.spend(Actor.TICK)` - wearing it costs a turn.
		this.spendHeroTurn(1);
	},

	/**
	 * `KingsCrown.upgradeArmor()`'s state changes. The armor ability itself becomes the hero's, the
	 * class armor is created at 50 charge (`ClassArmor.upgrade()`'s `classArmor.charge = 50`), and
	 * the ability's four T4 talents become spendable (`Talent.initArmorTalents`).
	 *
	 * The T4 point pool is granted up to Java's current entitlement rather than only from the next
	 * level-up, because a crown found on depth 6 grants the whole tree immediately and real Java's
	 * count is a function of level, not of when the choice happened: `Hero.talentPointsAvailable(4)`
	 * is `1 + level - tierLevelThresholds[4]` once `level >= 21` (1 point at level 21, 10 at level
	 * 30) with `31 - 21 = 10` as the hard cap, i.e. `min(level - 20, 10)`, and 0 at or below level
	 * 20. Since tier-4 points are only ever granted while the hero holds an ability with a ported
	 * tree (see `gainExperience`), adding the current entitlement here cannot double-count for the
	 * level-up path. A second crown would grant again, but `KingsCrown` is `unique` in Java and this
	 * port drops exactly one (the Dwarf King's), and the Rat King's exchange consumes that same one,
	 * so there is never a second crown to use.
	 */
	/**
	 * `ClassArmor.upgrade()`'s item half (`ClassArmor.java` 97-137, via `KingsCrown.upgradeArmor()`
	 * swapping the worn piece for it): the worn armor becomes the hero's per-class subclass,
	 * keeping its tier, level, glyph, curse and infusion state - those all ride this port's
	 * unchanged scalars, and `upgrade()`'s `identify()` is the `armorIdentified = true` below.
	 * `augment` has no armor model here and `masteryPotionBonus` is not applied (`strReq.ts`),
	 * so those two transfers have nothing to attach to. The seal transfers only for the Warrior
	 * (`upgrade()` affixes it inside the `WARRIOR` case alone); every other class loses it here,
	 * the way Java's detach of the old armor destroys it.
	 */
	wearClassArmor(this: DungeonScene): void {
		this.armorId = CLASS_ARMOR_ID_BY_CLASS[this.heroClass] ?? this.armorId;
		this.armorIdentified = true;
		if (this.heroClass !== 'warrior') this.armorSealed = false;
	},

	grantArmorAbility(this: DungeonScene, ability: string): void {
		this.armorAbility = ability;
		this.armorCharge = ARMOR_CHARGE_START;
		const entitlement = Math.max(0, Math.min(this.progression.level - (TALENT_TIERS[4] - 1), TALENT_TIERS[5] - TALENT_TIERS[4]));
		this.talentPoints[3] += entitlement;
		this.say(t('port.log.armorabilitychosen', { ability: titleCase(t(`${armorAbilityKey(ability, this.heroClass)}.name`)) }), 'highlight');
	},

	/** Whether the hero's current ability has a tier-4 tree this port can actually spend points in
	 *  (`Talent.initArmorTalents` registers one for every ability; Ratmogrify's row registers its
	 *  three rat talents, of which RATLOMACY/RATFORCEMENTS run and RATSISTANCE's damage factor is
	 *  still open - see `armorTalentDefinitions`). */
	hasArmorTalentTree(this: DungeonScene): boolean {
		return this.armorAbility !== null && armorTalentDefinitions(this.armorAbility, this.heroClass).length > 0;
	},

	chooseArmorAbility(this: DungeonScene, option: string, randomly = false): void {
		const def = armorAbilityDef(option);
		if (!this.armorChoiceOpen || !def || def.classId !== this.heroClass) return;
		//`WndChooseAbility` likewise: only a hand-picked ability clears the qualification.
		if (!randomly) this.qualifiedForRandomVictory = false;
		this.armorChoiceOpen = false;
		//`upgradeArmor()` detaches the crown as it transforms the armor.
		this.bag.remove('kingsCrown', 1);
		this.wearClassArmor();
		this.grantArmorAbility(option);
		this.refresh();
	},

	/** The bag's own frame resolution for an item id, including a dealt potion/scroll appearance (`Potion.reset()`); shared by the item picker and the alchemy window. */
	bagItemFrame(this: DungeonScene, id: string): number | undefined {
		const category = id.startsWith('potion') ? 'potion' as const : id.startsWith('scroll') ? 'scroll' as const : null;
		let appearance: number | undefined;
		if (category) { try { appearance = appearanceItemFrame(category, this.appearances.appearanceOf(category, appearanceKindOf(id))); } catch { appearance = undefined; } }
		const missile = this.bag.items.find((item) => item.id === id && (item as typeof item & { sourceClass?: string }).sourceClass) as (typeof this.bag.items[number] & { sourceClass?: string; tippedSeed?: string }) | undefined;
		const activeClass = this.ammoSourceClass && id === `missile_${this.ammoSourceClass.toLowerCase()}` ? this.ammoSourceClass : undefined;
		const tippedSeed = missile ? missile.tippedSeed : activeClass ? this.ammoTippedSeed : undefined;
		const missileFrame = missileFlightArt(missile?.sourceClass ?? activeClass ?? '', tippedSeed)?.frame;
		if (missileFrame !== undefined) return missileFrame;
		return itemFrameFor(id, appearance);
	},

	/** Opens the generic item picker over a snapshot of eligible bag entries. The pick
	 * callback runs with the chosen entry's id/instanceId; a cancel row closes the panel with
	 * no callback (the consuming item is never spent on a cancel - Java's known-scroll cancel
	 * path; the identifiedByUse/already-detached nuance has no expression here since this
	 * port consumes use-on-item scrolls only on completion). The picker is a real MWG Window,
	 * so cancellation and outside clicks are handled by WindowStack rather than scene flags. */
	openItemPicker(this: DungeonScene,
		title: string,
		entries: { id: string; instanceId?: string; identified?: boolean; quantity: number; note?: string; label?: string; frame?: number }[],
		onPick: (entry: { id: string; instanceId?: string }) => void,
		body?: string
	): void {
		this.itemPickerWindow?.close();
		this.itemPickerOpen = true;
		this.itemPickerTitle = title;
		this.itemPickerBody = body;
		this.itemPickerEntries = entries;
		this.itemPickerOnPick = onPick;
		const width = Math.min(320, Math.max(240, this.windowViewport().width - 24));
		this.itemPickerWindow = createItemPickerWindow({
			width,
			title,
			body,
			entries,
			displayName: (id, identified, instanceId) => this.itemDisplayName(id, identified, instanceId),
			displayDescription: (id, instanceId) => {
				const item = this.bag.items.find((candidate) => candidate.id === id && (candidate.instanceId ?? undefined) === (instanceId ?? undefined)) as (typeof this.bag.items[number] & { sourceClass?: string }) | undefined;
				return itemDescription(id, item?.sourceClass, { warden: this.subclass() === 'warden', potionAttrib: (item as typeof item & { potionAttrib?: string })?.potionAttrib, level: item?.level, heroMaxHp: this.hero.maxHp });
			},
			iconFrame: (id) => this.bagItemFrame(id),
			onPick: (index) => this.chooseItemPicker(index),
			onCancel: () => this.clearItemPicker(),
		});
		this.gameWindows.push(this.itemPickerWindow);
	},

	/** Picker row (or cancel, with index -1): close the panel, then run the stored callback
	 * for a real pick. The callback re-validates the entry against the live bag first -
	 * the panel blocks hero actions while open, but this mirrors Java's own FIXME safety
	 * check on `curItem` rather than trusting the snapshot. */
	chooseItemPicker(this: DungeonScene, index: number): void {
		if (!this.itemPickerOpen) return;
		const cb = this.itemPickerOnPick;
		const entry = index >= 0 ? this.itemPickerEntries[index] : undefined;
		this.itemPickerWindow?.close();
		this.clearItemPicker(false);
		if (entry && cb) cb({ id: entry.id, instanceId: entry.instanceId });
	},

	/** Clears picker-only state after WindowStack closes the modal, including an outside click. */
	clearItemPicker(this: DungeonScene, refresh = true): void {
		this.itemPickerOpen = false;
		this.itemPickerEntries = [];
		this.itemPickerBody = undefined;
		this.itemPickerOnPick = null;
		this.itemPickerWindow = undefined;
		if (refresh) this.refresh();
	},

	/**
	 * Opens the executable subset of the Java alchemy catalogue. The window flow itself
	 * (pickers, craft tail, recipe list) lives in `items/alchemy.ts` behind
	 * `AlchemyFlowContext` - the file-size refactor's first extraction, behavior-identical.
	 */
	alchemyFlowContext(this: DungeonScene): AlchemySlotsContext {
		const scene = this;
		const slotWindow = createAlchemyWindowHost((window) => scene.gameWindows.push(window), () => scene.windowViewport().width);
		const context: AlchemySlotsContext = {
			bag: scene.bag,
			get alchemyEnergy() { return scene.alchemyEnergy; },
			set alchemyEnergy(value: number) { scene.alchemyEnergy = value; },
			get cookingHpCount() { return scene.cookingHpCount; },
			set cookingHpCount(value: number) { scene.cookingHpCount = value; },
			get magicImmune() { return scene.hero.magicImmune ?? false; },
			viaToolkit: false,
			onArtifactUsed: () => scene.armEnhancedRingsFromArtifact(),
			say: this.say.bind(this),
			openItemPicker: (title, entries, onPick) => this.openItemPicker(title, entries, onPick),
			itemDisplayName: (id, identified, instanceId) => this.itemDisplayName(id, identified, instanceId),
			refreshInventoryPanel: this.refreshInventoryPanel.bind(this),
			openAlchemySlots: () => openAlchemySlots(context),
			showAlchemyWindow: slotWindow.show,
			closeAlchemyWindow: slotWindow.close,
			itemFrame: (id) => scene.bagItemFrame(id),
			//`AlchemyScene.showIdentify` + `createEnergy` (tag v3.3.8): the scrap identifies
			//the pick (run-wide for potions, via the shared tail above) and plays the LIGHTNING
			//cue Java plays on every energize.
			markIdentified: (target) => identifyEnergized(scene, target),
			playSound: (cue) => runState.audio.cue(cue),
		};
		return context;
	},

	/** Runestone use-action dispatch, one entry per ported stone id (was a 7-branch else-if
	 * chain in `useItemById`, converted to a table per the section-11 KISS note so each newly
	 * ported stone adds one line, not one more clause). The generic `'stone'` id has no entry
	 * and falls through silently, like every other unhandled bag id. */
	useStoneById(this: DungeonScene, id: string, instanceId?: string): void {
		routeStoneAction(this.stoneActionContext(), id, instanceId);
	},

	/**
	 * `Talent.onScrollUsed()`/`onRunestoneUsed()`'s `RECALL_INSCRIPTION` Cleric half
	 * (tag `v3.3.8`): a Cleric with the talent records the used scroll/stone's class
	 * in the `UsedItemTracker` (300 turns at rank 2, else 10) for the recall spell.
	 * No-op for everyone else. (Upgrade scrolls never reach this - the read flow
	 * refuses them first; the non-Cleric refund half needs metamorphosis.)
	 */
	armRecallInscription(this: DungeonScene, sourceClass: string): void {
		if (this.heroClass !== 'cleric' || this.talentRank('recall_inscription') <= 0) return;
		addBuff(this.hero, 'recallUsed', recallTrackerDuration(this.talentRank('recall_inscription')));
		this.hero.recallItemClass = sourceClass;
	},

	/**
	 * `RecallInscription.chargeUse()`/`canCast()`'s tracker read (tag `v3.3.8`): the
	 * armed item class while the `UsedItemTracker` buff runs, `undefined` once it
	 * lapses (a lingering class field without the buff is a stale save, refused).
	 */
	recallTrackedClass(this: DungeonScene): string | undefined {
		if (this.hero.buffs['recallUsed'] === undefined) return undefined;
		return this.hero.recallItemClass;
	},

	/**
	 * `UsedItemTracker.desc()`'s `%1$s` (`RecallInscription.java`, tag `v3.3.8`):
	 * the tracked item's display name, mapped back from its Java class through the
	 * recall tables. `undefined` when the tracker lapsed (the window shows `?`).
	 */
	recallTrackedItemName(this: DungeonScene): string | undefined {
		const tracked = this.recallTrackedClass();
		if (tracked === undefined) return undefined;
		const portId = recallTrackedPortId(tracked);
		if (portId === undefined) return undefined;
		return this.itemDisplayName(portId, true);
	},

	stoneActionContext(this: DungeonScene): StoneActionContext {
		return {
			useStoneOfAugmentation: this.useStoneOfAugmentation.bind(this), useStoneOfFear: this.useStoneOfFear.bind(this),
			useStoneOfDeepSleep: this.useStoneOfDeepSleep.bind(this), useStoneOfShock: this.useStoneOfShock.bind(this),
			useStoneOfBlast: this.useStoneOfBlast.bind(this), useStoneOfBlink: this.useStoneOfBlink.bind(this),
			useStoneOfClairvoyance: this.useStoneOfClairvoyance.bind(this), useStoneOfEnchantment: this.useStoneOfEnchantment.bind(this),
			useStoneOfIntuition: this.useStoneOfIntuition.bind(this), useStoneOfDetectMagic: this.useStoneOfDetectMagic.bind(this),
			useStoneOfFlock: this.useStoneOfFlock.bind(this), useStoneOfAggression: this.useStoneOfAggression.bind(this),
		};
	},

	/** `Stylus`'s `INSCRIBE` action and `itemSelector`: the Java item picker may select any
	 * armor, then refuses unidentified or cursed armor before consuming the stylus. This port
	 * reuses its generic bag picker (equipped gear is not exposed by that picker) and rolls the
	 * real good-glyph pool; the selected armor remains in the bag, just as Java's item object does.
	 * The inscription animation and two-turn busy state have no equivalent UI/timing seam here.
	 */
	useStylus(this: DungeonScene, instanceId?: string): void {
		useStylusFlow(this.stylusContext(), instanceId);
	},

	/**
	 * The ArcaneStylus inscribe flow lives in `items/spells.ts` behind `StylusContext` -
	 * the file-size refactor's twenty-third extraction (with Alchemize below),
	 * behavior-identical.
	 */
	stylusContext(this: DungeonScene): StylusContext {
		const scene = this;
		type Armor = { id: string; instanceId?: string; quantity: number; identified?: boolean; cursed?: boolean; affix?: string };
		const carried = () => scene.bag.items as Armor[];
		return {
			hasStylus: (instanceId) => scene.bag.find('stylus', instanceId) !== undefined,
			consumeStylus: (instanceId) => { scene.bag.remove('stylus', 1, instanceId); },
			openPicker: (title, entries, onPick) => scene.openItemPicker(title, entries, onPick),
			armors: () => [...carried()],
			findArmor: (id, instanceId) => carried().find((item) => item.quantity > 0
				&& item.id === id && (item.instanceId ?? undefined) === (instanceId ?? undefined)) ?? null,
			rollGlyph: () => rollGeneratedAffix(GLYPH_TABLE, false, true) ?? null,
			say: scene.say.bind(scene),
			t,
		};
	},

	useAlchemize(this: DungeonScene, instanceId?: string): void {
		useAlchemizeFlow(this.alchemizeContext(), instanceId);
	},

	/**
	 * The Alchemize energize flow lives in `items/spells.ts` behind `AlchemizeContext` -
	 * the file-size refactor's twenty-third extraction (with Stylus above),
	 * behavior-identical.
	 */
	alchemizeContext(this: DungeonScene): AlchemizeContext {
		const scene = this;
		return {
			onScrollUsed: (factor, chance) => scene.onScrollUsed(factor, chance),
			hasSpell: (id, instanceId) => scene.bag.find(id, instanceId) !== undefined,
			consumeSpell: (id, instanceId) => { scene.bag.remove(id, 1, instanceId); },
			openPicker: (title, entries, onPick) => scene.openItemPicker(title, entries, onPick),
			energizables: () => [...scene.bag.items],
			findEnergizable: (id, instanceId) => scene.bag.items.find((item) => item.quantity > 0
				&& item.id === id && (item.instanceId ?? undefined) === (instanceId ?? undefined)) ?? null,
			bankEnergy: (amount) => { scene.alchemyEnergy += amount; },
			consumeTarget: (id, instanceId) => { scene.bag.remove(id, 1, instanceId); },
			//`WndEnergizeItem.energize()` ends in `item.identify()` (tag `v3.3.8`,
			//WndEnergizeItem.java:168) - see `identifyEnergized` for the class-wide half (R112).
			markIdentified: (target) => identifyEnergized(scene, target),
			targetName: (target) => scene.itemDisplayName(target.id, target.identified ?? false, target.instanceId),
			refreshPanels: () => { scene.refreshInventoryPanel(); },
			say: scene.say.bind(scene),
			t,
		};
	},

	/** `StoneOfFlock.activate(cell)`: Java fills every reachable non-solid cell within distance
	 * two with a temporary Sheep NPC. This port has no thrown-cell targeting, so the hero's
	 * cell is the center; the same radius is represented by a Chebyshev circle and each sheep
	 * uses the shared scheduled ally path with a tinted rat carrier sprite. */
	useStoneOfFlock(this: DungeonScene, instanceId?: string): void {
		useItemStoneOfFlock(this.stoneContext(), instanceId);
	},

	/** `StoneOfAggression.activate(cell)`: real Java marks the target for 20 turns, or
	 * `Aggression.DURATION / 4` (5 turns) when it is a BOSS **or MINIBOSS** - that is the whole
	 * condition, `Char.hasProp(ch, Property.BOSS) || Char.hasProp(ch, Property.MINIBOSS)`, not the
	 * target's alignment: an ordinary enemy gets the full 20 turns. This port used to shorten
	 * every non-ally to 5, i.e. 4x too short for every ordinary enemy, which this project's own
	 * coverage row then recorded as Java's rule. `addBuff` already applies the 20-turn default
	 * from `mwlBuffDurations`, so only the short case needs overriding. With no map-cell picker,
	 * this port uses the same nearest-visible-enemy convention as the other combat stones; the
	 * shared aggression branch then supports enemy-vs-enemy and enemy-vs-ally combat. */
	useStoneOfAggression(this: DungeonScene, instanceId?: string): void {
		useItemStoneOfAggression(this.stoneContext(), instanceId);
	},

	/** `StoneOfAugmentation.usableOnItem()`/`onItemSelected()`: real Java lets the player pick
	 * any enchantable weapon or armor to augment; this port auto-targets the hero's own equipped
	 * gear (the same auto-target-rather-than-a-picker convention `ScrollOfIdentify`/
	 * `ScrollOfRemoveCurse` already use) and the choice panel offers all five `AUGMENT_OPTIONS`
	 * (weapon SPEED/DAMAGE plus armor EVASION/DEFENSE plus NONE). Consumes the stone and
	 * opens the same choice panel the level-up armor-ability/subclass windows use.
	 */
	useStoneOfAugmentation(this: DungeonScene, instanceId?: string): void {
		useItemStoneOfAugmentation(this.stoneContext(), instanceId);
	},

	/** `StoneOfAugmentation.apply()` (`StoneOfAugmentation.java`, tag `v3.3.8`): sets the
	 * weapon or armor augment, then calls `ScrollOfUpgrade.upgrade(hero)` - which in
	 * v3.3.8 is presentation-only (`ScrollOfUpgrade.java:149-151`: three `Speck.UP`
	 * motes on the hero, no level change), not a free item upgrade. Both halves are
	 * ported: `weaponAugment` feeds the turn-cost/damage chain, `armorAugment` feeds
	 * `evasionFactor`/`DRMax`/`DRMin` (`coreSpawnTiles.ts`), and the choice plays the
	 * UP burst below. `none` clears both items' augments, like Java's NONE. */
	chooseAugment(this: DungeonScene, option: (typeof AUGMENT_OPTIONS)[number]): void {
		if (!this.augmentChoiceOpen) return;
		this.augmentChoiceOpen = false;
		//`StoneOfAugmentation.apply(Armor, Armor.Augment)` sets the armor's augment; `none` clears the weapon's and the armor's.
		//The Huntress's equipped "weapon" for augmenting is her spirit bow (`SpiritBow.augment`); every other class augments the
		//wielded weapon as before. The port's stone has no item picker, so a Huntress cannot also augment her melee weapon.
		const target = this.augmentTarget;
		this.augmentTarget = null;
		if (target) {
			//A Huntress's pick (`StoneOfAugmentation.onItemSelected`): the augment goes to exactly that item, and `none` clears only it.
			if (target === 'armor') this.armorAugment = option as 'evasion' | 'defense' | 'none';
			else if (target === 'bow') this.bowAugment = option as 'speed' | 'damage' | 'none';
			else this.weaponAugment = option as 'speed' | 'damage' | 'none';
		}
		else if (option === 'evasion' || option === 'defense') this.armorAugment = option;
		else if (option === 'none') { if (this.heroClass === 'huntress') this.bowAugment = 'none'; else this.weaponAugment = 'none'; this.armorAugment = 'none'; }
		else if (this.heroClass === 'huntress') this.bowAugment = option;
		else this.weaponAugment = option;
		//Java spends a second stone on the bow itself (`StoneOfAugmentation.apply()` targets
		//the picked item); the port's stone auto-targets the equipped weapon, so a Huntress's
		//weapon choice mirrors onto her bow's own augment (`SpiritBow.augment`) - an armor
		//choice leaves the bow alone, like Java. Stated in the R051 row.
		if (this.heroClass === 'huntress' && this.bag.find('spiritBow')
			&& (option === 'speed' || option === 'damage' || option === 'none')) {
			this.spiritBowAugment = option;
		}
		spawnTrapSpecks(this.effectLayer, this.effectBursts, this.hero.x, this.hero.y, 'up');
		this.syncHeroFromStats();
		this.say(t('port.log.augmentchosen', { augment: t(option === 'evasion' || option === 'defense' ? `items.stones.stoneofaugmentation$wndaugment.${option}` : `port.ui.augment.${option}`) }), 'highlight');
		this.refresh();
	},

	/** `StoneOfFear.activate(cell)`: real Java throws the stone at a chosen cell and applies a
	 * 20-turn `Terror` (`Terror.DURATION`) to whatever's there, unless it's an ally. This port now
	 * aims for real - a click (or arrow keys) picks the cell through MWG 0.7.7's renderer-free
	 * `TargetingController`, and the stone is consumed only once a legal cell is confirmed, so
	 * cancelling is free. 	error` is the same buff `ScrollOfTerror`
	 * already grants and 	akeMonsterTurn` already honors, so no new mechanic was needed here -
	 * only a new item id/use-action to reach it, the same gap `StoneOfAugmentation` closed for
	 * weapon augments. */
	useStoneOfFear(this: DungeonScene, instanceId?: string): void {
		useItemStoneOfFear(this.stoneContext(), instanceId);
	},

	/** `StoneOfDeepSleep.activate(cell)`: real Java applies a gradual `MagicalSleep` debuff (a
	 * few turns of `Drowsy` before the target actually falls asleep) to a mob at a thrown-to cell.
	 * This port already collapses that same gradual-then-asleep shape to an instant `sleeping =
	 * true` for `ScrollOfLullaby` (see its own comment), so this stone reuses the identical
	 * simplification rather than inventing a second one - the only difference from Lullaby is
	 * hitting one cell the player aims at instead of every visible mob at once, matching Java's
	 * own single-cell-vs-whole-screen distinction between the two items. */
	useStoneOfDeepSleep(this: DungeonScene, instanceId?: string): void {
		useItemStoneOfDeepSleep(this.stoneContext(), instanceId);
	},

	/** `StoneOfShock.activate(cell)`: real Java paralyzes every char within a `PathFinder`
	 * distance-2 area of the thrown-to cell (each `Buff.prolong(n, Paralysis.class, 1f)`, a
	 * 1-turn paralysis distinct from the flat 3-turn `paralysis` this port's own buff table
	 * already uses for every other paralysis source) and refunds the hero's wand `1 + hits`
	 * charges. This port aims the stone for real (a click picks the cell) but has no
	 * BFS-through-open-floor distance map handy in `main.ts`, so the area is approximated: the
	 * area is a plain Chebyshev-distance-2 circle around the aimed cell (ignoring walls, unlike
	 * Java's real flood fill), and
	 * every hit gets this port's existing 3-turn `paralysis` rather than a bespoke 1-turn variant
	 * (the shared `addBuff`/`BUFF_DURATION` mechanism has no per-call duration override) - stated
	 * simplifications, not silently dropped precision. The wand-charge refund is reproduced
	 * exactly, since `Actors.Charges.refund` already exists and no-ops harmlessly for classes
	 * without a wand, matching Java's own generic (and here mostly inert) `Belongings.charge()`. */
	useStoneOfShock(this: DungeonScene, instanceId?: string): void {
		useItemStoneOfShock(this.stoneContext(), instanceId);
	},

	/** `Bomb.execute(AC_LIGHTTHROW)` + `onThrow()`: lighting the fuse and throwing the bomb
	 * at a chosen passable, non-chasm cell, where it lands as a lit heap and `Bomb.Fuse`
	 * detonates it after 2 further turns. Refuses WITHOUT consuming when no free cell exists
	 * around a character target (pits/chasms are excluded - Java never lights a fuse over a pit
	 * either). The blast itself is `detonateGroundBomb`.
	 * `EnhanceBomb` recipes now produce identified specialty bomb ids. Their fuse and base
	 * explosion use this same path; per-bomb payload effects remain explicitly tracked in
	 * `PORT_COVERAGE.md` until each Java subclass has a matching status/terrain seam. */
	useBomb(this: DungeonScene, bombId = 'bomb', instanceId?: string): void {
		aimBombFlow(this.bombAimContext(), bombId, instanceId);
	},

	/**
	 * The bomb throw-aim flow lives in `items/bombs.ts` behind `BombAimContext` - the
	 * file-size refactor's twenty-fourth extraction, behavior-identical. The detonate
	 * half already lived there; only the aimer joins it.
	 */
	bombAimContext(this: DungeonScene): BombAimContext {
		const scene = this;
		return {
			hasBomb: (bombId, instanceId) => scene.bag.find(bombId, instanceId) !== undefined,
			beginAim: (opts) => scene.beginAiming(opts),
			canTargetCell: (x, y) => scene.level.passable(x, y) && !scene.isChasmCell(x, y),
			aimRange: () => mwlItemEffectValue('bombs', 'targetRange'),
			get pendingTarget() { return scene.bombTarget; },
			set pendingTarget(cell) { scene.bombTarget = cell; },
			detonateAt: (target, bombId, instanceId) => { useItemBomb(scene.bombContext(target), bombId, instanceId); },
		};
	},

	/** `Honeypot.execute()`'s SHATTER and THROW in one port action: aiming at the hero's own
	 * cell shatters at the feet (`AC_SHATTER`), any other confirmed cell is the throw landing
	 * (`onThrow`). The aim gate is the bomb's (passable, non-chasm) - Java would also let a pot
	 * fly over a pit and land intact there, which this aim path refuses outright instead.
	 * Throw range follows the thrown-weapon convention (6); Java flies the full PROJECTILE line. */
	useHoneypot(this: DungeonScene, instanceId?: string): void {
		useHoneypotFlow(this.honeypotContext(), instanceId);
	},

	/**
	 * The honeypot throw/shatter flow lives in `items/honeypot.ts` behind
	 * `HoneypotFlowContext` - the file-size refactor's twenty-second extraction,
	 * behavior-identical.
	 */
	honeypotContext(this: DungeonScene): HoneypotFlowContext {
		const scene = this;
		return {
			hasPot: (instanceId) => scene.bag.find('honeypot', instanceId) !== undefined,
			consumePot: (instanceId) => { scene.bag.remove('honeypot', 1, instanceId); },
			beginAim: (opts) => scene.beginAiming(opts),
			canTargetCell: (x, y) => scene.level.passable(x, y) && !scene.isChasmCell(x, y),
			get pendingTarget() { return scene.honeypotTarget; },
			set pendingTarget(cell) { scene.honeypotTarget = cell; },
			occupantAt: (x, y) => scene.creatureAt(x, y),
			isSpawnFree: (x, y) => scene.level.inside(x, y)
				&& (scene.level.passable(x, y) || scene.isChasmCell(x, y))
				&& !scene.creatureAt(x, y),
			releaseBee: (at, potPos, holderId) => {
				const bee = scene.spawnMonster('bee', at);
				bee.sleeping = false;
				bee.seesHero = false;
				bee.lastSeen = undefined;
				bee.potPos = { ...potPos };
				if (holderId !== null) bee.potHolderId = holderId;
			},
			leaveShatteredPot: (at, collectedByHero) => {
				const pot = { id: 'shatteredPot', quantity: 1, identified: true, sourceClass: 'ShatteredPot' };
				//`Honeypot.execute(AC_SHATTER)`: `if (!item.collect()) { level.drop(item, hero.pos); dropPot(hero, hero.pos); }` - a full bag drops it and re-anchors the bees.
				if (collectedByHero && scene.bagFitsPickup({ id: 'shatteredPot', quantity: 1, stackable: true })) { scene.bag.add({ ...pot, stackable: true }); return; }
				scene.spawnGroundItem('shatteredPot', at.x, at.y, pot);
				if (collectedByHero) potDropped(scene, scene.hero, at, 1);
			},
			spendTurn: () => { scene.actionSpentTurn = true; scene.spendHeroTurn(1); },
		};
	},

	useBrew(this: DungeonScene, brewId: string, instanceId?: string): void {
		useBrewFlow(this.brewFlowContext(), brewId, instanceId);
	},

	/** `UnstableBrew`'s `AC_CHOOSE` default (`UnstableBrew.java`, tag `v3.3.8`): Java
	 * opens the use window with Drink/Throw; the choice window is this port's
	 * chooser stand-in (the mage-staff imbue precedent). The brew is always known
	 * (`isKnown()` true), so no identification gate precedes the choice. */
	useUnstableBrew(this: DungeonScene, instanceId?: string): void {
		const brew = this.bag.find('unstableBrew', instanceId);
		if (!brew) return;
		const name = this.itemDisplayName('unstableBrew', brew.identified ?? false, brew.instanceId);
		showChoiceWindow(this.gameWindows, name,
			t('items.potions.brews.unstablebrew.desc'),
			[
				{ label: t('items.potions.potion.ac_drink'), onPick: () => this.drinkUnstableBrew(instanceId) },
				{ label: t('items.item.ac_throw'), onPick: () => this.throwUnstableBrew(instanceId) },
			]);
	},

	/** `UnstableBrew.apply()`: drink the rolled potion's own effect. The roll (and
	 * its Pharmacophobia zeroing of Healing) lives in `simulation/brews.ts`; the
	 * dispatch passes anonymous because Java `anonymize()`s the rolled flask, and
	 * `Potion.setKnown()` is a no-op for anonymous potions - the rolled class
	 * stays unknown. Like a quaffed potion, drinking spends no extra turn beyond
	 * the use itself. */
	drinkUnstableBrew(this: DungeonScene, instanceId?: string): void {
		if (!this.bag.find('unstableBrew', instanceId)) return;
		this.bag.remove('unstableBrew', 1, instanceId);
		const rolled = rollUnstableBrewDrink(() => runDrawFloat(1), isChallengeEnabled('no_healing'));
		this.applyPotionEffect(rolled, { anonymous: true });
	},

	/** `UnstableBrew.shatter()`: throw the rolled potion's shatter at the aimed
	 * cell. Aim is the bomb gate at thrown-weapon range (Java flies the full
	 * PROJECTILE line, the standing simplification every aimed throw makes); the
	 * throw spends the turn like every other brew shatter. */
	throwUnstableBrew(this: DungeonScene, instanceId?: string): void {
		if (!this.bag.find('unstableBrew', instanceId)) return;
		this.beginAiming({
			range: 6,
			validate: (cell) => this.level.passable(cell.x, cell.y) && !this.isChasmCell(cell.x, cell.y),
			onConfirm: (cell) => {
				if (!this.bag.find('unstableBrew', instanceId)) return;
				this.bag.remove('unstableBrew', 1, instanceId);
				const rolled = rollUnstableBrewShatter(() => runDrawFloat(1));
				//Anonymous like the drink: Java `anonymize()`s before `shatter()` too,
				//so the FOV mark is suppressed exactly like `setKnown()` does.
				shatterPotionAt(this.potionEffectsContext(), rolled, cell.x, cell.y, { anonymous: true });
				this.actionSpentTurn = true;
				this.spendHeroTurn(1);
			},
		});
	},

	/**
	 * The brew throw/aim/shatter flow lives in `simulation/brews.ts` behind
	 * `BrewFlowContext` - the file-size refactor's fifteenth extraction, behavior-identical.
	 * Blob seeding, the ooze affliction and the pending-aim cell stay scene-side; the
	 * module only decides them.
	 */
	brewFlowContext(this: DungeonScene): BrewFlowContext {
		const scene = this;
		return {
			get levelSize() { return { width: scene.level.width, height: scene.level.height }; },
			get pendingTarget() { return scene.brewTarget; },
			set pendingTarget(cell) { scene.brewTarget = cell; },
			hasBrew: (brewId, instanceId) => scene.bag.find(brewId, instanceId) !== undefined,
			consumeBrew: (brewId, instanceId) => { scene.bag.remove(brewId, 1, instanceId); },
			beginAim: (opts) => scene.beginAiming(opts),
			canTargetCell: (x, y) => scene.level.passable(x, y) && !scene.isChasmCell(x, y),
			isSolid: (x, y) => !scene.level.inside(x, y) || !scene.level.passable(x, y),
			creatureAt: (x, y) => scene.creatureAt(x, y),
			afflictOoze: (creature) => { addBuff(creature as Creature, 'ooze'); },
			seedBlob: (kind, x, y, volume) => {
				if (kind === 'inferno') scene.inferno.seed(x, y, volume);
				else if (kind === 'blizzard') scene.blizzard.seed(x, y, volume);
				else scene.electricity.seed(x, y, volume);
			},
			spendTurn: () => { scene.actionSpentTurn = true; scene.spendHeroTurn(1); },
		};
	},

	removeGroundItem(this: DungeonScene, g: GroundItem): void {
		this.groundItems.splice(this.groundItems.indexOf(g), 1);
		this.sprite(g).destroy();
		this.spriteFor.delete(g.id);
		this.showTopHeapSprite(g.x, g.y);
	},

	/** Compatibility name for blast callers; all already-rolled damage enters the same
	 * `Char.damage()` dispatch below. Returns true when the hero died. */
	applyBlastDamage(this: DungeonScene, c: Creature, damage: number, pierceArmor: boolean, cause: 'foe' | 'fire' = 'fire'): boolean {
		return this.applyCharacterDamage(c, damage, {
			pierceArmor,
			cause,
			onHeroDeath: () => this.say(t('items.bombs.bomb.ondeath'), 'negative'),
			onNonWeaponBossDamage: (target) => this.disqualifyBossChallenge(target),
		});
	},

	/**
	 * `Char.damage()`'s tail (`ShieldBuff.processDamage()`, `HP -= dmg`, the PhantomPiranha teleport, the Mirror/Prismatic fades; tag `v3.3.8`) as the one place
	 * both damage routes write a non-hero defender's HP: `applyCharacterDamage` below and `attack()`'s landed-hit tail (`applyExecutesAndDamage`). Returns the damage that
	 * reached HP after the shields and whether a fade took over the character (the caller then stops, as Java's `damage()` returns before the death check).
	 */
	commitCharacterHp(this: DungeonScene, c: Creature, damage: number, phantom: { attacker?: Creature } | null): { damage: number; faded: boolean } {
		damage = absorbCreatureShields(c, damage, this.ascendedTurns > 0);
		c.hp -= damage;
		//Java's `PhantomPiranha.damage()` teleports a surviving fish after the HP change (`phantom` carries the attacker, absent for a source-less hit).
		if (phantom && c.hp > 0) this.phantomPiranhaTeleport(c, phantom.attacker);
		//`MirrorImage.damage()` fades on the first positive hit and `PrismaticImage.die()` starts its
		//healable fade (tag `v3.3.8`): both are defender `damage()` behaviours, so they belong in
		//the shared tail rather than at each caller (the wand zap loop used to be the only one
		//that ran them on a direct hit).
		return { damage, faded: this.fadeMirrorOnDamage(c, damage) || this.enterPrismaticFade(c, damage) };
	},

	/**
	 * Shared scene-backed `Char.damage()` boundary for rolled hits that do not first pass through
	 * `Char.attack()`. Bombs, armor abilities and their sibling blast effects converge here;
	 * `BombEffectsContext.applyCharacterDamage` bridges ordinary bomb detonation into this same
	 * method instead of maintaining a second production copy in `items/bombEffects.ts`.
	 *
	 * Ordering follows the source call sites: target invulnerability first; optional source-class
	 * callbacks; hero `Hero.damage()`/shield handling or mob armor; Aura then Doom; defender
	 * `damage()` curves and special overrides; shields; HP write; damage hooks; wake/death. `DR`
	 * is already subtracted by callers that pass `pierceArmor: true`.
	 */
	applyCharacterDamage(this: DungeonScene, c: Creature, rawDamage: number, options: CharacterDamageOptions): boolean {
		let damage = rawDamage;
		if (Char.isHero(c)) {
				//`Char.damage()` detaches `MagicalSleep` on any damage (tag `v3.3.8`); the attack tail carries the same line.
			if (this.hero.buffs['magicalSleep'] !== undefined) delete this.hero.buffs['magicalSleep'];
		//`Char.damage()`'s LifeLink block precedes the shield chain (R001): the hero's `LifeLinkSpell` partner takes its share first.
			if (!options.lifeLink) damage = this.applyLifeLinkSplit(this.hero, damage).damage;
		damage = this.absorbHeroDamage(damage, options.magical === true, false, options.heroAbsorb);
			this.hero.hp -= damage;
			this.showDamage(this.hero, damage);
			if (this.hero.hp <= 0 && !options.deferKill) {
				options.onHeroDeath?.();
				this.kill(this.hero, options.cause);
				return true;
			}
			return false;
		}
		//`Sheep.damage()` and `SentryRoom$Sentry.damage()` (tag `v3.3.8`) are no-ops for
		//every source, not just bombs.
		if (c.allyKind === 'sheep' || c.kind === 'sentry') return false;
		//These NPCs override `damage(int, Object)` with a no-op (tag `v3.3.8`):
		//`RatKing`, `Shopkeeper`, `Ghost`, `Wandmaker`, `Blacksmith` and `Imp` (plus
		//`ImpShopkeeper`, which inherits `Shopkeeper`'s). `WandOfWarding.Ward` is also
		//flagged NPC but inherits `Char.damage()`, so keep that exception damageable.
		if (npcHasNoOpDamageAndBuff(c)) return false;
		//`Challenge.SpectatorFreeze` makes `Char.isInvulnerable()` true for every
		//damage source (tag `v3.3.8`). Bombs, Stone of Blast and the other blast
		//callers all converge here, so preserve their roll but discard HP damage.
		if (c.buffs['spectatorFreeze'] !== undefined) return false;
		if (c.kind === 'yog' && this.yogShielded(c)) return false;
		if (c.kind === 'yogFist' && this.guardFist(c)) return false;
		//`Pylon.isInvulnerable()`: an inactive pylon takes nothing from any source, not just from
		//`attack()`. Moved here with the `damage()` curves below, so a bomb or an armor ability
		//cannot damage a dormant pylon the way `Char.damage()` refuses to.
		if (c.kind === 'pylon' && !c.pylonActive) return false;
		if (this.gnollMineInvulnerable(c)) return false;
		if (this.crystalMineInvulnerable(c)) return false;
		options.onNonWeaponBossDamage?.(c);
		if (!options.pierceArmor) damage = Math.max(0, damage - runDrawNormal(c.armor[0], c.armor[1]));
		//`Char.damage()`'s LifeLink block runs first, ahead of Aura/PowerBuff/Doom (`Char.java` 823-846, tag `v3.3.8`): the hit is divided across the
		//links and each partner takes its share as a `LifeLink`-sourced `damage()` of its own (`options.lifeLink` is what stops it re-splitting). Every
		//source reaches it here, not just melee: a bomb or a trap on a linked add bleeds the King too.
		if (!options.lifeLink) damage = this.applyLifeLinkSplit(c, damage).damage;
		//`AuraOfProtection.AuraBuff` is a defender-side `Char.damage()` modifier (tag `v3.3.8`),
		//so blast damage must pass through the same nearby same-alignment reduction as attacks.
		if (!options.skipAura) damage = this.auraProtectedDamage(c, damage);
		//`Char.damage()` (tag `v3.3.8`): a PowerOfMany-powered defender takes 25% less
		//damage, or `30% + 5% per LIFE_LINK rank` with that talent - the same reduction
		//the attack() tails apply, now shared by every source through this dispatch,
		//in Java's own Aura-then-PowerBuff-then-Doom order.
		if (c.buffs['powerOfMany'] !== undefined) {
			damage = Math.round(damage * powerOfManyDamageFactor(c.buffs['lifeLinkSpellBuff'] !== undefined ? this.talentRank('life_link') : 0));
		}
		//This shared blast/bomb/ability path models Char.damage() for non-hero targets;
		//apply Doom after Aura and before the target-specific curve and shields.
		//`Char.damage()` detaches `MagicalSleep` on any damage, after PowerOfMany and before Doom (tag `v3.3.8`); the attack tail carries the same line.
		if (c.buffs['magicalSleep'] !== undefined) delete c.buffs['magicalSleep'];
		recoverFromFear(c.buffs); //`Char.damage()`: `Terror.recover()` / `Dread.recover()`
		if (!options.skipDoom) damage = doomDamage(damage, c);
		//`Char.damage()` / `ShadowAlly.glyphLevel(AntiMagic.class)` (`Char.java` and
		//`ShadowClone.java`, tag `v3.3.8`): on an AntiMagic-resisted magical source,
		//the clone can use the hero's glyph and armor level. This port's `magical`
		//option stands in for Java's exact source-class list; `glyphLevel()` consumes
		//its own Int(4) draw, separate from the attack-only `defenseProc` gate above.
		const cloneAntiMagicShare = options.magical === true && c.allyKind === 'shadowClone'
			&& shadowCloneArmorProc(runDrawInt(0, 4), this.talentRank('cloned_armor'), this.armorId != null);
		if (cloneAntiMagicShare && this.armorGlyphActive(c) && this.armorGlyph === 'antimagic') {
			const level = Math.max(0, this.degradedLevel(this.armorLevel));
			const multiplier = this.armorProcMultiplier(c);
			damage = Math.max(0, damage - runDrawNormal(Math.round(level * multiplier), Math.round((3 + level * 1.5) * multiplier)));
		}
				//`Char.damage()`'s `damage *= resist(srcClass)` (`Char.java`, tag `v3.3.8`) - ICY/ELECTRIC/FIERY
				//holders halve their opposing source classes, right after Doom and before the one `Math.round`.
				if (options.sourceElement) damage = sourceElementResisted(damage, options.sourceElement, c.kind, c.elementalType, c.yogFistType);
		//`Char.damage()`'s `resist(srcClass)` also reads the defender's own instance `resistances`
		//set: `YogFist.BurningFist` adds `GeyserTrap.class` (tag `v3.3.8`), so the burning fist
		//takes half of a geyser's hit. Same static 0.5 with one `Math.round`, beside the element
		//halves; no class registers `GeyserTrap.class` in its immunities, so Java's
		//`isImmune(srcClass)` zero never fires for this source.
		if (options.sourceClassResistHalf) damage = Math.round(damage * 0.5);
		//Every defender-side `damage()` override (`Pylon` 14+/15, `Eye` /4 while charging,
		//`DemonSpawner` 19+/20, `Slime`/`CausticSlime` 4+/5) is part of `Char.damage()`, so it
		//applies to *any* source that reaches a mob through `damage()` - including a bomb blast
		//(`Bomb.explode` calls `ch.damage(dmg, this)`) and an armor ability. It used to live only
		//inside `attack()`, which meant a blast or an ability hit a charged pylon or a slime for
		//far more than Java's curve allows; see `PORT_COVERAGE.md`.
		damage = applyDefenderDamageCurves(c.kind, damage, { beamCharged: c.beamCharged === true });
		//`ChampionEnemy.damageTakenFactor()` runs inside `Char.damage()` for every source
		//(`Char.java`, tag `v3.3.8`), with a ceiling per buff - Giant 0.2, AntiMagic 0.5,
		//Growing 1/multiplier (Blessed/Projecting/Blazing keep the default 1). `rollDamage`
		//carries the attack-path copy, so this dispatch carries every other source (bombs,
		//zaps, traps, blobs, bolts, spirit-bow shots). Java's `Mob.damage()` overrides run
		//the curves above ahead of `Char.damage()`, so the factor lands after them here,
		//ahead of the shields and the HP write below.
		if (c.champion === 'giant') damage = Math.ceil(damage * 0.2);
		else if (c.champion === 'antimagic') damage = Math.ceil(damage * 0.5);
		else if (c.champion === 'growing') damage = Math.ceil(damage / (c.championPower ?? 1.19));
		damage = this.gnollMineDamageTaken(c, damage);
		//`DwarfKing.damage()` (phase 3) and `RustedFist.damage()` bank every hit into the same
		//`Viscosity.DeferedDamage` pool instead of losing HP - also a `damage()` override, so also
		//source-independent.
		if (this.deferMonsterDamage(c, damage)) return false;
		//The fist `damage()` overrides are source-independent too, so the blast seam runs the
		//same pair `attack()` runs (harvest never routes a blast, hence no exemption flag).
		damage = this.rottingBleedConvert(c, damage, false);
		damage = this.soiledGrassCut(c, damage);
		//The DKBarrier, a statue's `BlockBuff` and DM-300's PylonEnergy barrier are `ShieldBuff` pools drained by `commitCharacterHp`'s `absorbCreatureShields` below, with every other pool.
		// Java's `PhantomPiranha.damage()` halves direct bomb/blast damage before HP is changed,
		// then teleports a surviving fish. These blast callers do not retain a Java `Char` source,
		// so the source-less random-water branch is the honest port seam.
		const phantomDirect = c.kind === 'phantomPiranha';
		if (phantomDirect) damage = this.phantomPiranhaDamage(c, damage);
		//`ShieldBuff.processDamage()` (`Char.damage()`, tag `v3.3.8`): all shared buffs
		//absorb after the target's own damage override and before HP. Keep DivineShield's
		//AscendedForm gate and PowerOfMany's lower priority in the one common scene seam.
		const preHp = c.hp;
		//The shield absorb, the HP write, the PhantomPiranha teleport and the Mirror/Prismatic fades are `Char.damage()`'s tail,
		//shared with `attack()`'s landed-hit tail (`commitCharacterHp`): the two used to carry hand-rolled copies.
		const committed = this.commitCharacterHp(c, damage, phantomDirect ? {} : null);
		damage = committed.damage;
		if (committed.faded) {
			options.onFade?.();
			return false;
		}
		this.lockedFloorBossDamage(c, damage, preHp - c.hp);
		if (c.kind === 'tengu') this.clampTenguBracket(c, preHp);
		this.gnollMineAfterDamage(c, preHp);
		this.crystalMineAfterDamage(c);
		this.brightDarkHalfHp(c, preHp);
		if (c.kind === 'yog' && c.hp > 0) this.yogDamageHook(c, preHp);
		if (c.kind === 'king' && c.hp > 0 && (c.kingPhase ?? 1) === 1) {
			const taken = Math.max(0, preHp - c.hp);
			c.kingSummonCd = (c.kingSummonCd ?? 0) - taken / 8;
			c.kingAbilityCd = (c.kingAbilityCd ?? 0) - taken / 8;
		}
		if (c.kind === 'king' && c.hp > 0) this.kingDamageHook(c);
		this.showDamage(c, damage);
		c.sleeping = false;
		if (c.hp <= 0) { if (!options.deferKill) this.kill(c, options.cause); }
		else if (c.kind === 'tengu') this.tenguBracketJump(c, preHp);
		return false;
	},

	/** `Bomb.explode(cell)`: `NormalIntRange(4 + scalingDepth, 12 + 3*scalingDepth)` minus armor
	 * on every char caught in it, hero included (a bomb does not discriminate - the hero's share
	 * runs through `absorbHeroDamage`/`kill` like every other source, plus the real `ondeath`
	 * line when it kills). The radius is the bomb's own `explosionRange()` - `1` for a plain bomb,
	 * overridden per specialty subclass below. Tengu's `BombAbility`
	 * reuses this with its own ordnance (`fuseTurns: 3`, range-2 flood fill,
	 * `NormalIntRange(5 + scalingDepth, 10 + 2*scalingDepth)`), read off the payload's
	 * 	enguBomb` flag - same routine, same chaining, only the numbers differ. The flood
	 * fill through non-solid/flammable terrain is a passable-cell Chebyshev circle here (the
	 * same shape `useStoneOfBlast` already uses); 	his.depth` stands in for
	 * `scalingDepth` the same way. `Heap.explode()`'s bomb-chaining is reproduced: other
	 * bomb heaps in the blast detonate through the same routine, guarded by `chained`.
	 * Destructive variants now also destroy affected flammable terrain before damage, as Java
	 * does; heap container/exotic-item details and the blast presentation remain simplified.
	 * Returns true when the blast kills the hero. */
	detonateGroundBomb(this: DungeonScene, g: GroundItem, chained: Set<string>): boolean {
		return detonateBomb(g, chained, this.bombEffectsContext());
	},

	bombEffectsContext(this: DungeonScene): BombEffectsContext {
		return {
			hero: this.hero,
			creatures: this.creatures,
			groundItems: this.groundItems,
			depth: this.depth,
			progressionLevel: this.progression.level,
			level: this.level,
			isFlammableTerrain: (x, y) => this.isFireFlammableTerrain(x, y),
			burnFlammableTerrain: (x, y) => this.destroyBombTerrain(x, y),
			// Java's Heap.explode() preserves unique, upgradable, and equipable items (see `explodeHeapEntry`).
			explodeGroundItem: (ground, chained) => this.explodeHeapEntry(ground, chained),
			creatureAt: (x, y) => this.creatureAt(x, y),
			groundItemAt: (x, y) => this.groundItemAt(x, y),
			removeGroundItem: (ground) => this.removeGroundItem(ground),
			//`WoollyBomb`: `sheep.initialize(Dungeon.bossLevel() ? 20 : 200)`.
			spawnSheep: (at) => this.spawnSheep(at, this.depth in BOSSES ? 20 : 200),
			seedFire: (x, y, duration) => this.fire.seed(x, y, duration),
			seedSmoke: (x, y, volume) => this.smokeScreen.seed(x, y, volume),
			growRegrowthBomb: (x, y) => growRegrowthBomb(this, x, y),
			cureHeroBuffs: () => this.cureHeroBuffs(),
			noHealing: isChallengeEnabled('no_healing'),
 			healHeroFromRegrowth: () => {
 				const amount = Math.round(0.8 * this.hero.maxHp + 14);
 				if (amount > this.healingLeft) this.healingLeft = amount;
 				this.healingPercent = Math.max(this.healingPercent, 0.25);
 			},
			onBombDeath: () => this.say(t('items.bombs.bomb.ondeath'), 'negative'),
			onPharmacophobia: () => this.say(t('port.log.pharmacophobia'), 'negative'),
			absorbHeroDamage: (amount) => this.absorbHeroDamage(amount),
			applyCharacterDamage: (target, amount, options) => this.applyCharacterDamage(target, amount, options),
			protectDamage: (target, amount) => this.auraProtectedDamage(target, amount),
			phantomPiranhaDamage: (target, amount) => this.phantomPiranhaDamage(target, amount),
			phantomPiranhaSurvived: (target) => this.phantomPiranhaTeleport(target),
			showDamage: (target, amount) => this.showDamage(target, amount),
			kill: (target, cause) => this.kill(target, cause),
			say: (message, level) => this.say(message, level),
			yogShielded: (target) => this.yogShielded(target),
			guardFist: (target) => this.guardFist(target),
			clampTenguBracket: (target, previousHp) => this.clampTenguBracket(target, previousHp),
			onBossDamageTaken: (target, dealt, hpLost) => this.lockedFloorBossDamage(target, dealt, hpLost),
			yogDamageHook: (target, previousHp) => this.yogDamageHook(target, previousHp),
			kingDamageHook: (target) => this.kingDamageHook(target),
			tenguBracketJump: (target, previousHp) => this.tenguBracketJump(target, previousHp),
			onNonWeaponBossDamage: (target) => this.disqualifyBossChallenge(target),
		//`BombAbility.act()`: presence in Tengu's blast both fouls the bosses challenge
		//and scores -100, outside the `dmg > 0` guard (`Tengu.java`, tag `v3.3.8`).
		onTenguBombHeroHit: () => {
			this.foulBossChallenge();
			addBossScore(this, 1, -100);
		},
		//`Bomb.explode()` (tag `v3.3.8`): BLAST always, the 30-mote burst only when
		//destructive, FOV-gated like every other speck seam.
		blastPresentation: (x, y, destructive) => { runState.audio.cue('blast', 1); if (destructive && this.fov.isVisible(x, y)) spawnTrapSpecks(this.effectLayer, this.effectBursts, x, y, 'blast'); },
		};
	},

	beckonMobs(this: DungeonScene): void {
		for (const c of this.creatures) {
			if (c.isHero || c.isNPC) continue;
			//ScrollOfRage's beckon and NoisemakerFuse's alarm both honor the same Java override.
			if (ignoresCrystalGuardianBeckon(c.kind, c.sleeping === true)) continue;
			c.sleeping = false;
			c.seesHero = true;
			c.lastSeen = { x: this.hero.x, y: this.hero.y };
		}
	},

	/** `Bomb.Fuse.act()`: lit bombs tick down once per hero turn (`Actor.addDelayed(fuse, 2)`
	 * is two fuse-acts, i.e. two rounds) and detonate at zero. `NoisemakerFuse` instead arms at
	 * zero and then acts on its own (see below). Called from the end-of-turn pipeline, where a
	 * hero-killing blast returns true exactly like fatal buff damage. A running Timekeeper freeze
	 * stops every automatic actor, fuses included, but a triggered noisemaker refuses `freeze()`
	 * in Java, so its alarm keeps running. Lit bombs ride ordinary ground-item payloads, so
	 * leaving the floor or saving/loading carries them exactly like any other heap (Java abandons
	 * level actors on descent the same way). Returns true when a blast kills the hero. */
	tickBombFuses(this: DungeonScene): boolean {
		let heroDied = false;
		for (const g of [...this.groundItems]) {
			if (g.kind !== 'bomb' || !g.item) continue;
			if (!this.groundItems.includes(g)) continue; //chained-detonated earlier this tick
			const armedNoisemaker = g.item.id === 'noisemaker' && g.item.noisemakerArmed === true;
			if (this.timeBubbleTurns > 0 && !armedNoisemaker) continue;
			if (armedNoisemaker) {
				//`NoisemakerFuse.act()` once triggered: any char on its cell sets it off, otherwise
				//it screams every 6 acts and beckons the level toward the cell.
				if (this.creatureAt(g.x, g.y)) {
					if (this.detonateGroundBomb(g, new Set())) heroDied = true;
					continue;
				}
				const left = (g.item.noisemakerAlertIn ?? 1) - 1;
				if (left <= 0) {
					this.beckonMobs();
					g.item.noisemakerAlertIn = 6;
				} else g.item.noisemakerAlertIn = left;
				continue;
			}
			const fuse = g.item.fuseTurns;
			if (fuse === undefined) continue;
			if (fuse <= 1) {
				//`NoisemakerFuse.trigger()`: the first trigger arms the alarm instead of exploding,
				//spending the fuse; a plain bomb (or Tengu ordnance) detonates here.
				if (g.item.id === 'noisemaker') {
					delete g.item.fuseTurns;
					g.item.noisemakerArmed = true;
					g.item.noisemakerAlertIn = 1;
					continue;
				}
				if (this.detonateGroundBomb(g, new Set())) heroDied = true;
			} else g.item.fuseTurns = fuse - 1;
		}
		return heroDied;
	},

	/** `StoneOfBlast.activate(cell)` -> `Bomb.ConjuredBomb().explode(cell)`: real Java flood-fills
	 * a `PathFinder` distance-1 area through non-solid/flammable terrain (`explosionRange() = 1`,
	 * the `Bomb` base class default, never overridden by `ConjuredBomb`) and deals
	 * `NormalIntRange(4 + scalingDepth, 12 + 3*scalingDepth)` damage, minus armor, to every char
	 * caught in it - the hero included, since a bomb does not discriminate. The port uses the
	 * same 8-neighbour flood-fill shape through passable or flammable cells, and reuses
	 * 	his.depth` for `scalingDepth` (the same substitution every other
	 * depth-scaled formula in this file already makes). The hero's own share of the blast, if
	 * caught in range, goes through the existing `absorbHeroDamage`/`kill` path exactly like
	 * `applyTrapBlast`'s hero branch does. Flammable terrain is now destroyed before this damage
	 * pass, matching the destructive `ConjuredBomb`; heap container/exotic-item handling and the
	 * exact wall-aware flood fill remain simplified. */
	useStoneOfBlast(this: DungeonScene, instanceId?: string): void {
		useItemStoneOfBlast(this.stoneContext(), instanceId);
	},

	/** `StoneOfBlink.activate(cell)` -> `ScrollOfTeleportation.teleportToLocation(curUser, cell)`:
	 * real Java throws the stone at a player-aimed cell and blinks the hero there directly (a
	 * short, precise, player-chosen hop - `onThrow`'s own logic even steps back one cell along the
	 * path if a char already occupies the aimed cell). This port now aims for real, so Blink is a
	 * genuine player-chosen hop again, distinct from `ScrollOfTeleportation`'s full-level random
	 * jump; the one simplification is that an occupied or impassable aimed cell is refused outright
	 * rather than Java's step-back-along-the-path. */
	useStoneOfBlink(this: DungeonScene, instanceId?: string): void {
		useItemStoneOfBlink(this.stoneContext(), instanceId);
	},

	/** `StoneOfClairvoyance.activate(cell)`: real Java marks every cell within a `DIST = 20`
	 * diamond (via `ShadowCaster.rounding`) around the thrown-to cell `mapped` (visible on the map
	 * regardless of current sight) and reveals any secret terrain caught in that same area - a
	 * smaller, localized cousin of the already-ported `ScrollOfMagicMapping`'s whole-floor
	 * `revealAll()`. This port now aims for real (a click picks the center) but has no per-cell
	 * partial reveal primitive, so it reproduces the same real DIST=20 radius as a plain Chebyshev circle
	 * (ignoring walls, the same simplification the light/AoE stones above already make) by adding
	 * each cell directly to `FieldOfView.explored` (a public, mutable `Set`) rather than calling
	 * `revealAll()`'s whole-level version. */
	useStoneOfClairvoyance(this: DungeonScene, instanceId?: string): void {
		useItemStoneOfClairvoyance(this.stoneContext(), instanceId);
	},

	/** `StoneOfEnchantment.onItemSelected()`: imbue a picked weapon or armor with a random
	 * enchantment/glyph (`Weapon.enchant()`/`Armor.inscribe()` - good pool only, never a
	 * curse, overwriting whatever affix was there: `enchant(ench)` assigns unconditionally).
	 * Real Java's `usableOnItem` is `ScrollOfEnchantment.enchantable()` (any upgradable
	 * weapon/armor); this port's bag holds `weaponReward`/`armorReward` items (affix rides
	 * into `equipWeapon`/`equipArmor` already), so those are the eligible set, picked through
	 * the generic panel with the real `inv_title`. Armor *inscription* as such needs no
	 * separate path - a bag armor item takes a `GLYPH_TABLE` roll the same way a weapon takes
	 * an `ENCHANT_TABLE` one. Deliberate gaps, same family as Transmutation's: equipped gear
	 * is not targetable (bag-only picker), and the exotic `ScrollOfEnchantment`'s own
	 * choose-your-enchant window has no expression (the stone is random in Java too). */
	useStoneOfEnchantment(this: DungeonScene, instanceId?: string): void {
		useItemStoneOfEnchantment(this.stoneContext(), instanceId);
	},

	/** `WndResurrect` (tag `v3.3.8`): dying with an unblessed ankh offers resurrection keeping two
	 * items instead of the game-over path below. False when no unblessed ankh is carried (or the
	 * run is already over), so the caller falls through to the defeat panel. */
	openResurrectWindow(this: DungeonScene): boolean {
		if (this.gameOver) return false;
		const ankh = this.bag.items.find((item) => item.id === 'ankh'
			&& !(item as typeof item & { blessed?: boolean }).blessed && (item.quantity ?? 0) > 0);
		if (!ankh) return false;
		this.resurrectPending = true;
		this.resurrectAnkhInstanceId = ankh.instanceId;
		this.resurrectKeep1 = { id: this.weaponId, instanceId: this.weaponInstanceId };
		this.resurrectKeep2 = { id: this.armorId, instanceId: this.armorInstanceId };
		this.awaitingInput = false;
		this.openResurrectKeeps();
		return true;
	},

	/** The keeps window itself: Java's title/message plus two keep buttons and the confirm button,
	 * mapped onto `showChoiceWindow` rows (picker rows can only name items, never actions). */
	openResurrectKeeps(this: DungeonScene): void {
		if (this.resurrectKeep1 == null) this.resurrectKeep1 = { id: this.weaponId, instanceId: this.weaponInstanceId };
		if (this.resurrectKeep2 == null) this.resurrectKeep2 = { id: this.armorId, instanceId: this.armorInstanceId };
		const keep1 = this.resurrectKeep1;
		const keep2 = this.resurrectKeep2;
		showChoiceWindow(this.gameWindows, t('windows.wndresurrect.title'), t('windows.wndresurrect.message'), [
			{ label: this.itemDisplayName(keep1.id, true, keep1.instanceId), onPick: () => this.openResurrectSelector(1) },
			{ label: this.itemDisplayName(keep2.id, true, keep2.instanceId), onPick: () => this.openResurrectSelector(2) },
			{ label: t('windows.wndresurrect.confirm'), onPick: () => this.confirmResurrect() },
		]);
	},

	/** Keep-slot selector: Java's `itemSelector` admits everything but ankhs and bags. Picking the
	 * item already kept in the other slot is impossible - the list excludes it, which lands the
	 * same `both slots equal â†’ clear the other` rule without a second step. */
	openResurrectSelector(this: DungeonScene, slot: 1 | 2): void {
		const other = slot === 1 ? this.resurrectKeep2 : this.resurrectKeep1;
		const rows = this.bag.items
			.filter((item) => isResurrectKeepCandidate(item)
				&& !(other != null && item.id === other.id && (item.instanceId ?? null) === (other.instanceId ?? null)))
			.map((item) => ({ id: item.id, instanceId: item.instanceId, identified: true, quantity: item.quantity ?? 1 }));
		this.openItemPicker(t('windows.wndresurrect.prompt'), rows, (pick) => {
			if (slot === 1) this.resurrectKeep1 = { id: pick.id, instanceId: pick.instanceId };
			else this.resurrectKeep2 = { id: pick.id, instanceId: pick.instanceId };
			this.openResurrectKeeps();
		});
	},

	/** `WndResurrect.resurrect()`: consume the ankh, lose everything but the keeps, and regenerate
	 * the depth - `InterlevelScene.Mode.RESURRECT` minus its locked-floor branch (boss seals here
	 * are flags, not a generic locked level, so preserved items and the LostBackpack have no seam).
	 * Lost goods vanish outright (no bag system could carry a LostBackpack); gold is not an item
	 * and stays. Gear left behind unequips to the port's unarmed minima - `startingWeapon` and
	 * `clothArmor`, the same "no gear" floor the rest of the port already treats as empty. */
	confirmResurrect(this: DungeonScene): void {
		const keep1 = this.resurrectKeep1;
		const keep2 = this.resurrectKeep2;
		if (keep1 == null || keep2 == null) {
			this.openResurrectKeeps();
			return;
		}
		this.resurrectPending = false;
		this.bag.remove('ankh', 1, this.resurrectAnkhInstanceId);
		for (const item of partitionResurrectKeeps(this.bag.items, keep1, keep2).lost) {
			this.bag.remove(item.id, item.quantity ?? 1, item.instanceId);
		}
		const kept = (id: string | undefined, instanceId: string | undefined): boolean =>
			(keep1.id === id && (keep1.instanceId ?? null) === (instanceId ?? null))
			|| (keep2.id === id && (keep2.instanceId ?? null) === (instanceId ?? null));
		if (!kept(this.weaponId, this.weaponInstanceId)) {
			this.weaponId = 'startingWeapon';
			this.weaponInstanceId = undefined;
			this.weaponSourceClass = 'unarmed';
			this.weaponTier = 1;
			this.weaponLevel = 0;
			this.weaponAffix = null;
			this.weaponHardened = false;
			this.weaponCursed = false;
			this.weaponCursedKnown = false;
			this.weaponIdentified = true;
			this.weaponCurseInfusionBonus = false;
		}
		if (!kept(this.armorId, this.armorInstanceId)) {
			this.armorId = 'clothArmor';
			this.armorInstanceId = undefined;
			this.armorSourceClass = 'clothArmor';
			this.armorTier = 1;
			this.armorLevel = 0;
			this.armorGlyph = null;
			this.armorHardened = false;
			this.armorCursed = false;
			this.armorCursedKnown = false;
			this.armorIdentified = true;
			this.armorCurseInfusionBonus = false;
		}
		this.syncHeroFromStats();
		this.hero.hp = this.hero.maxHp;
		//`Hero.resurrect()`: full health plus 3 turns of invisibility (`LostInventory` has no model here).
		addBuff(this.hero, 'invisibility', 3);
		this.enterLevel();
		this.awaitingInput = true;
		this.refresh();
	},

	/** `Ankh.execute(AC_BLESS)` (tag `v3.3.8`): a full waterskin blesses the ankh, emptying
	 * the waterskin and spending the hero's turn (`hero.spend(1f)`). Java lists BLESS only on an
	 * unblessed ankh beside a full waterskin; this port's action rows are unconditional, so a
	 * thirsty hero gets the refusal line instead of no button. Blessing an already-blessed ankh
	 * re-runs the same rite (the flag is idempotent) rather than growing a second state. Java's
	 * DRINK sample and speck burst have no seam here (see PORT_COVERAGE.md's ankh row). */
	useAnkh(this: DungeonScene, instanceId?: string): void {
		useAnkhFlow(this.ankhContext(), instanceId);
	},

	/**
	 * The ankh-bless flow lives in `items/selfUse.ts` behind `AnkhContext` - the
	 * file-size refactor's twenty-sixth extraction (with Torch below), behavior-identical.
	 */
	ankhContext(this: DungeonScene): AnkhContext {
		const scene = this;
		return {
			findAnkh: (instanceId) => scene.bag.find('ankh', instanceId) ?? null,
			get waterskin() { return scene.waterskin; },
			drainWaterskin: () => { scene.waterskin = 0; },
			spendTurn: () => { scene.actionSpentTurn = true; scene.spendHeroTurn(1); },
			say: scene.say.bind(scene),
			t,
		};
	},

	/** `RemainsItem.execute(AC_USE)` (RemainsItem.java, tag `v3.3.8`): the USE action on one
	 * of the six signature items a previous run's bones left behind. */
	useRemains(this: DungeonScene, id: string, instanceId?: string): void {
		if (isRemainsId(id)) useRemainsFlow(this.remainsContext(), id, instanceId);
	},

	/**
	 * The remains-use flow lives in `items/remainsUse.ts` behind `RemainsContext`.
	 */
	remainsContext(this: DungeonScene): RemainsContext {
		const scene = this;
		//The wand half is the same `Belongings.charge(1f)` binding WildEnergy's spell builds.
		const wild = this.wildEnergyContext();
		return {
			heroMaxHp: this.hero.maxHp,
			heroLevel: this.progression.level,
			//`Barrier.incShield(round(HT/5))` (SealShard): Java's barrier has no cross-buff
			//cap, so the port's own anti-overflow default (999) applies rather than the
			//max-HP cap dew and potions pass - that cap is their heal-to-HT clamp, not a rule
			//of `Barrier`.
			grantShield: (amount) => { this.grantHeroShield(amount); },
			chargeWands: wild.chargeWands,
			//`ArtifactRecharge.chargeArtifacts(hero, 4f)` (CloakScrap).
			chargeArtifacts: (amount) => { this.applyArtifactRecharge(amount); },
			heal: (amount) => {
				const before = scene.hero.hp;
				scene.hero.hp = Math.min(before + amount, scene.hero.maxHp);
				if (scene.hero.hp > before) scene.showHeal(scene.hero, scene.hero.hp - before);
			},
			//`PhysicalEmpower.set(dmg, hits)` (BrokenHilt) - keep-bigger, shared with the meal.
			empowerPhysical: (damage, attacks) => {
				const next = keepBiggerPhysicalEmpower(scene.physicalBonusDamage, scene.physicalBonusAttacks, damage, attacks);
				scene.physicalBonusDamage = next.damage;
				scene.physicalBonusAttacks = next.attacks;
			},
			grass: {
				get width() { return scene.level.width; },
				get height() { return scene.level.height; },
				heroCell: () => ({ x: scene.hero.x, y: scene.hero.y }),
				terrainAt: (x, y) => scene.level.get(x, y),
				//`Level.set` + `GameScene.updateMap`: one tile write, re-stitched in place.
				setTerrain: (x, y, terrain) => { scene.level.set(x, y, terrain); scene.restitchTilesAround(x, y); },
				furrowedAt: (x, y) => scene.furrowedGrass.has(scene.level.index(x, y)),
				unfurrow: (x, y) => { scene.furrowedGrass.delete(scene.level.index(x, y)); },
				//`Dungeon.level.plants.get(cell) == null` reads this port's two live plant maps.
				hasPlant: (x, y) => {
					const cell = scene.level.index(x, y);
					return scene.manualPlants.has(cell) || scene.portedFeatures.kindAt(cell)?.startsWith('plant:') === true;
				},
				//`Dungeon.observe()` after the terrain writes.
				observe: () => { scene.fov.update(scene.hero.x, scene.hero.y, scene.viewRadius()); },
			},
			cue: (name) => { runState.audio.cue(name); },
			consume: (itemId, iid) => { scene.bag.remove(itemId, 1, iid); },
			spendTurn: () => { scene.actionSpentTurn = true; scene.spendHeroTurn(1); },
		};
	},
};
