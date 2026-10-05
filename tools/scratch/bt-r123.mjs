// node tools/browserTest.mjs --script tools/scratch/bt-r123.mjs
export default async (game) => {
	await game.startGame();
	const result = await game.eval(`(() => {
		const s = window.__MWG__.currentScene;
		const out = { petrify: null, ripple: false, paralysisUntouched: null, stasisStack: null };
		for (let i = 0; i < 200 && (!out.ripple || out.petrify === null); i++) {
			s.hero.buffs = {};
			s.hero.hp = s.hero.maxHp;
			s.effectBursts.length = 0;
			s.castCursedWandRareEffect(undefined, { x: s.hero.x + 1, y: s.hero.y }, false);
			if (s.hero.buffs.timeStasis !== undefined && out.petrify === null) {
				out.petrify = { ...s.hero.buffs };
				out.paralysisUntouched = s.hero.buffs.paralysis === undefined && s.hero.buffs.invisibility === undefined;
				s.castCursedWandRareEffect; // second petrify stacks below
				s.hero.buffs.timeStasis = 40;
				out.stasisStack = null;
			}
			if (s.effectBursts.some((b) => b.remaining > 0.15 && b.remaining <= 0.2 && b.emitter.visible)) out.ripple = true;
		}
		return out;
	})()`);
	console.log(`[${game.browser}] ${JSON.stringify(result)}`);
	await game.screenshot('r123');
	if (game.consoleErrors().length) throw new Error(`console errors: ${game.consoleErrors()[0]}`);
};
