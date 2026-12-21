/**
 * Focused probe for the remaining entrance-room item leaks (depths 4/9/19) after the
 * randomSpawnRoom + queuedPlacement fixes. Dumps, for each offending cell: the item's
 * payload, the room that contains it (rect + label), the entrance room, and whether the
 * cell was authored in the ported paint vs placed at runtime.
 */
export default async (game) => {
	await game.startGame();
	const report = [];
	for (const d of [4, 9, 19]) {
		await game.eval(`(() => {
			const s = window.__MWG__.currentScene;
			try {
				s.depth = ${d};
				s.deepestDepth = Math.max(s.deepestDepth, ${d});
				s.enterLevel();
			} catch (err) {
				return 'ENTER_ERR: ' + String((err && err.stack) || err);
			}
			return s.depth;
		})()`);
		await new Promise((r) => setTimeout(r, 400));
		report.push(await game.eval(`(() => {
			const s = window.__MWG__.currentScene;
			try {
				const inside = (x, y, r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
				const rooms = Array.isArray(s.level.rooms) ? s.level.rooms : [];
				const items = Array.isArray(s.groundItems) ? s.groundItems : [];
				const e = s.entranceCell;
				const er = e ? rooms.find((r) => inside(e.x, e.y, r)) : null;
				const paint = s.portedPaint || {};
				const authored = Array.isArray(paint.groundItems) ? paint.groundItems
					: (paint.floor && Array.isArray(paint.floor.groundItems) ? paint.floor.groundItems : []);
				const out = {
					depth: ${d}, entrance: e,
					entranceRoom: er ? (er.label || 'nolabel') + '[' + er.left + ',' + er.top + '-' + er.right + ',' + er.bottom + ']' : null,
					rooms: rooms.map((r, i) => i + ':' + (r.label || 'nolabel') + '[' + r.left + ',' + r.top + '-' + r.right + ',' + r.bottom + ']'),
					leaks: [],
				};
				for (const g of items) {
					if (!er || !inside(g.x, g.y, er)) continue;
					const host = rooms.find((r) => inside(g.x, g.y, r));
					out.leaks.push({
						kind: g.kind, x: g.x, y: g.y,
						itemId: g.item ? g.item.id : null,
						src: g.item ? g.item.sourceClass : null,
						chest: g.chest || g.heapType || null,
						hostRoomIdx: rooms.indexOf(host),
						hostRoom: host ? (host.label || 'nolabel') : null,
						hostIsEntranceRoom: host === er,
						authoredInPaint: authored.some((p) => (p.x === g.x && p.y === g.y) || (p.pos === g.y * (s.level.width || 0) + g.x)),
					});
				}
				return out;
			} catch (err) {
				return 'PROBE_ERR: ' + String((err && err.stack) || err);
			}
		})()`));
	}
	console.log(JSON.stringify(report, null, 1));
};
