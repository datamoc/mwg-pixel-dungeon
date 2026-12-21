export default async (game) => {
	await game.startGame();
	console.log(await game.eval(`(() => {
		const s = window.__MWG__.currentScene; const r = {weapon:0, armor:0};
		for (let i=0;i<40;i++){ s.weaponCursed=false; s.weaponAffix=null; s.armorCursed=false; s.armorGlyph=null;
			const c = s.level.index(s.hero.x, s.hero.y); s.trapKinds.set(c,'cursing'); s.spentTrapCells.delete(c);
			s.triggerTrapAt(s.hero.x, s.hero.y); if (s.weaponCursed) r.weapon++; if (s.armorCursed) r.armor++; }
		return JSON.stringify({...r, weaponAffix: s.weaponAffix, id: s.weaponId});
	})()`));
};
