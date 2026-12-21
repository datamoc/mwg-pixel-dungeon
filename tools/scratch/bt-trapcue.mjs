export default async (game) => {
	await game.startGame(); await new Promise(r => setTimeout(r, 2500));
	console.log(await game.eval(`(() => { const s = window.__MWG__.currentScene; const cues = []; const a = s.constructor && null;
		const audio = Object.getPrototypeOf(window).constructor; return 1; })()`));
};
