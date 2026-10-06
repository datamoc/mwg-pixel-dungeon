import { EMBERS, FLOOR, GRASS, HIGH_GRASS } from '../dungeonConstants';
import { SpdRandom } from '../spdRng';
import type { ClassId } from '../classes';

/**
 * The six `RemainsItem` uses (`items/remains/*.java`, tag `v3.3.8`): the signature item each
 * hero class carries to death and `Bones.get()` leaves for the next run, with `AC_USE`
 * effects mirroring the class it came from. The flows live here behind `RemainsContext`
 * (the same split as `items/selfUse.ts`'s ankh/torch flows), with the scene keeping the bag,
 * the terrain, the buffs and the turn.
 */

/** Java's `RemainsItem` ids, as this port models them (frames/ground kinds in `item-rules.mwl`). */
export const REMAINS_IDS = ['sealShard', 'brokenStaff', 'cloakScrap', 'bowFragment', 'brokenHilt', 'tornPage'] as const;
export type RemainsId = (typeof REMAINS_IDS)[number];

const REMAINS_ID_SET: ReadonlySet<string> = new Set(REMAINS_IDS);

export function isRemainsId(id: string): id is RemainsId {
	return REMAINS_ID_SET.has(id);
}

/** `RemainsItem.get(HeroClass)` (RemainsItem.java, tag `v3.3.8`): which signature item the
 * dead hero of `cls` leaves in their bones. */
export const REMAINS_FOR_CLASS: Readonly<Record<ClassId, RemainsId>> = {
	warrior: 'sealShard',
	mage: 'brokenStaff',
	rogue: 'cloakScrap',
	huntress: 'bowFragment',
	duelist: 'brokenHilt',
	cleric: 'tornPage',
};

/**
 * `PhysicalEmpower.set(dmg, hits)` (actors/buffs/PhysicalEmpower.java, tag `v3.3.8`): the
 * buff only grows - `if (dmg*hits > dmgBoost*left)` keeps whichever product is bigger, so a
 * meal's `set(3, 1+points)` never shrinks a Broken Hilt's `set(max(2, lvl/3), 2)` and vice
 * versa. Pure so both the meal and the hilt share the one comparison.
 */
export function keepBiggerPhysicalEmpower(currentDamage: number, currentAttacks: number, damage: number, attacks: number): { damage: number; attacks: number } {
	return damage * attacks > currentDamage * currentAttacks
		? { damage, attacks }
		: { damage: currentDamage, attacks: currentAttacks };
}

/** The terrain half of `BowFragment.doEffect`, bound to the live level by the scene. */
export interface RemainsGrassContext {
	readonly width: number;
	readonly height: number;
	heroCell(): { x: number; y: number };
	/** The live terrain id at a cell. */
	terrainAt(x: number, y: number): number;
	/** `Level.set` + `GameScene.updateMap`: write and re-stitch the one tile. */
	setTerrain(x: number, y: number, terrain: number): void;
	/** `FURROWED_GRASS` lives here as `HIGH_GRASS` plus this set (see `dungeonScene`). */
	furrowedAt(x: number, y: number): boolean;
	/** Drop the furrow flag (Java's `Level.set(cell, HIGH_GRASS)` on FURROWED does this). */
	unfurrow(x: number, y: number): void;
	/** `Dungeon.level.plants.get(cell) == null` - this port's two live plant maps. */
	hasPlant(x: number, y: number): boolean;
	/** `Dungeon.observe()`: recompute the field of view after the terrain changed. */
	observe(): void;
}

export interface RemainsContext {
	readonly heroMaxHp: number;
	/** `Hero.lvl` - BrokenHilt's damage formula reads it. */
	readonly heroLevel: number;
	/** `Barrier.incShield(round(HT/5))` (SealShard). */
	grantShield(amount: number): void;
	/** `Belongings.charge(1f)` (BrokenStaff): one charge grant per active `Wand.Charger`. */
	chargeWands(amount: number): void;
	/** `ArtifactRecharge.chargeArtifacts(hero, 4f)` (CloakScrap). */
	chargeArtifacts(amount: number): void;
	/** `TornPage`: heal (clamped to max HP) and show the green number. */
	heal(amount: number): void;
	/** `PhysicalEmpower.set(dmg, hits)` (BrokenHilt) - keep-bigger on the scene's fields. */
	empowerPhysical(damage: number, attacks: number): void;
	readonly grass: RemainsGrassContext;
	/** The `Sample` each subclass plays after its effect. */
	cue(name: 'unlock' | 'chargeup' | 'plant' | 'read'): void;
	/** One unit out of the bag (`Item.detach`). */
	consume(id: string, instanceId?: string): void;
	/** `hero.spendAndNext(Actor.TICK)`. */
	spendTurn(): void;
}

/** `PathFinder.NEIGHBOURS9`: the eight neighbours plus the hero's own cell, row-major. The
 * list is shuffled immediately after building it, so the starting order carries no
 * behaviour. */
const NEIGHBOURS9: ReadonlyArray<readonly [number, number]> = [
	[-1, -1], [0, -1], [1, -1],
	[-1, 0], [0, 0], [1, 0],
	[-1, 1], [0, 1], [1, 1],
];

