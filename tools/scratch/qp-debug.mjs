// Diagnose which placement path puts a heap inside the entrance room.
// node tools/browserTest.mjs --script tools/scratch/qp-debug.mjs
export default async (game) => {
	await game.startGame();
	for (let d = 1; d <= 25; d++) {
		await game.eval(`(() => {
			const s = window.__MWG__.currentScene;
			s.depth = ${d};
			s.deepestDepth = Math.max(s.deepestDepth, ${d});
			s.enterLevel();
			return s.depth;
		})()`);
		await new Promise((r) => setTimeout(r, 250));
		const row = await game.eval(`(() => {
			const s = window.__MWG__.currentScene;
			const e = s.entranceCell;
			const paint = s.portedPaint ?? null;
			const inside = (o, r) => o.x >= r.left && o.x <= r.right && o.y >= r.top && o.y <= r.bottom;
			const roomOf = (o) => s.level.rooms.find((r) => inside(o, r));
			const entranceRoom = e ? roomOf(e) : null;
			const authored = new Set((paint?.groundItems ?? []).map((g) => {
				const w = paint.width; return (g.pos % w) + ',' + Math.floor(g.pos / w);
			}));
			const inRoom = s.groundItems
				.filter((g) => entranceRoom && inside(g, entranceRoom))
				.map((g) => ({
					kind: g.kind, x: g.x, y: g.y,
					authored: authored.has(g.x + ',' + g.y),
					onEntrance: !!e && g.x === e.x && g.y === e.y,
				}));
			return {
				depth: s.depth, ported: !!s.portedFloorActive, entrance: e,
				entranceRoom: entranceRoom ?? null,
				queued: paint?.itemsToSpawn ?? null,
				inRoom,
			};
		})()`);
		if (row.inRoom.length) console.log(JSON.stringify(row));
	}
};
