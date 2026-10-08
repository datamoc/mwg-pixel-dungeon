import type { DungeonScene } from '../../dungeonScene';
import { Game, Random, Roguelike } from 'mwg';
import { addBuff, BUFF_DURATION, doomDamage, type BuffId, type Creature, type Step } from '../../../combat';
import { IMMOVABLE_KINDS, isUndeadOrDemonic, type MonsterId } from '../../../monsters';
import { isChallengeEnabled } from '../../../challenges';
import { t } from '../../../i18n/index';
import { runState } from '../../../runState';
import { TILE } from '../../../dungeonConstants';
import { Char } from '../../../simulation/charState';
import { CIRCLE8_OFFSETS } from '../../../simulation/wandering';
import { assignQuickSpellFlow, castPickedSpell, findHolyTome, tomeSpellKey } from '../../../items/holyTome';
import type { TomeSpellId, TalentSpellId, SubclassSpellId, TrinityFormSpellId } from '../../../simulation/clericSpells';
import { AURA_COST, DIVINE_INTERVENTION_COST, HALLOWED_GROUND_COST, HALLOWED_GROUND_HEAL, HALLOWED_GROUND_ROOTS_TURNS, HOLY_LANCE_COST, JUDGEMENT_COST, LAY_ON_HANDS_COST, LAY_ON_HANDS_SHIELD_CASTS, BEAMING_RAY_COST, BEAMING_RAY_BOOST_TURNS, LIFE_LINK_COST, lifeLinkDuration, MNEMONIC_POSITIVE_BUFFS, PRAYER_COST, RADIANCE_COST, RADIANCE_LIGHT_DARKNESS_TURNS, RADIANCE_LIGHT_TURNS, RADIANCE_PARALYSIS_TURNS, SMITE_COST, WALL_OF_LIGHT_COST, WALL_OF_LIGHT_PARALYSIS_TURNS, WALL_OF_LIGHT_TURNS, beamingRayRange, flashCost, flashRange, hallowedGroundRadius, holyLanceDamage, judgementDamageBase, layOnHandsHeal, prayerExtension, radianceBonusDamage, smiteBonusDamage, tomeCastGate, tomeChargeCap, wallOfLightCost, wallOfLightWidth, divineInterventionShield, divineInterventionExtension } from '../../../simulation/clericSpells';
import { addQuestScore } from '../../../rankings';

/**
 * The HolyTome's Priest/Paladin subclass tier (`ClericSpell.getSpellList()`
 * tiers 3, tag `v3.3.8`): Radiance, HolyLance, MnemonicPrayer, Smite,
 * LayOnHands, AuraOfProtection, HallowedGround, WallOfLight. Split out of
 * `inventoryQuickslot.ts` (group `clericSpellFlows`) once that file's other
 * cleric-spell methods pushed it over its line budget - see
 * `tools/file-budgets.json`.
 */
