export default async (game) => {
	await game.startGame();
	console.log(await game.eval("(()=>{const s=scene; s.bag.add('chalice',1); const c=s.bag.find('chalice'); const n=s.gameWindows?.stack?.length ?? Object.keys(s.gameWindows||{}).join(); s.useChalice(); return JSON.stringify({c, n, magic:s.hero.magicImmune})})()"));
	await game.screenshot('chalice-confirm');
};
