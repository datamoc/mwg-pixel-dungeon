import { Random, Roguelike } from 'mwg';
import { reigniteBuff, setBleeding } from '../../combat';
import { WATER } from '../../dungeonConstants';
import { getArmorCurses, getWeaponCurses } from '../../items/itemCurses';
import { isMissileStack, isUpgradableItem } from '../../items/itemKinds';
import { MWL_ITEM_SLOTS } from '../../mwlContent';
import { BOSS_KINDS, MINIBOSS_KINDS, type MonsterId } from '../../monsters';
import { runState } from '../../runState';
import { t } from '../../i18n/index';
import { flashingTrapBleed } from '../../simulation/trapDamage';
import { spawnTrapSpecks } from '../../ui/effectBursts';
import type { DungeonScene } from '../dungeonScene';
import { simulationRandom } from '../../adapters/mwgRandom';

/**
 * `WeakeningTrap`/`FlashingTrap`/`BlazingTrap`/`DisintegrationTrap.activate()` (`levels/traps/*.java`, tag
 * `v3.3.8`), the city/halls pool traps. Called from `activateUtilityTrap`, so the hero, mob and
 * unattended trigger paths all share it. Each branch states its own Java source and deviations.
 */
export function activateCityHallsTrap(scene: DungeonScene, kind: 'weakening' | 'flashing' | 'blazing' | 'disintegration' | 'cursing', x: number, y: number): void {
	if (kind === 'weakening') {
		//`WeakeningTrap.activate()` (tag `v3.3.8`): a FOV-gated `ShadowParticle.UP` burst of five and
		//`Weakness` on whoever stands on the trap, plus the hazard-assist mark on a Mob. Java prolongs
		//`DURATION/2` for a BOSS/MINIBOSS and then, unconditionally on the next line, `DURATION*3` -
		//so the boss reduction is overwritten and a boss ends on the same 60 turns. Deliberate
		//divergence: the boss/miniboss case keeps the intended `DURATION/2` (10 turns). The shadow
		//burst is five dark pixels (the `ooze` black-speck kind) - the particle atlas is absent.
		if (scene.fov.isVisible(x, y)) spawnTrapSpecks(scene.effectLayer, scene.effectBursts, x, y, 'ooze');
		const c = scene.creatureAt(x, y);
		if (c && c.hp > 0) {
			const heavy = !c.isHero && c.kind !== undefined
				&& (BOSS_KINDS.has(c.kind as MonsterId) || MINIBOSS_KINDS.has(c.kind as MonsterId));
			const weaknessDuration = heavy ? 10 : 60;
			reigniteBuff(c, 'weakness', Math.max(c.buffs['weakness'] ?? 0, weaknessDuration));
			scene.markHazardMob(c);
		}
	} else if (kind === 'flashing') {
		//`FlashingTrap.activate()` (tag `v3.3.8`): on whoever stands on it, `Bleeding` of `max(0, 4 +
		//scalingDepth()/2 - drRoll()/2)`, `Blindness` (its `DURATION`) and `Cripple` for twice its
		//`DURATION`; a Mob also gets the hazard-assist mark, drops HUNTING for WANDERING and is
		//beckoned to a random destination. A FOV-gated white `GameScene.flash(0x80FFFFFF)` plus the
		//BLAST cue follow. Java leaves the trap armed (`disarmedByActivation = false`); like every
		//trap here it is spent once triggered (stated simplification, same as Gripping above).
		const c = scene.creatureAt(x, y);
		if (c && c.hp > 0) {
			setBleeding(c, flashingTrapBleed(scene.depth, c.armor, simulationRandom));
			reigniteBuff(c, 'blindness');
			reigniteBuff(c, 'cripple', Math.max(c.buffs['cripple'] ?? 0, 20));
			if (!c.isHero && !c.isNPC) {
				scene.markHazardMob(c);
				c.seesHero = false;
				c.sleeping = false;
				c.lastSeen = scene.randomFreeCell(c) ?? undefined;
			}
		}
		if (scene.fov.isVisible(x, y)) {
			scene.screenFlash = { color: 0xffffff, timeLeft: 0.3, duration: 0.3 };
			runState.audio.cue('blast', 0.7);
		}
	} else if (kind === 'blazing') {
		//`BlazingTrap.activate()` (tag `v3.3.8`): Fire 5 on every non-solid cell within distance 2 (Fire
		//1 on pit/water cells), a five-flame burst per cell, the BURNING cue, and the hazard-assist
		//mark on every Mob caught in the flood. Cells use the port's passable test where Java floods
		//`!solid` (stated residual shared with the burning/shocking traps above).
		const distances = scene.pathfinder.distanceMap({ x, y });
		for (let cy = Math.max(0, y - 2); cy <= Math.min(scene.level.height - 1, y + 2); cy++) {
			for (let cx = Math.max(0, x - 2); cx <= Math.min(scene.level.width - 1, x + 2); cx++) {
				const steps = distances[scene.level.index(cx, cy)] ?? -1;
				if (steps < 0 || steps > 2 || !scene.level.passable(cx, cy)) continue;
				const wet = scene.isChasmCell(cx, cy) || scene.level.get(cx, cy) === WATER;
				scene.fire.seed(cx, cy, wet ? 1 : 5);
				if (scene.fov.isVisible(cx, cy)) spawnTrapSpecks(scene.effectLayer, scene.effectBursts, cx, cy, 'flame');
				const ch = scene.creatureAt(cx, cy);
				if (ch && !ch.isHero && !ch.isNPC && ch.hp > 0) scene.markHazardMob(ch);
			}
		}
		runState.audio.cue('burning', 0.7);
	} else if (kind === 'disintegration') {
		//`DisintegrationTrap.activate()` (tag `v3.3.8`): the occupant, else the closest living char the
		//trap can shoot (within `max(6, viewDistance) + 0.5`, an invisible one counted at that range;
		//ties go to the hero), takes `NormalIntRange(30, 50) + scalingDepth()` and, when a Mob, the
		//hazard-assist mark. Simplified: Java first calls `heap.explode()` on the trap's own heap and
		//draws a `Beam.DeathRay` - neither exists here, so the heap is left alone and the ray is a
		//single `ray` cue. `viewDistance` is the default 8 (no Darkness-challenge shrink).
		const range = Math.max(6, 8) + 0.5;
		let target = scene.creatureAt(x, y);
		if (!target || target.hp <= 0) {
			target = null;
			let closest = Number.MAX_VALUE;
			for (const ch of scene.creatures) {
				if (ch.hp <= 0) continue;
				let distance = Math.hypot(ch.x - x, ch.y - y);
				if (ch.buffs['invisibility'] !== undefined) distance = Math.max(distance, range);
				if (!Roguelike.canTarget(scene.level, { x, y }, ch, { range: Math.ceil(range) })) continue;
				if (distance < closest || (distance === closest && target !== null && ch.isHero)) {
					target = ch;
					closest = distance;
				}
			}
			if (closest > range) target = null;
		}
		if (target) {
			if (!target.isHero) scene.markHazardMob(target);
			if (scene.fov.isVisible(x, y) || scene.fov.isVisible(target.x, target.y)) runState.audio.cue('ray', 0.7);
			const steppedOn = target.isHero && scene.hero.x === x && scene.hero.y === y;
			scene.applyCharacterDamage(target, simulationRandom.normalRange(30, 50) + scene.depth, {
				pierceArmor: true, cause: 'trap', magical: true, skipAura: true, deferKill: steppedOn,
				onNonWeaponBossDamage: (boss) => scene.disqualifyBossChallenge(boss),
			});
		}
	} else if (kind === 'cursing') {
		//`CursingTrap.activate()` (tag `v3.3.8`): a FOV-gated five-mote `ShadowParticle.UP` burst and the
		//CURSED cue; every upgradable non-missile item on the trap's heap is cursed; a hero standing on
		//it (not flying - `triggerTrapAt` already bails for Levitation) has one worn piece cursed. The
		//burst is five black pixels (the `ooze` kind) - the particle atlas is absent.
		if (scene.fov.isVisible(x, y)) {
			spawnTrapSpecks(scene.effectLayer, scene.effectBursts, x, y, 'ooze');
			runState.audio.cue('cursed', 0.7);
		}
		const heap = scene.groundItemAt(x, y);
		if (heap?.item && isUpgradableItem(heap.item as never) && !isMissileStack(heap.item as never)) {
			//Simplified: this port keeps one payload per heap, so Java's per-item loop is one item.
			curseItem(heap.item);
		}
		if (scene.hero.x === x && scene.hero.y === y) curseHeroGear(scene);
	}
}

