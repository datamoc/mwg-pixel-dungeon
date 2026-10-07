import { Random, Roguelike } from 'mwg';
import { reigniteBuff, setBleeding, type Creature } from '../../combat';
import { TILE, WATER } from '../../dungeonConstants';
import { getArmorCurses, getWeaponCurses } from '../../items/itemCurses';
import { isMissileStack, isUpgradableItem } from '../../items/itemKinds';
import { MWL_ITEM_SLOTS } from '../../mwlContent';
import { BOSS_KINDS, MINIBOSS_KINDS, MONSTERS, mobRosterForDepth, type AnyMonsterId, type MonsterId } from '../../monsters';
import { potMoved } from './shatteredPot';
import { runState } from '../../runState';
import { t } from '../../i18n/index';
import { Char } from '../../simulation/charState';
import { flashingTrapBleed } from '../../simulation/trapDamage';
import { runTrapBleed } from '../../adapters/gameSimulation';
import { spawnShadowBurst, spawnTrapSpecks } from '../../ui/effectBursts';
import type { DungeonScene } from '../dungeonScene';
import { simulationRandom } from '../../adapters/mwgRandom';
import { STARTING_WEAPON_CLASS } from './shared';
import { findTrapTarget } from './targetedTraps';

/**
 * `GrimTrap.activate()`'s visual half (`levels/traps/GrimTrap.java`, tag `v3.3.8`): when the trap or its
 * target is in the hero's FOV Java sends a `MagicMissile.SHADOW` bolt from the trap to the target and,
 * on arrival, plays CURSED for the hero or BURNING for anyone else with a ten-mote `ShadowParticle.UP`
 * burst on the target; with no target at all it bursts ten motes on the trap cell and plays BURNING
 * regardless of FOV. The optional `landing` callback carries the deferred damage: it runs when the bolt
 * arrives (or at once when nothing is in view, as in Java), before the cue and burst; the in-place stepper
 * branches pass none (their trap cell is the target cell, a zero-length bolt, so their damage lands at once).
 * The shadow burst is the port's purple-mote kind (the particle atlas is absent).
 */
export function playGrimTrapVfx(scene: DungeonScene, x: number, y: number, target: { x: number; y: number; isHero?: boolean } | null, landing?: () => void): void {
	if (!target) {
		spawnShadowBurst(scene.effectLayer, scene.effectBursts, x, y, 10);
		runState.audio.cue('burning', 0.7);
		return;
	}
	if (!scene.fov.isVisible(x, y) && !scene.fov.isVisible(target.x, target.y)) { landing?.(); return; }
	const burst = (): void => {
		//`landing` is Java's `finalTarget.damage(finalDmg, GrimTrap.this)` inside the bolt's callback.
		landing?.();
		spawnShadowBurst(scene.effectLayer, scene.effectBursts, target.x, target.y, 10);
		runState.audio.cue(target.isHero ? 'cursed' : 'burning', 0.7);
	};
	if (target.x === x && target.y === y) burst();
	else scene.spawnBoltFromCell({ x, y }, { x: target.x, y: target.y }, 0x663366, burst);
}
/**
 * `PoisonDartTrap`/`WornDartTrap`/`TenguDartTrap.activate()`'s flight (`MissileSprite.reset(pos,
 * target.sprite, dart, callback)`, tag `v3.3.8`): when the trap or its target is in the hero's FOV the
 * dart flies from the trap cell to the target and HIT plays on arrival (0.8-1.25 wobble). Simplified like
 * the Grim bolt: the damage is already applied at press time (Java defers it into the missile's own
 * arrival callback), so the flight is cosmetic and trails the hit. The art is `ItemSpriteSheet.DART`
 * (`xy(1, 11)` = 160 on this port's byte-identical items.png; the tipped table's offsets start above it),
 * spin 0 like every dart in `ANGULAR_SPEEDS`.
 */
export function playDartTrapFlight(scene: DungeonScene, x: number, y: number, target: { x: number; y: number }): void {
	if (!scene.fov.isVisible(x, y) && !scene.fov.isVisible(target.x, target.y)) return;
	const hit = (): void => { runState.audio.cue('hit', 1, 0.8 + Math.random() * 0.45); };
	if (target.x === x && target.y === y) hit();
	else scene.spawnBoltFromCell({ x, y }, { x: target.x, y: target.y }, 0xffffff, hit, { frame: 160, spin: 0 });
}

