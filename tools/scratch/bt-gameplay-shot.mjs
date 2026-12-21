// --script: start a Warrior, wait out the "Descente" transition, then save a screenshot of the actual level.
import { writeFileSync } from 'node:fs';
export default async (game) => {
	await game.startGame();
	await new Promise((r) => setTimeout(r, 6000));
	const png = await game.screenshot('gameplay');
	const out = `tools/scratch/browser-test/gameplay-${game.browser}.png`;
	writeFileSync(out, png);
	console.log(`[${game.browser}] saved ${out} (${png.length} bytes)`);
	if (game.consoleErrors().length) throw new Error(`console errors: ${game.consoleErrors()[0]}`);
};
