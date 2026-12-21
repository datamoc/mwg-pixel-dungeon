export default async (game) => {
	await game.startGame(); await new Promise(r => setTimeout(r, 2500));
	console.log(await game.eval(`(() => { const s = window.__MWG__.currentScene;
		const free = []; for (let dy=-3;dy<=3;dy++) for (let dx=-3;dx<=3;dx++) { const x=s.hero.x+dx,y=s.hero.y+dy; if ((dx||dy) && s.level.inside(x,y) && s.level.passable(x,y) && !s.creatureAt(x,y)) free.push({x,y}); }
		const main = s.spawnMonster('rat', free[0], false), foe = s.spawnMonster('rat', free[1], false), ally = s.spawnMonster('rat', free[2], false);
		ally.isAlly = true; ally.allyKind = 'mirror';
		s.chargedShotTippedArea({x: main.x, y: main.y}, main, 'icecap');
		const chill = { foe: foe.buffs.chill ?? 0, ally: ally.buffs.chill ?? 0, main: main.buffs.chill ?? 0 };
		const beams0 = s.zapBeams.length; foe.hp = 100; foe.maxHp = 100;
		s.applyTippedDartEffect(foe, 'stormvine');
		return JSON.stringify({ chill, beams: s.zapBeams.length - beams0, hit: 100 - foe.hp }); })()`));
	console.log('errors', JSON.stringify(game.consoleErrors()));
};