/**
 * `WeakeningTrap`/`FlashingTrap`/`BlazingTrap`/`DisintegrationTrap.activate()` (`levels/traps/*.java`, tag
 * `v3.3.8`), the city/halls pool traps. Called from `activateUtilityTrap`, so the hero, mob and
 * unattended trigger paths all share it. Each branch states its own Java source and deviations.
 */
export function activateCityHallsTrap(scene: DungeonScene, kind: 'weakening' | 'flashing' | 'blazing' | 'disintegration' | 'cursing' | 'disarming' | 'distortion', x: number, y: number): void {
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
			setBleeding(c, runTrapBleed('flashing', scene.depth, c.armor, simulationRandom));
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
		//draws a `Beam.DeathRay` - the heap half stays unported (no heap-blast primitive) and the ray is
		//a plain 0.5 s fading line (`DeathRay`'s own duration) in an approximate pale red tint (the
		//textured beam art is absent). `viewDistance` is the default 8 (no Darkness-challenge shrink).
		const range = Math.max(6, 8) + 0.5;
		let target = scene.creatureAt(x, y);
		if (!target || target.hp <= 0) {
			target = null;
			let closest = Number.MAX_VALUE;
			for (const ch of scene.creatures) {
				if (ch.hp <= 0) continue;
				let distance = Char.trueDistance(ch, { x, y });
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
			if (scene.fov.isVisible(x, y) || scene.fov.isVisible(target.x, target.y)) {
				//`Sample RAY` plus `Beam.DeathRay(tileCenter(pos), target.sprite.center())` (`DisintegrationTrap.java`
				//87-89, tag `v3.3.8`) on the shared `zapBeams` primitive: the textured
				//`DeathRay` (`ray: true`, 0.5 s) - `color` is only the line fallback.
				runState.audio.cue('ray', 0.7);
				scene.zapBeams.push({
					x1: (x + 0.5) * TILE, y1: (y + 0.5) * TILE,
					x2: (target.x + 0.5) * TILE, y2: (target.y + 0.5) * TILE,
					timeLeft: 0.5, duration: 0.5, color: 0xffaaaa, ray: true,
				});
			}
			const steppedOn = target.isHero && scene.hero.x === x && scene.hero.y === y;
			scene.applyCharacterDamage(target, simulationRandom.normalRange(30, 50) + scene.depth, {
				pierceArmor: true, cause: 'trap', magical: true, skipAura: true, deferKill: steppedOn,
				//`Eye` adds `DisintegrationTrap.class` to its own `resistances` (`Eye.java` 283): it takes half.
				sourceClassResistHalf: target.kind === 'eye',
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
	} else if (kind === 'disarming') {
		//`DisarmingTrap.activate()` (tag `v3.3.8`): a plain heap on the cell is picked up and dropped on a
		//random respawn cell (marked seen, a moved ShatteredPot's bees follow, the 3x3 around the new cell is
		//explored, TELEPORT cue + four light motes); a Statue on the cell dies the same way; a hero
		//standing on it loses a non-cursed weapon (`disarmHeroWeapon`). Java's re-roll loop for a respawn cell is one
		//`randomFreeCell` here, and an unlucky draw simply skips the heap relocation.
		const heap = scene.groundItemAt(x, y);
		if (heap && heap.chest === undefined && !heap.forSale && !heap.tomb && heap.item) {
			const destination = scene.randomFreeCell();
			if (destination && !scene.groundItemAt(destination.x, destination.y)) {
				scene.removeGroundItem(heap);
				const dropped = scene.spawnGroundItem(heap.kind, destination.x, destination.y, heap.item);
				if (dropped) dropped.seen = true;
				if (heap.item.id === 'shatteredPot') potMoved(scene, { x, y }, destination, heap.item.quantity);
				for (const [dx, dy] of [[0, 0], ...Roguelike.neighbourOffsets(8)] as const) {
					if (scene.level.inside(destination.x + dx, destination.y + dy)) scene.fov.explored.add(scene.level.index(destination.x + dx, destination.y + dy));
				}
				runState.audio.cue('teleport', 0.7);
				spawnTrapSpecks(scene.effectLayer, scene.effectBursts, x, y, 'light');
			}
		}
		const statue = scene.creatureAt(x, y);
		if (statue && statue.hp > 0 && (statue.kind === 'statue' || statue.kind === 'armoredStatue')) {
			scene.kill(statue, 'trap');
			runState.audio.cue('teleport', 0.7);
			spawnTrapSpecks(scene.effectLayer, scene.effectBursts, x, y, 'light');
		}
		if (scene.hero.x === x && scene.hero.y === y && !scene.weaponCursed && scene.hero.buffs['levitation'] === undefined) disarmHeroWeapon(scene, x, y);
	} else if (kind === 'distortion') {
		//`DistortionTrap.activate()` (tag `v3.3.8`): 3 mobs, +1 on a coin flip and +1 more on another, are
		//placed on distinct free passable NEIGHBOURS8 cells, woken and wandering. Slot 1 is a 1-in-100
		//RatKing (never on depth 5) else the first mob of a random non-boss floor's rotation; slot 2 is a
		//Wraith, Piranha, revealed Mimic or Statue; slots 3 and 5 repeat the random-floor mob; slot 4 is a
		//rare variant. Simplified: the rotation entry is a random roster member of that floor (Java takes
		//the shuffled rotation's head); a Piranha roll spawns nothing (Java drops it on land, where it
		//dies at once); `maxLvl = MAX_LEVEL - 1`, the LARGE-needs-open-space check and Java's staggered
		//`GameScene.add(mob, DELAY)` are not modelled; spawned mobs press a trap they land on.
		let count = 3;
		if (Random.int(0, 2) === 0) {
			count++;
			if (Random.int(0, 2) === 0) count++;
		}
		const candidates: { x: number; y: number }[] = [];
		for (const [dx, dy] of Roguelike.neighbourOffsets(8) as ReadonlyArray<readonly [number, number]>) {
			const cell = { x: x + dx, y: y + dy };
			if (scene.level.inside(cell.x, cell.y) && scene.level.passable(cell.x, cell.y) && !scene.creatureAt(cell.x, cell.y)) candidates.push(cell);
		}
		const randomFloorMob = (): AnyMonsterId | undefined => {
			let floor: number;
			do floor = Random.int(1, 25); while (floor % 5 === 0);
			return Random.element(mobRosterForDepth(floor)) ?? undefined;
		};
		const spawned: Creature[] = [];
		for (let slot = 1; count > 0 && candidates.length > 0; slot++, count--) {
			const at = candidates.splice(Random.int(0, candidates.length), 1)[0]!;
			let mobKind: AnyMonsterId | undefined;
			if (slot === 2) {
				const roll = Random.int(0, 4);
				mobKind = roll === 1 ? undefined : roll === 2 ? 'mimic' : roll === 3 ? 'statue' : 'wraith';
			} else if (slot === 4) {
				mobKind = Random.element(RARE_VARIANTS.filter((candidate) => candidate in MONSTERS)) ?? undefined;
			} else if (slot === 1 && scene.depth !== 5 && Random.int(0, 100) === 0) {
				mobKind = 'ratKing';
			} else mobKind = randomFloorMob();
			if (!mobKind) continue;
			const mob = scene.spawnMonster(mobKind, at, false);
			if (mobKind === 'mimic') scene.revealMimic(mob);
			mob.sleeping = false;
			spawned.push(mob);
		}
		for (const mob of spawned) {
			scene.playTeleportAppear({ x: mob.x, y: mob.y }, { x: mob.x, y: mob.y }, mob);
			scene.triggerMobTrapAt(mob);
		}
	}
}

/** `MobSpawner.RARE_ALTS` values (tag `v3.3.8`) the distortion trap's fourth slot draws from. */
const RARE_VARIANTS: readonly AnyMonsterId[] = ['albino', 'causticSlime', 'bandit', 'spectralNecromancer', 'senior'] as AnyMonsterId[];

/**
 * `DisarmingTrap.activate()`'s hero half (tag `v3.3.8`): a non-cursed wielded weapon is taken from the hero and dropped on a random
 * respawn cell 10-20 path steps from the trap (50 tries, else nothing happens), marked seen, with the 3x3 around it mapped, the
 * `disarm` line, the TELEPORT cue and four light motes at the trap. The hero's slot falls back to the port's unarmed starter state
 * (`startingWeapon`, as `confirmResurrect` leaves it); the dropped item is a real `weaponReward` payload that carries its class, level,
 * tier, affix and hardening - the starting weapon drops as its own class
 * (`STARTING_WEAPON_CLASS`) - and stepping on the drop collects it to the bag untouched
 * (the `disarmedWeapon` exact-carry branch in `pickupGroundItem`), re-wielded through the
 * ordinary bag `equipWeapon` tap. Not ported: Java also clears the weapon's quickslot entry.
 */
function disarmHeroWeapon(scene: DungeonScene, x: number, y: number): void {
	const distances = scene.pathfinder.distanceMap({ x, y });
	let destination: { x: number; y: number } | null = null;
	for (let tries = 0; tries < 50 && !destination; tries++) {
		const cell = scene.randomFreeCell();
		if (!cell) break;
		const steps = distances[scene.level.index(cell.x, cell.y)] ?? -1;
		if (steps >= 10 && steps <= 20 && !scene.groundItemAt(cell.x, cell.y)) destination = cell;
	}
	if (!destination) return;
	const starter = scene.weaponId === 'startingWeapon';
	const payload = {
		id: starter ? 'weaponReward' : scene.weaponId, quantity: 1, instanceId: scene.weaponInstanceId ?? scene.newItemInstanceId('weapon'),
		identified: scene.weaponIdentified, cursed: false, cursedKnown: scene.weaponCursedKnown,
		sourceClass: starter ? STARTING_WEAPON_CLASS[scene.heroClass] : scene.weaponSourceClass,
		level: scene.weaponLevel, tier: scene.weaponTier,
		...(scene.weaponAffix ? { affix: scene.weaponAffix } : {}),
		...(scene.weaponHardened ? { hardened: true } : {}),
		...(scene.weaponCurseInfusionBonus ? { curseInfusionBonus: true } : {}),
		//Exact-carry marker (see `pickupGroundItem`): Java drops the wielded weapon itself
		//and the hero picks that same item back up. Ordinary `weapon` heaps resolve through
		//the port's +1-level `pickupWeapon` stand-in, which would eat these stats - and the
		//`weaponReward` ground-kind alias points at `armor`, which would eat the weapon
		//outright - so the marked drop bypasses both and collects to the bag untouched.
		disarmedWeapon: true,
	};
	scene.weaponId = 'startingWeapon';
	scene.weaponInstanceId = undefined;
	scene.weaponSourceClass = 'startingWeapon';
	scene.weaponTier = 1;
	scene.weaponLevel = 0;
	scene.weaponAffix = null;
	scene.weaponHardened = false;
	scene.weaponCursed = false;
	scene.weaponCursedKnown = false;
	scene.weaponIdentified = true;
	scene.weaponCurseInfusionBonus = false;
	//Kind `weapon` (not the payload's `weaponReward` ground-kind alias, which points at
	//`armor`): the heap renders as a weapon and reaches the exact-carry branch below.
	const dropped = scene.spawnGroundItem('weapon', destination.x, destination.y, payload as never);
	if (dropped) dropped.seen = true;
	for (const [dx, dy] of [[0, 0], ...Roguelike.neighbourOffsets(8)] as const) {
		const cx = destination.x + dx, cy = destination.y + dy;
		if (scene.level.inside(cx, cy)) scene.fov.explored.add(scene.level.index(cx, cy));
	}
	scene.syncHeroFromStats();
	scene.say(t('levels.traps.disarmingtrap.disarm'), 'warning');
	runState.audio.cue('teleport', 0.7);
	spawnTrapSpecks(scene.effectLayer, scene.effectBursts, x, y, 'light');
	scene.refresh();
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
 * log line. Java's `curse()` leaves an existing good enchantment in place; so does this. */
function curseHeroGear(scene: DungeonScene): void {
	const weaponClass = scene.weaponId === 'startingWeapon' ? STARTING_WEAPON_CLASS[scene.heroClass] : scene.weaponSourceClass;
	const weaponWorn = weaponClass !== 'MagesStaff';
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
