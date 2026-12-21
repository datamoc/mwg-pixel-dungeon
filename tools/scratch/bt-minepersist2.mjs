export default async (game) => {
	await game.startGame(); await new Promise(r => setTimeout(r, 2500));
	for (const type of [Number(process.env.MQ ?? 1)]) console.log(await game.eval(`(() => { const s = window.__MWG__.currentScene;
		s.depth = 11; s.blacksmithQuestType = ${type}; s.blacksmithQuestStarted = true; s.miningBranchActive = false; s.floorStates.delete(111);
		s.enterLevel(); s.enterMiningBranch();
		const snap = () => s.creatures.filter(c => !c.isHero).map(c => ({ k: c.kind, partner: c.gnollPartnerId ? (s.creatures.find(o => o.id === c.gnollPartnerId)?.kind ?? 'MISSING') : null, rock: c.rockArmor ?? null, tint: c.crystalTint ?? null, cd: c.gnollAbilityCd ?? null, spire: c.spireHp ?? null }));
		s.enterLevel?.call; const a = snap(); s.leaveMiningBranch(); s.enterMiningBranch(); const b = snap();
		return JSON.stringify({ n: s.creatures.length, mining: s.miningBranchActive, qt: s.blacksmithQuestType, type: ${type}, same: JSON.stringify(a) === JSON.stringify(b), a: a.filter(c => c.partner || c.rock).slice(0,4), b: b.filter(c => c.partner || c.rock).slice(0,4) });
	})()`));
	console.log('errors', JSON.stringify(game.consoleErrors()));
};
