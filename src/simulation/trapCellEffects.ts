/**
 * What a sprung trap does to its own cell and neighbourhood (ROADMAP R124), as one pure plan instead of three hand-copied scene branches (a hero step, a mob step, an unattended
 * trigger). Every number is `Trap.activate()` of the matching class (tag `v3.3.8`):
 * - `ToxicTrap` / `ConfusionTrap`: `GameScene.add(Blob.seed(pos, 300 + 20 * scalingDepth(), ToxicGas | ConfusionGas))`.
 * - `CorrosionTrap`: `CorrosiveGas` `80 + 5 * scalingDepth()` with `setStrength(1 + scalingDepth() / 4)` (integer division); the scene keeps the larger of its current strength and this.
 * - `BurningTrap`: `Fire` 2 on every non-solid `NEIGHBOURS9` cell (this port's `passable` stands for Java's `!solid`, a stated residual in the coverage rows).
 * - `ShockingTrap`: `Electricity` 10 on every non-solid `NEIGHBOURS9` cell.
 * - `StormTrap`: a `PathFinder` flood to distance 2 seeding `Electricity` 20 on the non-solid cells, and the mobs on any reached cell are marked for the hazard-assist badge.
 * `scalingDepth()` is this port's `depth`, as every depth-scaled formula here substitutes it. No random draws are involved. Kinds with another effect (darts, grim, explosive,
 * utility traps) return `null`: their damage/utility rules live elsewhere and the scene still owns them.
 */
export type TrapSeedLayer = 'toxicGas' | 'confusionGas' | 'corrosiveGas' | 'fire' | 'electricity';

export interface TrapCellSeed { layer: TrapSeedLayer; x: number; y: number; amount: number }

export interface TrapCellPlan {
	readonly seeds: readonly TrapCellSeed[];
	/** `CorrosionTrap`'s strength (`1 + depth / 4`), or `null` for every other kind. */
	readonly corrosiveStrength: number | null;
	/** Cells whose occupants the trap marks itself (`StormTrap`'s flood), beyond the scene's own `markHazardArea` for the other kinds. */
	readonly markCells: readonly { x: number; y: number }[];
}

/** Live level predicates, behind a `Handles` lease in the runtime facade (scene views, never command payload). */
export interface TrapCellWorld {
	inside(x: number, y: number): boolean;
	passable(x: number, y: number): boolean;
	/** Every cell the `PathFinder` flood reaches from (x, y) within `radius` steps, the origin included. */
	floodWithin(x: number, y: number, radius: number): readonly { x: number; y: number }[];
}

/** `PathFinder.NEIGHBOURS9`, the origin first. The seeds are order-independent (no draws), so only the set matters. */
const NEIGHBOURS9: readonly (readonly [number, number])[] = [[0, 0], [-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];

export function trapCellEffects(kind: string, depth: number, x: number, y: number, world: TrapCellWorld): TrapCellPlan | null {
	const plan = (seeds: TrapCellSeed[], corrosiveStrength: number | null = null, markCells: { x: number; y: number }[] = []): TrapCellPlan => ({ seeds, corrosiveStrength, markCells });
	switch (kind) {
		case 'toxic': return plan([{ layer: 'toxicGas', x, y, amount: 300 + 20 * depth }]);
		case 'confusionGas': return plan([{ layer: 'confusionGas', x, y, amount: 300 + 20 * depth }]);
		case 'corrosionGas': return plan([{ layer: 'corrosiveGas', x, y, amount: 80 + 5 * depth }], 1 + Math.floor(depth / 4));
		case 'burning': return plan(NEIGHBOURS9.flatMap(([dx, dy]) => (world.inside(x + dx, y + dy) && world.passable(x + dx, y + dy) ? [{ layer: 'fire' as const, x: x + dx, y: y + dy, amount: 2 }] : [])));
		case 'shockingTrap': return plan(NEIGHBOURS9.flatMap(([dx, dy]) => (world.passable(x + dx, y + dy) ? [{ layer: 'electricity' as const, x: x + dx, y: y + dy, amount: 10 }] : [])));
		case 'stormTrap': {
			const flood = world.floodWithin(x, y, 2);
			return plan(flood.filter((cell) => world.passable(cell.x, cell.y)).map((cell) => ({ layer: 'electricity' as const, x: cell.x, y: cell.y, amount: 20 })), null, flood.map((cell) => ({ x: cell.x, y: cell.y })));
		}
		default: return null;
	}
}