type CursableItem = { id: string; cursed?: boolean; cursedKnown?: boolean; affix?: string };

/** `CursingTrap.curse(Item)`: flag the item cursed and known-cursed; a weapon with no enchantment gets
 * a random weapon curse (`Enchantment.randomCurse()`), an armor with no glyph a random armor curse. */
function curseItem(item: CursableItem): void {
	item.cursed = true;
	item.cursedKnown = true;
	if (item.affix) return;
	const slot = MWL_ITEM_SLOTS.get(item.id);
	const pool = slot === 'weapon' ? getWeaponCurses() : slot === 'armor' ? getArmorCurses() : [];
	const curse = Random.element(pool);
	if (curse) item.affix = curse.id;
}

/** `CursingTrap.curse(Hero)`: one candidate among the worn weapon (not the Mage's staff) and armor,
 * preferring pieces with no enchantment/glyph, is cursed - weapon and armor are shuffled within
 * their priority class - followed by Java's `EquipableItem.equipCursed(hero)` presentation, here the
 * log line. Java's `curse()` leaves an existing good enchantment in place; so does this. Simplified:
 * the hero's starting weapon is a scene phantom with no bag node (`equipment.ts`), so it is never a
 * candidate - Java would curse it - and only the armor can be picked until another weapon is worn. */
function curseHeroGear(scene: DungeonScene): void {
	const weaponWorn = scene.weaponSourceClass !== 'MagesStaff' && scene.weaponId !== 'startingWeapon';
	const priority: ('weapon' | 'armor')[] = [];
	const other: ('weapon' | 'armor')[] = [];
	if (weaponWorn) (scene.weaponAffix === null ? priority : other).push('weapon');
	(scene.armorGlyph === null ? priority : other).push('armor');
	const pick = Random.element(priority.length > 0 ? priority : other);
	if (pick === 'weapon') {
		scene.weaponCursed = true;
		scene.weaponCursedKnown = true;
		if (scene.weaponAffix === null) {
			const curse = Random.element(getWeaponCurses());
			if (curse) scene.setWeaponAffix(curse.id);
		}
	} else if (pick === 'armor') {
		scene.armorCursed = true;
		scene.armorCursedKnown = true;
		if (scene.armorGlyph === null) {
			const curse = Random.element(getArmorCurses());
			if (curse) scene.setArmorGlyph(curse.id);
		}
	}
	scene.say(t('levels.traps.cursingtrap.curse'), 'negative');
}
