export default async (game) => {
	await game.startGame(); await new Promise(r => setTimeout(r, 2500));
	console.log(await game.eval(`(() => { const s = window.__MWG__.currentScene;
		s.weaponId = 'weaponReward'; s.weaponSourceClass = 'Sword'; s.weaponTier = 3; s.weaponLevel = 2; s.weaponInstanceId = 'w1'; s.weaponCursed = false; s.syncHeroFromStats();
		s.depth = 3; s.enterLevel(); s.weaponId = 'weaponReward'; s.weaponSourceClass = 'Sword'; s.weaponTier = 3; s.weaponLevel = 2; s.weaponInstanceId = 'w1'; s.weaponCursed = false; s.syncHeroFromStats(); const c = s.level.index(s.hero.x, s.hero.y); s.trapKinds.set(c, 'disarming'); s.spentTrapCells.delete(c);
		const n0 = s.groundItems.length; s.triggerTrapAt(s.hero.x, s.hero.y);
		const dropped = s.groundItems.slice(n0).map(g => ({ kind: g.kind, id: g.item?.id, cls: g.item?.sourceClass, lvl: g.item?.level, seen: g.seen, d: Math.hypot(g.x - s.hero.x, g.y - s.hero.y) }));
		return JSON.stringify({ weapon: s.weaponId, dropped }); })()`));
	console.log('errors', JSON.stringify(game.consoleErrors()));
};
