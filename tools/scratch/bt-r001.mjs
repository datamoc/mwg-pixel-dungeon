// R001: BOSS resists Grim (execute halved) and Scroll of Retribution; Eye resists the disintegration wand
export default async (game) => {
	await game.startGame();
	await game.eval(`await new Promise((r) => setTimeout(r, 2000)); return 1;`);
	const out = await game.eval(`
		const s = scene;
		const spot = () => { for (let r = 2; r < 12; r++) for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) { const x = s.hero.x + dx, y = s.hero.y + dy; if (s.level.inside(x, y) && s.level.passable(x, y) && !s.creatureAt(x, y) && (x !== s.hero.x || y !== s.hero.y)) return { x, y }; } return null; };
		const boss = s.spawnMonster('goo', spot(3), false);
		boss.hp = 20; boss.maxHp = 100; boss.sleeping = false;
		s.weaponAffix = 'grim';
		const bonuses = new Set();
		for (let i = 0; i < 200; i++) bonuses.add(s.grimExecuteBonus(boss, true));
		return { bossFlag: boss.boss === true, bonuses: [...bonuses] };`);
	console.log(JSON.stringify(out));
	if (game.consoleErrors().length) throw new Error(`console errors: ${game.consoleErrors()[0]}`);
};
