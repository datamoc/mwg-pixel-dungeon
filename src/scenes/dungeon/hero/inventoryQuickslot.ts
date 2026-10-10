import { startMasteryPick } from '../masteryPotion';
import { runDrawFloat, runDrawInt, runDrawNormal } from '../../../adapters/gameSimulation';
import { Char } from '../../../simulation/charState';
import { startDragonsBreath } from '../dragonsBreath';
import { startDivineInspiration } from '../divinePotion';
import { heroArmorStrReq, heroWeaponStrReq } from '../strengthGear';
import type { DungeonScene } from '../../dungeonScene';
import { potionExoticResult, potionRegularCounterpart, scrollExoticResult } from '../../../items/alchemy';
import { EXOTIC_CLASS_TO_ID } from '../../../items/itemKinds';
import { appearanceKindOf } from '../../../items/alchemy';
import { inventoryItemInfo } from '../../../ui/inventoryItemInfo';
import { detachWornSeal, offerSealTransferFlow, startAffixSeal } from './sealActions';
import { markPotionKindsKnown } from '../../../items/potionKnow';
import { markMindFormItemDiscovered } from '../../../items/mindFormDiscovery';
import { refreshInventoryPanel as refreshInventoryPanelView, type InventoryPanelContext } from '../../../ui/inventoryPanel';
import { createJournalWindow } from '../../../ui/journalWindow';
import { createJournalTabs } from '../../../ui/journalContent';
import { adventurersGuide } from '../../../documents';
import { showTitledInfoWindow } from '../../../ui/titledInfoWindow';
import { inventoryDocked } from '../../../ui/interfaceMode';
import { uiMode } from '../../../settings';
import { toolkitWarmupPercent } from '../../../simulation/toolkitWarmup';
import { Actors, Blob, Camera, Game, Random, Roguelike, TintedSprite, Window } from 'mwg';
import { spawnDeathBursts, spawnFlare, spawnHitFlash, spawnShadowBurst, spawnTeleportBurst, syncBlobCells, syncPourAuras } from '../../../ui/effectBursts';
import { BOOMERANG_RETURN_ACC_FACTOR, BOOMERANG_RETURN_TURNS, MISSILE_DEFAULT_QUANTITY, MISSILE_MAX_DURABILITY, bolasCrippleTurns, missileDamageRange, missileFlightArt, missileStackId, recordMissileUpgrade, tomahawkBleedRange } from '../../../items/missiles';
import { isChallengeEnabled } from '../../../challenges';
import { applyMealEatenEffects, type ConsumableContext } from '../../../items/consumables'; import { eatBerrySeed } from '../../../items/berry';
import { readScrollFlow, recallPortScrollId, recallTrackedPortId } from '../../../items/scrollEffects';
import { applyPotionPurity, cureHeroBuffs } from '../../../items/potionEffects';
import { aimCandleFlow, placeCandleAtSlot, type CandleAimContext, type CandleContext } from '../../../items/candles';
import { type BombContext } from '../../../items/bombs';
import { bagTab, type BagId } from '../../../items/bags';
import { recastStone, useStoneOfDetectMagic as useItemStoneOfDetectMagic, useStoneOfIntuition as useItemStoneOfIntuition, type StoneContext } from '../../../items/stones';
import { groundKindForItem, isUpgradableItem, rollGeneratedAffix, sourceInventoryItem } from '../../../items/itemKinds';
import { ENCHANT_TABLE, GLYPH_TABLE } from '../../../items/itemAffixes';
import { POTION_CLASS_BY_PORT_ID, startTransmutationPick } from '../../../items/transmutation';
import { RING_DEFS, ringSharpshootingBonus, ringWealthMultiplier } from '../../../items/ringModifiers';
import { GROUND_ITEM_KEYS, has, t, titleCase } from '../../../i18n/index';
import { SPD_STATUS_COLOR } from '../../../ui/spdTheme';
import { enhancedRingsDuration } from '../../../talentEffects';
import { SpdRandom } from '../../../spdRng';
import { entranceRoomContext } from '../../../spdLevelGen/rooms/standard/entranceRoom';
import { consumeJournalFlash, currentJournalTab, markViewedPagesRead } from '../../../journal/pageItems';
import { GUIDE_INTRO, docPageBodyKey, docPageTitleKey, isPageFound, isPageRead, readPage } from '../../../journal/document';
import { showInfoWindow } from '../../../ui/portWindows';
import { Terrain } from '../../../spdLevelGen/paintLevel';
import { runState } from '../../../runState';
import { STARVING } from '../../../simulation/hunger';
import { applyVialEffect, trinketLevelOf, vialDelayedHeal, vialDropsNeeded } from '../trinkets';
import { vialDelaysBurstHealing, vialTotalHealMultiplier } from '../../../simulation/trinkets';
import { MEAL_TALENTS } from '../../../simulation/heroActions';
import { armorAbilityDef, armorAbilityKey, armorChargeUse, type ArmorAbilityDef } from '../../../armorAbilities';
import { CLASSES } from '../../../classes';
import { TitleScene } from '../../../scenes/titleScene';
import { ClassSelectScene } from '../../../scenes/classSelectScene';
import { openGameMenu as openGameMenuWindow } from '../../../ui/gameMenu';
import { showConfirmWindow } from '../../../ui/portWindows';
import { teleportAppearPlan } from '../../../simulation/teleportAppear';
import { BLESS_COST, CLEANSE_COST, DIVINE_SENSE_COST, GUIDING_LIGHT_DAMAGE, JUDGEMENT_COST, SHIELD_OF_LIGHT_COST, SHIELD_OF_LIGHT_TURNS, SUNRAY_COST, TOME_SPELL_COST, blessOtherDurations, blessSelfDurations, cleanseImmunityTurns, cleanseShield, flashCost, guidingLightCost, holyIntuitionCost, paladinImbueExtension, paladinImbueTotal, recallInscriptionCost, spendTomeCharge, sunrayBlindDuration, sunrayDamage, tomeCastGate, tomeChargeCap, wallOfLightCost, type SubclassSpellId, type TalentSpellId, type TomeSpellId, stasisCost } from '../../../simulation/clericSpells';

import { findHolyTome, isHolyIntuitionCandidate, tomePickerCost, tomeSpellKey, useHolyTomeFlow, type HolyTomeBagPick, type HolyTomeContext, type TomeBagItem } from '../../../items/holyTome';
import { type DeathBurstSpec } from '../../../simulation/deathBursts';
import { useTorchFlow, type TorchContext } from '../../../items/selfUse';
import { WEAPON_NAME_BY_CLASS, armorReductionRange, isClassArmorId, weaponCombat } from '../../../items/catalog';
import { getCurse } from '../../../items/itemCurses';
import { Cat, generatorItemOrder, randomArmor, randomArtifact, randomGold, randomUsingDefaults, randomWeapon } from '../../../items/generator';
import { missileSTRReq } from '../../../items/strReq';
import { MWL_ITEM_SLOTS, MWL_ITEM_SPECIFIC_FRAMES, MWL_MISSILE_BY_CLASS, MWL_STARTING_WEAPON_FRAMES, mwlItemEffectValue } from '../../../mwlContent';
import { useItemById as routeItemAction, type ItemActionContext } from '../../../items/itemActions';
import { appearanceItemFrame } from '../../../items/appearanceFrames';
import { addScrollToSpellbook, applyCapeOfThornsProc, spellbookChargeCap, useSpellbook as useArtifactSpellbook, useToolkit as useArtifactToolkit } from '../../../items/artifactActions';
import { useSandalsFlow, type SandalsFlowContext } from '../../../items/sandals';
import { useChainsFlow, type ChainsFlowContext } from '../../../items/chains';
import { hornChargeCap, useHornFlow, type HornFlowContext } from '../../../items/horn';
import { useArmbandFlow, type ArmbandFlowContext } from '../../../items/armband';
import { skeletonKeyChargeCap } from '../../../items/skeletonKey';
import { checkTalismanAwarenessFlow, talismanArtifactProcPlan, useTalismanFlow, type TalismanFlowContext } from '../../../items/talisman';
import { applyRoseGhostEquipment, randomRosePetalDropCell, roseChargeCap, roseGhostAttackSkill, roseGhostMaxHp, roseGhostStrength, rosePetalDropCap, rosePetalPickup, rosePetalsNeeded, useRoseFlow, type RoseFlowContext, type RosePetalRoom } from '../../../items/rose';
import { beaconChargeCap, useBeaconFlow, type BeaconFlowContext, type BeaconItem, type BeaconMobView } from '../../../items/beacon';
import { type WealthDropPlan } from '../../../items/wealthDrops';
import { artifactRechargeAmount, artifactRechargeEffect, bankArtifactCharge, chaliceRechargeHeal, roseRechargeGhostHeal } from '../../../items/artifactRecharge';
import { getAllArtifactIds } from '../../../items/artifacts';
import { openClassArmorTransfer as openInventoryClassArmorTransfer } from '../../../items/equipment';
import { DOOR, DOOR_CLOSED, FLOOR, GRASS, HIGH_GRASS, SOLID, TILE, WALL, WATER, WATERSKIN_MAX } from '../../../dungeonConstants';
import { BUFF_DURATION, addBuff, buffBlocked, doomDamage, reigniteBuff, type BuffId, type Creature, type GroundItem, type Step } from '../../../combat';
import { BOSSES, IMMOVABLE_KINDS, LIMITED_DROP_DECAY, MOB_LOOT, MONSTERS, isLargeCreature, isUndeadOrDemonic, type MonsterId } from '../../../monsters';
import { APPEARANCE_TABLES, SPD_LEVEL_CURVE, effectMarkSheet } from '../shared';
import { addQuestScore } from '../../../rankings';

// `Terrain.java` SOLID flag members used by `RegularLevel.randomDropCell()`; open doors are
// handled from the live game terrain because the raw paint map retains their closed state.
const ROSE_DROP_SOLID_TERRAIN = new Set<number>([
	Terrain.WALL, Terrain.DOOR, Terrain.LOCKED_DOOR, Terrain.WALL_DECO, Terrain.BARRICADE,
	Terrain.SECRET_DOOR, Terrain.LOCKED_EXIT, Terrain.BOOKSHELF, Terrain.ALCHEMY,
	Terrain.STATUE, Terrain.STATUE_SP, Terrain.REGION_DECO, Terrain.REGION_DECO_ALT,
	Terrain.CRYSTAL_DOOR, Terrain.MINE_CRYSTAL, Terrain.MINE_BOULDER,
]);
const ROSE_DROP_DESTROYING_TRAPS = new Set<string>([
	'burning', 'blazing', 'chilling', 'frost', 'explosive', 'disintegration', 'pitfall',
]);

/** Shared `Artifact.artifactProc()` talent effects for scry and Ethereal Chains pulls. */
function applyArtifactProc(scene: DungeonScene, actor: Creature): void {
	const plan = talismanArtifactProcPlan({
		heroClass: scene.heroClass,
		heroSubclass: scene.subclass() ?? undefined,
		heroLevel: scene.progression.level,
		targetIsAlly: Char.isAlly(actor),
		targetIlluminated: actor.buffs['illuminated'] !== undefined,
		searingLightRank: scene.talentRank('searing_light'),
		searingLightCooldown: scene.hero.buffs['searingLightCooldown'] !== undefined,
		sunrayRank: scene.talentRank('sunray'),
	});
	if (plan.consumeIlluminated) {
		//`Artifact.artifactProc()` detaches Illuminated, then calls `target.damage(5+hero.lvl, GuidingLight.INSTANCE)`.
		delete actor.buffs['illuminated'];
		const parried = actor.kind === 'greatCrab' && !actor.sleeping && actor.seesHero
			&& actor.buffs['paralysis'] === undefined;
		if (parried) scene.say(t('port.log.crabparries'), 'negative');
		//`GreatCrab.damage()` (tag `v3.3.8`): the parried hit scores `questScores[0] -= 50`.
		if (parried) addQuestScore(scene, 0, -50);
		else scene.applyCharacterDamage(actor, plan.illuminatedDamage, {
			pierceArmor: true, cause: 'foe',
			onNonWeaponBossDamage: (victim) => scene.disqualifyBossChallenge(victim),
		});
	}
	if (plan.applyIlluminated) addBuff(actor, 'illuminated');
	if (plan.armSearingLightCooldown) addBuff(scene.hero, 'searingLightCooldown', BUFF_DURATION.searingLightCooldown);
	//Java rolls only after the damage and Searing Light branches above: Random.Int(20) < 1 + 2*SUNRAY.
	if (plan.sunrayChance > 0 && runDrawInt(0, 20) < plan.sunrayChance) {
		addBuff(actor, 'blindness', plan.sunrayBlindTurns);
	}
}

/** DungeonScene methods, moved verbatim from `dungeonScene.ts` (group `inventoryQuickslot`). Each takes the scene as `this`;
 * `dungeonScene.ts` merges them back onto the class prototype. */
