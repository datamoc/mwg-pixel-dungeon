// Live browser check for R119's `Belongings.observe()` worn half at the Well of
// Awareness (`observeWornGear`, wired into the awareness branch of `usePortedWellAt`).
// Run: npm run build, then node tools/browserTest.mjs --script tools/scratch/observe-well-livecheck.mjs
// (headless Chrome, fr locale - hence the prets matcher on the ready line).
// A plain drink identifies all worn gear with only the well line; a Shard drink keeps
// gear unidentified with exactly the identify_ready_worn line; no console errors.
export default async (game) => {
	await game.startGame();
	await game.eval('await new Promise((r) => setTimeout(r, 2500)); return 1;');
	const setup = await game.eval(`
		const h = scene.hero;
		scene.bag.add({ id: 'weaponReward', quantity: 1, stackable: false, identified: false, level: 0, instanceId: 'wlive', tier: 1, sourceClass: 'Club' });
		scene.equipWeapon('weaponReward', 'wlive');
		scene.armorId = 'armorReward'; scene.armorInstanceId = 'alive'; scene.armorLevel = 0; scene.armorTier = 1; scene.armorIdentified = false;
		scene.equippedRing = { id: 'ring_accuracy', instanceId: 'rlive', identified: false, level: 0, cursed: false };
		const w = scene.level.width;
		let cell = -1, cx = 0, cy = 0;
		outer: for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
			const x = h.x + dx, y = h.y + dy;
			if (!scene.level.inside(x, y) || !scene.level.passable(x, y) || scene.creatureAt(x, y)) continue;
			cell = y * w + x; cx = x; cy = y; break outer;
		}
		scene.portedPaint.map[cell] = 24;
		scene.portedWellWater.set(cell, 'awareness');
		return { cx, cy, w: scene.weaponIdentified, a: scene.armorIdentified, r: scene.equippedRing.identified };
	`);
	console.log('setup: ' + JSON.stringify(setup));
	if (setup.w !== false || setup.a !== false || setup.r !== false) throw new Error('setup did not leave gear unidentified');
	const plain = await game.eval(`
		const logs = []; const say = scene.say.bind(scene); scene.say = (m, l) => { logs.push(String(m)); say(m, l); };
		scene.usePortedWellAt(${setup.cx}, ${setup.cy});
		return { w: scene.weaponIdentified, a: scene.armorIdentified, r: scene.equippedRing && scene.equippedRing.identified, logs };
	`);
	console.log('plain drink: ' + JSON.stringify(plain));
	if (!(plain.w && plain.a && plain.r)) throw new Error('plain well drink did not identify worn gear');
	if (plain.logs.length !== 1) throw new Error('plain drink was not silent, logs=' + JSON.stringify(plain.logs));
	const shard = await game.eval(`
		scene.bag.add({ id: 'trinketShardOfOblivion', quantity: 1, stackable: false, identified: true, level: 0, instanceId: 'shardlive' });
		scene.weaponIdentified = false; scene.armorIdentified = false; scene.equippedRing.identified = false;
		const cell = ${setup.cy} * scene.level.width + ${setup.cx};
		scene.portedPaint.map[cell] = 24;
		scene.portedWellWater.set(cell, 'awareness');
		const logs = []; const say = scene.say.bind(scene); scene.say = (m, l) => { logs.push(String(m)); say(m, l); };
		scene.usePortedWellAt(${setup.cx}, ${setup.cy});
		return { w: scene.weaponIdentified, a: scene.armorIdentified, r: scene.equippedRing && scene.equippedRing.identified, logs };
	`);
	console.log('shard drink: ' + JSON.stringify(shard));
	if (shard.w || shard.a || shard.r) throw new Error('shard well drink identified gear instead of ready-marking');
	if (shard.logs.filter((m) => /ready|prêts|prets/i.test(m)).length !== 1) throw new Error('no single identify_ready_worn line, logs=' + JSON.stringify(shard.logs));
	await game.screenshot('tools/scratch/browser-test/observe-well.png');
	const errors = game.consoleErrors();
	if (errors.length) throw new Error(errors[0]);
	console.log('observe-well livecheck: PASS');
};
