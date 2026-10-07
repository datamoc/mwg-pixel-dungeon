import { Roguelike } from 'mwg';
import { addBuff, buffBlocked, grimTrapDamage, reigniteBuff, type Creature } from '../../combat';
import { Char } from '../../simulation/charState';
import { runDartTrapDamage } from '../../adapters/gameSimulation';
import { simulationRandom } from '../../adapters/mwgRandom';
import { isChallengeEnabled } from '../../challenges';
import { BOSS_KINDS, type AnyMonsterId } from '../../monsters';
import { addBossScore } from '../../rankings';
import { t } from '../../i18n/index';
import { runState } from '../../runState';
import { charInvisible } from '../../simulation/buffs';
import { tenguDartPoisonAmount } from '../../simulation/tenguDart';
import type { DungeonScene } from '../dungeonScene';
import { spawnBloodBurst } from './bloodBurst';
import { playGrimTrapVfx } from './cityHallsTraps';

export type TargetedTrapKind = 'poisonDart' | 'tenguDart' | 'wornDart' | 'grim';

/** `MissileSprite.SPEED` (`effects/MissileSprite.java`, tag `v3.3.8`), pixels per second. */
const MISSILE_SPRITE_SPEED = 240;

/**
 * The target search shared by `PoisonDartTrap`/`WornDartTrap`/`GrimTrap`/`DisintegrationTrap.activate()`
 * (`levels/traps/*.java`, tag `v3.3.8`): whoever stands on the trap (unless `canTarget` refuses them),
 * otherwise the closest living char the trap can shoot - within `max(6, viewDistance) + 0.5` by
 * `Level.trueDistance`, an invisible char counted at that range, ties going to the hero - found with a
 * `Ballistica.PROJECTILE` line. `viewDistance` is the default 8 (no Darkness-challenge shrink).
 */
export function findTrapTarget(scene: DungeonScene, x: number, y: number, canTarget: (ch: Creature) => boolean = () => true): Creature | null {
	const range = Math.max(6, 8) + 0.5;
	const occupant = scene.creatureAt(x, y);
	if (occupant && occupant.hp > 0 && canTarget(occupant)) return occupant;
	let target: Creature | null = null;
	let closest = Number.MAX_VALUE;
	for (const ch of scene.creatures) {
		if (ch.hp <= 0 || !canTarget(ch)) continue;
		let distance = Char.trueDistance(ch, { x, y });
		if (charInvisible(ch.buffs)) distance = Math.max(distance, range);
		if (!Roguelike.canTarget(scene.level, { x, y }, ch, { range: Math.ceil(range) })) continue;
		if (distance < closest || (distance === closest && target !== null && ch.isHero)) {
			target = ch;
			closest = distance;
		}
	}
	return closest > range ? null : target;
}

/**
 * The dart and Grim traps' Java activation: an `Actor` at `VFX_PRIO` that picks the target (see
 * `findTrapTarget`; `TenguDartTrap.canTarget` refuses a Tengu), marks a Mob with `HazardAssistTracker`,
 * and - when the trap's cell or the target is in the hero's FOV - flies a `MissileSprite` (darts) or a
 * `MagicMissile.SHADOW` bolt (Grim) from the trap to the target and lands the damage in its callback;
 * out of sight the damage is immediate. Used by the paths with no stepper to hit (a thrown flask's
 * press on an empty trap, a Tengu stepping on its own dart trap), where the retarget actually moves the
 * shot. A stepper takes the in-place branches in `triggerTrapAt`/`triggerMobTrapAt`, whose Java flight
 * is zero-length (trap cell == target cell).
 *
 * Simplified: Java returns `false` from `act()` so the turn loop waits for the callback; this port keeps
 * running while the bolt flies (the flight is cosmetic pacing, the hit lands on arrival), and a bolt still
 * in the air when the floor changes or the game is saved is dropped with its damage.
 */
export function fireTargetedTrap(scene: DungeonScene, kind: TargetedTrapKind, x: number, y: number): void {
	const target = findTrapTarget(scene, x, y, (ch) => !(kind === 'tenguDart' && ch.kind === 'tengu'));
	if (!target) {
		//No target: darts do nothing; Grim bursts on its own cell and plays BURNING regardless of FOV.
		if (kind === 'grim') playGrimTrapVfx(scene, x, y, null);
		return;
	}
	if (!target.isHero) scene.markHazardMob(target);
	const visible = scene.fov.isVisible(x, y) || scene.fov.isVisible(target.x, target.y);
	const sameCell = target.x === x && target.y === y;
	const land = (): void => {
		if (target.hp <= 0) return;
		if (kind === 'grim') landGrim(scene, target);
		else landDart(scene, kind, target);
	};
	if (kind === 'grim') {
		if (visible) playGrimTrapVfx(scene, x, y, target, land);
		else land();
		return;
	}
	if (visible && !sameCell) {
		//`new PoisonDart()` / `new Dart()` as the flying item: its own sheet frame, no spin.
		//`ItemSpriteSheet.DART` = DARTS+0 = 160, `POISON_DART` = DARTS+7 = 167.
		scene.spawnBoltFromCell({ x, y }, { x: target.x, y: target.y }, 0xffffff, land,
			{ frame: kind === 'wornDart' ? 160 : 167, spin: 0 }, MISSILE_SPRITE_SPEED);
	} else land();
}

