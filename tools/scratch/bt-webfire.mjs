export default async (game) => {
	await game.startGame(); await new Promise(r => setTimeout(r, 2500));
	console.log(await game.eval(`(() => { const s = window.__MWG__.currentScene; let x=-1,y=-1;
		for (let j=0;j<s.level.height&&x<0;j++) for (let i=0;i<s.level.width;i++) if (s.level.passable(i,j) && !s.isFireFlammableTerrain(i,j)) { x=i;y=j;break; }
		const before = s.isFireFlammableTerrain(x, y); s.web.seed(x, y, 5); const web = s.isFireFlammableTerrain(x, y);
		s.web.clear(x, y); const cleared = s.isFireFlammableTerrain(x, y); s.furrowedGrass.add(s.level.index(x, y)); const fur = s.isFireFlammableTerrain(x, y);
		return JSON.stringify({x,y,before, web, cleared, fur}); })()`));
};
