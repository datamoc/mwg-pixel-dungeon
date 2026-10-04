// Live check for ROADMAP R062: the alchemy window's `+` scrap flow (`WndEnergizeItem`, tag
// v3.3.8) - the selector re-opening after every scrap, the pool paying `energyVal() x units`,
// identify-before-log with the run-wide potion class record, and the visit ending once
// nothing scrappable is left (Java would reopen an empty selector).
const read = (game) => game.eval(`(() => {
	const s = window.__MWG__.currentScene;
	return {
		picker: !!s.itemPickerOpen,
		rows: (s.itemPickerEntries ?? []).map((e) => e.id + '#' + (e.instanceId ?? '')),
		energy: s.alchemyEnergy,
		levName: s.itemDisplayName('potionLevitation', false),
		stone: s.bag.items.filter((i) => i.id === 'stoneOfAugmentation').reduce((a, i) => a + i.quantity, 0),
		potions: s.bag.items.filter((i) => i.id === 'potionLevitation').reduce((a, i) => a + i.quantity, 0),
	};
})()`);

export default async (game) => {
	await game.startGame();
	// The floor-transition banner sits on top of everything for the first moments of a run.
	await new Promise((r) => setTimeout(r, 3000));
	// Seed one single-unit stone and a 2-stack of UNIDENTIFIED potions (the hero's own kit
	// is cleared first so "nothing left to scrap" is actually reachable), then open the slot
	// window and press its `+` control (Java's `energyAdd`, hover text "Energize Items").
	await game.eval(`(() => {
		const s = window.__MWG__.currentScene;
		s.alchemyEnergy = 0;
		[...s.bag.items].forEach((i) => s.bag.remove(i.id, i.quantity, i.instanceId));
		s.bag.add({ id: 'potionLevitation', quantity: 2, stackable: true, identified: false });
		s.bag.add({ id: 'stoneOfAugmentation', quantity: 1, stackable: true, identified: true });
		s.refreshInventoryPanel();
		window.__r062 = { unknownName: s.itemDisplayName('potionLevitation', false) };
		s.alchemyFlowContext().openAlchemySlots();
		return true;
	})()`);
	await game.screenshot('tools/scratch/r062-1-window.png');

	await game.tapText('^\\+$');
	const opened = await read(game);
	console.log('after +     :', JSON.stringify(opened));
	await game.screenshot('tools/scratch/r062-2-picker.png');
	if (!opened.picker) throw new Error('the + control did not open the item selector');
	if (!opened.rows.includes('stoneOfAugmentation#') || !opened.rows.includes('potionLevitation#')) {
		throw new Error('selector rows: ' + opened.rows.join(','));
	}

	// Scrap the single-unit stone (quantity 1 skips the one/all choice): the selector must
	// re-open behind it with only the potion left, and the pool must show Java's 5.
	await game.eval(`scene.chooseItemPicker(scene.itemPickerEntries.findIndex((e) => e.id === 'stoneOfAugmentation')); true`);
	const afterStone = await read(game);
	console.log('after stone  :', JSON.stringify(afterStone));
	await game.screenshot('tools/scratch/r062-3-reopened.png');
	if (!afterStone.picker) throw new Error('the selector did NOT re-open after a scrap');
	if (!afterStone.rows.includes('potionLevitation#') || afterStone.rows.includes('stoneOfAugmentation#')) {
		throw new Error('re-opened rows: ' + afterStone.rows.join(','));
	}
	if (afterStone.energy !== 5) throw new Error('stone scrap credited ' + afterStone.energy + ', expected 5');

	// Scrape ONE unit of the potion: the log names the REVEALED item and the potion class
	// becomes known run-wide, so the surviving unit now displays by its real name.
	await game.eval(`scene.chooseItemPicker(scene.itemPickerEntries.findIndex((e) => e.id === 'potionLevitation')); true`);
	const oneAll = await read(game);
	console.log('one/all rows :', JSON.stringify(oneAll.rows));
	await game.eval(`scene.chooseItemPicker(scene.itemPickerEntries.findIndex((e) => (e.instanceId ?? '').endsWith('|one'))); true`);
	const afterOne = await read(game);
	console.log('after one    :', JSON.stringify(afterOne));
	await game.screenshot('tools/scratch/r062-4-identified.png');
	if (!afterOne.picker) throw new Error('the selector did not re-open after the second scrap');
	if (afterOne.potions !== 1) throw new Error('potion units left: ' + afterOne.potions);
	if (afterOne.energy <= 5) throw new Error('the potion scrap credited nothing (energy ' + afterOne.energy + ')');
	const unknownName = await game.eval(`window.__r062.unknownName`);
	if (afterOne.levName === unknownName) throw new Error('potion class still unknown: ' + afterOne.levName);
	console.log('name before/after:', unknownName, '->', afterOne.levName);

	// Scrape the last scrappable unit: nothing is left, so the visit ends instead of
	// re-opening an empty selector.
	await game.eval(`scene.chooseItemPicker(scene.itemPickerEntries.findIndex((e) => e.id === 'potionLevitation')); true`);
	await game.eval(`scene.chooseItemPicker(scene.itemPickerEntries.findIndex((e) => (e.instanceId ?? '').endsWith('|all'))); true`);
	const afterAll = await read(game);
	console.log('after all    :', JSON.stringify(afterAll));
	// Let the panel re-render before the last look (and dump the raw bag contents so a
	// lingering sprite is attributable to a stale render rather than a live item).
	await new Promise((r) => setTimeout(r, 700));
	console.log('bag contents :', await game.eval(`JSON.stringify(window.__MWG__.currentScene.bag.items.map((i) => i.id + 'x' + i.quantity))`));
	await game.screenshot('tools/scratch/r062-5-done.png');
	if (afterAll.picker) throw new Error('the selector re-opened with nothing left to scrap');
	if (afterAll.potions !== 0 || afterAll.stone !== 0) throw new Error('items left in the bag');
	if (afterAll.energy <= afterOne.energy) throw new Error('the final scrap paid nothing');

	if (game.consoleErrors().length) throw new Error(game.consoleErrors().join('\n'));
	console.log('R062 live check OK - re-open, energy, identify and visit end all live');
};
