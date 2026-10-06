import type { DungeonScene } from '../../dungeonScene';
import { runDrawNormal } from '../../../adapters/gameSimulation';
import { Game, Random, Roguelike } from 'mwg';
import { t } from '../../../i18n/index';
import { rollHit, type Creature } from '../../../combat';
import { CLASSES } from '../../../classes';
import { missileAdjacentAccFactor, missileFlightArt } from '../../../items/missiles';
import { ringSharpshootingBonus } from '../../../items/ringModifiers';
import { wandTargetRange } from '../../../items/wands';
import { weaponHitDisqualifiesDwarfKingChallenge } from '../../../simulation/bossChallenge';
import { absorbEarthrootArmor } from '../../../simulation/plantPools';
import { crabDodgesMelee } from '../../../simulation/combat';
import { addQuestScore } from '../../../rankings';
import { noteHeroTarget } from '../trinkets';
import {
	SNIPER_VOLLEY_ARROWS,
	applySniperMark,
	bowAugmentDamageFactor,
	sniperActionKey,
	sniperSpecialDamage,
	sniperSpecialDelay,
	tickSniperMark,
} from '../../../simulation/sniperMark';

/**
 * The Huntress's spirit bow arrow (`SpiritBow.SpiritArrow`) and the Sniper subclass's follow-up on it
 * (`SnipersMark` + `SpiritBow.sniperSpecial`, tag `v3.3.8`). The pure transitions live in `simulation/sniperMark.ts`;
 * this module owns the live scene state: the one arrow resolution both an ordinary shot and a special one share, the
 * mark's lifecycle (applied by a landed thrown missile, ticked per hero turn, dropped when its target dies or the floor
 * changes) and the `ActionIndicator` button that fires the special shot.
 */
