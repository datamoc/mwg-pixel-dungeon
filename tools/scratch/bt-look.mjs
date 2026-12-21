export default async (game) => {
	await new Promise(r => setTimeout(r, 3000));
	await game.screenshot('look-title.png');
};
