/**
 * Port of `actors/mobs/npcs/Imp.Quest.spawn(rooms)` (tag `v3.3.8`), the level-generation entry point
 * `CityLevel.initRooms()` calls: the once-per-run roll gate, the `AmbitiousImpRoom` append, the
 * depth-switched `alternative` flag and the ring reward. Dialogue, the token exchange and the
 * reward hand-over stay gameplay (`interactWithImp`, `npcShopBlacksmith.ts`).
 *
 * Run-level state, like `Wandmaker.Quest`/`Blacksmith.Quest`: `spawned` persists across floors, so a
 * run that rolls the room at depth 17 never rolls again at 18 or 19. `resetImpRunState()` mirrors
 * `Quest.reset()` (no RNG) and runs once per run from `gameBridge.resetRunState()`.
 *
 * `Dungeon.depth > 16 && Random.Int(20 - depth) == 0` is `Int(3)`/`Int(2)`/`Int(1)` at depths
 * 17/18/19; `Int(1)` is always 0, so an un-spawned quest is guaranteed at depth 19 (the same
 * guarantee Wandmaker has at 9 and the Blacksmith at 14).
 */
import { SpdRandom } from '../spdRng';
import { Room } from './room';
import { impQuestReward, type GenItem } from '../items/generator';

/** What a floor that rolled the quest hands the live scene (`Quest.alternative` and `Quest.reward`). */
export interface ImpQuestSpawn {
	/** `Quest.alternative`: monks (5 tokens) when true, golems (4 tokens) when false. */
	alternative: boolean;
	/** `Quest.reward`: the ring `Imp.Quest.spawn()` rolled during level creation. */
	reward: GenItem;
}

let spawned = false;
/** Set by `impSpawnRooms`, consumed by `takeImpSpawn()` right after that floor's generation. */
let pending: ImpQuestSpawn | null = null;

/** `Imp.Quest.reset()` for the generator-side flags. Consumes no RNG. */
export function resetImpRunState(): void {
	spawned = false;
	pending = null;
}

/** Hands over (and clears) the spawn the floor just generated rolled, if any. */
export function takeImpSpawn(): ImpQuestSpawn | null {
	const out = pending;
	pending = null;
	return out;
}

/**
 * `Imp.Quest.spawn(rooms)`. Appends one `AmbitiousImpRoom` to the list `CityLevel.initRooms()`
 * built and returns it. Draw order matches Java: the gate `Int`, then (depth 18 only) the
 * `alternative` coin, then the ring reward loop on the Generator decks.
 */
export function impSpawnRooms(rooms: Room[], depth: number): Room[] {
	if (!spawned && depth > 16 && SpdRandom.int(20 - depth) === 0) {
		rooms.push(new Room('special', undefined, 'ambitiousImp'));
		spawned = true;

		//always monks on floor 17, golems on floor 19, and 50/50 between either on 18
		let alternative: boolean;
		switch (depth) {
			case 18: alternative = SpdRandom.int(2) === 0; break;
			case 19: alternative = false; break;
			case 17: default: alternative = true; break;
		}

		//`do { reward = (Ring)Generator.random(RING) } while (reward.cursed); reward.upgrade(2);
		//reward.cursed = true;` - the cursed-reroll loop and the draw-free upgrade are `impQuestReward()`.
		pending = { alternative, reward: impQuestReward() };
	}
	return rooms;
}
