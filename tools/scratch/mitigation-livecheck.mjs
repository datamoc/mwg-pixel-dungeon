// Live check: a worn Viscosity glyph defers ceil(damage x (level+1)/(level+6)) of a hero hit through the runtime-dispatched mitigation chain (ROADMAP R122).
export default async (game) => {
	await game.startGame();
	const r = await game.eval(`
		const s = window.__MWG__.currentScene; const h = s.hero;
		h.maxHp = h.hp = 200; h.deferredDamage = 0; s.armorLevel = 0;
		s.armorGlyph = 'viscosity'; s.armorGlyphActive = () => true; s.armorProcMultiplier = () => 1;
		const before = h.hp;
		const landed = s.absorbHeroDamage(60, false, true);
		return { landed, deferred: h.deferredDamage, expectedDeferred: Math.ceil(60 / 6), hpUnchangedByCall: h.hp === before };
	`);
	console.log(JSON.stringify(r));
	if (game.consoleErrors().length) throw new Error(game.consoleErrors()[0]);
};
