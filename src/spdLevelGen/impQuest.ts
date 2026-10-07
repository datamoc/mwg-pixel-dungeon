/**
 * Port of `actors/mobs/npcs/Imp.Quest.spawn(rooms)`'s level-generation half (tag `v3.3.8`) -
 * the `AmbitiousImpRoom` append that carries the CrystalKey vault branch's city-side portal
 * (ROADMAP R058). The room's own paint lives in `rooms/special/impRoom.ts`.
 *
 * Gate: `!spawned && Dungeon.depth > 16 && Random.Int(20 - Dungeon.depth) == 0` - City floors
 * 17/18/19 roll `Int(3)`/`Int(2)`/`Int(1)`, so an un-spawned room is **guaranteed** by depth 19,
 * exactly mirroring Blacksmith's own depth-14 guarantee (`depth > 16` excludes City's shop
 * floor 16, the same exclusion `depth > 11` gives Blacksmith on Caves; depth 20 is the boss
 * floor and never runs `initRooms()`'s quest hooks).
 *
 * Deliberately not ported here (rowed in `rows-terrain-traps-and-levelgen.md`): Java's
 * spawn-time `alternative` roll (`Random.Int(2)` at depth 18 only) and the imp reward-ring
 * generator draws - this port's imp NPC, shop, quest and reward story lives at the depth-20
 * boss-floor shop as its own documented simplification, so this module appends the room only.
 * The seeded level stream therefore diverges from Java's from the floor the room spawns on
 * (the draws Java makes for the alternative/reward are not made here); city depths are not
 * part of the depths-1-9 parity gate, and the divergence is recorded in the row.
 */
import { Room } from './room';
import { SpdRandom } from '../spdRng';

let spawned = false;

/** `Imp.Quest.reset()`. Consumes no RNG. */
export function resetImpQuestRunState(): void {
	spawned = false;
}

/**
 * `Imp.Quest.spawn(rooms)` - appends the `AmbitiousImpRoom` once per run per Java's gate
 * (see the header). Java mutates and returns the same list.
 */
export function impQuestSpawnRooms(rooms: Room[], depth: number): Room[] {
	if (!spawned && depth > 16 && SpdRandom.int(20 - depth) === 0) {
		rooms.push(new Room('special', undefined, 'impVault'));
		spawned = true;
	}
	return rooms;
}
