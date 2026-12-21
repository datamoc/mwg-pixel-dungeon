import { writeFileSync } from 'node:fs';
export default async (game) => {
	await game.tapText("entrer dans le donjon|enter the dungeon|enter dungeon", { timeout: 30000 });
	await new Promise(r => setTimeout(r, 350));
	writeFileSync('tools/scratch/browser-test/fade-early.png', await game.screenshot());
	await new Promise(r => setTimeout(r, 1500));
	writeFileSync('tools/scratch/browser-test/fade-0.png', await game.screenshot());
	await game.tap(0.077, 0.92);
	await new Promise(r => setTimeout(r, 1200));
	writeFileSync('tools/scratch/browser-test/fade-1.png', await game.screenshot());
	await game.tap(0.5, 0.5);
	await new Promise(r => setTimeout(r, 1200));
	writeFileSync('tools/scratch/browser-test/fade-2.png', await game.screenshot());
	console.log('errors', JSON.stringify(game.consoleErrors()));
};
