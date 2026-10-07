/**
 * Port of `levels/rooms/quest/AmbitiousImpRoom.java`'s paint (tag `v3.3.8`) - the city-side
 * portal room of the CrystalKey vault branch (ROADMAP R058).
 *
 * Ported: the `WALL_DECO` ring and `EMPTY` interior, the four `REGION_DECO` and four
 * `WALL_DECO` corner marks, `drawInside` plus the `REGULAR` door, and the branch transition at
 * the room centre with its `Terrain.EXIT` cell - the cell Java's `CityLevel.activateTransition`
 * intercepts with the vault-quest intro window.
 *
 * Deliberate divergences (rowed in `rows-terrain-traps-and-levelgen.md`): the Imp NPC Java
 * places beside the centre (two `Random.IntRange` offset draws off the entrance side) is not
 * placed here - this port's imp story lives at the depth-20 boss-floor shop, and a second imp
 * on a city floor would fork it (the two draws are skipped, so the seeded stream also diverges
 * from Java's from this room's floor); and the `QuestEntrance`/`EntranceBarrier` custom tile
 * visuals are not rendered - the portal presents as its real EXIT terrain cell, the same
 * reduction the Blacksmith mine portal made.
 */
import { Room, DoorType } from '../../room';
import { PaintLevel, Terrain, fillRoom, fillRoomInset, drawInside, set } from '../../paintLevel';

export function paintImpVaultRoom(level: PaintLevel, room: Room): void {
	fillRoom(level, room, Terrain.WALL_DECO);
	fillRoomInset(level, room, 1, Terrain.EMPTY);
	const c = room.center();
	set(level, c.x - 2, c.y - 2, Terrain.REGION_DECO);
	set(level, c.x + 2, c.y - 2, Terrain.REGION_DECO);
	set(level, c.x - 2, c.y + 2, Terrain.REGION_DECO);
	set(level, c.x + 2, c.y + 2, Terrain.REGION_DECO);
	set(level, c.x - 3, c.y - 3, Terrain.WALL_DECO);
	set(level, c.x + 3, c.y - 3, Terrain.WALL_DECO);
	set(level, c.x - 3, c.y + 3, Terrain.WALL_DECO);
	set(level, c.x + 3, c.y + 3, Terrain.WALL_DECO);
	//`AmbitiousImpRoom.paint()`'s `LevelTransition` (BRANCH_EXIT, destBranch = branch+1) plus its
	//`Terrain.EXIT` cell. `to: 'vault'` marks the destination so the scene's mine-portal detection
	//(`portedBranchExitCells`) can leave this cell alone until the vault seam wires it.
	const pos = level.pointToCell(c);
	level.transitions.push({ pos, type: 'branchExit', branch: 1, to: 'vault' });
	set(level, c.x, c.y, Terrain.EXIT);
	for (const door of room.connected.values()) {
		if (!door) continue;
		door.set(DoorType.REGULAR);
		drawInside(level, room, door, 1, Terrain.EMPTY);
	}
}
