import assert from 'node:assert/strict';

export default async game => {
	await game.startGame();
	await game.waitFor('scene.awaitingInput===true');
	const before = await game.eval('({time:scene.scheduler.now,hp:scene.hero.hp,bag:JSON.stringify(scene.bag.items),appearances:JSON.stringify(scene.appearances.toJSON())})');
	await game.eval(`const h=scene.hero;scene.r125at=[{x:h.x+1,y:h.y},{x:h.x-1,y:h.y},{x:h.x,y:h.y+1},{x:h.x,y:h.y-1}].find(c=>scene.level.passable(c.x,c.y)&&!scene.creatureAt(c.x,c.y));if(!scene.r125at)throw Error('No free cell');const at=scene.r125at;scene.manualPlants.delete(scene.level.index(at.x,at.y));scene.trapKinds.delete(scene.level.index(at.x,at.y));`);
	async function inspect(kind,item,options={}) {
		return game.eval(`scene.gameWindows.closeAll();const at=scene.r125at;scene.groundItems=scene.groundItems.filter(i=>i.x!==at.x||i.y!==at.y);const heap=scene.spawnGroundItem(${JSON.stringify(kind)},at.x,at.y,${JSON.stringify(item)},${JSON.stringify(options.chest)});if(!heap)throw Error('Drop refused');heap.tomb=${!!options.tomb};scene.refresh();scene.beginLookAim();scene.aiming.controller.moveTo(at);scene.confirmAiming();await new Promise(r=>setTimeout(r,250));const w=scene.gameWindows.top;const icon=w.content.children.find(c=>c.texture&&typeof c.text!=='string');if(!icon)throw Error('No item icon');const f=icon.texture.frame;return {frame:Math.floor(f.y/16)*16+Math.floor(f.x/16),width:f.width,height:f.height,sourceWidth:icon.texture.source.width,sourceHeight:icon.texture.source.height,fits:w.content.children.every(c=>c.y+c.height<=w.contentHeight+.01)};`);
	}
	// Values/crops from ItemSpriteSheet.java v3.3.8, not the old gameplay sheet.
	for(const [kind,id,sourceClass,frame,width,height] of [
		['weapon','weaponReward','Longsword',120,15,15],
		['armor','armorReward','PlateArmor',180,12,12],
		['wand','wand','WandOfFireblast',209,14,14],
		['wand','wand','WandOfFrost',210,14,14],
		['seed','seed','Firebloom$Seed',385,10,10],
		['bomb','doubleBomb',undefined,81,14,13],
		['trinket','trinketRatSkull',undefined,272,16,11],
	]) {
		const info=await inspect(kind,{id,sourceClass,quantity:1,level:7,identified:false});
		assert.deepEqual(info,{frame,width,height,sourceWidth:256,sourceHeight:512,fits:true},id);
		if(['armorReward','wand','seed'].includes(id))await game.screenshot(`tools/scratch/browser-test/r125-art-${sourceClass.replace('$','-')}.png`);
	}
	for(const [chest,tomb,frame,width,height]of [['normal',false,36,16,14],['locked',false,37,16,14],['crystal',false,38,16,14],['skeleton',false,32,14,11],['remains',false,33,14,11],[undefined,true,34,14,15]]) {
		const info=await inspect('food',{id:'food',quantity:1,identified:true},{chest,tomb});
		assert.equal(info.frame,frame);assert.equal(info.width,width);assert.equal(info.height,height);
	}
	await game.screenshot('tools/scratch/browser-test/r125-art-tomb.png');
	for(const [level,frame,height]of [[0,256,6],[1,257,6],[2,258,9],[3,259,14]]) {
		const info=await inspect('food',{id:'sandals',quantity:1,level,identified:true});assert.equal(info.frame,frame);assert.equal(info.width,16);assert.equal(info.height,height);
	}
	await game.screenshot('tools/scratch/browser-test/r125-art-greaves.png');
	for(const [level,frame]of [[0,253],[3,254],[7,255]])assert.equal((await inspect('food',{id:'chalice',quantity:1,level,identified:true})).frame,frame);
	for(const [charge,frame]of [[0,249],[2,250],[5,251],[8,252]])assert.equal((await inspect('food',{id:'horn',quantity:1,charge,identified:true})).frame,frame);
	for(const [level,frame]of [[0,260],[5,261],[10,262]])assert.equal((await inspect('food',{id:'rose',quantity:1,level,identified:true})).frame,frame);
	for(const [kind,id,sourceClass,frame]of [['sandBag','sandBag','SandBag',23],['shatteredPot','shatteredPot','ShatteredPot',54]])assert.equal((await inspect(kind,{id,sourceClass,quantity:1,identified:true})).frame,frame);
	const petal=await inspect('petal',undefined);assert.equal(petal.frame,22);
	for(const [kind,id,exoticId,base,width,height]of [['potion','potionHealing','potionShielding',352,12,14],['scroll','scrollUpgrade','scrollEnchantment',304,15,14]]) {
		const unknown=await inspect(kind,{id,quantity:1,identified:false});
		const known=await inspect(kind,{id,quantity:1,identified:true});assert.deepEqual(known,unknown,'Identification must not change dealt art');
		assert.ok(unknown.frame>=base&&unknown.frame<base+12);assert.equal(unknown.width,width);assert.equal(unknown.height,height);
		const exotic=await inspect(kind,{id:exoticId,quantity:1,identified:false});assert.equal(exotic.frame,unknown.frame+16);
	}
	await game.screenshot('tools/scratch/browser-test/r125-art-exotic-scroll.png');
	await game.eval('scene.gameWindows.closeAll();');
	const after=await game.eval('({time:scene.scheduler.now,hp:scene.hero.hp,bag:JSON.stringify(scene.bag.items),appearances:JSON.stringify(scene.appearances.toJSON())})');
	assert.deepEqual(after,before,'Inspection must not mutate gameplay or re-deal appearances');
	assert.deepEqual(game.consoleErrors(),[]);
	console.log('R125 item art: class/crop gates, 6 containers, sandals/chalice/horn state, identified/dealt/exotic appearance and free non-mutating inspection passed');
};