/**
 * `BowFragment.doEffect` (BowFragment.java, tag `v3.3.8`): shuffle the nine cells around the
 * hero; pass one turns plain ground to GRASS (leaf bursts omitted - this port's flat tile
 * layer has no cell-particle seam), pass two upgrades the last five shuffled cells to
 * HIGH_GRASS where nothing is planted, then `Dungeon.observe()`.
 *
 * Java reads `Terrain.EMPTY`/`EMPTY_DECO`/`FURROWED_GRASS`, none of which this port's live
 * level carries: generation folds `EMPTY`/`EMPTY_SP`/`EMPTY_DECO`/`INACTIVE_TRAP` into
 * `FLOOR` (`spdLevelGen/gameBridge.ts`) and furrowed grass is `HIGH_GRASS` plus
 * `scene.furrowedGrass`, so both are translated here. Pass two's plant gate reads the live
 * plant maps (`manualPlants` + `portedFeatures`' `plant:` kinds).
 */
export function overgrowAroundHero(ctx: RemainsGrassContext): void {
	const origin = ctx.heroCell();
	const cells = NEIGHBOURS9
		.map(([dx, dy]) => ({ x: origin.x + dx, y: origin.y + dy }))
		.filter(({ x, y }) => x >= 0 && y >= 0 && x < ctx.width && y < ctx.height);
	SpdRandom.shuffle(cells);
	for (const { x, y } of cells) {
		const terrain = ctx.terrainAt(x, y);
		if (terrain === FLOOR || terrain === EMBERS) {
			// Java's leaf burst runs on every cell regardless; visuals have no seam (stated).
			ctx.setTerrain(x, y, GRASS);
		}
	}
	// "5 cells total": Java trims from the front, keeping the LAST five of the shuffle.
	for (const { x, y } of cells.slice(Math.max(0, cells.length - 5))) {
		const furrowed = ctx.furrowedAt(x, y);
		const terrain = ctx.terrainAt(x, y);
		const plantable = terrain === FLOOR || terrain === EMBERS || terrain === GRASS
			|| (terrain === HIGH_GRASS && furrowed);
		if (!plantable || ctx.hasPlant(x, y)) continue;
		// Unfurrow before the write so the re-stitch draws the plain HIGH_GRASS frame.
		ctx.unfurrow(x, y);
		ctx.setTerrain(x, y, HIGH_GRASS);
	}
	ctx.observe();
}

/**
 * `RemainsItem.execute(AC_USE)` (RemainsItem.java, tag `v3.3.8`): the class effect, one unit
 * out of the bag, and the hero's turn spent (Java runs `doEffect` -> `spendAndNext` ->
 * `detach`; the torch flow's effect -> consume -> turn shape lands the same outcome while
 * keeping the spent turn's processing away from a half-consumed stack).
 *
 * Not ported, stated here and in the coverage row: `Catalog.countUse` (no catalog seam) and
 * Java's `hero.sprite.operate()` use animation (bag actions play none here).
 */
export function useRemainsFlow(ctx: RemainsContext, id: RemainsId, instanceId?: string): void {
	switch (id) {
		case 'sealShard': {
			//SealShard.doEffect: `Barrier.incShield(round(HT/5))` plus a SHIELDING float; the
			//port's shield grant logs `port.log.shield` instead (its established green-number
			//seam is healing-only).
			ctx.grantShield(Math.round(ctx.heroMaxHp / 5));
			ctx.cue('unlock');
			break;
		}
		case 'brokenStaff': {
			//BrokenStaff.doEffect: `belongings.charge(1f)` - the same binding WildEnergy's
			//spell uses. `ScrollOfRecharging.charge(hero)` after it is visual-only particle
			//bursts (Recharging's buff comes from the scroll's own doEffect, not this static),
			//which this port has no layer for (stated in the coverage row).
			ctx.chargeWands(1);
			ctx.cue('chargeup');
			break;
		}
		case 'cloakScrap': {
			//CloakScrap.doEffect: `ArtifactRecharge.chargeArtifacts(hero, 4f)` (same static
			//particle call as BrokenStaff, likewise omitted).
			ctx.chargeArtifacts(4);
			ctx.cue('chargeup');
			break;
		}
		case 'bowFragment': {
			overgrowAroundHero(ctx.grass);
			ctx.cue('plant');
			break;
		}
		case 'brokenHilt': {
			//BrokenHilt.doEffect: `PhysicalEmpower.set(max(2, lvl/3), 2)`.
			ctx.empowerPhysical(Math.max(2, Math.floor(ctx.heroLevel / 3)), 2);
			ctx.cue('unlock');
			break;
		}
		case 'tornPage': {
			//TornPage.doEffect: heal `round(HT/10)` (clamped by HT) with a HEALING float.
			//The green number shows the HP actually gained when the clamp absorbs part of it
			//(Java floats the nominal roll) - the port's healing convention, stated in the row.
			ctx.heal(Math.round(ctx.heroMaxHp / 10));
			ctx.cue('read');
			break;
		}
	}
	ctx.consume(id, instanceId);
	ctx.spendTurn();
}
