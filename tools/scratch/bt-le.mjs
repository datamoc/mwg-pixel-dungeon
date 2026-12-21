export default async (game) => {
	await game.startGame();
	await new Promise(r=>setTimeout(r,4000));
	console.log(await game.eval("(()=>{const s=scene;s.livingEarthWandLevel=0;s.livingEarthArmor=9;const h=s.hero;let spot=null;for(let d=1;d<5&&!spot;d++)for(const [dx,dy] of [[d,0],[-d,0],[0,d],[0,-d]]){if(s.level.passable(h.x+dx,h.y+dy)&&!s.creatureAt(h.x+dx,h.y+dy)){spot={x:h.x+dx,y:h.y+dy};break}}s.maybeSummonEarthGuardian(spot);const g=s.creatures.find(c=>c.allyKind==='earthGuardian');return JSON.stringify({spot,g:g&&{x:g.x,y:g.y,hp:g.hp},armor:s.livingEarthArmor})})()"));
	console.log('errors', JSON.stringify(game.consoleErrors()));
};
