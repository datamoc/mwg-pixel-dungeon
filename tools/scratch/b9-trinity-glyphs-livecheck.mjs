// Live check for BACKLOG B9: Trinity BodyForm now lends the five passive glyphs it could not (Brimstone, Camouflage, Flow, Obfuscation, Swiftness).
export default async (game) => {
	await game.startGame();
	const r = await game.eval(`
		const s = window.__MWG__.currentScene; const out = {};
		s.armorGlyph = null;
		const setForm = (glyph) => { s.trinityForm = 'body'; s.trinityBodyGlyph = glyph; s.trinityTurns = 20; s.syncHeroFromStats(); };
		out.beforeFireImmune = !!s.hero.fireImmune; out.beforeStealth = s.heroStealth();
		setForm('brimstone'); out.brimstoneFireImmune = !!s.hero.fireImmune;
		s.trinityTurns = 0; s.trinityForm = null; s.trinityBodyGlyph = null; s.syncHeroFromStats(); out.afterExpiryFireImmune = !!s.hero.fireImmune;
		setForm('obfuscation'); out.obfuscationStealth = s.heroStealth();
		out.swiftnessCapable = s.trinityBodyGlyphIs('swiftness') === false; setForm('swiftness'); out.swiftnessActive = s.trinityBodyGlyphIs('swiftness');
		setForm('flow'); out.flowActive = s.trinityBodyGlyphIs('flow');
		setForm('camouflage'); out.camouflageActive = s.trinityBodyGlyphIs('camouflage');
		return out;
	`);
	console.log(JSON.stringify(r));
	if (game.consoleErrors().length) throw new Error(game.consoleErrors()[0]);
};
