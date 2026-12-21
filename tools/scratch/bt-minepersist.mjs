export default async (game) => {
	await game.startGame(); await new Promise(r => setTimeout(r, 2500));
	console.log(await game.eval(`(() => { const s = window.__MWG__.currentScene;
		s.depth = 11; s.blacksmithQuestType = 1; s.blacksmithQuestStarted = true;
		s.enterLevel(); s.enterMiningBranch();
		const first = { mining: s.miningBranchActive, n: s.creatures.length, kinds: s.creatures.filter(c=>!c.isHero).map(c=>c.kind).slice(0,6) };
		const victim = s.creatures.find(c => !c.isHero && c.hp > 0);
		const before = s.creatures.length; if (victim) { victim.hp = 1; s.kill(victim, 'trap'); }
		const afterKill = s.creatures.length;
		// mutate terrain: carve a wall cell to floor
		let wx=-1, wy=-1; for (let y=1;y<s.level.height-1&&wx<0;y++) for (let x=1;x<s.level.width-1;x++) if (!s.level.passable(x,y)) { wx=x; wy=y; break; }
		const wallBefore = s.level.get(wx,wy); s.level.set(wx, wy, 1);
		s.leaveMiningBranch();
		const mid = { mining: s.miningBranchActive, depth: s.depth };
		s.enterMiningBranch();
		return JSON.stringify({ first, before, afterKill, mid, again: { mining: s.miningBranchActive, n: s.creatures.length, wall: s.level.get(wx,wy), wallBefore } });
	})()`));
	console.log('errors', JSON.stringify(game.consoleErrors()));
};
