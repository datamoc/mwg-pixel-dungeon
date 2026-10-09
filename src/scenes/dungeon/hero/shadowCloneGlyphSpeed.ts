import { Random, Roguelike } from 'mwg';
import { runDrawInt } from '../../../adapters/gameSimulation';
import type { Creature, Step } from '../../../combat';
import { WATER } from '../../../dungeonConstants';
import { shadowCloneGlyphLevel } from '../../../simulation/rogueAbilities';
import type { DungeonScene } from '../../dungeonScene';

/**
 * The `Char.speed()` glyph terms of `ShadowClone.ShadowAlly` (R123): `speed *=
 * Swiftness.speedBoost(this, glyphLevel(Swiftness.class))`, then Flow, then Bulk (`Char.java`
 * 783-785, tag `v3.3.8`). `ShadowAlly.glyphLevel()` lends the clone the hero's glyph level on
 * a `Random.Int(4) < CLONED_ARMOR` roll drawn once per glyph asked about (three draws per call,
 * in Swiftness/Flow/Bulk order), and each `speedBoost` then reads the CLONE's own position:
 * Swiftness needs no hostile within a 3-step passable path of the clone, Flow needs the clone
 * standing in water, Bulk (a curse) needs it standing in a doorway. `genericProcChanceMultiplier(owner)`
 * is taken as 1 for the clone (the hero's Arcana ring does not reach it).
 *
 * Returns the multiplier on movement SPEED (turn cost is its inverse). Not ported, stated in
 * `coverage/rows-hero-and-armor-abilities.md`: the other three consumers of `glyphLevel()` -
 * Brimstone's Burning immunity (`Char.isImmune`), Obfuscation's `stealth()` and Camouflage's
 * `HighGrass` activation - which this port models for the hero only.
 */
export function shadowCloneGlyphSpeed(scene: DungeonScene, clone: Creature): number {
	const rank = scene.talentRank('cloned_armor');
	if (rank <= 0) return 1;
	const armorLevel = Math.max(0, scene.degradedLevel(scene.armorLevel));
	//`Hero.glyphLevel(cls)`: the worn armor's glyph (HolyWard-gated) at `buffedLvl()`, else the
	//BodyForm glyph at the worn armor's level (0 with no armor), else -1.
	const heroLevel = (glyph: string): number => {
		if (scene.armorId != null && scene.armorGlyph === glyph && scene.armorGlyphActive()) return armorLevel;
		return scene.trinityBodyGlyphIs(glyph) ? (scene.armorId != null ? armorLevel : 0) : -1;
	};
	const cloneLevel = (glyph: string): number => shadowCloneGlyphLevel(runDrawInt(0, 4), rank, heroLevel(glyph));
	let speed = 1;
	const swiftness = cloneLevel('swiftness');
	if (swiftness >= 0 && !hostileWithinPath(scene, clone, 3)) speed *= 1.2 + 0.04 * swiftness;
	const flow = cloneLevel('flow');
	if (flow >= 0 && scene.level.get(clone.x, clone.y) === WATER) speed *= 2 + 0.5 * flow;
	const bulk = cloneLevel('bulk');
	if (bulk >= 0 && scene.doors.isDoor(clone.x, clone.y)) speed *= 1 / 3;
	return speed;
}

/** `Swiftness.speedBoost`'s `PathFinder.buildDistanceMap(owner.pos, passable, 3)` + `ch.alignment ==
 * ENEMY` scan, centred on `origin` (the hero's own copy is `hasSwiftnessEnemyNearby`). */
function hostileWithinPath(scene: DungeonScene, origin: Step, radius: number): boolean {
	const reachable = new Set<string>([`${origin.x},${origin.y}`]);
	let frontier: Step[] = [{ x: origin.x, y: origin.y }];
	for (let distance = 0; distance < radius; distance++) {
		const next: Step[] = [];
		for (const cell of frontier) {
			for (const [dx, dy] of Roguelike.neighbourOffsets(8)) {
				const at = { x: cell.x + dx, y: cell.y + dy };
				const key = `${at.x},${at.y}`;
				if (reachable.has(key) || !scene.level.passable(at.x, at.y)) continue;
				reachable.add(key);
				next.push(at);
			}
		}
		frontier = next;
	}
	return scene.creatures.some((c) => !c.isHero && !c.isNPC && !c.isAlly && reachable.has(`${c.x},${c.y}`));
}
