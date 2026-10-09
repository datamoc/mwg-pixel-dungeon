import { GNOLL_MINE_KINDS } from './monsters/gnollMine';
import { CRYSTAL_MINE_KINDS } from './monsters/crystalMine';
import type { DungeonScene } from '../dungeonScene';
import { beginMonsterTurn } from './monsters/monsterSpeed';
import { weaponCombat } from '../../items/catalog';
import { recordEncounter } from '../../bestiary';
import { FogOfWar } from '../../ui/fogOfWar';
import { Actors, Random, Roguelike } from 'mwg';
import { cureHeroBuffs } from '../../items/potionEffects';
import { runMovement } from '../../adapters/movementSimulation';
import { simulationRandom } from '../../adapters/mwgRandom';
import { canDefaultPlaceSwap } from '../../simulation/vertigo';
import { runDrawChance, runDrawFloat, runDrawInt, runDrawNormal, runFallLanding, runPickElement, runVertigoStep } from '../../adapters/gameSimulation';
import { simulationRoguelike } from '../../adapters/mwgRoguelike';
import { takeSentryTurn as takeSentryTurnFlow } from '../../simulation/sentryTurn';
import { sourceInventoryItem } from '../../items/itemKinds';
import { ringElementsMultiplier } from '../../items/ringModifiers';
import { capitalize, has, t } from '../../i18n/index';
import { SPD_STATUS_COLOR } from '../../ui/spdTheme';
import { Terrain, type PaintLevel } from '../../spdLevelGen/paintLevel';
import { spawnEarthBurst, spawnTrapSpecks } from '../../ui/effectBursts';
import { tickCreatureBarrier } from '../../simulation/allyShields';
import { charInvisible, charParalysed, corrosionTick, oozeTickDamage } from '../../simulation/buffs';
import { burnCookCandidates } from '../../simulation/burnCook';
import { shadowCloneGlyphSpeed } from './hero/shadowCloneGlyphSpeed';
import { runState } from '../../runState';
import { isChallengeEnabled } from '../../challenges';
import { SPIRIT_HAWK_LIFESPAN, goForTheEyesEffect, spiritHawkSpeed, spiritHawkViewDistance } from '../../simulation/huntressAbilities';
import { PRISMATIC_FADE_TURNS, PRISMATIC_HATCH_RANGE, prismaticGuardMaxHp, prismaticSpawnCell } from '../../simulation/prismatic';
import { tickSungrassHealth } from '../../simulation/plantPools';
import { chasmJumpLatched, chasmStepNeedsConfirm, setChasmJumpLatched } from '../../simulation/chasmJump';
import { showConfirmWindow } from '../../ui/portWindows';
import { plantDropCandidates, plantDropCount } from '../../simulation/plantDrops';
import { runHeroPlantEffect, runMobPlantEffect, type HeroPlantContext, type MobPlantContext } from '../../simulation/plantTriggers';
import { disarmBubblePresses } from '../../simulation/teleport';
import { findEnemyAlly as findEnemyAllyFlow } from '../../simulation/targeting';
import { mobDetectionNoticed } from '../../simulation/mobNotice';
import { nearestFreeCell as nearestFreeCellFlow } from '../../simulation/wandering';
import { wardZapBursts } from '../../simulation/deathBursts';
import { addQuestScore, recordRun } from '../../rankings';
import { isClassArmorId } from '../../items/catalog';
import { getCurse } from '../../items/itemCurses';
import { Cat, randomUsingDefaults } from '../../items/generator';
import { MWL_WAND_WARD_RULES } from '../../mwlContent';
import { FLOOR, SOLID, TILE, WALL, WATER } from '../../dungeonConstants';
import { STARVING } from '../../simulation/hunger';
import { NEGATIVE_BUFFS, addBuff, bruteRageDrain, isTerrified, reigniteBuff, rollHit, setAscensionActive, setBleeding, tickBuffs, type BuffId, type Creature, type Step } from '../../combat';
import { tickBruteRage } from '../../simulation/allyShields';
import { Char, NEIGHBOURS8 } from '../../simulation/charState';
import { spawnBleedSplash } from './bloodBurst';
import { observeWornGear } from './passiveId';
import { BOSSES, IMMOVABLE_KINDS } from '../../monsters';
import { ignoresCrystalGuardianBeckon } from '../../simulation/crystalSpire';
import { beckonSwarmIntelligence } from './swarmIntelligence';
import { earthGuardianArmorRange } from '../../items/wands';
import { vialDelayedHeal } from './trinkets';
import { shadowCloneArmorSpeedMultiplier, shadowCloneGlyphLevel, shadowCloneObfuscationStealth } from '../../simulation/rogueAbilities';

/** `Mob.intelligentAlly` (tag `v3.3.8`) is set by `DirectableAlly` subclasses - the Dried
 * Rose's `GhostHero`, `HawkAlly`, `PowerOfMany.LightAlly`, `ShadowClone.ShadowAlly` - and by
 * `PrismaticImage`. Those allies skip `SLEEPING`/`WANDERING` mobs when choosing a target
 * (`Mob.chooseEnemy()`); every other summon (MirrorImage, AfterImage, Sheep, Ward, Lotus,
 * EarthGuardian) keeps the plain nearest-visible-hostile rule. */
const INTELLIGENT_ALLY_KINDS: ReadonlySet<string> = new Set(['ghost', 'spiritHawk', 'lightAlly', 'shadowClone', 'prismatic']);

/** DungeonScene methods, moved verbatim from `dungeonScene.ts` (group `actorTurnsHazards`). Each takes the scene as `this`;
 * `dungeonScene.ts` merges them back onto the class prototype. */
