// node tools/browserTest.mjs --script tools/scratch/bt-leftovers7.mjs  (R125: embedded upgrading TalentsPane, unknown-item info paragraphs)
export default async (game) => {
	await game.startGame();
	await game.eval(`await new Promise((r) => setTimeout(r, 2500)); return 1;`);
	await game.eval(`scene.talentPoints[0] = 2; scene.refresh(); scene.showHeroWindow(); return 1;`);
	//Talents tab is the 2nd icon button: tap through the Pixi tree by evaluating the tab selector's button.
	const before = await game.eval(`return { pts: scene.talentPoints[0], ranks: { ...scene.talentRanks } };`);
	console.log('BEFORE', JSON.stringify(before));
	await game.eval(`await new Promise((r) => setTimeout(r, 800)); return 1;`);
	await game.tap(795 / 1568, 222 / 779);
	await game.eval(`await new Promise((r) => setTimeout(r, 1500)); return 1;`);
	await game.screenshot('tools/scratch/browser-test/leftovers7-talents.png');
	await game.tap(692 / 1568, 308 / 779);
	await game.eval(`await new Promise((r) => setTimeout(r, 500)); return 1;`);
	await game.screenshot('tools/scratch/browser-test/leftovers7-talent-info.png');
	console.log('TALENT INFO TOP', await game.eval(`return scene.gameWindows.top?.constructor?.name;`));
	//the Upgrade button sits under the description of the info window
	const texts = await game.eval(`const out=[]; const walk=(n)=>{ if (n.text !== undefined && typeof n.text === 'string') out.push(n.text); (n.children||[]).forEach(walk); }; walk(scene.gameWindows.top); return out;`);
	console.log('INFO TEXTS', JSON.stringify(texts));
	await game.eval(`window.__calls = []; const o = scene.spendTalentPoint.bind(scene); scene.spendTalentPoint = (...a) => { const r = o(...a); window.__calls.push(r); return r; }; return 1;`);
	await game.tapText('am.lioration');
	console.log('CALLS', JSON.stringify(await game.eval(`return window.__calls;`)));
	console.log('AFTER UPGRADE', JSON.stringify(await game.eval(`return { pts: scene.talentPoints[0], ranks: { ...scene.talentRanks } };`)));
	await game.screenshot('tools/scratch/browser-test/leftovers7-after-upgrade.png');
	await game.eval(`scene.gameWindows.top?.close?.(); scene.gameWindows.top?.close?.(); return 1;`);
	//Item info for a carried wand, unidentified ring, cursed-known weapon and an artifact.
	const info = await game.eval(`
		scene.bag.add({ id: 'wand', quantity: 1, identified: false, level: 0, instanceId: 'w1', sourceClass: 'WandOfFireblast', cursed: false, cursedKnown: true });
		scene.bag.add({ id: 'ring_force', quantity: 1, identified: true, level: 1, instanceId: 'r1' });
		scene.bag.add({ id: 'ring_accuracy', quantity: 1, identified: false, level: 2, instanceId: 'r2', cursedKnown: true });
		scene.inventoryOpen = true; scene.refreshInventoryPanel();
		const get = (id, inst) => scene.inventoryPanel['itemInfo']?.(id, inst);
		return Object.keys(scene.inventoryPanel).slice(0, 40);`);
	console.log('PANEL KEYS', JSON.stringify(info));
	if (game.consoleErrors().length) throw new Error(`console errors: ${game.consoleErrors()[0]}`);
};
