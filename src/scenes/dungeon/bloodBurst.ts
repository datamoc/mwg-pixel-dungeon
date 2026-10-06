import type { Creature } from '../../combat';
import { Char } from '../../simulation/charState';
import { bleedsOnHit, bloodBurstCount, bloodColor } from '../../simulation/bloodSplash';
import { spawnSplash } from '../../ui/effectBursts';
import type { DungeonScene } from '../dungeonScene';

/**
 * `Char.attack()`'s `enemy.sprite.bloodBurstA(sprite.center(), effectiveDamage)` (`Char.java:565`, tag
 * `v3.3.8`): a landed hit splashes the defender's blood away from the attacker. Pure rules are in
 * `simulation/bloodSplash.ts`. Java's `if (visible)` is the field of view here. The other `bloodBurstA`
 * callers - Combo's crush splash, DeathMark, the CrystalSpire and GnollGeomancer pickaxe strikes and the two dart
 * traps - call this too; a self-origin call (DeathMark, the traps) passes the target as its own attacker,
 * which is Java's zero-angle fan.
 */
export function spawnBloodBurst(scene: DungeonScene, attacker: Creature, defender: Creature, damage: number): void {
	if (!bleedsOnHit(defender) || !scene.fov.isVisible(defender.x, defender.y)) return;
	const n = bloodBurstCount(damage, defender.maxHp);
	if (n <= 0) return;
	//`PointF.angle(from, c)`: the direction from the attacker's centre to the defender's.
	const dir = Math.atan2(defender.y - attacker.y, defender.x - attacker.x);
	spawnSplash(scene.effectLayer, scene.effectBursts, defender.x + 0.5, defender.y + 0.5, dir, Math.PI / 2, bloodColor(defender.kind, defender.elementalType), n);
}

/**
 * `Bleeding.act()`'s own splash (`actors/buffs/Bleeding.java`, tag `v3.3.8`): every tick that deals damage, if the sprite is visible,
 * `Splash.at(center, -PI / 2, PI / 6, target.sprite.blood(), min(10 * dmg / HT, 10))` - an upward narrow fan, unlike an attack's
 * away-from-attacker quarter circle. `dmg` is `round(level)` before shields or armour, which `tickBuffs` leaves on `bleedTick`
 * (the combined DoT total cannot be split afterwards); this reads and clears it. Unlike `bloodBurstA`, no hero/mirror exemption: the Java
 * call is on the sprite's `blood()` directly. Only the field of view stands in for `sprite.visible`; the hero is always visible.
 */
export function spawnBleedSplash(scene: DungeonScene, creature: Creature): void {
	const dmg = creature.bleedTick;
	delete creature.bleedTick;
	if (!dmg || dmg <= 0 || creature.maxHp <= 0) return;
	if (!Char.isHero(creature) && !scene.fov.isVisible(creature.x, creature.y)) return;
	const n = Math.min(Math.trunc(10 * dmg / creature.maxHp), 10);
	if (n <= 0) return;
	spawnSplash(scene.effectLayer, scene.effectBursts, creature.x + 0.5, creature.y + 0.5, -Math.PI / 2, Math.PI / 6, bloodColor(creature.kind, creature.elementalType), n);
}