export const actorTurnsHazardsMethods = {
	/**
	 * `Corrosion.act()` (tag `v3.3.8`) deals its current damage, then raises that damage by
	 * one until the depth cap and finally by 0.5, while consuming one of its two actor turns.
	 * The port stores those two values on the creature because its ordinary buff map has only
	 * one numeric slot per status. Java's source-class immunity and dedicated death badge are
	 * not represented by this shared corrosion state.
	 */
	tickCorrosion(this: DungeonScene, target: Creature): boolean {
		const turns = target.corrosionTurns ?? 0;
		const fromWand = target.corrosionSource === 'wand';
		if (turns <= 0 || target.hp <= 0) {
			delete target.corrosionTurns;
			delete target.corrosionDamage;
			delete target.corrosionSource;
			return target.hp > 0;
		}
		//`Corrosion` is in `RingOfElements`' RESISTS set (`Char.resist()`, tag `v3.3.8`), so the
		//hero's tick scales by the ring before Barrier absorption, like the burning/poison ticks.
		const rawCorrosion = Math.max(1, Math.floor(target.corrosionDamage ?? 1));
		//`Corrosion.act()` deals its tick through `Char.damage()`, so a rotting fist halves
		//it first (the ACIDIC property resists Corrosion) and converts the rest to Bleeding
		//(`RottingFist.damage()`), losing no HP to the tick itself.
		if (!Char.isHero(target) && target.kind === 'yogFist' && target.yogFistType === 'rotting') {
			setBleeding(target, Math.round(rawCorrosion * 0.5 * 0.6));
		}
		//`Char.Property.ACIDIC` (`Char.java`, tag `v3.3.8`) resists the Corrosion
		//damage class: `Char.damage()` applies `Math.round(dmg * 0.5)` for a
		//resisted class, so odd ticks round up (3 -> 2), not down. Goo,
		//CausticSlime and the acidic mob take that half; the rotting fist
		//converts instead (handled just above); the Ooze-buff half of ACIDIC
		//already lives in the immunity table. Found by the 41st matrix.
		const acidic = !Char.isHero(target) && (target.kind === 'goo' || target.kind === 'causticSlime' || target.kind === 'acidic');
		let damage = Char.isHero(target)
			? Math.floor(rawCorrosion * ringElementsMultiplier(this.effectiveRing(), this.hero.magicImmune, this.trinitySpiritRing()))
			: target.kind === 'yogFist' && target.yogFistType === 'rotting' ? 0
			: acidic ? Math.round(rawCorrosion / 2) : rawCorrosion;
		//`Corrosion.act()` calls `Char.damage()` (tag `v3.3.8`). Its source-class
		//resistance is resolved above; route the resulting armor-piercing tick through
		//the shared boundary for Doom, shields, target curves and death hooks.
		this.applyCharacterDamage(target, damage, {
			pierceArmor: true, cause: 'poison', skipAura: true, deferKill: true,
		});
		target.corrosionDamage = corrosionTick(target.corrosionDamage ?? 1, this.depth).next;
		target.corrosionTurns = turns - 1;
		if (target.corrosionTurns <= 0) {
			delete target.corrosionTurns;
			delete target.corrosionDamage;
			delete target.corrosionSource;
		}
		if (target.hp <= 0) {
			//`Corrosion.onDeath()`: a hero killed by corrosion from their own Wand of Corrosion books DEATH_FROM_FRIENDLY_MAGIC.
			this.kill(target, Char.isHero(target) && fromWand ? 'friendlyMagic' : 'poison');
			return false;
		}
		return true;
	},

	/**
	 * `Burning.act()`'s item burn (tag `v3.3.8`): the cook gate and the burnable scan live in
	 * the shared `simulation/burnCook.ts` rules (`burnCookGate`/`burnCookCandidates` - Java
	 * burns only non-unique Scrolls, MysteryMeat and FrozenCarpaccio, and `ScrollOfUpgrade`
	 * is the one unique scroll, so the port excludes its `scrollUpgrade` id; no FrozenCarpaccio
	 * payload exists here) and cook meat into one ChargrilledMeat. The bag mutations and the
	 * log line stay scene-side.
	 */
	burnHeroInventoryItem(this: DungeonScene): void {
		const candidates = burnCookCandidates(this.bag.items);
		if (candidates.length === 0) return;
		const item = runPickElement(candidates, simulationRandom);
		if (!item) return;
		this.bag.remove(item.id, 1, item.instanceId);
		if (item.id === 'meat') {
			this.bag.add({ id: 'chargrilledMeat', quantity: 1, stackable: true, identified: true });
		}
		this.say(t('actors.buffs.burning.burnsup', { 0: this.itemDisplayName(item.id, item.identified ?? true, item.instanceId) }), 'warning');
	},

	/**
	 * Java's `Hero.ready()` after an interaction that spends no time: a free
	 * handled outcome of a bump (`takeHeroTurn`'s interact dispatch - Ally Warp,
	 * ShadowAlly's swap, a refused default swap, Sheep). The action dispatch's
	 * `beginTurn` already cleared `awaitingInput`, and no `spendHeroTurn` runs on
	 * these paths, so nothing else would re-arm it - without this the hero waits
	 * on input that never arrives. Marks the step handled too, so the move adapter
	 * neither attack-charges nor lets the action dispatch blanket-charge it, and
	 * re-runs the two follow-ups `coreSpawnTiles`' `awaitHeroInput` twin does
	 * (refresh, queued travel).
	 */
	finishFreeHeroAction(this: DungeonScene): void {
		this.actionSpentTurn = true;
		this.awaitingInput = true;
		this.refresh();
		if (this.travelTarget) this.stepTravel();
	},

	takeHeroTurn(this: DungeonScene, move: Step): void {
		//Weapon.Projecting.reachFactor() (Weapon.java, tag 4.0.0-beta): a projecting
		//weapon reaches its normal melee range plus round(Arcana). The port's input
		//is a direction rather than Java's free cell selector, so scan that direction
		//for the first occupant and attack it when it lies within the real reach.
		//Walls and doors stop the scan, preserving ordinary bump movement otherwise.
		//The reach is the weapon class's own `RCH` (spear/glaive 2, whip 3, `weaponCombatRules`) plus Projecting's
		//`round(multiplier)`; before, only Projecting lengthened it and a spear reached one cell like a dagger.
		const weaponReach = weaponCombat(this.weaponMeleeKey(), this.weaponTier, 0).reach;
		const reach = weaponReach + (this.weaponAffix === 'projecting' ? Math.round(this.genericProcMultiplier()) : 0);
		if (reach > 1) {
			for (let distance = 2; distance <= reach; distance++) {
				const at = { x: this.hero.x + move.x * distance, y: this.hero.y + move.y * distance };
				if (!this.level.inside(at.x, at.y)) break;
				const occupant = this.creatureAt(at.x, at.y);
				if (occupant) {
					if (!Char.isNPC(occupant) && !Char.isAlly(occupant) && occupant.hp > 0) this.attack(this.hero, occupant);
					return;
				}
				if (!this.level.passable(at.x, at.y) || this.doors.isDoor(at.x, at.y)) break;
			}
		}
		let occupant: Creature | null = null;
		const plan = runMovement({ x: this.hero.x, y: this.hero.y }, move, {
			occupantAt: (target) => {
				occupant = this.creatureAt(target.x, target.y);
				return occupant ? (Char.isNPC(occupant) || Char.isAlly(occupant) ? 'npc' : 'enemy') : null;
			},
			closedDoorAt: (target) => this.doors.isDoor(target.x, target.y) && !this.doors.isOpen(target.x, target.y)
				&& !this.secrets.isSecret(target.x, target.y),
			lockedExitAt: (target) => (this.portedPaint?.map[this.level.index(target.x, target.y)] ?? -1) === Terrain.LOCKED_EXIT,
			isRooted: () => !!this.hero.buffs['roots'],
			passable: (target) => this.canStepOnto(target.x, target.y)
				&& this.eternalFire.volumeAt(target.x, target.y) < 1,
		});
		if (plan.kind === 'wait') {
			if (this.talentRank('patient_strike') > 0) this.patientStrikeReady = true;
			if (this.talentRank('hold_fast') > 0) { this.holdFastX = this.hero.x; this.holdFastY = this.hero.y; }
			this.say(t('port.log.wait'));
			return;
		}
		let { target } = plan;
		// Interaction plans only arise from the synchronous occupant query above.
		if (plan.kind === 'interact') {
			// Allies occupy a cell like a friendly NPC; interactWithNPC intentionally has no
			// branch for them, so bumping one cannot turn into friendly fire. The two
			// run first: PERFECT_COPY's ShadowAlly place-swap (`tryShadowCloneSwap`, Java
			// `ShadowAlly.interact`) and ALLY_WARP (`tryAllyWarp`). Java runs ALLY_WARP
			// *before* Char.interact's restricted-movement (Vertigo/paralysis/rooted) check
			// - so neither is Vertigo-gated here. The default Char.interact place-swap
			// (non-ALLY_WARP / non-PERFECT_COPY allies, with that Vertigo refusal at
			// Char.java 284-288) uses the normal restriction gates after those overrides.
			if (Char.isAlly(occupant!) && !Char.isNPC(occupant!) && this.tryShadowCloneSwap(occupant!)) {
				this.finishFreeHeroAction();
				return;
			}
			if (Char.isAlly(occupant!) && !Char.isNPC(occupant!) && this.tryAllyWarp(occupant!)) {
				this.finishFreeHeroAction();
				return;
			}
			if (Char.isAlly(occupant!) && !Char.isNPC(occupant!)) {
				//Sheep overrides Char.interact() with its neutral speech action, so it does
				//not use the inherited place-swap. Its baa lines and flat `spendAndNext(1f)`
				//(Sheep.interact) stay unported - coreSpawnTiles' standing no-seam note - so
				//a sheep bump is a free handled no-op.
				if (occupant!.allyKind !== 'sheep') {
					this.tryDefaultAllyPlaceSwap(occupant!);
				}
				//Java's interact tail owns this bump's time: a successful default swap
				//spends `1/c.speed()` on the hero inside `tryDefaultAllyPlaceSwap`
				//(Char.java 298-306), which sets `actionSpentTurn` and lets
				//`awaitHeroInput` re-arm input after the world ticks. Every other
				//outcome - a refused default swap, Sheep, and the two overrides above -
				//is free in Java too (`actInteract` calls `ready()` first and interact
				//returns with no spend when it refuses or warps - Char.java 247-288), so
				//`finishFreeHeroAction` both marks the step handled (the move adapter
				//must not blanket- or attack-charge it) and readies the hero itself,
				//since no spend will.
				if (!this.actionSpentTurn) this.finishFreeHeroAction();
				return;
			}
			this.interactWithNPC(occupant!);
		}
		//`GnollGeomancer.heroShouldInteract()`: an armoured geomancer is struck with the pickaxe instead.
		else if (plan.kind === 'attack' && this.tryPickaxeGeomancer(occupant!)) return;
		//`CrystalSpire.interact()`: the NEUTRAL spire is only ever struck with the pickaxe.
		else if (plan.kind === 'attack' && this.tryPickaxeSpire(occupant!)) return;
		else if (plan.kind === 'attack') this.attack(this.hero, occupant!);
		else if (plan.kind === 'door') this.bumpDoor(target.x, target.y);
		else if (plan.kind === 'lockedExit') this.bumpLockedExit(target.x, target.y);
		//`Hero.actTransition()` 1385 (tag `v3.3.8`): a rooted stair attempt shakes
		//(`1, 1f`) like the rooted move does (`getCloser` 1771, covered by `moveTo`).
		//The movement planner refuses before this dispatch, so this branch is the
		//transition half.
		else if (plan.kind === 'rooted') { this.shakeScreen(1, 1); this.say(t('actors.buffs.roots.heromsg'), 'negative'); }
		else if (plan.kind === 'move') {
			//`Char.move()` under Vertigo: the step re-rolls to a random neighbour (or goes nowhere - the hero
			//then stays put and the turn is still spent, as Java's `spendAndNext` after `move()` does).
			if (this.hero.buffs['vertigo'] !== undefined) {
				const drunk = runVertigoStep({ x: this.hero.x, y: this.hero.y }, target, runDrawInt(0, 8), {
					passable: (cell) => this.level.inside(cell.x, cell.y) && this.canStepOnto(cell.x, cell.y),
					occupied: (cell) => this.creatureAt(cell.x, cell.y) !== null,
				});
				target = drunk ?? { x: this.hero.x, y: this.hero.y };
			}
			//`Chasm.heroJump()` (`Chasm.java` 60, tag `v3.3.8`): a voluntary step onto a
			//chasm cell pauses for the yes/no window unless the hero is flying or already
			//confirmed. `confirmChasmJump` re-enters `takeHeroTurn` on "yes", so the latch
			//lets the same dispatch through the second time.
			if (chasmStepNeedsConfirm(this.isChasmCell(target.x, target.y), !!this.hero.buffs['levitation'], chasmJumpLatched(this))) {
				this.confirmChasmJump(move);
				return;
			}
			const from = { x: this.hero.x, y: this.hero.y };
 			this.moveTo(this.hero, target);
 			this.leaveDoor(from.x, from.y, this.hero);
 			if (this.sungrassPos >= 0 && this.level.index(target.x, target.y) !== this.sungrassPos) {
 				this.sungrassHealing = 0;
 				this.sungrassPartial = 0;
 				this.sungrassPos = -1;
 			}
			this.trampleHighGrass(target.x, target.y);
			const targetCell = this.level.index(target.x, target.y);
			const delayedFeature = this.portedFeatures.kindAt(targetCell)?.startsWith('plant:') ?? false;
			const delayedTrap = this.trapKinds.has(targetCell);
			if (this.timeBubbleTurns > 0 && (delayedFeature || delayedTrap)) {
				this.timeBubblePresses.add(targetCell);
				//`Level.pressCell()` (tag `v3.3.8`): deferring a plant press under the bubble
				//plays TRAMPLE at volume 1. The pitch wobble (0.96-1.05) rides Math.random so
				//cosmetic audio stays out of the seeded sim stream (the music precedent).
				if (delayedFeature) runState.audio.cue('trample', 1, 0.96 + Math.random() * 0.09);
			} else this.portedFeatures.interact(targetCell, this);
			this.pickupGroundItemAt(target.x, target.y);
			this.checkCavesBossPylonGate();
			this.checkCityBossSeal();
			this.checkImpShopkeeperGreeting();
			this.checkHallsBossSeal();
			this.checkTenguFightStart();
			this.checkTenguArenaRetreat();
			if (!(this.timeBubbleTurns > 0 && delayedTrap)) this.triggerTrapAt(target.x, target.y);
			if (this.fallThroughChasm(target.x, target.y)) return;
			//`Hero.java` 1856-1858 (tag v3.3.8): a completed step credits Freerunner
			//Momentum (`Buff.affect(Momentum.class).gainStack()`). The gate reads the hero's
			//actual post-move position, so a step that did not move it (in-place trample,
			//blocked cell) earns nothing, and a chasm fall returned just above.
			if (this.hero.x !== from.x || this.hero.y !== from.y) this.momentumGainStack();
			if (this.miningBranchActive && this.miningBranchEntrance
				&& target.x === this.miningBranchEntrance.x && target.y === this.miningBranchEntrance.y) {
				this.tryLeaveMiningBranch();
			} else if (!this.inBranch && this.portedBranchExitCells.has(this.level.index(target.x, target.y))) {
				this.tryEnterMiningBranch({ x: target.x, y: target.y });
			}
			if (this.hasStairs && target.x === this.stairs.x && target.y === this.stairs.y) {
				this.depth++;
				this.deepestDepth = Math.max(this.deepestDepth, this.depth);
				this.say(this.depth in BOSSES ? t('port.log.descendboss') : t('scenes.gamescene.descend', { 0: this.depth }), 'warning');
				this.justDescended = true;
				//`Level.beforeTransition()`: delayed TimeBubble presses disarm on the old floor.
				this.disarmTimeBubblePresses();
				this.enterLevel();
			} else if (this.bag.find('amulet') && this.entranceCell
				&& target.x === this.entranceCell.x && target.y === this.entranceCell.y) {
				this.tryAscendStairs();
			}
			//`Hero.actMove()` calls `search(false)` after a successful move (Hero.java, tag
			//`v3.3.8`); a stair transition builds a new floor instead and must not scan the old one.
			if (!this.justDescended) this.searchForSecrets(false);
		} else if (plan.kind === 'wall' && this.canMineCavesWall() && this.mineMiningWall(target.x, target.y)) {
			// Pickaxe mining spends its turn inside mineMiningWall(); the movement adapter must not spend it twice.
		} else {
			this.say(t('port.log.wall'), 'negative');
		}
	},

	/**
	 * Walking back onto the tile the hero arrived on this floor, carrying the Amulet -
	 * `LevelTransition.Type.REGULAR_ENTRANCE` (every level) and `.SURFACE` (depth 1 only),
	 * both handled through `Level.activateTransition` in real Java. Three cases, matching
	 * three different source methods there:
	 *
	 * - Depth 26, buff not yet granted: `HallsBossLevel.activateTransition` - a yes/no
	 *   confirmation (`Amulet.ascent_title`/`ascent_desc`, real generated strings) before the
	 *   climb actually starts. "No" leaves the hero on depth 26, free to keep fighting Yog's
	 *   remains or grab more loot. "Yes" grants `AscensionChallenge` (`Buff.affect` in Java;
	 *   here `ascensionChallengeActive = true` + `setAscensionActive`, see the field comment)
	 *   and Java's `Statistics.highestAscent = 25`; this port tracks that stat through floor
	 *   transitions, saves, and completed-run rankings.
	 * - Depth 1: `SewerLevel.activateTransition`'s `SURFACE` branch - the real win.
	 *   `Badges.validateHappyEnd()` is ported in `showVictoryPanel` (2026-09-25):
	 *   `happy_end` unconditionally, `pacifist_ascent` while the ascent is active with
	 *   unlowered stacks, `happy_end_remains` gated on remains ids (none modeled yet, so
	 *   unfillable); the run-completion path itself (`recordRun`/`gameOver`) is real.
	 * - Every other depth: an ordinary step up, `Dungeon.switchLevel` one floor shallower, plus
	 *   the real `AscensionChallenge.onLevelSwitch`/`act()` escalation - +2 stacks per floor
	 *   (`beginAscendOneFloor`), -1 (-0.5 Ghoul/RipperDemon) per boosted kill
	 *   (`deathSaveRefresh.ts`'s `ASCENSION_MOD` gate), and direct hero damage at 8+ stacks
	 *   (`turnLoopAiming.ts`'s `applyBuffDamage`). `Statistics.highestAscent` is updated here
	 *   and recorded in run summaries; the DemonSpawner sub-20 cooldown carve-out is
	 *   ported (`tickDemonSpawner` caps above-20 to 20 while the challenge runs, 2026-09-25). The
	 *   beckon (>=2 stacks: distant enemies pulled onto the hero's trail) and haste (>=4:
	 *   idle enemies move at 2x through the scheduler cost) effects are ported too
	 *   (`beckonAscensionEnemies`/`pendingMonsterTurnCost`, 2026-09-25); the hero-speed cap
	 *   (>=6: halved, capped at 1x) is applied by `spendHeroTurn()` in `turnLoopAiming.ts`.
	 *   The per-mob `ASCENSION_MOD` combat multiplier (the largest single
	 *   combat-facing effect) is unaffected and stays live for the whole climb regardless.
	 *   `PORT_COVERAGE.md`: "Post-victory ascent".
	 */
	tryAscendStairs(this: DungeonScene): void {
		if (this.depth === 26 && !this.ascensionChallengeActive) {
			showConfirmWindow(
				this.gameWindows,
				t('items.amulet.ascent_title'),
				t('items.amulet.ascent_desc'),
				t('items.amulet.ascent_yes'),
				t('items.amulet.ascent_no'),
				() => {
					this.ascensionChallengeActive = true;
					//`HallsBossLevel.activateTransition()` initializes `Statistics.highestAscent` to 25 when the ascent begins (v3.3.8).
					this.highestAscent = 25;
					setAscensionActive(true);
					this.beginAscendOneFloor();
				},
			);
			return;
		}
		this.beginAscendOneFloor();
	},

	/** The actual one-floor climb, shared by the depth-26 confirmation's "yes" and every later floor. */
	beginAscendOneFloor(this: DungeonScene): void {
		if (this.depth <= 1) {
			//`SewerLevel.activateTransition`'s `SURFACE` branch, `Statistics.ascended = true` +
			//`Dungeon.win(Amulet.class)` - the real victory condition this port did not model at
			//all before now (`PORT_COVERAGE.md`, "does not model the ascent").
			this.say(t('scenes.amuletscene.exit'), 'positive');
			this.awaitingInput = false;
			this.gameOver = true;
			recordRun({ result: 'won', depth: this.depth, level: this.progression.level, gold: this.heroStats.base('gold'), highestAscent: this.highestAscent }, this.runScoreInput(true, true));
			this.showVictoryPanel();
			this.justDescended = true;
			return;
		}
		this.depth--;
		//`AscensionChallenge.onLevelSwitch()` lowers highestAscent only after reaching a new shallower floor (v3.3.8).
		if (this.ascensionChallengeActive && this.highestAscent > 0) this.highestAscent = Math.min(this.highestAscent, this.depth);
		//`AscensionChallenge.onLevelSwitch()` (tag `v3.3.8`): every non-boss floor climbed adds 2
		//stacks (the boss-floor branch instead satiates hunger and heals - not reachable here,
		//since depth 26 is a one-time confirmation the hero has already passed by the time this
		//runs). `Statistics.highestAscent` decay still isn't ported (`PORT_COVERAGE.md`:
		//"Post-victory ascent") - no Rankings screen reads the stat; the sub-20 `DemonSpawner`
		//cooldown carve-out is ported instead (`tickDemonSpawner` caps above-20 while the
		//challenge runs).
		this.ascensionStacks += 2;
		//`AscensionChallenge.saySwitch()`'s narrative ladder (tag `v3.3.8`): depth 1 always shows
		//"almost there" regardless of stacks; every other floor picks the highest threshold the
		//current stack count clears (damage >= slow >= haste >= beckon), falling back to the
		//ordinary descend line below 2 stacks. Java's separate "weaken_info"/"weaken_info_no_kills"
		//hint lines (shown *in addition to* the ladder line above 4/8 stacks while no kill has
		//lowered them yet) are folded into the ladder line's own text rather than added as a
		//second chat line, since this port's `say()` is one line per turn.
		this.say(
			this.depth === 1 ? t('actors.buffs.ascensionchallenge.almost')
				: this.ascensionStacks >= 8 ? t('actors.buffs.ascensionchallenge.damage')
				: this.ascensionStacks >= 6 ? t('actors.buffs.ascensionchallenge.slow')
				: this.ascensionStacks >= 4 ? t('actors.buffs.ascensionchallenge.haste')
				: this.ascensionStacks >= 2 ? t('actors.buffs.ascensionchallenge.beckon')
				: t('scenes.gamescene.descend', { 0: this.depth }),
			'warning',
		);
		this.justDescended = true;
		this.disarmTimeBubblePresses();
		this.enterLevel();
	},

	/**
	 * `AscensionChallenge.beckonEnemies()` (tag `v3.3.8`): at 2+ stacks, every enemy mob
	 * farther than 8 cells from the hero is beckoned to the hero's cell. Java's
	 * `Mob.beckon()` wakes, retargets unconditionally, and drops non-hunting/non-fleeing
	 * mobs back to wandering; this port's stand-ins are `lastSeen` (the hunt-trail
	 * `takeMonsterTurn` paths toward while `!fleeing`), `sleeping = false` and
	 * `seesHero = true` (the same pair ScrollOfRage's and swarm-intelligence's beckons
	 * use). Fleeing mobs keep their state and only gain the trail, like Java. The
	 * sleeping-CrystalGuardian refusal rides the shared `ignoresCrystalGuardianBeckon`
	 * gate. Java's `Level.distance` is Chebyshev (`Math.max(|dx|, |dy|)`), exactly this
	 * port's `chebyshevDistance` - no metric divergence. Called once per hero action
	 * from `spendHeroTurn` (the buff's own actor tick, collapsed to the hero pass like
	 * the rest of the challenge's per-turn effects); the pull itself is silent, matching
	 * the rage/swarm precedents rather than the wake yell.
	 */
	beckonAscensionEnemies(this: DungeonScene): void {
		if (!this.ascensionChallengeActive || this.ascensionStacks < 2 || this.hero.hp <= 0) return;
		for (const mob of this.creatures) {
			if (!Char.isMob(mob)) continue;
			if (Roguelike.chebyshevDistance(mob, this.hero) <= 8) continue;
			if (ignoresCrystalGuardianBeckon(mob.kind, mob.sleeping === true)) continue;
			mob.lastSeen = { x: this.hero.x, y: this.hero.y };
			if (mob.fleeing) continue;
			mob.sleeping = false;
			mob.seesHero = true;
		}
	},


	/** Consumes a generated Java well once, applying the two WellWater hero effects. */
	usePortedWellAtCell(this: DungeonScene, cell: number): void {
		this.usePortedWellAt(cell % this.level.width, Math.floor(cell / this.level.width));
	},

	usePortedWellAt(this: DungeonScene, x: number, y: number): void {
		const cell = this.level.index(x, y);
		const kind = this.portedWellWater.get(cell);
		if (!kind || this.portedPaint?.map[cell] !== Terrain.WELL) return;
		if (kind === 'awareness' || kind === 'waterOfAwareness') {
			//WaterOfAwareness.affectHero(): `hero.belongings.observe()` - real Java identifies the
			//worn weapon/armor/artifact/ring (or marks it ready under the Shard) and marks every
			//equipable/wand item still sitting in the backpack cursed-known, without fully
			//identifying it. The worn half runs through `observeWornGear` (it matters under the
			//Shard, where worn gear is genuinely still unidentified; without it the port already
			//treats equipped gear as identified, a pre-existing simplification). The previous
			//`for (item of bag) Actors.identify(item)` was a real overreach with no Java basis at
			//all - Java's per-item full identify only happens via the separate `affectItem()` path,
			//triggered by the water blob spreading onto a *ground* item heap over time, which this
			//port's one-shot touch-the-well interaction doesn't model. Also grants the `awareness` buff.
			for (const item of this.bag.items) {
				if (item.id === 'clothArmor' || item.id === 'armor' || item.id === 'armorReward' || isClassArmorId(item.id)
					|| item.id === 'weaponReward' || item.id === 'wand' || item.id.startsWith('ring_')) {
					(item as typeof item & { cursedKnown?: boolean }).cursedKnown = true;
				}
			}
			observeWornGear(this);
			addBuff(this.hero, 'awareness');
			for (let yy = 0; yy < this.level.height; yy++) for (let xx = 0; xx < this.level.width; xx++) {
				if (this.secrets.isSecret(xx, yy)) this.secrets.discover(xx, yy);
			}
			this.say(t('port.log.wellreveals'), 'positive');
		} else {
 			//`WaterOfHealth.affectHero()`: with a Vial of Blood carried the full heal becomes a capped heal-over-time
 			//(`Healing.setHeal(HT, 0, maxHealPerTurn)` + `applyVialEffect()`) instead of `hero.HP = hero.HT`.
 			const delayed = vialDelayedHeal(this, this.hero.maxHp);
 			const healed = delayed ? 0 : this.hero.maxHp - this.hero.hp;
 			if (!delayed) this.hero.hp = this.hero.maxHp;
 			//`WaterOfHealth.affectHero()` runs `PotionOfHealing.cure(hero)` first - the shared
 			//helper, which is also what fixed the two old deviations here (clearing Burning,
 			//which Java never cures, and clearing Roots, which `cure()` never detaches).
 			this.cureHeroBuffs();
			//Belongings.uncurseEquipped(): clears a known curse from the equipped weapon/armor/ring,
			//the same three-slot clear ScrollOfRemoveCurse's branch above already uses.
			if (getCurse(this.weaponAffix ?? '')) this.weaponAffix = null;
			if (getCurse(this.armorGlyph ?? '')) this.armorGlyph = null;
			if (this.equippedRing?.cursed) this.equippedRing.cursed = false;
			if (this.equippedRing2?.cursed) this.equippedRing2.cursed = false;
			//`WaterOfHealth.affectHero()` (`actors/blobs/WaterOfHealth.java`, tag `v3.3.8`)
			//satiates via `buff(Hunger).satisfy(STARVING)` - hunger minus 450 floored at
			//zero. What stood here forced hunger UP to 300 (HUNGRY), so a satiated hero
			//drinking the well woke up hungry.
			this.hunger = Math.max(0, this.hunger - STARVING);
			//`WaterOfHealth.affectHero()`'s own presentation - found missing from a live player
			//report ("no red crosses"): Java plays `hero.sprite.showStatusWithIcon(POSITIVE, HT,
			//HEALING)` (the floating heal amount) and `emitter().start(Speck.factory(HEALING),
			//0.4f, 4)` (a burst of red-cross specks) on top of it. This port has no sprite
			//particle-emitter layer at all (see `PORT_COVERAGE.md`), so the burst becomes one red
			//`+` floater beside the usual green amount - a stated substitution, not a missing
			//effect, following the same "text stands in for an icon" precedent as the busy pip.
			if (healed > 0) this.showHeal(this.hero, healed);
			this.showStatus(this.hero, '+', SPD_STATUS_COLOR.negative);
			this.say(t('port.log.wellheals'), 'positive');
		}
		this.portedWellWater.delete(cell);
		const plantIndex = this.portedPaint?.plants.findIndex((plant) => plant.pos === cell && plant.kind.startsWith('wellWater:')) ?? -1;
		if (plantIndex >= 0) this.portedPaint!.plants.splice(plantIndex, 1);
		if (this.portedPaint) this.portedPaint.map[cell] = Terrain.EMPTY_WELL;
		this.level.set(x, y, FLOOR);
		this.restitchTilesAround(x, y);
		this.featuresMap?.setLayerData('features', this.featureFrames());
	},

	/** Plant neighbours use Java's no-replacement `PathFinder.NEIGHBOURS8` pool
	 * (`Dewcatcher`/`Seedpod.activate()`, `items/wands/WandOfRegrowth.java`, tag `v3.3.8`):
	 * distinct passable neighbours minus both stair cells, triangular counts. Java drops
	 * onto an occupied cell anyway; the live floor model cannot stack heaps, so occupied
	 * candidates are simply skipped instead - owned by the stacking-heaps item. */
	dropPlantNeighbourLoot(this: DungeonScene, x: number, y: number, min: number, max: number, kind: 'dew' | 'seed'): void {
		const candidates = plantDropCandidates(Roguelike.neighbourOffsets(8)
			.map(([dx, dy]) => ({ x: x + dx, y: y + dy }))
			.filter((at) => this.level.inside(at.x, at.y))
			.map((at) => ({
				...at,
				passable: this.level.passable(at.x, at.y),
				isChasm: this.isChasmCell(at.x, at.y),
				isStairs: this.hasStairs && this.stairs && this.stairs.x === at.x && this.stairs.y === at.y,
				isEntrance: this.entranceCell?.x === at.x && this.entranceCell?.y === at.y,
			})));
		const count = plantDropCount(min, max, simulationRandom);
		for (let i = 0; i < count && candidates.length > 0; i++) {
			const index = runDrawInt(0, candidates.length);
			const at = candidates.splice(index, 1)[0]!;
			if (this.groundItemAt(at.x, at.y)) continue;
			if (kind === 'dew') this.spawnGroundItem('dewdrop', at.x, at.y);
			else {
				const seed = randomUsingDefaults(Cat.SEED);
				this.spawnGroundItem('seed', at.x, at.y, sourceInventoryItem('seed', seed.cls, (kind) => this.newItemInstanceId(kind)));
			}
		}
	},

	/** `Plant.trigger()` asks nearby Lotus actors for their strongest seed-preservation chance:
	 * `0.40 + 0.04 * wandLevel`, with Rotberry explicitly excluded (Plant.java, tag v3.3.8). */
	lotusPreservesSeed(this: DungeonScene, cell: number, plantKind: string): boolean {
		if (plantKind === 'rotberry') return false;
		const x = cell % this.level.width;
		const y = Math.floor(cell / this.level.width);
		const chance = this.creatures
			.filter((c) => Char.isAlly(c) && c.allyKind === 'lotus' && c.hp > 0)
			.filter((c) => Roguelike.chebyshevDistance(c, { x, y }) <= Math.max(0, Math.round((c.maxHp - 25) / 3)))
			.reduce((best, c) => Math.max(best, 0.4 + 0.04 * Math.max(0, Math.round((c.maxHp - 25) / 3))), 0);
		return chance > 0 && runDrawFloat(1) < chance;
	},

	/**
	 * `Plant.trigger()`/`Plant.wither()` for generated regional plants. Room painters record
	 * the concrete seed/plant class as a tag because the framework has no Java Plant registry;
	 * stepping on it still has the same one-shot consequence and removes only the plant marker,
	 * leaving the room's grass/high-grass terrain intact.
	 */
	/** `Plant.activate(null)` (tag `v3.3.8`): empty-cell roots still fire the plant's
	 * cell effect. Java's Firebloom/Rotberry seed their Fire/ToxicGas blobs and
	 * Dewcatcher/Seedpod scatter loot without needing a `Char`; the old port only
	 * dispatched when an occupant existed, so those four roots silently did nothing. */
	triggerEmptyPlantAt(this: DungeonScene, x: number, y: number): void {
		const cell = this.level.index(x, y);
		const kind = this.plantKindAt(cell);
		if (!kind) return;
		if (this.portedPaint) {
			const index = this.portedPaint.plants.findIndex((plant) => plant.pos === cell && !plant.kind.startsWith('wellWater:'));
			if (index >= 0) this.portedPaint.plants.splice(index, 1);
		}
		this.manualPlants.delete(cell);
	//`Plant.wither()` (tag `v3.3.8`): the wither bursts `LeafParticle.GENERAL`
	//x6 when the plant cell sits in the hero's FOV.
	if (this.fov.isVisible(x, y)) spawnTrapSpecks(this.effectLayer, this.effectBursts, x, y, 'leaf');
		if (this.portedFeatures.kindAt(cell)?.startsWith('plant:')) this.portedFeatures.remove(cell);
		switch (kind) {
			case 'firebloom': this.fire.seed(x, y, 2); break;
			case 'rotberry': this.plantGas.seed(x, y, 100); break;
			case 'dewcatcher': this.dropPlantNeighbourLoot(x, y, 3, 6, 'dew'); break;
			case 'seedpod': this.dropPlantNeighbourLoot(x, y, 2, 4, 'seed'); break;
		}
		this.featuresMap?.setLayerData('features', this.featureFrames());
	},

	triggerPortedPlantAt(this: DungeonScene, x: number, y: number): void {
		const cell = this.level.index(x, y);
		const featureKind = this.portedFeatures.kindAt(cell);
		const index = this.portedPaint?.plants.findIndex((plant) => plant.pos === cell && !plant.kind.startsWith('wellWater:')) ?? -1;
		const manualKind = this.manualPlants.get(cell);
		if (index < 0 && !manualKind) return;
		//`Plant.trigger()` (tag `v3.3.8`) calls `Hero.interrupt()` before every plant's
		//`wither()`/`activate()` pair, not only for Fadeleaf. The port's queued click-travel
		//is its equivalent of Java's current action, so clear it before any plant effect.
		this.travelTarget = null;
		const kind = (featureKind?.startsWith('plant:') ? featureKind.slice('plant:'.length) : index >= 0 ? this.portedPaint!.plants[index]!.kind : manualKind!)
			.replace(/Seed$/, '').toLowerCase();
		//`Plant.trigger()` (tag `v3.3.8`): the plant is marked seen and counted in the Bestiary.
		recordEncounter(`plant:${kind}`);
		if (this.lotusPreservesSeed(cell, kind)) {
			const sourceClass = kind.charAt(0).toUpperCase() + kind.slice(1);
			this.spawnGroundItem('seed', x, y, sourceInventoryItem('seed', sourceClass, (itemKind) => this.newItemInstanceId(itemKind)));
		}
		if (index >= 0) this.portedPaint!.plants.splice(index, 1);
		this.manualPlants.delete(cell);

	if (this.portedFeatures.kindAt(cell)?.startsWith('plant:')) this.portedFeatures.remove(cell);
	//`Plant.wither()` (tag `v3.3.8`): the wither bursts `LeafParticle.GENERAL`
	//x6 when the plant cell sits in the hero's FOV.
	if (this.fov.isVisible(x, y)) spawnTrapSpecks(this.effectLayer, this.effectBursts, x, y, 'leaf');
		runHeroPlantEffect(kind, x, y, cell, this.hero, this.heroPlantContext());
		this.featuresMap?.setLayerData('features', this.featureFrames());
	},

	/** `Barkskin.conditionallyAppend`'s keep-max half for the hero (`actors/buffs/Barkskin.java`,
 * tag `v3.3.8`): both plant-trigger contexts route their barkskin writes through this
 * one setter, so the Earthroot Warden branch and the `NATURES_AID` clause share the
 * same single-slot shape (Java would stack a second instance when the interval
 * differs; the port keeps the strongest level, like the consumable barkskin grants). */
setHeroBarkskin(this: DungeonScene, level: number, interval: number): void {
	if ((this.hero.barkskinLevel ?? 0) <= level) {
		this.hero.barkskinLevel = level;
		this.hero.barkskinInterval = interval;
		this.hero.barkskinCooldown = interval;
	}
},
/** Scene services behind `runHeroPlantEffect`: the plant-trigger extraction's hero-half
	 * context. Buff grants, the cure, blob seeds and `t()` stay shared code; the scene only
	 * binds its own state, movement and presentation seams. */
	heroPlantContext(this: DungeonScene): HeroPlantContext {
		return {
			subclass: () => this.subclass(),
			heroClass: () => this.heroClass,
			talentRank: (id) => this.talentRank(id),
			level: this.progression.level,
			depth: this.depth,
			say: this.say.bind(this),
			t,
			neighbour8: Roguelike.neighbourOffsets(8),
			grantBuff: (target, id, duration) => addBuff(target, id, duration),
			prolongBuff: (target, id, duration) => reigniteBuff(target, id, duration),
			cureHero: () => this.cureHeroBuffs(),
			spawnBlandfruit: (x, y) => this.spawnGroundItem('food', x, y, { id: 'blandfruit', quantity: 1, identified: true, sourceClass: 'Blandfruit' }),
			dropLoot: (x, y, min, max, kind) => this.dropPlantNeighbourLoot(x, y, min, max, kind),
			seedFreeze: (x, y, volume) => this.plantFreeze.seed(x, y, volume),
			seedGas: (x, y, volume) => this.plantGas.seed(x, y, volume),
			seedFire: (x, y, volume) => this.fire.seed(x, y, volume),
			markHazardArea: this.markHazardArea.bind(this),
			passable: (x, y) => this.level.passable(x, y),
			isVisible: (x, y) => this.fov.isVisible(x, y),
			shake: this.shakeScreen.bind(this),
			setEarthrootArmor: (level, pos) => { this.earthrootArmor = { level, pos }; },
			setBarkskin: (level, interval) => this.setHeroBarkskin(level, interval),
			setTimeBubble: (turns) => { this.timeBubbleTurns = turns; },
			syncHero: () => this.syncHeroFromStats(),
			healingLeft: () => this.healingLeft,
			setHealingLeft: (value) => { this.healingLeft = value; },
			healingFlat: () => this.healingFlat,
			setHealingFlat: (value) => { this.healingFlat = value; },
			sungrass: () => this.sungrassPos >= 0
				? { level: this.sungrassHealing, partial: this.sungrassPartial }
				: undefined,
			setSungrass: (level, partial, pos) => { this.sungrassHealing = level; this.sungrassPartial = partial; this.sungrassPos = pos; },
			findTeleportCell: () => this.randomFreeCell(this.hero),
			cancelTravel: () => { this.travelTarget = null; },
			returnToPreviousFloor: () => {
				//Dungeon.interfloorTeleportAllowed (Dungeon.java 433-438, tag v3.3.8): a *locked* level
				//(`Level.locked`, i.e. a live boss seal - `floorLocked()`) or a carried Amulet refuses the
				//return, not merely being on a boss depth: before the fight starts and after the boss is
				//dead the floor is free (R047). The mining branch is this port's own extra refusal.
				//The Warden then takes Fadeleaf's ordinary teleport branch.
				if (this.depth <= 1 || this.floorLocked() || this.inBranch || this.bag.find('amulet')) return false;
				this.disarmTimeBubblePresses();
				this.depth = Math.max(1, this.depth - 1);
				//Java returnPos = -2 means the target floor's regular exit, not the
				//current floor's cell. enterLevel resolves this sentinel after generation.
				this.beaconArrival = { x: -1, y: -1 };
				this.enterLevel();
				return true;
			},
			moveHero: (to) => this.moveTo(this.hero, to),
			showTeleport: (from, to) => this.playTeleportAppear(from, to, this.hero),
		};
	},

	/** `Plant.trigger()`/the concrete `Plant.activate(Char)` methods (tag `v3.3.8`): mobs and
	 * allied chars soft-trigger a revealed plant when they occupy its cell. Fadeleaf keeps its
	 * teleport behavior; the status/blob effects below reuse this port's existing per-creature
	 * buff and environmental systems. Earthroot's per-hit armor pool and Sungrass's gradual
	 * monster Health buff are now the real pools, granted in the branches below. */
	/** `Trap.HazardAssistTracker` (`levels/traps/Trap.java`, tag `v3.3.8`): the 50-turn
	 * `FlavourBuff` hazards prolong onto mobs (`Buff.prolong` is keep-max, which is what
	 * `reigniteBuff` with the table duration does). `Mob.die()` counts a marked *enemy*
	 * toward `Statistics.hazardAssistedKills` and the `ENEMY_HAZARDS` badge; the count fires
	 * in `kill()`. Every producer this port models marks through here - plants and the
	 * caves-boss wires mark their single victim, traps mark their whole blast/gas area
	 * through `markHazardArea` (Grim/PoisonDart only ever aim at one target, so they mark
	 * just the stepper). Traps this port does not model stay unmarked - see
	 * `PORT_COVERAGE.md`. */
	markHazardMob(this: DungeonScene, creature: Creature): void {
		//Java marks `instanceof Mob` (the hero excluded, allies included but never counted -
		//`die()` requires enemy alignment, mirrored by the kill-side gate).
		if (Char.isHero(creature) || creature.hp <= 0) return;
		reigniteBuff(creature, 'hazardAssist');
	},

 	/** The area half of `markHazardMob`, for Java `activate()`s that loop
 	 * `PathFinder.NEIGHBOURS9` and mark every mob in it: the gas/burning/explosive/
 	 * shocking traps - and `Icecap`, whose 3x3 Freezing marks the same way. StormTrap marks its
 	 * distance-2 flood cell-by-cell instead, Grim/PoisonDart only their aimed target. */
	markHazardArea(this: DungeonScene, x: number, y: number): void {
		for (const [dx, dy] of [[0, 0], ...Roguelike.neighbourOffsets(8)] as const) {
			const target = this.creatureAt(x + dx, y + dy);
			if (target) this.markHazardMob(target);
		}
	},

	triggerMobPlantAt(this: DungeonScene, creature: Creature): boolean {
		if (Char.isHero(creature) || Char.isNPC(creature) || creature.hp <= 0) return false;
		const cell = this.level.index(creature.x, creature.y);
		const index = this.portedPaint?.plants.findIndex((plant) => plant.pos === cell && !plant.kind.startsWith('wellWater:')) ?? -1;
		const kind = this.plantKindAt(cell);
		if (index >= 0) this.portedPaint!.plants.splice(index, 1);
		this.manualPlants.delete(cell);
	//`Plant.wither()` (tag `v3.3.8`): the wither bursts `LeafParticle.GENERAL`
	//x6 when the plant cell sits in the hero's FOV.
	if (this.fov.isVisible(creature.x, creature.y)) spawnTrapSpecks(this.effectLayer, this.effectBursts, creature.x, creature.y, 'leaf');
		if (this.portedFeatures.kindAt(cell)?.startsWith('plant:')) this.portedFeatures.remove(cell);
		if (!kind) return true;
		runMobPlantEffect(kind, cell, creature, this.mobPlantContext());
		//`Plant.trigger()` (`plants/Plant.java:74-76`, tag v3.3.8) runs `wither()`,
		//`activate(ch)` and then `Bestiary.setSeen(getClass())` +
		//`Bestiary.countEncounter(getClass())` for *any* triggering actor - Java reaches
		//trigger() from `Level.pressCell`, which `Level.java:1184` calls for every `Char`
		//(`ch instanceof Hero || ch instanceof Sheep` only selects the *hard* press), so a
		//monster or ally stepping on the plant records it too. Without this line only the
		//hero's own presses reached `src/bestiary.ts`; this is R070's mob/allied half,
		//mirroring `triggerPortedPlantAt`'s hero-path record.
		recordEncounter(`plant:${kind}`);
		return true;
	},

	/** Scene services behind `runMobPlantEffect`: the plant-trigger extraction's mob-half
	 * context. The immovable gate, patrol/teleport destinations, sprite placement and
	 * blob seeds stay scene-owned; buff math and the bubble constant are shared code. */
	mobPlantContext(this: DungeonScene): MobPlantContext {
		return {
			depth: this.depth,
			neighbour8: Roguelike.neighbourOffsets(8),
			grantBuff: (target, id, duration) => addBuff(target, id, duration),
			prolongBuff: (target, id, duration) => reigniteBuff(target, id, duration),
			markHazardMob: this.markHazardMob.bind(this),
			markHazardArea: this.markHazardArea.bind(this),
			patrolDestination: (creature) => this.randomPatrolDestination(creature),
			findTeleportCell: (creature) => this.randomFreeCell(creature),
			placeSprite: (creature, x, y) => { this.sprite(creature).position.set(x * TILE, y * TILE); },
			showTeleport: (from, to, creature) => this.playTeleportAppear(from, to, creature),
			seedFreeze: (x, y, volume) => this.plantFreeze.seed(x, y, volume),
			seedGas: (x, y, volume) => this.plantGas.seed(x, y, volume),
			seedFire: (x, y, volume) => this.fire.seed(x, y, volume),
			spawnBlandfruit: (x, y) => this.spawnGroundItem('food', x, y, { id: 'blandfruit', quantity: 1, identified: true, sourceClass: 'Blandfruit' }),
			passable: (x, y) => this.level.passable(x, y),
			isVisibleCell: (cell) => this.fov.isVisible(cell % this.level.width, Math.floor(cell / this.level.width)),
			heroClass: () => this.heroClass,
			talentRank: (id) => this.talentRank(id),
			setHeroBarkskin: (level, interval) => this.setHeroBarkskin(level, interval),
			shake: this.shakeScreen.bind(this),
			isImmovableKind: (kind) => IMMOVABLE_KINDS.has(kind),
		};
	},

	/**
	 * Whether a *step* may land on this cell: Java's `Char.move` test, `passable || avoid`.
	 *
	 * A pit cell is enterable here because that is how this port models falling - the chasm is
	 * `AVOID` in Java, so `move()` accepts it and `Chasm` takes over from there. The one
	 * exception is a cell Java forced solid outright (`LastLevel.create()`, the `SOLID` kind):
	 * those are neither passable nor avoid, so a step must be refused *before* the chasm branch,
	 * which is what stops the hero walking off the Amulet vault's walkway into the void (a fall
	 * is disabled there by `fallThroughChasm`, so it used to leave them standing in mid-air).
	 */
	/** `Chasm.heroJump()` (`Chasm.java` 60, tag `v3.3.8`): the yes/no window before a
	 * voluntary chasm step, worded with Java's own `levels.features.chasm.*` strings (already
	 * in the generated catalog, so no `port.*` strings needed). "Yes" latches the confirmation
	 * and re-enters the same turn (`missileThrowNeedsConfirm`'s re-entry twin); "no" just
	 * closes, and the queued path is cancelled either way (Java's `interrupt()`). The 200ms
	 * answer guard is Java's `elapsed > 0.2f` anti-misclick. Levitation skips the warning like
	 * Java's `flying` bypass - except Java still warns when the levitation is about to detach
	 * mid-step, which this port cannot time and so treats as flying (documented below).
	 */
	confirmChasmJump(this: DungeonScene, move: Step): void {
		const fromX = this.hero.x;
		const fromY = this.hero.y;
		showConfirmWindow(
			this.gameWindows,
			t('levels.features.chasm.chasm'),
			t('levels.features.chasm.jump'),
			t('levels.features.chasm.yes'),
			t('levels.features.chasm.no'),
			() => {
				//Java's `onSelect`: the hero must still be where the window opened.
				if (this.hero.x !== fromX || this.hero.y !== fromY) return;
				setChasmJumpLatched(this, true);
				this.takeHeroTurn(move);
			},
			200,
		);
		this.travelTarget = null;
	},

	canStepOnto(this: DungeonScene, x: number, y: number): boolean {
		if (this.level.get(x, y) === SOLID) return false;
		return this.level.passable(x, y) || this.isChasmCell(x, y);
	},

	isChasmCell(this: DungeonScene, x: number, y: number): boolean {
		return Boolean(this.portedPaint && this.level.inside(x, y) && this.portedPaint.map[this.level.index(x, y)] === Terrain.CHASM);
	},

	/** Swiftthistle.TimeBubble.triggerPresses(): activate delayed traps/plants in insertion order. */
	flushTimeBubblePresses(this: DungeonScene): void {
		const cells = [...this.timeBubblePresses];
		this.timeBubblePresses.clear();
		for (const cell of cells) {
			if (this.trapKinds.has(cell)) {
				const x = cell % this.level.width, y = Math.floor(cell / this.level.width);
				//Java's `triggerPresses` runs `t.trigger()` directly - the same `activate()`
				//regardless of who pressed - so a cell nobody stands on any more takes the
				//unattended seam, whose grim/dart retarget strikes the closest char instead
				//of a hero who may have walked away (`strikeUnattendedTrapRetarget`).
				if (this.creatureAt(x, y)) this.triggerTrapAt(x, y);
				else this.triggerUnattendedTrapAt(x, y);
				//`Trap.trigger()` hits whoever stands on the cell when the queue flushes (the presser may have
				//moved on, or a different char stepped there): the hero's own branch, a mob's, or nobody's.
				const px = cell % this.level.width, py = Math.floor(cell / this.level.width);
				const occupant = this.creatureAt(px, py);
				if (occupant === null || occupant.hp <= 0) this.triggerUnattendedTrapAt(px, py);
				else if (occupant.isHero) this.triggerTrapAt(px, py);
				else this.triggerMobTrapAt(occupant, false);
			}
			this.portedFeatures.interact(cell, this);
		}
	},

	/** The normalized class of the live plant on a cell (`sungrass`, `rotberry`, ...), or
	 * `undefined` when none - the same resolution `triggerMobPlantAt` consumes with. */
	plantKindAt(this: DungeonScene, cell: number): string | undefined {
		const featureKind = this.portedFeatures.kindAt(cell);
		const index = this.portedPaint?.plants.findIndex((plant) => plant.pos === cell && !plant.kind.startsWith('wellWater:')) ?? -1;
		const manualKind = this.manualPlants.get(cell);
		if (index < 0 && !manualKind) return undefined;
		return (featureKind?.startsWith('plant:') ? featureKind.slice('plant:'.length) : index >= 0 ? this.portedPaint!.plants[index]!.kind : manualKind!)
			.replace(/Seed$/, '').toLowerCase();
	},

	/** `Swiftthistle.TimeBubble.disarmPresses()` via `Level.beforeTransition()`: leaving the
	 * floor with delayed presses disarms them on the old floor instead of carrying stale
	 * cell indices along - delayed-press plants are uprooted (Rotberry explicitly spared),
	 * delayed-press traps are spent and revealed. The bubble's remaining turns survive the
	 * trip, exactly as Java's buff does. Only the stairs transition disarms (Java runs this
	 * from `Level.transition`, not from chasm falls or branch hops). */
	disarmTimeBubblePresses(this: DungeonScene): void {
		if (this.timeBubblePresses.size === 0) return;
		const { uproot, disarm } = disarmBubblePresses(
			[...this.timeBubblePresses],
			(cell) => this.plantKindAt(cell),
			(cell) => this.trapKinds.has(cell),
		);
		for (const cell of uproot) {
			const index = this.portedPaint?.plants.findIndex((plant) => plant.pos === cell && !plant.kind.startsWith('wellWater:')) ?? -1;
			if (index >= 0) this.portedPaint!.plants.splice(index, 1);
			this.manualPlants.delete(cell);
			if (this.portedFeatures.kindAt(cell)?.startsWith('plant:')) this.portedFeatures.remove(cell);
		}
		for (const cell of disarm) {
			this.spentTrapCells.add(cell);
			const x = cell % this.level.width;
			const y = Math.floor(cell / this.level.width);
			if (this.secrets.isSecret(x, y)) this.secrets.discover(x, y);
		}
		this.timeBubblePresses.clear();
		this.featuresMap?.setLayerData('features', this.featureFrames());
	},

	/** Java chasms are traversable only by falling; monster pathfinding still sees them as solid.
	 * `Char.flying` (Levitation) makes `Char.move` skip the chasm interaction entirely in real
	 * Java - the same bypass already applied to traps in `triggerTrapAt`. */
	fallThroughChasm(this: DungeonScene, x: number, y: number): boolean {
		if (!this.isChasmCell(x, y) || this.inBranch || this.depth >= 26 || this.hero.buffs['levitation']) return false;
		//`Chasm.heroFall()` resets `jumpConfirmed` first, before the feather check.
		setChasmJumpLatched(this, false);
		//`Chasm.heroFall()` plays `FALLING` as the hero drops; the bundled asset was
		//already shipped but nothing cued it.
		runState.audio.cue('falling');
		this.say(t('port.log.fallchasm'), 'negative');
		this.depth++;
		this.justDescended = true;
		this.enterLevel();
		this.landFromChasm();
		return true;
	},

	/**
	 * `Chasm.heroLand()` (`Chasm.java`): applies on arrival at the new floor, after the fall
	 * itself. The fall plays Java's `FALLING` cue (`Chasm.heroFall()`, wired in
	 * `fallThroughChasm`) and the landing shakes (`PixelScene.shake(4, 1f)`, `Chasm.java`
	 * 143, before the Cripple it also applies); `ElixirOfFeatherFall.FeatherBuff` cancels
	 * the whole thing outright, the marker consumed by `consumeFeatherFall()`. Without it,
	 * the two mechanical consequences are a `Cripple` application and upfront
	 * damage scaled the same way Java's is (`max(HP/2, NormalIntRange(HP/2, HT/4))`, run through
	 * the same
	 * Tenacity/Barrier/Iron-Will/Deathless-Fury pipeline every other hero-damage source uses).
	 * Java also applies a separate `Bleeding` DoT here; the port now keeps its intensity in the
	 * shared buff map and ticks it with Java's NormalFloat/rounding rule. A lethal landing
	 * books the falling death badge. Java v3.3.8 has no blood-splash effect in `heroLand()`;
	 * its FeatherFall-only burst is a jet of Specks, while ordinary landings shake the screen.
	 */
	/** `ElixirOfFeatherFall.FeatherBuff.processFall()` consumes the one-use protection before
	 * `Chasm.heroLand()` applies any landing effects. The port keeps the Java 50-turn lifetime
	 * but represents the one-use lifecycle by deleting the marker on the fall. */
	consumeFeatherFall(this: DungeonScene): boolean {
		if (this.hero.buffs['featherFall'] === undefined) return false;
		delete this.hero.buffs['featherFall'];
		this.say(t('items.spells.featherfall.light'), 'positive');
		return true;
	},

	landFromChasm(this: DungeonScene): void {
		if (this.hero.hp <= 0) return;
		if (this.consumeFeatherFall()) return;
 		//`Chasm.java` 143: the shake comes first, before the Cripple and the damage.
 		this.shakeScreen(4, 1);
 		//`Chasm.heroLand()` presses the landing cell (`Dungeon.level.occupyCell(hero)`
 		//before the Cripple, tag `v3.3.8`): trap, grass and plant halves, in that
 		//order. Web consume rides the existing blob tick; a trap kill here keeps its
 		//own cause like Java, instead of collapsing into the falling bucket.
 		this.triggerTrapAt(this.hero.x, this.hero.y);
 		this.trampleHighGrass(this.hero.x, this.hero.y);
 		this.triggerPortedPlantAt(this.hero.x, this.hero.y);
 		if (this.hero.hp <= 0) return;
 		//`Buff.prolong(hero, Cripple.class, Cripple.DURATION)`: keep-max whole 10.
 		reigniteBuff(this.hero, 'cripple');
		//The landing's damage and bleed read the HP at the moment of landing and decide together in `heroFallLanding` (`simulation/chasmJump.ts`), dispatched through the runtime.
		const landing = runFallLanding(this.hero.hp, this.hero.maxHp, simulationRandom);
		setBleeding(this.hero, landing.bleedAmount, 'chasm');
		const damage = landing.damage;
		//`Chasm.heroLand()` calls `hero.damage(..., new Chasm())` (tag `v3.3.8`): route
		//the unabsorbed roll through the shared boundary and keep the source-specific falling
		//death cause instead of collapsing it into the generic foe bucket.
		this.applyCharacterDamage(this.hero, damage, {
			pierceArmor: true, cause: 'falling', deferKill: true,
		});
		if (this.hero.hp <= 0) this.kill(this.hero, 'falling');
	},

	/** Pickaxe interaction for adjacent walls. Java mines ordinary WALL in one turn and
	 * WALL_DECO veins in one turn; only a vein yields DarkGold.
	 *
	 * The gate is `Hero.java` 1913's `Dungeon.level instanceof MiningLevel && ... has Pickaxe`,
	 * which is narrower than this port used to be: it asked only for a pickaxe and a Caves depth,
	 * so ordinary Caves floors (11-14) and - worse - the Caves **boss** arena at 15 were mineable
	 * too, where Java allows it only inside the mining branch level itself (`MiningLevel extends
	 * CavesLevel`, reached from the Blacksmith's mine and re-painted at the same depth here, so
	 * this port's `miningBranchActive` is the exact equivalent of that `instanceof`).
	 *
	 * Not ported, and now visible as the reason this gate cannot be widened again: Java's test also
	 * accepts `MINE_CRYSTAL` and `MINE_BOULDER` cells, two terrain kinds this port has no
	 * equivalent of - its branch is the same `PaintLevel` surface with `WALL`/`WALL_DECO` only. */
	canMineCavesWall(this: DungeonScene): boolean {
		return Boolean(this.bag.find('pickaxe') && this.miningBranchActive && this.portedPaint);
	},

	/**
	 * `Hero.actMine()` (tag `v3.3.8`). Every swing costs one turn. A vein (`WALL_DECO`) yields
	 * DarkGold - its pickup's own turn is refunded (`spend(-TICK)`), not the swing's - announcing
	 * the total at every multiple of 5; a plain wall costs 3 extra hunger (4 with the turn); a `MINE_CRYSTAL` shatters
	 * to `EMPTY` and a `MINE_BOULDER` breaks to `EMPTY_DECO`. Any swing but a vein then shatters
	 * every crystal around the struck cell. `Level.insideMap()` keeps the outer ring unmineable.
	 */
	mineMiningWall(this: DungeonScene, x: number, y: number): boolean {
		const paint = this.portedPaint;
		if (!this.bag.find('pickaxe') || !paint || !this.level.inside(x, y) || this.level.get(x, y) !== WALL) return false;
		if (x <= 0 || y <= 0 || x >= this.level.width - 1 || y >= this.level.height - 1) return false;
		const cell = this.level.index(x, y);
		const struck = paint.map[cell];
		if (struck !== Terrain.WALL && struck !== Terrain.WALL_DECO && struck !== Terrain.MINE_CRYSTAL && struck !== Terrain.MINE_BOULDER) return false;
		const around: ReadonlyArray<readonly [number, number]> = NEIGHBOURS8;
		let crystalAdjacent = around.some(([dx, dy]) => paint.map[cell + dx + dy * this.level.width] === Terrain.MINE_CRYSTAL);
		if (struck === Terrain.WALL_DECO) {
			paint.map[cell] = Terrain.EMPTY_DECO;
			this.shakeScreen(0.5, 0.5);
			runState.audio.cue('evoke', 0.7);
			const gold = this.bag.add({ id: 'darkGold', quantity: 1, stackable: true, identified: true });
			const total = this.bag.items.filter((it) => it.id === 'darkGold').reduce((sum, it) => sum + (it.quantity ?? 1), 0);
			if (gold && total % 5 === 0) this.say(t('port.darkgold.you_now_have', { count: total }), total >= 40 ? 'positive' : 'info');
			//"mining gold doesn't break crystals"
			crystalAdjacent = false;
		} else if (struck === Terrain.WALL) {
			paint.map[cell] = Terrain.EMPTY_DECO;
			this.shakeScreen(0.5, 0.5);
			runState.audio.cue('mine', 0.7);
			this.simulation.exertHunger(3);
		} else if (struck === Terrain.MINE_CRYSTAL) {
			paint.map[cell] = Terrain.EMPTY;
			runState.audio.cue('shatter', 0.7);
		} else {
			paint.map[cell] = Terrain.EMPTY_DECO;
			runState.audio.cue('mine', 0.6 * 0.7);
		}
		this.level.set(x, y, FLOOR);
		if (crystalAdjacent) {
			let broke = false;
			for (const [dx, dy] of around) {
				const n = cell + dx + dy * this.level.width;
				if (paint.map[n] !== Terrain.MINE_CRYSTAL) continue;
				paint.map[n] = Terrain.EMPTY;
				this.level.set(x + dx, y + dy, FLOOR);
				broke = true;
			}
			if (broke) runState.audio.cue('shatter', 0.7);
		}
		this.restitchTilesAround(x, y);
		this.refreshMineTiles();
		this.actionSpentTurn = true;
		this.spendHeroTurn(1);
		return true;
	},

	/**
	 * One monster's turn. Sleeping mobs (Mob.SLEEPING) wake on the real `1/(distance +
	 * stealth)` detection roll while the hero is in their sight - or stay put; waking
	 * spends the turn. Ranged attackers (DM-100's lightning,
	 * Shaman's bolt, Necromancer's 2-10 bolt, Tengu's darts, Trickster's missiles) fire
	 * through `canTarget` when line-of-sight allows instead of pathing into melee; everyone
	 * else hunts through `decideMonsterAI`.
	 */
	takeMonsterTurn(this: DungeonScene, monster: Creature): void {
		this.pendingMonsterTurnCost = null;
		beginMonsterTurn(monster);
		//`Barrier.act()` (tag `v3.3.8`) is a buff actor of its own: any non-hero character's generic Barrier decays on that character's turn schedule,
		//ally, enemy or NPC alike (Bless/LayOnHands leftovers can shield an enemy), so it runs ahead of every dispatch below.
		tickCreatureBarrier(monster);
		monster.emote = undefined; //`Mob.act()`: `hideAlert()`/`hideLost()` unless it was just alerted again this turn
		//The GNOLL mine quest's own `act()` prologue (queued boulder throws, the dormant geomancer) - `gnollMine.ts`.
		if (monster.kind && GNOLL_MINE_KINDS.has(monster.kind) && this.gnollMinePreTurn(monster)) return;
		//The CRYSTAL mine's (a crumpled guardian's recovery, the unreachable-hero sleep, the spire's whole act) - `crystalMine.ts`.
		if (monster.kind && CRYSTAL_MINE_KINDS.has(monster.kind) && this.crystalMinePreTurn(monster)) return;
		//`Mimic` is PASSIVE while hidden: no waking roll, no hunt, no step - it just waits to be touched.
		if (monster.kind === 'mimic' && monster.mimicRevealed === false) return;
		//`Tengu.FireAbility` is a `Buff`: it acts with its host, one ring per turn, whatever else
		//Tengu does that turn (`FireAbility.act()`).
		if (this.tenguBeams.has(monster)) this.advanceTenguFire(monster);
		//Actor-specific pre-turn maintenance is keyed, so it happens before every later gate
		//(including adjacent melee and ally/NPC checks) without growing this dispatcher chain.
		const preTurnHook = monster.kind ? this.monsterTurnHooks[monster.kind] : undefined;
		preTurnHook?.(monster);
		//Chill.speedFactor() also slows monster actor speed; the scheduler reads this
		//pending cost after the actor finishes its turn.
		if (monster.buffs['chill']) this.pendingMonsterTurnCost = 1 / Math.max(0.5, 1 - monster.buffs['chill']! * 0.1);
		//`AscensionChallenge.enemySpeedModifier()` (tag `v3.3.8`): at 4+ stacks, enemies that
		//are neither hunting nor fleeing move at 2x - scheduler cost x0.5 here. Hunting is
		//`seesHero`/a live `lastSeen` trail (the port has no HUNTING state; a mob already on
		//the trail re-acquires without a roll, so it counts as hunting); sleeping mobs keep
		//their full turn since Java's sleeping act still spends its TICK. Allies and NPCs keep
		//their own pace - Java gates the whole thing on ENEMY alignment.
		if (this.ascensionChallengeActive && this.ascensionStacks >= 4 && !Char.isHero(monster)
			&& !Char.isAlly(monster) && !Char.isNPC(monster) && monster.sleeping !== true && !monster.fleeing
			&& !monster.seesHero && monster.lastSeen === undefined) {
			this.pendingMonsterTurnCost = (this.pendingMonsterTurnCost ?? 1) * 0.5;
		}
		//`Elemental.act()` decrements `rangedCooldown` on every turn the mob is hunting - including
		//the adjacent melee turns, which never reach the ranged profile below (that dispatch is
		//non-adjacent only). Same pre-dispatch placement as the golem cooldowns above.
		//`YogDzewa.act()`'s phase-0 dormancy owns Yog's whole turn: idle and untouchable
		//until `takeYogTurn` notices the hero. Placed before every dispatch below so the
		//wandering, adjacent-ally, and adjacent-melee branches cannot move or swing a
		//dormant Yog - Java's trailing `spend(TICK); return` moves nothing either.
		if (monster.kind === 'yog' && (monster.yogPhase ?? 1) === 0) { this.takeYogTurn(monster); return; }
		if (Char.isNPC(monster)) return;
		if (Char.isAlly(monster)) {
			this.takeAllyTurn(monster);
			if (monster.allyKind === 'shadowClone' && monster.hp > 0
				&& !monster.buffs['paralysis'] && !monster.buffs['frost']) {
				this.pendingMonsterTurnCost = (this.pendingMonsterTurnCost ?? 1) / this.shadowCloneArmorSpeedMultiplier(monster);
			}
			return;
		}
		if (monster.ratmogrifiedTurns !== undefined || monster.ratmogrifiedPermanent) {
			//TransmogRat has no original mob abilities; ordinary pathing/melee is the
			//faithful common denominator for the compact scene AI.
			const dot = tickBuffs(monster, this.depth);
			spawnBleedSplash(this, monster);
			if (dot > 0) {
				this.applyCharacterDamage(monster, dot, { pierceArmor: true, cause: 'foe', skipAura: true });
				if (monster.hp <= 0) return;
			}
			if (Roguelike.chebyshevDistance(monster, this.hero) === 1) {
				this.dustWraithAttackAttempt(monster, this.hero);
				this.attack(monster, this.hero);
			}
			else {
				const blocked = new Set(this.creatures.filter((c) => c !== monster).map((c) => this.level.index(c.x, c.y)));
				const decision = Roguelike.decideMonsterAI(this.level, this.pathfinder, monster, monster.hp / monster.maxHp, this.hero, {
					sightRadius: this.viewRadius(), fleeBelow: 0, blocked,
				});
				if (decision.step) this.stepMonster(monster, decision.step);
			}
			return;
		}
		//Whole-turn special actors use the keyed strategy table just like ranged actors below.
		//This keeps Pylon's inactive/active behavior ahead of FOV, ally targeting, and generic AI.
		const specialOverride = monster.kind ? this.specialMonsterTurnOverrides[monster.kind] : undefined;
		if (specialOverride?.(monster)) return;
		// Hostile mobs now recognize an adjacent friendly summon as a valid combat target.
		// Longer-range special attacks still use their existing hero-only dispatch until their
		// target selection is migrated, but this makes MirrorImage bodies able to intercept
		// ordinary melee turns instead of being harmless scenery.
		const adjacentAlly = this.creatures.find((c) => Char.isAlly(c) && c.allyKind !== 'sheep' && c.hp > 0
			&& c.buffs['invisibility'] === undefined
			&& Roguelike.chebyshevDistance(monster, c) === 1);
		if (adjacentAlly) {
			this.attack(monster, adjacentAlly);
			return;
		}
		const postAllyOverride = monster.kind ? this.postAllyMonsterTurnOverrides[monster.kind] : undefined;
		if (postAllyOverride?.(monster)) return;
		// Mob.act() updates enemySeen from the monster's field of view *before* its state
		// moves it. This is what makes the classic door trick work: a snake that steps into
		// the doorway while it cannot yet see the hero remains surprised until its next turn.
		const wasSeen = monster.seesHero === true;
		const monsterFov = new Roguelike.FieldOfView(this.level);
		monsterFov.update(monster.x, monster.y, this.viewRadius());
		//`Level.updateFieldOfView`: `boolean sighted = c.buff(Blindness.class) == null && ...` - a
		//blinded creature's field of view is *empty*, not merely reduced, so it cannot acquire the
		//hero by sight (Smoke Bomb's own blinding, the Blindweed plant, and later Elemental Blast's).
		//Damage still alerts it: `Char.damage()` sets HUNTING whatever the attacker's state, so the
		//other `seesHero = true` sites in this file deliberately do not consult this buff.
		monster.seesHero = monster.buffs['blindness'] === undefined
			&& monsterFov.isVisible(this.hero.x, this.hero.y)
			&& !this.smokeBlocksSight(monster.x, monster.y, this.hero.x, this.hero.y)
			&& (monster.kind === 'sentry' || !charInvisible(this.hero.buffs));
		//`Mob.findEnemy()`: a hostile mob may pursue a visible allied Char when the hero is not
		//currently its enemy. `Mob.chooseEnemy()`'s ally branch lives in `simulation/targeting.ts`
		// as `findEnemyAlly` - the file-size refactor's forty-third extraction, behavior-identical.
		// The scene binds the mob's FOV and smoke gate here.
		const visibleAllyTarget = findEnemyAllyFlow(monster, this.creatures,
			(x, y) => monsterFov.isVisible(x, y),
			(fx, fy, tx, ty) => this.smokeBlocksSight(fx, fy, tx, ty),
			simulationRoguelike);
		//`Mob.chooseEnemy()`'s decoy rule: if the closest enemy would be the hero, any visible
		//`Feint.AfterImage` becomes the target instead (`if (closest == Dungeon.hero) ...`). This
		//is what makes Feint's decoy draw a hit even when the hero is in plain sight, so it is
		//checked even while `seesHero` - the port previously only reacted to an afterImage that
		//happened to stand adjacent.
		const visibleDecoy = monster.seesHero
			? this.creatures.find((c) => Char.isAlly(c) && c.allyKind === 'afterImage' && c.hp > 0
				&& monsterFov.isVisible(c.x, c.y)
				&& !this.smokeBlocksSight(monster.x, monster.y, c.x, c.y))
			: undefined;
		let allyTarget = !monster.seesHero ? visibleAllyTarget : visibleDecoy;
		//`Mob.Wandering.detectionChance()` calls `Char.stealth()` on the newly noticed
		//enemy. For ShadowAlly that calls `glyphLevel(Obfuscation.class)`, consuming its
		//CLONED_ARMOR Int(4) query before the detection Float. Existing hunts do not reroll.
		if (allyTarget?.allyKind === 'shadowClone' && !monster.seesHero && !wasSeen
			&& monster.lastSeen === undefined && monster.kind !== 'sentry'
			//Shared with the hero acquisition below: `Mob.Wandering.detectionChance()`
			//(`actors/mobs/Mob.java`, tag `v3.3.8`) is 1 in (distance/2 + stealth).
			&& !mobDetectionNoticed(Roguelike.chebyshevDistance(monster, allyTarget),
				this.shadowCloneStealth(allyTarget), (range) => runDrawFloat(range))) allyTarget = null;
		if (allyTarget) {
			//Java's `enemy` persists on the mob across turns; this port's `lastSeen` trail - the
			//hero's own hunt memory - carries the ally's cell too, so a mob that loses sight of a
			//summon keeps pursuing where it last saw it rather than forgetting on the spot.
			monster.lastSeen = { x: allyTarget.x, y: allyTarget.y };
			if (Roguelike.chebyshevDistance(monster, allyTarget) === 1) this.attack(monster, allyTarget);
			else {
				const blocked = new Set(this.creatures.filter((c) => c !== monster && c !== allyTarget)
					.map((c) => this.level.index(c.x, c.y)));
				this.eternalFireBlockedInto(blocked);
				const decision = Roguelike.decideMonsterAI(this.level, this.pathfinder, monster, monster.hp / monster.maxHp, allyTarget, {
					sightRadius: this.viewRadius(),
					fleeBelow: 0,
					blocked,
				});
				if (decision.step) this.stepMonster(monster, decision.step);
			}
			return;
		}
		//`GnollExile`'s `Passive` state: no acquisition on sight until hit or debuffed (`gnollExilePassive`).
		if (monster.kind === 'gnollExile' && monster.seesHero && this.gnollExilePassive(monster)) { monster.seesHero = false; return; }
		//Mob.Wandering.act(): an awake mob that has not yet acquired the hero rolls
		//`Random.Float() < detectionChance(hero)` - 1 in (distance(hero)/2 + hero.stealth())
		//(`actors/mobs/Mob.java`, tag `v3.3.8`) - before entering HUNTING.
		//The port has no separate WANDERING state, so the persisted
		//`seesHero` edge is the equivalent just-alerted marker; a failed roll holds the mob
		//in place for this turn, while an already-aware mob continues its normal hunt.
		//A mob that is already hunting (`lastSeen` set) re-acquires without a roll - Java
		//only rolls on the WANDERING-state transition; HUNTING mobs just refresh their target.
		//A mob that gave up (`lastSeen` cleared) rolls again, like a first acquisition.
		if (monster.seesHero && !wasSeen && monster.lastSeen === undefined && monster.kind !== 'sentry') {
			//Shared `Mob.Wandering.detectionChance()` rule (`simulation/mobNotice.ts`); the
			//single Float draw is unchanged.
			if (!mobDetectionNoticed(Roguelike.chebyshevDistance(monster, this.hero),
				this.heroStealth(), (range) => runDrawFloat(range))) {
				monster.seesHero = false;
				return;
			}
			monster.emote = 'alert'; //`Mob.Wandering.noticeEnemy()` -> `sprite.showAlert()`
			//Mob.Wandering.noticeEnemy(): Java's second SWARM_INTELLIGENCE hook runs
			//when an already-awake enemy first acquires the hero, not only on wake-up.
			beckonSwarmIntelligence(this, monster);
		}
		//ChampionEnemy.Growing.act(): its own real per-turn tick, `+0.01` to the multiplier
		//`meleeDamageFactor`/`damageTakenFactor`/`evasionAndAccuracyFactor` all read from
		//(real Java spends its own separate `4*TICK` actor slot for this; this port folds it
		//into the monster's ordinary turn instead, since it has no secondary-actor scheduling).
		if (monster.champion === 'growing') monster.championPower = (monster.championPower ?? 1.19) + 0.01;
		//`YogFist.act()`: the ranged cooldown ticks down 1 per unparalysed turn while it is
		//above 0 (`paralysed <= 0 && rangedCooldown > 0`). Bright/dark never accumulate
		//any (their `incrementRangedCooldown` is a no-op), so the gate below is vacuous
		//for them, exactly like Java's.
		if (monster.kind === 'yogFist' && monster.buffs['paralysis'] === undefined && (monster.fistZapCd ?? 0) > 0) {
			monster.fistZapCd = (monster.fistZapCd ?? 0) - 1;
		}
		//`BurningFist.act()`: a burning fist evaporates its own water cell, then 0-2 random
		//neighbours (`Random.chances([0,1,2])` averages 1.67), and tops fire up to 4 across
		//its own 3x3 - before `super.act()` in Java, after the cooldown tick here, which is
		//the same turn either way.
		if (monster.kind === 'yogFist' && monster.yogFistType === 'burning') this.burningFistAct(monster);
		//`SoiledFist.act()`: a soiled fist keeps growing grass around itself every turn.
		if (monster.kind === 'yogFist' && monster.yogFistType === 'soiled') this.soiledFistAct(monster);
		//`RottingFist.act()`'s water heal: a hurt rotting fist standing in water regains
		//`HT/50` every turn (6 at 300 HP). The zero-volume toxic seed on the same line only
		//orders the gas blob's actor clock, which this port's blob has no equivalent of.
		if (monster.kind === 'yogFist' && monster.yogFistType === 'rotting'
			&& this.level.get(monster.x, monster.y) === WATER && monster.hp < monster.maxHp) {
			const healed = Math.min(monster.maxHp - monster.hp, Math.floor(monster.maxHp / 50));
			monster.hp += healed;
			this.showHeal(monster, healed);
		}
		//DwarfKing P3 banks damage into Viscosity's deferred pool instead of losing HP directly;
		//pay it out on the King's own turn, exactly like the hero's pool above.
		if (this.tickMonsterDeferredDamage(monster)) return;
		//dots tick on the sufferer's own turn, like Java's Buff.act(). Capture the turn-skipping
		//statuses (paralysis/frost/feintConfusion/spectatorFreeze) *before* the generic tick below:
		//`advanceBuffs` decrements every buff uniformly (including these), so reading them
		//afterward saw a duration already one turn short - a fresh 1-turn Paralysis (WallOfLight,
		//StoneOfShock's real `1f`) ticked itself to zero in the very turn it was meant to skip and
		//never gated anything, and every longer paralysis/frost/confusion skipped one turn fewer
		//than granted. Java's `Char.act()` checks `paralysed > 0` before any of its own buffs
		//tick (`Buff.act()` runs on independent actor-time), so the skip must read this turn's
		//still-current value - only the *decision* moves earlier; the tick itself (and every
		//per-turn effect below it, unchanged) still runs exactly as before, DoTs included, since
		//Java's Buff.act() is independent of a paralysed Char's own act().
		//`Dread.act()`: out of sight and 6+ cells from the hero, the dreaded mob is simply gone.
		if (monster.buffs['dread'] !== undefined && !this.fov.isVisible(monster.x, monster.y) && Roguelike.chebyshevDistance(monster, this.hero) >= 6) {
			this.destroyDreadedMonster(monster);
			return;
		}
		const monsterWasParalysed = monster.buffs['paralysis'] !== undefined
			|| monster.buffs['frost'] !== undefined || monster.buffs['feintConfusion'] !== undefined;
		const monsterWasFrozenSpectator = monster.buffs['spectatorFreeze'] !== undefined;
		const monsterWasBurning = monster.buffs['burning'] !== undefined;
		const monsterWasOozing = monster.buffs['ooze'] !== undefined;
		const monsterWasDrowsy = monster.buffs['drowsy'] !== undefined;
		const dot = tickBuffs(monster, this.depth);
		spawnBleedSplash(this, monster);
		//`SoiledFist.damage()` can be ignited but takes no damage from Burning itself. This port's
		//per-turn tick applies one combined total, so when Burning is the only damaging effect the
		//whole tick is discarded (the roll is still spent, as Java's own `damage()` call would be);
		//with another DoT also running the burning share cannot be split out - a stated reduction.
		const soiledBurningOnly = monster.kind === 'yogFist' && monster.yogFistType === 'soiled'
			&& monster.buffs['burning'] !== undefined && monster.buffs['poison'] === undefined && monster.buffs['bleeding'] === undefined;
		//`Char.damage()` negates through `isInvulnerable()`, which a `SpectatorFreeze`
		//carries - frozen spectators take no DoT damage (the roll is still spent, as
		//Java's own negated `damage()` call would spend it).
		const dotDealt = soiledBurningOnly || monster.buffs['spectatorFreeze'] !== undefined ? 0 : dot;
		//`Challenge.DuelParticipant.act()`'s pairing half for the mob side, checked on
		//every mob turn right after its own buffs tick (Java buffs act independently of
		//the char's action gates, so this runs even for a paralyzed duelist). The hero
		//side runs from `spendHeroTurn`.
		this.tickDuelParticipant(monster);
		if (monsterWasDrowsy && monster.buffs['drowsy'] === undefined) {
			//Drowsy.act() attaches MagicalSleep after five turns; monsters have a native
			//sleeping state here, so this transition needs no second buff.
			monster.sleeping = true;
		}
		//`Burning.act()`'s ground-ignition tail, same Java citation as the hero-side
		//tick (`actors/buffs/Burning.java`, tag `v3.3.8`): a burning char on flammable
		//ground with no fire volume seeds `Fire` at volume 4. This runs before the
		//damage block below on purpose - Java damages first and seeds after, but the
		//seed depends on neither the damage nor the buff surviving the tick (it fires
		//even on the detach path), so seeding up front also covers the fresh-corpse
		//edge Java's fall-through covers: a monster killed by this very tick still
		//leaves its fire behind. No flying gate, matching Java (only the water
		//extinguish below checks flight); the web half joins the terrain predicate
		//exactly like `spreadFire`'s own.
		if (monsterWasBurning && (this.isFireFlammableTerrain(monster.x, monster.y) || this.web.volumeAt(monster.x, monster.y) > 0) && this.fire.volumeAt(monster.x, monster.y) === 0) this.fire.seed(monster.x, monster.y, 4);
		if (dotDealt > 0) {
			this.applyCharacterDamage(monster, dotDealt, { pierceArmor: true, cause: 'foe', skipAura: true });
			if (monster.hp <= 0) return void (monster.bleedSource === 'harvestBleed' && this.onAbilityKill('harvestBleed')); //`Bleeding.act()`'s Sickle `onAbilityKill`
		}
		//`Sungrass.Health.act()` / `Earthroot.Armor.act()` for a mob pool: the sungrass pool
		//pays out its gradual heal on the owner's own turn (like every other DoT tick above),
		//and either pool ends when its owner has left the grant cell (both buffs detach on
		//`target.pos != pos`; the exhaustion half lives in `tickSungrassHealth` and in the
		//`attack()` absorb hook below).
		if (monster.sungrassLevel !== undefined || monster.earthrootArmorLevel !== undefined) {
			const mobCell = this.level.index(monster.x, monster.y);
			if (monster.sungrassLevel !== undefined) {
				const ticked = tickSungrassHealth(
					{ level: monster.sungrassLevel, partial: monster.sungrassPartial ?? 0 },
					monster.maxHp, monster.maxHp - monster.hp, mobCell !== monster.sungrassPos);
				if (ticked.pool) {
					monster.sungrassLevel = ticked.pool.level;
					monster.sungrassPartial = ticked.pool.partial;
				} else {
					delete monster.sungrassLevel;
					delete monster.sungrassPartial;
					delete monster.sungrassPos;
				}
				if (ticked.healed > 0) {
					const healedBefore = monster.hp;
					monster.hp = Math.min(monster.maxHp, monster.hp + ticked.healed);
					if (monster.hp > healedBefore) this.showHeal(monster, monster.hp - healedBefore);
				}
			}
			if (monster.earthrootArmorLevel !== undefined && mobCell !== monster.earthrootArmorPos) {
				delete monster.earthrootArmorLevel;
				delete monster.earthrootArmorPos;
			}
		}
		if (!this.tickCorrosion(monster)) return;
		//Level.java's per-turn WATER hook: flying Java actors are exempt from the ground-status
		//cleanup, just as the hero's Levitation is checked in the matching branch above.
		//Ooze washes alongside Burning (real Poison shares nothing but the old stand-in).
		if (monsterWasBurning && this.level.get(monster.x, monster.y) === WATER && !monster.flying) delete monster.buffs['burning'];
		//Ooze.act()'s own depth-scaled tick for monsters (same formula as the hero side).
		if (monsterWasOozing && monster.hp > 0) {
			//`Ooze.act()` sets its acted bit before rolling damage (`Ooze.java`, tag `v3.3.8`).
			monster.buffs['oozeActed'] = 1;
			//The depth-tiered tick itself - the shared `oozeTickDamage` rule this site used to
			//duplicate inline (R124 consolidation; same formula as the hero and occupancy sides).
			//`Random.Int(2) == 0` is Java's own draw (`Ooze.java`, tag v3.3.8), not a chance() float.
			const ooze = oozeTickDamage(this.depth, () => runDrawInt(0, 2) === 0);
			if (ooze > 0) {
				this.applyCharacterDamage(monster, ooze, { pierceArmor: true, cause: 'foe', skipAura: true });
				if (monster.hp <= 0) return;
			}
			if (this.level.get(monster.x, monster.y) === WATER && !monster.flying) delete monster.buffs['ooze'];
		}
		//Brute.BruteRage.act() (tag `v3.3.8`): the buff drains its own `ShieldBuff` pool (`rageShield`) by a flat
		//`round(4 * AscensionChallenge.statModifier)` every turn - 4, the modifier being 1 with no ascension-challenge
		//UI - through `absorbDamage`, so on top of whatever combat damage also lands on it (both drain the same pool), and
		//with no Doom amp (it is not `Char.damage()`). A Brute healed back above 0 HP loses the buff instead. When the pool is
		//spent the Brute dies for good: `hasRaged` was already set at the enrage, so there is no second one.
		//ArmoredBrute.ArmoredRage.act(): the same pool, but `round(statModifier)` = 1 only every 3rd turn (`spend(3*TICK)`)
		//instead of 4 every turn - "similar rate...much slower" per Java's own comment.
		if ((monster.kind === 'brute' || monster.kind === 'armoredBrute') && monster.raged && monster.rageShield !== undefined) {
			//`round(4 * AscensionChallenge.statModifier)`/`round(statModifier)` through the shared drain helper
			//(4/1 flat, 9/2 on an ascended run - this port models the challenge, unlike the chain's flat take).
			let amount = bruteRageDrain(monster);
			if (monster.kind === 'armoredBrute') {
				monster.armoredRageTicks = (monster.armoredRageTicks ?? 0) + 1;
				amount = monster.armoredRageTicks >= 3 ? bruteRageDrain(monster) : 0;
				if (amount > 0) monster.armoredRageTicks = 0;
			}
			if (amount > 0) {
				const tick = tickBruteRage(monster, amount);
				//`damageRoll()` reads `buff(BruteRage.class) != null`, so a detached buff also ends the 15-40 damage.
				if (tick.detached) monster.raged = false;
				if (tick.died) {
					this.kill(monster);
					return;
				}
			}
		}
		//`Mob.act()`: `if (buff(Feint.AfterImage.FeintConfusion.class) != null){ ...; spend(TICK);
		//return true; }` - wastes the whole turn, same shape as paralysis/frost just above. Gated
		//on the pre-tick capture above, not a fresh read - see its comment.
		if (monsterWasParalysed) return;
		//`Challenge.SpectatorFreeze`: a frozen spectator loses the turn after its own buffs
		//already ticked above (so the 10-turn clock still runs down). Java pairs this with
		//`delayChar`; the shared tick-then-skip here is the same observable. Same pre-tick
		//capture as the paralysis/frost/feintConfusion gate above.
		if (monsterWasFrozenSpectator) return;
		//`Brute.triggerEnrage()`'s `spend( TICK )`: the turn right after the enrage is lost (its buffs above already ticked).
		if (monster.rageSpendDebt) { delete monster.rageSpendDebt; return; }
		if (monster.buffs['amok']) {
			this.takeAmokTurn(monster);
			return;
		}
		//DemonSpawner: PASSIVE, IMMOVABLE, never attacks - only its spawn-cooldown ticks, and
		//unlike every other monster here that happens regardless of hero distance/sleep state.
		if (monster.kind === 'demonSpawner') {
			this.tickDemonSpawner(monster);
			return;
		}
		//RotHeart: PASSIVE and immobile - never acts at all (placed after the DoT above so
		//burning still destroys it; Java's `destroy()`-vs-`die()` distinction on that path -
		//no death processing - is not reproduced, it dies the ordinary way).
		if (monster.kind === 'rotHeart') return;
		//RotLasher.act(): immobile Waiting - never moves or chases; attacks adjacent foes,
		//and regenerates +5/turn while hurt with no adjacent enemy (a `showHeal` tick stands
		//in for the status text). Terrified lashers hold still like the sentry (see below).
		if (monster.kind === 'rotLasher') {
			const adjacentHero = Roguelike.chebyshevDistance(monster, this.hero) === 1;
			if (!isTerrified(monster) && adjacentHero) {
			//`RotLasher.attack()` (tag `v3.3.8`): `questScores[1] -= 100` when it attacks
			//the hero. Java fires on the attempt, ahead of the roll - so it sits here at
			//initiation (hit or miss), not in the landed-only `mobOnHit` hook, which keeps
			//just the cripple. (The shared-attack call-site hook was offered to the
			//`combatResolution` owner first; this equivalent initiation point avoids it.)
			addQuestScore(this, 1, -100);
			this.attack(monster, this.hero);
		}
			else if (monster.hp < monster.maxHp && !adjacentHero) {
				const healed = Math.min(monster.maxHp - monster.hp, 5);
				monster.hp += healed;
				this.showHeal(monster, healed);
			}
			return;
		}

		const distance = Roguelike.chebyshevDistance(monster, this.hero);
		if (this.talentRank('heightened_senses') > 0 && distance <= (this.talentRank('heightened_senses') === 1 ? 2 : 3)) monster.seesHero = true;
		// Invisibility makes monsters lose their target until the hero attacks or the
		// effect expires. Adjacent monsters retain current awareness, which is the
		// useful Char.canInteract behaviour without a separate target-memory system.
		if (charInvisible(this.hero.buffs) && distance > 1 && monster.kind !== 'sentry') return;
		//Spinner.Fleeing.act(): a fleeing spider returns to HUNTING once it sees the hero
		//again and the hero's Poison has worn off. Java also returns early on Terror/Dread,
		//but this port's own generic terror override owns those two states. Checked for
		//every acting turn (not only the non-adjacent path) so an adjacent spider stops
		//retreating the moment the poison ends, exactly as Java's state machine does.
		if (monster.fleeing && monster.kind === 'spinner' && monster.seesHero && !this.hero.buffs['poison']) {
			monster.fleeing = false;
		}
		if (monster.sleeping) {
			//Mob.Sleeping.act(): "debuffs cause mobs to wake as well" - checked first and
			//unconditionally (no roll), before the enemyInFOV-gated detection roll below, since
			//real Java wakes a sleeping monster from being hurt/debuffed even if it still can't
			//see the hero. **Found and fixed in the 2026-09-09 roadmap pass**: standing in fire
			//or a gas blob already applies `burning`/`poison`/`ooze` to a sleeping monster
			//elsewhere in this port (`spreadFire`/`spreadPlantBlobs` don't gate on `sleeping`),
			//it just never woke the monster up before this check existed - checked against each
			//buff's own Java class (`NEGATIVE_BUFFS`, tag `v3.3.8`) for which ones actually
			//carry `buffType.NEGATIVE`.
			const debuffed = Char.hasAnyNegativeBuff(monster.buffs);
			if (!debuffed) {
				//Mob.Sleeping.act(): waking is a per-turn `detectionChance` roll, `1/(distance +
				//stealth)` - here always the hero at stealth 0 (only Obfuscation raises it,
				//unported) - replacing the old flat wake radii (6/3/2) that had no Java basis.
				//Silent Steps (`distance >= 4-points` never wakes) and flying/levitation
				//(`distance >= 2` never wakes) are real immunities, not radius tweaks: Java sets
				//those candidates' chance to infinity, which never beats the initial infinity,
				//so they are never even selected for the roll. Only rolled while the hero is in
				//the mob's sight (see `seesHero` above - invisibility still hides); a woken mob
				//spends its turn waking (`TIME_TO_WAKE_UP`) rather than acting.
				if (!monster.seesHero) return;
				const silent = this.talentRank('silent_steps');
				const flying = this.hero.buffs['levitation'] !== undefined;
				if ((silent > 0 && distance >= 4 - silent) || (flying && distance >= 2)) return;
				//Obfuscation.stealthBoost(): sleeping detection is 1/(distance+stealth),
				//with the glyph's (1+level/3) x Arcana stealth contribution.
				if (!runDrawChance(1 / (distance + this.heroStealth()))) return;
			}
		monster.sleeping = false;
		monster.emote = 'alert'; //`Mob.awaken()`/`notice()` -> `sprite.showAlert()`
		//`Goo.notice()` yells `actors.mobs.goo.notice` ("GLURP-GLURP!") on first awareness -
		//the one boss yell the generic wake line below would otherwise swallow. Said only on
		//the detection path (`!debuffed`): Java's `damage()` seals without yelling, and a
		//DoT-woken Goo gets no `notice()` either, so those stay on the generic line.
		if (monster.kind === 'goo' && !debuffed) this.say(t('actors.mobs.goo.notice'), 'warning');
		else this.say(t('port.log.wakes', { who: capitalize(monster.name) }), 'warning');
			beckonSwarmIntelligence(this, monster);
			return;
		}
		const aggressionTarget = this.aggressionTarget(monster);
		if (aggressionTarget) {
			this.takeAggressionTurn(monster, aggressionTarget);
			return;
		}
		//Monk.act() attaches Focus after the action through `afterMonsterTurn`; its
		//floating cooldown is reduced there by action time and in `moveTo` by the real
		//movement bonuses. This replaces the former flat six-turn combo stand-in.
		//ScrollOfTerror.doRead()/Terror.java: real Java's Terror stops the mob attacking the
		//specific reader while otherwise letting it act freely (attack allies, flee toward
		//other exits) - this port's monster-turn model has no per-object avoidance and no
		//monster-vs-ally targeting distinction is now available for allies, but this compact
		//terror implementation still approximates the
		//practical single-hero effect as an always-flee override on the same
		//`decideMonsterAI`/`fleeBelow` mechanism `Thief.FLEEING` already uses, skipping every
		//attack branch below entirely for the turn. The immobile sentry is excluded (it
		//cannot flee) and simply holds fire while terrified - see its own branch.
		if (isTerrified(monster) && monster.kind !== 'sentry' && monster.kind !== 'tengu') {
			const blocked = new Set(
				this.creatures.filter((c) => c !== monster && c !== this.hero).map((c) => this.level.index(c.x, c.y))
			);
			this.eternalFireBlockedInto(blocked);
			const decision = Roguelike.decideMonsterAI(this.level, this.pathfinder, monster, monster.hp / monster.maxHp, this.hero, { sightRadius: this.viewRadius(), fleeBelow: 1, blocked });
			if (decision.step) this.stepMonster(monster, decision.step);
			return;
		}
		// CrystalMimic remains in FLEEING after revealing itself. Revelation is separate from
		// `stolen`: Java reveals it before the first theft, so an untouched chest must still be
		// able to steal on its first hostile turn.
		if (monster.kind === 'crystalMimic' && monster.mimicRevealed) {
			if (this.fleeCrystalMimic(monster)) return;
			// CrystalMimic.Fleeing.nowhereToRun(): once it is no longer seen and has
			// reached distance 6, Java destroys it instead of invoking normal loot death.
			if (!monster.seesHero && distance >= 6) {
				this.escapeCrystalMimic(monster);
				return;
			}
			//Boxed with nowhere to run, Java spends the turn waiting (`Mob.Fleeing`
			//has no attack branch) - it never falls through to attack/approach from
			//FLEEING (`CrystalMimic.java`, tag `v3.3.8`).
			return;
		}

		//The sentry's whole turn lives in `simulation/sentryTurn.ts` as
		//`takeSentryTurn` - the file-size refactor's forty-fifth extraction,
		//behavior-identical. The scene only binds its callbacks here; the Java
		//contract (charge, gaze, warmup reset) is documented at the module.
		if (monster.kind === 'sentry') {
			//Terror stops the sentry firing on the reader (its only conceivable target)
			//without moving it - an immobile turret cannot flee, so the generic flee
			//override above is skipped for this kind instead.
			if (isTerrified(monster)) return;
			takeSentryTurnFlow(monster, this.hero, {
				depth: this.depth,
				seesHero: monster.seesHero === true,
				canTargetHero: () => Roguelike.canTarget(this.level, monster, this.hero, { range: 8 }),
				warmup: monster.sentryWarmup ?? monster.sentryInitialWarmup,
				setWarmup: (value) => { monster.sentryWarmup = value; },
				sayCharge: () => this.say(t('port.log.sentrycharge'), 'negative'),
				sayMiss: () => this.say(t('port.log.sentrymisses'), 'negative'),
				sayGaze: () => this.say(t('port.log.sentrygaze'), 'negative'),
				rollHit: (attacker, defender) => rollHit(attacker, defender, true),
				strikeHero: (min, max) => {
					//`SentryRoom.Sentry.onZapComplete()` passes `Eye.DeathGaze` to
					//`Hero.damage()` (tag `v3.3.8`): preserve its armor-bypassing magical hit
					//through the common boundary, including AntiMagic and shared death handling.
					this.applyCharacterDamage(this.hero, runDrawNormal(min, max), {
						pierceArmor: true, cause: 'foe', magical: true,
					});
				},
			});
			return;
		}
		//ChampionEnemy.Giant/Projecting.canAttackWithExtraReach() (ChampionEnemy.java,
		//tag 4.0.0-beta): Giant reaches two cells and Projecting reaches four. The
		//port has no path-distance attack query, so a clear line with the same range
		//is the closest available geometry; damage factors remain in combat rolls.
		const extraReach = monster.champion === 'giant' ? 2 : monster.champion === 'projecting' ? 4 : 0;
		if (extraReach > 0 && distance > 1 && distance <= extraReach
			&& monster.seesHero && Roguelike.canTarget(this.level, monster, this.hero, { range: extraReach })) {
			this.dustWraithAttackAttempt(monster, this.hero);
			this.attack(monster, this.hero);
			return;
		}
		if (monster.kind && GNOLL_MINE_KINDS.has(monster.kind) && this.takeGnollMineTurn(monster, distance)) return;
		if (monster.kind === 'gnollExile' && this.gnollExileTurn(monster, distance)) return;
		if (monster.kind && CRYSTAL_MINE_KINDS.has(monster.kind) && this.takeCrystalMineTurn(monster, distance)) return;
		if (distance === 1) {
			if (monster.kind === 'crystalMimic') {
				this.revealCrystalMimic(monster);
				this.crystalMimicSteal(monster);
				this.attack(monster, this.hero);
				if (monster.hp > 0) this.fleeCrystalMimic(monster);
				return;
			}
			if (monster.kind === 'goo') this.takeGooTurn(monster);
			else if (monster.kind === 'king') this.takeKingTurn(monster);
			//`SpectralNecromancer extends Necromancer` and shares its adjacent-bolt/skeleton-
			//summon behavior unchanged (its own overrides - a wraith-summoning variant and a
			//Scroll of Remove Curse drop - are both beyond this port's scope) - previously
			//excluded here by the same literal-kind-check bug found for ArmoredBrute/DM201/
			//Senior, so a SpectralNecromancer fought as a plain melee attacker with no ranged
			//bolt or skeleton summon at all.
			else if (monster.kind === 'necromancer' || monster.kind === 'spectralNecromancer') {
				//`Necromancer.Hunting.act()` runs a pending `summoning` before anything else, adjacent or not.
				if (monster.necroSummoning) this.summonSkeleton(monster);
				else this.zapHero(monster, [2, 10]);
			}
			else if (monster.kind === 'gnollTrickster') this.stepAway(monster);
			//Thief.FLEEING never attacks - it runs (same stepper as the Trickster's retreat).
			//`Bandit extends Thief` and shares this unchanged - previously excluded here by the
			//same literal-kind-check bug found for ArmoredBrute/DM201/Senior/SpectralNecromancer.
			//Spinner also enters a real FLEEING state (set by its own `attackProc`), so it
			//backs off on an adjacent turn too instead of biting.
			else if (monster.fleeing || ((monster.kind === 'thief' || monster.kind === 'bandit') && monster.stolen)) {
				const fx = monster.x, fy = monster.y;
				this.stepAway(monster);
				//`Mob.Fleeing` with no step: `nowhereToRun()` below. Only the explicit
				//fleeing flag recovers here - a stolen-loot thief keeps pressing (its
				//`fleeBelow` re-flees every visible turn, so clearing the flag is not a
				//state this port can hold for it; standing still while boxed in is the
				//same observable).
				if (monster.fleeing && monster.x === fx && monster.y === fy) this.recoverFleeing(monster);
			}
			//Scorpio refuses adjacent kills - it backs off to keep its range (getFurther).
			//`Acidic extends Scorpio` and shares this unchanged (its own override just adds an
			//Ooze/corrosion proc, already ported separately via the `causticSlime || acidic`
			//branch elsewhere in this file) - previously excluded here by the same literal-
			//kind-check bug found for the other rare variants.
			else if (monster.kind === 'scorpio' || monster.kind === 'acidic') this.stepAway(monster);
			//Tengu owns his whole turn (ability check included) from `takeTenguTurn`, which
			//handles both the adjacent melee and the ranged-dart cases. Without this the
			//generic `attack` below swallowed the turn and the phase-2 ability check only
			//ever ran at range - Java checks `canUseAbility()` before attacking either way.
			else if (monster.kind === 'tengu') this.takeTenguTurn(monster);
			else {
				this.dustWraithAttackAttempt(monster, this.hero);
				this.attack(monster, this.hero);
			}
			return;
		}

		if (this.takeWanderingTurn(monster)) return;
		//Data-driven dispatch (was a 16-case, 236-line `if (kind === X && cond) {...; return}`
		//cascade - see `rangedAiOverrides`'s own doc comment). `distance` is always >=2 here
		//(the `distance === 1` block above always returns), so every handler below runs only
		//for a non-adjacent monster, matching where each original branch used to sit.
		const rangedOverride = monster.kind ? this.validatedRangedAiProfiles[monster.kind] : undefined;
		if (rangedOverride && rangedOverride(monster, distance)) return;
	//`Succubus.getCloser()`: the blink preempts the shared step below (a fleeing
	//succubus never reaches `Hunting.getCloser`, hence the gate beside the kind).
	if (monster.kind === 'succubus' && !monster.fleeing && this.trySuccubusBlink(monster, distance)) return;
		//The hunting step's blocked set is the same `wanderBlocked(monster, false)` the
	//wandering branch uses (creatures minus seeker and hero, eternal fire, piranha
	//water confinement with the hero-cell exception) - shared since the file-size
	//refactor's thirty-ninth extraction rather than duplicated inline.
	const blocked = this.wanderBlocked(monster, false);

		const decision = Roguelike.decideMonsterAI(
			this.level,
			this.pathfinder,
			monster,
			monster.hp / monster.maxHp,
			this.hero,
			{
				sightRadius: this.viewRadius(),
				//Thief.FLEEING once it has stolen something; Spinner.FLEEING for as long as its
				//victim is poisoned (set by `attackProc`, cleared above once the poison ends);
				//everyone else fights on (0.25). Bandit extends Thief and shares this unchanged.
				fleeBelow: monster.fleeing || ((monster.kind === 'thief' || monster.kind === 'bandit') && monster.stolen) ? 1 : 0.25,
				blocked,
			}
		);

		if (decision.step) this.stepMonster(monster, decision.step);
		//`Mob.Fleeing.nowhereToRun()` (tag `v3.3.8`): the framework's greedy step-away
		//has no recovery of its own, so a fleeing mob with no step recovers here.
		else if (monster.fleeing && decision.state === 'flee') this.recoverFleeing(monster);
	},

	/** The shared allied-actor turn: `Mob.Wandering`/`Hunting` as every non-special ally here
	 * runs it, plus `DirectableAlly`'s standing order. Attack the nearest visible hostile,
	 * otherwise head for the ordered cell, otherwise stay near the hero. */
	takeAllyTurn(this: DungeonScene, ally: Creature): void {
		if (ally.allyKind === 'lightAlly' && ally.buffs['powerOfMany'] === undefined) {
			//`LightAlly.act()` (`PowerOfMany.java`, tag `v3.3.8`) dies as soon as PowerBuff is gone.
			this.kill(ally);
			return;
		}
		//`Barrier.act()` decay is the generic `tickCreatureBarrier` at `takeMonsterTurn`'s top: an ally is a monster-turn creature routed into this branch, so its one Barrier pool decays there (the old per-pool blocks here duplicated it).

		//`Buff.act()` for a non-hero char (tag `v3.3.8`): buffs are actors of their own, so an
		//ally keeps burning/poisoning/bleeding on its own schedule whatever its own `act()`
		//does. The port ticks the hero in `spendHeroTurn` and enemies in `takeMonsterTurn`,
		//and `takeAllyTurn` now routes its total through the same shared `Char.damage()`
		//dispatch both of those funnels use (`applyCharacterDamage`), so an ally gets the
		//gates, the defender-side `damage()` curves, Doom and the shared shield absorption
		//every other character gets - closing the "ally-side DoT still uses the shared shield
		//helper directly" clause of PORT_COVERAGE's central `Char.damage()` gap (T63). What
		//that buys over the old direct `absorbCreatureShields` + HP write: a Sheep ally takes
		//nothing at all (Java's `Sheep.damage()` is a no-op), a `SpectatorFreeze`d ally takes
		//nothing (`Char.isInvulnerable()`), Doom amplifies the tick, and a corrupted
		//mine/gnoll-crystal ally keeps the same invulnerability its mob side would. The
		//`pierceArmor`/`skipAura` pair mirrors the enemy path's own DoT call: a buff tick
		//carries no attack roll to subtract armor from, and `Aura` reduces damage coming from
		//a nearby same-alignment *attacker*, which a DoT has not got. Immunities are enforced
		//when a buff is *applied*(`buffBlocked`/the INORGANIC set), so the tick itself needs
		//no per-kind gate; the tick stays ahead of the paralysis/frost return below for the
		//same reason the enemy path keeps it ahead of its own state checks - Java's buffs act
		//regardless of the char's own action gates.
		const allyDot = tickBuffs(ally, this.depth);
		spawnBleedSplash(this, ally);
		if (allyDot > 0) {
			this.applyCharacterDamage(ally, allyDot, { pierceArmor: true, cause: 'foe', skipAura: true });
			if (ally.hp <= 0) return;
		}
		//`Viscosity.DeferedDamage.act()` for an ally wearer (tag `v3.3.8`): the
		//clone-gated Viscosity share banks into the ally's own pool, which pays
		//out on its turns through the same per-creature tick the monsters use.
		//`Corruption.act()` (tag `v3.3.8`): a converted mob loses `HT/100` HP every turn (whole points, remainder carried) through
		//`Char.damage()` - the conversion is a ~100-turn loan, not a permanent ally.
		if (ally.corruptionBuild !== undefined) {
			ally.corruptionBuild += ally.maxHp / 100;
			const bleed = Math.floor(ally.corruptionBuild);
			ally.corruptionBuild -= bleed;
			if (bleed > 0) {
				this.applyCharacterDamage(ally, bleed, { pierceArmor: true, cause: 'foe', skipAura: true });
				if (ally.hp <= 0) return;
			}
		}
		if (this.tickMonsterDeferredDamage(ally)) return;
		if (ally.buffs['paralysis'] || ally.buffs['frost']) return;
		//`SmokeBomb.NinjaLog` never acts: it is an IMMOVABLE decoy whose whole job is to be attacked
		//(its `defenseSkill()` is what redirects whatever was hunting the hero). Returning here also
		//keeps the generic ally branch below from walking an immovable log across the floor.
		if (ally.allyKind === 'ninjaLog') return;
		//`Feint.AfterImage.act()`: `destroy(); sprite.die(); return true;` unconditionally - the
		//decoy's first scheduled turn is also its last, whether or not anything took the bait.
		if (ally.allyKind === 'afterImage') {
			this.kill(ally);
			return;
		}
		if (ally.allyKind === 'spiritHawk') {
			this.takeSpiritHawkTurn(ally);
			return;
		}
		if (ally.allyKind === 'ward') {
			this.takeWardTurn(ally);
			return;
		}
		if (ally.allyKind === 'earthGuardian') {
			this.takeEarthGuardianTurn(ally);
			return;
		}
		if (ally.allyKind === 'sheep') {
			ally.sheepTurns = (ally.sheepTurns ?? 1) - 1;
			if ((ally.sheepTurns ?? 0) <= 0) this.kill(ally);
			return;
		}
		if (ally.allyKind === 'lotus') {
			//Lotus.act() loses one HP per actor turn and disappears at zero; it never
			//participates in ally combat (WandOfRegrowth.java, tag v3.3.8).
			ally.sheepTurns = (ally.sheepTurns ?? ally.hp) - 1;
			ally.hp = ally.sheepTurns;
			if (ally.sheepTurns <= 0) this.kill(ally);
			return;
		}
		//`DriedRose.GhostHero.act()` (tag `v3.3.8`): on any turn the rose is gone (or un-identified)
		//or the hero is under `MagicImmune`, the ghost loses 1 HP - Java's `damage(1, new
		//NoRoseDamage())`, a source with no armor behind it. Dying takes the reference with it, so
		//the rose can be charged and summoned again.
		if (ally.allyKind === 'ghost') {
			const rose = this.roseItem();
			if (!rose || rose.identified === false || this.hero.magicImmune === true) {
				//`DriedRose.NoRoseDamage` still calls `Char.damage()` (tag `v3.3.8`): use
				//the shared damage boundary so Doom and the common damage hooks stay aligned.
				//`deferKill` preserves GhostHero.act()'s rose-reference cleanup immediately below.
				this.applyCharacterDamage(ally, 1, { pierceArmor: true, cause: 'foe', deferKill: true });
				if (ally.hp <= 0) {
					this.kill(ally);
					this.roseGhost = null;
					return;
				}
			}
		}
		//`ShadowClone.ShadowAlly` has no turn of its own beyond the shared ally below,
		//but its gear-scaling stats are re-read on each of its turns (the hawk precedent).
		if (ally.allyKind === 'shadowClone') this.syncShadowClone(ally);
		if (ally.allyKind === 'mirror') this.syncMirrorImage(ally);
		//`PrismaticImage.act()`'s death fade: at 0 HP the image spends its turns counting
		//down (`deathTimer`), still targetable and healable - healing above 0 HP clears
		//the fade on this same turn, exactly like Java's `act()` reset branch. While
		//fading it neither moves nor fights (Java spends the tick fading).
		if (ally.allyKind === 'prismatic' && ally.prismaticFade !== undefined) {
			if (ally.hp > 0) delete ally.prismaticFade;
			else {
				ally.prismaticFade -= 1;
				if (ally.prismaticFade <= 0) this.kill(ally);
			}
			return;
		}
		if (ally.allyKind === 'prismatic') this.syncPrismaticImage(ally);
		// `GhostHero.updateRose()` refreshes evasion from the hero's current level on each ghost turn.
		if (ally.allyKind === 'ghost') ally.evasion = this.progression.level + 4;
		const hostiles = this.visibleAllyHostiles(ally)
			.sort((a, b) => Roguelike.chebyshevDistance(ally, a) - Roguelike.chebyshevDistance(ally, b));
		//`DirectableAlly`'s standing order, if this ally has one: an ordered attack target takes
		//precedence over the nearest hostile, and an ordered defend cell replaces the hero as the
		//fallback destination. Four allies carry one (the rose's ghost, the spirit hawk, the
		//cleric's light ally and the rogue's shadow clone), so the branch below is inert for
		//every other ally kind.
		const ordered = ally.allyTargetChar !== undefined && ally.allyTargetChar.hp > 0 ? ally.allyTargetChar : undefined;
		const defend = ally.allyDefendCell;
		//`DirectableAlly.Wandering.act()`: an explicit attack order always hunts. An automatic
		//ally hunts only when it is not still marching to a newly ordered post, and either it has
		//no post, the hero has lost sight of that post, or the nearest enemy is already in reach
		//(Java's `canAttack`). A posted ally with an out-of-reach enemy holds the post instead of
		//chasing - the behaviour the port previously lacked entirely.
		const defendVisible = defend !== undefined && this.fov.isVisible(defend.x, defend.y);
		const nearest = hostiles[0];
		const huntsAutomatically = ally.attacksAutomatically !== false
			&& ally.allyMovingToDefend !== true
			&& (defend === undefined || !defendVisible
				|| (nearest !== undefined && Roguelike.chebyshevDistance(ally, nearest) === 1));
		const target = ordered ?? (huntsAutomatically ? nearest : undefined);
		//`PrismaticImage.Wandering.act()`: with no enemy in sight the image rejoins its
		//master - the guard pool is set to the image's current HP (`set(image)`), the
		//actor is destroyed with the teleport effect, and no guard spawns while one is
		//already owed (there is only ever one pool; hatching spends it). The shared
		//follow-the-hero fallback below never runs for this kind.
		if (ally.allyKind === 'prismatic' && !target && !ordered && !defend) {
			this.hero.prismaticGuardHp = ally.hp;
			addBuff(this.hero, 'prismaticGuard', 9999);
			this.destroyAlly(ally);
			return;
		}
		//`PrismaticImage.attackProc()`'s `aggro()` has no equivalent, the documented
		//`activateFeint` reduction: this port's AI retargets from FOV every turn, so a
		//mob that cannot see the hero already comes for the visible image through the
		//shared paths, and there is no persistent enemy pointer to redirect.
		const ghostReach = ally.allyKind === 'ghost' ? Math.max(1, ally.reach ?? 1) : 1;
		if (target && Roguelike.chebyshevDistance(ally, target) <= ghostReach) {
			this.attack(ally, target);
			//`GhostHero.attackDelay()` adds the equipped weapon's delay factor to its own base.
			if (ally.allyKind === 'ghost') this.pendingMonsterTurnCost = ally.attackDelay ?? 1;
			return;
		}
		const destination = target ?? defend ?? this.hero;
		const returningLightAlly = ally.allyKind === 'lightAlly' && !target && !defend;
		//`ShadowClone.ShadowAlly.Wandering` follows to adjacency, then its `speed()` doubles
		//movement while uncommanded and more than one tile from the hero (`ShadowClone.java`, v3.3.8).
		const returningShadowClone = ally.allyKind === 'shadowClone' && !target && !defend;
		//`DriedRose.GhostHero.speed()` doubles while returning to the hero with no standing order
		//(`GhostHero.java`, tag `v3.3.8`) - the same 2x return the light ally and shadow clone take.
		const returningGhost = ally.allyKind === 'ghost' && !target && !defend;
		const heroDistance = Roguelike.chebyshevDistance(ally, this.hero);
		const followStopRange = returningShadowClone ? 1 : 2;
		if (!target && heroDistance <= followStopRange && !defend && !returningLightAlly) return;
		const returningFast = (returningLightAlly || returningShadowClone || returningGhost) && heroDistance > 1;
		if (!target && defend && ally.x === defend.x && ally.y === defend.y) {
			//Arrived at the ordered post: Java clears `movingToDefendPos` here.
			ally.allyMovingToDefend = false;
			return;
		}
		const blocked = new Set(this.creatures.filter((c) => c !== ally && c !== destination)
			.map((c) => this.level.index(c.x, c.y)));
		this.eternalFireBlockedInto(blocked);
		const next = this.pathfinder.find({ x: ally.x, y: ally.y }, { x: destination.x, y: destination.y }, { blocked })[0];
		if (next) {
			const from = { x: ally.x, y: ally.y };
			this.moveTo(ally, next);
			this.leaveDoor(from.x, from.y, ally);
			if (!target && defend && ally.x === defend.x && ally.y === defend.y) ally.allyMovingToDefend = false;
			//`LightAlly.speed()` moves at 2x only while Wandering back to the hero,
			//uncommanded and more than one tile away (`PowerOfMany.java`); the ghost and
			//shadow clone share the shape (see each comment above).
			if (returningFast) this.pendingMonsterTurnCost = 0.5;
			//`ShadowAlly.glyphLevel()` + `Char.speed()` (R123): the clone may borrow the hero's Swiftness/Flow/Bulk
			//for a move, at the clone's own cell; the turn cost is the inverse of the whole speed product.
			if (ally.allyKind === 'shadowClone') {
				const glyphSpeed = shadowCloneGlyphSpeed(this, ally);
				if (glyphSpeed !== 1) this.pendingMonsterTurnCost = (returningFast ? 0.5 : 1) / glyphSpeed;
			}
		} else if (!target && defend && ally.allyMovingToDefend) {
			//`DirectableAlly.Wandering.act()`: if it cannot move closer to the ordered post it
			//gives up and defends where it stands (`defendingPos = pos; movingToDefendPos = false`).
			ally.allyDefendCell = { x: ally.x, y: ally.y };
			ally.allyMovingToDefend = false;
		}
	},

	/** `Char.speed()`'s Swiftness/Flow/Bulk leg for ShadowAlly (tag `v3.3.8`). Java queries
	 * each glyph in order and `ShadowAlly.glyphLevel()` consumes a fresh Int(4) for every
	 * query, even at CLONED_ARMOR rank 0. The aura superclass share is bounded by two cells;
	 * LifeLinkSpellBuff is not represented by this port. The speed particles are also omitted,
	 * but their Float draws are kept where Java emits them so later combat/loot RNG stays aligned. */
	shadowCloneArmorSpeedMultiplier(this: DungeonScene, clone: Creature): number {
		const auraShare = this.hero.buffs['auraProtection'] !== undefined
			&& Roguelike.chebyshevDistance(clone, this.hero) <= 2;
		const sharedLevel = (glyph: string): number => {
			const roll = runDrawInt(0, 4);
			//Hero.glyphLevel() still returns worn/BodyForm levels during MagicImmune;
			//Armor.proc() has its own MagicImmune gate, but Char.speed() does not.
			const bodyGlyph = this.trinityForm === 'body' && this.trinityTurns > 0 && this.trinityBodyGlyph === glyph;
			const heroLevel = (this.armorGlyphActive() && this.armorGlyph === glyph) || bodyGlyph
				? (this.armorId != null ? this.armorLevel : 0) : -1;
			return shadowCloneGlyphLevel(roll, this.talentRank('cloned_armor'), heroLevel, auraShare ? heroLevel : -1);
		};
		const distances = this.pathfinder.distanceMap({ x: clone.x, y: clone.y });
		const hasNearbyEnemy = this.creatures.some((creature) => Char.isMob(creature)
			&& distances[this.level.index(creature.x, creature.y)]! <= 3);
		const swiftnessLevel = sharedLevel('swiftness');
		// `Swiftness.speedBoost()` draws its omitted particle count before Flow's glyphLevel query.
		if (swiftnessLevel >= 0 && !hasNearbyEnemy) runDrawFloat(1 + swiftnessLevel / 5);
		const flowLevel = sharedLevel('flow');
		// `Flow.speedBoost()` likewise draws its particle count before Bulk's glyphLevel query.
		if (flowLevel >= 0 && this.level.get(clone.x, clone.y) === WATER) runDrawFloat(1 + flowLevel / 2);
		const bulkLevel = sharedLevel('bulk');
		return shadowCloneArmorSpeedMultiplier({
			swiftnessLevel, flowLevel, bulkLevel, hasNearbyEnemy,
			inWater: this.level.get(clone.x, clone.y) === WATER,
			inDoor: this.doors.isDoor(clone.x, clone.y),
			glyphMultiplier: this.armorProcMultiplier(clone),
		});
	},

	/** `ShadowAlly.stealth()`'s Obfuscation share; every newly-noticed clone query draws Int(4). */
	shadowCloneStealth(this: DungeonScene, clone: Creature): number {
		const auraShare = this.hero.buffs['auraProtection'] !== undefined
			&& Roguelike.chebyshevDistance(clone, this.hero) <= 2;
		const roll = runDrawInt(0, 4);
		const bodyGlyph = this.trinityForm === 'body' && this.trinityTurns > 0 && this.trinityBodyGlyph === 'obfuscation';
		const heroLevel = (this.armorGlyphActive() && this.armorGlyph === 'obfuscation') || bodyGlyph
			? (this.armorId != null ? this.armorLevel : 0) : -1;
		const level = shadowCloneGlyphLevel(roll, this.talentRank('cloned_armor'), heroLevel, auraShare ? heroLevel : -1);
		return shadowCloneObfuscationStealth(level, this.armorProcMultiplier(clone));
	},

	/** Java `Char.isImmune()` always calls `glyphLevel(Brimstone.class)`; each call has ShadowAlly's Int(4). */
	shadowCloneBrimstoneImmune(this: DungeonScene, clone: Creature): boolean {
		const roll = runDrawInt(0, 4);
		const bodyGlyph = this.trinityForm === 'body' && this.trinityTurns > 0 && this.trinityBodyGlyph === 'brimstone';
		const heroLevel = (this.armorGlyphActive() && this.armorGlyph === 'brimstone') || bodyGlyph
			? (this.armorId != null ? this.armorLevel : 0) : -1;
		const auraShare = this.hero.buffs['auraProtection'] !== undefined
			&& Roguelike.chebyshevDistance(clone, this.hero) <= 2;
		return shadowCloneGlyphLevel(roll, this.talentRank('cloned_armor'), heroLevel, auraShare ? heroLevel : -1) >= 0;
	},

	/** Silent ally teardown for `PrismaticImage.Wandering`'s return-to-guard (no death,
	 * no loot, no log line - Java `destroy()`s plus a teleport effect; the effect has
	 * no seam here, stated in PORT_COVERAGE.md). */
	destroyAlly(this: DungeonScene, ally: Creature): void {
		this.scheduler.remove(ally);
		this.creatures.splice(this.creatures.indexOf(ally), 1);
		this.sprite(ally).destroy();
		this.spriteFor.delete(ally.id);
	},

	/** `PrismaticImage.die()`'s non-chasm branch: the killing blow starts the 5-turn
	 * healable fade (`deathTimer = 5` plus the PARALYSED sprite state, which this
	 * port's fade branch in `takeAllyTurn` already honors) instead of destroying the
	 * actor. Runs at the same damage boundary as the mirror fade below, *before*
	 * any death bookkeeping - and only for combat damage through `attack()`: chasm
	 * falls and other direct `kill()` paths stay real deaths, exactly like Java's
	 * `cause == Chasm.class` carve-out. */
	enterPrismaticFade(this: DungeonScene, target: Creature, damage: number): boolean {
		if (!Char.isAlly(target) || target.allyKind !== 'prismatic' || damage <= 0) return false;
		if (target.prismaticFade !== undefined || target.hp > 0) return false;
		target.hp = 0;
		target.prismaticFade = PRISMATIC_FADE_TURNS;
		this.showDamage(target, damage);
		return true;
	},

	/** `PrismaticGuard.act()` (`actors/buffs/PrismaticGuard.java`, tag `v3.3.8`): regen
	 * plus the hatch check, once per spent turn. The `PowerOfMany` turns have no
	 * system here (no Cleric spells), so that half is always zero. Hatching spends
	 * the pool (Java `detach()`s); a hatch with no free neighbour keeps the guard,
	 * exactly like Java's `bestPos == -1` spend path.
	 */
	tickPrismaticGuard(this: DungeonScene, turns: number): void {
		if (this.hero.prismaticGuardHp === undefined) {
			delete this.hero.buffs['prismaticGuard'];
			return;
		}
		const max = prismaticGuardMaxHp(this.progression.level);
		const steps = Math.max(1, Math.round(turns));
		for (let n = 0; n < steps; n++) {
			//`HP += 0.1f` while hurt and `Regeneration.regenOn()` (the boss-arena lock).
			const pool = Math.min(max, (this.hero.prismaticGuardHp ?? 0) + (this.regenOn() ? 0.1 : 0));
			this.hero.prismaticGuardHp = pool;
			addBuff(this.hero, 'prismaticGuard', 9999);
			if (this.hatchPrismaticImage(pool)) return;
			if (this.hero.prismaticGuardHp === undefined) return;
		}
	},

	tryDefaultAllyPlaceSwap(this: DungeonScene, ally: Creature): boolean {
		//Java's Char.interact() refuses this swap for an unsafe destination: the
		//hazard gate (`canDefaultPlaceSwap`, Char.java 247-251), either IMMOVABLE
		//character (264-267), or either character's Paralysis/Roots/Vertigo
		//(284-288). The LARGE/openSpace gate at 253-257 has no counterpart here -
		//this port has no LARGE property (documented Divergence, R066). A refusal
		//returns true with no spend, exactly like Java's bare `return true`.
		const allowed = canDefaultPlaceSwap({
			allyCellPassable: this.level.passable(ally.x, ally.y),
			heroFlying: this.hero.buffs['levitation'] !== undefined,
			heroImmovable: false,
			allyImmovable: ally.allyKind === 'ward' || ally.allyKind === 'lotus'
				|| (ally.kind !== undefined && IMMOVABLE_KINDS.has(ally.kind)),
			heroParalysed: charParalysed(this.hero.buffs),
			allyParalysed: (ally.buffs['paralysis'] ?? 0) > 0,
			heroRooted: (this.hero.buffs['roots'] ?? 0) > 0,
			allyRooted: (ally.buffs['roots'] ?? 0) > 0,
			heroVertigo: (this.hero.buffs['vertigo'] ?? 0) > 0,
			allyVertigo: (ally.buffs['vertigo'] ?? 0) > 0,
		});
		if (!allowed) return true;
		const heroFrom = { x: this.hero.x, y: this.hero.y };
		const allyFrom = { x: ally.x, y: ally.y };
		this.hero.x = allyFrom.x; this.hero.y = allyFrom.y;
		ally.x = heroFrom.x; ally.y = heroFrom.y;
		//Java's Sprite.move() animates this inherited swap. This port moves the two
		//sprites immediately, as its existing ally-warp swap does; no teleport flare.
		this.sprite(this.hero).position.set(allyFrom.x * TILE, allyFrom.y * TILE);
		this.sprite(ally).position.set(heroFrom.x * TILE, heroFrom.y * TILE);
		this.fov.update(this.hero.x, this.hero.y, this.viewRadius());
		this.refresh();
		//Char.java 298: `c.spend(1 / c.speed())` - the hero pays its ordinary action
		//cost (this port's blanket `1/speed()` model, the same expression a plain
		//step pays), NOT the adapter's attack rate: Furor/augment/weapon delay never
		//touch non-attacks in Java either. 305's `hero.busy()` (`ready = false`) is
		//what a consumed turn implies here already; 300-303's Freerunner Momentum
		//credit lands in `momentumGainStack` just below (R115). The flag marks the step handled so the
		//move adapter reports it spent, and tells the interact dispatch (in
		//`takeHeroTurn`) to skip `finishFreeHeroAction`: `awaitHeroInput` re-arms
		//input after the spend instead.
		//`Char.java` 300-303 (tag v3.3.8): a completed place-swap credits Freerunner
		//Momentum exactly like a step (`Buff.affect(Momentum.class).gainStack()`).
		this.momentumGainStack();
		this.actionSpentTurn = true;
		this.spendHeroTurn(this.getActionTurnCostMod());
		return true;
	},

	/** The hatch half of the guard turn: returns true when an image spawned (the
	 * pool is spent). Closest live visible enemy first, Java's three state
	 * exclusions as this port's proxies (sleeping; unalerted wanderers via
	 * `seesHero`/`lastSeen`/fleeing - the hunting row's own alerted notion;
	 * `invulnerability` for `isInvulnerable(PrismaticImage.class)`), hatching
	 * inside Chebyshev 5, into the free passable non-chasm neighbour closest
	 * (Euclidean, Java's `trueDistance`) to that enemy. Mind-vision-only enemies
	 * are NOT excluded: the hero FOV carries potion reveals indistinguishably
	 * (stated in PORT_COVERAGE.md).
	 */
	hatchPrismaticImage(this: DungeonScene, pool: number): boolean {
		let closest: Creature | undefined;
		let best = Infinity;
		for (const c of this.creatures) {
			if (!Char.isMob(c) || c.hp <= 0) continue;
			if (!this.fov.isVisible(c.x, c.y)) continue;
			if (c.sleeping || c.buffs['invulnerability'] !== undefined) continue;
			if (!c.seesHero && c.lastSeen === undefined && !c.fleeing) continue;
			const d = Roguelike.chebyshevDistance(this.hero, c);
			if (d < best) { best = d; closest = c; }
		}
		if (!closest || best >= PRISMATIC_HATCH_RANGE) return false;
		//`PathFinder.NEIGHBOURS8` order (top-left row first), so Euclidean ties keep
		//Java's pick under the strict `<` comparison in `prismaticSpawnCell`.
		const neighbours: ReadonlyArray<readonly [number, number]> = NEIGHBOURS8;
		const candidates: { x: number; y: number; distance: number }[] = [];
		for (const [dx, dy] of neighbours) {
			const x = this.hero.x + dx, y = this.hero.y + dy;
			if (!this.level.passable(x, y) || this.isChasmCell(x, y) || this.creatureAt(x, y)) continue;
			candidates.push({ x, y, distance: Char.trueDistance({ x, y }, closest) });
		}
		const at = prismaticSpawnCell(candidates);
		if (!at) return false;
		this.spawnPrismaticImage(at, Math.floor(pool));
		delete this.hero.prismaticGuardHp;
		delete this.hero.buffs['prismaticGuard'];
		return true;
	},

	/** `MirrorImage.damage()`: a mirror has no durability and fades on the first positive
	 * damage event, regardless of whether ordinary armor/HP resolution would be lethal. */
	fadeMirrorOnDamage(this: DungeonScene, target: Creature, damage: number): boolean {
		if (!Char.isAlly(target) || target.allyKind !== 'mirror' || damage <= 0) return false;
		this.showDamage(target, damage);
		this.kill(target);
		return true;
	},

	/** Java allies run their own `Char.fieldOfView`, not the player's current FOV. Using the
	 * hero's visibility here made a Mirror Image blind to a monster beside it whenever the
	 * hero was looking away, while also granting it knowledge through walls revealed by a
	 * mapping effect. This local FOV keeps the existing compact ally orders but gives them the
	 * correct information boundary. `radius` is the ally's own sight range where it has one
	 * (the spirit hawk's `viewDistance`); the fallback is Java's `Mob.viewDistance` (8),
	 * not the hero's radius - the hero's shrinks under darkness, Yog's gloom, the
	 * Halls cap and grows with Farsight, none of which touches an ally's own eyes.
	 * (The shared hero/monster sight radius elsewhere is a separate, documented
	 * simplification.)
	 *
	 * `Mob.chooseEnemy()`'s `intelligentAlly` clause is honoured here too: a DirectableAlly
	 * (`GhostHero`, `HawkAlly`, `LightAlly`, `ShadowAlly`) and `PrismaticImage` never pick a
	 * `SLEEPING` or `WANDERING` mob as a target. The port has no explicit state machine, so
	 * sleeping is the real flag and "wandering" is the inverse of the alerted set the rest of
	 * the AI reads (`seesHero`, a live `lastSeen` trail, `fleeing`), plus the bosses/turret,
	 * which Java leaves in `HUNTING` from spawn.
	 */
	visibleAllyHostiles(this: DungeonScene, ally: Creature, radius = 8): Creature[] {
		const allyFov = new Roguelike.FieldOfView(this.level);
		allyFov.update(ally.x, ally.y, radius);
		const intelligent = ally.allyKind !== undefined && INTELLIGENT_ALLY_KINDS.has(ally.allyKind);
		//`CrystalSpire` is `Alignment.NEUTRAL`: Java's allies never pick it as an enemy.
		//A hidden Mimic is `state = PASSIVE` and disguised as a chest, so no ally targets it
		//(Java's `mob.state != mob.PASSIVE` clause, which applies to every ally).
		return this.creatures.filter((c) => Char.isMob(c) && c.kind !== 'crystalSpire' && c.hp > 0 && allyFov.isVisible(c.x, c.y)
			&& !(c.kind === 'mimic' && c.mimicRevealed === false)
			&& (!intelligent || this.isAlertedHostile(c)));
	},

	/** The port's proxy for `Mob.state != WANDERING && Mob.state != SLEEPING`, for the
	 * `intelligentAlly` target filter above. */
	isAlertedHostile(this: DungeonScene, hostile: Creature): boolean {
		if (hostile.sleeping === true) return false;
		if (hostile.seesHero === true || hostile.lastSeen !== undefined || hostile.fleeing === true) return true;
		//Bosses, minibosses and the sentry never enter Java's WANDERING state in this port's
		//modeled fights, so an ally may target them before they have noticed the hero.
		return hostile.boss === true || hostile.miniboss === true || hostile.kind === 'sentry';
	},

	/** The spirit hawk's own `viewDistance` for the current talent ranks. */
	spiritHawkViewDistance(this: DungeonScene): number {
		return spiritHawkViewDistance(this.talentRank('eagle_eye'));
	},

	/**
	 * `Level.updateFieldOfView(hero, heroFOV)`'s ally-vision union (tag `v3.3.8`): while updating
	 * the *hero's* field of view the level also recomputes each of a set of allies' own views and
	 * ORs them in - the list there is `WandOfWarding.Ward`, `WandOfRegrowth.Lotus`,
	 * `SpiritHawk.HawkAlly` and `PowerOfMany`'s buff - so a hawk sees for the Huntress exactly as
	 * the ability's own description promises, and its scouting is what reveals the floor ahead.
	 *
	 * Only the hawk is wired here: the port's wards and lotus carry no per-ally view distance of
	 * their own yet (Java gives a ward 4 cells and a lotus 1), so adding them would be guessing at
	 * numbers nothing else in this port checks. Recorded in `PORT_COVERAGE.md`.
	 */
	shareAllyVision(this: DungeonScene): void {
		const hawk = this.spiritHawk();
		if (!hawk) return;
		const allyFov = new Roguelike.FieldOfView(this.level);
		allyFov.update(hawk.x, hawk.y, this.spiritHawkViewDistance());
		for (const cell of allyFov.visible) {
			//`FogOfWar` here reads visibility alone (`lightAt` is unused), and Java's union carries
			//visibility alone too - so the hawk's cells join both sets without a light entry.
			this.fov.visible.add(cell);
			this.fov.explored.add(cell);
		}
	},

	/**
	 * `SpiritHawk.HawkAlly.act()` (tag `v3.3.8`): the hawk's turn. It flies, has `viewDistance`
	 * cells of sight and `baseSpeed` cells of movement, but `attacksAutomatically = false` - left
	 * to itself it only follows the hero (or the cell it was directed to) and never picks a fight.
	 * A hero who re-casts the ability on the hawk gives it a standing order instead, and that
	 * order is what makes it attack.
	 *
	 * Java's `timeRemaining` counts down by the actor time the hawk spends (`spend()`, which is
	 * `1/speed` per step and a full `TICK` when it has nowhere to go); at zero it dies and
	 * interrupts the hero. This port spends through the same `pendingMonsterTurnCost` hook the
	 * rest of the scheduler uses, so a speed-2 hawk genuinely takes two turns per hero turn.
	 */
	takeSpiritHawkTurn(this: DungeonScene, ally: Creature): void {
		//Java's expiry check opens the turn (`if (timeRemaining <= 0) { die(null); hero.interrupt(); }`),
		//so the hawk acts right up to the turn that empties its clock and dies on the next one.
		if ((ally.spiritHawkTime ?? SPIRIT_HAWK_LIFESPAN) <= 0) {
			//Java calls `Dungeon.hero.interrupt()` right after the expiry `die(null)`, cancelling
			//the hero's rest/away travel. This port's stand-in for `Hero.interrupt()` is dropping
			//the queued auto-travel destination - the same shape `YogDzewa.act()`'s aiming-turn
			//interrupt and the Talisman of Foresight warning use (it has no rest-until-healed).
			this.travelTarget = null;
			this.kill(ally);
			return;
		}
		const speed = spiritHawkSpeed(this.talentRank('swift_spirit'));
		const ordered = ally.allyTargetChar !== undefined && ally.allyTargetChar.hp > 0 ? ally.allyTargetChar : undefined;
		//`attacksAutomatically = false`: with no order the hawk has no targets at all, so the
		//shared `takeAllyTurn` branch's "nearest visible hostile" would be an auto-hunt Java
		//deliberately denies it. An order is also the only thing that puts the hawk in HUNTING.
		const hostiles = ordered ? this.visibleAllyHostiles(ally, this.spiritHawkViewDistance()) : [];
		const target = ordered ?? hostiles[0];
		const defend = ally.allyDefendCell;
		const destination = target ?? defend ?? this.hero;
		//`spend(time)` is the actor time this turn costs the hawk, and `HawkAlly.spend()` takes the
		//same amount off `timeRemaining`: `1 / speed()` per step, a full `TICK` when it has nowhere
		//to go. A faster hawk therefore expires in fewer *turns* as well as moving further in each,
		//which is Java's own behaviour rather than an oversight to correct.
		let spent = 1;
		if (target && Roguelike.chebyshevDistance(ally, target) === 1) {
			if (this.attack(ally, target)) this.applyGoForTheEyes(target);
			spent = 1 / speed;
		} else {
			//Where the hawk would rather be: its ordered target, the ordered cell, or the hero.
			//It stays put once it has arrived at any of them (Java's `getCloser` returning false
			//falls through to a full `TICK` of waiting).
			const shouldMove = target !== undefined
				? Roguelike.chebyshevDistance(ally, target) > 1
				: defend !== undefined
					? ally.x !== defend.x || ally.y !== defend.y
					: Roguelike.chebyshevDistance(ally, this.hero) > 2;
			if (shouldMove) {
				const blocked = new Set(this.creatures.filter((c) => c !== ally && c !== destination)
					.map((c) => this.level.index(c.x, c.y)));
				this.eternalFireBlockedInto(blocked);
				const next = this.pathfinder.find({ x: ally.x, y: ally.y }, { x: destination.x, y: destination.y }, { blocked })[0];
				if (next) {
					const from = { x: ally.x, y: ally.y };
					this.moveTo(ally, next);
					this.leaveDoor(from.x, from.y, ally);
					spent = 1 / speed;
				}
			}
		}
		ally.spiritHawkTime = (ally.spiritHawkTime ?? SPIRIT_HAWK_LIFESPAN) - spent;
		this.pendingMonsterTurnCost = spent;
	},

	/** `HawkAlly.attackProc()`'s `GO_FOR_THE_EYES`: a landed hawk bite blinds the target, and at
	 *  ranks 3 and 4 also cripples it. Called only for a hit, matching Java's proc. */
	applyGoForTheEyes(this: DungeonScene, target: Creature): void {
		const effect = goForTheEyesEffect(this.talentRank('go_for_the_eyes'));
		if (effect.blindness > 0) addBuff(target, 'blindness', effect.blindness);
		if (effect.cripple > 0) addBuff(target, 'cripple', effect.cripple);
	},

	/** `WandOfLivingEarth.onZap()` creates the guardian once RockArmor reaches its
	 * `armorToGuardian()` threshold. The Java actor consumes the stored armor as HP and
	 * appears in the closest free neighbour of the zap target. */
	maybeSummonEarthGuardian(this: DungeonScene, target: { x: number; y: number }, aggro?: Creature): void {
		if (this.livingEarthArmor < 8 + 4 * this.livingEarthWandLevel) return;
		//Java: an empty collision cell hosts the guardian itself; an occupied one sends it to the passable, unoccupied
		//`NEIGHBOURS9` cell with the smallest `trueDistance` to the hero (first found wins ties). With none free the zap
		//returns without spawning or detaching the armor.
		let cell: { x: number; y: number } | undefined = this.level.passable(target.x, target.y) && !this.creatureAt(target.x, target.y) ? { x: target.x, y: target.y } : undefined;
		for (let dy = -1; dy <= 1 && !cell; dy++) {
			for (let dx = -1; dx <= 1; dx++) {
				const c = { x: target.x + dx, y: target.y + dy };
				if (!this.level.inside(c.x, c.y) || !this.level.passable(c.x, c.y) || this.creatureAt(c.x, c.y)) continue;
				const dist = (p: { x: number; y: number }) => Char.trueDistance(p, this.hero);
				if (!cell || dist(c) < dist(cell)) cell = c;
			}
		}
		if (!cell) return;
		const guardian = this.spawnMonster('earthGuardian', cell, false, undefined, true, 'earthGuardian');
		guardian.earthGuardianWandLevel = this.livingEarthWandLevel;
		guardian.earthGuardianDefense = Math.floor((this.progression.level + 4) / 2);
		guardian.maxHp = guardian.earthGuardianWandLevel * 8 + 16;
		guardian.hp = Math.min(guardian.maxHp, this.livingEarthArmor);
		guardian.accuracy = 2 * guardian.earthGuardianDefense + 5;
		guardian.evasion = guardian.earthGuardianDefense;
		guardian.damage = [2, 4 + Math.floor(this.depth / 2)];
		guardian.armor = earthGuardianArmorRange(guardian.earthGuardianWandLevel, isChallengeEnabled('no_armor'));
		this.livingEarthArmor = 0;
		if (aggro && !Char.isAlly(aggro)) guardian.earthGuardianAggro = aggro;
		this.say(t('port.log.wandlivingearth'), 'positive');
	},

	/** `EarthGuardian.Wandering.act()`: when no enemy remains in its sight, the guardian
	 * returns its current HP to RockArmor and disappears. While an enemy is visible it uses
	 * the ordinary allied melee/pathing loop, with the Java-derived stats set at summon. */
	takeEarthGuardianTurn(this: DungeonScene, guardian: Creature): void {
		const hostiles = this.visibleAllyHostiles(guardian)
			.sort((a, b) => Roguelike.chebyshevDistance(guardian, a) - Roguelike.chebyshevDistance(guardian, b));
		//`EarthGuardian.aggro()`: the foe the wand last hit is fought first while it is still alive and in sight.
		const aggro = guardian.earthGuardianAggro;
		const target = aggro && aggro.hp > 0 && hostiles.includes(aggro) ? aggro : hostiles[0];
		if (!target) {
			this.livingEarthWandLevel = Math.max(this.livingEarthWandLevel, guardian.earthGuardianWandLevel ?? 0);
			this.livingEarthArmor = Math.min(2 * (8 + 4 * this.livingEarthWandLevel), this.livingEarthArmor + guardian.hp);
			//`EarthGuardian.Wandering.act()` (`WandOfLivingEarth.java:472`, tag v3.3.8): banking
			//the armor back is followed by `Dungeon.hero.sprite.centerEmitter().burst(EarthParticle.ATTRACT,
			//8 + wandLevel/2)` on the hero before `destroy()`/`sprite.die()` - the rock returning
			//to its owner. Java reads the guardian's own `wandLevel` field, hence the `?? 0` off
			//`earthGuardianWandLevel` rather than the scene's accumulated `livingEarthWandLevel`.
			const wandLevel = guardian.earthGuardianWandLevel ?? 0;
			if (this.fov.isVisible(this.hero.x, this.hero.y)) {
				spawnEarthBurst(this.effectLayer, this.effectBursts, this.hero.x, this.hero.y,
					'attract', 8 + Math.floor(wandLevel / 2));
			}
			this.kill(guardian);
			return;
		}
		if (Roguelike.chebyshevDistance(guardian, target) === 1) {
			this.attack(guardian, target);
			return;
		}
		const blocked = new Set(this.creatures.filter((c) => c !== guardian && c !== target).map((c) => this.level.index(c.x, c.y)));
		this.eternalFireBlockedInto(blocked);
		const next = this.pathfinder.find({ x: guardian.x, y: guardian.y }, { x: target.x, y: target.y }, { blocked })[0];
		if (next) {
			const from = { x: guardian.x, y: guardian.y };
			this.moveTo(guardian, next);
			this.leaveDoor(from.x, from.y, guardian);
		}
	},

	/** `WandOfWarding.Ward.zap()`: an always-hit ranged attack followed by the real tier
	 * lifetime/self-damage rule. The actor is immovable in practice because wards do not
	 * enter the movement branch above; its compact ally turn only fires at visible hostiles. */
	takeWardTurn(this: DungeonScene, ward: Creature): void {
		const target = this.visibleAllyHostiles(ward)
			.filter((creature) => Roguelike.chebyshevDistance(ward, creature) <= 8)
			.sort((a, b) => Roguelike.chebyshevDistance(ward, a) - Roguelike.chebyshevDistance(ward, b))[0];
		if (target) {
			//`WandOfWarding.Ward` is itself one of `AntiMagic.RESISTS`' listed source classes -
			//`Char.damage()` zeroes this hit for a MagicImmune target the same way it does for
			//every other RESISTS-listed source; the zap still counts against the ward's own
			//lifetime, matching Java charging `wardTotalZaps` regardless of the hit landing.
			if (!target.magicImmune) {
				const wandLevel = ward.wardWandLevel ?? 0;
				const damage = runDrawNormal(2 + wandLevel, 8 + 4 * wandLevel);
				//`Ward.zap()` calls `target.damage(damage, this)` (tag `v3.3.8`): retain
				//the already-rolled, armor-bypassing magical hit in the common damage boundary.
				//Defer death until after the ward's target-wake effect below, as this caller does.
				this.applyCharacterDamage(target, damage, {
					pierceArmor: true, cause: 'foe', magical: true, deferKill: true,
				});
				target.sleeping = false;
				if (target.hp <= 0) this.kill(target);
			//`Ward.zap()` (tag `v3.3.8`): `if (enemy.isAlive()) Wand.wandProc(enemy, wandLevel, 1)` -
			//the shared talent tail runs on the surviving target, a MagicImmune one included
			//(its zeroed damage still leaves it alive in Java).
			if (target.hp > 0) this.wandZapProc(target, ward.wardWandLevel ?? 0, 1);
			}
			ward.wardTotalZaps = (ward.wardTotalZaps ?? 0) + 1;
			//`WardSprite.zap()`'s own-sprite burst + RAY sample (see
			//`simulation/deathBursts.ts`) plus the attacker flash - the same
			//one-frame `colorAdd` pulse `showDamage` triggers on a landed hit
			//(`CharSprite.flash()`), fired on the ward itself here since Java's
			//`attacker.sprite.flash()` means the zapping ward, not the target.
			this.flashCreature(ward);
			this.playDeathBursts(wardZapBursts(), ward.x, ward.y);
			//`Beam.DeathRay(s, e)` (`WardSprite.zap()`, tag `v3.3.8`): a 0.5s fading/thinning
			//DeathRay from the ward's own cell centre to the target's, drawn every zap regardless
			//of whether the hit actually landed (`magicImmune` still zeroes the damage above,
			//never the beam) - through `dungeonScene.ts`'s `zapBeam` helper over MWG's `Beams`.
			this.zapBeam((ward.x + 0.5) * TILE, (ward.y + 0.5) * TILE, (target.x + 0.5) * TILE, (target.y + 0.5) * TILE, 0.5, 0x88ccff, true);
		}
		const tier = ward.wardTier ?? 1;
		if (tier <= 3) {
			if ((ward.wardTotalZaps ?? 0) >= (MWL_WAND_WARD_RULES[tier]?.zapLimit ?? 0)) this.kill(ward);
		} else {
			//`WandOfWarding.Ward.zap()` damages itself with `damage(5/6/7, this)`
			//(tag `v3.3.8`): Ward inherits Char.damage despite being an NPC. The shared
			//dispatch preserves that exception and defers death until this turn ends.
			this.applyCharacterDamage(ward, MWL_WAND_WARD_RULES[tier]?.selfDamage ?? 0, {
				pierceArmor: true, cause: 'foe', deferKill: true,
			});
			if (ward.hp <= 0) this.kill(ward);
		}
	},
};
