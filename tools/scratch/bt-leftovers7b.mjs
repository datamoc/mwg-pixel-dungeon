// R125 unknown-item info via the inventory panel's itemDescription seam
export default async (game) => {
	await game.startGame();
	await game.eval(`await new Promise((r) => setTimeout(r, 2000)); return 1;`);
	const out = await game.eval(`
		scene.bag.add({ id: 'wand', quantity: 1, identified: false, level: 0, instanceId: 'w1', sourceClass: 'wandoffireblast', cursed: false, cursedKnown: true });
		scene.bag.add({ id: 'ring_force', quantity: 1, identified: true, level: 1, instanceId: 'r1' });
		scene.bag.add({ id: 'ring_accuracy', quantity: 1, identified: false, level: 2, instanceId: 'r2', cursedKnown: true });
		scene.bag.add({ id: 'weaponReward', quantity: 1, identified: false, level: 0, tier: 3, sourceClass: 'sword', instanceId: 'x1', cursed: true, cursedKnown: false, affix: 'annoying' });
		scene.inventoryOpen = true; scene.refreshInventoryPanel();
		const found = {};
		for (const holder of [scene.inventoryPanel, scene.inventoryDock]) {
			for (const k of Object.keys(holder)) {
				const v = holder[k];
				if (Array.isArray(v)) for (const e of v) if (e && typeof e === 'object' && 'description' in e && e.description) found[e.instanceId ?? e.id] = e.description;
			}
		}
		return found;`);
	console.log(JSON.stringify(out));
};
