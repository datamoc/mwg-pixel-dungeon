export default async (game) => {
	await game.startGame(); await new Promise(r => setTimeout(r, 3000));
	await game.eval(`(() => { scene.fov.isVisible = () => true; return 1; })()`);
	const look = async (x, y, name, setup) => {
		await game.eval(`(() => { ${setup || ''}; scene.beginLookAim(); scene.aiming.onConfirm({x:${x},y:${y}}, []); return 1; })()`);
		await new Promise(r => setTimeout(r, 400));
		await game.screenshot(`tools/scratch/browser-test/r125c2-${name}.png`);
		await game.eval(`(() => { scene.gameWindows.closeAll && scene.gameWindows.closeAll(); return 1; })()`).catch(() => {});
	};
	const h = await game.eval('({x:scene.hero.x,y:scene.hero.y})');
	const m = await game.eval(`(() => { const m = scene.creatures.find(c => !c.isHero && c.kind==='rat'); m.hp = 4; m.buffs.burning = 3; m.buffs.poison = 4; return {x:m.x,y:m.y}; })()`);
	await look(m.x, m.y, 'mob');
	const spawn = (dx, item, kind = 'potion', chest) => `scene.spawnGroundItem('${kind}', ${h.x + dx}, ${h.y}, ${JSON.stringify(item)}, ${chest ? `'${chest}'` : 'undefined'})`;
	await look(h.x + 1, h.y, 'potion-unknown', spawn(1, { id: 'potionHealing', quantity: 2 }));
	await look(h.x + 2, h.y, 'weapon-up', spawn(2, { id: 'weaponReward', sourceClass: 'Sword', tier: 3, level: 2, identified: true, quantity: 1 }, 'weapon'));
	await look(h.x + 3, h.y, 'weapon-down', spawn(3, { id: 'weaponReward', sourceClass: 'Sword', tier: 3, level: -1, identified: true, quantity: 1 }, 'weapon'));
	await look(h.x + 4, h.y, 'weapon-unknown', spawn(4, { id: 'weaponReward', sourceClass: 'Sword', tier: 3, level: 1, identified: false, cursedKnown: true, quantity: 1 }, 'weapon'));
	await look(h.x + 5, h.y, 'chest', spawn(5, { id: 'potionHealing', quantity: 1 }, 'potion', 'normal'));
	console.log(JSON.stringify(game.consoleErrors()));
};