export const spiritBowMethods = {
	/**
	 * One arrow's resolution against `target` - the body `useSpecial`'s `shoot` branch used to carry inline, shared with
	 * `sniperMarkAction`. `sniper` is `SpiritBow.sniperSpecial` plus `sniperSpecialBonusDamage` for this arrow.
	 *
	 * `SpiritBow.damageRoll()` (tag `v3.3.8`) is `augment.damageFactor(roll)`, then - only while `sniperSpecial` - the
	 * mark bonus and the per-augment factor (`sniperSpecialDamage`). An ordinary shot has NO distance scaling and Sniper
	 * has NO passive damage bonus: the `min(3, 1.2 x 1.125^(distance-1))` curve is the DAMAGE special's own clause, and
	 * the former `x1.15` Sniper multiplier had no Java source at all (both were previously applied to every shot).
	 * `SpiritArrow.accuracyFactor()` is infinite for a DAMAGE special, so that arrow never rolls its hit.
	 */
	shootSpiritBow(this: DungeonScene, target: Creature, sniper: { bonus: number } | null): void {
		const special = CLASSES[this.heroClass].special;
		const augment = this.bowAugment;
		const adjacent = Roguelike.chebyshevDistance(this.hero, target) === 1;
		const bowAccFactor = missileAdjacentAccFactor(adjacent, true, this.talentRank('point_blank')) * this.projectileMomentumAccFactor();
		noteHeroTarget(this, target);
		const infiniteAccuracy = sniper !== null && augment === 'damage';
		if (!infiniteAccuracy && !rollHit(this.hero, target, false, false, bowAccFactor)) {
			this.say(t('port.log.arrowmisses', { target: target.name }), 'negative');
			//`GreatCrab.defenseSkill()`: the point-blank dodged bolt scores like a dodged swing.
			if (crabDodgesMelee(this.hero, target)) addQuestScore(this, 0, -50);
			return;
		}
		//SpiritBow.min()/max(): RingOfSharpshooting's bonus is asymmetric here - +bonus on
		//the low end, +2*bonus on the high end (MissileWeapon adds the same to both above).
		const sharpshooting = ringSharpshootingBonus(this.effectiveRing(), this.hero.magicImmune, this.trinitySpiritRing());
		const base = runDrawNormal(special.damage[0] + sharpshooting, special.damage[1] + 2 * sharpshooting);
		const dr = runDrawNormal(target.armor[0], target.armor[1]);
		let rolled = augment === 'speed' || augment === 'damage' ? Math.round(base * bowAugmentDamageFactor(augment)) : Math.round(base);
		if (sniper) rolled = sniperSpecialDamage(augment, rolled, sniper.bonus, Roguelike.chebyshevDistance(this.hero, target));
		//Java's `Char.attack()` applies AuraOfProtection before `defenseProc()` and `drRoll()`.
		//The shared damage dispatch skips that step below because the bow resolves it here.
		let preArmorDamage = this.auraProtectedDamage(target, rolled);
		//Java's `Char.attack()` calls `defender.defenseProc()` before subtracting `drRoll()`.
		//Earthroot's armor pool therefore absorbs the scaled bow hit before target armor,
		//rather than being skipped as it was on this direct-shot path.
		if (target.earthrootArmorLevel !== undefined) {
			const absorbed = absorbEarthrootArmor(target.earthrootArmorLevel, preArmorDamage,
				this.earthrootBlocking(), this.level.index(target.x, target.y) !== target.earthrootArmorPos);
			if (absorbed.level === null) {
				delete target.earthrootArmorLevel;
				delete target.earthrootArmorPos;
			} else target.earthrootArmorLevel = absorbed.level;
			preArmorDamage = absorbed.damage;
		}
		const damage = Math.max(0, preArmorDamage - dr);
		//`Mob.defenseProc()` aggros the hit mob and stores the attacker's position even
		//when the shooter is outside its sight radius. `Mimic.defenseProc()` reveals a
		//disguised target on any landed hit; an adjacent bow shot must still count as a
		//shot, never the special melee-bump counterattack.
		if (!target.isHero && !target.isNPC && !target.isAlly && !target.fleeing) {
			target.lastSeen = { x: this.hero.x, y: this.hero.y };
		}
		if (target.kind === 'mimic' && target.mimicRevealed === false) this.revealMimic(target);
		if (target.kind === 'crystalMimic' && !target.mimicRevealed) this.revealCrystalMimic(target);
		//`applyCharacterDamage()` retains the `Char.damage()` boundary, including this
		//port's first-positive-hit MirrorImage fade and target-specific damage behavior.
		//`Hero.shoot()` passes its SpiritBow through `Belongings.attackingWeapon()`;
		//a landed arrow against DwarfKing therefore clears the no-weapon challenge.
		if (weaponHitDisqualifiesDwarfKingChallenge(target.kind, 'shoot', this.weaponId,
			this.wearsRing('ring_force'))) this.disqualifyBossChallenge(target);
		this.applyCharacterDamage(target, damage, { pierceArmor: true, cause: 'foe', magical: false, skipAura: true });
		if (target.hp > 0) this.sprite(target).setColorAdd(1, 1, 1);
		this.say(t('port.log.shoot', { target: target.name, damage }), 'positive');
		if (this.talentRank('followup_strike') > 0) { this.followupTarget = target; this.followupDamage = this.talentRank('followup_strike') === 1 ? 2 : 3; }
		//`Talent.SEER_SHOT` procs from bow shots the same way (`procSeerShot`). `SpiritArrow.cast()` only reaches
		//its SEER_SHOT block outside the SPEED special's volley branch.
		if (!(sniper && augment === 'speed')) this.procSeerShot(target.x, target.y);
		if (target.hp <= 0) {
			//SpiritBow kills are missile-weapon kills (`cause instanceof Weapon`): Lethal Haste
			//fires after the dispatch's kill, like the melee/throw site (wands: not a Weapon).
			this.lethalHasteOnKill();
		}
	},

	/**
	 * `Hero.attack()`'s SNIPER case: a landed thrown `MissileWeapon` (never the `SpiritArrow`) leaves a `SnipersMark` on a
	 * still-living target, `prolong`ed with the Shared Upgrades duration and bonus. Java defers it to a VFX-priority actor
	 * so the mark lands after the hit resolves; this port calls it right after the throw's damage, which is the same
	 * observable order.
	 */
	markSniperTarget(this: DungeonScene, target: Creature, thrownLevel: number): void {
		if (this.subclass() !== 'sniper' || target.hp <= 0 || target.isHero) return;
		this.sniperMark = applySniperMark(this.sniperMark, target.id, this.talentRank('shared_upgrades'), thrownLevel);
		this.sniperMarkSync();
	},

	/** The marked creature while it is still a live inhabitant of this floor (`Char.die()` detaches the mark on death). */
	sniperMarkTarget(this: DungeonScene): Creature | undefined {
		const mark = this.sniperMark;
		return mark ? this.creatures.find((c) => c.id === mark.object && c.hp > 0) : undefined;
	},

	/** The buff's own countdown, one call per spent hero turn cost (`tickNaturesPowerTracker`'s slot in `spendHeroTurn`). */
	tickSniperMarkTurn(this: DungeonScene, cost: number): void {
		if (!this.sniperMark) return;
		this.sniperMark = tickSniperMark(this.sniperMark, cost);
		this.sniperMarkSync();
	},

	/** `SnipersMark.actionName()`: SPD's own per-augment action name; `null` hides the button. */
	sniperMarkButtonLabel(this: DungeonScene): string | null {
		if (!this.sniperMark || !this.sniperMarkTarget()) return null;
		return t(`actors.buffs.snipersmark.action_name_${sniperActionKey(this.bowAugment)}`);
	},

	/** Drops a mark whose target is gone and mirrors the rest onto the toolbar's contextual button. */
	sniperMarkSync(this: DungeonScene): void {
		//A mark read back from a save names its target by cell (ids are re-minted on load): bind it to whoever stands there now.
		const saved = this.sniperMark?.cell;
		if (this.sniperMark && saved && !this.sniperMarkTarget()) {
			const rebound = this.creatures.find((c) => !c.isHero && c.hp > 0 && c.x === saved.x && c.y === saved.y);
			this.sniperMark = rebound ? { object: rebound.id, bonus: this.sniperMark.bonus, turns: this.sniperMark.turns } : null;
		}
		if (this.sniperMark && !this.sniperMarkTarget()) this.sniperMark = null;
		if (this.actionBar?.setSniperMark(this.sniperMarkButtonLabel())) {
			this.positionInterface(Game.current.width, Game.current.height);
		}
	},

	/**
	 * `SnipersMark.doAction()` (tag `v3.3.8`): fire the bow's special arrow at the marked target, then detach the mark.
	 * NONE `snapshot` - one arrow, x0.667, no time spent; SPEED `volley` - three arrows at x0.5 each (stopping when the
	 * target dies), one turn for the lot; DAMAGE `sniper shot` - one arrow that cannot miss, scaled by distance, two turns.
	 * `Nature's Power` speeds the turn cost like it does an ordinary shot (`SpiritBow.speedMultiplier`).
	 */
	sniperMarkAction(this: DungeonScene): void {
		const mark = this.sniperMark;
		if (!mark) return;
		const target = this.sniperMarkTarget();
		if (!target) { this.sniperMarkSync(); return; }
		//`QuickSlotButton.autoAim()` finds no clear line: Java returns without spending or detaching.
		const range = wandTargetRange(this.wandType, this.weaponLevel);
		if (!this.fov.isVisible(target.x, target.y) || !Roguelike.canTarget(this.level, this.hero, target, { range })) {
			this.say(t('port.log.notarget'), 'negative');
			return;
		}
		this.cancelHourglassFreeze();
		const augment = this.bowAugment;
		const delay = sniperSpecialDelay(augment);
		//`detach()` follows `arrow.cast()`; the mark is gone before any arrow's own effects can re-mark.
		this.sniperMark = null;
		this.sniperMarkSync();
		if (delay > 0) this.heroActions.beginTurn();
		const arrows = augment === 'speed' ? SNIPER_VOLLEY_ARROWS : 1;
		for (let shot = 0; shot < arrows && target.hp > 0; shot++) {
			this.spawnProjectile(this.hero, target, missileFlightArt('SpiritArrow'));
			this.shootSpiritBow(target, { bonus: mark.bonus });
		}
		if (delay > 0) {
			const speed = this.naturesPowerTurns > 0 ? 1 + (8 + this.talentRank('growing_power')) / 24 : 1;
			this.spendHeroAction(delay / speed);
		} else this.refresh();
	},
};