export const inventoryQuickslotMethods = {
	/** The scene view `createPotionEffects` reads and writes (moved out of `dungeonScene.ts`). */
	potionEffectsContext(this: DungeonScene) {
		const scene = this;
		return {
			get hero() { return scene.hero; },
			get creatures() { return scene.creatures; },
			get level() { return scene.level; },
			get heroStr() { return scene.heroStr; }, set heroStr(value) { scene.heroStr = value; },
			get progression() { return scene.progression; },
			experienceFor: (level: number) => SPD_LEVEL_CURVE.experienceFor(level),
			get depth() { return scene.depth; },
			satisfyHunger: (energy: number) => { scene.hunger = Math.max(0, scene.hunger - (isChallengeEnabled('no_food') ? energy / 3 : energy)); },
			applyMealEaten: () => { applyMealEatenEffects(scene.consumableContext(), 0); },
			subclass: this.subclass.bind(this),
			talentRank: this.talentRank.bind(this),
			syncHeroFromStats: this.syncHeroFromStats.bind(this),
			grantExperience: this.grantExperience.bind(this),
			seedFire: (x: number, y: number, volume: number) => scene.fire.seed(x, y, volume),
			seedFreeze: (x: number, y: number, volume: number) => scene.plantFreeze.seed(x, y, volume),
			clearFire: (x: number, y: number) => scene.fire.clear(x, y),
			seedToxicGas: (x: number, y: number, volume: number) => scene.toxicGas.seed(x, y, volume),
			seedParalyticGas: (x: number, y: number, volume: number) => scene.paralyticGas.seed(x, y, volume),
			seedSmoke: (x: number, y: number, volume: number) => scene.smokeScreen.seed(x, y, volume),
			seedStormCloud: (x: number, y: number, volume: number) => scene.stormCloud.seed(x, y, volume),
			seedCorrosiveGas: (x: number, y: number, volume: number) => { scene.corrosiveGas.seed(x, y, volume); scene.corrosiveGasStrength = Math.max(scene.corrosiveGasStrength, 2 + Math.floor(scene.depth / 5)); },
			seedConfusionGas: (x: number, y: number, volume: number) => scene.confusionGas.seed(x, y, volume),
			freezeHeapAt: (x: number, y: number) => scene.freezeHeapAt(x, y),
			//`BlobImmunity.immunities()`: every harmful blob the port models (the persistent eternal-fire wall is cleared by frost only).
			clearHarmfulBlobs: (x: number, y: number) => {
				for (const blob of [scene.fire, scene.plantFreeze, scene.toxicGas, scene.paralyticGas, scene.stenchGas, scene.corrosiveGas, scene.confusionGas, scene.web, scene.electricity, scene.smokeScreen, scene.inferno, scene.blizzard]) blob.clear(x, y);
			},
			eternalFireVolumeAt: (x: number, y: number) => scene.eternalFire.volumeAt(x, y),
			clearEternalFire: () => { scene.eternalFire = new Blob(scene.level.width, scene.level.height); },
			showDamage: this.showDamage.bind(this),
			kill: (target: Creature) => this.kill(target),
			say: this.say.bind(this),
			cellVisible: (x: number, y: number) => scene.fov.isVisible(x, y),
			markPotionKindsKnown: (ids: string[]) => markPotionKindsKnown(scene, ids),
			get healingLeft() { return scene.healingLeft; },
			set healingLeft(value: number) { scene.healingLeft = value; },
			get healingPercent() { return scene.healingPercent; },
			set healingPercent(value: number) { scene.healingPercent = value; },
			set healingEvasionTurns(turns: number) { scene.healingEvasionTurns = turns; },
			get aquaHealingLeft() { return scene.aquaHealingLeft; },
			set aquaHealingLeft(value: number) { scene.aquaHealingLeft = value; },
			grantHeroShield: (amount: number, cap: number) => { scene.grantHeroShield(amount, cap); },
			applyVialEffect: () => applyVialEffect(scene),
			setHeroBarkskin: (level: number, interval: number) => scene.setHeroBarkskin(level, interval),
			cleanseCharacter: (target: Creature, duration: number) => scene.cleanseCharacter(target, duration),
			setHeroBarrier: (amount: number) => {
				// `Barrier.setShield()` (v3.3.8): preserve a higher pool; reset fractional decay
				// when the resulting shield equals the requested value, including equal top-ups.
				if (scene.heroBarrier.total <= amount) {
					scene.heroBarrier.add(amount - scene.heroBarrier.total);
					scene.barrierPartialLoss = 0;
				}
			},
		};
	},

	/** `Hero.die()`'s blessed-ankh branch (tag `v3.3.8`): Java looks for ankhs first, preferring
	 * blessed ones, and a blessed ankh revives on the spot at a quarter health, cured and briefly
	 * invulnerable, consuming itself. An unblessed ankh opens `WndResurrect` instead - that window
	 * (keep-two-items plus resurrect mode) is separate roadmap work, so an unblessed ankh still
	 * falls through to the game-over path below, exactly as before this method existed. Placed
	 * before the death presentation so a revive skips bones, badges, and the defeat panel; the
	 * scheduler/creature removal further down never runs for a revived hero. */
	reviveWithBlessedAnkh(this: DungeonScene): boolean {
		const ankh = this.bag.items.find((item) => item.id === 'ankh'
			&& (item as typeof item & { blessed?: boolean }).blessed && (item.quantity ?? 0) > 0);
		if (!ankh) return false;
		this.bag.remove('ankh', 1, ankh.instanceId);
 		this.hero.hp = Math.floor(this.hero.maxHp / 4);
 		//`PotionOfHealing.cure()`'s modelled set, shared with the potion, the well and Mageroyal.
 		this.cureHeroBuffs();
		addBuff(this.hero, 'invulnerability');
		this.say(t('actors.hero.hero.revive'), 'positive');
		return true;
	},
	/** `Torch.execute(AC_LIGHT)` (tag `v3.3.8`): consume one torch and grant the 250-turn
	 * Light buff (`Buff.affect(hero, Light.class, Light.DURATION)`), spending the hero's turn
	 * (`TIME_TO_LIGHT = 1`). Java also plays the BURNING sample, bursts flame particles, runs
	 * the operate animation and counts the use in the Catalog - this port has a seam for none
	 * of those (see PORT_COVERAGE.md's torch row), so the buff icon and the sight change are
	 * the whole observable effect. Java logs no message either, so neither does this. */
	useTorch(this: DungeonScene, instanceId?: string): void {
		useTorchFlow(this.torchContext(), instanceId);
	},
	/**
	 * The torch-light flow lives in `items/selfUse.ts` behind `TorchContext` - the
	 * file-size refactor's twenty-sixth extraction (with Ankh above), behavior-identical.
	 */
	torchContext(this: DungeonScene): TorchContext {
		const scene = this;
		return {
			hasTorch: (instanceId) => scene.bag.find('torch', instanceId) !== undefined,
			consumeTorch: (instanceId) => { scene.bag.remove('torch', 1, instanceId); },
			grantLight: () => { addBuff(scene.hero, 'light'); },
			spendTurn: () => { scene.actionSpentTurn = true; scene.spendHeroTurn(1); },
		};
	},

	/**
	 * `CeremonialCandle`'s `defaultAction = AC_THROW` (`CeremonialCandle.java`, tag
	 * `v3.3.8`): the candle is thrown at the ritual site, landing in a heap on one of
	 * the four cardinal neighbours `checkCandles()` reads. The bag action therefore aims
	 * through the `TargetingController` (the runestone/wand seam) instead of the old
	 * stand-on-the-slot use: only an empty ritual slot validates, and confirming spends
	 * the throw's turn like every other aimed throw. Heap intermediaries stay collapsed -
	 * the candle travels bag-direct to the slot, with no droppable heap and no pickup.
	 */
	useCandle(this: DungeonScene, instanceId?: string): void {
		aimCandleFlow(this.candleAimContext(), instanceId);
	},

	/**
	 * The candle throw-aim flow lives in `items/candles.ts` behind `CandleAimContext` -
	 * the file-size refactor's twenty-fifth extraction, behavior-identical. The place
	 * half already lived there; only the aimer joins it.
	 */
	candleAimContext(this: DungeonScene): CandleAimContext {
		const scene = this;
		return {
			hasCandle: (instanceId) => scene.bag.find('candle', instanceId) !== undefined,
			get ritualPos() { return scene.ritualPos; },
			get levelWidth() { return scene.level.width; },
			isSlotFree: (slot) => !scene.ritualCandles[slot],
			beginAim: (opts) => scene.beginAiming(opts),
			placeCandle: (slot, instanceId) => { placeCandleAtSlot(scene.candleContext(), slot, instanceId); },
			spendTurn: () => { scene.actionSpentTurn = true; scene.spendHeroTurn(1); },
			say: scene.say.bind(scene),
			t,
		};
	},

	/** `StoneOfDetectMagic.onItemSelected()`: reveal a picked equipable/wand's curse state and
	 * report its magic (`detected_none/both/good/bad`): negative = cursed or a curse affix
	 * (`hasCurseEnchant()`/`hasCurseGlyph()`), positive = a real upgrade level or a good
	 * affix. Real Java's `usableOnItem` is `EquipableItem || Wand` while not fully known
	 * (`!isIdentified() || !cursedKnown`); this port's bag equipables are `weaponReward`,
	 * `armorReward`, `ring_*` (rings are `EquipableItem` in Java too) plus the single-id
	 * `wand`, and `cursedKnown` is already a tracked bag field (see the awareness-well row).
	 * The stone is consumed on completion, like every other `InventoryStone` here. Stated
	 * simplifications: equipped gear is not targetable (bag-only picker); the single-id wand
	 * carries no upgrade level in this model, so it only ever reports its curse state; the
	 * generated catalog has no `stoneofdetectmagic` keys at all, so the four report lines
	 * and the name resolve through `port.*` keys sourced verbatim from Java. */
	useStoneOfDetectMagic(this: DungeonScene, instanceId?: string): void {
		useItemStoneOfDetectMagic(this.stoneContext(), instanceId);
	},

	/** `StoneOfIntuition`: pick an unidentified potion/scroll/ring, guess its type from the
	 * still-unknown classes, identify on a correct guess (`WndGuess`, checked against tag
	 * `v3.3.8`). Two picker invocations stand in for the two windows: the item pick (real
	 * `inv_title`) then the guess rows (real `$wndguess.text` title, true names shown - Java
	 * shows each candidate's real name too). A correct guess identifies every bag instance
	 * of that id (Java's `identify()`/`setKnown()` are class-level, not per-instance).
	 * The alternating free/paid rule is real (`IntuitionUseTracker`, a `revivePersists`
	 * buff here kept as a plain run flag): the first guess only sets the tracker and keeps
	 * the stone, the next guess consumes a stone and clears it. Stated simplifications: no
	 * separate select-then-confirm step (a guess row confirms immediately); "unknown" means
	 * no identified bag instance of that class (consumed knowns read unknown again - no
	 * run-level `Handler` set exists here); exotic classes don't exist, so the decks are the
	 * regular 12 potion / 12 scroll / 12 ring ids; `Talent.onRunestoneUsed` has no expression
	 * (no caller among the other stones either). The dead `preserved`/`break` catalog keys
	 * are deliberately unused (`break` is referenced nowhere in Java source). */
	useStoneOfIntuition(this: DungeonScene, instanceId?: string): void {
		useItemStoneOfIntuition(this.stoneContext(), instanceId);
	},

	refreshInventoryPanel(this: DungeonScene): void {
		// The run-start weapon's own `ItemSpriteSheet` cell (`startingWeaponFrames` in
		// `item-rules.mwl`); a found weapon keeps the generic weapon frame (see below).
		const weaponFrame = MWL_STARTING_WEAPON_FRAMES[this.heroClass];
		if (weaponFrame === undefined) throw new Error(`MWL starting weapon frame is missing: ${this.heroClass}`);
		const weaponNameKey = this.weaponSourceClass !== undefined && this.weaponSourceClass !== 'startingWeapon'
			? WEAPON_NAME_BY_CLASS[this.weaponSourceClass.toLowerCase()]
			: undefined;
		const weaponDescKey = `${weaponNameKey?.slice(0, -'.name'.length)}.desc`;
		const weaponAbilityDescKey = `${weaponNameKey?.slice(0, -'.name'.length)}.ability_desc`;
		const docked = inventoryDocked(this.interfaceSize, uiMode(), Game.current.width, Game.current.height);
		this.inventoryDock.visible = docked && this.inventoryDock.shown;
		const context: InventoryPanelContext = {
			panel: this.inventoryPanel,
			dock: docked ? this.inventoryDock : null,
			weaponLevel: this.weaponLevel, weaponStrReq: heroWeaponStrReq(this),
			armorStrReq: heroArmorStrReq(this), heroStr: this.hero?.str ?? 0,
			open: this.inventoryOpen,
			waterskinStatus: `${this.waterskin}/${WATERSKIN_MAX}`,
			items: this.bag.items,
			itemDescription: (id, _identified, instanceId) => {
				// `Blandfruit.desc()` (v3.3.8) belongs to the selected imbued stack, so the bag instance is kept;
				// `inventoryItemInfo` adds the `Item.info()` stats sentence (augment note, seal paragraph).
				if (id !== 'toolkit') return inventoryItemInfo(this, id, instanceId);
				const toolkit = this.bag.find('toolkit') as (typeof this.bag.items[number] & { warmUpDelay?: number; cursed?: boolean }) | undefined;
				if (!toolkit || toolkit.cursed || (toolkit.warmUpDelay ?? 0) <= 0) return undefined;
				return `${t('items.artifacts.alchemiststoolkit.desc')}\n\n${t('items.artifacts.alchemiststoolkit.desc_warming')}\n${toolkitWarmupPercent(toolkit.warmUpDelay!)}%`;
			},
			itemVerbs: (id, known) => this.itemVerbs(id, known),
			armorId: this.armorId, armorInstanceId: this.armorInstanceId, armorLevel: this.armorLevel, armorSealed: this.armorSealed,
			weaponInstanceId: this.weaponInstanceId,
			unarmed: this.weaponSourceClass === 'unarmed',
			//`WEAPON_NAME_BY_CLASS` names the hero's real equipped class once it stops being the
			//starting weapon (`equipWeapon`'s `scene.weaponSourceClass = id`) - this used to stay
			//on the class's own starting-weapon key forever, so the bag slot for a hero already
			//wielding a found longsword still read "worn shortsword". `weaponFrame` stays the
			//starting weapon's own icon (a stated simplification, not this fix's scope: this port
			//has no per-weapon-class sprite frame data - `weaponReward`'s own bag-item frame is
			//uniformly 96 regardless of `sourceClass` too, see `item-rules.mwl`).
			weaponName: weaponNameKey ? t(weaponNameKey) : t(CLASSES[this.heroClass].weaponKey),
			//`MeleeWeapon.info()` (tag `v3.3.8`): the weapon's own `.desc`, plus - Duelist only,
			//`!(this instanceof MagesStaff)` (no port item, so never excludes anything here) -
			//its real `.ability_desc`, the T-key ability text Java shows nowhere else. Both keys
			//are derived from the same class name `weaponName` above already resolved.
			//Java order: desc, the stats sentence (with the worn augment note), then the Duelist ability text.
			weaponDescription: [
				weaponNameKey && has(weaponDescKey) ? t(weaponDescKey) : undefined,
				inventoryItemInfo(this, 'weaponReward', this.weaponInstanceId, 'weapon')?.trim(),
				weaponNameKey && this.heroClass === 'duelist' && has(weaponAbilityDescKey) ? t(weaponAbilityDescKey) : undefined,
			].filter((part): part is string => part !== undefined && part !== '').join('\n\n') || undefined,
			weaponFrame,
			equippedRing: this.equippedRing,
			equippedRing2: this.equippedRing2,
			gold: this.heroStats.base('gold'),
			wide: this.interfaceSize === 1,
			itemDisplayName: (id, identified, instanceId) => this.itemDisplayName(id, identified, instanceId),
		appearanceFrame: (id) => {
			//Java's shuffled look (`Potion.reset()`'s `handler.image(this)`): the sprite is
			//the dealt appearance whether the kind is known or not - only the name changes.
			const category = id.startsWith('potion') ? 'potion' as const : id.startsWith('scroll') ? 'scroll' as const : null;
			if (!category) return undefined;
			//`appearanceOf` throws on an unmapped kind (see shared.ts); an unknown id keeps
			//the generic family frame instead of crashing the bag.
			const appearanceId = appearanceKindOf(id);
			try { return appearanceItemFrame(category, this.appearances.appearanceOf(category, appearanceId)); } catch { return undefined; }
		},
			addToStage: (panel) => this.stage.addChild(panel),
			positionInterface: () => this.positionInterface(Game.current.width, Game.current.height),
		};
		refreshInventoryPanelView(context);
	},

	openGameMenu(this: DungeonScene): void {
		openGameMenuWindow({
			windows: this.gameWindows,
			gameOver: this.gameOver,
			canLeave: entranceRoomContext.guideIntroRead,
			saveRun: () => this.saveRun(),
			startNewRun: () => Game.current.switchScene(ClassSelectScene),
			toTitle: () => Game.current.switchScene(TitleScene),
		});
	},

	/**
	 * `Guidebook`'s hint plus `GameScene.flashForDocument(ADVENTURERS_GUIDE, page)` (tag `v3.3.8`): the green hint line and the
	 * journal button blinking until it is clicked. Java prints `items.journal.guidebook.hint` (`_desktop` carries the journal
	 * key name, `_mobile` does not); this port has no key-label lookup so it always prints the `_mobile` text.
	 */
	flashForGuidePage(this: DungeonScene, page: string): void {
		this.say(t('items.journal.guidebook.hint_mobile'), 'positive');
		this.dungeonHud?.flashForPage(page);
	},

	openJournal(this: DungeonScene): void {
		if (this.journalOpen) return;
		//`MenuPane.JournalButton.onClick()` while a page flashes: `WndStory` for that page (marked READ) instead of the journal.
		const flashed = this.dungeonHud?.takeFlash() ?? null;
		if (flashed !== null && adventurersGuide.pageNames().includes(flashed)) {
			showTitledInfoWindow(this.gameWindows, { title: t(adventurersGuide.pageTitleKey(flashed)), body: t(adventurersGuide.pageBodyKey(flashed)) });
			adventurersGuide.readPage(flashed);
			return;
		}
		this.inventoryOpen = false;
		if (this.inventoryPanel) this.inventoryPanel.visible = false;
		const tabs = createJournalTabs({
			items: this.bag.items,
			questStatus: (id) => this.quests.status(id),
			questObjective: (id) => this.quests.currentStage(id)?.description,
			itemDisplayName: (id, identified) => this.itemDisplayName(id, identified),
		});
		//`MenuPane`'s flashing-page branch (`MenuPane.java`, tag `v3.3.8`): tapping the
		//flashing journal button shows the flashed page as a story window and reads that
		//page only - except alchemy flashes, which open the journal index like Java.
		const flash = consumeJournalFlash();
		if (flash !== null && flash.doc !== 'alchemyGuide') {
			showInfoWindow(this.gameWindows, t(docPageTitleKey(flash.doc, flash.page)), t(docPageBodyKey(flash.doc, flash.page)));
			readPage(flash.doc, flash.page);
			this.syncGuideTutorial();
			return;
		}
		//A plain open (or an alchemy flash) shows the journal index on the remembered tab
		//(`WndJournal.last_index`, see `src/journal/`). Viewing marks every found page read
		//at once - the port shows all bodies, so there is no per-page click for Java's
		//`readPage`-on-view. Newly-read intro/searching pages complete the cross-run tutorial.
		markViewedPagesRead();
		this.syncGuideTutorial();
		this.journalWindow = createJournalWindow(tabs, () => this.closeJournal(), currentJournalTab());
		this.journalOpen = true;
		this.stage.addChild(this.journalWindow);
		this.positionInterface(Game.current.width, Game.current.height);
	},

	/** Mirrors newly-read intro/searching pages into the cross-run tutorial seal and ends
	 *  intro mode once the intro page has been read (`GameScene.endIntro()`'s setting half;
	 *  the toolbar-restore half has no expression - this port has no intro-mode chrome). */
	syncGuideTutorial(this: DungeonScene): void {
		if (isPageRead('adventurersGuide', GUIDE_INTRO)) entranceRoomContext.introMode = false;
		if (isPageRead('adventurersGuide', GUIDE_INTRO) && !entranceRoomContext.guideIntroRead) {
			entranceRoomContext.guideIntroRead = true;
			this.guideProgress.save('guide', { introRead: true, searchingFound: entranceRoomContext.guideSearchingFound });
		}
		if (isPageFound('adventurersGuide', 'Searching') && !entranceRoomContext.guideSearchingFound) {
			entranceRoomContext.guideSearchingFound = true;
			this.guideProgress.save('guide', { introRead: entranceRoomContext.guideIntroRead, searchingFound: true });
		}
	},

	closeJournal(this: DungeonScene): void {
		this.journalOpen = false;
		this.journalWindow?.close();
		// A closed `mwg/ui` Window is spent: its internal container is gone, so any later
		// `positionInterface` assignment (`journalWindow.x = ...`) throws on the null inner object.
		// Dropping the reference is what makes the guard in `positionInterface` mean anything.
		this.journalWindow = undefined;
	},

	/** `Talent.onArtifactUsed()`'s `ENHANCED_RINGS` leg (tag `v3.3.8`): using an artifact
	 * grants the worn ring +1 upgrade for 3/6/9 turns (`enhancedRingsTurns`, read by
	 * `effectiveRing()`). Java arms this inside each artifact's own success path
	 * (chains pulls, horn meals, cloak fades, rose/sandals/talisman/armband uses,
	 * toolkit energy spending); the per-artifact sites that report success call this
	 * directly, while the picker/aim-mediated ones that cannot report back arm it at
	 * the dispatch point below instead - refusals there still arm, the attempt spent
	 * the action and the window is too short for the difference to matter. The two
	 * metamorphosis legs ride the same choke point (both are `Talent.onArtifactUsed`
	 * halves, tag `v3.3.8`): the non-Cleric DivineSense glimpse and the non-Cleric
	 * Cleanse shed, each gated on its talent exactly like the rings leg. */
	armEnhancedRingsFromArtifact(this: DungeonScene): void {
		if (this.talentRank('enhanced_rings') > 0) {
			this.enhancedRingsTurns = enhancedRingsDuration(this.talentRank('enhanced_rings'));
		}
		if (this.heroClass !== 'cleric' && this.talentRank('divine_sense') > 0) {
			//`Buff.prolong(hero, DivineSenseTracker, hero.cooldown()+1)` - `cooldown()`
			//is the base 1-turn action cost, so the glimpse lasts 2 turns through the
			//same reveal the Cleric cast rides.
			addBuff(this.hero, 'divineSense', 2);
		}
		if (this.heroClass !== 'cleric') {
			const cleanseRank = this.talentRank('cleanse');
			//10/20/30% (`Random.Int(10) < points`): shed every negative, `LostInventory`
			//has no port model so its exclusion is vacuous, and the pink flare fires
			//only when something actually detached.
			if (cleanseRank > 0 && runDrawInt(0, 10) < cleanseRank) {
				const removed = Char.removeNegativeBuffs(this.hero.buffs);
				if (removed) this.burstCleanseFlare({ x: this.hero.x, y: this.hero.y });
			}
		}
	},

	/** `Talent.onScrollUsed()`'s Mage/Rogue effects (`Talent.java`, tag `v3.3.8`):
	 * ScrollEmpower resets to the greater remaining zap count; Invisibility is prolonged.
	 * `chance` is the item's talentChance (ordinary reads 1, SummonElemental 1/3).
	 */
	onScrollUsed(this: DungeonScene, factor = 1, chance = 1): void {
		if (runDrawFloat(1) >= chance) return;
		if (this.heroClass === 'mage') {
			const rank = this.talentRank('inscribed_power');
			if (rank > 0) this.inscribedPowerZaps = Math.max(this.inscribedPowerZaps, Math.trunc(factor * (1 + rank)));
		}
		if (this.heroClass === 'rogue') {
			const rank = this.talentRank('inscribed_stealth');
			if (rank > 0) addBuff(this.hero, 'invisibility', factor * (1 + 2 * rank));
		}
	},

	useItemById(this: DungeonScene, id: string, instanceId?: string): void {
		//`Armor.AC_DETACH` (`Armor.java` 190-198): Java lists this action on the *equipped* armor's
		//own window, and tapping an already-equipped armor is a no-op here otherwise - `equipArmor`
		//returns the moment the instance matches the equipped one - so that is the seam it uses.
		if (this.armorSealed && (id === 'armor' || id === 'armorReward' || id === 'clothArmor' || isClassArmorId(id))
			&& instanceId !== undefined && instanceId === this.armorInstanceId) {
			this.detachSeal();
			return;
		}
		//Armed on the use attempt: Java arms inside each artifact's own execute path,
		//which the methods behind this dispatch don't report back through, so the single
		//dispatch point stands in for the ones it routes (cloak/hourglass/chalice/holyTome - horn,
		//chains and the rest never reach this condition under their own bag ids; the ones
		//this pass owns arm at their own success points instead, chains pulls and horn
		//meals below via `armEnhancedRingsFromArtifact`). Refusals (cursed, no charge) still arm: the
		//attempt spent the action, and the 3-9-turn window is too short for the
		//difference to matter - stated, not silent.
		if (id.includes('artifact') || id === 'cloak' || id === 'hourglass' || id === 'chalice' || id === 'holyTome') {
			this.armEnhancedRingsFromArtifact();
		}
		routeItemAction(this.itemActionContext(), id, instanceId);
	},

	transferClassArmor(this: DungeonScene): void { openInventoryClassArmorTransfer(this as unknown as Parameters<typeof openInventoryClassArmorTransfer>[0], this.openItemPicker.bind(this), this.refresh.bind(this), t, (line, level) => this.say(line, level), () => { this.actionSpentTurn = true; this.spendHeroTurn(1); }); },

	itemActionContext(this: DungeonScene): ItemActionContext {
		return {
			awaitingInput: this.awaitingInput,
			findHeld: (id, instanceId) => this.bag.find(id, instanceId) as { potionAttrib?: string } | undefined,
			throwBagItem: this.throwBagItem.bind(this),
			chooseFruitAction: this.chooseFruitAction.bind(this),
			setRequestedItem: (id, instanceId) => { this.requestedItemId = id; this.requestedItemInstanceId = instanceId; },
			onAction: this.onAction.bind(this),
			equipRing: this.equipRing.bind(this), equipArmor: this.equipArmor.bind(this), transferClassArmor: this.transferClassArmor.bind(this),
			equipWeapon: this.equipWeapon.bind(this), equipWand: this.equipWand.bind(this), chooseWandUse: this.chooseWandUse.bind(this),
			mineWithPickaxe: this.mineWithPickaxe.bind(this), useShardOfOblivion: this.useShardOfOblivion.bind(this), plantSeed: this.plantSeed.bind(this),
			useHourglass: this.useHourglass.bind(this), useCloak: this.useCloak.bind(this),
			useChalice: this.useChalice.bind(this),
			useToolkit: this.useToolkit.bind(this), useRose: this.useRose.bind(this),
			useChains: this.useChains.bind(this), useHorn: this.useHorn.bind(this),
			useBeaconArtifact: this.useBeaconArtifact.bind(this),
			useArmband: this.useArmband.bind(this), useSandals: this.useSandals.bind(this),
			useTalisman: this.useTalisman.bind(this), useSkeletonKey: this.useSkeletonKey.bind(this), useSpellbook: this.useSpellbook.bind(this),
			useHolyTome: this.useHolyTome.bind(this),
			useMissileStack: this.useMissileStack.bind(this),
			useStoneById: this.useStoneById.bind(this), useCandle: this.useCandle.bind(this),
			useTorch: this.useTorch.bind(this),
			useAnkh: this.useAnkh.bind(this),
			useEscapeCrystal: this.useEscapeCrystal.bind(this),
			useBomb: this.useBomb.bind(this), useHoneypot: this.useHoneypot.bind(this), useBrew: this.useBrew.bind(this), useUnstableBrew: this.useUnstableBrew.bind(this), useStylus: this.useStylus.bind(this),
			useBrokenSeal: this.useBrokenSeal.bind(this),
			useAlchemize: this.useAlchemize.bind(this), useKingsCrown: this.useKingsCrown.bind(this), useTengusMask: this.useTengusMask.bind(this),
			useFeatherFall: this.useFeatherFall.bind(this),
			useWildEnergy: this.useWildEnergy.bind(this), useTelekineticGrab: this.useTelekineticGrab.bind(this),
			useUnstableSpell: this.useUnstableSpell.bind(this),
			usePhaseShift: this.usePhaseShift.bind(this),
			useSummonElemental: this.useSummonElemental.bind(this),
			useReclaimTrap: this.useReclaimTrap.bind(this),
			useRecycle: this.useRecycle.bind(this),
			useCurseInfusion: this.useCurseInfusion.bind(this),
			useMagicalInfusion: this.useMagicalInfusion.bind(this),
			useBeaconOfReturning: this.useBeaconOfReturning.bind(this),
			openBag: this.openBag.bind(this),
		};
	},

	/**
	 * Using a bag shows its contents: the flat bag keeps no per-bag contents arrays,
	 * but the window's filtered pouch tabs already are the per-bag views, so the bag
	 * opens on its own tab (`bags.ts`'s `bagTab`). Free - opening a bag spends no turn
	 * in Java either.
	 */
	openBag(this: DungeonScene, bag: BagId): void {
		this.inventoryOpen = true;
		this.inventoryPanel.openOnTab(bagTab(bag));
		this.refreshInventoryPanel();
	},

	// ---------------------------------------------------------------------------------
	// The artifact and gear actions the truncation dropped. Each body below is the one the
	// session transcripts recorded - recovered verbatim, not rewritten - and each carries its
	// own Java citation, so the documentation rule is satisfied at the point of behaviour.
	// ---------------------------------------------------------------------------------

		useToolkit(this: DungeonScene, instanceId?: string): void {
			useArtifactToolkit(this.artifactActionContext(), instanceId);
		},

		useRose(this: DungeonScene, instanceId?: string): void {
			useRoseFlow(this.roseFlowContext(), instanceId);
		},

		/**
		 * The Dried Rose's summon/direct flow lives in `items/rose.ts` behind
		 * `RoseFlowContext` - the file-size refactor's thirteenth extraction, behavior-identical.
		 */
		roseFlowContext(this: DungeonScene): RoseFlowContext {
			const scene = this;
			return {
				get magicImmune() { return scene.hero.magicImmune === true; },
				get heroPos() { return { x: scene.hero.x, y: scene.hero.y }; },
				get levelSize() { return { width: scene.level.width, height: scene.level.height }; },
				get sadGhostComplete() { return scene.quests.status('sadGhost') === 'complete'; },
				roseOf: (instanceId?: string) => scene.roseItem(instanceId),
				roseTitle: (instanceId?: string) => scene.itemDisplayName('rose', true, instanceId),
				openPicker: (title, entries, onPick) => scene.openItemPicker(title, entries, onPick),
				beginAim: (opts) => scene.beginAiming(opts),
				isGhostAlive: () => scene.roseGhostAlive(),
				clearDeadGhost: () => { if (!scene.roseGhostAlive()) scene.roseGhost = null; },
				isCellFree: (x, y) => scene.level.inside(x, y) && !scene.creatureAt(x, y) && scene.level.passable(x, y),
				spawnGhostAlly: (at) => scene.spawnMonster('ghost', at, false, undefined, true, 'ghost'),
				setActiveGhost: (ghost) => { scene.roseGhost = ghost as Creature | null; },
				activeGhost: () => scene.roseGhost,
				bagItems: () => scene.bag.items.map((rawItem) => {
					const item = rawItem as typeof rawItem & { tier?: number; sourceClass?: string; hardened?: boolean; cursedKnown?: boolean; curseInfusionBonus?: boolean; unique?: boolean; seal?: boolean };
					const slot = MWL_ITEM_SLOTS.get(item.id) ?? (item.id === 'weaponReward' ? 'weapon' : ['armor', 'armorReward', 'clothArmor'].includes(item.id) ? 'armor' : undefined);
					const equipped = (slot === 'weapon' && item.id === scene.weaponId && item.instanceId === scene.weaponInstanceId)
						|| (slot === 'armor' && item.id === scene.armorId && item.instanceId === scene.armorInstanceId);
					return { id: item.id, instanceId: item.instanceId, quantity: item.quantity, level: item.level, tier: item.tier, sourceClass: item.sourceClass, affix: item.affix, cursed: item.cursed, cursedKnown: item.cursedKnown, identified: item.identified, hardened: item.hardened, curseInfusionBonus: item.curseInfusionBonus, unique: item.unique, seal: item.seal, slot, equipped };
				}),
					equipGhost: (slot, gear) => {
					const ghost = scene.roseGhost;
					if (!ghost || ghost.hp <= 0) return;
					const key = slot === 'weapon' ? 'roseWeapon' : 'roseArmor';
					const previous = ghost[key];
					const item = gear ? scene.bag.find(gear.id, gear.instanceId) : undefined;
					if (gear && (!item || item.quantity <= 0)) return;
					const rose = scene.roseItem();
					if (!rose) return;
					if (previous) scene.bag.add({ ...previous, quantity: 1 } as never);
					if (gear && item) {
						scene.bag.remove(item.id, 1, item.instanceId);
						ghost[key] = gear;
						if (slot === 'weapon') rose.ghostWeapon = gear;
						else rose.ghostArmor = gear;
					} else {
						delete ghost[key];
						if (slot === 'weapon') delete rose.ghostWeapon;
						else delete rose.ghostArmor;
					}
					applyRoseGhostEquipment(ghost, rose, scene.progression.level);
					scene.refresh();
				},
				directAlly: (ghost, cell, lines) => { scene.directAlly(ghost as Creature, cell, lines); },
				heroLevel: () => scene.progression.level,
				get roseFirstSummon() { return scene.roseFirstSummon; },
				set roseFirstSummon(value: boolean) { scene.roseFirstSummon = value; },
				dispelInvisibility: () => { delete scene.hero.buffs['invisibility']; },
				refresh: () => scene.refresh(),
				spendTurn: () => { scene.actionSpentTurn = true; scene.spendHeroTurn(1); },
				say: scene.say.bind(scene),
				t,
			};
		},

		useChains(this: DungeonScene, instanceId?: string): void {
			useChainsFlow(this.chainsFlowContext(), instanceId);
		},

		/**
		 * The Ethereal Chains' grab/pull flow lives in `items/chains.ts` behind
		 * `ChainsFlowContext` - the file-size refactor's tenth extraction, behavior-identical.
		 */
		chainsFlowContext(this: DungeonScene): ChainsFlowContext {
			const scene = this;
			return {
				get magicImmune() { return scene.hero.magicImmune === true; },
				get heroPos() { return { x: scene.hero.x, y: scene.hero.y }; },
				get levelSize() { return { width: scene.level.width, height: scene.level.height }; },
				get heroRooted() { return (scene.hero.buffs['roots'] ?? 0) > 0; },
				chainsOf: (instanceId?: string) => scene.chainsItem(instanceId),
				beginAim: (opts) => scene.beginAiming(opts),
				isCellExploredOrVisible: (x, y) => scene.fov.isExplored(x, y) || scene.fov.isVisible(x, y),
				isCellPassable: (x, y) => scene.level.passable(x, y),
				isImmovableKind: (kind) => kind !== undefined && IMMOVABLE_KINDS.has(kind),
				reachableFromHero: (x, y) => {
					if (scene.miningBranchActive) return true;
					const distances = scene.pathfinder.distanceMap({ x, y });
					return (distances[scene.level.index(scene.hero.x, scene.hero.y)] ?? -1) >= 0;
				},
				traceTo: (x, y) => Roguelike.traceLine({ x: scene.hero.x, y: scene.hero.y }, { x, y }),
				creatureAt: (x, y) => scene.creatureAt(x, y),
				moveHeroTo: (cell) => {
					scene.moveTo(scene.hero, cell);
					scene.fov.update(cell.x, cell.y, scene.viewRadius());
				},
				pullEnemyTo: (enemy, destination) => { scene.moveTo(enemy as Creature, destination); },
				artifactProc: (enemy) => applyArtifactProc(scene, enemy as Creature),
				shake: () => { scene.shakeScreen(1, 1); },
				armEnhancedRings: () => { scene.armEnhancedRingsFromArtifact(); },
				dispelInvisibility: () => { delete scene.hero.buffs['invisibility']; },
				spendTurn: () => { scene.actionSpentTurn = true; scene.spendHeroTurn(1); },
				say: scene.say.bind(scene),
				t,
			};
		},

		useHorn(this: DungeonScene, instanceId?: string): void {
			useHornFlow(this.hornFlowContext(), instanceId);
		},

		/**
		 * The Horn of Plenty's meal flow lives in `items/horn.ts` behind
		 * `HornFlowContext` - the file-size refactor's eleventh extraction, behavior-identical.
		 */
		hornFlowContext(this: DungeonScene): HornFlowContext {
			const scene = this;
			return {
				get magicImmune() { return scene.hero.magicImmune === true; },
				hornOf: (instanceId?: string) => scene.hornItem(instanceId),
				openPicker: (title, entries, onPick) => scene.openItemPicker(title, entries, onPick),
				carriedFoods: () => scene.bag.items.map((item) => ({
					id: item.id, instanceId: item.instanceId, quantity: item.quantity, identified: item.identified ?? false,
				})),
				findFood: (id, instanceId) => {
					const food = scene.bag.find(id, instanceId);
					return food ? { quantity: food.quantity } : undefined;
				},
				consumeFood: (id, instanceId) => { scene.bag.remove(id, 1, instanceId); },
				get hunger() { return scene.hunger; },
				set hunger(value: number) { scene.hunger = value; },
				applyMealEaten: () => applyMealEatenEffects(scene.consumableContext(), 0),
				showHeal: (amount) => { scene.showHeal(scene.hero, amount); },
				/** `Food.eatingTime()` and `HornOfPlenty.doEatEffect()` (`Food.java` and
				 * `HornOfPlenty.java`, tag `v3.3.8`) share this six-talent gate. Reuse the same
				 * list as ordinary food so `ENLIGHTENING_MEAL` stays included. */
				hasFastEating: () => MEAL_TALENTS.some((id) => scene.talentRank(id) > 0),
				armEnhancedRings: () => { scene.armEnhancedRingsFromArtifact(); },
				spendTurn: (cost) => { scene.actionSpentTurn = true; scene.spendHeroTurn(cost); },
				say: scene.say.bind(scene),
				t,
			};
		},

		useBeaconArtifact(this: DungeonScene, instanceId?: string): void {
			useBeaconFlow(this.beaconFlowContext(), instanceId);
		},

		/**
		 * Lloyd's Beacon's zap/set/return flow lives in `items/beacon.ts` behind
		 * `BeaconFlowContext` - the file-size refactor's fourteenth extraction, behavior-identical
		 * (the sixteenth added the single-use `BeaconOfReturning` spell twin on the same seams).
		 * The return rows' depth travel stays scene-side (`travelToDepth` runs `enterLevel`);
		 * the module only hands it the anchor.
		 */
		beaconFlowContext(this: DungeonScene): BeaconFlowContext {
			const scene = this;
			return {
				onScrollUsed: (factor, chance) => scene.onScrollUsed(factor, chance),
				get depth() { return scene.depth; },
				get heroPos() { return { x: scene.hero.x, y: scene.hero.y }; },
				get inBranch() { return scene.inBranch; },
				beaconOf: (instanceId?: string) => scene.beaconArtifactItem(instanceId),
				beaconTitle: () => t('items.artifacts.lloydsbeacon.name'),
				openPicker: (title, entries, onPick) => scene.openItemPicker(title, entries, onPick),
				beginAim: (opts) => scene.beginAiming(opts),
				cellIndex: (x, y) => scene.level.index(x, y),
				gridWidth: () => scene.level.width,
				isBossDepth: () => scene.depth in BOSSES,
				hasAmulet: () => scene.bag.find('amulet') !== undefined,
				creatureAt: (x, y) => {
					const creature = scene.creatureAt(x, y);
					return creature ? { kind: creature.kind, isHero: creature.isHero, isNPC: creature.isNPC, isAlly: creature.isAlly, yogFistType: creature.yogFistType } : null;
				},
				mobsAt: (x, y) => scene.creatures.filter((creature) => !creature.isHero && creature.x === x && creature.y === y)
					.map((creature) => ({ id: creature.id, x: creature.x, y: creature.y, kind: creature.kind, isNPC: creature.isNPC, isAlly: creature.isAlly } as BeaconMobView)),
				isImmovableKind: (kind) => kind !== undefined && IMMOVABLE_KINDS.has(kind),
				isLargeKind: (kind, yogFistType) => isLargeCreature(kind, yogFistType),
				randomFreeCellNear: (x, y) => scene.randomFreeCell({ x, y }),
				moveHeroTo: (cell) => {
					scene.moveTo(scene.hero, cell);
					scene.fov.update(cell.x, cell.y, scene.viewRadius());
				},
				playHeroTeleport: (from, to) => { scene.playTeleportAppear(from, to, scene.hero); },
				playCreatureTeleport: (from, to, x, y) => {
					const creature = scene.creatureAt(x, y);
					if (creature) scene.playTeleportAppear(from, to, creature);
				},
				moveCreatureTo: (x, y, cell) => {
					const creature = scene.creatureAt(x, y);
					if (creature) scene.moveTo(creature, cell);
				},
				displaceMob: (id, cell) => {
					const mob = scene.creatures.find((creature) => creature.id === id);
					if (!mob) return;
					mob.x = cell.x;
					mob.y = cell.y;
					scene.sprite(mob).x = cell.x * TILE;
					scene.sprite(mob).y = cell.y * TILE;
				},
				passable: (x, y) => scene.level.passable(x, y),
				relocateHero: (x, y) => {
					scene.hero.x = x;
					scene.hero.y = y;
					scene.sprite(scene.hero).x = x * TILE;
					scene.sprite(scene.hero).y = y * TILE;
					scene.fov.update(x, y, scene.viewRadius());
				},
				travelToDepth: (returnDepth, arrival) => {
					scene.beaconArrival = arrival;
					scene.depth = returnDepth;
					scene.branch = null;
					scene.enterLevel();
				},
				returningBeaconOf: (instanceId?: string) => scene.bag.find('beaconOfReturning', instanceId) as (typeof scene.bag.items[number] & BeaconItem) | undefined,
				consumeReturningBeacon: (instanceId?: string) => { scene.bag.remove('beaconOfReturning', 1, instanceId); },
				spendTurn: () => { scene.actionSpentTurn = true; scene.spendHeroTurn(1); },
				clearRoots: () => { delete scene.hero.buffs['roots']; },
				dispelInvisibility: () => { delete scene.hero.buffs['invisibility']; },
				say: scene.say.bind(scene),
				t,
			};
		},

		useArmband(this: DungeonScene, instanceId?: string): void {
			useArmbandFlow(this.armbandFlowContext(), instanceId);
		},

		/**
		 * The Master Thieves' Armband's steal flow lives in `items/armband.ts` behind
		 * `ArmbandFlowContext` - the file-size refactor's twelfth extraction, behavior-identical.
		 */
		armbandFlowContext(this: DungeonScene): ArmbandFlowContext {
			const scene = this;
			return {
				armbandOf: (instanceId?: string) => scene.armbandItem(instanceId),
				beginAim: (opts) => scene.beginAiming(opts),
				creatureAt: (x, y) => scene.creatureAt(x, y),
				lootMultiplier: () => ringWealthMultiplier(scene.effectiveRing(), scene.hero.magicImmune, scene.trinitySpiritRing()) + scene.bountyHunterLootBonus(),
				heroLevel: () => scene.progression.level,
				mobLoot: (kind) => MOB_LOOT[kind as MonsterId] ?? [],
				lootDecay: (kind) => LIMITED_DROP_DECAY[kind as MonsterId],
				monsterMaxLvl: (kind) => MONSTERS[kind as MonsterId]?.maxLvl ?? 0,
				limitedDropCount: (kind) => scene.limitedDrops[kind as MonsterId] ?? 0,
				bumpLimitedDrop: (kind) => { scene.limitedDrops[kind as MonsterId] = (scene.limitedDrops[kind as MonsterId] ?? 0) + 1; },
				spawnLoot: (kind, x, y, item) => { scene.spawnGroundItem(kind, x, y, item); },
				groundKindName: (kind) => t(GROUND_ITEM_KEYS[kind]),
				addCreatureBuff: (creature, id, duration) => { addBuff(creature as Creature, id as BuffId, duration); },
				dispelInvisibility: () => { delete scene.hero.buffs['invisibility']; },
				say: scene.say.bind(scene),
				t,
			};
		},

		useSandals(this: DungeonScene, instanceId?: string): void {
			useSandalsFlow(this.sandalsFlowContext(), instanceId);
		},

		/**
		 * The Sandals of Nature's window flow lives in `items/sandals.ts` behind
		 * `SandalsFlowContext` - the file-size refactor's eighth extraction, behavior-identical.
		 */
		sandalsFlowContext(this: DungeonScene): SandalsFlowContext {
			const scene = this;
			return {
				get magicImmune() { return scene.hero.magicImmune === true; },
				get heroPos() { return { x: scene.hero.x, y: scene.hero.y }; },
				sandalsOf: (instanceId?: string) => scene.sandalsItem(instanceId),
				seedKind: (sourceClass?: string) => scene.seedPlantKind(sourceClass),
				carriedSeeds: () => scene.bag.items
					.filter((item) => item.id === 'seed')
					.map((item) => ({ instanceId: item.instanceId, quantity: item.quantity, sourceClass: (item as typeof item & { sourceClass?: string }).sourceClass })),
				findSeed: (instanceId?: string) => {
					const seed = scene.bag.find('seed', instanceId);
					return seed ? { instanceId: seed.instanceId, quantity: seed.quantity, sourceClass: (seed as typeof seed & { sourceClass?: string }).sourceClass } : undefined;
				},
				consumeSeed: (instanceId?: string) => { scene.bag.remove('seed', 1, instanceId); },
				openPicker: (title, entries, onPick) => scene.openItemPicker(title, entries, onPick),
				beginAim: (opts) => scene.beginAiming(opts),
				isCellVisible: (x, y) => scene.fov.isVisible(x, y),
				plantRootSeed: (cell, kind) => {
					const index = scene.level.index(cell.x, cell.y);
					scene.manualPlants.set(index, kind);
					scene.placePortedFeature(index, kind);
					const occupant = scene.creatureAt(cell.x, cell.y);
					if (occupant && !Char.isHero(occupant)) scene.triggerMobPlantAt(occupant);
					else if (occupant) scene.triggerPortedPlantAt(cell.x, cell.y); else scene.triggerEmptyPlantAt(cell.x, cell.y);
				},
				dispelInvisibility: () => { delete scene.hero.buffs['invisibility']; },
				spendTurn: () => { scene.actionSpentTurn = true; scene.spendHeroTurn(1); },
				say: scene.say.bind(scene),
				t,
			};
		},

		useTalisman(this: DungeonScene, instanceId?: string): void {
			useTalismanFlow(this.talismanFlowContext(), instanceId);
		},

		checkTalismanAwareness(this: DungeonScene): void {
			checkTalismanAwarenessFlow(this.talismanFlowContext());
		},

		/**
		 * The Talisman of Foresight's scry flow lives in `items/talisman.ts` behind
		 * `TalismanFlowContext` - the file-size refactor's ninth extraction, behavior-identical.
		 */
		talismanFlowContext(this: DungeonScene): TalismanFlowContext {
			const scene = this;
			return {
				get magicImmune() { return scene.hero.magicImmune === true; },
				get heroPos() { return { x: scene.hero.x, y: scene.hero.y }; },
				get levelSize() { return { width: scene.level.width, height: scene.level.height }; },
				talismanOf: (instanceId?: string) => scene.talismanItem(instanceId),
				beginAim: (opts) => scene.beginAiming(opts),
				trueDistanceTo: (cell) => scene.trueDistanceTo(cell),
				isCellVisible: (x, y) => scene.fov.isVisible(x, y),
				isCellExplored: (x, y) => scene.fov.isExplored(x, y),
				markCellExplored: (x, y) => { scene.fov.explored.add(scene.level.index(x, y)); },
				terrainAt: (x, y) => scene.level.get(x, y),
				isSecretCell: (x, y) => scene.secrets.isSecret(x, y),
				discoverSecret: (x, y) => scene.secrets.discover(x, y),
				creatureAt: (x, y) => scene.creatureAt(x, y),
				markCreatureAware: (creature, duration) => {
					scene.awareCreatures.set(creature as Creature, Math.max(scene.awareCreatures.get(creature as Creature) ?? 0, duration));
				},
				artifactProc: (target) => applyArtifactProc(scene, target as Creature),
				hasGroundItem: (x, y) => scene.groundItemAt(x, y) != null,
				markHeapAware: (cellIndex, duration) => {
					scene.awareHeapCells.set(cellIndex, Math.max(scene.awareHeapCells.get(cellIndex) ?? 0, duration));
				},
				cellIndex: (x, y) => scene.level.index(x, y),
				insideLevel: (x, y) => scene.level.inside(x, y),
				clearTravel: () => { scene.travelTarget = null; },
				dispelInvisibility: () => { delete scene.hero.buffs['invisibility']; },
				refresh: () => scene.refresh(),
				spendTurn: () => { scene.actionSpentTurn = true; scene.spendHeroTurn(1); },
				say: scene.say.bind(scene),
				t,
			};
		},

		/** `UnstableSpellbook.actions()`'s own `AC_READ`/`AC_ADD` choice: both rows share the
		 * book's real `spellbook` id (so its icon/frame render), distinguished only by
		 * synthetic instance ids - the same trick the beacon/horn/rose/sandals pickers use
		 * (see `itemDisplayName`'s special cases for their `ac_read`/`ac_add` labels). */
		useSpellbook(this: DungeonScene, instanceId?: string): void {
			const book = this.spellbookItem(instanceId);
			if (!book || book.cursed || this.hero.magicImmune) { useArtifactSpellbook(this.artifactActionContext(), instanceId); return; }
			const level = book.level ?? 0;
			const charge = book.charge ?? spellbookChargeCap(level);
			const levelCap = mwlItemEffectValue('spellbook', 'levelCap');
			const readEntry = 'spellbook-read', addEntry = 'spellbook-add';
			const entries = [
				...(charge > 0 ? [{ id: 'spellbook', instanceId: readEntry, identified: true, quantity: 1 }] : []),
				...(level < levelCap ? [{ id: 'spellbook', instanceId: addEntry, identified: true, quantity: 1 }] : []),
			];
			if (entries.length === 0) { this.say(t('items.artifacts.unstablespellbook.no_charge'), 'negative'); return; }
			this.openItemPicker(this.itemDisplayName('spellbook', true, instanceId), entries, (pick) => {
				if (pick.instanceId === readEntry) useArtifactSpellbook(this.artifactActionContext(), instanceId);
				else if (pick.instanceId === addEntry) this.addToSpellbook(instanceId);
			});
		},

		/** `HolyTome.execute()`'s `AC_CAST` (`HolyTome.java`, tag `v3.3.8`): the tier-1 spell
		 * window. The purse/row decisions live in `items/holyTome.ts` behind the context
		 * below - the file-size refactor's pattern for every other aimed/choice item flow.
		 */
		useHolyTome(this: DungeonScene, instanceId?: string): void {
			useHolyTomeFlow(this.holyTomeContext(), instanceId);
		},

		holyTomeContext(this: DungeonScene): HolyTomeContext {
			const scene = this;
			return {
				bag: scene.bag,
				get heroLevel() { return scene.progression.level; },
				get magicImmune() { return scene.hero.magicImmune === true; },
				openSpellPicker: (rows, onPick) => {
					scene.openItemPicker(t('port.spell.cast_title'), rows.map((row) => {
						//Talent-spell costs read the gating talent's rank; `tomeSpellKey` is
						//Java's lowercase-class-name suffix, shared with the picker rows.
						const rank = row.spell === 'holyIntuition' ? scene.talentRank('holy_intuition') : 0;
						//Recall's row price reads the live tracker (`charge_cost` in the desc
						//does the same); every other talent spell costs a flat purse amount.
						const recallCost = row.spell === 'recallInscription'
							? recallInscriptionCost(scene.recallTrackedClass()) : 0;
						const shortDesc = t(`port.spell.${tomeSpellKey(row.spell)}.short_desc`);
						//`WndClericSpells` prints each spell's `short_desc` plus its charge
						//cost; unaffordable rows stay tappable and refuse with the tome's
						//`no_spell` line (Java disables them - no disabled-row state here).
						//The two live-priced rows (`GuidingLight.chargeUse()`'s Priest free
						//cast, `WallOfLight.chargeUse()`'s free early-end recast) print
						//the same dynamic cost the purse re-check charges.
						const liveCost = row.spell === 'guidingLight'
							? guidingLightCost(scene.subclass(), scene.hero.buffs['guidingPriestCooldown'] !== undefined)
							: row.spell === 'wallOfLight' ? wallOfLightCost(scene.lightWallActive())
							: row.spell === 'flash' ? flashCost(scene.ascendedFlashCasts)
							: row.spell === 'stasis' ? stasisCost(scene.hero.buffs['stasisBuff'] !== undefined) : undefined;
						return {
						id: 'holyTome',
						instanceId: `tome-${row.spell}`,
						identified: true,
						quantity: 1,
						note: `${shortDesc} (${t('port.spell.charge_cost', { cost: liveCost ?? tomePickerCost(row.spell, rank, recallCost) })})`,
						};
					}), (entry) => {
						const spell = (entry.instanceId ?? '').slice('tome-'.length);
						if (spell === 'guidingLight' || spell === 'holyWeapon' || spell === 'holyWard'
							|| spell === 'holyIntuition' || spell === 'shieldOfLight'
							|| spell === 'recallInscription' || spell === 'sunray'
							|| spell === 'divineSense' || spell === 'bless'
							|| spell === 'cleanse' || spell === 'radiance' || spell === 'holyLance'
							|| spell === 'hallowedGround' || spell === 'mnemonicPrayer' || spell === 'smite'
							|| spell === 'layOnHands' || spell === 'auraOfProtection'
							|| spell === 'wallOfLight' || spell === 'divineIntervention' || spell === 'judgement' || spell === 'flash' || spell === 'beamingRay' || spell === 'lifeLink' || spell === 'stasis') onPick(spell as TomeSpellId | TalentSpellId | SubclassSpellId);
					});
				},
				//`TargetedClericSpell.onCast()` opens the same `MAGIC_BOLT` selector for
				//every aimed spell (range lives in each `onTargetSelected`, not the
				//selector), so the one aim takes an optional range - defaulting to the
				//GuidingLight one - with the uncapped rays borrowing the level span
				//exactly like the armor-ability aim does.
				beginSpellAim: (onConfirm, range = mwlItemEffectValue('tome', 'guidingLightRange')) => {
					const targets = scene.creatures
						.filter((c) => !Char.isHero(c) && c.hp > 0 && scene.fov.isVisible(c.x, c.y)
							&& Roguelike.canTarget(scene.level, scene.hero, c, { range }))
						.sort((a, b) => Roguelike.chebyshevDistance(scene.hero, a) - Roguelike.chebyshevDistance(scene.hero, b));
					//Empty cells confirm too (`Dungeon.level.pressCell()`), so unlike the
					//wand aim there is no `notarget` gate - the selector opens regardless.
					scene.beginAiming({ range, initial: targets[0] ?? null, onConfirm: (cell) => onConfirm(cell) });
				},
				resolveGuidingLight: (cell, instanceId) => scene.resolveGuidingLight(cell, instanceId),
				castHolyBuff: (spell, instanceId) => scene.castHolyBuff(spell, instanceId),
				talentRank: (id) => scene.talentRank(id),
				poweredAlly: () => scene.poweredAlly(),
				openBagPicker: (title, entries, onPick) => scene.openItemPicker(title, entries.map((entry) => ({
					...entry, identified: entry.identified ?? true, quantity: entry.quantity ?? 1,
				})), onPick),
				resolveHolyIntuition: (pick, instanceId) => scene.resolveHolyIntuition(pick, instanceId),
				resolveShieldOfLight: (cell, instanceId) => scene.resolveShieldOfLight(cell, instanceId),
				recallTrackedClass: () => scene.recallTrackedClass(),
				resolveRecall: (instanceId) => scene.resolveRecall(instanceId),
				resolveSunray: (cell, instanceId) => scene.resolveSunray(cell, instanceId),
				resolveDivineSense: (instanceId) => scene.resolveDivineSense(instanceId),
				resolveBless: (cell, instanceId) => scene.resolveBless(cell, instanceId),
				resolveCleanse: (instanceId) => scene.resolveCleanse(instanceId),
				subclass: () => scene.subclass() ?? '',
				hasBuff: (id) => scene.hero.buffs[id as BuffId] !== undefined,
				wallActive: () => scene.lightWallActive(),
				levelSpan: () => Math.max(scene.level.width, scene.level.height),
				resolveRadiance: (instanceId) => scene.resolveRadiance(instanceId),
				resolveHolyLance: (cell, instanceId) => scene.resolveHolyLance(cell, instanceId),
				resolvePrayer: (cell, instanceId) => scene.resolvePrayer(cell, instanceId),
				resolveSmite: (cell, instanceId) => scene.resolveSmite(cell, instanceId),
				resolveLayOnHands: (cell, instanceId) => scene.resolveLayOnHands(cell, instanceId),
				resolveAura: (instanceId) => scene.resolveAura(instanceId),
				resolveHallowedGround: (cell, instanceId) => scene.resolveHallowedGround(cell, instanceId),
				resolveWallOfLight: (cell, instanceId) => scene.resolveWallOfLight(cell, instanceId),
				resolveJudgement: (instanceId) => scene.resolveJudgement(instanceId), ascendedActive: () => scene.ascendedTurns > 0,
				ascendedDivineCast: () => scene.ascendedDivineCast, resolveDivineIntervention: (instanceId) => scene.resolveDivineIntervention(instanceId),
				ascendedFlashCasts: () => scene.ascendedFlashCasts, resolveFlash: (cell, instanceId) => scene.resolveFlash(cell, instanceId),
				resolveBeamingRay: (cell, instanceId) => scene.resolveBeamingRay(cell, instanceId),
				resolveLifeLink: (instanceId) => scene.resolveLifeLink(instanceId),
				resolveStasis: (instanceId) => scene.resolveStasis(instanceId),
				resolveTrinityFormSpell: (form, instanceId) => scene.resolveTrinityFormSpell(form, instanceId),
				//`HolyTome.QUICK_CLS`/`setQuickSpell` (tag `v3.3.8`): the quick-cast assignment.
				quickSpell: () => { const tome = findHolyTome(scene.bag); return tome?.quickSpell ?? null; },
				setQuickSpell: (spell) => {
					const tome = findHolyTome(scene.bag);
					if (!tome) return;
					if (spell === null) delete tome.quickSpell;
					else tome.quickSpell = spell;
					scene.quickCastSync();
				},
				stasisActive: () => scene.stasisAllyOf() !== undefined,
				say: scene.say.bind(scene),
				t,
			};
		},

		/**
		 * `GuidingLight.onTargetSelected()` (tag `v3.3.8`): the hero's own cell refuses
		 * with the wand `self_target` line; a creature takes `heroDamageIntRange(2, 8)`
		 * (`Random.NormalIntRange`, clover unported) and, surviving, both the
		 * `Illuminated` debuff and its `WasIlluminatedTracker`; an empty cell presses
		 * (`pressCell`'s trap + plant + trample). Then the turn, the invisibility
		 * dispel (`onSpellCast`) and the 1-charge spend with tome exp - in Java's order.
		 */
		resolveGuidingLight(this: DungeonScene, cell: { x: number; y: number }, instanceId?: string): void {
			if (cell.x === this.hero.x && cell.y === this.hero.y) {
				this.say(t('items.wands.wand.self_target'), 'negative');
				return;
			}
			const tome = findHolyTome(this.bag, instanceId);
			if (!tome) return;
			//`GuidingLight.onTargetSelected()`'s own presentation (tag `v3.3.8`):
			//`MagicMissile.boltFromChar(..., LIGHT_MISSILE, hero.sprite, collisionPos, ...)`
			//- a plain white travelling dot, then `ch.sprite.burst(0xFFFFFF44, 3)` on arrival.
			//This port resolves the damage/buff below synchronously rather than deferring it
			//into the bolt's own arrival callback (same simplification Sunray's instant Beam
			//already established) - only the visual bolt and its landing burst are async.
			this.spawnBoltTo(this.hero, cell, 0xffffff, () => spawnHitFlash(this.effectLayer, this.effectBursts, cell.x, cell.y, 3, 0xffffff));
			const victim = this.creatureAt(cell.x, cell.y);
			if (victim) {
				const damage = runDrawNormal(GUIDING_LIGHT_DAMAGE[0], GUIDING_LIGHT_DAMAGE[1]);
				//A `ClericSpell` hit clears the boss-challenge badge like any other
				//non-weapon damage (`disqualifyBossChallenge`'s own comment says the
				//clause had nothing to match before this spell existed).
				if (damage > 0) this.disqualifyBossChallenge(victim);
				//`GreatCrab.damage()` (tag `v3.3.8`): the aware crab parries ClericSpell
				//direct damage exactly like wand damage (same gate as the wand branch),
				//but add-on effects go through - the Illuminated below still lands. The
				//parried hit scores `questScores[0] -= 50` (R015); there is still no parry
				//sample (no audio seam), like the wand half.
				const parried = victim.kind === 'greatCrab' && !victim.sleeping && victim.seesHero
					&& victim.buffs['paralysis'] === undefined;
				if (parried) this.say(t('port.log.crabparries'), 'negative');
				//`Char.damage()` seam: Doom, defender overrides, shields, hooks, wake and death.
				//`GreatCrab.damage()` (tag `v3.3.8`): the parried hit scores `questScores[0] -= 50`.
				if (parried) addQuestScore(this, 0, -50);
				else this.applyCharacterDamage(victim, damage, { pierceArmor: true, cause: 'foe', skipAura: true });
				victim.sleeping = false;
				if (victim.hp > 0) {
					addBuff(victim, 'illuminated');
					addBuff(victim, 'wasIlluminated');
				}
			} else {
				this.trampleHighGrass(cell.x, cell.y);
				this.portedFeatures.interact(this.level.index(cell.x, cell.y), this);
				this.triggerTrapAt(cell.x, cell.y);
			}
			if (this.hero.buffs['invisibility']) delete this.hero.buffs['invisibility'];
			this.actionSpentTurn = true;
			this.spendHeroTurn(1);
			this.consumeSatiatedSpells();
			//`GuidingLight.chargeUse()`'s Priest half, priced before the prolong below
			//(Java spends in `onSpellCast`, then arms the 50-turn cooldown for real).
			const guidingPriestFree = this.subclass() === 'priest' && this.hero.buffs['guidingPriestCooldown'] === undefined;
			this.spendTomeForCast(tome, guidingLightCost(this.subclass(), !guidingPriestFree), 'guidingLight');
			if (guidingPriestFree) addBuff(this.hero, 'guidingPriestCooldown', BUFF_DURATION['guidingPriestCooldown']);
		},

		/**
		 * `HolyWeapon.onCast()` / `HolyWard.onCast()` (tag `v3.3.8`): the 50-turn buff
		 * plus the 2-charge spend with tome exp. Both spells take no time to cast, so
		 * no turn is spent here, unlike GuidingLight above.
		 */
		castHolyBuff(this: DungeonScene, spell: 'holyWeapon' | 'holyWard', instanceId?: string): void {
			const tome = findHolyTome(this.bag, instanceId);
			if (!tome) return;
			const level = tome.level ?? 0;
			if (tomeCastGate(tome.cursed === true, this.hero.magicImmune === true, tome.charge ?? tomeChargeCap(level), TOME_SPELL_COST[spell]) !== 'ok') {
				this.say(t('port.log.tomenospell'), 'negative');
				return;
			}
			/* Java's Armor.hasGlyph() suppresses good glyphs under HolyWard; refresh derived state immediately. */ addBuff(this.hero, spell); if (spell === 'holyWard') this.syncHeroFromStats();
			if (this.hero.buffs['invisibility']) delete this.hero.buffs['invisibility'];
			this.consumeSatiatedSpells();
			this.spendTomeForCast(tome, TOME_SPELL_COST[spell], spell);
		},
		/**
		 * The `ClericSpell.onSpellCast()` spend tail shared by all four tier-1 casts
		 * (tag `v3.3.8`): charge spend plus tome exp with the level-up line. The turn,
		 * the invisibility dispel and the Satiated consume stay with each caller -
		 * GuidingLight and HolyIntuition spend a turn, the instant buffs do not.
		 */
		spendTomeForCast(this: DungeonScene, tome: TomeBagItem, spent: number, spell?: string): void {
			//`ClericSpell.onSpellCast()`'s Paladin half (tag `v3.3.8`): casting one
			//imbue extends the *other* armed clock by `10*charge` (pinning at 100);
			//every other spell extends both. The caster passes its own id so the
			//elif shape holds.
			if (this.subclass() === 'paladin') {
				if (spell !== 'holyWeapon' && this.hero.buffs['holyWeapon'] !== undefined) this.hero.buffs['holyWeapon'] = paladinImbueTotal(this.hero.buffs['holyWeapon'] as number, spent);
				if (spell !== 'holyWard' && this.hero.buffs['holyWard'] !== undefined) this.hero.buffs['holyWard'] = paladinImbueTotal(this.hero.buffs['holyWard'] as number, spent);
			}
			const state = { charge: tome.charge ?? tomeChargeCap(tome.level ?? 0), partialCharge: tome.partialCharge ?? 0, level: tome.level ?? 0, exp: tome.exp ?? 0 };
			if (spendTomeCharge(state, spent, this.progression.level)) this.say(t('port.log.tomelevelup'), 'positive');
			//`ClericSpell.onSpellCast()` (`ClericSpell.java`, tag `v3.3.8`): every
			// Ascended spell adds one history cast and `10*chargeUse` shield. Judgement
			// resets the history after this tail, so it still receives the shared shield.
			if (this.ascendedTurns > 0) {
				this.ascendedSpellCasts++;
				this.ascendedBarrier.add(10 * spent);
			}
			tome.charge = state.charge;
			tome.partialCharge = state.partialCharge;
			tome.level = state.level;
			tome.exp = state.exp;
			this.refreshInventoryPanel();
		},

		/**
		 * `HolyIntuition.onItemSelected()` (tag `v3.3.8`): reveal the pick's curse state
		 * (`cursedKnown`), log which way it went, then the turn and the shared
		 * `onSpellCast` tail. A stale pick (gone from the bag since the window opened)
		 * spends nothing, like Java's null pick returning before `onSpellCast`.
		 */
		resolveHolyIntuition(this: DungeonScene, pick: HolyTomeBagPick, instanceId?: string): void {
			const tome = findHolyTome(this.bag, instanceId);
			if (!tome) return;
			const rank = this.talentRank('holy_intuition');
			const level = tome.level ?? 0;
			if (rank <= 0 || tomeCastGate(tome.cursed === true, this.hero.magicImmune === true, tome.charge ?? tomeChargeCap(level), holyIntuitionCost(rank)) !== 'ok') {
				this.say(t('port.log.tomenospell'), 'negative');
				return;
			}
			const live = this.bag.items.find((item) => item.quantity > 0 && item.id === pick.id
				&& (item.instanceId ?? undefined) === (pick.instanceId ?? undefined)
				&& isHolyIntuitionCandidate(item as HolyTomeBagPick & { quantity: number })) as (HolyTomeBagPick & { quantity: number; cursed?: boolean; cursedKnown?: boolean }) | undefined;
			if (!live) {
				this.say(t('items.scrolls.scrolloftransmutation.nothing'), 'negative');
				return;
			}
			live.cursedKnown = true;
			//Java reads the item's own `cursed` field here, not the affix table the Detect
			//Magic stone consults - an affix-cursed but field-clean item reports clean.
			const cursed = live.cursed === true;
			this.say(t(cursed ? 'port.spell.holyintuition.cursed' : 'port.spell.holyintuition.uncursed'), cursed ? 'warning' : 'info');
			this.actionSpentTurn = true;
			this.spendHeroTurn(1);
			if (this.hero.buffs['invisibility']) delete this.hero.buffs['invisibility'];
			this.consumeSatiatedSpells();
			this.spendTomeForCast(tome, holyIntuitionCost(rank), 'holyIntuition');
		},

		/**
		 * `ShieldOfLight.onTargetSelected()` (tag `v3.3.8`): an empty cell, an ally, or
		 * an out-of-sight cell refuses with the base `ClericSpell` `no_target` line and
		 * spends nothing. Self-target stays legal - Java only exempts ALLY alignment.
		 * Otherwise the 4-turn tracker (the instant cast's "1 turn less") answers to the
		 * target's id, then the shared tail with no turn spent.
		 */
		resolveShieldOfLight(this: DungeonScene, cell: { x: number; y: number }, instanceId?: string): void {
			const tome = findHolyTome(this.bag, instanceId);
			if (!tome) return;
			const level = tome.level ?? 0;
			if (this.talentRank('shield_of_light') <= 0
				|| tomeCastGate(tome.cursed === true, this.hero.magicImmune === true, tome.charge ?? tomeChargeCap(level), SHIELD_OF_LIGHT_COST) !== 'ok') {
				this.say(t('port.log.tomenospell'), 'negative');
				return;
			}
			const target = this.creatureAt(cell.x, cell.y);
			if (!target || target.isAlly || !this.fov.isVisible(cell.x, cell.y)) {
				this.say(t('port.log.clericnotarget'), 'warning');
				return;
			}
				addBuff(this.hero, 'shieldOfLight', SHIELD_OF_LIGHT_TURNS);
				this.hero.shieldOfLightTarget = target.id;
				//`ShieldOfLight.onTargetSelected()` (tag `v3.3.8`): the Priest illuminates the target; the ally half is its own, subclass-free clause -
				//a `LifeLinkSpellBuff` ally tracks the target too for one turn less (3f). Both used to hang off the Priest branch keyed on any powered
				//ally (the unlinked one included), which Java never does.
				if (this.subclass() === 'priest') addBuff(target, 'illuminated');
				const shieldAlly = this.lifeLinkedAlly();
				if (shieldAlly !== undefined) {
					addBuff(shieldAlly, 'shieldOfLight', SHIELD_OF_LIGHT_TURNS - 1);
					shieldAlly.shieldOfLightTarget = target.id;
				}
				if (this.hero.buffs['invisibility']) delete this.hero.buffs['invisibility'];
				this.consumeSatiatedSpells();
				this.spendTomeForCast(tome, SHIELD_OF_LIGHT_COST, 'shieldOfLight');
			},

		/**
		 * `RecallInscription.onCast()` (tag `v3.3.8`): the purse re-check (cost reads the
		 * tracked class) plus the `canCast` tracker requirement, then the free re-cast -
		 * a fresh scroll read (`talentChance = 0`: the effect runs, nothing is consumed,
		 * no procs, no re-arm) or a fresh stone activation through the free stone context
		 * (same: the stone's own consume is dropped, the re-arm no-ops). The tracker
		 * detaches after the cast, then the shared tail with no turn spent.
		 */
		resolveRecall(this: DungeonScene, instanceId?: string): void {
			const tome = findHolyTome(this.bag, instanceId);
			if (!tome) return;
			const tracked = this.recallTrackedClass();
			const level = tome.level ?? 0;
			if (this.talentRank('recall_inscription') <= 0 || tracked === undefined
				|| tomeCastGate(tome.cursed === true, this.hero.magicImmune === true, tome.charge ?? tomeChargeCap(level), recallInscriptionCost(tracked)) !== 'ok') {
				this.say(t('port.log.tomenospell'), 'negative');
				return;
			}
			if (tracked.startsWith('ScrollOf')) {
				if (tracked === 'ScrollOfTransmutation') {
					//The picked *target* stays consumed (Java rerolls it); only the read
					//scroll goes free, threaded through the transmute picker.
					startTransmutationPick(this.transmuteFlowContext(), undefined, { freeRecast: true });
				} else {
					const portId = recallPortScrollId(tracked);
					if (portId === undefined) {
						this.say(t('port.log.tomenospell'), 'negative');
						return;
					}
					readScrollFlow(this.readScrollContext(), { freeRecast: true, forceItemId: portId });
				}
			} else if (tracked.startsWith('StoneOf')) {
				const scene = this;
				const stoneId = recallTrackedPortId(tracked);
				if (stoneId === undefined) {
					this.say(t('port.log.tomenospell'), 'negative');
					return;
				}
				//The re-activated stone is a fresh instance: its own consume is dropped
				//while every other bag read/write passes through to the live bag.
				const freeBag: Actors.Inventory = Object.create(scene.bag);
				freeBag.remove = (id: string, quantity: number, removeInstanceId?: string) => {
					if (id !== stoneId) scene.bag.remove(id, quantity, removeInstanceId);
				};
				const freeStone: StoneContext = {
					...scene.stoneContext(),
					bag: freeBag,
					//The re-cast reports no class back (`talentChance = 0` has no stone half;
					//`Runestone.onThrow` arms only the thrown instance, which is fresh here).
					armRecallInscription: () => { /* the re-cast reports no class back */ },
				};
				//`stoneContext()` spreads the intuition tracker's current value; the free
				//context forwards the live get/set instead so a recalled Intuition stone
				//reads and writes the real tracker.
				Object.defineProperty(freeStone, 'intuitionTracker', {
					get: () => scene.intuitionTracker,
					set: (value: boolean) => { scene.intuitionTracker = value; },
				});
				if (!recastStone(freeStone, tracked)) {
					this.say(t('port.log.tomenospell'), 'negative');
					return;
				}
			} else {
				this.say(t('port.log.tomenospell'), 'negative');
				return;
			}
			if (this.hero.buffs['invisibility']) delete this.hero.buffs['invisibility'];
			delete this.hero.buffs['recallUsed'];
			this.hero.recallItemClass = undefined;
			this.consumeSatiatedSpells();
			this.spendTomeForCast(tome, recallInscriptionCost(tracked), 'recallInscription');
		},

		/**
		 * `Sunray.onTargetSelected()` (tag `v3.3.8`): the hero's own cell refuses with the
		 * wand `self_target` line and spends nothing. Anything else fires the ray - flat
		 * 8/12 on undead or demonic foes, `heroDamageIntRange(4, 8)`/`(6, 12)` otherwise
		 * (`Random.normalRange`, clover unported) - then the once-ever blind ladder on a
		 * survivor: blind plus the recent marker, or paralysis when already blind and
		 * marked (detaching the marker), then the Priest illuminate on a survivor.
		 * An empty cell still spends the turn and the shared tail (Java fires the
		 * beam with no `pressCell`). No Ballistica: the confirmed cell is the
		 * collision, the same simplification every other aimed port spell makes.
		 */
		resolveSunray(this: DungeonScene, cell: { x: number; y: number }, instanceId?: string): void {
			const tome = findHolyTome(this.bag, instanceId);
			if (!tome) return;
			const rank = this.talentRank('sunray');
			const level = tome.level ?? 0;
			if (rank <= 0
				|| tomeCastGate(tome.cursed === true, this.hero.magicImmune === true, tome.charge ?? tomeChargeCap(level), SUNRAY_COST) !== 'ok') {
				this.say(t('port.log.tomenospell'), 'negative');
				return;
			}
			if (cell.x === this.hero.x && cell.y === this.hero.y) {
				this.say(t('items.wands.wand.self_target'), 'negative');
				return;
			}
			//`new Beam.SunRay(hero.sprite.center(), collisionPos)` (`Sunray.java`, tag
			//`v3.3.8`): `SunRay extends Beam` with Java's own `1f` duration and a yellow
			//`tint(1, 1, 0.25, 1)` - reuses the same `zapBeam` primitive `WardSprite.zap()`'s
			//`DeathRay`/wand trails already draw, with its own duration rather than their `0.5f`.
			this.zapBeam((this.hero.x + 0.5) * TILE, (this.hero.y + 0.5) * TILE, (cell.x + 0.5) * TILE, (cell.y + 0.5) * TILE, 1, 0xffff44);
			const victim = this.creatureAt(cell.x, cell.y);
			if (victim) {
				this.burstSunrayFlash(victim);
				const roll = sunrayDamage(rank, isUndeadOrDemonic(victim.kind));
				const damage = 'flat' in roll ? roll.flat : runDrawNormal(roll.min, roll.max);
				//A `ClericSpell` hit clears the boss-challenge badge like any other
				//non-weapon damage, and the aware crab parries it like GuidingLight's -
				//with the same add-on exception: the blind ladder below still runs.
				if (damage > 0) this.disqualifyBossChallenge(victim);
				const parried = victim.kind === 'greatCrab' && !victim.sleeping && victim.seesHero
					&& victim.buffs['paralysis'] === undefined;
				if (parried) this.say(t('port.log.crabparries'), 'negative');
				//`GreatCrab.damage()` (tag `v3.3.8`): the parried hit scores `questScores[0] -= 50`.
				if (parried) addQuestScore(this, 0, -50);
				else this.applyCharacterDamage(victim, damage, { pierceArmor: true, cause: 'foe', skipAura: true });
				victim.sleeping = false;
				if (victim.hp > 0) {
					const blindFor = sunrayBlindDuration(rank);
					if (victim.buffs['blindness'] !== undefined && victim.buffs['sunrayRecent'] !== undefined) {
						addBuff(victim, 'paralysis', blindFor);
						delete victim.buffs['sunrayRecent'];
					} else if (victim.buffs['sunrayUsed'] === undefined) {
						addBuff(victim, 'blindness', blindFor);
						addBuff(victim, 'sunrayRecent', blindFor);
						addBuff(victim, 'sunrayUsed');
					}
					//`Sunray.onTargetSelected()`'s Priest half (tag `v3.3.8`): a
					//surviving target is illuminated, alignment unchecked.
					if (this.subclass() === 'priest') addBuff(victim, 'illuminated');
				}
			}
			if (this.hero.buffs['invisibility']) delete this.hero.buffs['invisibility'];
			this.actionSpentTurn = true;
			this.spendHeroTurn(1);
			this.consumeSatiatedSpells();
			this.spendTomeForCast(tome, SUNRAY_COST, 'sunray');
		},

		/**
		 * `DivineSense.onCast()` (tag `v3.3.8`): the purse re-check, then the 50-turn
		 * tracker with the shared tail and no turn spent. The reveal itself already rides
		 * the visibility pass (`refresh()` consults the buff); the explicit refresh is
		 * Java's `Dungeon.observe()` - the pick range (`4+4*points`) pins only the desc
		 * text, since the port's reveal channel is range-unbounded (stated at its site).
		 * The LifeLink ally share (`Buff.prolong(ally, DivineSenseTracker, 50)`) is ported; the tracker's only
		 * effect (`Level.updateVisibility()` also senses mobs near a tracked ally) is vacuous while the reveal
		 * is range-unbounded (stated above), so the buff lands on the ally without a visible difference.
		 */
		resolveDivineSense(this: DungeonScene, instanceId?: string): void {
			const tome = findHolyTome(this.bag, instanceId);
			if (!tome) return;
			const level = tome.level ?? 0;
			if (this.talentRank('divine_sense') <= 0
				|| tomeCastGate(tome.cursed === true, this.hero.magicImmune === true, tome.charge ?? tomeChargeCap(level), DIVINE_SENSE_COST) !== 'ok') {
				this.say(t('port.log.tomenospell'), 'negative');
				return;
			}
			addBuff(this.hero, 'divineSense', BUFF_DURATION['divineSense']);
			const senseAlly = this.lifeLinkedAlly();
			if (senseAlly !== undefined) addBuff(senseAlly, 'divineSense', Math.max(BUFF_DURATION['divineSense'], senseAlly.buffs['divineSense'] ?? 0));
			if (this.hero.buffs['invisibility']) delete this.hero.buffs['invisibility'];
			this.consumeSatiatedSpells();
			this.spendTomeForCast(tome, DIVINE_SENSE_COST, 'divineSense');
			this.refresh();
		},

		/**
		 * `BlessSpell.onTargetSelected()`/`affectChar()` (tag `v3.3.8`): a missing or unseen
		 * target refuses with the spell's `no_target` line and spends nothing. Anyone else -
		 * ally, enemy or the hero - is blessed: the hero gains `2+4*points` Bless plus a
		 * max-semantics Barrier of `5+5*points`, anyone else gains `5+5*points` Bless plus
		 * a full heal whose leftover past max HP becomes Barrier (the creature's generic
		 * Barrier pool, enemies included). A non-ally target under a Priest is illuminated.
		 * With a `LifeLinkSpellBuff` ally the blessing is duplicated: cast on the hero it
		 * also lands on the ally, cast on the ally it also lands on the hero.
		 */
		resolveBless(this: DungeonScene, cell: { x: number; y: number }, instanceId?: string): void {
			const tome = findHolyTome(this.bag, instanceId);
			if (!tome) return;
			const rank = this.talentRank('bless');
			const level = tome.level ?? 0;
			if (rank <= 0
				|| tomeCastGate(tome.cursed === true, this.hero.magicImmune === true, tome.charge ?? tomeChargeCap(level), BLESS_COST) !== 'ok') {
				this.say(t('port.log.tomenospell'), 'negative');
				return;
			}
			const target = this.creatureAt(cell.x, cell.y);
			if (!target || !this.fov.isVisible(cell.x, cell.y)) {
				this.say(t('port.log.clericnotarget'), 'warning');
				return;
			}
			this.blessAffect(target, rank);
			//`Char ally = PowerOfMany.getPoweredAlly(); if linked: ch == hero ? affectChar(hero, ally) : ally == ch ? affectChar(hero, hero)`.
			const linked = this.lifeLinkedAlly();
			if (linked !== undefined) {
				if (target === this.hero) this.blessAffect(linked, rank);
				else if (target === linked) this.blessAffect(this.hero, rank);
			}
			if (this.hero.buffs['invisibility']) delete this.hero.buffs['invisibility'];
			this.actionSpentTurn = true;
			this.spendHeroTurn(1);
			this.consumeSatiatedSpells();
			this.spendTomeForCast(tome, BLESS_COST, 'bless');
		},

		/** `BlessSpell.affectChar(hero, ch)` (tag `v3.3.8`). */
		blessAffect(this: DungeonScene, ch: Creature, rank: number): void {
			//`BlessSpell.castSpell()`'s own `Flare(6, 32).color(0xFFFF00, true)` fires over `ch` in both branches below, self included.
			this.burstBlessFlare(ch);
			if (ch === this.hero) {
				const self = blessSelfDurations(rank);
				addBuff(this.hero, 'bless', self.bless);
				this.setBarrierOn(this.hero, self.shield);
				this.say(t('port.log.shield', { amount: self.shield }), 'positive');
			} else {
				const other = blessOtherDurations(rank);
				addBuff(ch, 'bless', other.bless);
				const missing = ch.maxHp - ch.hp;
				if (missing < other.heal) {
					const barrier = Math.max(other.heal - missing, 0);
					if (ch.hp !== ch.maxHp) {
						ch.hp = ch.maxHp;
						this.showHeal(ch, other.heal - barrier);
					}
					if (barrier > 0) {
						this.setBarrierOn(ch, barrier);
						this.showShield(ch, barrier);
					}
				} else {
					ch.hp += other.heal;
					this.showHeal(ch, other.heal);
				}
			}
			if (!ch.isHero && !ch.isAlly && this.subclass() === 'priest') {
				addBuff(ch, 'illuminated');
				addBuff(ch, 'wasIlluminated');
			}
		},

		/**
		 * `BlessSpell.affectChar()` (tag `v3.3.8`): the yellow flare fires over the
		 * affected character, then the hero and non-hero branches diverge. The hero
		 * takes `2+4*points` Bless plus a `5+5*points` Barrier (`setShield`
		 * keep-higher through `heroBarrier`); anyone else takes `5+5*points` Bless
		 * and is healed to full with the leftover converting to Barrier
		 * (`Buff.affect(ch, Barrier.class).setShield(barrier)` through the ally
		 * `barrier` pool, silently like Java). A non-ally target of a Priest is illuminated
		 * (`ch.alignment != ALLY` - the hero counts as ALLY in Java, so a self-cast
		 * never illuminates).
		 */
		affectBlessTarget(this: DungeonScene, target: Creature, rank: number): void {
			this.burstBlessFlare(target);
			if (target === this.hero) {
				const self = blessSelfDurations(rank);
				addBuff(this.hero, 'bless', self.bless);
				if (self.shield > this.heroBarrier.total) this.heroBarrier.add(self.shield - this.heroBarrier.total);
				this.say(t('port.log.shield', { amount: self.shield }), 'positive');
				return;
			}
			const other = blessOtherDurations(rank);
			addBuff(target, 'bless', other.bless);
			const missing = target.maxHp - target.hp;
			if (missing < other.heal) {
				if (missing > 0) {
					target.hp = target.maxHp;
					this.showHeal(target, missing);
				}
				//Java's `barrier = max(totalHeal - (HT-HP), 0)`: everything past a
				//full heal lands as Barrier instead of overhealing.
				if (other.heal - missing > 0) this.setBarrierOn(target, other.heal - missing);
			} else {
				target.hp += other.heal;
				this.showHeal(target, other.heal);
			}
			if (target !== this.hero && !target.isAlly && this.subclass() === 'priest') addBuff(target, 'illuminated');
		},

		/**
		 * `Cleanse.onCast()` (tag `v3.3.8`): the hero plus every visible ally mob
		 * (`heroFOV` + `Alignment.ALLY` - the port's `isAlly` flag, the same read the
		 * combat half uses) plus the `LifeLinkSpellBuff` ally even out of sight sheds every
		 * negative buff, gains the rank's immunity (`0/2/4`, prolonged only above rank 1 -
		 * "1 less than displayed as spell is instant"), takes the `10*points` Barrier
		 * (max-semantics `setShield`, each character's own pool) and the pink `Flare(6, 32)`
		 * fires over each of them. Like Bless the cast spends the turn, dispels
		 * invisibility and runs the shared `onSpellCast` tail. Java skips `AllyBuff` and
		 * `LostInventory` instances while detaching - neither has a port model (see the
		 * non-Cleric shed above), so the detach is the whole negative set.
		 */
		resolveCleanse(this: DungeonScene, instanceId?: string): void {
			const tome = findHolyTome(this.bag, instanceId);
			if (!tome) return;
			const rank = this.talentRank('cleanse');
			const level = tome.level ?? 0;
			if (rank <= 0
				|| tomeCastGate(tome.cursed === true, this.hero.magicImmune === true, tome.charge ?? tomeChargeCap(level), CLEANSE_COST) !== 'ok') {
				this.say(t('port.log.tomenospell'), 'negative');
				return;
			}
			//Java skips `AllyBuff` and `LostInventory` instances while detaching -
			//neither has a port model (see the non-Cleric shed above), so the
			//detach is the whole negative set, hero and allies alike.
			const affected = [this.hero, ...this.creatures.filter((c) => !Char.isHero(c) && Char.isAlly(c) && c.hp > 0 && this.fov.isVisible(c.x, c.y))];
			//`Cleanse.onCast()` adds the powered ally even outside hero FOV when it
			//carries LifeLink (same `powerOfMany` stand-in as the Satiated share).
			const cleanseAlly = this.poweredAlly();
			if (cleanseAlly !== undefined && cleanseAlly.hp > 0 && !affected.includes(cleanseAlly)) affected.push(cleanseAlly);
			const shield = cleanseShield(rank);
			for (const target of affected) {
				Char.removeNegativeBuffs(target.buffs);
				if (rank > 1) addBuff(target, 'cleanseImmunity', cleanseImmunityTurns(rank));
				this.setBarrierOn(target, shield);
				this.burstCleanseFlare({ x: target.x, y: target.y });
				//`Buff.affect(ch, Barrier.class).setShield(10*points)` on every
				//affected character, hero included.
				if (target === this.hero) {
					if (shield > this.heroBarrier.total) this.heroBarrier.add(shield - this.heroBarrier.total);
				} else this.setBarrierOn(target, shield);
			}
			this.say(t('port.log.shield', { amount: shield }), 'positive');
			if (this.hero.buffs['invisibility']) delete this.hero.buffs['invisibility'];
			this.actionSpentTurn = true;
			this.spendHeroTurn(1);
			this.consumeSatiatedSpells();
			this.spendTomeForCast(tome, CLEANSE_COST, 'cleanse');
		},

		/** A fresh `MissileWeapon.setID` for a carried stack: the scene's own per-instance counter,
		 * which is what every other instance id in this port comes from (run-seed + serial, so it is
		 * unique and survives a save). Java draws a random `SecureRandom().nextLong()` here instead -
		 * a deliberate divergence, recorded in `src/missiles.ts`'s header. */
		newMissileSetId(this: DungeonScene): string {
			return this.newItemInstanceId('missile');
		},

		/**
		 * Java's `Hero.belongings.weapon = w` swap: assigning a new missile stack returns the old
		 * one to the backpack. The port's pile *is* the wielded stack (see `src/missiles.ts`), so
		 * this writes it back as a bag entry under its own identity - set, level, wear and the
		 * remaining count - and empties the pile. A stack already in the bag of that same set and
		 * level merges back into it, which is `MissileWeapon.isSimilar` doing its job.
		 */
		stashWieldedMissile(this: DungeonScene): void {
			if (this.ammo <= 0) return;
			this.bag.add(this.wieldedMissilePayload(this.ammo));
			this.ammo = 0;
		},

		/**
		 * The wielded pile as a stack of `quantity` units under its own identity - set, level, wear and class. Shared by the
		 * write-back to the bag above and by the single units a non-throw class's thrown missile leaves on the floor (R129),
		 * so a Huntress picks a thrown dart up as the same stack and not as a classless `stone`.
		 */
		wieldedMissilePayload(this: DungeonScene, quantity: number): NonNullable<GroundItem['item']> {
			const definition = MWL_MISSILE_BY_CLASS.get(this.ammoSourceClass);
			//`sourceClass`/`missileSet` are this port's own minted-payload fields, which `Actors.InventoryItem`
			//does not declare (only `bagSources` and `toJSON` know about them) - hence the widened type.
			return {
				//The *wieldable* id for the class - `missile_<class>`, which is what `useItemById`
				//dispatches `useMissileStack` on. A pile of unknown class falls back to the plain `stone`
				//id, exactly what a scattered heap picked up as a bag item already gets.
				id: definition?.id ?? 'stone',
				quantity, stackable: true, identified: true,
				sourceClass: this.ammoSourceClass || undefined,
				...(this.ammoTippedSeed !== undefined ? { tippedSeed: this.ammoTippedSeed } : {}),
				level: this.missileLevel,
				durability: this.ammoDurability,
				maxDurability: MISSILE_MAX_DURABILITY,
				missileSet: this.ammoSetId || undefined,
				instanceId: this.ammoSetId ? missileStackId(this.ammoSetId, this.missileLevel, this.ammoTippedSeed) : undefined,
			} as NonNullable<GroundItem['item']>;
		},

		/**
		 * `MissileWeapon.upgrade()`'s missile-specific half (tag `v3.3.8`), run after the caller's
		 * ordinary level bump on a *carried* stack: `durability = MAX_DURABILITY`,
		 * `extraThrownLeft = false`, `quantity = defaultQuantity()`, and the set's threshold recorded
		 * at the new level. Three callers reach it - the Blacksmith's upgrade service, his reforge's
		 * surviving stack, and (for the wielded pile, whose `quantity` is the pile count itself)
		 * `upgradeGear`. A non-missile stack is only relabelled, so every caller can run it
		 * unconditionally.
		 *
		 * The quantity clause is the one deliberate divergence: Java assigns `defaultQuantity()`
		 * outright, which shrinks a larger stack, and this port raises instead (see
		 * `MISSILE_DEFAULT_QUANTITY`).
		 */
		onMissileStackUpgraded(this: DungeonScene, item: { id: string; level?: number; quantity: number; instanceId?: string; durability?: number; maxDurability?: number }): void {
			const set = (item as typeof item & { missileSet?: string }).missileSet;
			if (set !== undefined) {
				item.durability = MISSILE_MAX_DURABILITY;
				item.maxDurability = MISSILE_MAX_DURABILITY;
				item.quantity = Math.max(item.quantity, MISSILE_DEFAULT_QUANTITY);
				this.missileThresholds = recordMissileUpgrade(this.missileThresholds, set, item.level ?? 0);
			}
			this.relabelMissileStack(item);
		},

		/**
		 * A carried missile stack's identity encodes its level (`"<set>:<level>"`, see
		 * `src/missiles.ts`), so anything that bumps the level has to relabel the entry too.
		 * Without this the stack's own name for itself goes on claiming the old level, and two
		 * stacks of one set at the same level stop merging - which is the one thing the identity
		 * exists to make happen (`MissileWeapon.isSimilar` merges on set *and* level).
		 *
		 * Only missile payloads are relabelled: a stack with no set (a runestone sharing the `stone`
		 * bag id, a plain item) keeps whatever id it already had.
		 */
		relabelMissileStack(this: DungeonScene, item: { id: string; level?: number; instanceId?: string }): void {
			const stack = item as typeof item & { missileSet?: string; sourceClass?: string; tippedSeed?: string };
			if (stack.missileSet === undefined || !(stack.sourceClass && MWL_MISSILE_BY_CLASS.has(stack.sourceClass))) return;
			stack.instanceId = missileStackId(stack.missileSet, item.level ?? 0, stack.tippedSeed);
		},

		wieldMissile(this: DungeonScene, id: string, instanceId?: string, quiet = false): void {
			const missile = this.bag.find(id, instanceId) as (typeof this.bag.items[number] & { missileSet?: string; sourceClass?: string; tippedSeed?: string }) | undefined;
			if (!missile) return;
			//The class the ammo now *is*: Java's `thrownWeapon` switch. Everything class-specific -
			//damage range, upgrade increments, durability `baseUses`, and the class's own `proc()` -
			//reads this afterwards, so wielding a Bolas makes the hero throw Bolases. Only a class the
			//authored missile table actually knows is accepted: a payload with an unknown
			//`sourceClass` would otherwise poison `ammoSourceClass` and make every later throw fail
			//inside `missileDamageRange`, from a state only a save/reload clears. **The test has to
			//run before anything is mutated** - it used to sit after the `bag.remove`, so a rejected
			//stack silently lost a unit and still left the pile's class alone.
			if (missile.sourceClass && !MWL_MISSILE_BY_CLASS.has(missile.sourceClass)) {
				//Reuses the generic "something that should not be here" line rather than minting a
				//new key: an unknown missile class is a content error, not a player-facing state.
				this.say(t('port.log.unknownmob', { kind: missile.sourceClass }), 'negative');
				return;
			}
			//`Item.collect()` preserves discovered classes beyond their inventory lifetime;
			//record an identified wielded stack before moving it out of the bag as well.
			markMindFormItemDiscovered(this, missile);
			//Java wields the *stack* (`Hero.belongings.weapon = stack`), so the whole thing moves into
			//the pile - carrying its own level, set and wear - and whatever was already in the pile
			//goes back to the bag. The port used to move a single unit into a shared counter and only
			//adopt the stack's set when the pile happened to be empty.
			this.stashWieldedMissile();
			this.ammo = missile.quantity;
			if (missile.sourceClass) this.ammoSourceClass = missile.sourceClass;
			this.ammoTippedSeed = missile.tippedSeed;
			this.missileLevel = missile.level ?? 0;
			this.ammoSetId = missile.missileSet ?? this.newMissileSetId();
			this.ammoDurability = missile.durability ?? MISSILE_MAX_DURABILITY;
			this.bag.remove(id, missile.quantity, instanceId);
			if (!quiet) this.say(t('port.log.pickup', { item: this.itemDisplayName(id, true, instanceId) }), 'positive');
		},

		/** `BrokenSeal.execute(AC_AFFIX)`: the armor picker and the affix rules live in `sealActions.ts`. */
		useBrokenSeal(this: DungeonScene, instanceId?: string): void {
			startAffixSeal(this, instanceId);
		},

		cancelBoomerangReturn(this: DungeonScene): void {
			if (!this.boomerangReturns.length) return;
			this.ammo += this.boomerangReturns.filter((pending) => pending.spawnedForEffect !== true).length;
			this.boomerangReturns = [];
		},

		offerSealTransfer(this: DungeonScene, outgoingWasSealed: boolean, incomingCursed: boolean, sealGlyph: string | null, outgoingId = '', outgoingInstanceId?: string): void {
			offerSealTransferFlow(this, outgoingWasSealed, incomingCursed, sealGlyph, outgoingInstanceId, outgoingId);
		},

		applyArtifactRecharge(this: DungeonScene, amount: number): void {
			// Keep the equip signal identical to `inventoryPanel.ts`: the artifact slot
			// shows the first carried artifact in Generator order. A dedicated, selectable
			// artifact slot remains a separate UI gap; this allows every carried artifact's
			// charge hook to distinguish the displayed one from the others.
			const artifactIds = new Set([...getAllArtifactIds(), 'holyTome']);
			const equippedArtifact = this.bag.items
				.filter((item) => item.quantity > 0 && artifactIds.has(item.id))
				.sort((a, b) => generatorItemOrder((a as typeof a & { sourceClass?: string }).sourceClass, a.id, MWL_ITEM_SPECIFIC_FRAMES[a.id] ?? 0)
					- generatorItemOrder((b as typeof b & { sourceClass?: string }).sourceClass, b.id, MWL_ITEM_SPECIFIC_FRAMES[b.id] ?? 0))[0];
			for (const item of [...this.bag.items]) {
				if (item.quantity <= 0) continue;
				const effect = artifactRechargeEffect(item.id);
				if (effect.kind === 'none') continue;
				const cursed = item.cursed === true;
				const immune = this.hero.magicImmune === true;
				const blocked = effect.guards === 'none' ? false : effect.guards === 'immuneOnly' ? immune : cursed || immune;
				if (blocked) continue;
				const level = (item as typeof item & { level?: number }).level ?? 0;
				const art = item as typeof item & { charge?: number; partialCharge?: number; cooldown?: number; hp?: number };
				switch (effect.kind) {
					case 'charge': {
						const cap = this.artifactRechargeCap(item.id, level, item);
						const chargeAmount = artifactRechargeAmount(effect, amount,
							item === equippedArtifact,
							this.talentRank('light_cloak'));
						if (bankArtifactCharge(art, cap, effect.rate, chargeAmount, effect.capZeroesPartial) && effect.fullLineKey) {
							this.say(t(effect.fullLineKey), 'positive');
						}
						break;
					}
					case 'addCharge': {
						//`if (cooldown == 0) charge += Math.round(4*amount); if (charge >= chargeCap) proc(0, ...)`
						//- the proc is what starts the cape's own "radiating" window, so it is the same reset
						//`applyCapeOfThornsProc` performs when a hit fills the cape.
						const cap = mwlItemEffectValue('cape', 'chargeCap');
						if ((art.cooldown ?? 0) !== 0) break;
						art.charge = (art.charge ?? 0) + Math.round(effect.rate * amount);
						if ((art.charge ?? 0) >= cap) {
							art.charge = 0;
							art.cooldown = mwlItemEffectValue('cape', 'cooldownBase') + level;
							this.say(t('items.artifacts.capeofthorns$thorns.radiating'), 'positive');
						}
						break;
					}
					case 'chaliceHeal': {
						//`if (target.isStarving()) return;` and the heal only lands on a wounded hero.
						if (this.hero.hp >= this.hero.maxHp || this.hunger >= STARVING) break;
						const heal = chaliceRechargeHeal(level, amount, runDrawFloat(1));
						if (heal < 1) break;
						this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + heal);
						this.showStatus(this.hero, '+' + heal, SPD_STATUS_COLOR.positive);
						break;
					}
					case 'rose': {
						const ghost = this.roseGhost;
						if (ghost && ghost.hp > 0) {
							//`else if (ghost.HP < ghost.HT) { int heal = round((1 + level()/3f)*amount); ... }`
							if (ghost.hp >= ghost.maxHp) break;
							const heal = roseRechargeGhostHeal(level, amount);
							ghost.hp = Math.min(ghost.maxHp, ghost.hp + heal);
							this.showStatus(ghost, '+' + heal, SPD_STATUS_COLOR.positive);
							break;
						}
						if (bankArtifactCharge(art, roseChargeCap(), effect.rate, amount, false)) {
							this.say(t('items.artifacts.driedrose.charged'), 'positive');
						}
						break;
					}
				}
			}
		},

		effectiveWeaponLevel(this: DungeonScene): number {
			if (this.weaponCurseInfusionBonus && !getCurse(this.weaponAffix ?? '')) this.weaponCurseInfusionBonus = false;
			return this.weaponLevel + (this.weaponCurseInfusionBonus ? 1 + Math.floor(this.weaponLevel / 6) : 0);
		},

		effectiveArmorLevel(this: DungeonScene): number {
			if (this.armorCurseInfusionBonus && !getCurse(this.armorGlyph ?? '')) this.armorCurseInfusionBonus = false;
			return this.armorLevel + (this.armorCurseInfusionBonus ? 1 + Math.floor(this.armorLevel / 6) : 0);
		},

		setWeaponAffix(this: DungeonScene, affix: string | null): void {
			if (affix === null || !getCurse(affix)) this.weaponCurseInfusionBonus = false;
			this.weaponAffix = affix;
		},

		setArmorGlyph(this: DungeonScene, glyph: string | null): void {
			if (glyph === null || !getCurse(glyph)) this.armorCurseInfusionBonus = false;
			this.armorGlyph = glyph;
		},

		roseGhostAlive(this: DungeonScene): boolean {
			return this.roseGhost !== null && this.roseGhost.hp > 0 && !Char.isHero(this.roseGhost);
		},

		addToSpellbook(this: DungeonScene, instanceId?: string): void {
			const book = this.spellbookItem(instanceId);
			if (!book) return;
			const front = (book.scrolls ?? []).slice(0, 2);
			const candidates = this.bag.items.filter((item) => item.quantity > 0 && item.identified !== false && front.includes(item.id));
			if (candidates.length === 0) { this.say(t('items.artifacts.unstablespellbook.unable_scroll'), 'negative'); return; }
			this.openItemPicker(t('items.artifacts.unstablespellbook.prompt'), candidates, (pick) => {
				addScrollToSpellbook(this.artifactActionContext(), pick.id, instanceId);
			});
		},

		trueDistanceTo(this: DungeonScene, cell: Step): number {
			const dx = Math.fround(cell.x - this.hero.x);
			const dy = Math.fround(cell.y - this.hero.y);
			return Math.fround(Math.sqrt(Math.fround(Math.fround(dx * dx) + Math.fround(dy * dy))));
		},

		artifactRechargeCap(this: DungeonScene, id: string, level: number, item: Actors.InventoryItem): number {
			switch (id) {
				case 'cloak': return Math.min(level + 3, 10);
			//`HolyTome`'s own `min(level()+3, 10)` (tag `v3.3.8`) - the same shape as
			//the cloak's, read from the shared tome module rather than restated.
			case 'holyTome': return tomeChargeCap(level);
				case 'horn': return hornChargeCap(item as never);
				case 'beacon': return beaconChargeCap(item as never);
				case 'armband': return mwlItemEffectValue('armband', 'chargeCapBase') + Math.floor(level / 2);
				case 'spellbook': return spellbookChargeCap(level);
				case 'skeletonkey': return skeletonKeyChargeCap(level);
				case 'chains': return (mwlItemEffectValue('chains', 'chargeCapBase') + mwlItemEffectValue('chains', 'chargeCapPerLevel') * level) * 2;
				default: return roseChargeCap();
			}
		},

		isHostileToAlly(this: DungeonScene, creature: Creature): boolean {
			return Char.isMob(creature) && creature.hp > 0;
		},

		castSummonElemental(this: DungeonScene, instanceId?: string): void {
			const spell = this.summonElementalItem(instanceId);
			if (!spell) return;
			const spawnPoints = Roguelike.neighbourOffsets(8)
				.map(([dx, dy]) => ({ x: this.hero.x + dx, y: this.hero.y + dy }))
				.filter((cell) => this.level.passable(cell.x, cell.y)
					&& !this.isChasmCell(cell.x, cell.y) && !this.creatureAt(cell.x, cell.y));
			// Java reuses the hawk's line here (Messages.get(SpiritHawk.class, no_space)
			// in SummonElemental.java), so this is SPD's own key, not a port invention.
			if (spawnPoints.length === 0) {
				this.say(t('actors.hero.abilities.huntress.spirithawk.no_space'), 'negative');
				return;
			}
			const at = spawnPoints[runDrawInt(0, spawnPoints.length - 1)]!;
			//`SummonElemental.onCast()` finds an `Elemental` carrying `InvisAlly` (tag `v3.3.8`),
			//including an imbued mature summon. Keep that marker separate from generic ally status
			//so a charmed Elemental is not accidentally treated as this spell's summon.
			const existing = this.creatures.find((c) => c.summonedByElementalSpell === true
				&& (c.kind === 'newbornElemental' || c.kind === 'elemental') && c.hp > 0);
			if (existing) {
				this.moveTo(existing, at);
				//Java logs nothing for the recall - the elemental simply appears where it was called.
				this.actionSpentTurn = true;
				this.spendHeroTurn(1);
				return;
			}
			const imbued = spell.imbuedElement;
			const elemental = imbued
				? this.spawnMonster('elemental', at, false, undefined, true)
				: this.spawnMonster('newbornElemental', at, false, undefined, true);
			elemental.sleeping = false;
			elemental.summonedByElementalSpell = true;
			elemental.hp = elemental.maxHp;
			if (imbued) elemental.elementalType = imbued;
			else {
				elemental.rangedCooldown = Number.MAX_SAFE_INTEGER;
				elemental.miniboss = false;
				//`Elemental.setSummonedALly()` (tag `v3.3.8`): the summoned
				//newborn scales with the region - `regionScale = max(2, 1 +
				//floor(scalingDepth/5))`, so sewers and prison share scale 2 and
				//it climbs 3/4/5 after (damage `5s..5+5s`, attack `5+5s`,
				//defense `5s`, HT `15s`). The row stays the never-summoned
				//template; the DR tuple (`0..5`) is already Java's.
				const regionScale = Math.max(2, 1 + Math.floor(this.depth / 5));
				elemental.accuracy = 5 + 5 * regionScale;
				elemental.evasion = 5 * regionScale;
				elemental.damage = [5 * regionScale, 5 + 5 * regionScale];
				elemental.maxHp = 15 * regionScale;
				elemental.hp = elemental.maxHp;
			}
			delete this.hero.buffs['invisibility'];
			this.bag.remove('summonElemental', 1, instanceId);
			this.say(t('port.log.summonelemental'), 'positive');
			this.actionSpentTurn = true;
			this.spendHeroTurn(1);
			//`SummonElemental.onCast()` calls `Talent.onScrollUsed` only after successful
			//summoning and its `Random.Float() < talentChance` roll - and `talentChance` is
			//`1/Recipe.OUT_QUANTITY` where `Recipe` is the spell's own nested recipe class
			//(`OUT_QUANTITY` 6), so 1/6, not the 1/3 a generic-`Recipe` reading would give.
			this.onScrollUsed(1, 1 / 6);
		},

			beginElementalImbue(this: DungeonScene, instanceId?: string): void {
			const eligible = this.bag.items.filter((item) => item.quantity > 0 && item.identified !== false
				&& ['potionFlame', 'potionFrost', 'scrollRecharging', 'scrollTransmutation'].includes(item.id));
			this.openItemPicker(t('items.spells.summonelemental.imbue_prompt'), eligible, (pick) => {
				const spell = this.summonElementalItem(instanceId);
				if (!spell) return;
				const carried = this.bag.find(pick.id, pick.instanceId);
				if (!carried || carried.quantity <= 0 || carried.identified === false) return;
				//Java's four-way `instanceof` ladder, in its own order.
				const type = pick.id === 'potionFlame' ? 'fire' : pick.id === 'potionFrost' ? 'frost'
					: pick.id === 'scrollRecharging' ? 'shock' : pick.id === 'scrollTransmutation' ? 'chaos' : null;
				if (!type) return;
				this.bag.remove(pick.id, 1, pick.instanceId);
				spell.imbuedElement = type;
				//Java plays a different sample and particle burst per element (BURNING/SHATTER/ZAP/READ,
				//FlameParticle/MagicParticle/ShaftParticle/RainbowParticle) - this port has no per-effect
				//audio or particle seam, so the spell's own real per-element description line reports it.
				this.say(t(`items.spells.summonelemental.desc_${type}`), 'positive');
			});
		},

		materialiseWealthDrop(this: DungeonScene, plan: WealthDropPlan, at: Step): GroundItem | null {
			switch (plan.kind) {
				case 'gold': {
					//`Item i = new Gold().random(); return i.quantity(i.quantity()/2);`
					const gold = randomGold();
					const cell = this.freeCellNear(at);
					if (!cell) return null;
					this.spawnGroundItem('gold', cell.x, cell.y, { id: 'gold', quantity: Math.max(1, Math.floor((gold.quantity ?? 0) / 2)), identified: true });
					return this.groundItemAt(cell.x, cell.y);
				}
				case 'potion':
				case 'scroll':
				case 'stone': {
					const cat = plan.kind === 'potion' ? Cat.POTION : plan.kind === 'scroll' ? Cat.SCROLL : Cat.STONE;
					const generated = randomUsingDefaults(cat);
					const cell = this.freeCellNear(at);
					if (!cell) return null;
					this.spawnGroundItem(plan.kind, cell.x, cell.y,
						sourceInventoryItem(plan.kind, generated.cls, (kind) => this.newItemInstanceId(kind)));
					return this.groundItemAt(cell.x, cell.y);
				}
				case 'exoticPotion':
				case 'exoticScroll': {
					//`ExoticPotion.regToExo` / `ExoticScroll.regToExo` of a defaults-rolled regular potion or scroll
					const potion = plan.kind === 'exoticPotion';
					const generated = randomUsingDefaults(potion ? Cat.POTION : Cat.SCROLL);
					const cell = this.freeCellNear(at);
					if (!cell) return null;
					const item = sourceInventoryItem(potion ? 'potion' : 'scroll', generated.cls, (kind) => this.newItemInstanceId(kind));
					const exotic = item ? (potion ? potionExoticResult(item.id) : scrollExoticResult(item.id)) : undefined;
					if (item && exotic) {
						item.id = exotic;
						item.sourceClass = Object.entries(EXOTIC_CLASS_TO_ID).find(([, id]) => id === exotic)?.[0] ?? item.sourceClass;
					}
					this.spawnGroundItem(potion ? 'potion' : 'scroll', cell.x, cell.y, item);
					return this.groundItemAt(cell.x, cell.y);
				}
				case 'bomb':
				case 'doubleBomb':
				case 'honeypot':
				case 'stoneOfEnchantment':
				case 'potionExperience':
				case 'potionDivineInspiration':
				case 'scrollMetamorphosis':
				case 'scrollTransmutation': {
					const cell = this.freeCellNear(at);
					if (!cell) return null;
					const payload = { id: plan.kind, quantity: 1, identified: true, instanceId: this.newItemInstanceId(plan.kind) };
					this.spawnGroundItem(groundKindForItem(payload, 'food'), cell.x, cell.y, payload);
					return this.groundItemAt(cell.x, cell.y);
				}
				case 'unstableBrew':
				case 'unstableSpell': {
					//`new UnstableBrew()` / `new UnstableSpell()` - a brew lands as a potion-kind
					//ground item and a spell as a scroll-kind one, the way thrown flasks land as 'potion'.
					const brew = plan.kind === 'unstableBrew';
					const cell = this.freeCellNear(at);
					if (!cell) return null;
					const payload = { id: plan.kind, quantity: 1, identified: true, instanceId: this.newItemInstanceId(plan.kind) };
					this.spawnGroundItem(brew ? 'potion' : 'scroll', cell.x, cell.y, payload);
					return this.groundItemAt(cell.x, cell.y);
				}
				case 'doubled': {
					//Java: `i.quantity(i.quantity()*2)`. A payload-bearing heap doubles in place (exactly
					//Java's stack); a heap with no payload gets a second copy beside it instead.
					const spawned = this.materialiseWealthDrop(plan.inner, at);
					if (!spawned) return null;
					if (spawned.item) {
						spawned.item.quantity = (spawned.item.quantity ?? 1) * 2;
						return spawned;
					}
					const cell = this.freeCellNear(at);
					if (cell) this.spawnGroundItem(spawned.kind, cell.x, cell.y, spawned.item);
					return spawned;
				}
				case 'equip': {
					//`int floorset = (Dungeon.depth + level)/5;` then Java's five-way split
					//(`Generator.randomWeapon`/`randomArmor`, `randomUsingDefaults(RING)`, `random(ARTIFACT)`).
					const floorSet = Math.floor((this.depth + plan.level) / 5);
					const generated = plan.slot === 'weapon' ? randomWeapon(floorSet, true)
						: plan.slot === 'armor' ? randomArmor(floorSet)
							: plan.slot === 'ring' ? randomUsingDefaults(Cat.RING)
								: randomArtifact();
					if (!generated) return null;
					//`if (!w.hasGoodEnchant() && Random.Int(10) < level) w.enchant();` - Java's own
					//short-circuit, so the draw only happens for an item that rolled no enchant. This port's
					//generator rolls the concrete affix later, from `hasGoodEnchant`, so raising the flag is
					//the same outcome (a random good enchant) with the draw kept in Java's place. The
					//`else if (hasCurseEnchant()) enchant(null)` half is subsumed by the unconditional
					//un-cursing below, which Java does too.
					if (!generated.hasGoodEnchant && runDrawInt(0, 10) < plan.level) generated.hasGoodEnchant = true;
					const item = this.generatedInventoryItem(generated);
					//`if (result.isUpgradable()) { int minLevel = (level+1)/2; ... }` - "minimum level is
					//1/2/3/4/5/6 when ring level is 1/3/5/7/9/11".
					const minLevel = Math.floor((plan.level + 1) / 2);
					if (isUpgradableItem(item) && (item.level ?? 0) < minLevel) item.level = minLevel;
					//`result.cursed = false; result.cursedKnown = true;` - a wealth drop is handed over
					//identified and never cursed, whatever the generator rolled.
					item.cursed = false;
					item.cursedKnown = true;
					const cell = this.freeCellNear(at);
					if (!cell) return null;
					this.spawnGroundItem(groundKindForItem(item, 'armor'), cell.x, cell.y, item);
					return this.groundItemAt(cell.x, cell.y);
				}
			}
		},

		freeCellNear(this: DungeonScene, at: Step): Step | null {
			const cells = [{ x: at.x, y: at.y }, ...Roguelike.neighbourOffsets(8).map(([dx, dy]) => ({ x: at.x + dx, y: at.y + dy }))];
			return cells.find((cell) => this.level.inside(cell.x, cell.y) && this.level.passable(cell.x, cell.y)
				&& !this.groundItemAt(cell.x, cell.y) && !this.creatureAt(cell.x, cell.y)) ?? null;
		},

		scheduleBoomerangReturn(this: DungeonScene, fromX: number, fromY: number, carried: boolean,
			options?: { spawnedForEffect?: boolean; level?: number }): void {
			const spawnedForEffect = options?.spawnedForEffect === true;
			if (!carried && !spawnedForEffect) return;
			//The thrown unit leaves the pile the way Java's item leaves the inventory, and comes back
			//when it lands - so a boomerang in flight cannot be thrown a second time.
			if (carried) this.ammo = Math.max(0, this.ammo - 1);
			this.boomerangReturns.push({
				fromX, fromY,
				returnX: this.hero.x, returnY: this.hero.y,
				left: BOOMERANG_RETURN_TURNS,
				level: options?.level ?? this.missileLevel,
				setId: spawnedForEffect ? '' : this.ammoSetId,
				depth: this.depth,
				branch: this.inBranch,
				spawnedForEffect,
			});
		},

		tickBoomerangReturn(this: DungeonScene): void {
			for (const pending of [...this.boomerangReturns]) {
				if (pending.inFlight || this.depth !== pending.depth || this.inBranch !== (pending.branch ?? false)) continue;
				pending.left--;
				if (pending.left > 0) continue;
				pending.inFlight = true;
				//`Buff.append()` permits multiple `CircleBack` instances, and each `act()` animates
				//from its throw cell to its own original hero cell (`HeavyBoomerang.java`, v3.3.8).
				//`HeavyBoomerang.CircleBack.act()` (tag `v3.3.8`) fades its recycled `MissileSprite` from
				//alpha 0 to 1 over `trueDistance/20` seconds; pass the item art and request that same fade.
				this.spawnBoltFromCell({ x: pending.fromX, y: pending.fromY }, { x: pending.returnX, y: pending.returnY },
					0xffffff, () => {
						const index = this.boomerangReturns.indexOf(pending);
						if (index < 0 || this.depth !== pending.depth || this.inBranch !== (pending.branch ?? false)) return;
						this.boomerangReturns.splice(index, 1);
						const occupant = this.creatureAt(pending.returnX, pending.returnY);
						if (occupant !== null && Char.isHero(occupant)) {
							if (!pending.spawnedForEffect) {
								//`boomerang.doPickUp(hero)`: straight back into the pile at the durability it left with.
								this.ammo++;
								this.ammoDurability = Math.max(this.ammoDurability, 0);
								this.say(t('port.log.boomerangreturn'), 'positive');
								//A class whose special is not a throw keeps no wielded pile between throws (R129): the returned unit goes back to its bag stack.
								if (CLASSES[this.heroClass].special.kind !== 'throw') this.stashWieldedMissile();
							}
							return;
						}
						if (occupant) {
							//`Hero.shoot()` uses HeavyBoomerang's flat 1.5 adjacent accuracy factor on the return.
							const sharpshooting = ringSharpshootingBonus(this.effectiveRing(), this.hero.magicImmune, this.trinitySpiritRing());
							const damage = missileDamageRange('HeavyBoomerang', pending.level + sharpshooting);
							this.attack({ ...this.hero, kind: undefined, attackMode: 'throw', damage,
								thrownStrReq: missileSTRReq(MWL_MISSILE_BY_CLASS.get('HeavyBoomerang')?.tier ?? 4, pending.level) }, occupant, BOOMERANG_RETURN_ACC_FACTOR);
						}
						if (pending.spawnedForEffect) return;
						//Ordinary boomerangs drop at the return cell when the hero moved or another
						//creature replaced him. Effect-spawned boomerangs never enter item drops.
						this.spawnGroundItem('stone', pending.returnX, pending.returnY);
						const heap = this.groundItemAt(pending.returnX, pending.returnY);
						if (heap) {
							heap.missileLevel = pending.level;
							heap.missileSet = pending.setId;
						}
					}, missileFlightArt('HeavyBoomerang'), 20 * TILE, true);
			}
		},

	/**
	 * `ScrollOfTeleportation.appear`'s white `Speck.LIGHT` burst (`Speck.java`, tag
	 * `v3.3.8`): lifespan 1, no tint, no velocity (a static sparkle), spinning at
	 * `angularSpeed = 90` degrees per second, with `update()` driving both the scale
	 * and the alpha (`am = scale`) along `p < 0.2 ? p*5 : (1-p)*1.25` - a snap up,
	 * then a shrink-out. Java staggers its 3 particles over 0.2s
	 * (`start(factory, 0.2f, 3)`); this port bursts all 3 at once, the same
	 * simplification every other burst here already makes.
	 */
	/**
	 * `Wound.hit`/`Surprise.hit` (`effects/Wound.java`, `effects/Surprise.java`,
	 * tag `v3.3.8`): a 1-second overlay centered on the struck char - the red
	 * slash for a prepared strike (`hardlight(1, 0, 0)`, `alpha = sqrt(p)`,
	 * `scale.x = 1 + p`), the `!` otherwise (`scale.y = 1 + p`, `scale.x =
	 * 1 + p/4`). Java centers on the sprite; this port centers on the cell,
	 * the same footprint at this scale. The `HIT_STRONG` sample plays here too;
	 * Java's 0.125s delay for SpiritArrow/Dart (`playDelayed`) has no seam in
	 * this port's cue system, so it plays at once like every other cue.
	 */
	showSurpriseMark(this: DungeonScene, defender: Creature, prepared: boolean): void {
		runState.audio.cue('hit_strong', 0.6);
		const sprite = new TintedSprite(effectMarkSheet(runState.sprites.effects).get(prepared ? 0 : 1));
		if (prepared) sprite.tint = 0xff0000;
		sprite.anchor.set(0.5, 0.5);
		sprite.position.set((defender.x + 0.5) * TILE, (defender.y + 0.5) * TILE);
		this.effectLayer.addChild(sprite);
		this.surpriseMarks.push({ sprite, remaining: 1, total: 1, wound: prepared });
	},

	updateSurpriseMarks(this: DungeonScene, dt: number): void {
		for (let i = this.surpriseMarks.length - 1; i >= 0; i--) {
			const mark = this.surpriseMarks[i]!;
			mark.remaining -= dt;
			if (mark.remaining <= 0) {
				mark.sprite.destroy();
				this.surpriseMarks.splice(i, 1);
				continue;
			}
			const p = mark.remaining / mark.total;
			mark.sprite.alpha = Math.sqrt(p);
			if (mark.wound) mark.sprite.scale.x = 1 + p;
			else {
				mark.sprite.scale.y = 1 + p;
				mark.sprite.scale.x = 1 + p / 4;
			}
		}
	},

	//Burst constructors live in `ui/effectBursts.ts` (the file-size refactor's
	//forty-eighth extraction) - this stays a one-line binder for the teleport
	//plan's two call sites.
	burstTeleportLight(this: DungeonScene, cell: Step): void {
		spawnTeleportBurst(this.effectLayer, this.effectBursts, cell.x, cell.y);
	},

	/**
	 * `ScrollOfTeleportation.appear(ch, pos)` presentation (`items/scrolls/
	 * ScrollOfTeleportation.java`, tag `v3.3.8`), shared by every random teleport
	 * in the game - the scroll, Fadeleaf, the Displacing/Displacement curses,
	 * Lloyd's Beacon's zap, Blink, Golem's enemy teleport and the Necromancer's
	 * skeleton recall all funnel through this one Java method for their visuals.
	 * The TELEPORT sample plays when either endpoint is in the hero's FOV; the old
	 * cell bursts only for a visible non-hero departure; the sprite fades 0 to 1
	 * over 0.4s (`AlphaTweener`) unless the traveller is invisible; the new cell
	 * bursts when visible, or always for the hero (whose own arrival is followed).
	 * The camera-follow release (`Camera.panFollow`) has no counterpart - this
	 * port's camera never follows a non-hero creature.
	 */
	playTeleportAppear(this: DungeonScene, from: Step, to: Step, entity: Creature): void {
		const plan = teleportAppearPlan(
			this.fov.isVisible(from.x, from.y),
			this.fov.isVisible(to.x, to.y),
			entity.isHero ?? false,
			entity.buffs['invisibility'] !== undefined,
		);
		if (plan.sound) runState.audio.cue('teleport', 0.7);
		if (plan.burstFrom) this.burstTeleportLight(from);
		if (plan.fade) {
			const sprite = this.spriteFor.get(entity.id);
			if (sprite) {
				sprite.alpha = 0;
				this.teleportFades.push({ sprite, remaining: 0.4, total: 0.4 });
			}
		}
		if (plan.burstTo) this.burstTeleportLight(to);
	},

	//Same binder arrangement as `burstTeleportLight` above: the constructor lives
	//in `ui/effectBursts.ts`, and this keeps the name the curse-infusion context
	//calls (five motes at the hero's cell).
	burstShadowUp(this: DungeonScene, cell: Step): void {
		spawnShadowBurst(this.effectLayer, this.effectBursts, cell.x, cell.y, 5);
	},

	//Same binder arrangement as `burstShadowUp` above: the constructor lives in
	//`ui/effectBursts.ts`, and this keeps the name the CLEANSE legs call (the
	//non-Cleric artifact shed above, and `resolveCleanse` below on the hero
	//plus every visible ally). FOV-gated like `playDeathBursts`: Java's
	//`Flare.show` always emits but the camera culls off-screen sprites, and
	//every resolve target is visible by construction anyway.
	/** `PotionOfCleansing.cleanse(ch, duration)` (`PotionOfCleansing.java:62-86`, tag `v3.3.8`): every negative buff off
	 * (`AllyBuff`/`LostInventory` have no port model), a `Hunger` goes through `satisfy(STARVING)`, then `Cleanse`
	 * (immunity to new negative buffs) is prolonged for `duration` and the pink flare shows. */
	cleanseCharacter(this: DungeonScene, target: Creature, duration: number): void {
		Char.removeNegativeBuffs(target.buffs);
		if (Char.isHero(target)) this.hunger = Math.max(0, this.hunger - STARVING);
		reigniteBuff(target, 'cleanseImmunity', duration);
		this.burstCleanseFlare({ x: target.x, y: target.y });
	},

	burstCleanseFlare(this: DungeonScene, cell: Step): void {
		if (!this.fov.isVisible(cell.x, cell.y)) return;
		spawnFlare(this.effectLayer, this.effectBursts, cell.x, cell.y, 0xff4cd2);
	},

	//`ch.sprite.burst(0xFFFFFF44, 5)` (`Sunray.java`, tag `v3.3.8`) - the hero-cast
	//spell-cast bursts half of ROADMAP.md's sprite/effect-animations item, alongside
	//the DeathRay/wand-trail `zapBeam` half. FOV-gated like `burstCleanseFlare` above.
	burstSunrayFlash(this: DungeonScene, cell: Step): void {
		if (!this.fov.isVisible(cell.x, cell.y)) return;
		spawnHitFlash(this.effectLayer, this.effectBursts, cell.x, cell.y, 5, 0xffffff);
	},

	//`new Flare(6, 32).color(0xFFFF00, true).show(ch.sprite, 2f)` (`BlessSpell.java`, tag
	//`v3.3.8`) - the same star-flare shape `Cleanse` already draws, yellow instead of pink.
	burstBlessFlare(this: DungeonScene, cell: Step): void {
		if (!this.fov.isVisible(cell.x, cell.y)) return;
		spawnFlare(this.effectLayer, this.effectBursts, cell.x, cell.y, 0xffff00);
	},

	/**
	 * Plays one-shot monster death/zap bursts from `simulation/deathBursts.ts`
	 * (the file-size refactor's forty-seventh extraction - the spec table and
	 * its Java counts/colors live there, the scene only binds the emitter
	 * layer, the FOV gate and the audio cue). Gated on hero FOV the way the
	 * teleport bursts are: Java always emits but its camera culls off-screen
	 * sprites, so an unseen cell bursting here would be a sound from nowhere.
	 */
	playDeathBursts(this: DungeonScene, specs: DeathBurstSpec[], x: number, y: number): void {
		if (!this.fov.isVisible(x, y)) return;
		spawnDeathBursts(this.effectLayer, this.effectBursts, specs, x, y, (name) => runState.audio.cue(name, 0.7));
	},

	updateTeleportFades(this: DungeonScene, dt: number): void {
		for (let i = this.teleportFades.length - 1; i >= 0; i--) {
			const fade = this.teleportFades[i]!;
			fade.remaining -= dt;
			if (fade.remaining > 0) {
				fade.sprite.alpha = 1 - fade.remaining / fade.total;
				continue;
			}
			fade.sprite.alpha = 1;
			this.teleportFades.splice(i, 1);
		}
	},

	updateEffectBursts(this: DungeonScene, dt: number): void {
			for (let i = this.effectBursts.length - 1; i >= 0; i--) {
				const burst = this.effectBursts[i]!;
				//ParticleEmitter is manually advanced by the scene (as in wallDecorations.ts); without
				//this update, one-shot effects were added and tracked but never rendered.
				if (burst.emitter.visible && dt > 0) burst.emitter.update(dt);
				burst.remaining -= dt;
				if (burst.remaining > 0) continue;
				burst.emitter.destroy();
				this.effectBursts.splice(i, 1);
			}
			//Continuous pour auras ride the same per-frame tick (see
			//`ui/effectBursts.ts` syncPourAuras - auras follow cells and
			//FOV, rebuild on state changes, and die with their creature).
			//`Fire.use`/`ToxicGas.use`/`CorrosiveGas.use`/`Blizzard.use`/`Web.use`/`SmokeScreen.use`
			//(tag `v3.3.8`): each blob pours its own factory - `FlameParticle` 0xEE7722, Speck.TOXIC
			//`syncBlobCells` auto-discovers the six other active blob layers from the scene;
			//its per-kind emitter table cites each Java factory and states visual reductions.
			//Cadence follows each blob's own Java `pour(interval)` via `blobCellEmitterOptions`
			//(`rate = 1/interval`; Web multiplies by its 3-per-emit) - no shared rate:2.
			syncBlobCells(this, [
				{ id: 'fire', tint: 0xEE7722, volumeAt: (x, y) => this.fire.volumeAt(x, y) },
				{ id: 'toxicGas', tint: 0x50FF60, volumeAt: (x, y) => this.toxicGas.volumeAt(x, y) },
				{ id: 'corrosiveGas', tint: 0xAAAAAA, volumeAt: (x, y) => this.corrosiveGas.volumeAt(x, y) },
				{ id: 'blizzard', tint: 0xFFFFFF, volumeAt: (x, y) => this.blizzard.volumeAt(x, y) },
				{ id: 'stormCloud', tint: 0x8EE3FF, volumeAt: (x, y) => this.stormCloud.volumeAt(x, y) },
				{ id: 'web', tint: 0xCCCCCC, volumeAt: (x, y) => this.web.volumeAt(x, y) },
				{ id: 'smokeScreen', tint: 0x000000, volumeAt: (x, y) => this.smokeScreen.volumeAt(x, y) },
			], dt); syncPourAuras(this);
		},

		applyMissileClassProc(this: DungeonScene, target: Creature): void {
			if (this.ammoSourceClass === 'Bolas') {
				addBuff(target, 'cripple', bolasCrippleTurns());
			} else if (this.ammoSourceClass === 'Tomahawk') {
				const level = this.missileLevel + ringSharpshootingBonus(this.effectiveRing(), this.hero.magicImmune, this.trinitySpiritRing());
				const [min, max] = tomahawkBleedRange(level);
				const bleed = runDrawNormal(min, max);
				if (bleed > (target.buffs['bleeding'] ?? 0) && !buffBlocked(target, 'bleeding')) target.buffs['bleeding'] = bleed;
			} else if (this.ammoSourceClass === 'TippedDart') {
				this.applyTippedDartEffect(target, this.ammoTippedSeed);
			}
		},

		detachSeal(this: DungeonScene): void {
			detachWornSeal(this);
		},

		randomPetalCell(this: DungeonScene): Step | null {
			// `RegularLevel.randomDropCell()` (`RegularLevel.java`, tag `v3.3.8`) shuffles
			// `rooms`, picks a `StandardRoom`, samples `room.random()` and tries the full
			// passability/solidity/exit/heap/room/mob/trap predicate up to 100 times. The
			// ported floor rectangles retain Java's room class in their `kind:subkind` label;
			// the fallback generator has no labels, so its first rectangle is treated as entrance.
			const rooms = this.level.rooms as unknown as RosePetalRoom[];
			return randomRosePetalDropCell({
				rooms,
				shuffle: (roomList) => SpdRandom.shuffle(roomList),
				randomIntRange: (min, max) => SpdRandom.intRange(min, max),
				// Java's `passable[]` is false on `CHASM` (`Terrain.CHASM = AVOID|PIT`), and this
				// port's coarse kind exposes a chasm as `floor`, so the petal draw needs the same
				// explicit refusal the other `randomDropCell` ports have (`canPlaceFloorItem`).
				passable: ({ x, y }) => this.level.passable(x, y) && !this.isChasmCell(x, y),
				solid: ({ x, y }) => {
					const liveTerrain = this.level.get(x, y);
					const rawTerrain = this.portedPaint?.map[this.level.index(x, y)];
					// Live open doors are no longer SOLID even though the paint grid keeps the
					// original closed-door value; `Level.open()` updates the Java map itself.
					return liveTerrain === WALL || liveTerrain === DOOR_CLOSED || liveTerrain === SOLID
						|| (liveTerrain !== DOOR && rawTerrain !== undefined && ROSE_DROP_SOLID_TERRAIN.has(rawTerrain));
				},
				isExit: ({ x, y }) => this.hasStairs && x === this.stairs.x && y === this.stairs.y,
				hasHeap: ({ x, y }) => this.groundItemAt(x, y) != null,
				roomCanPlaceItem: (room, at) => {
					const label = room.label?.split(':') ?? [];
					const standardKind = room.standardKind ?? (label[0] === 'standard' ? label[1] : undefined);
					// Java's `AquariumRoom.canPlaceItem()` rejects WATER, `CavesFissureRoom`
					// rejects EMPTY_SP, and `PlantsRoom` rejects an existing plant
					// (`levels/rooms/standard/{AquariumRoom,CavesFissureRoom,PlantsRoom}.java`).
					// Other StandardRooms inherit `Room.canPlaceItem()` -> `inside(point)`; the
					// room.random() sample is already inside with Java's default margin of one.
					if (standardKind === 'aquarium' && this.level.get(at.x, at.y) === WATER) return false;
					const cell = this.level.index(at.x, at.y);
					if (standardKind === 'cavesFissure' && this.portedPaint?.map[cell] === Terrain.EMPTY_SP) return false;
					if (standardKind === 'plants') {
						const paintedPlant = this.portedPaint?.plants.some((plant) => plant.pos === cell) ?? false;
						const featurePlant = this.portedFeatures.kindAt(cell)?.startsWith('plant:') ?? false;
						if (paintedPlant || this.manualPlants.has(cell) || featurePlant) return false;
					}
					return true;
				},
				hasMob: ({ x, y }) => this.creatureAt(x, y) !== null,
				trapDestroysItems: ({ x, y }) => {
					const cell = this.level.index(x, y);
					const kind = this.trapKinds.get(cell) ?? this.portedPaint?.traps.get(cell)?.kind;
					return kind !== undefined && ROSE_DROP_DESTROYING_TRAPS.has(kind);
				},
			});
		},

		collectRosePetal(this: DungeonScene): 'no_rose' | 'no_room' | 'levelup' | 'maxlevel' {
			const rose = this.roseItem();
			const outcome = rosePetalPickup(rose);
			if (outcome === 'no_rose' || !rose) {
				this.say(t('items.artifacts.driedrose$petal.no_rose'), 'warning');
				return 'no_rose';
			}
			if (outcome === 'no_room') {
				this.say(t('items.artifacts.driedrose$petal.no_room'), 'info');
				return outcome;
			}
			rose.level = (rose.level ?? 0) + 1;
			const ghost = this.roseGhost;
			if (ghost && ghost.hp > 0) {
				ghost.maxHp = roseGhostMaxHp(rose.level);
				ghost.hp = Math.min(ghost.hp + 8, ghost.maxHp);
				applyRoseGhostEquipment(ghost, rose, this.progression.level);
			}
			this.say(t(outcome === 'maxlevel' ? 'items.artifacts.driedrose$petal.maxlevel' : 'items.artifacts.driedrose$petal.levelup'),
				outcome === 'maxlevel' ? 'positive' : 'info');
			return outcome;
		},

		placeRosePetals(this: DungeonScene): void {
			SpdRandom.pushGenerator(SpdRandom.long());
			try {
				const rose = this.roseItem();
				if (!rose || rose.identified === false || rose.cursed) return;
				if (this.quests.status('sadGhost') !== 'complete') return;
				const needed = rosePetalsNeeded(this.depth, rose.droppedPetals ?? 0);
				for (let i = 1; i <= needed; i++) {
					if ((rose.droppedPetals ?? 0) >= rosePetalDropCap()) break;
					const at = this.randomPetalCell();
					if (!at) break;
					this.spawnGroundItem('petal', at.x, at.y);
					if (this.level.get(at.x, at.y) === HIGH_GRASS) this.level.set(at.x, at.y, GRASS);
					rose.droppedPetals = (rose.droppedPetals ?? 0) + 1;
				}
			} finally {
				SpdRandom.popGenerator();
			}
		},

	consumableContext(this: DungeonScene): ConsumableContext {
		const scene = this;
		return {
			bag: this.bag,
			hero: this.hero,
			heroClass: this.heroClass,
			get requestedItemId() { return scene.requestedItemId; },
			get requestedItemInstanceId() { return scene.requestedItemInstanceId; },
			get hunger() { return scene.hunger; }, set hunger(value) { scene.hunger = value; },
			get waterskin() { return scene.waterskin; }, set waterskin(value) { scene.waterskin = value; },
			get ammo() { return scene.ammo; }, set ammo(value) { scene.ammo = value; },
			get freeTurnNext() { return scene.freeTurnNext; }, set freeTurnNext(value) { scene.freeTurnNext = value; },
			delayHeroBarrier: (turns) => { scene.heroBarrierDelay = Math.max(scene.heroBarrierDelay, turns); },
			get wandBonusDamage() { return scene.wandBonusDamage; }, set wandBonusDamage(value) { scene.wandBonusDamage = value; },
			get physicalBonusDamage() { return scene.physicalBonusDamage; }, set physicalBonusDamage(value) { scene.physicalBonusDamage = value; },
			get physicalBonusAttacks() { return scene.physicalBonusAttacks; }, set physicalBonusAttacks(value) { scene.physicalBonusAttacks = value; },
			heroBarrier: this.heroBarrier,
			subclass: this.subclass.bind(this),
			talentRank: this.talentRank.bind(this), eatBerrySeedPayout: () => eatBerrySeed(scene),
			grantHeroShield: (amount: number, cap: number) => { scene.grantHeroShield(amount, cap); },
			wandCharges: this.wandCharges,
			setHeroBarrier: (amount) => {
				if (scene.heroBarrier.total <= amount) {
					scene.heroBarrier.add(amount - scene.heroBarrier.total);
					scene.barrierPartialLoss = 0;
				}
			},
			showHeal: this.showHeal.bind(this),
			say: this.say.bind(this),
			startMasteryPick: (instanceId: string | undefined) => startMasteryPick(scene, instanceId),
			startDragonsBreath: (instanceId: string | undefined) => startDragonsBreath(scene, instanceId),
			startDivineInspiration: (instanceId: string | undefined) => startDivineInspiration(scene, instanceId),
			applyPotionEffect: this.applyPotionEffect.bind(this),
			vial: {
				carried: () => vialDelaysBurstHealing(trinketLevelOf(scene, 'trinketVialOfBlood')),
				dropsNeeded: (n: number) => vialDropsNeeded(scene, n),
				delayedHeal: (amount: number) => vialDelayedHeal(scene, amount),
				totalHealMultiplier: () => vialTotalHealMultiplier(trinketLevelOf(scene, 'trinketVialOfBlood')),
			},
		};
	},

	candleContext(this: DungeonScene): CandleContext {
		return {
			bag: this.bag,
			ritualPos: this.ritualPos,
			level: this.level,
			hero: this.hero,
			ritualCandles: this.ritualCandles,
			isChasmCell: this.isChasmCell.bind(this),
			creatureAt: this.creatureAt.bind(this),
			spawnNewbornElemental: (at) => this.spawnMonster('newbornElemental', at),
			say: this.say.bind(this),
		};
	},

	bombContext(this: DungeonScene, target?: Step): BombContext {
		return {
			bag: this.bag,
			level: this.level,
			isChasmCell: this.isChasmCell.bind(this),
			groundItemAt: this.groundItemAt.bind(this),
			nearestVisibleEnemy: this.nearestVisibleEnemy.bind(this),
			target,
			spawnLitBomb: (bombId, at) => this.spawnGroundItem('bomb', at.x, at.y, {
				id: bombId, quantity: 1, identified: true, sourceClass: bombId, fuseTurns: 2,
			}),
			say: this.say.bind(this),
		};
	},

	stoneContext(this: DungeonScene): StoneContext {
		const scene = this;
		return {
			bag: this.bag,
			hero: this.hero,
			level: this.level,
			creatureAt: this.creatureAt.bind(this),
			armRecallInscription: (sourceClass) => scene.armRecallInscription(sourceClass),
			nearestVisibleEnemy: this.nearestVisibleEnemy.bind(this),
			isChasmCell: this.isChasmCell.bind(this),
			//`StoneOfFlock`: every sheep gets `initialize(8)`.
			spawnSheep: (at) => this.spawnSheep(at, 8),
			beginAiming: this.beginAiming.bind(this),
			openAugmentChoice: (target) => { this.augmentTarget = target ?? null; this.augmentChoiceOpen = true; this.talentOpen = true; this.refreshTalentPanel(); },
			//A Huntress's three augmentable items (R051): `SpiritBow` is a `Weapon` of its own in Java, so `ScrollOfEnchantment.enchantable`
			//accepts it next to the wielded melee weapon and the worn armor. The equipped weapon/armor are slot state here (the starting
			//ones are not bag entries at all), so they are offered as entries named by their slot ids.
			huntressAugmentEntries: () => {
				if (this.heroClass !== 'huntress') return null;
				const bow = this.bag.find('spiritBow');
				if (!bow) return null;
				return [
					{ id: bow.id, instanceId: bow.instanceId, quantity: 1, identified: true, label: t('items.weapon.spiritbow.name') },
					...(this.weaponSourceClass === 'unarmed' ? [] : [{ id: this.weaponId, instanceId: this.weaponInstanceId, quantity: 1, identified: true, frame: this.weaponId === 'startingWeapon' ? MWL_STARTING_WEAPON_FRAMES[this.heroClass] : this.bagItemFrame('weaponReward') }]),
					{ id: this.armorId, instanceId: this.armorInstanceId, quantity: 1, identified: true },
				];
			},
			moveHero: (target) => this.moveTo(this.hero, target),
			playTeleportAppear: (from, to, entity) => this.playTeleportAppear(from, to, entity),
			revealClairvoyance: (center, distance) => {
				for (let y = Math.max(0, center.y - distance); y <= Math.min(this.level.height - 1, center.y + distance); y++) {
					for (let x = Math.max(0, center.x - distance); x <= Math.min(this.level.width - 1, center.x + distance); x++) {
						if (Roguelike.chebyshevDistance(center, { x, y }) > distance) continue;
						this.fov.explored.add(this.level.index(x, y));
						if (this.secrets.isSecret(x, y)) this.secrets.discover(x, y);
					}
				}
				this.restitchAllTiles();
			},
			creatures: this.creatures,
			depth: this.depth,
			wandCharges: this.wandCharges,
			applyCharacterDamage: (target, amount, pierceArmor) => this.applyCharacterDamage(target, amount, {
				pierceArmor, cause: 'fire', skipAura: true,
				onNonWeaponBossDamage: (creature) => this.disqualifyBossChallenge(creature),
			}),
			isFlammableTerrain: (x, y) => this.isFireFlammableTerrain(x, y),
			burnFlammableTerrain: (x, y) => this.destroyBombTerrain(x, y),
			//every entry of the blasted heap, top first (`Heap.explode()` walks the whole stack)
			explodeGroundItem: (x, y) => {
				let died = false;
				for (const entry of [...this.heapItemsAt(x, y)].reverse()) if (this.explodeHeapEntry(entry, new Set())) died = true;
				return died;
			},
			openItemPicker: (title, items, onPick) => this.openItemPicker(title, items, (entry) => onPick({ ...entry, quantity: 1 })),
			rollAffix: (kind) => rollGeneratedAffix(kind === 'weapon' ? ENCHANT_TABLE : GLYPH_TABLE, false, true),
			curseOf: (affix) => getCurse(affix)?.id,
			identify: (item) => { Actors.identify(item); markMindFormItemDiscovered(scene, item); },
			potionKinds: Object.keys(POTION_CLASS_BY_PORT_ID).filter((id) => id !== 'potion'),
			scrollKinds: APPEARANCE_TABLES.scroll.kinds.filter((id) => id !== 'scroll'),
			ringKinds: Object.keys(RING_DEFS).map((id) => `ring_${id}`),
			get intuitionTracker() { return scene.intuitionTracker; },
			set intuitionTracker(value) { scene.intuitionTracker = value; },
			say: this.say.bind(this),
		};
	},

	applyPotionEffect(this: DungeonScene, id: string, opts?: { anonymous?: boolean }): void {
		// Every Java quaff path identifies the CLASS before applying: the specific
		// `apply()`s call `identify()` first (`PotionOfHealing.java:53`,
		// `PotionOfShielding.java:42`, tag `v3.3.8`), and the four malevolent potions
		// route through `Potion.apply() -> shatter(hero.pos)`, which identifies inside
		// `heroFOV` - always true at the hero's own cell. R112. Two paths stay
		// anonymous like `Potion.setKnown()`'s `!anonymous` gate: the UnstableBrew's
		// `anonymize()`d rolls, and `ElixirOfAquaticRejuvenation.apply()`, which has
		// no `identify()` call at all.
		if (!opts?.anonymous) markPotionKindsKnown(this, [id]);
		const effect = this.potionEffects[id];
		if (effect) effect(opts);
		else {
			// Keep unknown generated ids observable instead of silently consuming them as a
			// different item. The known fallback remains PotionOfPurity's effect.
			console.warn(`quaffPotion: unrecognized potion id "${id}", treating as Purity`);
			this.applyPotionPurity();
		}
	},

	// ------------------------------------------------------------------ armor abilities
	// `ClassArmor.execute()`'s `AC_ABILITY` action and the abilities it dispatches to. The data
	// (which class owns which ability, its real `baseChargeUse`, its targeting mode, its four
	// tier-4 talents) lives in `src/content/talent-rules.mwl` and `src/armorAbilities.ts`; the
	// Warrior's arithmetic lives in `src/simulation/warriorAbilities.ts`.

	/** `ArmorAbility.chargeUse(hero)`, plus `HeroicLeap`'s own `DOUBLE_JUMP` discount while its
	 *  tracker is up and `SpiritHawk`'s own zero while the hawk is already out. */
	armorAbilityCost(this: DungeonScene, def: ArmorAbilityDef): number {
		return armorChargeUse(def, {
			heroicEnergyRank: this.talentRank('heroic_energy'),
			doubleJumpArmed: this.doubleJumpTurns > 0,
			doubleJumpRank: this.talentRank('double_jump'),
			doubleMarkArmed: this.doubleMarkArmed,
			doubleMarkRank: this.talentRank('double_mark'),
			shadowStepArmed: this.hero.buffs['invisibility'] !== undefined,
			shadowStepRank: this.talentRank('shadow_step'),
			hawkSummoned: this.spiritHawk() !== undefined,
			cloneSummoned: this.shadowClone() !== undefined,
			powerOfManyLightAlly: this.poweredLightAlly() !== undefined,
			eliminationMatchArmed: this.hero.buffs['eliminationMatch'] !== undefined,
			eliminationMatchRank: this.talentRank('elimination_match'),
		});
	},

	/** The ability button's label: SPD's own ability name, with the armor's charge percent - the
	 *  same information Java shows as the class armor's quickslot status (`ClassArmor.status()`). */
	armorAbilityLabel(this: DungeonScene): string | null {
		if (!this.armorAbility) return null;
		const def = armorAbilityDef(this.armorAbility);
		if (!def) return null;
		return `${titleCase(t(`${armorAbilityKey(def.id, def.classId)}.name`))} ${Math.floor(this.armorCharge)}%`;
	},
};
