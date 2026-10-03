// Live check: Thief.steal() takes a real backpack unit (a Honeypot shatters into a ShatteredPot the thief carries), the pot drops where the thief dies,
// and the Elixir of Honeyed Healing (recipe, drink, thrown at a hostile Bee) works.
export default async (game) => {
	await game.startGame();
	const r = await game.eval(`
		const out = {};
		const hero = scene.hero;
		const near = (n) => [[1,0],[2,0],[1,1],[-1,0],[0,1],[0,-1],[2,1],[-2,0]].map(([dx,dy]) => ({ x: hero.x + dx, y: hero.y + dy })).filter((c) => scene.level.passable(c.x, c.y) && !scene.creatureAt(c.x, c.y)).slice(0, n);
		//1) a thief steals the honeypot - the only unit in the pack it may take
		for (const it of [...scene.bag.items]) if (it.id !== 'honeypot') scene.bag.remove(it.id, it.quantity, it.instanceId);
		scene.bag.add({ id: 'honeypot', quantity: 1, stackable: true, identified: true });
		const [tc] = near(1);
		const thief = scene.spawnMonster('thief', tc);
		scene.thiefSteal(thief);
		const bee = scene.creatures.find((c) => c.kind === 'bee');
		out.steal = { carried: thief.stolenItem?.id ?? null, flag: thief.stolen ?? null, honeypotsLeft: scene.bag.find('honeypot')?.quantity ?? 0, beeHolderIsThief: bee?.potHolderId === thief.id };
		//2) it dies: the pot lies where it fell and the bee guards that cell
		scene.kill(thief, 'melee');
		const potHeap = scene.groundItems.find((g) => g.item?.id === 'shatteredPot');
		out.death = { potOnGround: !!potHeap, atThiefCell: potHeap ? potHeap.x === tc.x && potHeap.y === tc.y : null, beePotPos: bee?.potPos ?? null, beeHolder: bee?.potHolderId ?? null, heroGotItBack: scene.bag.items.some((i) => i.id === 'shatteredPot' || i.id === 'honeypot') };
		//3) a unique item is never taken
		for (const it of [...scene.bag.items]) scene.bag.remove(it.id, it.quantity, it.instanceId);
		scene.bag.add({ id: 'potionStrength', quantity: 1, stackable: true, identified: true });
		const [tc2] = near(1);
		const thief2 = scene.spawnMonster('thief', tc2);
		scene.thiefSteal(thief2);
		out.unique = { stolen: thief2.stolenItem?.id ?? null, stillCarried: scene.bag.find('potionStrength')?.quantity ?? 0 };
		//4) honeyed healing: drink heals and feeds
		scene.bag.add({ id: 'elixirHoneyedHealing', quantity: 2, stackable: true, identified: true });
		hero.hp = 3; scene.hunger = 400;
		scene.applyPotionEffect('elixirHoneyedHealing', { anonymous: true });
		out.drink = { healingLeft: scene.healingLeft, hunger: scene.hunger };
		//5) thrown at a hostile bee: it turns ally and forgets its pot
		const [bc] = near(1);
		const wild = scene.spawnMonster('bee', bc);
		wild.potPos = { x: bc.x, y: bc.y }; wild.hp = 2;
		scene.shatterHoneyedHealing(bc);
		out.throwAtBee = { ally: !!wild.isAlly, potPos: wild.potPos ?? null, hp: wild.hp, maxHp: wild.maxHp };
		return out;
	`);
	console.log(JSON.stringify(r, null, 1));
	if (game.consoleErrors().length) throw new Error(game.consoleErrors()[0]);
};
