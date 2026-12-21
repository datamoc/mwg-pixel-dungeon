export default async (game) => {
	await game.startGame();
	await new Promise(r=>setTimeout(r,4000)); await game.eval("(()=>{const s=scene; s.bag.add({id:'chalice',quantity:1,stackable:false,identified:true,level:0}); s.useChalice(); return 1})()");
	await new Promise(r=>setTimeout(r,500));
	const hp0 = await game.eval('scene.hero.hp');
	await game.screenshot('tools/scratch/browser-test/chalice-confirm.png');
	console.log('hp before', hp0);
	try { await game.tapText('Oui, je sais'); } catch (e) { console.log('tap failed'); }
	await new Promise(r=>setTimeout(r,500));
	console.log('hp after', await game.eval('scene.hero.hp'), 'level', await game.eval("scene.bag.find('chalice').level"));
	console.log('errors', JSON.stringify(game.consoleErrors()));
};
