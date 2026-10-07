import type { Roguelike } from 'mwg';
import type { Creature, GroundItem, BuffId } from '../combat';
import type { GroundItemKind, TrapKind } from '../dungeonConstants';
import type { AnyMonsterId } from '../monsters';

type DoorState = { doors: { cell: number; open: number; closed: number; locked?: string; isOpen: boolean }[] };
type SecretState = { revealed: [number, number][]; discovered: number[] };
type FireState = { width: number; height: number; volume: number[] };

/** JSON-only state which survives leaving a depth or saving the run. Render objects are rebuilt. */
export interface FloorState {
	terrain: number[];
	doors: DoorState;
	secrets: SecretState;
	trapKinds: [number, TrapKind][];
	/** Trap cells already triggered or claimed by ReclaimTrap; inactive traps remain visible. */
	spentTrapCells?: number[];
	/** `GatewayTrap.telePos` links: [trap cell, linked cell]. */
	gatewayTelePos?: [number, number][];
	secretDoorCells: number[];
	crystalDoorCells: number[];
	/** `SkeletonKey.KeyWall`: [cell, { turns left, terrain to restore }] for each temporary wall. */
	keyWalls?: [number, { turns: number; original: number }][];
	fire: FireState;
	plantGas?: FireState;
	ritualPos?: number;
	ritualCandles?: boolean[];
	plantFreeze?: FireState;
	/** `Regrowth` blob volume, including its live spreading front. */
	regrowth?: FireState;
	toxicGas?: FireState;
	/** `ToxicGasRoom.ToxicGasSeed`'s persistent vent sources: [cell, current volume]. */
	toxicGasVents?: [number, number][];
	paralyticGas?: FireState;
	/** `StenchGas` volume field, including the armor-curse source. */
	stenchGas?: FireState;
	/** `CorrosiveGas` volume field; its strongest source is saved separately on the scene. */
	corrosiveGas?: FireState;
	corrosiveGasStrength?: number;
	/** `ConfusionGas` volume field. */
	confusionGas?: FireState;
	/** `Web` volume field: Spinner webs decay 1/turn without diffusing. */
	web?: FireState;
	/** `Electricity` volume field: Shocking/Storm traps seed it over `WATER` cells. */
	electricity?: FireState;
	/** `SmokeScreen` volume field: smoke-bomb blasts seed it over the distance-2 flood. */
	smokeScreen?: FireState;
	/** `Inferno`/`Blizzard` volume fields: the matching brews seed them. */
	inferno?: FireState;
	blizzard?: FireState;
	stormCloud?: FireState;
	eternalFire?: FireState;
	sacrificialFire?: FireState;
	sacrificialFireCharge?: number;
	sacrificialFireCell?: number;
	sacrificialFirePrize?: GroundItem['item'];
	portedFeatures?: { cells: [number, string][] };
	/** `VaultFlameTraps` cooldowns and volumes (R058e), vault floor only. */
	vaultFlame?: import('./dungeon/vaultActors').VaultFlameState;
	groundItems: { seen?: boolean; kind: GroundItemKind; x: number; y: number; item?: GroundItem['item']; chest?: GroundItem['chest']; forSale?: boolean; missileLevel?: number; missileSet?: string; tippedSeed?: string; autoExplored?: boolean; tomb?: boolean; haunted?: boolean; hidden?: boolean }[];
	fallingRocks?: { cells: { x: number; y: number }[]; turns: number }[];
	cavesBossEnergyCells?: number[];
	manualPlants?: [number, string][];
	/** Huntress furrowed-grass cells awaiting their next trample. */
	furrowedGrass?: number[];
	creatures: SavedCreature[];
	schedulerNow: number;
	/** The complete queue snapshot. Optional for saves written before queue persistence existed. */
	scheduler?: Roguelike.SchedulerSnapshot;
}

