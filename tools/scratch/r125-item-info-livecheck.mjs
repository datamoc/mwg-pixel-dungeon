import assert from 'node:assert/strict';

export default async game => {
	await game.startGame();
	await game.waitFor('scene.awaitingInput===true');
	const before = await game.eval('({time:scene.scheduler.now,hp:scene.hero.hp,bag:JSON.stringify(scene.bag.items)})');
	await game.eval(`const h=scene.hero;scene.r125at=[{x:h.x+1,y:h.y},{x:h.x-1,y:h.y},{x:h.x,y:h.y+1},{x:h.x,y:h.y-1}].find(c=>scene.level.passable(c.x,c.y)&&!scene.creatureAt(c.x,c.y));if(!scene.r125at)throw Error('No free cell');const at=scene.r125at;scene.manualPlants.delete(scene.level.index(at.x,at.y));scene.trapKinds.delete(scene.level.index(at.x,at.y));`);
	const inspect = async (kind, item, options = {}) => {
		await game.eval(`scene.gameWindows.closeAll();const at=scene.r125at;scene.groundItems=scene.groundItems.filter(i=>i.x!==at.x||i.y!==at.y);const heap=scene.spawnGroundItem(${JSON.stringify(kind)},at.x,at.y,${JSON.stringify(item)},${JSON.stringify(options.chest)},${JSON.stringify(options.forSale)});if(!heap)throw Error('Drop refused');heap.hidden=${!!options.hidden};if(${!!options.twoEntries}){heap.forSale=false;const extra=scene.spawnGroundItem(${JSON.stringify(kind)},at.x,at.y,${JSON.stringify(item)});if(!extra)throw Error('Extra drop refused');heap.forSale=true;extra.forSale=true;}scene.refresh();scene.beginLookAim();scene.aiming.controller.moveTo(at);scene.confirmAiming();await new Promise(r=>setTimeout(r,250));`);
		return game.eval(`const w=scene.gameWindows.top;const text=w.content.children.filter(c=>typeof c.text==='string');const head=text[0];const sprite=w.content.children.find(c=>c.texture&&typeof c.text!=='string');return {title:head.text,color:Number(head.style.fill),icon:!!sprite,alpha:sprite?.alpha,depth:scene.gameWindows.depth,fits:w.content.children.every(c=>c.y+c.height<=w.contentHeight+.01),width:w.contentWidth,headerRight:head.x+head.width};`);
	};
	let info = await inspect('weapon', { id:'weaponReward',sourceClass:'Longsword',quantity:2,level:3,tier:4,identified:true });
	assert.match(info.title,/\+3 x2$/); assert.equal(info.color,0x44ff44); assert.equal(info.icon,true); assert.equal(info.fits,true); assert.ok(info.headerRight<=info.width+.1);
	await game.screenshot('tools/scratch/browser-test/r125-item-upgraded.png');
	info = await inspect('armor',{id:'armorReward',sourceClass:'PlateArmor',quantity:1,level:-2,tier:5,identified:true});
	assert.match(info.title,/-2$/); assert.equal(info.color,0xff4444); assert.equal(info.fits,true);
	await game.screenshot('tools/scratch/browser-test/r125-item-degraded.png');
	info = await inspect('weapon',{id:'weaponReward',sourceClass:'Longsword',quantity:2,level:7,cursed:true,identified:false});
	assert.match(info.title,/x2$/); assert.doesNotMatch(info.title,/\+7|cursed|maudit/i); assert.equal(info.color,0xffff44);
	info = await inspect('weapon',{id:'weaponReward',sourceClass:'Longsword',quantity:1,level:7,affix:'blazing',identified:false});
	assert.match(info.title,/blazing|ardent/i); assert.doesNotMatch(info.title,/\+7/);
	info = await inspect('weapon',{id:'weaponReward',sourceClass:'Longsword',quantity:1,level:7,affix:'wayward',cursed:true,cursedKnown:false,identified:false});
	assert.doesNotMatch(info.title,/wayward|rebelle|\+7/i);
	info = await inspect('ring',{id:'ring_accuracy',quantity:1,level:0,cursed:true,identified:true});
	assert.doesNotMatch(info.title,/\+0|cursed|maudit/i); assert.equal(info.color,0xffff44);
	info = await inspect('trinket',{id:'trinketRatSkull',quantity:1,level:2,identified:true});
	assert.equal((info.title.match(/\+2/g)??[]).length,1);
	info = await inspect('food',{id:'hourglass',quantity:1,level:2,identified:true});
	assert.match(info.title,/\+4$/);
	info = await inspect('food',{id:'food',quantity:2,identified:true},{forSale:true});
	assert.match(info.title,/100/); assert.match(info.title,/x2/); assert.equal(info.color,0xffff44);
	await game.screenshot('tools/scratch/browser-test/r125-item-sale.png');
	info = await inspect('weapon',{id:'weaponReward',sourceClass:'Longsword',quantity:1,level:2,tier:4,identified:true},{forSale:true});
	assert.match(info.title,/1200/); assert.equal(info.color,0xffff44);
	assert.equal(await game.eval('JSON.stringify(scene.bag.items)'),before.bag,'Look must not change inventory');
	const sale = await game.eval(`scene.gameWindows.closeAll();scene.heroStats.setBase('gold',3000);scene.pickupGroundItemAt(scene.r125at.x,scene.r125at.y,true);const texts=[];function visit(n){if(typeof n.text==='string')texts.push(n.text);for(const c of n.children??[])visit(c);}visit(scene.gameWindows.top);return texts.join(' ');`);
	assert.match(sale,/1200/);
	// Confirm the actual picker row with a real pointer, then check its debit.
	// Picking by the translated buy text keeps the pointer test independent of layout.
	await game.tapText('.*1200.*');
	await game.tapText('^(Confirm|Confirmer)$');
	await game.eval('await new Promise(r=>setTimeout(r,250));');
	assert.equal(await game.eval(`scene.heroStats.base('gold')`),1800);
	info = await inspect('food',{id:'food',quantity:2,identified:true},{forSale:true,twoEntries:true});
	assert.doesNotMatch(info.title,/100/); assert.match(info.title,/x2$/);
	info = await inspect('food',{id:'food',quantity:1,identified:true},{hidden:true});
	assert.equal(info.alpha,1,'Java plain-heap inspection uses the Item icon, not hidden Heap alpha');
	info = await inspect('weapon',{id:'weaponReward',sourceClass:'Longsword',quantity:1,level:3,identified:true},{chest:'crystal',hidden:true});
	assert.doesNotMatch(info.title,/\+3|longsword|épée/i); assert.equal(info.color,0xffff44); assert.equal(info.alpha,.15); assert.equal(info.fits,true);
	await game.screenshot('tools/scratch/browser-test/r125-item-container.png');
	await game.eval('scene.gameWindows.closeAll();');
	assert.deepEqual(await game.eval('({time:scene.scheduler.now,hp:scene.hero.hp})'),{time:before.time,hp:before.hp});
	assert.deepEqual(game.consoleErrors(),[]);
	console.log('R125 item info: stack, level/curse gates, colors, artifact scaling, sale heap size, hidden container, layout and free action passed');
};
