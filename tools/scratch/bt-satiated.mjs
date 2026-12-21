export default async (game) => {
	await game.startGame(); await new Promise(r => setTimeout(r, 2500));
	console.log(await game.eval(`(() => { const s = window.__MWG__.currentScene;
		s.talentRanks.satiated_spells = 2; s.hunger = 300;
		if (!s.bag.find('food')) s.bag.add({ id: 'food', quantity: 1, stackable: true, identified: true });
		s.eatFood();
		const after = { shield: s.heroBarrier.total, delay: s.heroBarrierDelay, buff: s.hero.buffs['satiatedSpells'] ?? null };
		const trace = []; for (let i = 0; i < 24; i++) { s.spendHeroTurn(1); trace.push(s.heroBarrier.total); }
		return JSON.stringify({ after, trace }); })()`));
	console.log('errors', JSON.stringify(game.consoleErrors()));
};