export interface SavedCreature {
	kind: AnyMonsterId;
	/** Java `SummonElemental.InvisAlly` marker; only these Elementals are recalled by that spell. */
	summonedByElementalSpell?: boolean;
	x: number;
	y: number;
	hp: number;
	maxHp: number;
	accuracy: number;
	evasion: number;
	damage: [number, number];
	armor: [number, number];
	buffs: [BuffId, number][];
	sleeping?: boolean;
	champion?: 'blessed' | 'blazing' | 'giant' | 'growing' | 'antimagic' | 'projecting' | null;
	championPower?: number;
	pumped?: number;
	teleporting?: boolean;
	gooHealInc?: number;
	focusCooldown?: number;
	combo?: number;
	/** `CorpseDust.DustWraith.atkCount` (`atk_count`). */
	dustAtkCount?: number;
	moving?: number;
	arenaJumps?: number;
	tenguPhase?: 'cell' | 'paused' | 'arena';
	tenguFire?: { direction: number; beam: Roguelike.MultiTurnBeamSave };
	tenguAbilityCd?: number;
	tenguAbilityUses?: number;
	tenguLastAbility?: number;
	tenguShockers?: { x: number; y: number; ordinals: boolean; turns: number }[];
	yogPhase?: number;
	yogFistType?: 'burning' | 'soiled' | 'rotting' | 'rusted' | 'bright' | 'dark';
	elementalType?: 'fire' | 'frost' | 'shock' | 'chaos';
	shamanType?: 'red' | 'blue' | 'purple';
	yogSummonCd?: number;
	yogSummonIndex?: number;
	yogMinionDeck?: AnyMonsterId[];
	yogBeamCd?: number;
	/** `YogDzewa.targetedCells`: aim stores cells and the next turn fires the beams. */
	yogTargeted?: number[];
	yogFistDeck?: string[];
	yogChallengeDeck?: string[];
	/** `Bee.setPotInfo`, persisted like the rest of the per-mob state. */
	potPos?: { x: number; y: number };
	potHolderId?: string;
	/** `YogFist.rangedCooldown`, persisted as a float like Java's own bundle field. */
	fistZapCd?: number;
	kingPhase?: number;
	kingSummonsMade?: number;
	kingSummonCd?: number;
	kingAbilityCd?: number;
	kingLastAbility?: number;
	kingShield?: number;
	kingWaveCd?: number;
	/** `maxLvl = -2` summons (King's servants): no XP, no loot. */
	noExp?: boolean;
	/** P2-wave King servants carrying `KingDamager` (chip the P2 shield on death). */
	kingDamager?: boolean;
	deferredDamage?: number;
	deferredDamageDelay?: boolean;
	corrosionTurns?: number;
	corruptionBuild?: number;
	corrosionDamage?: number;
	kingReactionsState?: { active: string[]; spent: string[] };
	weaponLevel?: number;
	stolen?: string | null;
	stolenItem?: Creature['stolenItem'];
	ebonyMimic?: boolean;
	ebonyPrizes?: string;
	mimicToothExtra?: boolean;
	mimicLoot?: string;
	armbandStolen?: boolean;
	generation?: number;
	spawnCooldown?: number;
	seesHero?: boolean;
	fleeing?: boolean;
	patrolTarget?: { x: number; y: number };
	/** Java Mob.target while hunting: the last cell where the mob saw the hero. */
	lastSeen?: { x: number; y: number };
	/** Java's per-char `Swiftthistle.TimeBubble` turn counter. */
	timeBubbleTurns?: number;
	mimicRevealed?: boolean;
	hasteTurns?: number;
	hasteBaseSpeed?: number;
	skeletonIndex?: number;
	/** Blacksmith mine actors (`gnollMine.ts`/`crystalMine.ts`), so a mine revisit or load keeps them as they were. */
	gnollPartnerIndex?: number;
	gnollSpawnCell?: number;
	gnollAbilityCd?: number;
	gnollLastRockfall?: boolean;
	gnollThrowFrom?: number[];
	gnollThrowTo?: number;
	gnollWarnCells?: number[];
	geomancerHits?: number;
	geomancerSapperSpawns?: number[];
	rockArmor?: number;
	crystalTint?: number;
	guardianRecovering?: boolean;
	spireHits?: number;
	spireHp?: number;
	spireAbilityCd?: number;
	spireTargets?: number[][];
	firstSummon?: boolean;
	necroSummoning?: boolean;
	necroSummoningPos?: { x: number; y: number };
	/** `Wraith.level` (`Wraith.java`, tag `v3.3.8`), set by `adjustStats()` at spawn. */
	wraithLevel?: number;
	impShopkeeperGreeted?: boolean;
	nextTurn: number | null;
	isAlly?: boolean;
	allyKind?: 'mirror' | 'sheep' | 'ward' | 'earthGuardian' | 'lotus' | 'ghost' | 'ninjaLog' | 'spiritHawk' | 'lightAlly' | 'afterImage' | 'shadowClone' | 'prismatic';
	/** `DirectableAlly.storeInBundle()` (`v3.3.8`): the Rose ghost's defend cell/order state. */
	allyDefendCell?: { x: number; y: number };
	allyMovingToDefend?: boolean;
	/** `BeamingRay.BeamingRayBoost.object`: the boosted ally's target enemy id
	 * (null when the boost has no target, or the buff is down). */
	beamingRayTarget?: string | null;
	lightAllyClass?: 'warrior' | 'mage' | 'rogue' | 'huntress' | 'duelist';
	powerOfManyBarrier?: number;
	powerOfManyBarrierPartial?: number;
	/** Plain-`Barrier` spell-share pool on an ally (see `Creature.barrier`). */
	barrier?: number;
	barrierPartial?: number;
	/** The Cleric `Stasis` ally (`StasisBuff.stasisAlly`): saved with the floor the hero is on but not part of its level - restore re-stores it, or drops it when the hero's `StasisBuff` is gone. */
	inStasis?: boolean;
	prismaticFade?: number;
	sheepTurns?: number;
	wardTier?: number;
	wardWandLevel?: number;
	wardTotalZaps?: number;
	earthGuardianWandLevel?: number;
	earthGuardianDefense?: number;
	/** `SpiritHawk.HawkAlly.storeInBundle()`'s 	ime_remaining` and `dodges_used` (this port
	 *  counts dodges left rather than used, so the two are mirrored). */
	spiritHawkTime?: number;
	spiritHawkDodges?: number;
	hasRaged?: boolean;
	raged?: boolean;
	/** `Creature.rageShield` (the BruteRage/ArmoredRage `ShieldBuff` pool). */
	rageShield?: number;
	/** `Sungrass.Health`'s `level`/`partialHeal`/`pos` (`plants/Sungrass.java`, tag `v3.3.8`). */
	sungrassLevel?: number;
	sungrassPartial?: number;
	sungrassPos?: number;
	/** `Earthroot.Armor`'s `level`/`pos` (`plants/Earthroot.java`, tag `v3.3.8`). */
	earthrootArmorLevel?: number;
	earthrootArmorPos?: number;
	barkskinLevel?: number;
	barkskinInterval?: number;
	barkskinCooldown?: number;
	/** `ElixirOfAquaticRejuvenation.AquaHealing`'s `left` pool (tag `v3.3.8`). */
	aquaHealingLeft?: number;
	chainUsed?: boolean;
	ventCooldown?: number;
	webCooldown?: number;
	golemTeleCooldown?: number;
	golemSelfTeleCooldown?: number;
	beamCharged?: boolean;
	beamCooldown?: number;
	/** `Succubus`' bundled `blink_cd`. */
	blinkCooldown?: number;
	/** `RipperDemon`'s bundled `leap_pos`/`leap_cd`/`last_enemy_pos` (here as steps). */
	leapTarget?: { x: number; y: number } | null;
	leapCooldown?: number;
	leapLastEnemy?: { x: number; y: number };
	leapPrevEnemy?: { x: number; y: number };
	pylonActive?: boolean;
	pylonTargetNeighbor?: number;
	rangedCooldown?: number;
	newbornTarget?: { x: number; y: number } | null;
	armoredRageTicks?: number;
	stuckAmmo?: number;
	/** `VaultSentry`/`VaultLaser`/`VaultMob` state, see `vaultActors.ts`. */
	vault?: import('./dungeon/vaultActors').VaultActorState;
	/** `DivineIntervention.DivineShield` pool (see `Creature.divineShield`). */
	divineShield?: number;
	ratmogrifiedTurns?: number;
	ratmogrifiedPermanent?: boolean;
	/** `Combatant.ascensionBuffBlocked` (`RATFORCEMENTS` rats, Java's `AscensionBuffBlocker`). */
	ascensionBuffBlocked?: boolean;
	deathMarkTurns?: number;
	duelTakenDmg?: number;
	deathMarkInitialHp?: number;
	sentryWarmup?: number;
	/** `SentryRoom$Sentry.initialChargeDelay`, retained when a floor is saved before first sight. */
	sentryInitialWarmup?: number;
	dmAbilityTurns?: number;
	dmAbilityCd?: number;
	dmLastAbility?: number;
	dmSupercharged?: boolean;
	dmPylonsActivated?: number;
	dmBarrier?: number;
}
