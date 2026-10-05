/**
 * Side-branch descriptor (ROADMAP R058a).
 *
 * `Dungeon.branch` in SPD is an int: 0 is the main dungeon and 1 is the single side-branch slot, whose
 * level class depends on the depth (`Dungeon.newLevel()`, tag `v3.3.8`: depths 11-14 -> `MiningLevel`,
 * the Blacksmith's mine; depths 16-19 -> `VaultLevel`, the Imp quest's vault; anything else ->
 * `DeadEndLevel`). The port used to model "inside the side branch" as one hard-wired boolean
 * (`miningBranchActive`) because only the mine existed; this descriptor carries the same information
 * the way Java does (branch index + depth) and derives the kind from the depth exactly as
 * `newLevel()` does, so the vault can be added without another boolean.
 *
 * Divergence note: Java has no `kind` field - the level class is chosen from (branch, depth) at
 * construction. `kind` here is that same choice, cached, so call sites read intent
 * (`inBranch` for "off the main dungeon", `kind === 'mine'` for the mine's own rules).
 */
export type BranchKind = 'mine' | 'vault';

export interface BranchDescriptor {
	readonly kind: BranchKind;
	/** `Dungeon.branch` (always 1 for every side branch of the target version). */
	readonly id: 1;
	/** The main-dungeon depth this branch hangs off; the branch keeps it while swapping the map. */
	readonly depth: number;
}

/** `Dungeon.newLevel()`'s `branch == 1` switch: the branch that exists at `depth`, or null when it would be a `DeadEndLevel`. */
export function branchAt(depth: number): BranchDescriptor | null {
	if (depth >= 11 && depth <= 14) return { kind: 'mine', id: 1, depth };
	if (depth >= 16 && depth <= 19) return { kind: 'vault', id: 1, depth };
	return null;
}

/** `Dungeon.branch` for a descriptor (0 on the main dungeon). */
export function branchId(branch: BranchDescriptor | null): 0 | 1 {
	return branch ? branch.id : 0;
}

/**
 * Key of a branch floor's persisted state beside the main floors'. Java keys level files by
 * `depth + 1000 * branch` (`Dungeon.generatedLevels`); the port's `floorStates` is keyed by plain
 * depth for the main dungeon and `depth + 100` for the mine, which this preserves.
 */
export function branchFloorKey(branch: BranchDescriptor | null, depth: number): number {
	return branch ? depth + 100 * branch.id : depth;
}
