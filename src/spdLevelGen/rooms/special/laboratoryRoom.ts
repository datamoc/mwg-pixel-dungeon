/** Port of `levels/rooms/special/LaboratoryRoom.java`. Pot-side roll, `EnergyCrystal` position
 *  retry loop, and the reward-count roll are local/portable (position retries use real
 *  terrain/heap-occupancy state this port tracks). `EnergyCrystal().random()`'s own variant roll
 *  and `prize()`'s `Generator.random()` internals are Generator-subsystem-internal - skipped
 *  now real: `new EnergyCrystal().random()`'s `IntRange(4,6)`, `prize()`'s findPrizeItem
 *  short-circuit plus its `oneOf(POTION, STONE)` draw, and the alchemy-guide page drops
 *  with their own position-retry loops. (The page *selection* has no RNG in Java - pure
 *  journal-state bookkeeping - so the live `Document` count and first-missing order drive
 *  it directly; see `src/journal/`.) */
import { Room, DoorType } from '../../room';
import { PaintLevel, Terrain, fillRoom, fillRoomInset, set } from '../../paintLevel';
import { SpdRandom } from '../../../spdRng';
import { Cat, generatedGroundKind, oneOfCategories, randomCategory } from '../../../items/generator';
import { isPageFound, pageNames } from '../../../journal/document';
import { countLabPages } from '../../../journal/pageDrops';

export function paintLaboratoryRoom(level: PaintLevel, room: Room, depth: number): void {
	fillRoom(level, room, Terrain.WALL);
	fillRoomInset(level, room, 1, Terrain.EMPTY_SP);

	const entrance = room.entranceDoor();
	let pot: { x: number; y: number };
	if (entrance.x === room.left) pot = { x: room.right - 1, y: SpdRandom.int(2) === 0 ? room.top + 1 : room.bottom - 1 };
	else if (entrance.x === room.right) pot = { x: room.left + 1, y: SpdRandom.int(2) === 0 ? room.top + 1 : room.bottom - 1 };
	else if (entrance.y === room.top) pot = { x: SpdRandom.int(2) === 0 ? room.left + 1 : room.right - 1, y: room.bottom - 1 };
	else pot = { x: SpdRandom.int(2) === 0 ? room.left + 1 : room.right - 1, y: room.top + 1 };
	set(level, pot.x, pot.y, Terrain.ALCHEMY);
	level.mobs.push({ pos: level.pointToCell(pot), kind: 'alchemyBlob' });

	let pos: number;
	do { pos = level.pointToCell(room.random()); } while (level.map[pos] !== Terrain.EMPTY_SP || level.findHeap(pos) !== undefined);
	// `new EnergyCrystal().random()`: `quantity = Random.IntRange(4, 6)` - one real level-stream
	// draw, previously (wrongly) documented as a skippable variant roll.
	const energyCrystal = level.drop('energyCrystal', pos);
	energyCrystal!.quantity = SpdRandom.intRange(4, 6);

	const n = SpdRandom.normalIntRange(1, 2);
	for (let i = 0; i < n; i++) {
		do { pos = level.pointToCell(room.random()); } while (level.map[pos] !== Terrain.EMPTY_SP || level.findHeap(pos) !== undefined);
		// Divergence (deliberate, B2 close-vs-checkout): the checkout's prize() takes
		// the first queued `Potion.class` item - ANY potion (ToxicGas's queued Purity,
		// etc.) via `findPrizeItem`'s isInstance scan - and only rolls
		// `oneOf(POTION, STONE)` on a miss. Tag v3.3.8 checks `TrinketCatalyst.class`
		// then `PotionOfStrength.class` (exact classes) first. B2 calibrates against
		// the checkout oracle, so this port follows the checkout here, not v3.3.8.
		// The scan consumes no RNG; on a hit the actual queued item is kept.
		const found = level.findPrizeItemOfClass('potion');
		if (found === null) {
			level.drop(generatedGroundKind(randomCategory(oneOfCategories([Cat.POTION, Cat.STONE]))), pos);
		} else {
			level.drop(found, pos);
		}
	}

	// Alchemy guide pages. `pagesToDrop` is depth-dependent, and an earlier revision hardcoded it
	// to 1 - correct only in the Sewers, which is why this went unnoticed until Prison floors were
	// compared. Java:
	//   chapter       = 1 + Dungeon.depth/5            (integer division)
	//   chapterTarget = missingPages.size() <= 5 ? 2 : 1
	//   pagesToDrop   = min(missingPages.size(), (chapter - chapterTarget) + 1)   if chapter >= chapterTarget
	// `Document.ALCHEMY_GUIDE` has 10 pages and `isPageFound` only flips when the PLAYER reads
	// one - dropping a page never marks it found - so on the fresh journal both sides run with,
	// all 10 missing throughout, hence chapterTarget 1. That makes it 1 page in the Sewers but
	// **2 from depth 5 on**, and each page drop runs its own position-retry loop (two `IntRange`
	// draws per attempt). The missing second page was exactly the 2-draw gap that desynced every
	// Prison Laboratory floor. The page *selection* (`missingPages.remove(0)`) consumes no RNG.
	//`Document.ALCHEMY_GUIDE`'s live unfound list (10 on a fresh journal: 5 "given in
	//sewers" + 5 "given in prison", see `Document.java`'s static initializer). Dropping a
	//page never marks it found, so mid-run this only shrinks as the player reads pages.
	//Each drop pipes its first-missing page (`alchemypage|Bombs`) into the payload.
	const missing = pageNames('alchemyGuide').filter((page) => !isPageFound('alchemyGuide', page));
	//The chapter/count rule below is `countLabPages` (`src/journal/pageDrops.ts`),
	//pinned by `test:journal` - the room only runs the position-retry loop per page.
	const pagesToDrop = countLabPages(depth, missing.length);
	for (let i = 0; i < pagesToDrop; i++) {
		let pagePos: number;
		do {
			pagePos = level.pointToCell(room.random());
		} while (level.map[pagePos] !== Terrain.EMPTY_SP || level.findHeap(pagePos) !== undefined);
		level.drop(`alchemypage|${missing[i]}`, pagePos);
	}

	entrance.set(DoorType.LOCKED);
	level.drop('ironKey', level.pointToCell(entrance), 'itemToSpawn');
}
