// Controlled pixel proof: node tools/browserTest.mjs --script tools/scratch/bt-earth-visual.mjs
// Both captures blank every text node first, so the orange log copy cannot fake an
// earth tint, and the same rat is reused so no new sprite appears. Control = 750ms
// after zap 1 (the 0.5s burst is long gone); after = 110ms into zap 2 (burst alive).
// Any 0x5A3D00 pixel that appears is spawnEarthBurst.
const BLANK = `(()=>{let root=scene.effectLayer;while(root.parent)root=root.parent;
	const n={v:0};const walk=(o)=>{if(!o)return;
		if(typeof o.text==='string'&&o.text){o.text='';n.v++;}
		if(o.children)for(const c of o.children)walk(c);};
	walk(root);return JSON.stringify(n);})()`;

export default async (game) => {
	await game.startGame();
	await new Promise((r) => setTimeout(r, 4000));
	console.log(`[${game.browser}] zap1 ${await game.eval(`(()=>{const s=scene,h=s.hero;
		for(let d=2;d<6;d++){
			for(const [dx,dy] of [[0,d],[d,0],[0,-d],[-d,0]]){
				const p={x:h.x+dx,y:h.y+dy};
				if(s.level.passable(p.x,p.y)&&!s.creatureAt(p.x,p.y)){
					const m=s.spawnMonster('rat',p);
					m.maxHp=100000; m.hp=100000;
					window.__rat=m;
					return JSON.stringify({ok:s.fireWandShot('livingEarth',60,m,1),fx:s.effectBursts.length,spot:p});}}}
		return 'no-spot';})()`)}`);
	await new Promise((r) => setTimeout(r, 750));
	console.log(`[${game.browser}] blank1 ${await game.eval(BLANK)}`);
	await game.screenshot('tools/scratch/browser-test/earth-ctl.png');
	console.log(`[${game.browser}] zap2 ${await game.eval(`(()=>{const s=scene;
		return JSON.stringify({ok:s.fireWandShot('livingEarth',60,window.__rat,1),fx:s.effectBursts.length});})()`)}`);
	await new Promise((r) => setTimeout(r, 110));
	console.log(`[${game.browser}] blank2 ${await game.eval(BLANK)}`);
	await game.screenshot('tools/scratch/browser-test/earth-cloud.png');
	if (game.consoleErrors().length) throw new Error(`console errors: ${game.consoleErrors()[0]}`);
};
