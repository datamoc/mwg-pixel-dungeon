/** DungeonScene methods: the T61 attack-pipeline seams, extracted verbatim from
 * `combatResolution.ts` so that file stays within its line budget. Each takes the
 * scene as `this`; `dungeonScene.ts` merges them back onto the class prototype.
 * Source-level pins in `tools/verifyCombat.mjs` read the whole scene directory,
 * so they cover these seams wherever the methods live. */
import { capeRetaliationApplies, kingCooldownAfterHit } from '../../simulation/deathResolution';
import { passiveIdOnHit } from './passiveId';
import { runPickElement, runBruteRevival, runCharmRecover, runOnHitDamage, runDamageModifiers, runLifeLinkShare, runPostCurveAbsorbs, runProcRoll, runRepulsionDecision, runShoveStep, runDefenseCuts, runExecuteDecision, runGlyphDecision, runTalentBonuses, runWeaponAffixes } from '../../adapters/gameSimulation';
import { spawnBloodBurst } from './bloodBurst';
import { holyWeaponBonus } from '../../simulation/clericSpells';
import { recoverFromFear } from '../../simulation/fear';
import { Char } from '../../simulation/charState';
import type { DungeonScene } from '../dungeonScene';
import { faceCharacter, placeCharacterArt } from '../../ui/characterPlacement';
import { AnimatedSprite, Random, Roguelike, SpriteSheet } from 'mwg';
import { dm300SuperchargeEntry, dm300SuperchargeThreshold } from '../../simulation/dm300Boss';
import { planShockElementalArc } from '../../simulation/shockArc';
import { UNSTABLE_DELEGATES } from '../../items/itemAffixes';
import { ringArcanaMultiplier, ringForceBonus, ringTenacityMultiplier } from '../../items/ringModifiers';
import { HOLY_WARD_BLOCK, HOLY_WEAPON_BONUS, auraProcBonus, auraProtectedDamage, satiatedShieldAmount, searingLightBonus, trinityBodyGlyphActive } from '../../simulation/clericSpells';
import { capitalize, has, t } from '../../i18n/index';
import { assassinReachBonus, farsightMultiplier, shieldBatteryGain } from '../../talentEffects';
import { soulMarkHeal } from '../../simulation/subclassPassives';
import { kineticConserveRelease } from '../../simulation/attackWeaponAffixes';
import { simulationRandom } from '../../adapters/mwgRandom';
import { weaponRechargeWindow } from '../../items/artifactRecharge';
import { runState } from '../../runState';
import { isChallengeEnabled } from '../../challenges';
import { exposeWeaknessDuration, feignedRetreatHaste } from '../../simulation/duelistAbilities';
import { mobOnHit } from '../mobOnHit';
import { absorbEarthrootArmor } from '../../simulation/plantPools';
import { applyCapeOfThornsProc } from '../../items/artifactActions';
import { EMBERS, FLOOR, GRASS, HIGH_GRASS, VIEW_RADIUS, WATER } from '../../dungeonConstants';
import { BUFF_DURATION, doomDamage, elementalMeleeSourceDamage, INFINITE_ACCURACY, INFINITE_EVASION, NEGATIVE_BUFFS, absorbShield, addBuff, applyElementalBacklash, buffBlocked, electricDamageHalved, reigniteBuff, rollDamage, rollHit, setBleeding, type Creature } from '../../combat';
import { absorbCreatureShields, BRUTE_RAGE_ALIVE_HP, shieldedDamagePreview } from '../../simulation/allyShields';
import { applyDefenderDamageCurves } from '../../simulation/defenderDamageCurves';
import { liveStats, IMMOVABLE_KINDS } from '../../monsters';
import { powerOfManyDamageFactor } from '../../simulation/clericSpells';

