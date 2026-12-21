export default async (game) => {
	await game.startGame();
	console.log(await game.eval(`(() => {
		const s = window.__MWG__.currentScene;
		const c = s.level.index(s.hero.x, s.hero.y);
		s.trapKinds.set(c, 'cursing'); s.spentTrapCells.delete(c);
		const before = { armorGlyph: s.armorGlyph, armorCursed: s.armorCursed, weaponAffix: s.weaponAffix, weaponCursed: s.weaponCursed };
		s.triggerTrapAt(s.hero.x, s.hero.y);
		return JSON.stringify({ before, after: { armorGlyph: s.armorGlyph, armorCursed: s.armorCursed, armorCursedKnown: s.armorCursedKnown, weaponAffix: s.weaponAffix, weaponCursed: s.weaponCursed } });
	})()`));
	if (game.consoleErrors().length) throw new Error('console errors: ' + game.consoleErrors()[0]);
};
