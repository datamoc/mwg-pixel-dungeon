/** Port of `levels/rooms/standard/EntranceRoom.java`. */
import { Room, DoorType } from '../../room';
import { PaintLevel, Terrain, fillRoom, fillRoomInset } from '../../paintLevel';
import { SpdRandom } from '../../../spdRng';
import { deletePage, isPageFound, isPageRead } from '../../../journal/document';
import { entranceGuidebookDrops, entranceSearchingDrops } from '../../../journal/pageDrops';

/** Module-level stand-in for the cross-run tutorial seal (`SPDSettings.intro()` plus the
 *  persisted read flags): `guideIntroRead`/`guideSearchingFound` stay the permanent,
 *  cross-run completion the door seal (`regularPainter.ts`), the menu gate and the mining
 *  tutorial read - they flip once, ever. The Guidebook/Searching *drops* below instead
 *  follow the live per-run `Document` (`isPageRead(INTRO)` re-drops the book every run
 *  until the page is read that run, exactly like Java), plus `introMode` for a fresh
 *  install's forced first book (`SPDSettings.intro()` defaults true). Verify
 *  scripts/tests rely on the `false` defaults so the placement roll still happens for
 *  their own verification purposes; the live game sets `introMode` from `guideProgress`
 *  (a small cross-run `SaveSystem`) once at run start. */
export const entranceRoomContext = { depth: 1, guideIntroRead: false, guideSearchingFound: false, introMode: true, branchSeed: 0n as bigint };

export function paintEntranceRoom(level: PaintLevel, room: Room): void {
	fillRoom(level, room, Terrain.WALL);
	fillRoomInset(level, room, 1, Terrain.EMPTY);
	for (const door of room.connected.values()) door?.set(DoorType.REGULAR);

	let entrance: number;
	do {
		entrance = level.pointToCell(room.random(2));
	} while (level.findMob(entrance) !== undefined);
	level.map[entrance] = Terrain.ENTRANCE;

	level.transitions.push({ pos: entrance, type: entranceRoomContext.depth === 1 ? 'surface' : 'regularEntrance' });

	// Real Java: `Random.pushGenerator()` here is intentionally UNSEEDED ("use a separate
	// generator here so meta progression doesn't affect levelgen") - guidebook page placement is
	// genuinely non-deterministic even in the real game for a fixed dungeon seed, so this port
	// matches that with Math.random() rather than the seeded SpdRandom stream.
	//
	// CONFIRMED (by running this port with/without the branch below): this is NOT just cosmetic.
	// `level.drop(...)` here adds a heap at the guidebook's (unseeded-random) position, and
	// `RegularPainter.paintGrass()` - which runs later, after every room including this one is
	// painted - skips its `Random.Float()` roll on any cell already holding a heap
	// (`l.heaps.get(i) != null`, see `regularPainter.ts`'s `paintGrass`). So on depth 1 (while
	// the intro guidebook page is unread) and depth 2 (while the searching page is unfound), the
	// real game's own level generation is genuinely NOT perfectly seed-reproducible: whether the
	// guidebook happens to land on a grass-candidate cell changes the seeded stream's call count
	// for the rest of that floor (grass pattern, traps, decorate all shift). Verified against
	// this port directly: depths 3-4 (unaffected) are deterministic run-to-run; depth 1 (with
	// `guideIntroRead: false`, this module's default - a fresh save) is not. This is a real,
	// source-confirmed property of the original game, not a porting bug - see PORT_COVERAGE.md.
	SpdRandom.pushGenerator(); // unseeded - see comment above
	//`EntranceRoom.placeEarlyGuidePages`: the floor-1 Guidebook drops until its intro page
	//is read *that run* (`!isPageRead(INTRO) || intro()`), and is deleted from the journal
	//on the way out so a regenerated floor 1 drops it again - the cross-run door-seal flags
	//above stay out of this. The page pipes into the payload (`guidepage|Searching`).
	if (entranceGuidebookDrops(entranceRoomContext.depth, isPageRead('adventurersGuide', 'Intro'), entranceRoomContext.introMode)) {
		let pos: number;
		do {
			pos = level.pointToCell({ x: Math.floor(room.left + 1 + Math.random() * (room.right - 1 - (room.left + 1))), y: Math.floor(room.top + 1 + Math.random() * (room.bottom - 2 - (room.top + 1))) });
		} while (pos === entrance || level.findMob(entrance) !== undefined);
		level.drop('guidebook', pos);
		deletePage('adventurersGuide', 'Intro');
	}
	if (entranceSearchingDrops(entranceRoomContext.depth, isPageFound('adventurersGuide', 'Searching'))) {
		let pos: number;
		do {
			pos = level.pointToCell({ x: Math.floor(room.left + 1 + Math.random() * (room.right - 1 - (room.left + 1))), y: Math.floor(room.top + 1 + Math.random() * (room.bottom - 2 - (room.top + 1))) });
		} while (pos === entrance || level.findMob(entrance) !== undefined);
		level.drop('guidepage|Searching', pos);
	}
	SpdRandom.popGenerator();
}
