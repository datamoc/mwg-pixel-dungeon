// Prints the opaque bbox [minX,minY,maxX,maxY] inside the 16x16 cell of each ground kind's frame.
export default async (game) => {
	await game.startGame();
	console.log(JSON.stringify(await game.eval(`(() => { const s = scene, h = s.hero; const out = {};
		const src = s.itemsSheet.get(0).source, c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
		const x = c.getContext('2d'); x.drawImage(src.resource, 0, 0); const d = x.getImageData(0,0,c.width,c.height).data;
		let n = 0;
		for (const kind of ['ironKey','goldenKey','crystalKey','wornKey','potion','stone','ring']) {
			let cell = null; for (let dx=-3; dx<=3 && !cell; dx++) for (let dy=-3; dy<=3 && !cell; dy++) if ((dx||dy) && s.level.passable(h.x+dx,h.y+dy) && !s.groundItemAt(h.x+dx,h.y+dy)) cell = {x:h.x+dx,y:h.y+dy};
			let g; try { g = s.spawnGroundItem(kind, cell.x, cell.y); } catch (e) { out[kind] = 'err'; continue; }
			const f = s.spriteFor.get(g.id).texture.frame; let a=99,b=99,e=-1,k=-1;
			for (let y=0;y<16;y++) for (let xx=0;xx<16;xx++) if (d[((f.y+y)*c.width+f.x+xx)*4+3]>0) { a=Math.min(a,xx); b=Math.min(b,y); e=Math.max(e,xx); k=Math.max(k,y); }
			out[kind] = { frame: [f.x/16, f.y/16], bbox: [a,b,e,k], spritePos: [s.spriteFor.get(g.id).x - cell.x*16, s.spriteFor.get(g.id).y - cell.y*16] };
		}
		return out; })()`)));
};