export const attackSeamMethods = {
	/**
	 * T61 slice 1: the swing presentation prelude of `attack()` - facing, the
	 * attack animation, and the per-kind swing shakes. Pure presentation: no
	 * rolls, no early returns, no state beyond the sprite lookup - it fires on
	 * misses too, exactly where it stood, so extracting it changes no behavior.
	 */
	presentAttackSwing(this: DungeonScene, attacker: Creature, defender: Creature): void {
		faceCharacter(this.sprite(attacker), attacker.x, defender.x);
		const attackerSprite = this.sprite(attacker);
		if (attackerSprite instanceof AnimatedSprite && attackerSprite.has('attack')) attackerSprite.play('attack', true);
		//`FistSprite.onComplete()` (tag `v3.3.8`): every Yog fist melee attack shakes
		//(`4, 0.2f`) when the swing completes - placed with the swing, like the anim,
		//so it fires on misses too. (The `yogfistslam` log nearby is the fist *summon*,
		//a different event with no Java shake of its own.)
		if (attacker.kind === 'yogFist') this.shakeScreen(4, 0.2);
		//`DM300Sprite.slam()` (tag `v3.3.8`): DM300's melee swing shakes (`3, 0.7f`)
		//with the slam anim, hit or miss. (`DM300.java` 325's *travelling* shake has
		//no expression: this port's DM300 has no travelling state.)
		if (attacker.kind === 'dm300') this.shakeScreen(3, 0.7);
	},

	/**
	 * T61 slice 2: the miss presentation of `attack()` - the whiff cue plus the
	 * hero-/third-person miss log line. The `sleeping = false` wake beside each
	 * call site stays inline: waking the victim is resolution state, not presentation.
	 */
	presentAttackMiss(this: DungeonScene, attacker: Creature, subject: string, object: string): void {
		runState.audio.cue('miss', 0.55);
		this.say(t(Char.isHero(attacker) ? 'port.log.misshero' : 'port.log.miss', { subject, object }), 'negative');
	},

	/**
	 * T61 slice 3: the pre-proc damage adjustments of a landed `attack()` - the
	 * ally PowerOfMany multiplier, the charm/spectator zeroing guards, the weapon
	 * augment and Recharging multipliers, and the RingOfForce bonus. Verbatim move;
	 * the Pylon-curve placement note stays at the call site, where it constrains
	 * what this seam may grow to cover.
	 */
	isCharmedToward(this: DungeonScene, attacker: Creature, defender: Creature): boolean {
		//Charm.recover()/Charm.object: an actor charmed toward this specific target
		//does not harm it. Shared by the damage seam and the post-damage charm-decay
		//below, which both read the same pairing.
		return attacker.buffs['charm'] !== undefined && this.charmTargets.get(attacker.id) === defender.id;
	},

	scaleAttackDamage(this: DungeonScene, attacker: Creature, defender: Creature, damage: number): number {
		//`Char.attack()` (tag `v3.3.8`): a PowerOfMany-powered ally deals 1.25x melee
		//damage. It folds into the roll multiplier at the `attack()` call site
		//(`combatResolution.ts`, R105), so it lands BEFORE the armor subtraction
		//like Java's pre-`defenseProc` chain - no copy may live on this tail, or a
		//wired T61 world would apply it twice (once in the roll, once here).
		//This also makes Affection's armor-glyph charm usable by ordinary monsters,
		//not only by the already-portable Friendly weapon path.
		const charmedTowardDefender = this.isCharmedToward(attacker, defender);
		//`Char.damage()` negates through `isInvulnerable()`, which a
		//`Challenge.SpectatorFreeze` carries - frozen spectators take no attack
		//damage, same zeroing shape as the charm line above. Bomb/trap/blast seams
		//apply the same guard at their own `damage()` boundaries; DoTs are negated
		//at the mob tick.
		const defenderSpectatorFrozen = defender.buffs['spectatorFreeze'] !== undefined;
		//Weapon.Augment: real Java's `Augment` enum (`Weapon.java`, tag `v3.3.8`) trades damage
		//against attack speed in both directions - `SPEED(0.7f damageFactor, 2/3f delayFactor)`,
		//`DAMAGE(1.5f damageFactor, 5/3f delayFactor)` - not a flat "20% up, nothing down" this
		//previously modeled (wrong numbers, and only DAMAGE's half at all). The delay half lives
		//in `getAttackTurnCostMod()`.
		//Weapon Recharging (`Hero.damageRoll()`, Duelist T2): `round(dmg*1.025 + 0.025*points)`
		//while a Recharging-class buff is held - a melee damage multiplier, never the
		//per-hit wand-charge refund this used to be (that shape had no Java basis at all;
		//charges still refund through MysticalCharge/ExcessCharge/SoulSiphon below, which are
		//real). `ArtifactRecharge` counts too in Java (`Hero.damageRoll()`, v3.3.8); the port's
		//scene timer represents that buff and must open the same talent multiplier window.
		//note, read before "fixing": both tags gate the Java line on `heroClass != DUELIST`
		//- unsatisfiable alongside class-locked talents, so the port follows the evident
		//intent (the talent-holding class) rather than the literal gate.
		//RingOfForce.armedDamageBonus(): flat +level on any armed (non-missile) melee hit -
		//`Hero.damageRoll()` gates this on `wep instanceof MissileWeapon`, which this port already
		//expresses the same way every other hero-only bonus here does: `attacker === this.hero`
		//is only true for the real bump-attack call site, never `useSpecial`'s throw/shoot/zap
		//branches (those pass a shallow copy of the hero, not the hero itself). The Monk's
		//temporary `UnarmedAbilityTracker` suppresses this armed bonus in Java; see the same
		//gate in `combatResolution.ts` and `RingOfForce.java:257-274` (v3.3.8).
		//Simplification (R033, reopened by T160): Java's no-weapon branch rolls the
		//strength-tiered `RingOfForce.damageRoll()` range (`Hero.java:663-676`,
		//`RingOfForce.java:82-129`). Disarming/LostInventory now reach the port's
		//`startingWeapon` fallback, but it still uses the armed bonus below. The shared
		//starter representation does not yet distinguish those states; coord T181 owns
		//that correction. The earlier claim that the branch was unreachable was stale.
		return runDamageModifiers(damage, {
			charmedTowardDefender,
			defenderSpectatorFrozen,
			attackerIsHero: attacker === this.hero,
			weaponAugment: this.weaponAugment,
			weaponRechargingRank: this.talentRank('weapon_recharging'),
			rechargingWindow: weaponRechargeWindow(this.hero.buffs['recharging'] !== undefined, this.artifactRechargeTurns),
			ringForceBonus: attacker === this.hero
				? ringForceBonus(this.effectiveRing(), this.hero.magicImmune, this.trinitySpiritRing()) : 0,
			monkUnarmedAttack: this.monk.unarmedAttack,
		});
	},

	/**
	 * T61 slice 4: the Unstable/Kinetic arming of a landed `attack()`. The delegate
	 * draw, the kill-storage arming, and the conserved-damage read-back move verbatim;
	 * downstream branches read the scene fields (`unstableDelegated`,
	 * `kineticTrackerHit`, `kineticConservedAdded`), never a local, so the seam
	 * returns only the adjusted damage.
	 */
	armStrikeAffix(this: DungeonScene, attacker: Creature, gearAttacker: boolean, damage: number): number {
		//`Unstable.proc()`/`Kinetic.proc()`: an Unstable weapon delegates every swing to one
		//`Random.element` draw over `UNSTABLE_DELEGATES` (Java's `Random.oneOf(randomEnchants)`
		//minus the documented exclusions). The pick is stashed so `heroOnHit`'s post-damage
		//branches resolve the same enchant this swing. `Kinetic.proc()` first reads back any
		//conserved damage (`damageBonus()` is `ceil(preserved)`, not floor) and detaches it,
		//then attaches the tracker - on EVERY Kinetic swing, even at zero conserved, which is
		//why the later kill-store keys off the flag rather than the amount.
		//`gearAttacker` is the hero or a delegated ShadowAlly/Rose swing (`ShadowAlly.attackProc()` runs the hero's `Weapon.proc`), which also draws the Unstable delegate.
		const strikeAffix = this.weaponAffix === 'unstable' && gearAttacker
			? runPickElement(UNSTABLE_DELEGATES, simulationRandom)!
			: this.weaponAffix;
		this.unstableDelegated = this.weaponAffix === 'unstable' && gearAttacker ? strikeAffix : null;
		//`kineticTrackerHit` arms this swing's kill-storage (used below at the death check) -
		//true whenever THIS swing resolves as Kinetic, whether directly or via Unstable's
		//delegation draw, matching `KineticTracker` only ever being attached from inside
		//`Kinetic.proc()` itself.
		this.kineticTrackerHit = attacker === this.hero && strikeAffix === 'kinetic';
		this.kineticConservedAdded = 0;
		//Read-back is a different condition from arming: both `Kinetic.proc()` AND
		//`Unstable.proc()` read back and clear any conserved damage unconditionally at the
		//top of their own proc, before Unstable goes on to delegate to a random enchant - so
		//this fires on every swing of a Kinetic OR Unstable weapon, not only the swings where
		//Unstable's delegate happens to redraw Kinetic. **Found in the 2026-09-09 item-system
		//audit**: this used to gate the read-back on `kineticTrackerHit` too, silently
		//withholding the stored bonus on ~8/9 of an Unstable weapon's own swings.
		if (attacker === this.hero && (this.weaponAffix === 'kinetic' || this.weaponAffix === 'unstable') && this.kineticStored > 0) {
			this.kineticConservedAdded = kineticConserveRelease(this.kineticStored);
			damage += this.kineticConservedAdded;
			this.kineticStored = 0;
		}
		return damage;
	},

	/**
	 * T61 slice 5: the hero talent-bonus chain of a landed `attack()` - Empowered
	 * Strike, Sucker Punch, physical bonus attacks, Patient Strike, Followup, and
	 * Deadly Followup. Verbatim move; every one-shot flag and tracker clears exactly
	 * where it did inline, so a second swing sees the same state.
	 */
	applyHeroTalentBonuses(this: DungeonScene, attacker: Creature, defender: Creature, surprise: boolean, damage: number): number {
		//Talent.java's SUCKER_PUNCH branch: `Random.IntRange(points, 2)` (1-2 at rank 1, flat 2
		//at rank 2), not a flat `points` bonus - found in the 2026-09-09 hero-progression audit.
		//Real Java attaches a `SuckerPunchTracker` to the enemy on the first proc, so surprising
		//the same target twice only triggers the bonus once. The port stores that tracker by the
		//creature's stable id and clears it naturally when a new run starts; it is saved with the
		//run so save/load cannot reopen the bonus.
		//`Talent.DEADLY_FOLLOWUP`: last in Java's own `onAttackProc` chain, multiplying the
		//whole accumulated damage rather than adding to it. `attacker === this.hero` already
		//excludes a thrown hit here (the throw path attacks with a spread copy of `this.hero`,
		//never the live reference), matching Java's own `attackingWeapon() instanceof
		//MissileWeapon` exclusion for free.
		const result = runTalentBonuses(damage, {
			isHero: Char.isHero(attacker),
			isLiveHero: attacker === this.hero,
			surprise,
			subclass: this.subclass(),
			empoweredStrikeRank: this.talentRank('empowered_strike'),
			suckerPunchRank: this.talentRank('sucker_punch'),
			suckerPunchAlreadyUsed: this.suckerPunchTargets.has(defender.id),
			physicalBonusAttacks: this.physicalBonusAttacks,
			physicalBonusDamage: this.physicalBonusDamage,
			patientStrikeReady: this.patientStrikeReady,
			patientStrikeRank: this.talentRank('patient_strike'),
			followupReady: this.followupTarget === defender,
			followupDamage: this.followupDamage,
			deadlyFollowupReady: this.deadlyFollowupTarget === defender,
			deadlyFollowupRank: this.talentRank('deadly_followup'),
		}, simulationRandom);
		if (result.usedSuckerPunch) this.suckerPunchTargets.add(defender.id);
		if (result.usedPhysicalBonusAttack) this.physicalBonusAttacks--;
		if (result.usedPatientStrike) this.patientStrikeReady = false;
		if (result.usedFollowup) {
			this.followupTarget = null;
			this.followupDamage = 0;
		}
		if (result.usedDeadlyFollowup) this.deadlyFollowupTarget = null;
		return result.damage;
	},

	/**
	 * T61 slice 6: the hero weapon-affix procs of a landed `attack()` - Polarized,
	 * Sacrificial, Displacing. Verbatim move; the bleed/teleport side effects fire in
	 * the same order relative to the damage adjustments around them.
	 */
	applyWeaponAffixProcs(this: DungeonScene, attacker: Creature, defender: Creature, gearAttacker: boolean, damage: number): number {
		//Polarized.proc(): real chance is a flat 1/2 - on success it amplifies to 1.5x, on
		//failure it zeroes the hit outright (a coin-flip between "hits hard" and "whiffs"),
		//reproduced exactly since it needs no subsystem beyond the damage value itself.
		//Sacrificial.proc(): Java rolls 1/10 x Arcana, then rolls a second time against
		//(HP/HT)^2 * HT / 8 and applies Bleeding at max(1, bleedAmt). The first draft
		//mistakenly used missing HP and a poison stand-in; both were wrong.
		//Displacing.proc(): real chance is 1/12 x arcana, skipped against Java's IMMOVABLE targets.
		//Reuses the same free-cell search this file's Displacement armor curse already
		//uses in place of Java's ScrollOfTeleportation.teleportChar. Java also resets a fleeing
		//HUNTING mob back to WANDERING; this port has no such explicit state to reset, but the
		//next monster-turn FOV recompute (`seesHero`) naturally loses track once far enough away.
		//Only Sacrificial and Displacing consume the one-shot Java proc multiplier here;
		//keep the call lazy by branch so Polarized and unrelated affixes do not drain it.
		const usesEnchantMultiplier = this.weaponAffix === 'sacrificial' || this.weaponAffix === 'displacing';
		const result = runWeaponAffixes(damage, {
			affix: this.weaponAffix,
			//`gearAttacker` is the hero or a delegated ShadowAlly/Rose swing (their `Weapon.proc` is the hero's); the multiplier answers Java's base 1.0 for the
			//delegated ones through `delegatedGearSwing`.
			gearAttacker,
			enchantProcMultiplier: usesEnchantMultiplier ? this.enchantProcMultiplier() : 1,
			attackerHp: attacker.hp,
			attackerMaxHp: attacker.maxHp,
			defenderIsNpc: Char.isNPC(defender),
			defenderImmovable: defender.kind !== undefined && IMMOVABLE_KINDS.has(defender.kind),
		}, simulationRandom);
		if (result.applySacrificialBleeding) {
			setBleeding(attacker, Math.max(1, result.sacrificialBleedAmount), 'sacrificial');
		}
		if (result.displaceDefender) {
			const destination = this.randomFreeCell(defender);
			if (destination) {
				const displaceFrom = { x: defender.x, y: defender.y };
				this.moveTo(defender, destination);
				this.playTeleportAppear(displaceFrom, destination, defender);
			}
		}
		return result.damage;
	},

	/**
	 * T61 slice 7: the defender-side glyph/curse procs of a landed `attack()` - Stone,
	 * Displacement, Friendly, and the charm-ignore consumption. Verbatim move, except
	 * the Displacement teleport now reports `consumed` instead of returning out of
	 * `attack()` directly; the call site honors it at the same point.
	 */
	applyDefenderGlyphProcs(this: DungeonScene, attacker: Creature, defender: Creature, gearAttacker: boolean, cloneDefenderGate: boolean, damage: number): { damage: number; consumed: boolean } {
		//Stone's cut and Displacement's roll decide in `defenderGlyphDecision` (`simulation/attackGlyphs.ts`), dispatched through the shared runtime.
		const glyphWearer = Char.isHero(defender) || cloneDefenderGate;
		const stoneWorn = glyphWearer && ((this.armorGlyphActive(defender) && this.armorGlyph === 'stone') || (Char.isHero(defender) && this.trinityBodyGlyphIs('stone')));
		const displacementWorn = glyphWearer && this.armorGlyphActive(defender) && this.armorGlyph === 'displacement';
		const glyphDecision = runGlyphDecision({
			stone: stoneWorn,
			displacement: displacementWorn,
			damage,
			attackerAccuracy: liveStats(attacker).accuracy,
			defenderEvasion: defender.evasion,
			procMultiplier: stoneWorn || displacementWorn ? this.armorProcMultiplier(defender) : 1,
		}, simulationRandom);
		damage = glyphDecision.damage;
		//Displacement.proc(): a 1-in-20 x arcana armor-curse proc teleports the defender
		//and replaces the incoming hit with zero damage.
		if (glyphDecision.displace) {
			const armorDisplaceFrom = { x: defender.x, y: defender.y };
			const destination = this.randomFreeCell(defender);
			if (destination) {
				this.moveTo(defender, destination);
				this.playTeleportAppear(armorDisplaceFrom, destination, defender);
				defender.sleeping = false;
				this.say(t('port.log.armordisplace'), 'warning');
				return { damage: 0, consumed: true };
			}
		}
		//Friendly.proc()/Charm.java (checked against tag v3.3.8): an already-charmed attacker
		//deals zero damage to the specific object recorded by Charm.object. On a fresh proc,
		//Friendly attaches Charm.DURATION (10) to the attacker and Charm.DURATION/2 (5) to the
		//defender, records each object's stable id, and makes the defender ignore its next hit.
		//The generic buff map stores only durations, so the two small payloads live in these
		//scene maps and are persisted with the run. This closes the former missing Friendly curse
		//without pretending Charm is a global, target-free stun.
		if (gearAttacker && this.weaponAffix === 'friendly') {
			if (attacker.buffs['charm'] !== undefined && this.charmTargets.get(attacker.id) === defender.id) damage = 0;
			if (runProcRoll({ proc: 'friendly', multiplier: this.enchantProcMultiplier() }, simulationRandom)) {
				addBuff(attacker, 'charm');
				this.charmTargets.set(attacker.id, defender.id);
				addBuff(defender, 'charm');
				this.charmTargets.set(defender.id, attacker.id);
				this.charmIgnoreNextHit.add(defender.id);
			}
		}
		//Charm.ignoreNextHit is consumed by the next landed hit against that char, before
		//damage absorption. It is deliberately separate from the attacker's object charm: Java
		//allows the two flags to coexist on opposite sides of the exchange.
		if (this.charmIgnoreNextHit.has(defender.id) && defender.buffs['charm'] !== undefined) {
			this.charmIgnoreNextHit.delete(defender.id);
			damage = 0;
		}
		return { damage, consumed: false };
	},

	/**
	 * T61 slice 8: the landed-hit prelude of `attack()` - the rogue
	 * surprise bonus, the Corrupting conversion, and the illuminated consume with
	 * Searing Light. Verbatim move; runs after the glyph seam, before the defender
	 * damage curves, exactly where it did inline.
	 */
	openLandedHit(this: DungeonScene, attacker: Creature, defender: Creature, gearAttacker: boolean, surprise: boolean, damage: number): number {
		if (Char.isHero(attacker) && this.heroClass === 'rogue' && surprise) {
			damage += (this.subclass() === 'assassin' ? 4 : 2) + assassinReachBonus(this.subclass(), this.talentRank('assassins_reach'));
			this.awardBadge('surprises');
		}
		//Corrupting.proc() is a weapon proc, so Java runs it in `attackProc()` - before
		//`enemy.damage()`, and therefore on the pre-`damage()`-override value. Its
		//`damage >= defender.HP` guard must see that value: a hit that only reaches lethal
		//after the defender's own curves cut it down (a Slime's 4+/5 soft cap) still counts
		//as lethal in Java. A lethal hit converts a living Mob instead of killing it - the
		//port's ally model already provides the permanent controlled actor shape, so keep
		//the target, fully heal it, clear negative buffs, and mark it as an ally.
		if (gearAttacker && (this.weaponAffix === 'corrupting' || this.unstableDelegated === 'corrupting') && damage >= defender.hp
			&& Char.isMob(defender) && runProcRoll({ proc: 'corrupting', weaponLevel: Math.max(0, this.degradedLevel(this.weaponLevel)), multiplier: this.enchantProcMultiplier() }, simulationRandom)) {
			defender.hp = defender.maxHp;
			Char.removeNegativeBuffs(defender.buffs);
			this.sprite(defender);
			defender.isAlly = true;
			defender.allyKind = 'mirror';
			defender.sleeping = false;
			damage = 0;
			this.say(t('port.log.corrupting', { target: defender.name }), 'positive');
		}
		//`Char.attack()`'s illuminated half (tag `v3.3.8`): any landed hit on an
		//illuminated enemy consumes the debuff - Java detaches in `attack()` before
		//damage resolution, so even a fully absorbed hit clears it, and so does this.
		//The Cleric hero's own melee hit additionally deals Searing Light's `1 + 2*points`,
		//placed before the defender curves below, where Java's pre-`defenseProc` add sits
		//relative to the `damage()` overrides. Two stated placement differences remain:
		//thrown hero hits bypass it (`MissileWeapon` never calls `Char.attack()` in Java,
		//hence the `attackMode` gate, the file's melee precedent), and Berserk/Fury do not
		//multiply it (they scale the roll upstream in `simulation/combat.ts`, where the
		//defender's illuminated state is not visible). The Priest ally strike is
		//ported alongside it (the non-hero-attacker detonation below).
		if (defender.buffs['illuminated'] !== undefined) {
			delete defender.buffs['illuminated'];
			if (Char.isHero(attacker) && attacker.attackMode !== 'throw' && this.heroClass === 'cleric') {
				const searing = this.talentRank('searing_light');
				if (searing > 0) damage += searingLightBonus(searing);
			}
			//`Char.attack()`'s Priest half (`Char.java` 424-426, tag `v3.3.8`): when anyone but
			//the hero lands the hit, a Priest hero detonates the freshly detached mark for
			//`5 + lvl` GuidingLight damage - a separate `Char.damage()` call, so it rides the
			//shared dispatch (Doom, shields, the boss-challenge clear, death) and the attack's
			//own damage continues onto whatever is left, exactly Java's order.
			if (!Char.isHero(attacker) && this.subclass() === 'priest') {
				this.disqualifyBossChallenge(defender);
				this.applyCharacterDamage(defender, 5 + this.progression.level, {
					pierceArmor: true, cause: 'foe', skipAura: true,
				});
			}
		}
		return damage;
	},

	/**
	 * T61 slice 9: the defenseProc-stage absorbs of a landed `attack()` - the
	 * Endure counter and mob Earthroot armor (the PhantomPiranha remote half moved to
	 * `applyBossSoaks`, R001). Runs before the hero-defense block and the `damage()` sequence.
	 */
	applyPostCurveAbsorbs(this: DungeonScene, attacker: Creature, defender: Creature, damage: number): number {
		//`Char.attack()`'s "friendly endure": the hero's own banked counter-attack adds to each
		//landed hit until the tracker's `hitsLeft` runs out (`EndureTracker.damageFactor`). Java
		//adds it before the armor subtraction; this port's `damage` is already net of armor by this
		//point, so the bonus lands a little harder here than in Java - the same stated placement
		//difference as the reduction half. See `consumeEndureBonus`.
		if (attacker === this.hero && this.endureHits > 0 && damage > 0) damage = this.consumeEndureBonus(damage);
		//`Char.defenseProc()`'s `Earthroot.Armor` half for a mob defender: the pool absorbs
		//`min(damage, earthrootBlocking())` of every landed attack hit and detaches on
		//exhaustion or once its owner has left the grant cell (see `absorbEarthrootArmor`).
		//Java runs this pre-armor; this port's damage is already net of armor here, so a hit
		//burns a little less pool than Java's - the same stated placement as the hero's own
		//`absorbHeroDamage` half. It still runs before the defender damage curves below,
		//matching Java's absorb-before-`damage()` order, and wand zaps, bombs, DoTs and traps
		//never reach `attack()`, so they bypass the pool exactly as Java's direct `damage()`
		//calls bypass `defenseProc()`.
		const absorbed = runPostCurveAbsorbs({
			damage,
			earthroot: !Char.isHero(defender) && defender.earthrootArmorLevel !== undefined
				? { level: defender.earthrootArmorLevel, blocking: this.earthrootBlocking(), moved: this.level.index(defender.x, defender.y) !== defender.earthrootArmorPos }
				: undefined,
			//The PhantomPiranha remote half moved to `applyBossSoaks` (after the `damage()` curves and overrides, where `applyCharacterDamage` has it).
			phantomRemote: false,
		});
		if (absorbed.earthroot) {
			if (absorbed.earthroot.level === null) {
				delete defender.earthrootArmorLevel;
				delete defender.earthrootArmorPos;
			} else defender.earthrootArmorLevel = absorbed.earthroot.level;
		}
		damage = absorbed.damage;
		return damage;
	},

	isPhantomRemoteHit(this: DungeonScene, attacker: Creature, defender: Creature): boolean {
		return defender.kind === 'phantomPiranha'
			&& Roguelike.chebyshevDistance(defender, attacker) > 1;
	},

	/**
	 * T61 slice 10: the hero-defense block of a landed `attack()` - the Skeleton
	 * ward cut, ShieldOfLight, CapeOfThorns (with its retaliation tally), and the
	 * hero absorb chain. Verbatim move; the tally returns alongside the damage
	 * because the post-damage retaliation branch reads it.
	 */
	applyHeroDefense(this: DungeonScene, attacker: Creature, defender: Creature, damage: number): { damage: number; capeRetaliation: number } {
		let capeRetaliation = 0;
		if (Char.isHero(defender)) {
			//`Skeleton.attackProc()` (tag `v3.3.8`): a skeleton hitting a warded hero deals
			//2 less on top of the ward's own 1 (the non-Paladin "doubled" amount; the
			//Paladin's 6 needs the subclass). Placed pre-absorb, where Java's attackProc
			//sits relative to defenseProc.
			//The Skeleton ward cut and ShieldOfLight's cut decide in `defenseCuts` (`simulation/attackDefenseCuts.ts`), dispatched through the shared runtime.
			damage = runDefenseCuts({
				damage,
				skeletonWard: attacker.kind === 'skeleton' && this.hero.buffs['holyWard'] !== undefined,
				shieldOfLight: this.hero.buffs['shieldOfLight'] !== undefined && this.hero.shieldOfLightTarget === attacker.id,
				shieldOfLightRank: this.talentRank('shield_of_light'),
			}, simulationRandom);
			//`Char.defenseProc()`'s else branch (tag `v3.3.8`): a non-Cleric hero with SHIELD_OF_LIGHT (a Metamorphosed talent) whose current
			//target (`TargetHealthIndicator`, here `censerTarget`) is the attacker takes 1 less on a `Random.Int(6) < 1 + rank` roll (33% / 50%),
			//only when the Cleric's own tracker cut above did not apply.
			if (this.heroClass !== 'cleric' && this.talentRank('shield_of_light') > 0 && this.censerTarget === attacker
				&& !(this.hero.buffs['shieldOfLight'] !== undefined && this.hero.shieldOfLightTarget === attacker.id)
				&& runProcRoll({ proc: 'shieldOfLightCut', rank: this.talentRank('shield_of_light') }, simulationRandom)) damage = Math.max(0, damage - 1);
			//`Hero.damage()`: `CapeOfThorns.Thorns.proc()` runs before `super.damage()` (the
			//`Char.damage()` shield-absorption/Tenacity/AntiMagic chain `absorbHeroDamage` models),
			//so the cape sees the raw incoming hit, not what shields already reduced it to.
			damage = applyCapeOfThornsProc({
				bag: this.bag,
				say: this.say.bind(this),
				onRetaliate: (deflected) => { capeRetaliation += deflected; },
			}, damage);
			//`Char.damage()`'s LifeLink block precedes its shield chain: the hero's `LifeLinkSpell` share leaves before `absorbHeroDamage` (R001).
			damage = this.applyLifeLinkSplit(defender, damage).damage;
			damage = this.absorbHeroDamage(damage, false, true);
		}
		return { damage, capeRetaliation };
	},

	/**
	 * `Char.damage()`'s LifeLink block (`Char.java` 823-846, tag `v3.3.8`) for the Dwarf King's links: the hit is divided `ceil(dmg / (links + 1))` across every live link
	 * partner, and each partner takes its share as a full `ch.damage(dmg, link)` - so damage to a linked subject splits onto the King AND damage to a linked King
	 * splits onto every live subject. A subject carries exactly one link (the King), hence /2 on that side; the King's divisor counts his live subjects. Each share
	 * enters `applyCharacterDamage` with `lifeLink: true` (`src instanceof LifeLink`, which is the recursion's base case), so Doom, PowerBuff, the champion factor,
	 * the King's P2 DKBarrier, Viscosity deferral, the phase-1 `taken/8` cooldown accel, the boss-lock hooks and the death tail all run in the partner's own
	 * `damage()` instead of a hand-rolled HP write. Shares carry no DR (`pierceArmor`) and `cause: 'foe'` (the link is not a Char source). Both damage routes call
	 * this: `applyCharacterDamage` for every source and `applyBossSoaks` for `attack()`. Returns the defender's own share and whether a lethal share took the King down.
	 * The Cleric's `LifeLinkSpell` links (R001, 2026-10-05) are the same `LifeLink` buff on the hero and the powered ally, each pointing at the other (`Buff.prolong(hero,
	 * LifeLink.class, d).object = ally.id()` and the reverse), so a hit on either divides `ceil(dmg/2)` onto its single partner; the partner is implicit here (hero <->
	 * `poweredAlly()`) and a link whose partner is gone detaches lazily, as `LifeLink`'s own `Actor.findById(object) == null` pass does. A lethal share to the hero says
	 * `actors.buffs.lifelink.ondeath` and counts as friendly magic, like Java's `Badges.validateDeathFromFriendlyMagic()` + `GLog.n(...)`.
	 */
	applyLifeLinkSplit(this: DungeonScene, defender: Creature, damage: number): { damage: number; kingDown: boolean } {
		const partner = this.spellLifeLinkPartner(defender);
		if (partner) {
			//One partner, so `ceil(dmg / (links + 1))` is the subject share.
			const share = runLifeLinkShare('subject', damage, 0);
			this.applyCharacterDamage(partner, share, {
				pierceArmor: true, cause: partner.isHero ? 'friendlyMagic' : 'foe', lifeLink: true, magical: true,
				onHeroDeath: () => this.say(t('actors.buffs.lifelink.ondeath'), 'negative'),
			});
			return { damage: share, kingDown: false };
		}
		if (defender.kind !== 'king' && !defender.isHero) {
			const linkKing = this.creatures.find((c) => c.kind === 'king' && c.hp > 0 && this.kingLinkedAdds.has(defender));
			if (linkKing) {
				const share = runLifeLinkShare('subject', damage, 0);
				this.applyCharacterDamage(linkKing, share, { pierceArmor: true, cause: 'foe', lifeLink: true });
				return { damage: share, kingDown: linkKing.hp <= 0 };
			}
		}
		if (defender.kind === 'king' && defender.hp > 0) {
			const live = [...this.kingLinkedAdds].filter((s) => s.hp > 0);
			if (live.length > 0) {
				const share = runLifeLinkShare('king', damage, live.length);
				for (const subject of live) this.applyCharacterDamage(subject, share, { pierceArmor: true, cause: 'foe', lifeLink: true });
				return { damage: share, kingDown: false };
			}
		}
		return { damage, kingDown: false };
	},

	/**
	 * The other end of a `LifeLinkSpell` link (see `applyLifeLinkSplit`): the hero's partner is the powered ally, the ally's is the hero. `undefined` when `c` carries no
	 * link or the partner is gone (the stale link is dropped here, mirroring `LifeLink.detach()`'s mutual cleanup).
	 */
	spellLifeLinkPartner(this: DungeonScene, c: Creature): Creature | undefined {
		if (c.buffs['lifeLink'] === undefined) return undefined;
		const partner = c.isHero ? this.poweredAlly() : (c.buffs['powerOfMany'] !== undefined && c.hp > 0 ? this.hero : undefined);
		if (partner && partner.hp > 0 && partner.buffs['lifeLink'] !== undefined) return partner;
		delete c.buffs['lifeLink'];
		if (partner) delete partner.buffs['lifeLink'];
		return undefined;
	},

	/**
	 * T61 slice 11: the boss soak pools and link splits of a landed `attack()` -
	 * Viscosity deferral, PowerOfMany taken, the LifeLink split both ways, Doom,
	 * FIERY source halving, the ally ShieldOfLight cut, the DKBarrier/statue/DM-300
	 * pools and the Rotting/Soiled fist overrides. Verbatim move; a deferred hit or a lethal
	 * King share reports `finished` instead of returning out of `attack()` directly.
	 */
	applyBossSoaks(this: DungeonScene, attacker: Creature, defender: Creature, damage: number): { damage: number; finished: boolean } {
		//ORDER (R001, 2026-10-05): this tail now runs `Char.damage()`'s own sequence in the SAME order as `applyCharacterDamage` (panelsSingleUse.ts), so the two
		//routes can no longer drift: [defenseProc cut] -> LifeLink split -> PowerBuff -> Doom -> source element -> `damage()` curves -> sapper quarter ->
		//Viscosity/DKP3/Rusted deferral -> Rotting/Soiled fist overrides -> PhantomPiranha half. The shield pools (Block, DivineShield, DKBarrier, DM-300 barrier,
		//PowerOfMany Barrier, BruteRage) are `commitCharacterHp`'s `absorbCreatureShields`, shared by both routes. Before this, `attack()` ran curves and absorbs
		//ahead of the link/Doom chain (and the deferral ahead of the link), so a Doomed Slime or a linked Pylon rounded differently from the same hit by a bomb.
		//`Char.defenseProc()`'s ShieldOfLight half on the ally side (tag `v3.3.8`): the Priest's cast tracks the powered ally too for one turn less (3f), and a
		//hit on it from the tracked enemy loses the same `NormalIntRange(min, 2*min)` (`min = 1 + points`), clamped at zero. It is a pre-armor `defenseProc`,
		//so it leads the `damage()` sequence below, mirroring the hero-side cut in `applyHeroDefense`. Attack path only: other sources have no attacker to track.
		if (!defender.isHero) {
			damage = runDefenseCuts({ damage, skeletonWard: false, shieldOfLight: defender.buffs['shieldOfLight'] !== undefined && defender.shieldOfLightTarget === attacker.id, shieldOfLightRank: this.talentRank('shield_of_light') }, simulationRandom);
		}
		//LifeLink (`Char.damage()`): see `applyLifeLinkSplit`. A share lethal to the King ends the swing here (the boss-death transition owns the rest).
		//The hero's own link split runs in `applyHeroDefense`, ahead of `absorbHeroDamage` (Java's `Char.damage()` splits before its shield chain), so it is skipped here.
		if (!defender.isHero) {
			const link = this.applyLifeLinkSplit(defender, damage);
			if (link.kingDown) return { damage, finished: true };
			damage = link.damage;
		}
		// `Char.damage()` (tag `v3.3.8`): PowerOfMany reduces damage taken by 25%, or
		// by `30% + 5% per LIFE_LINK rank` while the powered ally has that talent.
		// This scene seam represents the attack() path; every other source shares the
		// same reduction through `applyCharacterDamage` (R105).
		if (defender.buffs['powerOfMany'] !== undefined) {
			//The `30% + 5% per LIFE_LINK rank` factor needs the `LifeLinkSpellBuff` on the defender; a plain PowerBuff is 25%.
			damage = Math.round(damage * powerOfManyDamageFactor(defender.buffs['lifeLinkSpellBuff'] !== undefined ? this.talentRank('life_link') : 0));
		}
		if (!defender.isHero) {
			damage = doomDamage(damage, defender);
			//`Char.damage()`'s `resist(srcClass)` (`Char.java`, tag `v3.3.8`) halves an Elemental's own melee hit on the holder of the matching property - FireElemental on FIERY,
			//FrostElemental on ICY, ShockElemental on ELECTRIC (`elementalMeleeSourceDamage`) - right after Doom like the dispatch.
			damage = elementalMeleeSourceDamage(damage, attacker.kind, attacker.elementalType,
				defender.kind, defender.elementalType, defender.yogFistType);
		}
		//Every defender-side `damage()` override (`Pylon` 14+/15, `Eye` /4 while charging, `DemonSpawner` 19+/20, `Slime`/`CausticSlime` 4+/5) applies here, at the
		//dispatch's point: after Doom and the element, before the deferral and the shields. The attacker's own multipliers and procs all ran upstream.
		damage = applyDefenderDamageCurves(defender.kind, damage, { beamCharged: defender.beamCharged === true });
		damage = this.gnollMineDamageTaken(defender, damage);
		//`DwarfKing.damage()` (phase 3) and `RustedFist.damage()` both bank every hit into the same `Viscosity.DeferedDamage` pool the glyph uses instead of
		//losing HP, paying it out on their own turns - source-independent `damage()` overrides, so `applyCharacterDamage` runs the same call at the same point.
		if (this.deferMonsterDamage(defender, damage)) return { damage, finished: true };
		//`RottingFist.damage()` converts the blow to Bleeding instead of HP damage, and `SoiledFist.damage()` blunts it by the grass cut (see both helpers).
		//Burning itself does no damage to a soiled fist - see the DoT tick, which skips it.
		damage = this.rottingBleedConvert(defender, damage, attacker === this.hero && this.abilityHarvestNext > 0);
		damage = this.soiledGrassCut(defender, damage);
		//`PhantomPiranha.damage()` halves a non-adjacent hit, then teleports the surviving fish (`commitCharacterHp` carries the teleport).
		if (this.isPhantomRemoteHit(attacker, defender)) damage = Math.round(damage / 2);
		return { damage, finished: false };
	},

	/**
	 * T61 slice 12: the executes and damage application of a landed `attack()` -
	 * Combined/Assassin lethality, the shield absorb, the HP write, the fade
	 * transitions, and Grim. Verbatim move; a fade reports `finished` instead of
	 * returning out of `attack()` directly, and the execute flag returns alongside
	 * the damage because the Brute-revive branch reads it far below.
	 */
	/**
	 * T61 slice 13: the boss post-damage hooks of a landed `attack()` - the DM-300
	 * supercharge edge, Tengu/Gnoll/Crystal/Yog hooks, and the fist half-HP edge.
	 * Verbatim move; every hook reads the same pre-hit HP the inline code did.
	 */
	runBossDamageHooks(this: DungeonScene, defender: Creature, preHp: number): void {
		//DM300.damage()/supercharge(): normal mode stops at HT/3 after the first phase and
		//HT*2/3 after the second; the Stronger Bosses challenge uses three HT/4 brackets.
		//The threshold is checked after all armor/proc damage but before death bookkeeping,
		//matching Java's HP floor and pylon activation edge.
		this.lockedFloorBossDamage(defender, preHp - defender.hp, preHp - defender.hp);
		if (defender.kind === 'dm300') {
			const activated = defender.dmPylonsActivated ?? 0;
			const threshold = dm300SuperchargeThreshold(defender.maxHp, activated, isChallengeEnabled('stronger_bosses'));
			if (dm300SuperchargeEntry(defender.dmSupercharged, defender.hp, threshold)) {
				defender.hp = threshold;
				this.dm300Supercharge(defender);
			}
		}
		if (defender.kind === 'tengu') this.clampTenguBracket(defender, preHp);
		this.gnollMineAfterDamage(defender, preHp);
		this.crystalMineAfterDamage(defender);
		//`BrightFist`/`DarkFist.damage()`'s half-HP edge (see `brightDarkHalfHp`): only Bright
		//costs the hero `daze` here - Dark's price is detaching the hero's Light, which this
		//port has no model for. Java's Blindness is a cosmetic screen darkening (a FlavourBuff
		//with no mechanical effect), so the port keeps its `daze` stand-in for Bright's half.
		this.brightDarkHalfHp(defender, preHp);
		if (defender.kind === 'yog' && defender.hp > 0) this.yogDamageHook(defender, preHp);
	},

	/**
	 * `Brute.isAlive()` + `triggerEnrage()` / `ArmoredBrute.triggerEnrage()` (tag `v3.3.8`) as the one shared decision: a Brute at `HP <= 0` that has not raged yet
	 * attaches `BruteRage` (`HT/2 + 4` shield) / `ArmoredRage` (`HT/2 + 1`), says so, and lives on. `hp` is pinned at `BRUTE_RAGE_ALIVE_HP` for as long as the pool
	 * holds (see `Creature.rageShield`). Called by `resolveAttackDeath` for the melee/thrown tail and by `kill()` for every other lethal seam, so a bomb, a trap or a
	 * wand no longer kills a fresh Brute outright. Java also `spend(TICK)`s the Brute on enrage: `rageSpendDebt` makes its next mob turn a lost one.
	 */
	enrageBrute(this: DungeonScene, defender: Creature): boolean {
		const revival = runBruteRevival({ kind: defender.kind, maxHp: defender.maxHp, hp: defender.hp, hasRaged: defender.hasRaged === true });
		if (!revival.revive) return false;
		defender.hasRaged = true;
		defender.raged = true;
		//`ShieldBuff.setShield()`: only ever raises the pool.
		defender.rageShield = Math.max(defender.rageShield ?? 0, revival.shield);
		defender.hp = BRUTE_RAGE_ALIVE_HP;
		//`triggerEnrage()`'s `spend( TICK )`: the Brute pays one tick, i.e. skips its next turn (`takeMonsterTurn` consumes the flag).
		defender.rageSpendDebt = true;
		if (revival.armoredRageTicks !== null) defender.armoredRageTicks = revival.armoredRageTicks;
		this.say(t('port.log.bruterage'), 'negative');
		return true;
	},

	/**
	 * T61 slice 17: the death resolution of a landed `attack()` - the ghoul/king
	 * hooks, the Brute revival, cape retaliation, combo feed, the kill block,
	 * and the swarm split. Verbatim move; every path already returned true,
	 * so the seam returns the same boolean the call site returns.
	 */
	resolveAttackDeath(this: DungeonScene, attacker: Creature, defender: Creature, damage: number, preHp: number, capeRetaliation: number): boolean {
		if (defender.hp <= 0 && defender.kind === 'ghoul') this.ghoulDown(defender);
		//DwarfKing P1: taken damage accelerates both cooldowns (`-= taken/8`).
		if (defender.kind === 'king' && (defender.kingPhase ?? 1) === 1 && defender.hp > 0) {
			defender.kingSummonCd = kingCooldownAfterHit(defender.kingSummonCd ?? 0, preHp, defender.hp);
			defender.kingAbilityCd = kingCooldownAfterHit(defender.kingAbilityCd ?? 0, preHp, defender.hp);
		}
		//Phase transitions ride the damage event, not the King's next turn (see
		//`kingDamageHook`): accel first, then the transition, matching Java's order.
		if (defender.kind === 'king' && defender.hp > 0) this.kingDamageHook(defender);
		//Tengu bracket jumps resolve after the hit (procs included) but before death.
		if (defender.kind === 'tengu' && defender.hp > 0) this.tenguBracketJump(defender, preHp);

		//`Brute.isAlive()`/`triggerEnrage()`: the first time it would die, it enrages instead (see `enrageBrute`).
		//Only ever fires once (`hasRaged`). `kill()` carries the same decision as a backstop for every other lethal seam.
		if (this.enrageBrute(defender)) return true;

        // Cape of Thorns returns the deflected amount to an adjacent attacker.
        // Defer it until this resolver has finished reading the attacker, because the
        // direct damage may kill and remove that creature from the scene.
        if (capeRetaliationApplies(capeRetaliation, attacker.hp, Char.isHero(attacker), Roguelike.chebyshevDistance(attacker, defender))) {
            this.applyBlastDamage(attacker, capeRetaliation, true, 'foe');
        }
		//`Hero.actAttack()`/`doThrow()`: a landed hit on an enemy feeds the Gladiator's `Combo.hit()` (which also
		//reads whether that hit killed, hence after the brute-revival block). `Combo.doAttack` swings never do.
		if (Char.isHero(attacker) && !Char.isAlly(defender) && !this.comboSuppressHit) this.comboHit(defender);
		if (defender.hp <= 0) {
			//Mob.die()'s kill triggers gate on the *cause* (`hero || Weapon || Enchantment`),
			//so missile kills count too - `isHero` (true for the hero and its thrown-missile
			//copy alike) rather than the melee-only `attacker === this.hero` reference check.
			//Lethal Momentum's own chance resolves in the seam (`lethalMomentumChance`:
			//Java's `0.34+0.33/point`, 0.67 at rank 1, certain at 2); only its trigger was
			//narrowed to melee, fixed the same way here.
			//Endless Rage's old free-turn line is gone outright: real `ENDLESS_RAGE` only raises
			//the Berserk rage cap (`1+0.1667x` max power), which needs the rage gain/decay clock
			//this port doesn't model (see the Berserk row) - a free turn had no Java basis.
			if (Char.isHero(attacker) && this.talentRank('lethal_momentum') > 0 && runProcRoll({ proc: 'lethalMomentum', rank: this.talentRank('lethal_momentum') }, simulationRandom)) this.freeTurnNext = true;
			if (Char.isHero(attacker)) this.lethalHasteOnKill();
			this.kill(defender);
			return true;
		}
		if (defender.kind === 'swarm') this.swarmSplit(defender, damage, preHp);
		return true;
	},
	runHitRiders(this: DungeonScene, attacker: Creature, defender: Creature, damage: number, charmedForTarget: boolean, cloneDefenderGate: boolean): void {
		if (attacker.statueEnchant) this.statueEnchantProc(attacker, defender, damage);
		//Weapon-ability riders staged by `useWeaponAbility`: heavy blow dazes 5 turns
		//(`ability_desc`: "dazes for 5 turns, reducing accuracy and evasion by 50%" - the
		//port's shared `daze`), harvest bleeds the stated fraction of the dealt damage, and
		//Spike knocks the target back (the port's straight shove; lunge only steps the hero - its descs mention no knockback). Consumed on the hit.
		//`Crossbow` melee with an armed charged shot knocks back 4 and disarms on the
		//hit, kill or not (`Crossbow.proc`, tag `v3.3.8` - no alive check there either).
		if (attacker === this.hero && this.chargedShotArmed && this.weaponMeleeKey() === 'crossbow') {
			const dx = Math.sign(defender.x - this.hero.x);
			const dy = Math.sign(defender.y - this.hero.y);
			for (let step = 0; step < 4; step++) {
				const next = runShoveStep(defender, dx, dy, (x, y) => this.level.passable(x, y) && !this.creatureAt(x, y));
				if (!next) break;
				this.moveTo(defender, next);
			}
			this.chargedShotArmed = false;
		}
		if (attacker === this.hero && defender.hp > 0) {
			if (this.abilityDazeNext) addBuff(defender, 'daze', 5);
			//Harvest replaces the strike's damage with its flat amount and applies that
			//same amount as bleeding (`Char.damage` with `HarvestBleedTracker`, tag
			//`v3.3.8`): `setBleeding` retains the strongest active bleed, matching
			//`Bleeding.set`. Consumed on the hit (a missed strike keeps it for the next
			//landed one - see the resolver).
			if (this.abilityHarvestNext > 0) {
				setBleeding(defender, this.abilityHarvestNext, 'harvestBleed');
				this.abilityHarvestNext = 0;
			}
			if (this.abilityKnockbackNext) {
				//`Glaive`/`Spear` spike knockback: the port's established straight shove
				//(see Heroic Leap above), one cell directly away from the hero.
				const dx = Math.sign(defender.x - this.hero.x);
				const dy = Math.sign(defender.y - this.hero.y);
				const next = runShoveStep(defender, dx, dy, (x, y) => this.level.passable(x, y) && !this.creatureAt(x, y));
				if (next) this.moveTo(defender, next);
			}
		}
		this.abilityDazeNext = false;
		this.abilityKnockbackNext = false;
		//Charm.recover() spends five turns when the charmed actor reaches its
		//recorded object; preserve that shortens-on-contact behavior for both
		//Affection and Friendly charms.
		if (charmedForTarget && attacker.buffs.charm !== undefined) {
			const charmLeft = runCharmRecover(attacker.buffs.charm);
			if (charmLeft === null) {
				delete attacker.buffs.charm;
				this.charmTargets.delete(attacker.id);
			} else attacker.buffs.charm = charmLeft;
		}
		//Repulsion.proc() (items/armor/glyphs/Repulsion.java, tag 4.0.0-beta): an
		//adjacent attacker is pushed directly away from the armor wearer with
		//round(2 * max(1, (level+1)/(level+5) * Arcana)). The port has no Ballistica/
		//WandOfBlastWave primitive, so the equivalent existing straight shove is used;
		//it still stops at walls/occupants and lets moveTo apply flying/chasm and piranha
		//post-move rules. This is deliberately after damage, while Java's armor proc is
		//inside Char.damage(), because the observable result is the same hit plus displacement.
		if ((Char.isHero(defender) || cloneDefenderGate) && ((this.armorGlyphActive(defender) && this.armorGlyph === 'repulsion') || (Char.isHero(defender) && this.trinityBodyGlyphIs('repulsion'))) && attacker.hp > 0
			&& Roguelike.chebyshevDistance(attacker, defender) <= 1) {
			const level = this.degradedLevel(this.armorLevel);
			const repulsion = runRepulsionDecision(level, this.armorProcMultiplier(defender), simulationRandom);
			if (repulsion.proc) {
				const power = repulsion.power;
				const dx = Math.sign(attacker.x - defender.x);
				const dy = Math.sign(attacker.y - defender.y);
				for (let step = 0; step < power; step++) {
					//a flying attacker may be shoved out over a pit (Java: `avoid`, not `passable`),
					//but not into a cell Java forced solid - see `canStepOnto`
					const next = runShoveStep(attacker, dx, dy, (x, y) => (this.canStepOnto(x, y) || (attacker.flying === true && this.isChasmCell(x, y))) && !this.creatureAt(x, y));
					if (!next) break;
					this.moveTo(attacker, next);
					if (attacker.hp <= 0) break;
				}
			}
		}
		// CrystalMimic.attackProc(): after its crystal-chest reveal it repositions the
		// struck hero to a neighbouring free cell instead of dealing bonus damage.
		if (attacker.kind === 'crystalMimic' && Char.isHero(defender) && defender.hp > 0) {
			const candidates = Roguelike.neighbourOffsets(8)
				.map(([dx, dy]) => ({ x: defender.x + dx, y: defender.y + dy }))
				.filter((at) => this.level.passable(at.x, at.y) && !this.creatureAt(at.x, at.y));
			const at = Random.element(candidates);
			if (at) {
				this.moveTo(this.hero, at);
				this.say(t('port.log.mimicdisplace'), 'warning');
			}
		}
	},
	runOnHitHooks(this: DungeonScene, attacker: Creature, defender: Creature, damage: number, roseArmorGate: boolean, cloneDefenderGate: boolean, cloneGearSwing: boolean, roseWeaponSwing: boolean): boolean {
		let delegatedDone = false;
		//Illuminated already detached up front at the Searing Light site (any attacker,
		//like Java's `Char.attack()`), so there is nothing left to consume here.
		//`MirrorImage.attackProc()` (tag `v3.3.8`): the image's own landed hits deal the
		//holy bonus (Paladin ? 6 : 2) while the hero's buff is up. Java scales by the
		//wielded-arm multiplier, which reads 1.0 on an image (no rings, no own
		//Berserk), so the port keeps the flat value; the later `hp <= 0` backstop
		//credits the kill, as with every other on-hit damage block.
		if (attacker.allyKind === 'mirror' && this.hero.buffs['holyWeapon'] !== undefined
			&& !defender.magicImmune && defender.hp > 0) {
			//The holy hit is a full `Char.damage()` on the image's target, so it goes through the shared dispatch (which supplies Doom); no DR, kill left to the backstop.
			const dealt = runOnHitDamage({ rule: 'mirrorHoly', bonus: holyWeaponBonus(this.subclass()) });
			this.applyCharacterDamage(defender, dealt, { pierceArmor: true, cause: 'foe', deferKill: true });
		}
		if (Char.isHero(attacker)) {
			this.heroOnHit(attacker, defender, damage);
			//The clone's `defenseProc` must also run when the *hero* attacks it - the defend-side
			//glyph sites live in `mobOnHit`, which the branch below otherwise reaches only for a
			//non-hero attacker. Same single roll, same gate.
			if (defender.allyKind === 'shadowClone' || roseArmorGate) this.mobOnHit(attacker, defender, damage, cloneDefenderGate);
		} else {
			//`ShadowAlly.attackProc()`'s delegated `Weapon.proc` half lives in `heroOnHit`, which
			//owns the affix-keyed branches; `gearDelegated` keeps it to the weapon slot, so the
			//hero-only Battlemage/Monk hooks there never fire for a clone.
			if (cloneGearSwing || roseWeaponSwing) {
				this.heroOnHit(attacker, defender, damage, true);
				delegatedDone = true;
			}
			this.mobOnHit(attacker, defender, damage, cloneDefenderGate);
			//`Hero.defenseProc()`: a blow that lands on a Berserker builds rage.
			if (defender === this.hero) this.rageOnDamage(damage);
			// ShockElemental.meleeProc (Elemental.java, tag v3.3.8) calls
			// Shocking.arc after the primary hit, then `ch.damage(round(dmg*0.4))`
			// per arc hit - `Char.damage` never rolls armor, so the arc pierces.
			// The planner reproduces Java's solid-cell radius recursion; each
			// returned hit uses the armor-piercing blast seam plus death.
			if (attacker.kind === 'elemental' && attacker.elementalType === 'shock') {
				const arc = planShockElementalArc(
					attacker.id,
					defender,
					damage,
					this.creatures,
					(origin) => this.pathfinder.distanceMap(origin),
					(x, y) => this.level.index(x, y),
					(x, y) => !this.level.passable(x, y),
					(target) => this.level.get(target.x, target.y) === WATER,
				);
				for (const targetId of arc.targetIds) {
					const target = this.creatures.find((creature) => creature.id === targetId);
					//`Char.Property.ELECTRIC` (`Char.java`, tag `v3.3.8`): the arc hits as
				//`Shocking`, so every holder takes the `Math.round` half of the 0.4x.
				if (target && target.hp > 0) this.applyBlastDamage(target,
					runOnHitDamage({ rule: 'shockArc', arcDamage: arc.damage, target: { kind: target.kind, elementalType: target.elementalType, yogFistType: target.yogFistType } }),
					true, 'foe');
				}
			}
		}
		return delegatedDone;
	},
	presentLandedHit(this: DungeonScene, attacker: Creature, defender: Creature, surprise: boolean, subject: string, object: string, damage: number): void {
		//`Mob.defenseProc()`'s SoulMark branch (tag `v3.3.8`; the rule is `soulMarkHeal`): a landed melee/thrown hit on a
		//marked mob feeds the hero's hunger by `restoration * SOUL_EATER / 3` and heals `ceil(restoration * 0.4)`, where
		//`restoration = min(damage, HP + shielding)` of the victim *before* the blow (the port has applied the damage by
		//now, so that is `hp + damage`; its shield pools are already drained, so shielding counts as 0) and a blow not from the
		//hero is scaled by `0.4 * SOUL_SIPHON / 3`. Wand zaps call `damage()` directly in Java and never reach this seam;
		//the spirit-bow shot path does not either (it resolves its own hit) - stated in the coverage row.
		if (defender.buffs['soulmark'] !== undefined && !Char.isHero(defender) && damage > 0) {
			const mark = soulMarkHeal(damage, defender.hp + damage, 0, Char.isHero(attacker),
				this.talentRank('soul_siphon'), this.talentRank('soul_eater'));
			if (mark.satiety > 0) this.hunger = Math.max(0, this.hunger - mark.satiety);
			if (mark.heal > 0 && this.hero.hp < this.hero.maxHp) {
				const healed = Math.min(this.hero.maxHp, this.hero.hp + mark.heal) - this.hero.hp;
				this.hero.hp += healed;
				this.showHeal(this.hero, healed);
			}
		}
		//The hit cue is pure audio, so it lives with the rest of the hit presentation (it used to open `openLandedHit`; no resolution step reads it).
		runState.audio.cue('hit', 0.6);
 		// FrostImbue.proc(): a surviving enemy hit receives Chill for two turns. The compact
 		// status model uses the same short-duration movement/turn lock as the closest Chill hook.
 		if (attacker === this.hero && this.hero.buffs['frostImbue'] && defender.hp > 0 && !Char.isHero(defender) && !Char.isNPC(defender) && !buffBlocked(defender, 'cripple')) {
 			defender.buffs['cripple'] = 2;
 		}
 		//`FireImbue.proc()` (`actors/buffs/FireImbue.java`, tag `v3.3.8`): a surviving enemy
 		//hit reignites Burning on a 1-in-2 (`Buff.affect(enemy, Burning.class).reignite(enemy)`
 		//- prolong, never a fresh overwrite - routed through the shared gate like every
 		//other fire source, so the holder-immunity and kind refusals still apply).
 		if (attacker === this.hero && this.hero.buffs['fireImbue'] && defender.hp > 0 && !defender.isHero && !defender.isNPC) {
 			if (runProcRoll({ proc: 'fireImbue' }, simulationRandom)) reigniteBuff(defender, 'burning');
 		}
		//Statue.damage() (Statue.java, tag v3.3.8): any damage flips PASSIVE to HUNTING.
		//ArmoredStatue inherits it unchanged, so both kinds wake here - previously only
		//`statue` did, leaving a struck armored statue asleep forever.
		if (defender.kind === 'statue' || defender.kind === 'armoredStatue') defender.sleeping = false;
		this.showDamage(defender, damage);
		passiveIdOnHit(this, attacker, defender); //`Weapon.proc` / `Armor.proc`: a landed hit counts toward identifying the worn gear
		//`Mob.defenseProc()` surprise presentation (`Mob.java`, tag `v3.3.8`): a
		//surprise hit plays `HIT_STRONG` and shows the red `Wound` slash when the
		//hero attacked with Preparation up, the `!` `Surprise` mark otherwise.
		if (surprise && Char.isHero(attacker) && !Char.isHero(defender) && !Char.isNPC(defender)) {
			this.showSurpriseMark(defender, attacker.prepLevel !== undefined);
		}
		if (defender.kind === 'demonSpawner') {
			defender.spawnCooldown = Math.max((defender.spawnCooldown ?? 60) - damage, -20);
		}
		defender.sleeping = false;
		//`Mob.defenseProc()` (tag v3.3.8): a mob hit by an enemy `aggro`s it and sets `target = enemy.pos`,
		//so it heads for where the blow came from even when the attacker is outside its field of view
		//(a thrown dart, a wand bolt from across the room). `lastSeen` is this port's hunt target; a mob
		//that still sees the hero refreshes it every turn anyway.
		if (Char.isHero(attacker) && Char.isMob(defender) && !defender.fleeing) {
			defender.lastSeen = { x: attacker.x, y: attacker.y };
		}
		//Char.damage(): incoming damage detaches MagicalSleep before normal damage
		//resolution; the port's marker/paralysis pair is the equivalent state.
		if (defender.buffs['magicalSleep'] !== undefined) {
			delete defender.buffs['magicalSleep'];
			delete defender.buffs['paralysis'];
		}
		recoverFromFear(defender.buffs); //`Char.damage()`: `Terror.recover()` / `Dread.recover()`
		this.sprite(defender).setColorAdd(1, 1, 1);
		spawnBloodBurst(this, attacker, defender, damage);
		//the one log line whose severity depends on which way the blow went: SPD colours
		//damage the hero takes red and leaves the hero's own hits plain
		this.say(
			t('port.log.hit', { subject, verb: t(Char.isHero(attacker) ? 'port.log.verb.hithero' : 'port.log.verb.hit'), object, damage }),
			Char.isHero(defender) ? 'negative' : 'info'
		);
	},
	applyExecutesAndDamage(this: DungeonScene, attacker: Creature, defender: Creature, gearAttacker: boolean, phantomRemote: boolean, damage: number): { damage: number; finished: boolean } {
		//The execute mechanics are Java's last step in `attack()`: they run after
		//`enemy.damage()` has applied everything above - the `damage()` overrides (including
		//`SoiledFist`'s grass reduction just above), the shield pools, and the HP bookkeeping -
		//and they set the target's HP to zero outright rather than routing a damage value
		//through steps that could still reduce it. The `defender.hp - damage > 0` guard mirrors
		//Java's own `enemy.isAlive()` check after `damage()` returned: a hit that already kills
		//does not also report an execution.
		//
		//Java's two mechanics are now both real. `Preparation.canKO` (`Char.java` 524-539) fires
		//only while the attacker's Preparation buff is up - i.e. only out of invisibility - and
		//tests the target's HP against `AttackLevel.KOThreshold()`'s table, indexed by the level
		//reached (1/3/5/9 turns invisible) and the `enhanced_lethality` rank, with a strict `<`
		//and one fifth of the threshold for a `BOSS`/`MINIBOSS`. `CombinedLethality`
		//(`Char.java` 541-561) excludes those two properties outright and uses
		//`<= 0.4*points/3`. Both mechanics test
		//the HP the hit actually leaves: every reduction above (curves, shields, pools, the
		//grass cut) lands in `damage` before this point, so `defender.hp - damage` is what the
		//HP write in `commitCharacterHp` below applies - there is no pre-shield prediction here. Both
		//also require the hit to have left the target alive (`predictedHp > 0`, Java's own
		//`enemy.isAlive()` check after `damage()` returned): a hit that already kills reports
		//the kill below, not an execution.
		//
		//`CombinedLethality`'s arming gate is Java's own too (`Char.java` 541-542): the
		//tracker's weapon must differ from the attacking weapon (`!=`, instance identity),
		//the attacker must be the hero, and the attacking weapon a `MeleeWeapon`. The port
		//reads that as: a live tracker, a hero melee swing (never a throw - bow shots and
		//thrown hits never reach this method anyway), a wielded weapon (never the unarmed
		//`startingWeapon`), and an instance id (falling back to the bag id) that is not the
		//stored one. `enemy.alignment != alignment` is the `!defender.isAlly` below (every
		//hero-targetable creature here is hostile - the ability and throw aimers refuse
		//allies outright - so the only theoretical miss is Java's NEUTRAL sheep, which
		//this port spawns as an ally). The tracker detaches unconditionally once the gate
		//holds, whether or not the threshold fired - Java's `combinedLethality.detach()`.
		//An execute sets `enemy.HP = 0` and detaches a BruteRage that EXISTS (`Char.attack()`, tag `v3.3.8`): see the execute block below.
		//The HP the hit leaves is read after every shield pool (Block, DivineShield, DKBarrier, DM-300's barrier, PowerOfMany, BruteRage), as Java's post-`damage()` `isAlive()`/`HP` reads are.
		const predictedHp = defender.hp - shieldedDamagePreview(defender, damage, this.ascendedTurns > 0);
		const clStoredWeapon = this.clAbilityWeaponInstanceId ?? this.clAbilityWeaponClass;
		const clSwingWeapon = this.weaponInstanceId ?? this.weaponId;
		//`attackingWeapon() instanceof MeleeWeapon`: a hero melee swing with a wielded
		//weapon (never a throw - bow shots and thrown hits never reach this method
		//anyway - and never the unarmed `startingWeapon`).
		//Both halves decide in `executeDecision` (`simulation/attackGates.ts`), dispatched through the shared runtime.
		const decision = runExecuteDecision({
			trackerTurns: this.clAbilityTurns,
			storedWeapon: clStoredWeapon,
			swingWeapon: clSwingWeapon,
			isHeroMelee: attacker === this.hero && attacker.attackMode !== 'throw' && this.weaponId !== 'startingWeapon',
			targetIsAlly: Char.isAlly(defender),
			bossOrMiniboss: defender.boss === true || defender.miniboss === true,
			combinedLethalityPoints: this.talentRank('combined_lethality'),
			prepLevel: attacker.prepLevel,
			enhancedLethalityRank: this.subclass() === 'assassin' ? this.talentRank('enhanced_lethality') : 0,
			predictedHp,
			maxHp: defender.maxHp,
		});
		const clGate = decision.gate;
		const combinedLethality = decision.combined;
		const assassinLethality = decision.assassin;
		if (attacker === this.hero && (combinedLethality || assassinLethality)) {
			damage = defender.hp;
			//`Char.attack()` (tag `v3.3.8`) runs the identical `enemy.HP = 0` + `if (enemy.buff(Brute.BruteRage.class) != null) detach()` block for both the
			//Assassin's Preparation KO and Combined Lethality: the detach clears the pool of a Brute that is ALREADY enraged, which then dies; a fresh Brute has no
			//buff to detach, so `enemy.isAlive()` re-asks `Brute.isAlive()` and it enrages as usual (`resolveAttackDeath` -> `enrageBrute`). The port used to veto
			//the first rage on an execute outright, which Java does not do.
			delete defender.rageShield;
			this.say(t('port.log.talentexecute'), 'positive');
		}
		if (clGate) {
			this.clAbilityTurns = 0;
			this.clAbilityWeaponClass = null;
			this.clAbilityWeaponInstanceId = undefined;
		}
		//`Char.damage()`'s tail (shields, HP write, PhantomPiranha teleport, Mirror/Prismatic fades) is the one shared `commitCharacterHp`, the same call
		//`applyCharacterDamage` makes for every other source; the hit-specific pre-processing above stays attack-side (see the row for why).
		const committed = this.commitCharacterHp(defender, damage, phantomRemote ? { attacker } : null);
		damage = committed.damage;
		if (committed.faded) return { damage, finished: true };
		//`Grim.proc()`/`Char.damage()` + `GrimTracker` (tag v3.3.8): the enchant arms
		//after the hit, then rolls against `(0.5 + .05*buffedWeaponLevel) * Arcana`
		//scaled by the square of the defender's missing-HP fraction. A successful roll
		//deals `round(currentHP)` extra damage, so it can finish a target immediately.
		//The old port used a flat 15%/15-damage post-hit stand-in in `heroOnHit`; doing
		//this at the central damage boundary preserves the real pre-death ordering and
		//also handles Unstable's delegated Grim effect.
		//`Grim` is one of `AntiMagic.RESISTS`' listed enchant classes: `Char.damage()` zeroes any
		//hit whose source class is in that set for a MagicImmune defender (an AntiMagic champion),
		//so the proc's bonus execute damage must not apply to one either.
		//`Grim.proc()` returns early when the defender `isImmune(Grim.class)` (`Grim.java`, tag
		//`v3.3.8`), and `Char.Property.BOSS` lists `Grim` in its immunities (`Char.java:1364`) -
		//so bosses never suffer the execute (minibosses carry `MINIBOSS`, whose sets are empty,
		//and stay eligible). The execute itself is `round(HP*resist(Grim.class))`
		//(`Char.damage()`, tag `v3.3.8`), and `Statue` lists `Grim` in its resistances
		//(`Statue.java`, tag `v3.3.8` - inherited by `ArmoredStatue`), each halving it - so a
		//statue takes half the execute, not the full `round(currentHP)`.
		//`Char.damage()` applies the execute as a bare `HP -= extraDmg` inside the same call (no Doom amp, no second shield pass), hence a direct write here and
		//not another `applyCharacterDamage`; the gates and the roll live in `grimExecuteBonus`, shared with the Shockwave path.
		const extra = this.grimExecuteBonus(defender, gearAttacker);
		if (extra > 0) {
			defender.hp -= extra;
			damage += extra;
		}
		return { damage, finished: false };
	},
};
