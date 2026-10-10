import { runDrawInt, runDrawNormal, runEndureBonus, runShuffle } from '../../../adapters/gameSimulation';
import { heroWeaponStrReq } from '../strengthGear';
import type { DungeonScene } from '../../dungeonScene';
import { Game, Roguelike, reducedMotion } from 'mwg';
import { activeChallengeCount } from '../../../challenges';
import { effectiveInterfaceSize, hudZoom } from '../../../ui/interfaceMode';
import { exoticRecycleAlternatives } from '../../../items/alchemy';
import { HOLSTER_RECHARGE_BASE, NORMAL_RECHARGE_BASE, ownsBag } from '../../../items/bags';
import { abilityFlatBoost, accrueWeaponCharge, counterAbilityRefund, gainWeaponCharge, preciseAssaultAccuracy, spendWeaponCharge, weaponAbilityChargeCost, weaponAbilityFor, weaponChargeCap } from '../../../items/weaponAbilities';
import { runAttackResolution } from '../../../adapters/attackSimulation';
import { Char } from '../../../simulation/charState';
import { simulationRandom } from '../../../adapters/mwgRandom';
import { ringEnergyMultiplier } from '../../../items/ringModifiers';
import { has, t, titleCase } from '../../../i18n/index';
import { SPD_STATUS_COLOR } from '../../../ui/spdTheme';
import { type LogLevel } from '../../../ui/gameLog';
import { Terrain } from '../../../spdLevelGen/paintLevel';
import { runState } from '../../../runState';
import { spawnShadowBurst } from '../../../ui/effectBursts';
import { ARMOR_CHARGE_START, armorAbilitiesFor } from '../../../armorAbilities';
import { endureBankedDamage, endureDamageTaken, endureEndingBonus } from '../../../simulation/warriorAbilities';
import { ratsistanceFactor, useRatmogrifyFlow, type RatmogrifyContext } from '../../../simulation/ratmogrify';
import { markRingTypesKnown, ringTypesKnownFor, thiefsIntuitionKnownIds } from '../../../simulation/ringKnow';
import { markMindFormItemDiscovered } from '../../../items/mindFormDiscovery';
import { potionKindsKnownFor } from '../../../items/potionKnow';
import { BADGE_DEFS, BADGE_ICON, badgeDescriptionKey } from '../../../badges';
import { Cat, randomUsingDefaults, type GenItem } from '../../../items/generator';
import { MISSILE_MAX_DURABILITY, TIPPED_DART_BY_SEED } from '../../../items/missiles';
import { weaponCombat } from '../../../items/catalog';
import { roseGhostAttackSkill } from '../../../items/rose';
import { gainSpareWandCharge } from '../../../simulation/spareWands';
import { equipWand as equipInventoryWand, type EquipWandContext } from '../../../items/equipWand';
import { imbueStaffLevel, setStaffImbue, staffCurseChargePool, staffImbueFor, wandTypeFromSource } from '../../../items/wands';
import { WAND_KEYS } from '../../../i18n/spdKeys';
import { lethalHasteDuration } from '../../../talentEffects';
import { showChoiceWindow, showConfirmWindow } from '../../../ui/portWindows';
import { passiveIdDisabled, shardMarkReady } from '../passiveId';
import { useChalice as useArtifactChalice, useCloak as useArtifactCloak, useHourglass as useArtifactHourglass, useKingsCrown as useArtifactKingsCrown, type ArtifactActionContext } from '../../../items/artifactActions';
import { applyScrollEffect, readScrollFlow } from '../../../items/scrollEffects';
import { openAlchemyRecipes } from '../../../items/alchemy';
import { useReturningBeaconFlow } from '../../../items/beacon';
import { rollUnstableSpellScroll, useCurseInfusionFlow, useFeatherFallFlow, useMagicalInfusionFlow, usePhaseShiftFlow, useReclaimTrapFlow, useRecycleFlow, useTelekineticGrabFlow, useWildEnergyFlow, type CastBase, type CurseInfusionContext, type FeatherFallContext, type InfusionBase, type PhaseShiftContext, type ReclaimTrapContext, type RecycleContext, type TargetedSpellAim, type TelekineticGrabContext, type WildEnergyContext } from '../../../items/spells';
import { equipArmor as equipInventoryArmor, equipRing as equipInventoryRing, equipWeapon as equipInventoryWeapon, type GearEquipmentContext, type RingEquipmentContext } from '../../../items/equipment';
import { itemDisplayName as resolveItemDisplayName, type ItemDisplayContext } from '../../../items/displayName';
import { canSurpriseAttack } from '../../../items/strReq';
import { FLOOR, TILE, TRAP, WALL, type TrapKind } from '../../../dungeonConstants';
import { layoutBossBar } from '../../../ui/bossBar';
import { addBuff, reigniteBuff, type Creature, type GroundItem } from '../../../combat';
import { BOSS_KINDS, MINIBOSS_KINDS, type AnyMonsterId, type MonsterId } from '../../../monsters';
import { placeAttackIndicator } from '../attackIndicatorScene';

/** DungeonScene methods, moved verbatim from `dungeonScene.ts` (group `weaponSpellsGear`). Each takes the scene as `this`;
 * `dungeonScene.ts` merges them back onto the class prototype. */
