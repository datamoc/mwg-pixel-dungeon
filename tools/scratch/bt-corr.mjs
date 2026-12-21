export default async (game) => {
	await game.startGame();
	await new Promise(r=>setTimeout(r,4000));
	console.log(await game.eval("(()=>{const s=scene;const h=s.hero;let spot=null;for(let d=1;d<6&&!spot;d++)for(const [dx,dy] of [[d,0],[-d,0],[0,d],[0,-d]]){if(s.level.passable(h.x+dx,h.y+dy)&&!s.creatureAt(h.x+dx,h.y+dy)){spot={x:h.x+dx,y:h.y+dy};break}}const m=s.spawnMonster('rat',spot);m.hp=1;m.buffs.weakness=5;const xp0=s.progression.exp;const ok=s.fireWandShot('corruption',30,m,1);const out={ok,isAlly:m.isAlly,hp:m.hp,max:m.maxHp,build:m.corruptionBuild,buffs:Object.keys(m.buffs),xpGain:s.progression.exp-xp0};return JSON.stringify(out)})()"));
	console.log('errors', JSON.stringify(game.consoleErrors()));
};
