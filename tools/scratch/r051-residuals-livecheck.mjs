// R051 residuals live check: SnipersMark buff icon/save + Huntress Stone of Augmentation picker.
// node tools/browserTest.mjs --script tools/scratch/r051-residuals-livecheck.mjs
let failures = 0;
const check = (say, label, ok, detail) => { say(`${ok ? 'PASS' : 'FAIL'} ${label}${detail === undefined ? '' : ` -> ${JSON.stringify(detail)}`}`); if (!ok) failures++; };
export default async (game) => {
	const say = (m) => console.log(`[${game.browser}] ${m}`);
	await game.startGame();
	await game.waitFor('scene && scene.awaitingInput === true', { timeout: 20000 });
	let o = await game.eval(`(() => {
		scene.heroClass = 'huntress'; if (!scene.bag.find('spiritBow')) scene.bag.add({ id: 'spiritBow', quantity: 1, identified: true }); scene.subclass = () => 'sniper';
		let cell = null;
		for (let r = 2; r <= 8 && !cell; r++) for (let dy = -r; dy <= r && !cell; dy++) for (let dx = -r; dx <= r; dx++) {
			const x = scene.hero.x + dx, y = scene.hero.y + dy;
			if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || !scene.level.passable(x, y) || scene.creatureAt(x, y)) continue;
			cell = { x, y }; break;
		}
		const m = scene.spawnMonster('rat', cell); m.hp = m.maxHp = 500; m.sleeping = true;
		scene.markSniperTarget(m, 0);
		scene.refresh();
		return { entries: scene.heroBuffEntries().filter(e => e.id === 'snipersMark'), info: scene.heroBuffInfo('snipersMark'), mark: scene.sniperMark };
	})()`);
	check(say, 'mark listed as a buff with turns', o.entries.length === 1 && o.entries[0].turns === 4, o.entries);
	check(say, 'WndInfoBuff text has name and turns', o.info && /sniper|tireu/i.test(o.info.name) && /(Turns remaining|Tours restants)[^0-9]*4/.test(o.info.desc), o.info);
	await game.screenshot('tools/scratch/browser-test/r051-mark-icon.png');
	await game.eval(`scene.bag.add({ id: 'stoneOfAugmentation', quantity: 1, stackable: true, identified: true }); null`);
	o = await game.eval(`(() => { scene.useStoneOfAugmentation(); return { picker: scene.itemPickerOpen, entries: scene.itemPickerEntries.map(e => e.id), stone: scene.bag.find('stoneOfAugmentation')?.quantity ?? 0 }; })()`);
	check(say, 'picker opens with bow, weapon, armor and does not spend the stone', o.picker && o.entries[0] === 'spiritBow' && o.entries.length === 3 && o.stone === 1, o);
	await game.screenshot('tools/scratch/browser-test/r051-picker.png');
	o = await game.eval(`(() => { scene.chooseItemPicker(0); return { open: scene.augmentChoiceOpen, target: scene.augmentTarget, stone: scene.bag.find('stoneOfAugmentation')?.quantity ?? 0 }; })()`);
	check(say, 'picking the bow opens the augment list and spends the stone', o.open && o.target === 'bow' && o.stone === 0, o);
	await game.screenshot('tools/scratch/browser-test/r051-augment-bow.png');
	o = await game.eval(`(() => { scene.chooseAugment('damage'); return { bow: scene.bowAugment, weapon: scene.weaponAugment, armor: scene.armorAugment }; })()`);
	check(say, 'augment landed on the bow only', o.bow === 'damage' && !o.weapon && !o.armor, o);
	await game.eval(`scene.bag.add({ id: 'stoneOfAugmentation', quantity: 1, stackable: true, identified: true }); scene.useStoneOfAugmentation(); scene.chooseItemPicker(1); null`);
	o = await game.eval(`(() => { scene.chooseAugment('speed'); return { bow: scene.bowAugment, weapon: scene.weaponAugment }; })()`);
	check(say, 'melee weapon augmented separately', o.bow === 'damage' && o.weapon === 'speed', o);
	await game.eval(`scene.bag.add({ id: 'stoneOfAugmentation', quantity: 1, stackable: true, identified: true }); scene.useStoneOfAugmentation(); scene.chooseItemPicker(2); null`);
	await game.screenshot('tools/scratch/browser-test/r051-augment-armor.png');
	await game.eval(`scene.chooseAugment('evasion'); null`);
	o = await game.eval(`(() => ({ armor: scene.armorAugment, bow: scene.bowAugment, weapon: scene.weaponAugment }))()`);
	check(say, 'armor augment independent', o.armor === 'evasion' && o.bow === 'damage' && o.weapon === 'speed', o);
	const errs = await game.consoleErrors();
	check(say, 'no console errors', errs.length === 0, errs);
	say(`${failures} FAILURE(S)`);
};
