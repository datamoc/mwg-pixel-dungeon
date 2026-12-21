export default async (game) => {
	await game.startGame();
	await game.eval(`scene.bag.add({ id: 'honeypot', quantity: 1, stackable: true, identified: true }); scene.bag.add({ id: 'shatteredPot', quantity: 1, stackable: true, identified: true, sourceClass: 'ShatteredPot' }); scene.refreshInventoryPanel(); return true;`);
	await game.screenshot('tools/scratch/browser-test/r009-pot-a.png'); await game.screenshot('tools/scratch/browser-test/r009-pot-b.png');
	await game.screenshot('tools/scratch/browser-test/r009-pot.png');
};