export const weaponSpellsGearMethods = {
	/**
	 * `MeleeWeapon` ability modifiers on the hero's next attack (`src/items/weaponAbilities.ts`):
	 * a pending ability-attack forces the hit and adds Java's flat `dmgBoost` after the
	 * roll multiplier (consumed win or lose - the swing is spent either way), a spinning
	 * flail forces the hit with `spins*(8+2*level)` flat for as long as its tracker runs
	 * (never consumed by the swing - only expiry clears it), and `Sword Dance` adds its
	 * x1.5 accuracy while up. Ordinary attacks pass through untouched.
	 */
	resolveHeroAbilityAttack(this: DungeonScene, attacker: Creature, defender: Creature, surprise: boolean, accFactor: number, damageMultiplier: number): { hit: boolean; damage: number } {
		let force = surprise;
		let acc = accFactor;
		let mult = damageMultiplier;
		let boost = 0;
		//`TransmogRat.damageRoll()` (tag `v3.3.8`): a transformed non-ally deals
		//`damage *= 0.9^RATSISTANCE`. It rides the attack's damage multiplier rather than the
		//roll itself (Java truncates the transformed roll to int first; this port's float
		//pipeline rounds once at the end, so a `.5` boundary can differ by 1 - the same
		//standing simplification every other multiplier here already carries). Permanent
		//allies are excluded by the `isAlly` gate, matching Java's `!allied` check.
		if (Char.isFoe(attacker) && attacker.ratmogrifiedTurns !== undefined) {
			mult *= ratsistanceFactor(this.talentRank('ratsistance'));
		}
		if (attacker === this.hero) {
			if (this.abilityForceHit) force = true;
			if (this.abilityDamageMult !== 1) mult *= this.abilityDamageMult;
			//`Hero.attack(enemy, dmgMulti, dmgBoost, ...)`: the flat boost lands after the
			//roll multiplier, before armor - the framework owns the roll, so it is added
			//here on a hit instead of inside it.
			boost = this.abilityDamageBoostNext;
			if (this.spinSpins > 0) {
				force = true;
				boost += this.spinSpins * abilityFlatBoost(8, 2, this.degradedLevel(this.weaponLevel), this.weaponAugment, false);
			}
			if (this.swordDanceTurns > 0) acc *= 1.5;
			//`Hero.attackSkill()`: `wep.accuracyFactor` (the class's `ACC`: hand axe 1.32, mace 1.28, sickle 0.68, ...)
			//multiplies a melee swing's skill; a thrown weapon reads the missile's own factor instead.
			if (attacker.attackMode !== 'throw') {
				acc *= weaponCombat(this.weaponMeleeKey(), this.weaponTier, 0).accuracy;
			}
			//`Talent.PRECISE_ASSAULT` (`Hero.attackSkill`, tag `v3.3.8`): 2x/5x/infinite
			//at 1/2/3 on the first normal attack after a weapon ability, consumed once.
			//Java carves out a "do nothing" branch while a Flail spin is active (the
			//tracker survives untouched until spin ends) rather than treating a spin
			//swing as the consuming hit.
			if (this.preciseAssaultReady && this.spinSpins <= 0) {
				acc *= preciseAssaultAccuracy(this.talentRank('precise_assault'));
				this.preciseAssaultReady = false;
			}
		}
		//`DriedRose.GhostHero.attackSkill()` and `MechWeapon.accuracyFactor()` (DriedRose.java,
		//tag v3.3.8): the ghost reads the hero's current level and its own weapon class per swing.
		const roseGearSwing = attacker.allyKind === 'ghost' && attacker.roseWeapon !== undefined && attacker.attackMode !== 'throw';
		const originalRoseAccuracy = roseGearSwing ? attacker.accuracy : undefined;
		if (roseGearSwing) {
			attacker.accuracy = roseGhostAttackSkill(this.progression.level);
			acc *= weaponCombat(attacker.roseWeapon!.sourceClass, attacker.roseWeapon!.tier, attacker.roseWeapon!.level).accuracy;
		}
		let roll: ReturnType<typeof runAttackResolution>;
		try { roll = runAttackResolution(attacker, defender, simulationRandom, false, force, acc, mult); }
		finally { if (originalRoseAccuracy !== undefined) attacker.accuracy = originalRoseAccuracy; }
		if (roll.hit && Char.isHero(attacker)) {
			//Combo strike's window counts melee AND thrown hits (`ability_desc`: "melee or
			//thrown weapons" - the throw path reaches this same choke point on a hero copy,
			//which is why this keys on `isHero` rather than the hero reference). Landed hits
			//feed no charge: Java's `Charger` accrues over time only (`Charger.act()`),
			//never per hit - see `tickWeaponAbility`.
			this.recentHitClocks.push(this.heroActionClock);
		}
		if (attacker === this.hero) {
			//The swing's flat boost is spent either way, and so is the force-hit - but a
			//harvest whose strike misses keeps its bleeding for the next landed hit, exactly
			//like Java's `HarvestBleedTracker` (afflicted before the attack, converted on
			//the next `damage()` that runs). Spinning is the other exception: every swing
			//while the tracker runs stays forced and boosted - only `tickWeaponAbility`'s
			//expiry clears it.
			this.abilityForceHit = false;
			this.abilityDamageMult = 1;
			this.abilityDamageBoostNext = 0;
		}
		return { hit: roll.hit, damage: roll.hit ? roll.damage + boost : roll.damage };
	},

	/**
	 * The Duelist's T-key weapon ability (`MeleeWeapon` overrides, tag `v3.3.8`): spends 1
	 * charge from the `Charger` meter (partial-first, gated on `charges + partial >= cost`)
	 * and runs the ability's effect - damage strikes auto-target the nearest visible enemy,
	 * while sneak aims through the `TargetingController` like Java's cell selector. Magnitudes are each weapon's
	 * own `ability_desc` (see `weaponAbilities.ts`); sneak and the charged shot are free
	 * (`hero.next()`), guard and spin cost the turn, and damage strikes ride their own
	 * attack's turn. An armed `COUNTER_ABILITY` tracker refunds `rank*0.375` after the
	 * spend (`afterAbilityUsed`) instead of discounting it.
	 */
	useWeaponAbility(this: DungeonScene, skipMonk = false): void {
		//The Berserker's ability is `Berserk.doAction()` (the action button).
		if (this.subclass() === 'berserker') {
			this.rageAction();
			return;
		}
		//A Monk has two ability sets (`MonkEnergy`'s floating button and the weapon's own): the key asks which.
		if (this.subclass() === 'monk_sub' && !skipMonk && !this.abilityAimTarget) {
			showChoiceWindow(this.gameWindows, t('port.action.ability'), t('actors.buffs.monkenergy.desc', { 0: Math.trunc(this.monk.energy), 1: this.monkEnergyCap() }), [
				{ label: t('actors.buffs.monkenergy.action'), onPick: () => this.openMonkMenu() },
				{ label: t('items.weapon.melee.meleeweapon.ac_ability'), onPick: () => this.useWeaponAbility(true) },
			]);
			return;
		}
		//The Gladiator's T-key opens `WndCombo` (`Combo.doAction()`); the weapon abilities below are the Duelist's.
		if (this.subclass() === 'gladiator') {
			this.openComboMenu();
			return;
		}
		//Java's `MeleeWeapon.execute(AC_ABILITY)`: a non-Duelist with an equipped weapon
		//does nothing at all (no message) - the T-key is dead for every other class.
		//(The port always has a weapon wielded, so the unequipped/swift-equip branches
		//are vacuous here.)
		if (this.heroClass !== 'duelist') return;
		const def = weaponAbilityFor(this.weaponSourceClass, this.weaponId);
		if (!def) {
			this.say(t('port.log.noweaponability'));
			return;
		}
		//Java's `STRReq() > STR` gate (`ability_low_str`) runs before the charge check,
		//for every ability including the self-cast ones below. That catalogue key
		//postdates this port's strings, so the fully-translated generic
		//`ability_cant_use` speaks for it ("can't use that ability right now").
		if (heroWeaponStrReq(this) > (this.hero.str ?? 0)) {
			this.say(t('items.weapon.melee.meleeweapon.ability_cant_use'), 'negative');
			return;
		}
		//Java's `baseChargeUse`: 1 for every ability, 0 only inside the flail's spin and
		//the swords' free re-cleave windows. Surprise gates heavy blow's *bonus* only
		//(`Mace.heavyBlowAbility`), never its cost. The counter state is read for the
		//post-spend refund below (`afterAbilityUsed`).
		const counterArmed = this.hero.buffs['counterAbility'] !== undefined;
		const counterRank = this.talentRank('counter_ability');
		const cost = weaponAbilityChargeCost(def.kind, {
			cleaveFree: this.cleaveFreeTurns > 0,
			spinning: this.spinSpins > 0,
		});
		if (!spendWeaponCharge({ charges: this.weaponCharge, partial: this.weaponPartialCharge }, cost)) {
			this.say(t('port.log.lowweaponcharge'), 'negative');
			return;
		}
		switch (def.kind) {
			case 'sneak': {
				//`Dagger.sneakAbility(hero, target, maxDist, invisTurns, wep)` (tag `v3.3.8`,
				//blade 3 / dirk 4 / dagger 5 in each weapon's own call): the aimed cell must
				//be within `maxDist` path-steps, in `heroFOV`, unoccupied, with the hero
				//unrooted - else the `ability_target_range`/`ability_occupied` warnings.
				//Those two keys postdate this port's catalogue, so the controller's own
				//refusal line speaks for them (stated, not silent). The charge spends only
				//on a legal confirm (`beforeAbilityUsed` runs after validation in Java too);
				//cancelling is free. Free (`hero.next()`). Nuance: the flood is the port's
				//passable-only map where Java floods `passable|avoid`, so a path that only
				//exists through avoid cells reads one step shorter here.
				const maxDist = def.blinkRange ?? 5;
				this.beginAiming({
					range: maxDist,
					validate: (cell) => {
						if (this.hero.buffs['roots'] !== undefined) return false;
						//MWG's flood marks unreachable cells -1 where Java uses MAX_VALUE,
						//so the bound must exclude negatives explicitly.
						const distances = this.pathfinder.distanceMap({ x: this.hero.x, y: this.hero.y });
						const pathDistance = distances[this.level.index(cell.x, cell.y)] ?? -1;
						return pathDistance >= 0 && pathDistance <= maxDist
							&& this.fov.isVisible(cell.x, cell.y)
							&& this.creatureAt(cell.x, cell.y) === null;
					},
					onConfirm: (cell) => {
						this.takeAbilityCharge(cost);
						this.refundCounterAbility(counterArmed, counterRank);
						this.armPreciseAssault();
						this.armCombinedLethality();
						//`invisTurns = 2+buffedLvl()`, applied as `prolong(Invisibility,
						//invisTurns-1)` (never shortens an existing cloak).
						reigniteBuff(this.hero, 'invisibility', 1 + this.weaponLevel);
						//Java teleports then observes, updates the fog and re-checks visible
						//mobs; `teleportHeroTo` moves the sprite and brings FOV/fog with it.
						this.teleportHeroTo(cell.x, cell.y);
						this.say(t('port.log.weaponsneak'), 'positive');
					},
				});
				return;
			}
			case 'spin': {
				//Java checks the 3-spin cap before `beforeAbilityUsed`: a refused spin
				//spends nothing. The first spin costs 1, further spins are free.
				if (this.spinSpins >= (def.maxSpins ?? 3)) {
					this.say(t('items.weapon.melee.flail.spin_warn'), 'negative');
					return;
				}
				this.takeAbilityCharge(cost);
				this.refundCounterAbility(counterArmed, counterRank);
				this.armPreciseAssault();
				this.armCombinedLethality();
				this.spinSpins += 1;
				this.spinTurns = 3;
				this.say(t('port.log.weaponspin', { spins: this.spinSpins }), 'positive');
				this.spendHeroAction(1);
				return;
			}
			case 'guard': {
				this.takeAbilityCharge(cost);
				this.refundCounterAbility(counterArmed, counterRank);
				this.armPreciseAssault();
				this.armCombinedLethality();
				//`Greatshield`: `3+buffedLvl()`; `RoundShield`: `5+buffedLvl()` - and the
				//window is infinite evasion (`Hero.defenseSkill`), not one negated hit.
				this.guardTurns = (this.weaponMeleeKey() === 'roundshield' ? 5 : 3) + this.degradedLevel(this.weaponLevel);
				this.syncHeroFromStats();
				this.say(t('port.log.weaponguard'), 'positive');
				this.spendHeroAction(1);
				return;
			}
			case 'swordDance': {
				this.takeAbilityCharge(cost);
				this.refundCounterAbility(counterArmed, counterRank);
				this.armPreciseAssault();
				this.armCombinedLethality();
				this.swordDanceTurns = 3 + this.degradedLevel(this.weaponLevel);
				this.say(t('port.log.sworddance'), 'positive');
				return;
			}
			case 'defensiveStance': {
				this.takeAbilityCharge(cost);
				this.refundCounterAbility(counterArmed, counterRank);
				this.armPreciseAssault();
				this.armCombinedLethality();
				this.defensiveStanceTurns = 3 + this.degradedLevel(this.weaponLevel);
				this.syncHeroFromStats();
				this.say(t('port.log.defensivestance'), 'positive');
				return;
			}
			case 'chargedShot': {
				//Readying the shot is free (`hero.next()` in `Crossbow`), and re-readying
				//while armed is refused (`ability_cant_use`) - the charge is not spent twice.
				if (this.chargedShotArmed) {
					this.say(t('items.weapon.melee.meleeweapon.ability_cant_use'), 'negative');
					return;
				}
				this.takeAbilityCharge(cost);
				this.refundCounterAbility(counterArmed, counterRank);
				this.armPreciseAssault();
				this.armCombinedLethality();
				this.chargedShotArmed = true;
				this.say(t('port.log.chargedshot'), 'positive');
				return;
			}
			default: {
				//Damage strikes run through the next attack's own modifiers: force the hit
				//(every strike is `INFINITE_ACCURACY`), add Java's flat `dmgBoost`, and
				//stage the riders. Java opens a cell selector for the target
				//(`cleaveAbility(hero, target, ...)` takes the chosen cell); this routes
				//through the same `TargetingController` seam the throw and sneak already
				//use: confirm latches `abilityAimTarget` and re-enters, so the resolution
				//below still owns every mutation and turn cost. Cancelling spends nothing
				//- Java's `beforeAbilityUsed` (the charge spend) runs after validation,
				//inside the attack callback, so the spend stays below. Allies cannot be
				//struck, matching melee; the two catalogue-postdating refusal keys speak
				//through the controller's own line, as with sneak.
				//Aim reach is Java's `canAttack`: adjacent for reach-1 weapons, 2 for
				//spear/glaive spike, 3 for the whip's lash (its RCH).
				const range = def.kind === 'spike' ? 2 : def.kind === 'lash' ? 3 : 1;
				const validTarget = (candidate: Creature): boolean => Char.isMob(candidate)
					&& candidate.hp > 0 && this.fov.isVisible(candidate.x, candidate.y)
					&& Roguelike.canTarget(this.level, this.hero, candidate, { range })
					//Lunge is a gap-closer: Java refuses below distance 2 and while rooted
					//(`ability_target_range` + shake). The aim simply offers no such cell.
					&& (def.kind !== 'lunge' || (Roguelike.chebyshevDistance(this.hero, candidate) >= 2
						&& this.hero.buffs['roots'] === undefined));
				if (!this.abilityAimTarget) {
					if (!this.creatures.some(validTarget)) {
						this.say(t('port.log.noweapontarget'), 'negative');
						return;
					}
					this.beginAiming({
						range,
						validate: (cell) => {
							const candidate = this.creatureAt(cell.x, cell.y);
							return !!candidate && validTarget(candidate);
						},
						onConfirm: (cell) => {
							this.abilityAimTarget = this.creatureAt(cell.x, cell.y);
							this.useWeaponAbility();
						},
					});
					return;
				}
				const target = this.abilityAimTarget;
				this.abilityAimTarget = null;
				if (!target) {
					this.say(t('port.log.noweapontarget'), 'negative');
					return;
				}
				if (def.kind === 'retribution' && this.hero.hp * 2 >= this.hero.maxHp) {
					this.say(t('port.log.retributionunready'), 'negative');
					return;
				}
				if (def.kind === 'spike' && Roguelike.chebyshevDistance(this.hero, target) < 2) {
					this.say(t('port.log.spiketoorange'), 'negative');
					return;
				}
				this.takeAbilityCharge(cost);
				this.refundCounterAbility(counterArmed, counterRank);
				this.abilityForceHit = true;
				this.abilityDamageMult = 1;
				this.lastAbilityAttack = def.kind;
				const effWeaponLevel = this.degradedLevel(this.weaponLevel);
				const flatBoost = (spec: { base: number; perLevel: number; roundSum: boolean }): number =>
					abilityFlatBoost(spec.base, spec.perLevel, effWeaponLevel, this.weaponAugment, spec.roundSum);
				if (def.kind === 'heavyBlow') {
					//`Mace.heavyBlowAbility`: no bonus damage unless the attack is a
					//surprise (`dmgBoost = 0`). Surprise here is the port's own test
					//(sleeping/unseen/invisible, `canSurpriseAttack` gated), the same one
					//`attack()` uses - daze lands regardless.
					const gate = canSurpriseAttack({
						thrown: false,
						unarmed: false,
						flail: false,
						heroStr: this.hero.str ?? 0,
						weaponTier: this.weaponTier,
						weaponLevel: this.weaponLevel,
					});
					const surprised = gate && (target.sleeping === true || target.seesHero === false
						|| this.hero.buffs['invisibility'] !== undefined);
					if (surprised && def.flatBoost) this.abilityDamageBoostNext = flatBoost(def.flatBoost);
					this.abilityDazeNext = true;
				} else if (def.kind === 'harvest') {
					//`Sickle.harvestAbility`: multi 0, the flat amount replaces the damage
					//and is applied as bleeding with it.
					if (def.flatBoost) {
						this.abilityDamageMult = 0;
						this.abilityHarvestNext = flatBoost(def.flatBoost);
						this.abilityDamageBoostNext = this.abilityHarvestNext;
					}
				} else if (def.flatBoost) {
					this.abilityDamageBoostNext = flatBoost(def.flatBoost)
						* (def.kind === 'comboStrike'
							? this.consumeComboWindow()
							: 1);
				}
				//Spike knocks back (`ability_desc`); lunge only steps the hero forward - neither
			//lunge desc mentions knockback, so it stages none.
			if (def.kind === 'spike') this.abilityKnockbackNext = true;
				//Runic slash stages the enchant-proc-chance boost the strike's own hit
				//consumes (`RunicSlashTracker`); the old double `heroOnHit(0)` re-proc is
				//gone, and so is the phantom x4 damage (Java's multi is 1, boost 0).
				if (def.kind === 'runicSlash') this.abilityRunicBonus = 3 + 0.5 * effWeaponLevel;
				if (def.kind === 'lunge') this.stepToward(target);
				this.attack(this.hero, target);
				//`afterAbilityUsed` runs after the strike, not before - see `armPreciseAssault`'s
				//own comment for why that ordering alone keeps this strike from boosting itself.
				this.armPreciseAssault();
				this.armCombinedLethality();
				if (target.hp <= 0) this.onAbilityKill(def.kind);
				//A non-killing cleave ends the free re-cleave window (`CleaveTracker`
				//detaches on both paths in `Sword.cleaveAbility`).
				if (def.kind === 'cleave' && target.hp > 0) this.cleaveFreeTurns = 0;
				if (def.kind === 'lash') this.lashOthers(target);
				//Killing cleaves and retributions are free (`hero.next()`); every other
				//strike spends the attack turn.
				if (!((def.kind === 'cleave' || def.kind === 'retribution') && target.hp <= 0)) {
					this.spendHeroAction(1);
				}
				return;
			}
		}
	},

	/** Cleave's kill refund (`ability_desc`: a killing cleave re-casts free within 5 turns), plus
	 * `MeleeWeapon.onAbilityKill()` (`MeleeWeapon.java:231-236`, tag `v3.3.8`): an enemy killed by a
	 * weapon ability (or a Harvest bleed, `Bleeding.java:121`) grants Lethal Haste's `GreaterHaste`
	 * `2 + 2*points` - no cooldown, unlike the `Mob.die()` half (`lethalHasteOnKill`). The port's
	 * single `haste` buff stands in for `GreaterHaste`, kept at the longer of the two. */
	onAbilityKill(this: DungeonScene, kind: string): void {
		if (kind === 'cleave') this.cleaveFreeTurns = 5;
		const rank = this.talentRank('lethal_haste');
		if (rank > 0) this.hero.buffs['haste'] = Math.max(this.hero.buffs['haste'] ?? 0, lethalHasteDuration(rank));
	},

	/** Applies `beforeAbilityUsed`'s partial-first spend. The gate in `useWeaponAbility`
	 * already refused unaffordable costs, so this always succeeds. */
	takeAbilityCharge(this: DungeonScene, cost: number): void {
		const spent = spendWeaponCharge({ charges: this.weaponCharge, partial: this.weaponPartialCharge }, cost);
		if (spent) {
			this.weaponCharge = spent.charges;
			this.weaponPartialCharge = spent.partial;
		}
		//`beforeAbilityUsed`'s `AGGRESSIVE_BARRIER` half (`MeleeWeapon.java` 160-164,
		//tag `v3.3.8`): at half HP or below, using a weapon ability grants 1+2/rank
		//shield. This used to fire on the class special (`useSpecial`) instead, from
		//before this scene had a real T-key ability path at all - Java fires it here,
		//on ability use specifically, so it moved with the path's arrival.
		const barrierRank = this.talentRank('aggressive_barrier');
		if (barrierRank > 0 && this.hero.hp / this.hero.maxHp <= 0.5) {
			this.grantHeroShield(1 + 2 * barrierRank, this.hero.maxHp);
		}
	},

	/** `Sai.comboStrikeAbility`: the strike reads the tracker's recent hits, then the
	 * tracker detaches - firing consumes the window, so back-to-back combos need fresh
	 * hits. Returns the recent-hit count for the flat `boostPerHit*recentHits`. */
	consumeComboWindow(this: DungeonScene): number {
		const recent = this.recentHitClocks.filter((clock) => this.heroActionClock - clock <= 5).length;
		this.recentHitClocks.length = 0;
		return recent;
	},

	/** `afterAbilityUsed`'s `COUNTER_ABILITY` half: refund `rank*0.375` and detach. */
	refundCounterAbility(this: DungeonScene, armed: boolean, rank: number): void {
		if (!armed) return;
		const cap = this.weaponChargeCapNow();
		const gained = gainWeaponCharge(
			{ charges: this.weaponCharge, partial: this.weaponPartialCharge },
			counterAbilityRefund(rank),
			cap,
		);
		this.weaponCharge = gained.charges;
		this.weaponPartialCharge = gained.partial;
		delete this.hero.buffs['counterAbility'];
	},

	/** `afterAbilityUsed`'s `Talent.PRECISE_ASSAULT` half: arms `PreciseAssaultTracker` so the
	 * hero's *next* normal attack gets 2x/5x/infinite accuracy at 1/2/3
	 * (`MeleeWeapon.accuracyFactor()`, via `preciseAssaultAccuracy`) -
	 * consumed in `resolveHeroAbilityAttack`. Callers for a damage-strike ability must invoke
	 * this *after* that strike's own `attack()` call resolves (matching Java's real
	 * `afterAbilityUsed` position, at the end of the attack callback): the tracker does not
	 * exist yet during the strike that arms it, so there is no separate "not this weapon"
	 * guard to reproduce here - simple call-order does the same job. Every other ability kind
	 * never attacks on its own, so calling this alongside `refundCounterAbility` is safe. */
	armPreciseAssault(this: DungeonScene): void {
		if (this.talentRank('precise_assault') > 0) this.preciseAssaultReady = true;
	},

	/** `afterAbilityUsed`'s `Talent.COMBINED_LETHALITY` half (`MeleeWeapon.java` 206-213,
	 * tag `v3.3.8`): with the talent taken, using a weapon ability stores the attacking
	 * weapon on the tracker for one turn (`hero.cooldown()`); using an ability with a
	 * *different* weapon while it is armed only clears it ("we triggered the talent, so
	 * remove the tracker" - no execute fires there, the execute lives in `attack()`).
	 * Identity is the weapon object (`tracker.weapon == this`), so the port compares the
	 * equipped instance id, falling back to the bag id for uninstanced starting gear.
	 * Called at every `armPreciseAssault` site: for damage strikes that is after the
	 * strike's own `attack()` (Java's real `afterAbilityUsed` position), so a strike
	 * with a different weapon tests the *old* tracker first and re-arms after, exactly
	 * like Java's strike -> `afterAbilityUsed` order. */
	armCombinedLethality(this: DungeonScene): void {
		//`MeleeWeapon.afterAbilityUsed()` runs for every weapon ability, so the Monk's Combined Energy half rides here too.
		this.monkCombinedEnergyWeaponUsed();
		if (this.talentRank('combined_lethality') <= 0) return;
		const key = this.weaponInstanceId ?? this.weaponId;
		const stored = this.clAbilityWeaponInstanceId ?? this.clAbilityWeaponClass;
		if (this.clAbilityTurns <= 0 || stored === null || stored === undefined || stored === key) {
			this.clAbilityWeaponClass = this.weaponId;
			this.clAbilityWeaponInstanceId = this.weaponInstanceId;
			this.clAbilityTurns = 1;
		} else {
			this.clAbilityTurns = 0;
			this.clAbilityWeaponClass = null;
			this.clAbilityWeaponInstanceId = undefined;
		}
	},

	/** `Whip.lashAbility` (tag `v3.3.8`): the same `hero.attack(ch, 1, 0,
	 * INFINITE_ACCURACY)` against every enemy `hero.canAttack` reaches - whip RCH 3,
	 * all guaranteed (not just the closest), no extra damage. The staging resets on
	 * every swing, so each follow-up re-arms its own force-hit below. */
	lashOthers(this: DungeonScene, primary: Creature): void {
		for (const other of this.creatures.filter((c) => c !== primary && !c.isHero && !c.isNPC && c.hp > 0
			&& Roguelike.chebyshevDistance(this.hero, c) <= 3 && this.fov.isVisible(c.x, c.y))) {
			this.abilityForceHit = true;
			this.attack(this.hero, other);
		}
	},

	/** Steps the hero one cell toward a lunge target (the `Katana`/`Rapier` advance). */
	stepToward(this: DungeonScene, target: Creature): void {
		const dx = Math.sign(target.x - this.hero.x);
		const dy = Math.sign(target.y - this.hero.y);
		const at = { x: this.hero.x + dx, y: this.hero.y + dy };
		if ((dx !== 0 || dy !== 0) && this.level.passable(at.x, at.y) && !this.creatureAt(at.x, at.y)) {
			this.moveTo(this.hero, at);
		}
	},

	/**
	 * Ticks the weapon-ability windows once per spent hero turn: spin, re-cleave, guard,
	 * both stances decay; the charge meter accrues over the turn per `Charger.act()`
	 * (see `accrueWeaponCharge`); combo strike's window reads the action clock, not a
	 * counter.
	 */
	tickWeaponAbility(this: DungeonScene, turnCost: number): void {
		this.heroActionClock += turnCost;
		this.spinTurns = Math.max(0, this.spinTurns - turnCost);
		if (this.spinTurns <= 0) this.spinSpins = 0;
		this.cleaveFreeTurns = Math.max(0, this.cleaveFreeTurns - turnCost);
		this.guardTurns = Math.max(0, this.guardTurns - turnCost);
		this.tickComboParry(turnCost);
		this.tickMonk(turnCost);
		const hadStance = this.defensiveStanceTurns > 0;
		this.swordDanceTurns = Math.max(0, this.swordDanceTurns - turnCost);
		this.defensiveStanceTurns = Math.max(0, this.defensiveStanceTurns - turnCost);
		if (hadStance && this.defensiveStanceTurns <= 0) this.syncHeroFromStats();
		//`CombinedLethalityAbilityTracker`: detaches when its duration hits zero
		//(Java's FlavourBuff expiry); the execute tail normally consumes it one-shot,
		//and it ticks down if it survives the hit.
		if (this.clAbilityTurns > 0) {
			this.clAbilityTurns = Math.max(0, this.clAbilityTurns - turnCost);
			if (this.clAbilityTurns <= 0) { this.clAbilityWeaponClass = null; this.clAbilityWeaponInstanceId = undefined; }
		}
		//`Charger.act()` accrue over the spent turn (scaled by its cost, the same
		//convention the armor-Charger port uses for multi-turn actions).
		const accrued = accrueWeaponCharge(
			{ charges: this.weaponCharge, partial: this.weaponPartialCharge },
			{
				cap: this.weaponChargeCapNow(),
				champion: this.subclass() === 'champion',
				weaponRechargingRank: this.talentRank('weapon_recharging'),
				recharging: this.hero.buffs['recharging'] !== undefined,
				artifactRecharge: this.artifactRechargeTurns > 0,
				regenOn: this.regenOn(),
			},
			turnCost,
		);
		this.weaponCharge = accrued.charges;
		this.weaponPartialCharge = accrued.partial;
		this.recentHitClocks = this.recentHitClocks.filter((clock) => this.heroActionClock - clock <= 5);
	},

	weaponChargeCapNow(this: DungeonScene): number {
		return weaponChargeCap(this.progression.level, this.subclass() === 'champion');
	},

	/**
	 * The adapter's own spend path (`heroActions.spendTurn`), for the armor abilities. They are
	 * dispatched on the action table's `free` branch - opening the aim costs nothing, as Java's cell
	 * selector does - so the adapter never begins or spends a turn for them; `useArmorAbility` does
	 * the beginning and this does the spending.
	 *
	 * `freeTurnNext` (Lethal Momentum's earned free turn) is consumed by the *next* hero action
	 * whatever it is, which is why an ability has to go through this rather than calling
	 * `spendHeroTurn` directly - Java's free turn belongs to the hero's very next act.
	 */
	spendHeroAction(this: DungeonScene, turnCost: number): void {
		this.actionSpentTurn = true;
		this.awaitingInput = false;
		if (this.freeTurnNext) {
			this.freeTurnNext = false;
			return;
		}
		this.spendHeroTurn(turnCost);
	},

	/**
	 * `EndureTracker.adjustDamageTaken()`, called from the hero's single incoming-damage boundary
	 * (`absorbHeroDamage`). Java applies this before armor is subtracted for a char attacker and
	 * after it for other sources; this port has one boundary, so it is post-armor for both - stated
	 * in `PORT_COVERAGE.md` as the placement difference. The numbers are Java's: half the incoming
	 * damage, reduced further to 60/68/74/80% by `SHRUG_IT_OFF`, with half the *pre-reduction*
	 * damage banked for the counter-attack.
	 */
	endureAdjustDamageTaken(this: DungeonScene, damage: number): number {
		if (!this.endureEnduring) return damage;
		this.endureBanked += endureBankedDamage(damage);
		return endureDamageTaken(damage, this.talentRank('shrug_it_off'));
	},

	/**
	 * `EndureTracker.damageFactor()`, called once per hero attack: while enduring it does nothing;
	 * afterwards it adds the banked-per-hit bonus and consumes one of the tracker's hits.
	 */
	consumeEndureBonus(this: DungeonScene, damage: number): number {
		const r = runEndureBonus({ enduring: this.endureEnduring, hits: this.endureHits, banked: this.endureBanked, damage });
		this.endureHits = r.hits;
		if (r.windowClosed) this.endureTurns = 0;
		return r.damage;
	},

	/**
	 * `Hero.act()`'s `endEnduring()`, run at the start of the hero's *next* action: the endure
	 * window is the casting turn (three ticks for Endure's own `spendAndNext(3f)`) plus however
	 * long the hero waits, and what was banked in it becomes the counter-attack. Running this at
	 * the end of the casting turn instead would close the window before a single blow landed.
	 *
	 * The banked damage is scaled by `SUSTAINED_RETRIBUTION` (and by `EVEN_THE_ODDS` per hostile
	 * within distance 2) and then split evenly over `1 + SUSTAINED_RETRIBUTION` hits.
	 */
	settleEndure(this: DungeonScene): void {
		if (!this.endureEnduring) return;
		this.endureEnduring = false;
		const sustained = this.talentRank('sustained_retribution');
		const evenTheOdds = this.talentRank('even_the_odds');
		let nearby = 0;
		for (const other of this.creatures) {
			if (!Char.isMob(other) || other.hp <= 0) continue;
			if (Roguelike.chebyshevDistance(this.hero, other) <= 2) nearby++;
		}
		const { perHitBonus, hits } = endureEndingBonus(this.endureBanked, sustained, nearby, evenTheOdds);
		this.endureBanked = perHitBonus;
		this.endureHits = hits;
		if (hits <= 0) this.endureTurns = 0;
	},

	/** `EndureTracker`'s own twelve-turn flavour countdown, on the actor clock - one tick per turn
	 *  the hero spends, whatever they spend it on. Expiry takes the counter-attack with it: in Java
	 *  both numbers live inside the tracker, so when the 12f buff runs out the tracker detaches and
	 *  `damageFactor` is never called again. (`settleEndure` is what reads the flag; the cast's own
	 *  three turns are three of the twelve, as they are in Java - the buff's `act()` ticks while the
	 *  hero is busy.) */
	tickEndureDuration(this: DungeonScene, turnCost: number): void {
		if (this.endureTurns <= 0) return;
		this.endureTurns = Math.max(0, this.endureTurns - turnCost);
		if (this.endureTurns === 0) {
			this.endureEnduring = false;
			this.endureBanked = 0;
			this.endureHits = 0;
		}
	},

	/** `HeroicLeap.DoubleJumpTracker`'s own three-turn countdown. */
	tickDoubleJump(this: DungeonScene, turnCost: number): void {
		if (this.doubleJumpTurns > 0) this.doubleJumpTurns = Math.max(0, this.doubleJumpTurns - turnCost);
	},

	/**
	 * The Rat King's half of `KingsCrown.upgradeArmor(hero, armor, new Ratmogrify())`, reached from
	 * `RatKing.interact()` with the crown already consumed by the exchange. The charge is the real
	 * `Ratmogrify.baseChargeUse` of 50; the ability's three real T4 talents (`RATSISTANCE`,
	 * `RATLOMACY`, `RATFORCEMENTS`, `Ratmogrify.java` 187) act through a `TransmogRat` actor this
	 * port's six-turn transformation does not have, so no tier-4 pool is granted here - that would
	 * hand out points with nothing to spend them on. Recorded as Not ported in `PORT_COVERAGE.md`.
	 */
	grantRatmogrify(this: DungeonScene): void {
		this.armorAbility = 'ratmogrify';
		this.armorCharge = ARMOR_CHARGE_START;
		//The Rat King spends the same crown Java's `upgradeArmor(hero, armor, new Ratmogrify())`
		//does, so the worn armor becomes the class armor here too, not just the ability.
		this.wearClassArmor();
	},

	/** `Ratmogrify.activate` (tag v3.3.8): transform one visible ordinary enemy for six
	 * turns while preserving its combat stats and disabling its specialised AI, make a
	 * transformed enemy a permanent ally (`RATLOMACY`), or spawn ally rats on an empty
	 * field (`RATFORCEMENTS`). The Java implementation uses a cell-targeting window and a
	 * separate TransmogRat actor; this port's action surface has no targeting window or
	 * alternate sprite actor, so it selects the nearest visible enemy and keeps the
	 * original sprite/kind while the state is active, and reads an empty field (no valid
	 * enemy) as the self-cast for the rat pack, since there is no cell picker to aim at
	 * the hero with. All three paths spend the real 50 charge and dispel invisibility.
	 */
	/**
	 * The `Ratmogrify` armor-ability flow lives in `simulation/ratmogrify.ts` as
	 * `useRatmogrifyFlow` behind `RatmogrifyContext` - the file-size refactor's
	 * thirty-second extraction, behavior-identical (zero runtime imports there, per
	 * the simulation confinement rule). The scene only builds the context here.
	 */
	useRatmogrify(this: DungeonScene): boolean {
		return useRatmogrifyFlow(this.ratmogrifyContext());
	},

	ratmogrifyContext(this: DungeonScene): RatmogrifyContext {
		const scene = this;
		return {
			hero: scene.hero,
			creatures: scene.creatures,
			fov: scene.fov,
			level: scene.level,
			creatureAt: (x, y) => scene.creatureAt(x, y) ?? undefined,
			isBossKind: (kind) => kind !== undefined
				&& (BOSS_KINDS.has(kind as MonsterId) || MINIBOSS_KINDS.has(kind as MonsterId)),
			ratmogrifyChargeUse: () => scene.ratmogrifyChargeUse(),
			get armorCharge() { return scene.armorCharge; },
			set armorCharge(charge: number) { scene.armorCharge = charge; },
			talentRank: (id) => scene.talentRank(id),
			shuffle: (items) => runShuffle(items, simulationRandom),
			spawnAwakeAllyRat: (cell) => {
				const rat = scene.spawnMonster('rat', cell, false, undefined, true);
				rat.sleeping = false;
				//`Ratmogrify.java:111` (tag `v3.3.8`) affects every `RATFORCEMENTS` rat with
				//`AscensionChallenge.AscensionBuffBlocker`, exempting these allies from the
				//ascent stat table - without it an ascending hero's own rats would fight at
				//`Rat`'s x10. See `Combatant.ascensionBuffBlocked`.
				rat.ascensionBuffBlocked = true;
			},
			//The flow hands back one of the scene's own creatures, so the cast is exact.
			grantAdrenaline: (target, turns) => { addBuff(target as Creature, 'adrenalineSurge', turns); },
			say: (key, params, level) => scene.say(t(key, params ?? undefined), level),
		};
	},

	/**
	 * `KingsCrown.execute()`'s `AC_WEAR` action (tag `v3.3.8`): worn on the hero's armor, the crown
	 * opens `WndChooseAbility` over the class's three armor abilities - and with nothing worn at all
	 * it refuses with Java's own `naked` line. Wearing it consumes the crown and transforms the
	 * armor in `chooseArmorAbility`/`grantArmorAbility` (the port's `upgradeArmor()`); Java's cancel
	 * row is the panel's own, and leaves the crown in the bag.
	 *
	 * A class whose abilities are not ported yet keeps this item's earlier behaviour - the real
	 * `desc` line - rather than opening a choice with nothing in it (see `armorAbilitiesFor`).
	 */
	useKingsCrown(this: DungeonScene, _instanceId?: string): void {
		if (armorAbilitiesFor(this.heroClass).length === 0) {
			useArtifactKingsCrown({ say: this.say.bind(this) });
			return;
		}
		if (!this.hasCrownableArmor()) {
			this.say(t('items.kingscrown.naked'), 'negative');
			return;
		}
		this.armorChoiceOpen = true;
		this.talentOpen = true;
		this.refresh();
	},

	/**
	 * `TengusMask.execute(WEAR)` (`items/TengusMask.java`, tag `v3.3.8`): opens `WndChooseSubclass`.
	 * The mask is the only way to a subclass in Java - there is no level-13 prompt - so this is the
	 * whole entry point. A hero who already has a subclass has nothing to choose (Java only ever
	 * drops one mask, and it is `unique`). Cancelling leaves the mask in the bag.
	 */
	useTengusMask(this: DungeonScene, _instanceId?: string): void {
		if (this.subclass()) return;
		this.subclassChoiceOpen = true;
		this.talentOpen = true;
		this.refresh();
	},

	/** **The port's own rule, not Java's.** Java's gate is `belongings.armor() == null`, and
	 * `HeroClass.initHero` equips a `ClothArmor` at run start, so in Java the crown works on the
	 * starting cloth (and `naked` is reachable only by unequipping). This port's gear slot always
	 * holds an armor, so it treats its starting cloth as "no armor" - the same convention the Rat
	 * King's exchange has used since before the abilities existed (`src/actors/npcs.ts`, matched to
	 * the `crown_clothes` line's own joke). Recorded as a deliberate divergence in
	 * `PORT_COVERAGE.md`. */
	hasCrownableArmor(this: DungeonScene): boolean {
		return this.armorId !== 'clothArmor' && this.armorId !== 'startingArmor';
	},

	/** `ElixirOfFeatherFall.apply()` (tag `v3.3.8`): consume one alchemical elixir and append
	 * its 50-turn, one-chasm marker. This inventory action spends the hero turn directly. */
	useFeatherFall(this: DungeonScene, instanceId?: string): void {
		useFeatherFallFlow(this.featherFallContext(), instanceId);
	},

	/**
	 * The Feather Fall elixir-use flow lives in `items/spells.ts` behind `FeatherFallContext` -
	 * the file-size refactor's twenty-first extraction (with WildEnergy below),
	 * behavior-identical.
	 */
	featherFallContext(this: DungeonScene): FeatherFallContext {
		const scene = this;
		return {
			...scene.castBase(),
			//Java's ElixirOfFeatherFall.apply()/FeatherBuff.processFall() append and process
			//instances; this run-state map holds one scalar timer, so another use replaces it,
			//and the chasm handler consumes that single marker.
			applyFeatherFall: (duration) => { scene.hero.buffs['featherFall'] = duration; },
		};
	},

	useWildEnergy(this: DungeonScene, instanceId?: string): void {
		useWildEnergyFlow(this.wildEnergyContext(), instanceId);
	},

	/**
	 * `UnstableSpell.onCast()` (`items/spells/UnstableSpell.java`, tag `v3.3.8`):
	 * consume the cube, roll the weighted combat/noncombat scroll pool, and execute
	 * that scroll's ordinary effect and onScrollUsed hooks. The Java generated Scroll
	 * has no backpack entry; `generatedRead` preserves that while allowing its real
	 * effect to use the existing dispatcher.
	 */
	useUnstableSpell(this: DungeonScene, instanceId?: string): void {
		if (!this.bag.find('unstableSpell', instanceId)) return;
		const visibleEnemies = this.creatures.filter((creature) => Char.isMob(creature)
			&& creature.hp > 0 && this.fov.isVisible(creature.x, creature.y)).length;
		const scrollId = rollUnstableSpellScroll(visibleEnemies);
		this.bag.remove('unstableSpell', 1, instanceId);
		this.refresh();
		//`UnstableSpell.onCast()` hands a generated scroll to `doRead()`; if its
		//ScrollOfTransmutation picker is abandoned Java recollects that Scroll from
		//`curItem`. This port's item picker has no cancel callback, so that one
		//abandoned generated scroll is lost (documented in the item coverage row).
		readScrollFlow(this.readScrollContext(), { generatedRead: true, forceItemId: scrollId });
	},

	/**
	 * The WildEnergy self-cast lives in `items/spells.ts` behind `WildEnergyContext` -
	 * the file-size refactor's twenty-first extraction (with FeatherFall above),
	 * behavior-identical.
	 */
	wildEnergyContext(this: DungeonScene): WildEnergyContext {
		const scene = this;
		return {
			...scene.castBase(),
			//`Belongings.charge(1f)` (`Belongings.java`, tag `v3.3.8`): every active
			//`Wand.Charger` receives a full charge grant. `wandCharges` is the wielded
			//pool; individually modeled carried wands each retain their own bank.
			chargeWands: (amount) => {
				scene.wandCharges.refund(amount);
				for (const entry of scene.bag.items) {
					if (entry.id !== 'wand' || entry.instanceId === undefined) continue;
					const spare = entry as typeof entry & { wandCur?: number; wandPartial?: number; wandMax?: number };
					if (spare.wandCur === undefined || spare.wandMax === undefined) continue;
					const state = { cur: spare.wandCur, partial: spare.wandPartial ?? 0, max: spare.wandMax };
					gainSpareWandCharge(state, amount);
					spare.wandCur = state.cur;
					spare.wandPartial = state.partial;
				}
			},
			grantRecharging: (duration) => { addBuff(scene.hero, 'recharging', duration); },
			rechargeArtifacts: (amount) => { scene.applyArtifactRecharge(amount); },
			extendRechargeTurns: (turns) => { scene.artifactRechargeTurns = Math.max(scene.artifactRechargeTurns, turns); },
		};
	},

	/** The seams self-cast buff spells share: the carried spell, the turn, the log. */
	castBase(this: DungeonScene): CastBase {
		const scene = this;
		return {
			onScrollUsed: (factor, chance) => scene.onScrollUsed(factor, chance),
			hasSpell: (id, instanceId) => scene.bag.find(id, instanceId) !== undefined,
			consumeSpell: (id, instanceId) => { scene.bag.remove(id, 1, instanceId); },
			spendTurn: () => { scene.actionSpentTurn = true; scene.spendHeroTurn(1); },
			say: scene.say.bind(scene),
			t,
		};
	},

	/** `TelekineticGrab.affectTarget()` (tag `v3.3.8`): target a heap and pull its contents
	 * into the hero's belongings, with the Java spell's cast cost capped at one turn. Java can
	 * hold several items in one ordinary Heap; this port has one GroundItem per cell, so one
	 * payload is the complete heap representation here. Java refuses chests and FOR_SALE heaps,
	 * which this port represents with `chest`/`forSale`; the existing pickup workflow handles the
	 * ordinary payload conversions (gold, stones, lit bombs, and generated inventory items). The
	 * beacon projectile and pickup-delay animation are not represented by this scene's UI. */
	useTelekineticGrab(this: DungeonScene, instanceId?: string): void {
		useTelekineticGrabFlow(this.telekineticGrabContext(), instanceId);
	},

	/**
	 * The TelekineticGrab aim/confirm flow lives in `items/spells.ts` behind
	 * `TelekineticGrabContext` - the file-size refactor's seventeenth extraction (with
	 * PhaseShift below), behavior-identical.
	 */
	telekineticGrabContext(this: DungeonScene): TelekineticGrabContext {
		const scene = this;
		return {
			...scene.targetedSpellBase(),
			groundItemAt: (x, y) => scene.groundItemAt(x, y),
			grabGroundItem: (x, y) => { scene.pickupGroundItemAt(x, y, true); },
		};
	},

	/** `PhaseShift.affectTarget()` (tag `v3.3.8`): teleport the selected character to a
	 * random free destination and paralyse non-boss characters for Java's standard duration.
	 * Java also resets a hunting Mob to wandering and beckons it toward another destination;
	 * this port has no separate Mob state/beckon system, so the normal post-teleport FOV update
	 * supplies the equivalent loss of the current target. The spell's projectile and teleport
	 * presentation are not represented by this scene's UI. */
	usePhaseShift(this: DungeonScene, instanceId?: string): void {
		usePhaseShiftFlow(this.phaseShiftContext(), instanceId);
	},

	/**
	 * The PhaseShift aim/confirm flow lives in `items/spells.ts` behind
	 * `PhaseShiftContext` - the file-size refactor's seventeenth extraction (with
	 * TelekineticGrab above), behavior-identical.
	 */
	phaseShiftContext(this: DungeonScene): PhaseShiftContext {
		const scene = this;
		return {
			...scene.targetedSpellBase(),
			creatureAt: (x, y) => scene.creatureAt(x, y),
			randomFreeCellNear: (x, y) => scene.randomFreeCell({ x, y }),
			moveCreatureTo: (x, y, cell) => {
				const creature = scene.creatureAt(x, y);
				if (creature) scene.moveTo(creature, cell);
			},
			playTeleportOn: (creature, from, to) => { scene.playTeleportAppear(from, to, creature as Creature); },
			calmCreature: (creature) => {
				const live = creature as Creature;
				live.seesHero = false;
				live.patrolTarget = scene.randomPatrolDestination(live);
			},
			isBossOrMiniboss: (kind) => BOSS_KINDS.has(kind as AnyMonsterId) || MINIBOSS_KINDS.has(kind as AnyMonsterId),
			afflictParalysis: (creature) => { addBuff(creature as Creature, 'paralysis'); },
		};
	},

	/** The seams both targeted-spell flows share: the carried spell, the aimer, the turn. */
	targetedSpellBase(this: DungeonScene): TargetedSpellAim {
		const scene = this;
		return {
			onScrollUsed: (factor, chance) => scene.onScrollUsed(factor, chance),
			hasSpell: (id, instanceId) => scene.bag.find(id, instanceId) !== undefined,
			consumeSpell: (id, instanceId) => { scene.bag.remove(id, 1, instanceId); },
			beginAim: (opts) => scene.beginAiming(opts),
			spendTurn: () => { scene.actionSpentTurn = true; scene.spendHeroTurn(1); },
			say: scene.say.bind(scene),
			t,
		};
	},

	/** `SummonElemental.onCast()` (tag `v3.3.8`): summon an allied newborn elemental in a
	 * free adjacent cell, spending one turn only when a spawn point exists. Java lets the player
	 * imbue the spell with four consumables to choose a mature elemental subtype; this port's
	 * existing actor model has the newborn elemental's fire attack and no spell-imbue picker, so
	 * the default allied newborn is the documented playable subset. Java's temporary ally buff and
	 * summon/teleport particles are likewise not represented by the current actor state. */
		useSummonElemental(this: DungeonScene, instanceId?: string): void {
			const spell = this.summonElementalItem(instanceId);
			if (!spell) return;
			// Real Java's spell has two actions: the cast itself (the item's default use) and `AC_IMBUE`.
			// This port has no action menu, so both are rows of its generic picker, labelled with SPD's
			// own `items.spells.spell.ac_cast` and `items.spells.summonelemental.ac_imbue` strings.
			const castEntry = 'summonElemental-cast', imbueEntry = 'summonElemental-imbue';
			this.openItemPicker(this.itemDisplayName('summonElemental', true, instanceId), [
				{ id: 'summonElemental', instanceId: castEntry, identified: true, quantity: 1 },
				{ id: 'summonElemental', instanceId: imbueEntry, identified: true, quantity: 1 },
			], (entry) => {
				if (entry.instanceId === castEntry) this.castSummonElemental(instanceId);
				else if (entry.instanceId === imbueEntry) this.beginElementalImbue(instanceId);
			});
		},

	/** `ReclaimTrap.affectTarget()` and `ReclaimedTrap` (tag `v3.3.8`): first target a visible,
	 * active trap and store its class while recharging the hero's wand; a later cast redeploys
	 * that class as a concealed active trap and consumes the spell. Java's trap reflection and
	 * `reclaimed` flag collapse here to the closed `TrapKind` union. Trap activation itself stays
	 * in `triggerTrapAt`; a persisted spent-cell set prevents a reclaimed/triggered trap from
	 * firing again. Java's lightning/teleport presentation and Bestiary accounting are absent. */
	useReclaimTrap(this: DungeonScene, instanceId?: string): void {
		useReclaimTrapFlow(this.reclaimTrapContext(), instanceId);
	},

	/**
	 * The ReclaimTrap store/redeploy flow lives in `items/spells.ts` behind
	 * `ReclaimTrapContext` - the file-size refactor's eighteenth extraction, behavior-identical.
	 */
	reclaimTrapContext(this: DungeonScene): ReclaimTrapContext {
		const scene = this;
		return {
			...scene.targetedSpellBase(),
			get carriedTrap() { return scene.reclaimedTrap; },
			trapAt: (x, y) => {
				const index = scene.level.index(x, y);
				if (!scene.trapKinds.has(index) || scene.spentTrapCells.has(index)
					|| scene.secrets.isSecret(x, y)) return null;
				return scene.trapKinds.get(index) ?? null;
			},
			canPlaceTrap: (x, y) => scene.level.passable(x, y)
				&& !scene.isChasmCell(x, y) && !scene.creatureAt(x, y),
			takeTrap: (x, y) => {
				const index = scene.level.index(x, y);
				const kind = scene.trapKinds.get(index);
				if (!kind) return;
				scene.reclaimedTrap = kind;
				scene.spentTrapCells.add(index);
				const trap = scene.portedPaint?.traps.get(index);
				if (trap) trap.active = false;
				scene.wandCharges.refund(1);
			},
			placeTrap: (x, y) => {
				const kind = scene.reclaimedTrap;
				if (!kind) return;
				const index = scene.level.index(x, y);
				scene.trapKinds.set(index, kind);
				scene.spentTrapCells.delete(index);
				scene.level.set(x, y, TRAP);
				if (scene.portedPaint) scene.portedPaint.traps.set(index, { kind, hidden: true, active: true });
				scene.secrets.conceal(x, y, FLOOR, TRAP);
				scene.reclaimedTrap = null;
			},
			refreshTiles: () => { scene.restitchAllTiles(); },
		};
	},

	/** `Recycle.onItemSelected()` (tag `v3.3.8`): replace one carried potion, scroll, seed, or
	 * runestone with a different default-generated item from the same category. Java also accepts
	 * TippedDart and preserves exotic-vs-regular families; neither has a distinct complete item
	 * model here. The generic picker supplies the inventory selection, and the existing generator
	 * plus `generatedInventoryItem` preserve the category's level-stream generation and payload
	 * conversion. The transmuting particles and collection-vs-floor-drop branch are UI-only in
	 * this inventory-sized port, whose bag has no capacity limit. */
	useRecycle(this: DungeonScene, instanceId?: string): void {
		useRecycleFlow(this.recycleContext(), instanceId);
	},

	/**
	 * The Recycle pick/redraw flow lives in `items/spells.ts` behind `RecycleContext` -
	 * the file-size refactor's nineteenth extraction, behavior-identical.
	 */
	recycleContext(this: DungeonScene): RecycleContext {
		const scene = this;
		type Recyclable = { id: string; quantity: number; instanceId?: string; identified?: boolean; sourceClass?: string; tippedSeed?: string };
		const carried = () => scene.bag.items as Recyclable[];
		return {
			onScrollUsed: (factor, chance) => scene.onScrollUsed(factor, chance),
			hasSpell: (id, instanceId) => scene.bag.find(id, instanceId) !== undefined,
			openPicker: (title, entries, onPick) => scene.openItemPicker(title, entries, onPick),
			recyclables: () => carried(),
			findRecyclable: (id, instanceId) => carried().find((item) => item.quantity > 0
				&& item.id === id && (item.instanceId ?? undefined) === (instanceId ?? undefined)) ?? null,
			drawReplacement: (category, source) => {
				//`TippedDart.randomTipped(1)`: a different tip as one fresh unit (level 0, full
				//wear, its own new set) - the same redraw `transmutation.ts`'s `changeTippedDart` uses.
				if (category === 'tippedDart') {
					const current = (source.tippedSeed ?? '').toLowerCase();
					const pool = Object.keys(TIPPED_DART_BY_SEED).filter((seed) => seed !== current);
					const seed = pool[runDrawInt(0, pool.length)]!;
					return {
						id: 'missile_tippeddart', quantity: 1, stackable: true, identified: true, sourceClass: 'TippedDart',
						tippedSeed: seed, level: 0, durability: MISSILE_MAX_DURABILITY, maxDurability: MISSILE_MAX_DURABILITY,
						instanceId: scene.newItemInstanceId('missile'),
					} as NonNullable<GroundItem['item']>;
				}
				if (category === 'exotic') {
					const pool = exoticRecycleAlternatives(source.id);
					return {
						id: pool[runDrawInt(0, pool.length)]!, quantity: 1, stackable: true, identified: source.identified ?? false,
						instanceId: scene.newItemInstanceId(source.id.startsWith('potion') ? 'potion' : 'scroll'),
					} as NonNullable<GroundItem['item']>;
				}
				const deck = category === 'potion' ? Cat.POTION
					: category === 'scroll' ? Cat.SCROLL
						: category === 'seed' ? Cat.SEED : Cat.STONE;
				let generated: GenItem;
				let replacement: NonNullable<GroundItem['item']>;
				do {
					generated = randomUsingDefaults(deck);
					replacement = scene.generatedInventoryItem(generated);
				} while (source.sourceClass !== undefined
					&& (generated.cls.toLowerCase() === source.sourceClass.toLowerCase() || replacement.id === source.id));
				return replacement;
			},
			replaceRecycled: (source, replacement, spellInstanceId) => {
				scene.bag.remove(source.id, 1, source.instanceId);
				scene.bag.remove('recycle', 1, spellInstanceId);
				//The flow only ever hands back the object `drawReplacement` above built, which
				//is the full generated payload narrowed to `RecycledItemView` at the seam.
				scene.bag.add({ ...(replacement as NonNullable<GroundItem['item']>), stackable: true });
			},
			replacementName: (replacement) => scene.itemDisplayName(replacement.id, false, replacement.instanceId),
			refreshPanels: () => { scene.refreshInventoryPanel(); },
			say: scene.say.bind(scene),
			t,
		};
	},

	/** `CurseInfusion.onItemSelected()` (tag `v3.3.8`): curse one carried weapon or armor,
	 * replacing its affix with a real negative pool entry, and grant the one-time infusion
	 * upgrade marker. Java's selector also exposes equipped gear and MagesStaff/SpiritBow;
	 * this port's generic picker exposes only carried weapon/armor/wand payloads, and its
	 * upgrade systems have no separate temporary-bonus field, so the marker is represented by
	 * one persistent level. Java removes that bonus when the curse is cleansed; this port's
	 * cleanse path removes the curse affix but does not yet reverse the level marker. Both
	 * omissions are recorded in PORT_COVERAGE.md rather than hidden in the action. A cursed
	 * staff also runs Java's `MagesStaff.updateWand(true)` charge half through
	 * `infuseStaffCharges` (the level sync is a shared-`weaponLevel` no-op). There is no
	 * Ring-of-Might `updateHT` half to port (R004 sub-clause (c), closed): Java's own branch
	 * is unreachable - `Ring extends KindofMisc`, so no ring passes `usableOnItem` and the
	 * picker never offers one (see `usableForCurseInfusion`, which refuses rings too). */
	useCurseInfusion(this: DungeonScene, instanceId?: string): void {
		useCurseInfusionFlow(this.curseInfusionContext(), instanceId);
	},

	/**
	 * The CurseInfusion pick/curse flow lives in `items/spells.ts` behind
	 * `CurseInfusionContext` - the file-size refactor's twentieth extraction (with
	 * MagicalInfusion below), behavior-identical.
	 */
	curseInfusionContext(this: DungeonScene): CurseInfusionContext {
		const scene = this;
		return {
			...scene.infusionBase(),
			relabelAfterInfusion: (item) => { scene.relabelMissileStack(item); },
			burstShadowUp: () => { scene.burstShadowUp({ x: scene.hero.x, y: scene.hero.y }); },
			//`MagesStaff.updateWand(true)`: the cursed staff's embedded wand grows the
			//shared wielded pool (see `staffCurseChargePool` for the sharing divergences).
			infuseStaffCharges: () => { scene.wandCharges = staffCurseChargePool(scene.wandCharges); },
		};
	},

	/** The seams both infusion pickers share: the carried spell, the picker, the bag. */
	infusionBase(this: DungeonScene): InfusionBase {
		const scene = this;
		type Infusable = { id: string; quantity: number; instanceId?: string; affix?: string; cursed?: boolean; level?: number; identified?: boolean; curseInfusionBonus?: boolean; sourceClass?: string };
		const carried = () => scene.bag.items as Infusable[];
		return {
			onScrollUsed: (factor, chance) => scene.onScrollUsed(factor, chance),
			hasSpell: (id, instanceId) => scene.bag.find(id, instanceId) !== undefined,
			consumeSpell: (id, instanceId) => { scene.bag.remove(id, 1, instanceId); },
			openPicker: (title, entries, onPick) => scene.openItemPicker(title, entries, onPick),
			infusables: () => carried(),
			findInfusable: (id, instanceId) => carried().find((item) => item.quantity > 0
				&& item.id === id && (item.instanceId ?? undefined) === (instanceId ?? undefined)) ?? null,
			itemName: (item) => scene.itemDisplayName(item.id, item.identified ?? false, item.instanceId),
			refreshPanels: () => { scene.refreshInventoryPanel(); },
			say: scene.say.bind(scene),
			t,
		};
	},

	/** `MagicalInfusion.onItemSelected()`/`upgradeItem()` (tag `v3.3.8`): upgrade one
	 * carried upgradable item while preserving an existing weapon enchant or armor glyph.
	 * Java's spell opens the full equipment selector, including equipped gear and every
	 * upgradable item type; this port's generic picker exposes carried weapon, armor, wand,
	 * and ring payloads only. The bag item is upgraded through MWG's affix-aware operation,
	 * which keeps the existing affix instead of rolling a new one. Java's wand-specific
	 * preservation of `curseInfusionBonus` is represented by the payload's ordinary level and
	 * cursed state; the separate temporary bonus has no independent field here. */
	useMagicalInfusion(this: DungeonScene, instanceId?: string): void {
		useMagicalInfusionFlow(this.infusionBase(), instanceId);
	},

	/** `BeaconOfReturning.onCast()`/`setBeacon()`/`returnBeacon()` (tag `v3.3.8`): a
	 * stack remembers one floor and cell, can be reset without consuming a use, and is
	 * consumed only when returning. Same-floor return moves the hero immediately; a
	 * cross-floor return rebuilds the saved floor and places the hero at the remembered
	 * cell. Java has an options window, psychic-aura checks, branch restrictions, pushing
	 * of an occupant, and a dedicated BeaconTracker buff. This port uses the item payload
	 * as the persisted tracker, rejects the unsupported mining branch implicitly, and uses
	 * the existing floor-state transition path; those presentation and edge-case reductions
	 * are recorded in PORT_COVERAGE.md. */
	useBeaconOfReturning(this: DungeonScene, instanceId?: string): void {
		useReturningBeaconFlow(this.beaconFlowContext(), instanceId);
	},

	/** `TimekeepersHourglass.timeFreeze`: freeze automatic actors while hero actions are free. */
	useHourglass(this: DungeonScene, instanceId?: string): void {
		useArtifactHourglass(this.artifactActionContext(), instanceId);
	},

	/** CloakOfShadows.execute()/cloakStealth (tag v3.3.8): toggle invisibility while
	 * consuming one charge every four actor turns. The port has no separate artifact
	 * quickslot, so the inventory row is the action surface; carried artifacts are treated
	 * as equipped, matching the Rogue starting-kit convention already used here. */
	useCloak(this: DungeonScene, instanceId?: string): void {
		useArtifactCloak(this.artifactActionContext(), instanceId);
	},

	/** `ChaliceOfBlood.execute(AC_PRICK)`: see `useChalice`'s own doc comment in
	 * `artifactActions.ts` for the real Java behavior and this port's stated simplifications. */
	useChalice(this: DungeonScene, instanceId?: string): void {
		useArtifactChalice(this.artifactActionContext(), instanceId);
	},

	artifactActionContext(this: DungeonScene): ArtifactActionContext {
		const scene = this;
		return {
			bag: this.bag, hero: this.hero,
			get timeBubbleTurns() { return scene.timeBubbleTurns; }, set timeBubbleTurns(value) { scene.timeBubbleTurns = value; },
			get hourglassFreeze() { return scene.hourglassFreeze; }, set hourglassFreeze(value) { scene.hourglassFreeze = value; },
			get hourglassTurnsToCost() { return scene.hourglassTurnsToCost; }, set hourglassTurnsToCost(value) { scene.hourglassTurnsToCost = value; },
			get cloakStealthTurnsToCost() { return scene.cloakStealthTurnsToCost; }, set cloakStealthTurnsToCost(value) { scene.cloakStealthTurnsToCost = value; },
			spendActivationTurn: () => { scene.armEnhancedRingsFromArtifact(); scene.actionSpentTurn = true; scene.spendHeroTurn(1); },
			flushTimeBubblePresses: this.flushTimeBubblePresses.bind(this), say: this.say.bind(this),
			rollHeroArmorDR: () => runDrawNormal(this.hero.armor[0], this.hero.armor[1]),
			applyHeroDamage: (amount, onHeroDeath) => this.applyCharacterDamage(this.hero, amount, {
				pierceArmor: true, cause: 'trap', onHeroDeath,
			}),
			//`UnstableSpellbook.doReadEffect()`'s real effect application, shared with the
			//Arcane Catalyst's own direct `applyScrollEffect` call - see `useSpellbook`.
			//Identify and Remove Curse live in `readScrollFlow` (they need the bag), not in `applyScrollEffect`, so those
			//two draws take the same free re-read `RecallInscription` uses (`freeRecast`: nothing consumed, no talent procs,
			//`Scroll.doRead()` with `talentChance = 0`); before this they spent the charge and did nothing (R045).
			castScrollEffect: (id) => applyScrollEffect(id, this.scrollEffectsContext())
				|| ((id === 'scrollIdentify' || id === 'scrollCleanse') && readScrollFlow(this.readScrollContext(), { freeRecast: true, forceItemId: id }))
				//the exotic pickers (Enchantment, Metamorphosis, Siren's Song) read as a generated scroll: the choice is made, nothing is spent
				|| ((id === 'scrollEnchantment' || id === 'scrollMetamorphosis' || id === 'scrollSirensSong') && readScrollFlow(this.readScrollContext(), { generatedRead: true, forceItemId: id })),
			heroShielding: () => this.heroShieldPoolTotal(),
			playSound: (name) => runState.audio.cue(name),
			curseBurst: (count) => spawnShadowBurst(this.effectLayer, this.effectBursts, this.hero.x, this.hero.y, count),
			spendTurn: () => { scene.actionSpentTurn = true; scene.spendHeroTurn(1); },
			confirmChalicePrick: (minDmg, maxDmg, chance, onYes) => showConfirmWindow(this.gameWindows, this.itemDisplayName('chalice', true),
				t('items.artifacts.chaliceofblood.prick_warn', { 0: minDmg, 1: maxDmg, 2: chance }).replace(/_/g, ''),
				t('items.artifacts.chaliceofblood.yes'), t('items.artifacts.chaliceofblood.no'), onYes),
			chooseSpellbookScroll: (regularId, exoticId, onPick) => showChoiceWindow(this.gameWindows, t('items.artifacts.unstablespellbook.prompt'), t('items.artifacts.unstablespellbook.read_empowered'),
				[{ label: this.itemDisplayName(regularId, true), onPick: () => onPick(false) }, { label: this.itemDisplayName(exoticId, true), onPick: () => onPick(true) }]),
			//`TimekeepersHourglass.execute()`'s stasis/freeze `WndOptions` (R123); the option
			//labels and prompt are the real item strings.
			chooseHourglassMode: (onPick) => showChoiceWindow(this.gameWindows, this.itemDisplayName('hourglass', true), t('items.artifacts.timekeepershourglass.prompt'),
				[{ label: t('items.artifacts.timekeepershourglass.stasis'), onPick: () => onPick(true) }, { label: t('items.artifacts.timekeepershourglass.freeze'), onPick: () => onPick(false) }]),
			//`Hunger.satisfy(amount)` for the stasis entry feed (the not-starving gate lives
			//with the caller); `GameScene.flash(0x80FFFFFF)` for both hourglass modes.
			get hunger() { return scene.hunger; },
			satisfyHunger: (amount) => { scene.hunger = Math.max(0, scene.hunger - amount); },
			flashWhite: () => { scene.screenFlash = { color: 0xffffff, timeLeft: 0.3, duration: 0.3 }; },
			//`AlchemistsToolkit.execute(AC_BREW)` (R076): `AlchemyScene.assignToolkit(this)` then the
			//alchemy scene - a toolkit session, so the banked charge counts and pays (`viaToolkit`).
			openAlchemyPot: () => {
				const flow = this.alchemyFlowContext();
				flow.viaToolkit = true;
				openAlchemyRecipes(flow);
			},
		};
	},

	cancelHourglassFreeze(this: DungeonScene): void {
		if (!this.hourglassFreeze) return;
		this.hourglassFreeze = false;
		this.timeBubbleTurns = 0;
		this.flushTimeBubblePresses();
	},

	/** `Pickaxe.execute(AC_MINE)`: scan adjacent cells for the first WALL_DECO vein,
	 * spend two turns, turn it into ordinary WALL, and auto-pick up one DarkGold. */
	mineWithPickaxe(this: DungeonScene): void {
		if (!this.canMineCavesWall() || !this.portedPaint) {
			this.say(t('port.log.pickaxenovein'), 'negative');
			return;
		}
		for (const [dx, dy] of Roguelike.neighbourOffsets(8)) {
			const x = this.hero.x + dx, y = this.hero.y + dy;
			if (!this.level.inside(x, y)) continue;
			const cell = this.level.index(x, y);
			if (this.portedPaint.map[cell] !== Terrain.WALL_DECO) continue;
			this.portedPaint.map[cell] = Terrain.WALL;
			this.bag.add({ id: 'darkGold', quantity: 1, stackable: true, identified: true });
			this.say(t('port.log.pickup', { item: t('items.quest.darkgold.name') }), 'positive');
			runState.audio.cue('evoke', 0.7);
			this.actionSpentTurn = true;
			this.spendHeroTurn(2);
			return;
		}
		this.say(t('port.log.pickaxenovein'), 'negative');
	},

	/** `KindofMisc.doEquip()` for a ring: `ring` slot, then `misc`, then a swap window (`items/equipment.ts`). */
	equipRing(this: DungeonScene, id: string, instanceId?: string): void {
		equipInventoryRing(this.ringEquipmentContext(), id, instanceId);
	},

	ringEquipmentContext(this: DungeonScene): RingEquipmentContext {
		const scene = this;
		return {
			bag: this.bag, heroClass: this.heroClass, hero: this.hero,
			get equippedRing() { return scene.equippedRing; }, set equippedRing(value) { scene.equippedRing = value; },
			get equippedRing2() { return scene.equippedRing2; }, set equippedRing2(value) { scene.equippedRing2 = value; },
			//`KindofMisc.doEquip()`'s `WndOptions` over the worn items (tag `v3.3.8`): one button per worn ring, titled like the item.
			chooseRingSlot: (onPick) => {
				const label = (ring: NonNullable<typeof scene.equippedRing>) => titleCase(scene.itemDisplayName(ring.id, ring.identified !== false, ring.instanceId));
				showChoiceWindow(scene.gameWindows, t('items.kindofmisc.unequip_title'), t('items.kindofmisc.unequip_message'), [
					{ label: label(scene.equippedRing!), onPick: () => onPick('ring') },
					{ label: label(scene.equippedRing2!), onPick: () => onPick('misc') },
				]);
			},
			get ringHtBonus() { return scene.ringHtBonus; }, set ringHtBonus(value) { scene.ringHtBonus = value; },
			talentRank: this.talentRank.bind(this), itemDisplayName: this.itemDisplayName.bind(this),
			markRingTypesKnown: (ids) => markRingTypesKnown(this, ids),
			procIdentifyTalents: this.procIdentifyTalents.bind(this),
			shardMarkReady: (item) => shardMarkReady(this, item),
			syncHeroFromStats: this.syncHeroFromStats.bind(this), say: this.say.bind(this),
			spendTurn: (cost: number) => {
				if (cost <= 0) return;
				scene.actionSpentTurn = true;
				scene.spendHeroTurn(cost);
			},
		};
	},

	/** `Armor.execute(AC_EQUIP)` goes through `Armor.doEquip` - the swap is the item transaction
	 *  itself (`items/equipment.ts`), including the class a minted `armorReward` id cannot carry. */
	equipArmor(this: DungeonScene, id: string, instanceId?: string): void {
		equipInventoryArmor(this.gearEquipmentContext(), id, instanceId);
	},

	/** `Weapon.execute(AC_EQUIP)` (`KindOfWeapon.doEquip`, tag `v3.3.8`): the swap is the item
	 *  transaction itself - `equipWeapon` owns every slot write, including the class. It used to
	 *  be set HERE first, before the equip could still refuse on the curse gate, so a refused
	 *  swap left the old weapon wearing the new one's class; the upgrade-level sentence this
	 *  comment carried ("generated quest weapons feed the same upgrade level...") fossilized the
	 *  pre-instance model too and is now wrong: the incoming item carries its own level. */
	equipWeapon(this: DungeonScene, id: string, instanceId?: string): void {
		equipInventoryWeapon(this.gearEquipmentContext(), id, instanceId);
	},

	gearEquipmentContext(this: DungeonScene): GearEquipmentContext {
		const scene = this;
		return {
			bag: this.bag, heroClass: this.heroClass, hero: this.hero,
			get armorId() { return scene.armorId; }, set armorId(value) { scene.armorId = value; },
			get armorInstanceId() { return scene.armorInstanceId; }, set armorInstanceId(value) { scene.armorInstanceId = value; },
			get armorLevel() { return scene.armorLevel; }, set armorLevel(value) { scene.armorLevel = value; },
			get armorTier() { return scene.armorTier; }, set armorTier(value) { scene.armorTier = value; },
			get armorGlyph() { return scene.armorGlyph; }, set armorGlyph(value) { scene.armorGlyph = value; },
			get armorHardened() { return scene.armorHardened; }, set armorHardened(value) { scene.armorHardened = value; },
			get armorCursed() { return scene.armorCursed; }, set armorCursed(value) { scene.armorCursed = value; },
			get armorCursedKnown() { return scene.armorCursedKnown; }, set armorCursedKnown(value) { scene.armorCursedKnown = value; },
			get armorSealed() { return scene.armorSealed; }, set armorSealed(value) { scene.armorSealed = value; },
			get armorSealLevel() { return scene.armorSealLevel; }, set armorSealLevel(value) { scene.armorSealLevel = value; },
			get weaponId() { return scene.weaponId; }, set weaponId(value) { scene.weaponId = value; },
			get weaponInstanceId() { return scene.weaponInstanceId; }, set weaponInstanceId(value) { scene.weaponInstanceId = value; },
			get weaponLevel() { return scene.weaponLevel; }, set weaponLevel(value) { scene.weaponLevel = value; },
			get weaponTier() { return scene.weaponTier; }, set weaponTier(value) { scene.weaponTier = value; },
			get weaponAffix() { return scene.weaponAffix; }, set weaponAffix(value) { scene.weaponAffix = value; },
			get weaponHardened() { return scene.weaponHardened; }, set weaponHardened(value) { scene.weaponHardened = value; },
			get weaponCursed() { return scene.weaponCursed; }, set weaponCursed(value) { scene.weaponCursed = value; },
			get weaponCursedKnown() { return scene.weaponCursedKnown; }, set weaponCursedKnown(value) { scene.weaponCursedKnown = value; },
			get weaponIdentified() { return scene.weaponIdentified; }, set weaponIdentified(value) { scene.weaponIdentified = value; },
			get armorIdentified() { return scene.armorIdentified; }, set armorIdentified(value) { scene.armorIdentified = value; },
			get weaponSourceClass() { return scene.weaponSourceClass; }, set weaponSourceClass(value) { scene.weaponSourceClass = value; },
			get armorSourceClass() { return scene.armorSourceClass; }, set armorSourceClass(value) { scene.armorSourceClass = value; },
			get weaponCurseInfusionBonus() { return scene.weaponCurseInfusionBonus; },
			set weaponCurseInfusionBonus(value) { scene.weaponCurseInfusionBonus = value; },
			get armorCurseInfusionBonus() { return scene.armorCurseInfusionBonus; },
			set armorCurseInfusionBonus(value) { scene.armorCurseInfusionBonus = value; },
			offerSealTransfer: this.offerSealTransfer.bind(this),
			effectiveWeaponLevel: this.effectiveWeaponLevel.bind(this),
			effectiveArmorLevel: this.effectiveArmorLevel.bind(this),
			setWeaponAffix: this.setWeaponAffix.bind(this),
			setArmorGlyph: this.setArmorGlyph.bind(this),
			talentRank: this.talentRank.bind(this), syncHeroFromStats: this.syncHeroFromStats.bind(this), say: this.say.bind(this),
			procIdentifyTalents: this.procIdentifyTalents.bind(this),
			shardMarkReady: (item) => shardMarkReady(this, item),
			//A cost of 0 (SwiftEquip's instant swap) spends nothing and does not mark the action
			//as having consumed the turn, so the hero simply stays ready - Java reaches the same
			//place through `spendAndNext( 0 )`.
			spendTurn: (cost: number) => {
				if (cost <= 0) return;
				scene.actionSpentTurn = true;
				scene.spendHeroTurn(cost);
			},
		};
	},

	/** A found wand refreshes the shared staff charge pool; Mage's special action consumes it.
	 * The tapped entry equips when one is named, so a spare wields its own class instead of
	 * whatever `bag.find` returns first; the untargeted pile tap keeps the old behavior. */
	equipWand(this: DungeonScene, instanceId?: string): void {
		equipInventoryWand(this.equipWandContext(), instanceId);
	},

	/**
	 * Tapping a spare wand as the Mage: wield it, or imbue the staff with it
	 * (`MagesStaff`'s own `AC_IMBUE`, whose `WndBag.ItemSelector` this picker stands in for).
	 * Non-mages, the absorb pile and unknown classes wield directly, as before.
	 */
	chooseWandUse(this: DungeonScene, instanceId?: string): void {
		const spare = instanceId ? this.bag.items.find((item) => item.id === 'wand' && item.instanceId === instanceId) : undefined;
		const spareType = spare ? wandTypeFromSource((spare as typeof spare & { sourceClass?: string }).sourceClass) : null;
		if (this.heroClass !== 'mage' || !spare || !spareType) { this.equipWand(instanceId); return; }
		const name = this.itemDisplayName('wand', spare.identified ?? false, spare.instanceId);
		const current = staffImbueFor(this);
		showChoiceWindow(this.gameWindows, name,
			t('items.weapon.melee.magesstaff.has_wand', { 0: t(WAND_KEYS[current] ?? WAND_KEYS.magicMissile) }),
			[
				{ label: t('items.equipableitem.ac_equip'), onPick: () => this.equipWand(spare.instanceId) },
				{ label: t('items.weapon.melee.magesstaff.ac_imbue'), onPick: () => this.imbueStaffConfirm(spare.instanceId) },
			]);
	},

	/**
	 * `MagesStaff`'s imbue confirm: unidentified spares refuse with `id_first`, cursed
	 * ones with `cursed` (both are selector-time refusals in Java), and an unknown curse
	 * state appends the `imbue_cursed` warning. The `imbue_desc` level is the real
	 * `imbueStaffLevel` result, and `imbue_lost` names the outgoing class going away.
	 */
	imbueStaffConfirm(this: DungeonScene, instanceId?: string): void {
		const spare = instanceId ? this.bag.items.find((item) => item.id === 'wand' && item.instanceId === instanceId) : undefined;
		const spareType = spare ? wandTypeFromSource((spare as typeof spare & { sourceClass?: string }).sourceClass) : null;
		if (!spare || !spareType) return;
		if (!(spare.identified ?? false)) { this.say(t('items.weapon.melee.magesstaff.id_first'), 'negative'); return; }
		if (spare.cursed) { this.say(t('items.weapon.melee.magesstaff.cursed'), 'negative'); return; }
		const newLevel = imbueStaffLevel(this.weaponLevel, (spare as typeof spare & { level?: number }).level ?? 0);
		let body = t('items.weapon.melee.magesstaff.imbue_desc', { 0: newLevel });
		if (staffImbueFor(this) !== 'magicMissile') body += '\n\n' + t('items.weapon.melee.magesstaff.imbue_lost');
		if (!(spare as typeof spare & { cursedKnown?: boolean }).cursedKnown) body += '\n\n' + t('items.weapon.melee.magesstaff.imbue_cursed');
		showConfirmWindow(this.gameWindows,
			this.itemDisplayName('wand', true, spare.instanceId),
			body,
			t('items.weapon.melee.magesstaff.yes'),
			t('items.weapon.melee.magesstaff.no'),
			() => this.imbueStaff(spare.instanceId));
	},

	/**
	 * `MagesStaff.imbueWand()` minus the staff item: the spare detaches into the staff
	 * (consumed, like Java), the staff takes the synced level through `weaponLevel`, and
	 * the imbue class is what `ElementalBlast` will read. The old imbue is lost outright -
	 * Java's `WAND_PRESERVATION` eject (old wand back at +0 or an arcane resin) has no
	 * system here - and a cursed spare never reaches this point (refused above). */
	imbueStaff(this: DungeonScene, instanceId?: string): void {
		const spare = instanceId ? this.bag.items.find((item) => item.id === 'wand' && item.instanceId === instanceId) : undefined;
		const spareType = spare ? wandTypeFromSource((spare as typeof spare & { sourceClass?: string }).sourceClass) : null;
		if (!spare || !spareType || spare.cursed) return;
		const name = this.itemDisplayName('wand', spare.identified ?? false, spare.instanceId);
		this.weaponLevel = imbueStaffLevel(this.weaponLevel, (spare as typeof spare & { level?: number }).level ?? 0);
		this.syncHeroFromStats();
		setStaffImbue(this, spareType);
		//`MagesStaff.execute(AC_ZAP)` fires the imbued wand itself (`wand.execute(hero,
		//AC_ZAP)`), so the staff zap follows the new imbue instead of keep firing the
		//previous class. A later explicit wield re-points it again, as before.
		this.wandType = spareType;
		this.frostWand = spareType === 'frost';
		this.bag.remove('wand', 1, spare.instanceId);
		this.say(t('items.weapon.melee.magesstaff.imbue', { 0: name }), 'positive');
	},

	equipWandContext(this: DungeonScene): EquipWandContext {
		const thisScene = this;
		return {
			bag: this.bag, heroClass: this.heroClass,
			get wandType() { return thisScene.wandType; },
			set wandType(value) { thisScene.wandType = value; },
			get frostWand() { return thisScene.frostWand; },
			set frostWand(value) { thisScene.frostWand = value; },
			get wandCharges() { return thisScene.wandCharges; },
			set wandCharges(value) { thisScene.wandCharges = value; },
			talentRank: this.talentRank.bind(this), say: this.say.bind(this),
			procIdentifyTalents: this.procIdentifyTalents.bind(this),
			markDiscovered: (item) => markMindFormItemDiscovered(thisScene, item),
		};
	},

	positionInterface(this: DungeonScene, width: number, height: number): void {
		//`infoPanel` and `talentWindow` live in the scaled `gameWindows` stack, so they place in its logical space
		if (this.infoPanel && !this.infoPanel.closed) this.infoPanel.layout(width / this.windowZoom, height / this.windowZoom);
		if (this.statusPane) {
			//`StatusPane.layout()` in Java attaches the status chrome to the bottom-left of the
			//UI camera. The port's status pane is already authored at 2x, so its rendered height
			//is 72px; keep the same small inset as the Java HUD while preserving the whole pane.
			//Java's large pane sits flush in the corner (`status.setRect(0, height-39, ..)`).
			const large = effectiveInterfaceSize(this.interfaceSize, width, height) === 1;
			this.gameLog.setInterfaceSize(large ? 1 : 0);
			const inset = large ? 0 : 8;
			//The pane is authored at 2x; `hudZoom / 2` brings it to Java's UI zoom (3 on a normal desktop window).
			const zoom = hudZoom(width, height);
			this.statusPane.scale.set(zoom / 2);
			this.statusPane.x = inset;
			this.statusPane.y = Math.max(0, height - this.statusPane.paneHeight * zoom / 2 - inset);
			if (this.inventoryDock) this.inventoryDock.setZoom(zoom);
		}
		if (this.dungeonHud) this.dungeonHud.layout(width, height);
		//The docked inventory pane owns the bottom-right corner; the toolbar sits on top of it (`GameScene`: `toolbar.setRect(0, height - toolbar.height() - inventory.height(), ..)`).
		const dockInset = this.inventoryDock?.visible ? this.inventoryDock.renderedHeight : 0;
		if (this.inventoryDock) this.inventoryDock.position.set(width - this.inventoryDock.renderedWidth, height - this.inventoryDock.renderedHeight);
		if (this.actionBar) {
			this.actionBar.layout(width, height - dockInset, height);
			if (this.gameLog) {
				const toolbarTop = height - dockInset - this.actionBar.occupiedHeight - 8 - this.gameLog.logHeight;
				//GameScene.java keeps the message log above the bottom-left StatusPane; otherwise
				//the later-added log layer covers the pane's HP/XP strips even though they are drawn.
				this.gameLog.y = Math.min(toolbarTop, this.statusPane.y - 8 - this.gameLog.logHeight);
			}
		}

		placeAttackIndicator(this, width, height);
		if (this.inventoryPanel) {
			this.inventoryPanel.layout(width, height);
		}
		if (this.journalWindow) {
			this.journalWindow.x = Math.floor(width / 2);
			this.journalWindow.y = Math.floor(height / 2);
		}
		if (this.talentWindow && !this.talentWindow.closed) this.talentWindow.place(width / this.windowZoom, height / this.windowZoom);
		if (this.victoryPanel) {
			this.victoryPanel.x = (width - this.victoryPanel.width) / 2;
			this.victoryPanel.y = Math.max(80, (height - this.victoryPanel.height) / 2);
		}
		if (this.bossHealthBar) {
			this.bossChrome.x = 12 + (width - this.bossChrome.width) / 2;
			this.bossChrome.y = 40;
			layoutBossBar(this.bossSkin);
		}
		this.badgeBanner?.resize(width, height);
	},

	say(this: DungeonScene, line: string, level: LogLevel = 'info'): void {
		this.gameLog.add(line, level);
		this.positionInterface(Game.current.width, Game.current.height);
	},

	/**
	 * Status text over a creature, `CharSprite.showStatus` - a damage number, a heal, the
	 * name of a buff that just landed. Nothing was shown for any of these before: a hit was
	 * a one-frame white flash, so how hard it landed was only readable in the log.
	 */
	showStatus(this: DungeonScene, creature: Creature, text: string, color: number): void {
		if (!this.sprite(creature).visible) return;
		const [x, y] = this.worldOf(creature);
		const key = this.floaterKeys.get(creature) ?? this.nextFloaterKey++;
		this.floaterKeys.set(creature, key);
		//the stack centres text on the point; Java's sprite anchors it by its bottom edge, so half
		//a line is added back to keep the text sitting where it used to. `size`/`rise` are divided
		//by the scale because both live in the pop-up's own pre-scale space, while `scale` is passed
		//to `push` so the stack measures the pop-up at the size it is actually drawn at (0.7.7).
		this.floaters.push({
			text,
			color,
			x,
			y: y - TILE / 2 - this.floaterFontSize / 2,
			key,
			scale: this.floaterTextScale,
			size: this.floaterFontSize / this.floaterTextScale,
			duration: 1,
			//the rise is decorative, the number and its fade are the feedback: under reduced motion the text stays put
			rise: reducedMotion() ? 0 : TILE / this.floaterTextScale,
			hold: 0.5,
		});
	},

	/** damage taken, in `CharSprite.NEGATIVE` */
	showDamage(this: DungeonScene, creature: Creature, amount: number): void {
		if (amount > 0) {
			this.showStatus(creature, String(amount), SPD_STATUS_COLOR.negative);
			//`CharSprite.flash()` (tag `v3.3.8`) accompanies `bloodBurstA()` on every landed hit:
			//a white additive pulse that decays over `FLASH_INTERVAL` = 50ms. MWG's StatusVisuals
			//applies that same timed pulse over persistent identity colour without replacing it.
			this.flashCreature(creature);
		}
	},

	/** health gained, in `CharSprite.POSITIVE` */
	showHeal(this: DungeonScene, creature: Creature, amount: number): void {
		if (amount > 0) this.showStatus(creature, String(amount), SPD_STATUS_COLOR.positive);
	},

	/**
	 * `test_subject`/`tested_hypothesis` on any identify event, not just the scroll. Every
	 * identify site (the scroll below, the intuition rank-2 equips in `items/equipment.ts`
	 * and `items/equipWand.ts`) routes through here; each site guards on the item being
	 * newly identified. PROVENANCE FLAG (2026-09-18): no upstream source for either talent
	 * could be found - absent from `Talent.java` and the `actors` strings at tags `v3.3.8`
	 * and `v4.0.0` and on master - so the "real Java talent" claim the coverage row used to
	 * carry is withdrawn pending a decision (see the row). The shared-helper shape stands
	 * regardless: whatever their source, all of this port's identify events behave alike.
	 * Banked on a full pool the advance is discarded - MWG's `Charges` drops progress at
	 * cap - so a wand-equip identify (whose pool just reset full) runs the helper but
	 * banks nothing.
	 */
	procIdentifyTalents(this: DungeonScene): void {
		//Real `test_subject`: "+1: heals 2 HP on identify, +2: heals 3 HP" - `heal + 1`.
		//Real `tested_hypothesis`: "+1: gains 2 turns of wand recharging, +2: 3 turns" -
		//`Charges.refund(N)` would grant N whole charges outright, drastically stronger than
		//N turns of recharging (`recoverWandCharge`'s own `turnsToCharge` runs 10-50 real
		//turns per charge); `Charges.advance(N)` is no better, since its argument is progress
		//*units* toward one charge while this port's `wandCharges` uses `regenRate: 1`. The
		//correct amount is what N real turns of the *current* passive regen rate would have
		//produced: that same per-turn fraction, scaled by N.
		const heal = this.talentRank('test_subject');
		const charge = this.talentRank('tested_hypothesis');
		if (heal > 0) { this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + heal + 1); this.showHeal(this.hero, heal + 1); }
		if (charge > 0) {
			const missing = this.wandCharges.max - this.wandCharges.current;
			const rechargeBase = this.ownsBag('magicalHolster') ? HOLSTER_RECHARGE_BASE : NORMAL_RECHARGE_BASE;
			const turnsToCharge = 10 + 40 * Math.pow(rechargeBase, Math.max(0, missing));
			const perTurnRate = ringEnergyMultiplier(this.effectiveRing(), this.hero.magicImmune, this.trinitySpiritRing()) / turnsToCharge;
			this.wandCharges.advance(perTurnRate * (charge + 1));
		}
	},

	/** `Talent.onTalentUpgraded()`'s three rank-2 intuition branches: identify whatever's
	 * already equipped in the relevant slot the instant the point is spent, rather than
	 * waiting for the next equip to notice. Each is class-gated the same way the equip-time
	 * check in `items/equipment.ts` already is. */
	identifyOnTalentUpgraded(this: DungeonScene, talentId: string, newRank: number): void {
		//`Talent.onTalentUpgraded()`'s Thief's Intuition half: rank 1 marks the worn
		//ring's type known, rank 2 identifies it and marks every carried ring's type
		//(the rule itself lives in `simulation/ringKnow.ts`, pinned by suite).
		if (talentId === 'thiefs_intuition' && (newRank === 1 || newRank === 2)) {
			const worn = this.wornRings().map((ring) => ring.id);
			const carried = newRank === 2
				? this.bag.items.filter((item) => item.id.startsWith('ring_')).map((item) => item.id)
				: [];
			markRingTypesKnown(this, thiefsIntuitionKnownIds(worn, carried, newRank));
		}
		if (newRank !== 2) return;
		//`Talent.onTalentUpgraded()`: the rank-2 identifications are skipped while a Shard of Oblivion is carried
		if (passiveIdDisabled(this)) return;
		let newlyIdentified = false;
		if (talentId === 'veterans_intuition' && !this.armorIdentified) {
			this.armorIdentified = true;
			newlyIdentified = true;
		} else if (talentId === 'thiefs_intuition') {
			//`Talent.onTalentUpgraded()` identifies `hero.belongings.ring()` and `misc()` alike.
			for (const ring of this.wornRings()) {
				if (ring.identified) continue;
				ring.identified = true;
				newlyIdentified = true;
			}
		} else if (talentId === 'adventurers_intuition' && !this.weaponIdentified) {
			this.weaponIdentified = true;
			newlyIdentified = true;
		}
		if (newlyIdentified) this.procIdentifyTalents();
	},

	/** `Badges.validateChampion(Challenges.activeChallenges())` (`Badges.java:1153-1170`, called from `Amulet.java:112`): with 1/3/6 or
	 * more challenges, victory unlocks `CHAMPION_1`, then also `_2`, then also `_3`. */
	awardChampionBadges(this: DungeonScene): void {
		const n = activeChallengeCount();
		for (const [need, id] of [[1, 'champion_1'], [3, 'champion_2'], [6, 'champion_3']] as const) if (n >= need) this.awardBadge(id);
	},

	/**
	 * Badge bookkeeping (`Badges.java`): bump a meta counter, announce whatever it newly
	 * earns, and persist the meta store at once (badges survive death, runs do not).
	 */
	awardBadge(this: DungeonScene, counter: string, amount = 1): void {
		for (const id of this.badges.increment(counter, amount)) {
			const def = BADGE_DEFS.find((b) => b.id === id);
			//`BADGE_DEFS` holds the English source description; the badge window resolves its text through `badgeDescriptionKey`, so the log line must too
			//(it used to print the raw English description in every language).
			this.say(t('port.log.badge', { badge: def ? t(badgeDescriptionKey(def.id)) : id }), 'positive');
			const icon = BADGE_ICON[id];
			if (icon !== undefined) this.badgeBanner.show(icon);
		}
		this.meta.save('meta', this.badges.toJSON());
	},

	/**
	 * `DwarfKing.damage()` 459-467 (and `Goo`/`DM300`/`Pylon`/`Tengu`/`YogDzewa`'s own sites):
	 * dealing boss damage that is not a plain weapon hit clears
	 * `Statistics.qualifiedForBossChallengeBadge`. Plain weapon hits are melee and thrown
	 * attacks (kept by `attack()`); unarmed hits without `RingOfForce.fightingUnarmed`, any
	 * `Wand` except `WandOfLightning`, bombs, armor abilities, and (since 2026-09-21)
	 * GuidingLight all clear - higher-tier spells have no system here yet.
	 */
	disqualifyBossChallenge(this: DungeonScene, target: Creature): void {
		if (!this.qualifiedForBossChallenge) return;
		if (target.kind === 'goo' || target.kind === 'tengu' || target.kind === 'dm300'
			|| target.kind === 'king' || target.kind === 'yog' || target.kind === 'yogFist') {
			this.qualifiedForBossChallenge = false;
		}
	},

	/**
	 * The reverse direction of `disqualifyBossChallenge` (which covers the hero's
	 * non-weapon boss damage): Java clears `Statistics.qualifiedForBossChallengeBadge`
	 * when a boss itself fouls - Goo's pumped slam and water heal (`Goo.java`, tag
	 * `v3.3.8`), Tengu's bomb blast, cone fire and shocker pulses striking the hero
	 * (`Tengu.java`), the DM-300 pylon shock and supercharge-energy field, and the
	 * depth-10 poison darts (`PoisonDartTrap.java`). Found by the 41st behavior matrix
	 * (Goo/Tengu kits). Each foul's paired `bossScores` write (±100/200 plus the five
	 * boss `die()` bonuses) lands beside it through `rankings.addBossScore` - the
	 * full economy is listed on the `ScoreState` note (the Dwarf King warlock zap is
	 * score-only in Java, so it writes without fouling).
	 */
	foulBossChallenge(this: DungeonScene): void {
		this.qualifiedForBossChallenge = false;
	},

	/**
	 * What a bag item is called before identification: its shuffled appearance plus the
	 * plain noun ("a ruby potion"), the real `ItemSpriteSheet` variant system through
	 * `mwg/actors` Appearances. Identified items (and non-potion/scroll kinds) read as-is.
	 */
	itemDisplayName(this: DungeonScene, id: string, identified: boolean, instanceId?: string): string {
		return resolveItemDisplayName(this.itemDisplayContext(), id, identified, instanceId);
	},

	itemDisplayContext(this: DungeonScene): ItemDisplayContext {
		return { bag: this.bag, appearances: this.appearances, wandType: this.wandType,
			weaponId: this.weaponId, weaponInstanceId: this.weaponInstanceId, weaponHardened: this.weaponHardened,
			weaponSourceClass: this.weaponSourceClass,
			weaponAffix: this.weaponAffix, holyWeaponUp: this.hero?.buffs['holyWeapon'] !== undefined,
			heroClass: this.heroClass,
			ringTypesKnown: ringTypesKnownFor(this),
			potionKindsKnown: potionKindsKnownFor(this),
			armorId: this.armorId, armorInstanceId: this.armorInstanceId, armorHardened: this.armorHardened,
			armorSourceClass: this.armorSourceClass,
			armorGlyph: this.armorGlyph, holyWardUp: this.hero?.buffs['holyWard'] !== undefined };
	},

	worldOf(this: DungeonScene, creature: Creature): [number, number] {
		return [(creature.x + 0.5) * TILE, (creature.y + 0.5) * TILE];
	},

	heroPoint(this: DungeonScene): { x: number; y: number } {
		const hero = this.hero;
		return {
			get x() {
				return (hero.x + 0.5) * TILE;
			},
			get y() {
				return (hero.y + 0.5) * TILE;
			},
		};
	},
};
