import { Game, Roguelike } from 'mwg';
import { runDrawNormal } from '../../../adapters/gameSimulation';
import type { DungeonScene } from '../../dungeonScene';
import { t } from '../../../i18n/index';
import { CLASSES } from '../../../classes';
import { missileAdjacentAccFactor, missileFlightArt } from '../../../items/missiles';
import { ringSharpshootingBonus } from '../../../items/ringModifiers';
import { wandTargetRange } from '../../../items/wands';
import { addQuestScore } from '../../../rankings';
import { EMPOWERING_SCROLLS_BONUS } from '../../../talentEffects';
import { rollHit, type Creature } from '../../../combat';
import { Char } from '../../../simulation/charState';
import { crabDodgesMelee } from '../../../simulation/combat';
import { absorbEarthrootArmor } from '../../../simulation/plantPools';
import {
	sniperMarkBonus,
	sniperMarkDuration,
	sniperSpecialDamage,
	sniperSpecialDelay,
	type SniperBowMode,
} from '../../../simulation/subclassPassives';

/**
 * `SnipersMark` (`actors/buffs/SnipersMark.java`, `actors/hero/Hero.java:1504-1528`,
 * `items/weapon/SpiritBow.java`, tag `v3.3.8`): a Sniper's landed thrown-weapon hit
 * prolongs a 4-turn mark on the living victim (+`SHARED_UPGRADES` bonus turns and
 * damage bonus, `sniperMarkDuration`/`sniperMarkBonus`), and the mark exposes an
 * `ActionIndicator` action that fires the bow's augment-mode special at the marked
 * target - NONE snapshot (0.667x, instant), SPEED 3-arrow volley (0.5x each, 1 turn),
 * DAMAGE sniper shot (distance-scaled up to 3x, always hits, 2 turns) - all on top
 * of the `(1 + bonus)` special multiplier, then detaches.
 *
 * The mark itself is scene state (`sniperMark`: target id, bonus, turns) with the
 * button below standing in for both Java's `BuffIndicator.MARK` icon and its
 * `ActionIndicator` entry; the bow augment rides `spiritBowAugment` (Java keeps it on
 * the bow item - the port's stone auto-targets the equipped weapon, so a Huntress's
 * stone choice mirrors onto the bow, stated in `chooseAugment`).
 */