export const clericSpellFlowsMethods = {
	/**
	 * `DivineIntervention.onCast()` (`DivineIntervention.java`, tag `v3.3.8`): every
	 * ALLY-aligned character except the hero gets a raise-only `DivineShield` of
	 * `100+50*points`; then `onSpellCast()` spends the 5 charges and adds the shared
	 * Ascended `10*chargeUse` shield; only after that is the hero's AscendBuff raised
	 * to the same target (Java orders it so the two "do not stack"), the once-per-form
	 * flag set, and the form extended by `2+points`. All of it lands before the turn is
	 * spent, as Java's buff/charge writes complete before any other actor runs - a cast
	 * on the form's last turn therefore survives it. Sheep and Lotus are skipped: both are
	 * Java NEUTRAL NPCs that this port happens to carry as allies. The yellow `Flare`s
	 * and the `SHIELDED` sprite state are presentation this port does not draw.
	 */
	resolveDivineIntervention(this: DungeonScene, instanceId?: string): void {
		const tome = findHolyTome(this.bag, instanceId);
		if (!tome) return;
		const rank = this.talentRank('divine_intervention');
		if (rank <= 0 || this.ascendedTurns <= 0 || this.ascendedDivineCast
			|| tomeCastGate(tome.cursed === true, this.hero.magicImmune === true, tome.charge ?? tomeChargeCap(tome.level ?? 0), DIVINE_INTERVENTION_COST) !== 'ok') {
			this.say(t('port.log.tomenospell'), 'negative');
			return;
		}
		const shield = divineInterventionShield(rank);
		for (const ally of this.creatures) {
			if (Char.isHero(ally) || !Char.isAlly(ally) || ally.hp <= 0 || ally.allyKind === 'sheep' || ally.allyKind === 'lotus') continue;
			ally.divineShield = Math.max(ally.divineShield ?? 0, shield);
		}
		if (this.hero.buffs['invisibility']) delete this.hero.buffs['invisibility'];
		this.consumeSatiatedSpells();
		this.spendTomeForCast(tome, DIVINE_INTERVENTION_COST, 'divineIntervention');
		if (this.ascendedBarrier.total < shield) this.ascendedBarrier.add(shield - this.ascendedBarrier.total);
		this.ascendedDivineCast = true;
		this.ascendedTurns += divineInterventionExtension(rank);
		this.actionSpentTurn = true;
		this.spendHeroTurn(1);
	},

	/**
	 * `Judgement.onCast()` (`Judgement.java`, tag `v3.3.8`): AscendedForm's
	 * area spell damages every visible hostile character for a normal roll in
	 * `[base, 2*base]`, where base is talent-scaled and increased by prior
	 * Ascended spell casts. The Java Priest branch also applies GuidingLight's
	 * `Illuminated` effect; the Priest branch illuminates every
	 * damaged victim (the plain mark, no tracker - Java's own `Buff.affect`), preserving the damage,
	 * visibility, turn, charge, and cast-counter reset behavior.
	 */
	resolveJudgement(this: DungeonScene, instanceId?: string): void {
		const tome = findHolyTome(this.bag, instanceId);
		if (!tome) return;
		const rank = this.talentRank('judgement');
		const level = tome.level ?? 0;
		if (this.subclass() !== 'priest' && this.subclass() !== 'paladin'
			|| rank <= 0 || this.ascendedTurns <= 0
			|| tomeCastGate(tome.cursed === true, this.hero.magicImmune === true, tome.charge ?? tomeChargeCap(level), JUDGEMENT_COST) !== 'ok') {
			this.say(t('port.log.tomenospell'), 'negative');
			return;
		}
		//`GameScene.flash(0x80FFFFFF)` (`Judgement.onCast()`, tag `v3.3.8`): a screen-wide
		//white flash fired once per cast, ahead of the per-target damage loop below (Java
		//fires it before iterating `Actor.chars()` too). `dungeonScene.ts`'s `screenFlash`
		//is the generic primitive; duration is a stated approximation (see its own doc
		//comment), since Java's own `Fader` timing lives outside this checkout's history.
		this.screenFlash = { color: 0xffffff, timeLeft: 0.3, duration: 0.3 };
		const base = judgementDamageBase(rank, this.ascendedSpellCasts);
		for (const victim of this.creatures) {
			if (!Char.isFoe(victim) || victim.hp <= 0 || !this.fov.isVisible(victim.x, victim.y)) continue;
			//Java calls Char.damage() here; preserve Judgement's normal-range roll and
			//let the shared dispatcher apply Doom, defender overrides, shields and death.
			const rawDamage = Random.normalRange(base, base * 2);
			this.disqualifyBossChallenge(victim);
			this.applyCharacterDamage(victim, rawDamage, { pierceArmor: true, cause: 'foe', skipAura: true });
			//`Judgement.onCast()`'s Priest half (`Judgement.java` 77-78, tag `v3.3.8`): every
			//damaged victim gains the plain `Illuminated` mark (Java's `Buff.affect` - no
			//WasIlluminatedTracker, which only GuidingLight's own path attaches).
			if (this.subclass() === 'priest') addBuff(victim, 'illuminated');
			}
		if (this.hero.buffs['invisibility']) delete this.hero.buffs['invisibility'];
		this.actionSpentTurn = true;
		this.spendHeroTurn(1);
		this.consumeSatiatedSpells();
		this.spendTomeForCast(tome, JUDGEMENT_COST, 'judgement');
		this.ascendedSpellCasts = 0;
	},

	/**
	 * `Flash.onTargetSelected()` (`Flash.java`, tag `v3.3.8`): teleport the
	 * hero to an empty passable cell within `2+points`, then spend the rising
	 * `2+flashCasts` charge cost and one turn. Java additionally rejects cells
	 * that are neither mapped nor visited; this port has no persistent map-memory
	 * array, so passability plus occupancy is the closest available gate and is
	 * recorded as a deliberate simplification in `PORT_COVERAGE.md`.
	 */
	resolveFlash(this: DungeonScene, cell: { x: number; y: number }, instanceId?: string): void {
		const tome = findHolyTome(this.bag, instanceId);
		const rank = this.talentRank('flash');
		const cost = flashCost(this.ascendedFlashCasts);
		if (!tome || !this.ascendedTurns || rank <= 0
			|| tomeCastGate(tome.cursed === true, this.hero.magicImmune === true, tome.charge ?? tomeChargeCap(tome.level ?? 0), cost) !== 'ok') {
			this.say(t('port.log.tomenospell'), 'negative');
			return;
		}
		const inRange = this.level.inside(cell.x, cell.y)
			&& Roguelike.chebyshevDistance(this.hero, cell) <= flashRange(rank);
		const validCell = inRange && this.level.passable(cell.x, cell.y)
			&& (!this.creatureAt(cell.x, cell.y) || (cell.x === this.hero.x && cell.y === this.hero.y));
		if (!validCell) {
			this.say(t('items.scrolls.scrollofteleportation.cant_reach'), 'warning');
			return;
		}
		const from = { x: this.hero.x, y: this.hero.y };
		this.teleportHeroTo(cell.x, cell.y);
		this.playTeleportAppear(from, cell, this.hero);
		this.actionSpentTurn = true;
		this.spendHeroTurn(1);
		this.consumeSatiatedSpells();
		this.spendTomeForCast(tome, cost, 'flash');
		this.ascendedFlashCasts++;
	},

	/**
	 * `LifeLinkSpell.onCast()` (`actors/hero/spells/LifeLinkSpell.java`, tag `v3.3.8`), powered-ally arm: the hero and the powered ally each `prolong` a `LifeLink`
	 * for `round(6.67 + 3.33*points)` turns (their partner is implicit, see `spellLifeLinkPartner`), the ally also gets the `LifeLinkSpellBuff`; then the turn and the
	 * 2-charge spend with the shared Satiated barrier / Ascended shield tail. Presentation follows BeamingRay's precedent: the `Beam.HealthRay` is the shared
	 * zap overlay (a green-tinted one) plus the `zap` cue standing in for `Assets.Sounds.RAY`. The stasis arm (no powered ally, `Stasis.getStasisAlly()`) links the stored ally only.
	 */
	resolveLifeLink(this: DungeonScene, instanceId?: string): void {
		const tome = findHolyTome(this.bag, instanceId);
		const rank = this.talentRank('life_link');
		const powered = this.poweredAlly();
		//`ally = Stasis.getStasisAlly()` when no ally carries the PowerBuff.
		const ally = powered ?? this.stasisAllyOf();
		if (!tome || rank <= 0 || !ally
			|| tomeCastGate(tome.cursed === true, this.hero.magicImmune === true, tome.charge ?? tomeChargeCap(tome.level ?? 0), LIFE_LINK_COST) !== 'ok') {
			this.say(t('port.log.tomenospell'), 'negative');
			return;
		}
		const duration = lifeLinkDuration(rank);
		if (powered) {
			const sprite = this.sprite(ally);
			this.zapBeams.push({
				x1: (this.hero.x + 0.5) * TILE, y1: (this.hero.y + 0.5) * TILE,
				x2: sprite.x + sprite.width / 2, y2: sprite.y + sprite.height / 2,
				timeLeft: 1, duration: 1, color: 0x44ff66,
			});
		}
		//The stasis arm's `Beam.HealthRay` runs from the hero to itself (`hero.sprite.operate`): a zero-length ray has no overlay here, only the cue.
		runState.audio.cue('zap');
		//`Buff.prolong` keeps the longer of the running clock and the new duration. The hero's half exists only for a powered ally: a stored ally gets
		//both buffs (frozen with it - `clearTime()`) and hands the link to the hero when it reappears (`releaseStasisAlly`).
		for (const target of powered ? [this.hero, ally] : [ally]) addBuff(target, 'lifeLink', Math.max(duration, target.buffs['lifeLink'] ?? 0));
		addBuff(ally, 'lifeLinkSpellBuff', Math.max(duration, ally.buffs['lifeLinkSpellBuff'] ?? 0));
		if (this.hero.buffs['invisibility']) delete this.hero.buffs['invisibility'];
		this.actionSpentTurn = true;
		this.spendHeroTurn(1);
		this.consumeSatiatedSpells();
		this.spendTomeForCast(tome, LIFE_LINK_COST, 'lifeLink');
	},

	/**
	 * `BeamingRay.onCast()` (`actors/hero/spells/BeamingRay.java`, tag `v3.3.8`):
	 * the powered ally (or the Cleric `Stasis` ally, which reappears on the landing
	 * cell and hands its `LifeLink` back to the hero) teleports
	 * beside the target cell, acquires the cell enemy (or the farthest enemy within
	 * 4 of the landing, measured from the ally), and gains the 10-turn
	 * `BeamingRayBoost` carrying that
	 * enemy id - which later swaps its 1.25x roll factor for `1.3+0.05xBEAMING_RAY`.
	 * Range is `4*points` from the ally (halved for IMMOVABLE allies); a solid,
	 * unseen, or occupied target falls back to the nearest free visible neighbour
	 * to the ally. Presentation follows the port's aimed-spell precedents: the
	 * `SunRay` beam overlay plus the `zap` cue (no `sprite.zap`), the teleport
	 * appear plus the shared teleported-destination handling, and the turn/charge
	 * tail. Refusals spend nothing.
	 */
	resolveBeamingRay(this: DungeonScene, cell: Step, instanceId?: string): void {
		const tome = findHolyTome(this.bag, instanceId);
		const rank = this.talentRank('beaming_ray');
		//`ally = getPoweredAlly()`, else the Stasis-stored ally (`Stasis.getStasisAlly()`, which Java first stands in for with the hero for the fallback-cell distance).
		const stored = this.poweredAlly() === undefined ? this.stasisAllyOf() : undefined;
		const ally = this.poweredAlly() ?? stored;
		if (!tome || rank <= 0 || !ally
			|| tomeCastGate(tome.cursed === true, this.hero.magicImmune === true, tome.charge ?? tomeChargeCap(tome.level ?? 0), BEAMING_RAY_COST) !== 'ok') {
			this.say(t('port.log.tomenospell'), 'negative');
			return;
		}
		if (!this.level.inside(cell.x, cell.y)) {
			this.say(t('actors.hero.spells.beamingray.no_space'), 'negative');
			return;
		}
		//Landing spot: the target cell, else the nearest free visible neighbour
		//to the ally. Java also accepts an avoid-map flyer cell; the port has no
		//avoid map, so passable-only stands (stated simplification).
		const occupant = this.creatureAt(cell.x, cell.y) ?? undefined;
		//No `solid[]` map exists here; `passable` is the enterability test every port teleport uses.
		let landing: Step | undefined = this.level.passable(cell.x, cell.y)
			&& this.fov.isVisible(cell.x, cell.y) && !occupant ? { x: cell.x, y: cell.y } : undefined;
		if (!landing) {
			let best: Step | undefined;
			let bestDist = Infinity;
			for (const [dx, dy] of CIRCLE8_OFFSETS) {
				const x = cell.x + dx, y = cell.y + dy;
				if (!this.level.inside(x, y) || this.creatureAt(x, y)
					|| !this.fov.isVisible(x, y) || !this.level.passable(x, y)) continue;
				const d = Char.trueDistance({ x, y }, stored ? this.hero : ally);
				if (d < bestDist) { bestDist = d; best = { x, y }; }
			}
			landing = best;
		}
		if (!landing) {
			this.say(t('actors.hero.spells.beamingray.no_space'), 'negative');
			return;
		}
		let range = beamingRayRange(rank);
		if (ally.kind !== undefined && IMMOVABLE_KINDS.has(ally.kind as MonsterId)) range = range / 2;
		if (Roguelike.chebyshevDistance(ally, landing) > range) {
			this.say(t('actors.hero.spells.beamingray.out_of_range'), 'negative');
			return;
		}
		//Enemy acquisition: the target-cell occupant when hostile, else the farthest
		//hostile within 4 of the landing, measured Euclidean from the ally like
		//Java's `trueDistance` scan (the 4-cell gate itself is Java's Chebyshev
		//`Level.distance`, as elsewhere in this port).
		let chTarget = occupant !== undefined && this.isHostileToAlly(occupant) ? occupant : undefined;
		if (chTarget !== undefined && this.subclass() === 'priest') {
			//Java illuminates only this directly-targeted occupant, never a fallback mark.
			addBuff(chTarget, 'illuminated');
			addBuff(chTarget, 'wasIlluminated');
		}
		if (!chTarget) {
			let best: Creature | undefined;
			let bestDist = -1;
			for (const c of this.creatures) {
				if (!this.isHostileToAlly(c)) continue;
				if (Roguelike.chebyshevDistance(landing, c) > 4) continue;
				const d = Char.trueDistance(c, ally);
				if (d > bestDist) { bestDist = d; best = c; }
			}
			chTarget = best;
		}
		//`Beam.SunRay` plus `Assets.Sounds.RAY`: the port's beam overlay, with the
		//shared `zap` cue standing in (no ray asset exists here).
		//The stored ally's stasis arm: the `StasisBuff` detaches and the ally is added on the landing cell (`releaseStasisAlly` does the appear and the
		//hero's `LifeLink` hand-back); the ray runs from the hero instead of the ally.
		if (stored) {
			this.zapBeams.push({
				x1: (this.hero.x + 0.5) * TILE, y1: (this.hero.y + 0.5) * TILE,
				x2: (landing.x + 0.5) * TILE, y2: (landing.y + 0.5) * TILE,
				timeLeft: 1, duration: 1, color: 0xffff44,
			});
			runState.audio.cue('zap');
			this.releaseStasisAlly(landing);
		} else {
			const sprite = this.sprite(ally);
			this.zapBeams.push({
				x1: sprite.x + sprite.width / 2, y1: sprite.y + sprite.height / 2,
				x2: (landing.x + 0.5) * TILE, y2: (landing.y + 0.5) * TILE,
				timeLeft: 1, duration: 1, color: 0xffff44,
			});
			runState.audio.cue('zap');
			const from = { x: ally.x, y: ally.y };
			ally.x = landing.x;
			ally.y = landing.y;
			sprite.x = landing.x * TILE;
			sprite.y = landing.y * TILE;
			this.playTeleportAppear(from, landing, ally);
			this.occupyTeleportedCharacter(ally);
		}
		//Direct the ally onto its mark: the four orderable kinds take the standing
		//attack order (Java `DirectableAlly.targetChar`); any other empowered mob
		//is aggroed onto the mark instead (Java `Mob.aggro`, the R103 `lastSeen`
		//precedent). With no mark the orderable kinds stand down (Java
		//`clearDefensingPos`); nothing persists - hunt orders reset on load like
		//every other `directAlly` order, while the boost target id below persists
		//for the damage variant.
		const orderable = ally.allyKind === 'ghost' || ally.allyKind === 'spiritHawk'
			|| ally.allyKind === 'lightAlly' || ally.allyKind === 'shadowClone';
		if (chTarget !== undefined) {
			if (orderable) {
				ally.allyDefendCell = undefined;
				ally.allyMovingToDefend = false;
				ally.allyTargetChar = chTarget;
			} else {
				ally.lastSeen = { x: chTarget.x, y: chTarget.y };
			}
		} else if (orderable) {
			ally.allyDefendCell = undefined;
			ally.allyMovingToDefend = false;
			ally.allyTargetChar = undefined;
		}
		//`affect(ally, BeamingRayBoost.class).object = ...` (only when marked) then
		//`prolong(ally, BeamingRayBoost.class, DURATION)` - re-cast refreshes.
		addBuff(ally, 'beamingRayBoost', BEAMING_RAY_BOOST_TURNS);
		if (chTarget !== undefined) ally.beamingRayTarget = chTarget.id;
		else delete ally.beamingRayTarget;
		if (this.hero.buffs['invisibility'] !== undefined) delete this.hero.buffs['invisibility'];
		this.actionSpentTurn = true;
		this.spendHeroTurn(1);
		this.consumeSatiatedSpells();
		this.spendTomeForCast(tome, BEAMING_RAY_COST, 'beamingRay');
	},
	/**
	 * `Radiance.onCast()` (`ClericSpell`, tag `v3.3.8`): Priest only, no
	 * targeting. Every visible non-ally takes the `Illuminated` mark (and its
	 * `WasIlluminatedTracker`); one already illuminated instead takes
	 * `lvl+5` bonus damage (the `GuidingLight` combo), then every visible
	 * non-ally survivor is stunned (`Paralysis` 3). The hero's own `Light`
	 * lasts the full 100 turns, or 20 under the DARKNESS challenge. Like
	 * Cleanse the cast spends the turn.
	 */
	resolveRadiance(this: DungeonScene, instanceId?: string): void {
		const tome = findHolyTome(this.bag, instanceId);
		if (!tome) return;
		const level = tome.level ?? 0;
		if (this.subclass() !== 'priest'
			|| tomeCastGate(tome.cursed === true, this.hero.magicImmune === true, tome.charge ?? tomeChargeCap(level), RADIANCE_COST) !== 'ok') {
			this.say(t('port.log.tomenospell'), 'negative');
			return;
		}
		for (const victim of this.creatures) {
			if (!Char.isMob(victim) || victim.hp <= 0 || !this.fov.isVisible(victim.x, victim.y)) continue;
			if (victim.buffs['illuminated'] !== undefined) {
				const rawDamage = radianceBonusDamage(this.progression.level);
				if (rawDamage > 0) {
					this.disqualifyBossChallenge(victim);
					this.applyCharacterDamage(victim, rawDamage, { pierceArmor: true, cause: 'foe', skipAura: true });
				}
				//Java calls damage() before testing isActive(); a lethal GuidingLight bonus
				//therefore cannot reattach marks or paralysis to the dead Mob.
				if (victim.hp <= 0) continue;
			} else {
				addBuff(victim, 'illuminated');
				addBuff(victim, 'wasIlluminated');
			}
			victim.sleeping = false;
			if (victim.hp > 0) addBuff(victim, 'paralysis', RADIANCE_PARALYSIS_TURNS);
		}
		addBuff(this.hero, 'light', isChallengeEnabled('darkness') ? RADIANCE_LIGHT_DARKNESS_TURNS : RADIANCE_LIGHT_TURNS);
		if (this.hero.buffs['invisibility']) delete this.hero.buffs['invisibility'];
		this.actionSpentTurn = true;
		this.spendHeroTurn(1);
		this.consumeSatiatedSpells();
		this.spendTomeForCast(tome, RADIANCE_COST, 'radiance');
	},

	/**
	 * `HolyLance.onTargetSelected()` (`TargetedClericSpell`, tag `v3.3.8`): the
	 * hero's own cell refuses with the wand `self_target` line, and an armed
	 * `LanceCooldown` refuses with the tome's `no_spell` line - both spend
	 * nothing. Otherwise the ray damage (`15+15*points` to `round(27.5+27.5*
	 * points)`, undead/demonic at the max) lands on the confirmed cell - no
	 * Ballistica, the same simplification every other aimed port spell makes
	 * (stated at `resolveSunray`) - then the 30-turn cooldown arms regardless
	 * of whether a target was hit.
	 */
	resolveHolyLance(this: DungeonScene, cell: { x: number; y: number }, instanceId?: string): void {
		const tome = findHolyTome(this.bag, instanceId);
		if (!tome) return;
		const rank = this.talentRank('holy_lance');
		const level = tome.level ?? 0;
		if (this.subclass() !== 'priest' || rank <= 0
			|| tomeCastGate(tome.cursed === true, this.hero.magicImmune === true, tome.charge ?? tomeChargeCap(level), HOLY_LANCE_COST) !== 'ok') {
			this.say(t('port.log.tomenospell'), 'negative');
			return;
		}
		if (cell.x === this.hero.x && cell.y === this.hero.y) {
			this.say(t('items.wands.wand.self_target'), 'negative');
			return;
		}
		if (this.hero.buffs['lanceCooldown'] !== undefined) {
			this.say(t('port.log.tomenospell'), 'negative');
			return;
		}
		const victim = this.creatureAt(cell.x, cell.y);
		if (victim) {
			const [min, max] = holyLanceDamage(rank);
			this.applyTargetedSpellHit(victim, isUndeadOrDemonic(victim.kind) ? max : Random.normalRange(min, max));
		}
		addBuff(this.hero, 'lanceCooldown', BUFF_DURATION['lanceCooldown']);
		if (this.hero.buffs['invisibility']) delete this.hero.buffs['invisibility'];
		this.actionSpentTurn = true;
		this.spendHeroTurn(1);
		this.consumeSatiatedSpells();
		this.spendTomeForCast(tome, HOLY_LANCE_COST, 'holyLance');
	},

	/**
	 * `MnemonicPrayer.onCast()`/`affectChar()` (tag `v3.3.8`): Priest plus the
	 * prayer talent, the purse re-check, then a visible target (`no_target`
	 * line, spending nothing, otherwise). An ally (or the hero) has every
	 * present buff in `MNEMONIC_POSITIVE_BUFFS` extended by `2+points`
	 * (3/4/5) turns; an enemy instead gains `Illuminated` and has every
	 * present negative buff extended the same amount. With a `LifeLinkSpellBuff`
	 * ally the extension is duplicated (cast on the hero it also lands on the ally,
	 * cast on the ally it also lands on the hero). Java's
	 * `b.mnemonicExtended` flag - one cast per *buff instance*, resetting only
	 * when that buff itself detaches - has a port model for the hero's own
	 * buffs only (`this.mnemonicExtended`, the one target the save format
	 * tracks); an ally or enemy target re-extends on every cast instead, a
	 * stated simplification. The cast is free (`hero.next()`, no `spend()`).
	 */
	resolvePrayer(this: DungeonScene, cell: { x: number; y: number }, instanceId?: string): void {
		const tome = findHolyTome(this.bag, instanceId);
		if (!tome) return;
		const rank = this.talentRank('mnemonic_prayer');
		const level = tome.level ?? 0;
		if (this.subclass() !== 'priest' || rank <= 0
			|| tomeCastGate(tome.cursed === true, this.hero.magicImmune === true, tome.charge ?? tomeChargeCap(level), PRAYER_COST) !== 'ok') {
			this.say(t('port.log.tomenospell'), 'negative');
			return;
		}
		const target = this.creatureAt(cell.x, cell.y);
		if (!target || !this.fov.isVisible(cell.x, cell.y)) {
			this.say(t('port.log.clericnotarget'), 'warning');
			return;
		}
		const extend = prayerExtension(rank);
		this.prayerAffect(target, extend);
		//`ally != null && LifeLinkSpellBuff`: `ch == hero ? affectChar(ally) : ch == ally ? affectChar(hero)`.
		const linked = this.lifeLinkedAlly();
		if (linked !== undefined) {
			if (target === this.hero) this.prayerAffect(linked, extend);
			else if (target === linked) this.prayerAffect(this.hero, extend);
		}
		if (this.hero.buffs['invisibility']) delete this.hero.buffs['invisibility'];
		this.consumeSatiatedSpells();
		this.spendTomeForCast(tome, PRAYER_COST, 'mnemonicPrayer');
	},

	/** `MnemonicPrayer.affectChar(ch, extension)` (tag `v3.3.8`), see `resolvePrayer`. */
	prayerAffect(this: DungeonScene, target: Creature, extend: number): void {
		if (target === this.hero || Char.isAlly(target)) {
			//Drop any stale mark whose buff has since detached, matching Java's
			//flag living on the buff instance rather than the target.
			if (target === this.hero) this.mnemonicExtended = this.mnemonicExtended.filter((id) => this.hero.buffs[id] !== undefined);
			for (const id of MNEMONIC_POSITIVE_BUFFS) {
				const buffId = id as BuffId;
				const remaining = target.buffs[buffId];
				if (remaining === undefined) continue;
				if (target === this.hero) {
					if (this.mnemonicExtended.includes(buffId)) continue;
					this.mnemonicExtended.push(buffId);
				}
				target.buffs[buffId] = remaining + extend;
			}
		} else {
			addBuff(target, 'illuminated');
			addBuff(target, 'wasIlluminated');
			Char.extendNegativeBuffs(target.buffs, extend);
		}
	},

	/**
	 * `Smite.onTargetSelected()` (`TargetedClericSpell`, tag `v3.3.8`): Paladin
	 * only, no talent gate (the subclass grants it outright). A missing,
	 * unseen, or the hero's own cell refuses with the base `no_target` line
	 * and spends nothing. Otherwise `bonusDmg()`'s `5+lvl/2` to `10+lvl` lands
	 * on the target - undead/demonic at the max - the same no-Ballistica,
	 * direct-spell-damage shape every other `ClericSpell` here uses (stated at
	 * `resolveSunray`). The real weapon swing and its `+300%` enchant power
	 * (`SMITE_ENCHANT_BONUS`) have no port model - this spell has no weapon-
	 * attack integration yet - so the bonus lands as the whole hit. Divergence,
	 * stated here and in `PORT_COVERAGE.md`.
	 */
	resolveSmite(this: DungeonScene, cell: { x: number; y: number }, instanceId?: string): void {
		const tome = findHolyTome(this.bag, instanceId);
		if (!tome) return;
		const level = tome.level ?? 0;
		if (this.subclass() !== 'paladin'
			|| tomeCastGate(tome.cursed === true, this.hero.magicImmune === true, tome.charge ?? tomeChargeCap(level), SMITE_COST) !== 'ok') {
			this.say(t('port.log.tomenospell'), 'negative');
			return;
		}
		const target = this.creatureAt(cell.x, cell.y);
		if (!target || target.isHero || target.isNPC || !this.fov.isVisible(cell.x, cell.y)) {
			this.say(t('port.log.clericnotarget'), 'warning');
			return;
		}
		const [min, max] = smiteBonusDamage(this.progression.level);
		this.applyTargetedSpellHit(target, isUndeadOrDemonic(target.kind) ? max : Random.normalRange(min, max));
		if (this.hero.buffs['invisibility']) delete this.hero.buffs['invisibility'];
		this.actionSpentTurn = true;
		this.spendHeroTurn(1);
		this.consumeSatiatedSpells();
		this.spendTomeForCast(tome, SMITE_COST, 'smite');
	},

	/**
	 * `LayOnHands.onTargetSelected()` (tag `v3.3.8`): Paladin plus the lay talent, the
	 * purse re-check, then an adjacent target (`no_target` line otherwise, spending
	 * nothing). With a `LifeLinkSpellBuff` ally the effect is duplicated (cast on the
	 * hero it also lands on the ally, cast on the ally it also lands on the hero).
	 * The cast is free.
	 */
	resolveLayOnHands(this: DungeonScene, cell: { x: number; y: number }, instanceId?: string): void {
		const tome = findHolyTome(this.bag, instanceId);
		if (!tome) return;
		const rank = this.talentRank('lay_on_hands');
		const level = tome.level ?? 0;
		if (this.subclass() !== 'paladin' || rank <= 0
			|| tomeCastGate(tome.cursed === true, this.hero.magicImmune === true, tome.charge ?? tomeChargeCap(level), LAY_ON_HANDS_COST) !== 'ok') {
			this.say(t('port.log.tomenospell'), 'negative');
			return;
		}
		const target = this.creatureAt(cell.x, cell.y);
		if (!target || Roguelike.chebyshevDistance(this.hero, target) > 1 || !this.fov.isVisible(cell.x, cell.y)) {
			this.say(t('port.log.clericnotarget'), 'warning');
			return;
		}
		this.layOnHandsAffect(target, rank);
		const linked = this.lifeLinkedAlly();
		if (linked !== undefined) {
			if (target === this.hero) this.layOnHandsAffect(linked, rank);
			else if (target === linked) this.layOnHandsAffect(this.hero, rank);
		}
		if (this.hero.buffs['invisibility']) delete this.hero.buffs['invisibility'];
		this.consumeSatiatedSpells();
		this.spendTomeForCast(tome, LAY_ON_HANDS_COST, 'layOnHands');
	},

	/**
	 * `LayOnHands.affectChar(hero, ch)` (tag `v3.3.8`), `totalHeal = 10+5*points`. The hero takes no heal at all - the whole
	 * amount is Barrier, capped so the pool never passes three casts' worth. Any other character is healed first; a heal that
	 * overshoots max HP turns the leftover into Barrier under the same cap, and only a cast that fits inside the missing HP
	 * skips the pool.
	 */
	layOnHandsAffect(this: DungeonScene, ch: Creature, rank: number): void {
		const totalHeal = layOnHandsHeal(rank);
		const cap = LAY_ON_HANDS_SHIELD_CASTS * totalHeal;
		if (ch === this.hero) {
			const barrier = Math.max(0, Math.min(cap - this.barrierOf(ch), totalHeal));
			this.incBarrierOn(ch, barrier);
			this.showShield(ch, barrier);
			return;
		}
		if (ch.maxHp - ch.hp < totalHeal) {
			let barrier = totalHeal - (ch.maxHp - ch.hp);
			if (ch.hp !== ch.maxHp) {
				ch.hp = ch.maxHp;
				this.showHeal(ch, totalHeal - barrier);
			}
			if (barrier > 0) {
				barrier = Math.max(0, Math.min(cap - this.barrierOf(ch), barrier));
				if (barrier > 0) {
					this.incBarrierOn(ch, barrier);
					this.showShield(ch, barrier);
				}
			}
		} else {
			ch.hp += totalHeal;
			this.showHeal(ch, totalHeal);
		}
	},

	/**
	 * `AuraOfProtection.onCast()` (tag `v3.3.8`): Paladin plus the aura talent,
	 * the purse re-check, then the 20-turn `AuraBuff` with no targeting. Like
	 * Cleanse the cast spends the turn. `Char.attack()`/`damage()`'s aura
	 * clause - `0.9-0.1*points` off incoming damage for same-alignment
	 * characters near the holder - is applied by the shared scene damage
	 * seams (`auraProtectedDamage`); the buff itself remains the 20-turn
	 * source of truth.
	 */
	resolveAura(this: DungeonScene, instanceId?: string): void {
		const tome = findHolyTome(this.bag, instanceId);
		if (!tome) return;
		const level = tome.level ?? 0;
		if (this.subclass() !== 'paladin' || this.talentRank('aura_of_protection') <= 0
			|| tomeCastGate(tome.cursed === true, this.hero.magicImmune === true, tome.charge ?? tomeChargeCap(level), AURA_COST) !== 'ok') {
			this.say(t('port.log.tomenospell'), 'negative');
			return;
		}
		addBuff(this.hero, 'auraProtection', BUFF_DURATION['auraProtection']);
		if (this.hero.buffs['invisibility']) delete this.hero.buffs['invisibility'];
		this.actionSpentTurn = true;
		this.spendHeroTurn(1);
		this.consumeSatiatedSpells();
		this.spendTomeForCast(tome, AURA_COST, 'auraOfProtection');
	},

	/**
	 * `HallowedGround.onTargetSelected()` (`TargetedClericSpell`, tag
	 * `v3.3.8`): Priest plus the ground talent, the purse re-check, then a
	 * visible cell (`no_target` line otherwise, spending nothing). Java plants
	 * a standing `HallowedTerrain` patch (`1+2*points` a side) that ticks for
	 * `HALLOWED_GROUND_TURNS` turns - healing/shielding allies and evolving
	 * its grass each turn, rooting enemies only as they step onto it. This
	 * port has no terrain-panel system to place and tick that patch, so the
	 * cast instead lands as a one-shot burst over the same square the instant
	 * it is cast: allies heal (or shield, if already full) `15`, enemies
	 * caught in it are rooted for the opening `Roots 2`. The grass evolution
	 * and the ongoing per-turn tick are dropped. Divergence, stated here and
	 * in `PORT_COVERAGE.md`.
	 */
	resolveHallowedGround(this: DungeonScene, cell: { x: number; y: number }, instanceId?: string): void {
		const tome = findHolyTome(this.bag, instanceId);
		if (!tome) return;
		const rank = this.talentRank('hallowed_ground');
		const level = tome.level ?? 0;
		if (this.subclass() !== 'priest' || rank <= 0
			|| tomeCastGate(tome.cursed === true, this.hero.magicImmune === true, tome.charge ?? tomeChargeCap(level), HALLOWED_GROUND_COST) !== 'ok') {
			this.say(t('port.log.tomenospell'), 'negative');
			return;
		}
		if (!this.fov.isVisible(cell.x, cell.y)) {
			this.say(t('port.log.clericnotarget'), 'warning');
			return;
		}
		const radius = hallowedGroundRadius(rank);
		const affected: Creature[] = [];
		for (const target of this.creatures) {
			if (target.hp <= 0) continue;
			if (Roguelike.chebyshevDistance(target, cell) > radius) continue;
			affected.push(target);
		}
		//`ally != null && LifeLinkSpellBuff`: the hero's presence pulls the ally in, the ally's presence pulls the hero in (a pair counts once).
		const linked = this.lifeLinkedAlly();
		if (linked !== undefined) {
			const heroIn = affected.includes(this.hero);
			const allyIn = affected.includes(linked);
			if (heroIn && !allyIn) affected.push(linked);
			else if (!heroIn && allyIn) affected.push(this.hero);
		}
		for (const target of affected) this.hallowedAffect(target);
		if (this.hero.buffs['invisibility']) delete this.hero.buffs['invisibility'];
		this.actionSpentTurn = true;
		this.spendHeroTurn(1);
		this.consumeSatiatedSpells();
		this.spendTomeForCast(tome, HALLOWED_GROUND_COST, 'hallowedGround');
	},

	/**
	 * `HallowedGround.affectChar(ch)` (tag `v3.3.8`) for the cast's one-shot burst. An ally (the hero included) at full HP, or the hero at any HP,
	 * gains `min(15, 30 - shielding)` Barrier; a wounded ally heals 15 with the overshoot past max HP becoming Barrier. A non-ally ground-walker is
	 * illuminated and rooted for 2 turns (flyers are untouched, and so are NPCs here - the port has no neutral-alignment model).
	 */
	hallowedAffect(this: DungeonScene, ch: Creature): void {
		if (ch === this.hero || ch.isAlly) {
			if (ch === this.hero || ch.hp === ch.maxHp) {
				const give = Math.min(HALLOWED_GROUND_HEAL, 2 * HALLOWED_GROUND_HEAL - this.totalShieldingOf(ch));
				this.incBarrierOn(ch, give);
				this.showShield(ch, give);
			} else {
				const barrier = Math.max(HALLOWED_GROUND_HEAL - (ch.maxHp - ch.hp), 0);
				ch.hp += HALLOWED_GROUND_HEAL - barrier;
				this.showHeal(ch, HALLOWED_GROUND_HEAL - barrier);
				if (barrier > 0) {
					this.incBarrierOn(ch, barrier);
					this.showShield(ch, barrier);
				}
			}
		} else if (!ch.isNPC && !ch.flying) {
			addBuff(ch, 'illuminated');
			addBuff(ch, 'roots', HALLOWED_GROUND_ROOTS_TURNS);
		}
	},

	/**
	 * Whether a Wall of Light is currently up: `WallOfLight` places no standing
	 * terrain in this port (stated at `resolveWallOfLight`), so this reads the
	 * `lightWallActive` marker that stands in for it - the one thing the free
	 * early-end recast (`WallOfLight.chargeUse()`) needs to know.
	 */
	lightWallActive(this: DungeonScene): boolean {
		return this.hero.buffs['lightWallActive'] !== undefined;
	},

	/**
	 * `WallOfLight.onTargetSelected()` (`TargetedClericSpell`, tag `v3.3.8`):
	 * Paladin plus the wall talent, the purse re-check (free while a wall is
	 * already up - ending it is instant and costs nothing), then a visible
	 * cell. Java's `placeWall()` lays a standing cross-wall of blocking,
	 * `Paralysis`-on-contact terrain `1+2*points` wide for `WALL_OF_LIGHT_
	 * TURNS` turns; this port has no terrain-panel system to place and tick
	 * it (same gap as HallowedGround above), so the cast instead stuns
	 * whoever is standing across the aimed line's perpendicular span the
	 * instant it is cast, and `lightWallActive` tracks the window so the free
	 * early-end recast still works. Divergence, stated here and in
	 * `PORT_COVERAGE.md`.
	 */
	resolveWallOfLight(this: DungeonScene, cell: { x: number; y: number }, instanceId?: string): void {
		const tome = findHolyTome(this.bag, instanceId);
		if (!tome) return;
		const rank = this.talentRank('wall_of_light');
		const level = tome.level ?? 0;
		const active = this.lightWallActive();
		if (this.subclass() !== 'paladin' || rank <= 0
			|| tomeCastGate(tome.cursed === true, this.hero.magicImmune === true, tome.charge ?? tomeChargeCap(level), wallOfLightCost(active)) !== 'ok') {
			this.say(t('port.log.tomenospell'), 'negative');
			return;
		}
		if (active) {
			delete this.hero.buffs['lightWallActive'];
			return;
		}
		if (!this.fov.isVisible(cell.x, cell.y)) {
			this.say(t('port.log.clericnotarget'), 'warning');
			return;
		}
		const dx = Math.sign(cell.x - this.hero.x);
		const dy = Math.sign(cell.y - this.hero.y);
		const perpX = -dy;
		const perpY = dx;
		const width = wallOfLightWidth(rank);
		const half = Math.floor(width / 2);
		for (let i = -half; i <= half; i++) {
			const victim = this.creatureAt(cell.x + perpX * i, cell.y + perpY * i);
			if (victim && Char.isMob(victim) && victim.hp > 0) {
				addBuff(victim, 'paralysis', WALL_OF_LIGHT_PARALYSIS_TURNS);
			}
		}
		addBuff(this.hero, 'lightWallActive', WALL_OF_LIGHT_TURNS);
		if (this.hero.buffs['invisibility']) delete this.hero.buffs['invisibility'];
		this.actionSpentTurn = true;
		this.spendHeroTurn(1);
		this.consumeSatiatedSpells();
		this.spendTomeForCast(tome, WALL_OF_LIGHT_COST, 'wallOfLight');
	},
	/**
	 * `HolyTome.TomeRecharge.doAction()` (`HolyTome.java`, tag `v3.3.8`): the quick-cast
	 * action - casts the tome's assigned spell through the same per-spell flow a window
	 * pick reaches. Java's gates map onto the port's own refusal lines: a cursed tome
	 * warns with the tome's own line, and every per-spell canCast gate (the purse, the
	 * powered-ally arms, the Ascended window) is the flow's own refusal. Java's
	 * quickslot auto-aim arm has no port quickslot equivalent - the aimed spells begin
	 * their own aim, exactly like a window pick. With nothing assigned the button is
	 * this port's assignment entry point (see `assignQuickSpellFlow`'s doc).
	 */
	castQuickSpell(this: DungeonScene): void {
		const tome = findHolyTome(this.bag);
		if (!tome) return;
		if (tome.cursed === true) {
			this.say(t('port.log.tomecursed'), 'negative');
			return;
		}
		const quick = tome.quickSpell ?? null;
		if (quick === null) {
			assignQuickSpellFlow(this.holyTomeContext());
			return;
		}
		castPickedSpell(this.holyTomeContext(), quick as TomeSpellId | TalentSpellId | SubclassSpellId | TrinityFormSpellId, tome.instanceId);
	},

	/** `TomeRecharge.actionName()`: the assigned spell's own name, or the assignment label while none is set. */
	quickCastButtonLabel(this: DungeonScene): string | null {
		const tome = findHolyTome(this.bag);
		if (!tome) return null;
		const quick = tome.quickSpell ?? null;
		return quick === null ? t('port.spell.quickcast_assign') : t(`port.spell.${tomeSpellKey(quick as TomeSpellId | TalentSpellId | SubclassSpellId | TrinityFormSpellId)}.name`);
	},

	/** Mirrors the quick-cast button onto the toolbar (the `SnipersMark` sync precedent). */
	quickCastSync(this: DungeonScene): void {
		if (this.actionBar?.setQuickCast(this.quickCastButtonLabel())) {
			this.positionInterface(Game.current.width, Game.current.height);
		}
	},

};
