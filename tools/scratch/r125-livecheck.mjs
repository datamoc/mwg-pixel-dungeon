import assert from 'node:assert/strict';
export default async game => {
	await game.startGame();
	await game.waitFor('scene.awaitingInput===true');
	const inspect = async expression => {
		await game.eval(`scene.gameWindows.closeAll(); const at=${expression}; scene.beginLookAim(); scene.aiming.controller.moveTo(at); scene.confirmAiming();`);
		await game.eval('await new Promise(r=>setTimeout(r,250));');
		return game.eval(`const texts=[]; function visit(n){if(typeof n.text==='string')texts.push(n.text);for(const c of n.children??[])visit(c);} if(scene.gameWindows.top)visit(scene.gameWindows.top); return {depth:scene.gameWindows.depth,text:texts.join('\\n')};`);
	};
	const before = await game.eval('({time:scene.scheduler.now,hp:scene.hero.hp})');
	const hero = await inspect('scene.hero');
	assert.equal(hero.depth, 1);
	assert.match(hero.text, /20\/20/);
	await game.screenshot('tools/scratch/browser-test/r125-hero.png');
	await game.eval(`
		const h=scene.hero;
		const at=[{x:h.x+1,y:h.y},{x:h.x-1,y:h.y},{x:h.x,y:h.y+1},{x:h.x,y:h.y-1}].find(c=>scene.level.passable(c.x,c.y)&&!scene.creatureAt(c.x,c.y));
		if(!at)throw new Error('No free adjacent cell');
		scene.r125at=at; scene.spawnMonster('rat',at);
		scene.manualPlants.set(scene.level.index(at.x,at.y),'firebloom');
		scene.trapKinds.set(scene.level.index(at.x,at.y),'burning');
		scene.secrets.discover(at.x,at.y);
		scene.spawnGroundItem('food',at.x,at.y,{id:'food',quantity:1,identified:true});
		scene.refresh();
	`);
	const chooser = await inspect('scene.r125at');
	assert.equal(chooser.depth, 1);
	assert.match(chooser.text, /Rat/);
	const labels = await game.eval(`return scene.gameWindows.top.content.children.filter(c=>c.cursor==='pointer').map(b=>{const texts=[];const visit=n=>{if(typeof n.text==='string')texts.push(n.text);for(const c of n.children??[])visit(c);};visit(b);return texts.join(' ');});`);
	assert.equal(labels.length, 4);
	assert.match(labels[0], /^Rat/);
	assert.match(labels[1], /ration/i);
	assert.match(labels[2], /pyroflore|firebloom/i);
	assert.match(labels[3], /piège de feu|burning trap/i);
	assert.equal(await game.eval(`scene.groundItems.filter(i=>i.x===scene.r125at.x&&i.y===scene.r125at.y).every(i=>i.seen)`), true);
	await game.screenshot('tools/scratch/browser-test/r125-chooser.png');
	await game.tapText('^Rat.*$');
	await game.eval('await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));');
	const mobText = await game.eval(`const text=[]; const visit=n=>{if(typeof n.text==='string')text.push(n.text);for(const c of n.children??[])visit(c);};visit(scene.gameWindows.top);return text.join('\\n');`);
	assert.match(mobText, /rat/i);
	await game.screenshot('tools/scratch/browser-test/r125-rat.png');
	for (const index of [1,2,3]) {
		await inspect('scene.r125at');
		const point = await game.eval(`const b=scene.gameWindows.top.content.children.filter(c=>c.cursor==='pointer')[${index}].getBounds();return {x:(b.x+b.width/2)/mwg.app.renderer.screen.width,y:(b.y+b.height/2)/mwg.app.renderer.screen.height};`);
		await game.tap(point.x,point.y);
		await game.eval('await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));');
		assert.equal(await game.eval('scene.gameWindows.depth'),1);
		assert.equal(await game.eval(`scene.gameWindows.top.content.children.filter(c=>c.cursor==='pointer').length`),1,'The chooser must be replaced by the selected info window');
		await game.screenshot('tools/scratch/browser-test/r125-option-'+index+'.png');
	}
	// Force an explored, currently unseen cell to distinguish FOV from memory.
	await game.eval(`scene.r125visible=scene.fov.isVisible.bind(scene.fov);scene.fov.isVisible=()=>false;scene.fov.explored.add(scene.level.index(scene.r125at.x,scene.r125at.y));scene.secrets.conceal(scene.r125at.x,scene.r125at.y,0,3);`);
	const remembered = await inspect('scene.r125at');
	assert.doesNotMatch(remembered.text, /\bRat\b/);
	// Heap and plant remain, while the mob and hidden trap do not.
	const buttons = await game.eval(`return scene.gameWindows.top.content.children.filter(c=>c.cursor==='pointer').length;`);
	assert.equal(buttons, 2);
	await game.screenshot('tools/scratch/browser-test/r125-remembered.png');
	await game.eval(`scene.fov.isVisible=scene.r125visible;scene.gameWindows.closeAll();scene.refresh();`);
	const after = await game.eval('({time:scene.scheduler.now,hp:scene.hero.hp})');
	assert.deepEqual(after, before);
	const restored = await game.eval(`scene.captureActiveFloor();const state=scene.floorStates.get(scene.activeFloorDepth);const seen=state.groundItems.filter(i=>i.x===scene.r125at.x&&i.y===scene.r125at.y);if(!seen.length||!seen.every(i=>i.seen))throw new Error('Heap.seen not saved');scene.restoreFloor(state);return scene.groundItems.filter(i=>i.x===scene.r125at.x&&i.y===scene.r125at.y).every(i=>i.seen);`);
	assert.equal(restored, true);
	await game.eval(`const at=scene.r125at;scene.creatures.find(c=>c.kind==='rat'&&c.x===at.x&&c.y===at.y).hp=0;scene.manualPlants.delete(scene.level.index(at.x,at.y));scene.groundItems=scene.groundItems.filter(i=>i.x!==at.x||i.y!==at.y);scene.secrets.discover(at.x,at.y);`);
	for (const trap of ['toxic','burning','poisonDart','tenguDart','wornDart','grim','explosive','confusionGas','corrosionGas','shockingTrap','stormTrap','alarm','teleportation','summoning','chilling','ooze','flock','warping','gripping','rockfall','pitfall','frost','geyser','gateway','guardian']) {
		await game.eval(`scene.trapKinds.set(scene.level.index(scene.r125at.x,scene.r125at.y),${JSON.stringify(trap)});`);
		const info = await inspect('scene.r125at');
		assert.equal(info.depth, 1, trap);
		assert.doesNotMatch(info.text, /levels\.traps\./, trap);
	}
	await game.screenshot('tools/scratch/browser-test/r125-trap.png');
	await game.eval(`scene.trapKinds.delete(scene.level.index(scene.r125at.x,scene.r125at.y));scene.spawnGroundItem('potionHealing',scene.r125at.x,scene.r125at.y,{id:'potionHealing',quantity:1,identified:false});`);
	const unknown = await inspect('scene.r125at');
	assert.equal(unknown.depth, 1);
	assert.doesNotMatch(unknown.text, /healing|guérison|guerison/i);
	await game.screenshot('tools/scratch/browser-test/r125-unknown.png');
	const fits = await game.eval(`const w=scene.gameWindows.top;return w.content.children.every(c=>c.y+c.height<=w.contentHeight+0.01);`);
	assert.equal(fits, true, 'Info-window content must fit inside its frame');
	for (const [id,kind,sourceClass,pattern] of [
		['armorReward','armor','PlateArmor','plate|plaques'],
		['weaponReward','weapon','Longsword','longsword|épée longue'],
		['wand','wand','WandOfFireblast','fireblast|souffle de feu'],
	]) {
		await game.eval(`scene.groundItems=scene.groundItems.filter(i=>i.x!==scene.r125at.x||i.y!==scene.r125at.y);scene.spawnGroundItem(${JSON.stringify(kind)},scene.r125at.x,scene.r125at.y,{id:${JSON.stringify(id)},sourceClass:${JSON.stringify(sourceClass)},quantity:1,identified:false,level:7,cursed:true});`);
		const gear = await inspect('scene.r125at');
		assert.match(gear.text,new RegExp(pattern,'i'));
		assert.doesNotMatch(gear.text,/\+7|cursed|maudit/i);
		await game.screenshot('tools/scratch/browser-test/r125-'+id+'.png');
	}
	assert.deepEqual(game.consoleErrors(), []);
	console.log('R125: hero, chooser, pointer, seen persistence, FOV/secret gates, free action, 25 trap texts, unknown identity, layout passed');
};