export const sniperMarkMethods = {
	/** Mirrors the mark onto the contextual sniper-shot button. */
	sniperMarkSync(this: DungeonScene): void {
		if (this.actionBar?.setSniperMark(this.sniperMarkLabel())) {
			this.positionInterface(Game.current.width, Game.current.height);
		}
	},

	/** The action-button label, or null when no special can fire right now. */
	sniperMarkLabel(this: DungeonScene): string | null {
		if (this.subclass() !== 'sniper' || !this.sniperMark) return null;
		const target = this.creatures.find((c) => c.id === this.sniperMark!.targetId);
		if (!target || target.hp <= 0 || target.isHero === true) return null;
		const mode = this.spiritBowAugment;
		return t(mode === 'speed'
			? 'actors.buffs.snipersmark.action_name_volley'
			: mode === 'damage'
				? 'actors.buffs.snipersmark.action_name_sniper'
				: 'actors.buffs.snipersmark.action_name_snapshot');
	},

	/**
	 * `Hero.attackProc()`'s SNIPER case (`Hero.java:1504-1528`, tag `v3.3.8`): a
	 * landed thrown-weapon hit (the missile pile's own level, not the hero's) prolongs
	 * the mark on a living non-self victim - `4 + levelBonus` turns with
	 * `SHARED_UPGRADES` (`levelBonus = min(2 x ranks, weapon level)`), a bare 4
	 * without it. Java schedules this for any `MissileWeapon` attacker except the
	 * `SpiritArrow` (bow shots never mark); the port's bow resolves on its own branch,
	 * so this seam only sees real pile throws - improvised stones (`!carried`) stand
	 * in for Java's non-weapon attacker and do not mark.
	 */
	applySniperMark(this: DungeonScene, target: Creature, thrownLevel: number, carried: boolean): void {
		if (this.subclass() !== 'sniper' || !carried) return;
		if (target.isHero === true || target.hp <= 0) return;
		const rank = this.talentRank('shared_upgrades');
		this.sniperMark = {
			object: target.id, //`SpiritBow`'s own reader keys on this; the label/bonus readers use `targetId` (same id)
			targetId: target.id,
			bonus: sniperMarkBonus(rank, thrownLevel),
			turns: sniperMarkDuration(rank, thrownLevel),
		};
		this.sniperMarkSync();
	},

	/** The mark's own clock: one hero-turn tick, clearing at zero like the `FlavourBuff`. */
	sniperMarkTurn(this: DungeonScene): void {
		if (!this.sniperMark) return;
		this.sniperMark.turns -= 1;
		if (this.sniperMark.turns <= 0) this.sniperMark = null;
		this.sniperMarkSync();
	},

	/**
	 * `SnipersMark.doAction()` (`SnipersMark.java:110-141`, tag `v3.3.8`): fire the
	 * bow's augment-mode special at the marked target, then detach. Java auto-aims
	 * and refuses silently when the target is gone; the button only shows while the
	 * target is alive, and a stale press re-arms it instead of spending a turn.
	 */
	fireSniperSpecial(this: DungeonScene): void {
		const mark = this.sniperMark;
		const target = mark ? this.creatures.find((c) => c.id === mark.targetId) : undefined;
		const special = CLASSES[this.heroClass].special;
		if (!mark || !target || target.hp <= 0 || target.isHero === true || special.kind !== 'shoot') {
			this.sniperMarkSync();
			return;
		}
		if (!this.bag.find('spiritBow')) {
			this.say(t('port.log.notarget'), 'negative');
			return;
		}
		//Same reach as a manual bow shot (`useSpecial`'s own range expression).
		const scrollEmpowerBonus = Math.max(
			this.talentRank('empowering_scrolls') > 0 && this.scrollEmpowerCharges > 0 ? EMPOWERING_SCROLLS_BONUS : 0,
			this.talentRank('inscribed_power') > 0 && this.scrollEmpowerCharges > 0 ? 2 : 0,
		);
		const range = wandTargetRange(this.wandType, this.weaponLevel + scrollEmpowerBonus);
		if (!this.fov.isVisible(target.x, target.y) || !Roguelike.canTarget(this.level, this.hero, target, { range })) {
			this.say(t('port.log.notarget'), 'negative');
			return;
		}
		const mode: SniperBowMode = this.spiritBowAugment;
		//Java detaches the mark once the special is away, not when it lands.
		this.sniperMark = null;
		this.sniperMarkSync();
		const shots = mode === 'speed' ? 3 : 1;
		for (let shot = 0; shot < shots; shot++) {
			if (target.hp <= 0) break;
			this.resolveSniperArrow(target, mark.bonus, mode);
		}
		const delay = sniperSpecialDelay(mode);
		if (delay > 0) this.spendHeroTurn(delay);
		this.spawnProjectile(this.hero, target, missileFlightArt('SpiritArrow'));
		this.refresh();
	},

	/**
	 * One special arrow: the shoot branch's own hit pipeline (accuracy, Sharpshooting
	 * bounds, Aura, Earthroot, DR, aggro, Mimic reveal, the `shoot` dispatch and its
	 * tails) with the `sniperSpecial` damage curve instead of the ordinary
	 * distance curve - and, for DAMAGE, the forced hit of
	 * `SpiritArrow.accuracyFactor()`'s +Infinity (`SpiritBow.java:351-358`).
	 * Nature's Power stays out: `SpiritBow.proc()` skips its bonus while
	 * `sniperSpecial` is set (`SpiritBow.java:104`).
	 */
	resolveSniperArrow(this: DungeonScene, target: Creature, bonus: number, mode: SniperBowMode): void {
		const special = CLASSES[this.heroClass].special;
		if (special.kind !== 'shoot' || special.damage === undefined) return;
		const distance = Roguelike.chebyshevDistance(this.hero, target);
		//DAMAGE always lands (see above); the other modes roll the ordinary bow factor.
		const bowAccFactor = mode === 'damage' ? Number.POSITIVE_INFINITY : missileAdjacentAccFactor(
			distance === 1,
			true,
			this.talentRank('point_blank'),
		) * this.projectileMomentumAccFactor();
		//The Infinity rides `rollHit`'s own `acu >= INFINITE_ACCURACY` gate, landing
		//exactly like Java's +Infinity.
		if (!rollHit(this.hero, target, false, false, bowAccFactor)) {
			this.say(t('port.log.arrowmisses', { target: target.name }), 'negative');
			if (crabDodgesMelee(this.hero, target)) addQuestScore(this, 0, -50);
			return;
		}
		const sharpshooting = ringSharpshootingBonus(this.effectiveRing(), this.hero.magicImmune, this.trinitySpiritRing());
		const [lo, hi] = special.damage;
		const base = runDrawNormal(lo + sharpshooting, hi + 2 * sharpshooting);
		//DAMAGE scales on the full path length (`Dungeon.level.distance`), capped 3x -
		//the ordinary curve uses `distance - 1`. Unreachable cells fall back to Chebyshev.
		let pathDistance = distance;
		if (mode === 'damage') {
			const distances = this.pathfinder.distanceMap({ x: this.hero.x, y: this.hero.y });
			const steps = distances[this.level.index(target.x, target.y)] ?? -1;
			pathDistance = steps >= 0 ? steps : distance;
		}
		let preArmorDamage = sniperSpecialDamage(base, bonus, mode, pathDistance);
		preArmorDamage = this.auraProtectedDamage(target, preArmorDamage);
		if (target.earthrootArmorLevel !== undefined) {
			const absorbed = absorbEarthrootArmor(target.earthrootArmorLevel, preArmorDamage,
				this.earthrootBlocking(), this.level.index(target.x, target.y) !== target.earthrootArmorPos);
			if (absorbed.level === null) {
				delete target.earthrootArmorLevel;
				delete target.earthrootArmorPos;
			} else target.earthrootArmorLevel = absorbed.level;
			preArmorDamage = absorbed.damage;
		}
		const dr = runDrawNormal(target.armor[0], target.armor[1]);
		const damage = Math.max(0, preArmorDamage - dr);
		if (Char.isMob(target) && !target.fleeing) {
			target.lastSeen = { x: this.hero.x, y: this.hero.y };
		}
		if (target.kind === 'mimic' && target.mimicRevealed === false) this.revealMimic(target);
		if (target.kind === 'crystalMimic' && !target.mimicRevealed) this.revealCrystalMimic(target);
		if (this.weaponHitDisqualifiesDwarfKingChallenge(target.kind, 'shoot', this.weaponId,
			this.equippedRing?.id === 'ring_force')) this.disqualifyBossChallenge(target);
		this.applyCharacterDamage(target, damage, { pierceArmor: true, cause: 'foe', magical: false, skipAura: true });
		if (target.hp > 0) this.sprite(target).setColorAdd(1, 1, 1);
		this.say(t('port.log.shoot', { target: target.name, damage }), 'positive');
		if (this.talentRank('followup_strike') > 0) { this.followupTarget = target; this.followupDamage = this.talentRank('followup_strike') === 1 ? 2 : 3; }
		this.procSeerShot(target.x, target.y);
		if (target.hp <= 0) this.lethalHasteOnKill();
	},
};
