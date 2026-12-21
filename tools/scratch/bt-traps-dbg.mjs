export default async (game) => {
	await game.startGame();
	console.log(await game.eval(`(() => { const s = window.__MWG__.currentScene; const c = s.level.index(s.hero.x, s.hero.y); s.trapKinds.set(c,'flashing'); s.spentTrapCells.delete(c); const b=s.hero.hp; s.triggerTrapAt(s.hero.x,s.hero.y); return JSON.stringify({k:s.trapKinds.get(c), b, a:s.hero.hp, buffs:s.hero.buffs, log: (s.logLines||[]).slice(-3)}); })()`));
};
