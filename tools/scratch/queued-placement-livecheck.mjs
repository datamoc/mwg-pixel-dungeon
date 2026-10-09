/**
 * Live check for the 2026-10-09 report ("the hero appeared on top of a key on the stairs"):
 * after every floor is built, no ground item may sit on the arrival (ENTRANCE) cell, on the
 * exit stairs, or anywhere else inside the entrance room - Java's `RegularLevel.randomDropCell`
 * skips `roomEntrance` and `exit()` outright, and the only thing Java ever drops inside an
 * EntranceRoom is the floor-1 Guidebook / floor-2 Searching page (`placeEarlyGuidePages`,
 * which itself re-rolls off `level.entrance()`).
 *
 * Floors whose room list is a single synthetic rect (boss floors: Java's boss levels are not
 * RegularLevels and place their own items) are skipped for the entrance-room rule.
 *
 * Run: npm run build && node tools/browserTest.mjs --script tools/scratch/queued-placement-livecheck.mjs
 */
const ALLOWED_IN_ENTRANCE_ROOM = new Set(['guidebook', 'guidepage']);
const BOSS_DEPTHS = new Set([5, 10, 15, 20, 25]);

export default async (game) => {
	await game.startGame();
	const rows = [];
	for (let d = 1; d <= 25; d++) {
		const entered = await game.eval(`(() => {
			const s = window.__MWG__.currentScene;
			try {
				s.depth = ${d};
				s.deepestDepth = Math.max(s.deepestDepth, ${d});
				s.enterLevel();
			} catch (err) {
				return 'ENTER_ERR depth ${d}: ' + String((err && err.stack) || err);
			}
			return s.depth;
		})()`);
		if (typeof entered === 'string' && entered.startsWith('ENTER_ERR')) throw new Error(entered);
		await new Promise((r) => setTimeout(r, 350));
		const row = await game.eval(`(() => {
			const s = window.__MWG__.currentScene;
			try {
				const inside = (x, y, r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
				const rooms = Array.isArray(s.level.rooms) ? s.level.rooms : [];
				const items = Array.isArray(s.groundItems) ? s.groundItems : [];
				const e = s.entranceCell;
				const er = e ? rooms.find((r) => inside(e.x, e.y, r)) : null;
				return {
					depth: s.depth,
					entrance: e,
					bossFloor: ${BOSS_DEPTHS.has(d)},
					singleRoom: rooms.length <= 1,
					onEntrance: e ? items.filter((i) => i.x === e.x && i.y === e.y).map((g) => ({ kind: g.kind, itemId: g.item ? g.item.id : null })) : [],
					onStairs: s.hasStairs && s.stairs ? items.filter((i) => i.x === s.stairs.x && i.y === s.stairs.y).map((g) => ({ kind: g.kind })) : [],
					inEntranceRoom: er ? items.filter((i) => inside(i.x, i.y, er)).map((g) => ({ kind: g.kind, itemId: g.item ? g.item.id : null, src: g.item ? g.item.sourceClass : null, x: g.x, y: g.y })) : [],
					roomLabels: rooms.map((r) => (r.label || 'nolabel') + '[' + r.left + ',' + r.top + '-' + r.right + ',' + r.bottom + ']'),
				};
			} catch (err) {
				return 'PROBE_ERR: ' + String((err && err.stack) || err);
			}
		})()`);
		if (typeof row === 'string') throw new Error(`depth ${d}: ${row}`);
		rows.push(row);
	}

	const failures = [];
	const roomReport = [];
	for (const row of rows) {
		const tag = `depth ${row.depth}`;
		if (row.onEntrance.length) failures.push(`${tag}: ${row.onEntrance.map((i) => i.kind)} on the arrival cell ${JSON.stringify(row.entrance)}`);
		if (row.onStairs.length) failures.push(`${tag}: ${row.onStairs.map((i) => i.kind)} on the exit stairs`);
		if (row.bossFloor || row.singleRoom) continue;
		for (const item of row.inEntranceRoom) {
			const detail = `kind=${item.kind} item=${item.itemId ?? '?'} src=${item.src ?? '-'} @ ${item.x},${item.y}`;
			roomReport.push(`${tag}: ${detail}`);
			if (!ALLOWED_IN_ENTRANCE_ROOM.has(item.kind)) failures.push(`${tag}: ${detail} inside the entrance room`);
		}
	}
	console.log(`checked ${rows.length} floors; entrance-room contents: ${roomReport.length ? roomReport.join(' | ') : 'none'}`);
	if (failures.length) {
		for (const row of rows) {
			const bad = row.inEntranceRoom.filter((i) => !ALLOWED_IN_ENTRANCE_ROOM.has(i.kind));
			if (!bad.length || row.bossFloor || row.singleRoom) continue;
			console.log(`depth ${row.depth} (entrance ${JSON.stringify(row.entrance)}, rooms ${row.roomLabels.join(' ')})`);
			for (const item of bad) console.log(`  LEAK ${item.kind}@${item.x},${item.y}`);
		}
		throw new Error(`queued placement violations:\n  ${failures.join('\n  ')}`);
	}
	if (game.consoleErrors().length) throw new Error(`console errors: ${game.consoleErrors()[0]}`);
	console.log('OK: nothing on the arrival cell or exit stairs, and no stray heap in any entrance room');
};
