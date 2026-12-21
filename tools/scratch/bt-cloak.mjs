export default async (game) => {
	await game.startGame('rogue').catch(()=>game.startGame());
	await new Promise(r=>setTimeout(r,4000));
	console.log(await game.eval("(()=>{const s=scene; if(!s.bag.find('cloak')) s.bag.add({id:'cloak',quantity:1,stackable:false,identified:true,level:0}); s.useCloak(); return JSON.stringify({t:s.cloakStealthTurnsToCost,inv:s.hero.buffs.invisibility})})()"));
	await new Promise(r=>setTimeout(r,800));
	await game.screenshot('tools/scratch/browser-test/cloak-icon.png');
	console.log('errors', JSON.stringify(game.consoleErrors()));
};
