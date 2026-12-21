import assert from 'node:assert/strict';

export default async (game) => {
	await game.startGame();
	await game.waitFor('scene && scene.awaitingInput === true', { timeout: 20000 });
	await game.eval(`
		scene.talentPoints=[3,0,0,0]; scene.talentRanks={}; scene.talentOpen=true; scene.refresh();
		window.__talentAudio=[];
		const play=HTMLMediaElement.prototype.play;
		HTMLMediaElement.prototype.play=function(){window.__talentAudio.push({volume:this.volume,pitch:this.playbackRate});return play.call(this);};
	`);
	const readStars = () => game.eval(`
		const scroll=scene.talentPanel.children.find(c=>c.content);
		const pane=scroll.content.children[0];
		return pane.children.filter(c=>c.texture?.frame.width===7 && c.texture?.frame.x===7)
			.map(c=>({color:c.tint,alpha:c.alpha,x:c.x,y:c.y}));
	`);
	const before=await readStars();
	assert.equal(before.length,5,'tier one shows all five points, including future points');
	assert.deepEqual(before.map(s=>s.color),[0xffffff,0xffffff,0xffffff,0,0]);
	await game.screenshot('tools/scratch/browser-test/r067-stars-before.png');
	await game.eval('await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));');
	const tile=await game.eval(`
		const pane=scene.talentPanel.children.find(c=>c.content).content.children[0];
		const button=pane.children.find(c=>c.cursor==='pointer' && !c.hitArea);
		const b=button.getBounds(),screen=mwg.app.renderer.screen;
		return {x:(b.x+b.width/2)/screen.width,y:(b.y+b.height/2)/screen.height};
	`);
	await game.tap(tile.x,tile.y);
	await game.waitFor('scene.gameWindows.top!==scene.talentWindow');
	await game.eval('await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));');
	await game.screenshot('tools/scratch/browser-test/r067-star-info.png');
	await game.tapText('Am.lioration de Talent|Upgrade Talent');
	await game.waitFor('scene.talentPoints[0]===2',{timeout:3000});
	const burst=await game.eval(`
		const b=scene.effectBursts.find(b=>b.emitter.parent===scene.talentWindow);
		if(!b) throw new Error('UI star burst absent');
		return {count:b.emitter.activeCount,remaining:b.remaining,life:b.emitter.particles[0].life,
			frame:b.emitter.children[0].texture.frame.width,audio:window.__talentAudio};
	`);
	assert.equal(burst.count,12);
	assert.equal(burst.life,1);
	assert.equal(burst.frame,7);
	assert.ok(burst.audio.some(a=>Math.abs(a.pitch-1.2)<0.001 && Math.abs(a.volume-0.7)<0.001),'LEVELUP volume/pitch');
	await game.screenshot('tools/scratch/browser-test/r067-star-upgrade.png');
	const after=await readStars();
	assert.deepEqual(after.map(s=>s.color),[0xffffff,0xffffff,0xbfbfbf,0,0]);
	await game.waitFor('!scene.effectBursts.some(b=>b.emitter.parent===scene.talentWindow)',{timeout:3000});
	await game.screenshot('tools/scratch/browser-test/r067-stars-after.png');
	assert.deepEqual(game.consoleErrors(),[]);
	console.log('R067 PASS: 5 real STAR frames, white/grey/black states, 12-particle upgrade burst, LEVELUP 0.7/1.2, cleanup',JSON.stringify(burst));
};
