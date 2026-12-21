export default async (game) => {
	await game.startGame(); await new Promise(r => setTimeout(r, 2500));
	console.log(await game.eval(`(() => { const s = window.__MWG__.currentScene;
		s.depth = 11; s.blacksmithQuestType = 1; s.blacksmithQuestStarted = true;
		s.enterLevel(); s.enterMiningBranch();
		const victim = s.creatures.find(c => !c.isHero && c.hp > 0); victim.hp = 1; s.kill(victim, 'trap');
		let wx=-1, wy=-1; for (let y=1;y<s.level.height-1&&wx<0;y++) for (let x=1;x<s.level.width-1;x++) if (!s.level.passable(x,y)) { wx=x; wy=y; break; }
		s.level.set(wx, wy, 1);
		const n0 = s.creatures.length;
		s.saveRun(); s.loadRun();
		return JSON.stringify({ n0, mining: s.miningBranchActive, n: s.creatures.length, wall: s.level.get(wx,wy) });
	})()`));
	console.log('errors', JSON.stringify(game.consoleErrors()));
};
