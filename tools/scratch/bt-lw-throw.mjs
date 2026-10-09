// Live check: Liquid Willpower fires on the hero's thrown flask too (Potion.onThrow's
// Talent.onPotionUsed tail). Run: node tools/browserTest.mjs --script tools/scratch/bt-lw-throw.mjs
export default async (game) => {
	await game.startGame();
	const result = await game.eval(`
		const out = [];
		const setRank = (rank) => { scene.talentRanks = { liquid_willpower: rank }; };
		const heroCell = { x: scene.hero.x, y: scene.hero.y };
		// 1. rank 1, a thrown strength flask (factor 2): shield round(2*HT*0.065).
		setRank(1);
		scene.heroBarrier.clear();
		scene.barrierPartialLoss = 0.5;
		scene.shatterThrownPotion('potionStrength', heroCell);
		out.push({ case: 'strength-rank1', shield: scene.heroBarrier.total, partial: scene.barrierPartialLoss, maxHp: scene.hero.maxHp });
		// 2. rank 0: never shields.
		setRank(0);
		scene.heroBarrier.clear();
		scene.shatterThrownPotion('potionHealing', heroCell);
		out.push({ case: 'rank0', shield: scene.heroBarrier.total });
		// 3. rank 1 keep-larger: an existing 40-point shield is not lowered by a fresh 3.
		setRank(1);
		scene.heroBarrier.add(37);
		scene.shatterThrownPotion('potionStrength', heroCell);
		out.push({ case: 'keep-larger', shield: scene.heroBarrier.total });
		// 4. the effect branch (a shattering gas flask) hooks with factor 1.
		scene.heroBarrier.clear();
		scene.shatterThrownPotion('potionToxicGas', heroCell);
		out.push({ case: 'gas-flask', shield: scene.heroBarrier.total });
		scene.heroBarrier.clear();
		setRank(0);
		return out;
	`);
	console.log(`[${game.browser}] ${JSON.stringify(result)}`);
	const [strength, rank0, keepLarger, gasFlask] = result;
	if (strength.shield !== Math.round(2 * strength.maxHp * 0.065)) throw new Error(`strength-rank1 shield ${strength.shield}, expected round(2*HT*0.065)`);
	if (strength.partial !== 0) throw new Error('Barrier.setShield must reset the fractional decay');
	if (rank0.shield !== 0) throw new Error('rank zero must never shield');
	if (keepLarger.shield < 37) throw new Error('a smaller new shield lowered the current one');
	if (gasFlask.shield !== Math.round(strength.maxHp * 0.065)) throw new Error(`gas flask shield ${gasFlask.shield}, expected round(HT*0.065)`);
	if (game.consoleErrors().length) throw new Error(`console errors: ${game.consoleErrors()[0]}`);
	console.log(`[${game.browser}] Liquid Willpower throw-path livecheck PASS`);
};
