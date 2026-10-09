// Small items (stone, shuriken, keys) must sit centred in their inventory cells. Opens the bag and screenshots it.
export default async (game) => {
	await game.startGame();
	await new Promise(r => setTimeout(r, 2500));
	await game.eval(`(() => { const s = scene; s.bag.add({ id: 'missile_throwingspike', quantity: 3, stackable: true, identified: true }); s.refreshInventoryPanel?.(); return 1; })()`);
	await game.screenshot('tools/scratch/browser-test/inventory-centering.png');
	if (game.consoleErrors().length) throw new Error(game.consoleErrors()[0]);
};
