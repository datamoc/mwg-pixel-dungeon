import { writeFileSync } from 'node:fs';
export default async (game) => {
	const shot = async (n) => writeFileSync('tools/scratch/browser-test/' + n + '.png', await game.screenshot());
	await game.tapText('^r.glages$|^settings$', { timeout: 30000 });
	await new Promise(r => setTimeout(r, 800));
	const xs = [0.405, 0.469, 0.532, 0.596, 0.657];
	for (const [i, x] of xs.entries()) { await game.tap(x, 0.834); await new Promise(r => setTimeout(r, 600)); await shot('settingsTab-' + (i + 1)); }
	console.log('errors', JSON.stringify(game.consoleErrors()));
};