/** `PoisonDartTrap`/`WornDartTrap` callback body: `NormalIntRange(4, 8) - drRoll()` through `Char.damage()`, the
 * Tengu-fight bosses-challenge foul when the hero is hit, the poison, the HIT cue's blood burst. */
function landDart(scene: DungeonScene, kind: Exclude<TargetedTrapKind, 'grim'>, target: Creature): void {
	const damage = runDartTrapDamage(target.armor, simulationRandom);
	if (target.isHero) {
		const before = scene.hero.hp;
		scene.applyCharacterDamage(scene.hero, damage, { pierceArmor: true, cause: 'trap', skipAura: true });
		scene.say(t(kind === 'wornDart' ? 'port.log.trap.worndart' : 'port.log.trap.poisondart', { damage: before - scene.hero.hp }), 'negative');
		if (kind !== 'wornDart' && scene.depth === 10) {
			scene.foulBossChallenge();
			addBossScore(scene, 1, -100);
		}
	} else {
		scene.applyCharacterDamage(target, damage, {
			pierceArmor: true, cause: 'trap',
			onNonWeaponBossDamage: (boss) => scene.disqualifyBossChallenge(boss),
		});
		spawnBloodBurst(scene, target, target, damage);
	}
	if (kind === 'wornDart' || target.hp <= 0) return;
	const amount = kind === 'tenguDart' ? tenguDartPoisonAmount(isChallengeEnabled('stronger_bosses')) : 8 + Math.round((2 * scene.depth) / 3);
	if (target.isHero) {
		addBuff(scene.hero, 'poison');
		if (!buffBlocked(scene.hero, 'poison')) scene.hero.buffs['poison'] = amount;
	} else reigniteBuff(target, 'poison', amount);
}

/** `GrimTrap` callback body: `round(HT/2 + HP/2)`, capped at 90% of HT for the hero, halved on a boss
 * (`Property.BOSS` lists `GrimTrap`), nothing for an AntiMagic champion. */
function landGrim(scene: DungeonScene, target: Creature): void {
	if (!target.isHero && target.magicImmune) return;
	let damage = grimTrapDamage(target.hp, target.maxHp);
	if (target.isHero) {
		damage = Math.min(Math.round(target.maxHp * 0.9), damage);
		const before = scene.hero.hp;
		scene.applyCharacterDamage(scene.hero, damage, { pierceArmor: true, cause: 'trap', skipAura: true, magical: true });
		scene.say(t('port.log.trap.grim', { damage: before - scene.hero.hp }), 'negative');
		return;
	}
	scene.applyCharacterDamage(target, damage, {
		pierceArmor: true, cause: 'trap',
		sourceClassResistHalf: BOSS_KINDS.has(target.kind as AnyMonsterId),
		onNonWeaponBossDamage: (boss) => scene.disqualifyBossChallenge(boss),
	});
}

/** `Level.pressCell()`'s `Swiftthistle.TimeBubble`/`TimekeepersHourglass.timeFreeze` branch for a presser that
 * is not the hero (`Level.java` 1234-1250, tag `v3.3.8`): with either buff on the hero the press plays TRAP,
 * reveals the cell and is queued (`setDelayedPress`) instead of firing, whoever pressed it; the queue is
 * flushed by `flushTimeBubblePresses`, which fires the trap on whoever stands there then. `hard` is Java's
 * `ch instanceof Hero || Sheep` (a flask press is always hard): a soft press on a hidden trap finds
 * `trap == null` and queues nothing. Returns whether the press was queued. */
export function deferNonHeroTrapPress(scene: DungeonScene, x: number, y: number, hard: boolean): boolean {
	if (scene.timeBubbleTurns <= 0) return false;
	const cell = scene.level.index(x, y);
	if (!scene.trapKinds.has(cell) || scene.spentTrapCells.has(cell)) return false;
	if (scene.secrets.isSecret(x, y)) {
		if (!hard) return false;
		scene.secrets.discover(x, y);
	}
	runState.audio.cue('trap', 0.7);
	scene.timeBubblePresses.add(cell);
	scene.featuresMap?.setLayerData('features', scene.featureFrames());
	return true;
}
