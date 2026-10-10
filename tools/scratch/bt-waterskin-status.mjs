export default async (game) => {
	await game.startGame();
	await game.eval("scene.waterskin = 1; scene.assignBagItemToFree('waterskin'); scene.refreshToolbarQuickslots?.(); scene.inventoryOpen = true; scene.refreshInventoryPanel?.(); 1");
	await new Promise((r) => setTimeout(r, 600));
	console.log(await game.eval("JSON.stringify(scene.quickslotStates())"));
	await game.screenshot('tools/scratch/browser-test/waterskin-status.png');
	if (game.consoleErrors().length) throw new Error(`console errors: ${game.consoleErrors()[0]}`);
};
