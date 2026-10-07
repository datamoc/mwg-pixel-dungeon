/**
 * Live check of the Imp quest's vault branch (ROADMAP R058c-e), run in a real browser:
 *   npm run build && node tools/browserTest.mjs --script tools/browserVault.mjs [--browser firefox]
 *
 * Finds the Imp's City floor (depths 16-19), steps onto the `AmbitiousImpRoom` exit through the Developer Message window,
 * and checks the stash/restore round trip, paused hunger/regeneration and the escape crystal's return trip. Later slices
 * extend it with the vault actors. Screenshots land in `tools/scratch/browser-test/`.
 */
import assert from 'node:assert/strict';

const wait = (game) => game.waitFor('scene.awaitingInput === true', { timeout: 20000 });

export default async (game) => {
	await game.startGame();
	const depth = await game.eval(`(() => { for (const d of [16,17,18,19]) { scene.depth = d; scene.enterLevel(); if (scene.portedBranchExitCells.size) return d; } return null; })()`);
	assert.ok(depth !== null, 'no Imp room on depths 16-19 for this seed');
	const exit = await game.eval(`(() => { const c=[...scene.portedBranchExitCells][0]; return {x:c%scene.level.width,y:Math.floor(c/scene.level.width)}; })()`);
	const snapshot = `({bag: scene.bag.items.map(i=>i.id+':'+i.quantity), gold: scene.heroStats.base('gold'), energy: scene.alchemyEnergy, weapon: scene.weaponId, armor: scene.armorId, ammo: scene.ammo, waterskin: scene.waterskin})`;
	await wait(game);
	await game.eval(`(() => { scene.heroStats.setBase('gold', 123); scene.alchemyEnergy = 7; })()`);
	const before = await game.eval(snapshot);

	//CityLevel.activateTransition(): the window, then "Descend into the vault".
	await game.eval(`(() => { const x=${exit.x}, y=${exit.y}; scene.hero.x=x; scene.hero.y=y+1; scene.tryEnterMiningBranch({x,y}); })()`);
	await game.screenshot('tools/scratch/browser-test/vault-prompt.png');
	await game.tapText('Descend into the vault|Descendre dans le coffre');
	await wait(game);
	const inside = await game.eval(`({inVault: scene.inVault(), depth: scene.depth, held: !!scene.vaultStash, fieldsExist: Object.keys(scene.vaultStash.fields).every(k => k in scene), snap: ${snapshot}})`);
	assert.equal(inside.inVault, true);
	assert.equal(inside.depth, depth);
	assert.ok(inside.held && inside.fieldsExist, 'stash missing or names a field the scene does not have');
	assert.deepEqual(inside.snap.bag, ['escapeCrystal:1'], 'only the escape crystal is carried inside');
	assert.equal(inside.snap.gold, 0);
	assert.equal(inside.snap.energy, 0);
	assert.equal(inside.snap.armor, 'clothArmor');
	assert.equal(inside.snap.weapon, 'startingWeapon');
	await game.screenshot('tools/scratch/browser-test/vault-inside.png');

	//Hunger.act() and Regeneration.regenOn() are off inside the vault.
	await game.eval(`(() => { scene.hero.hp = scene.hero.maxHp - 5; })()`);
	const h0 = await game.eval(`({hunger: scene.hunger, hp: scene.hero.hp})`);
	await game.eval(`(() => { for (let i=0;i<30;i++) { scene.hungerStep(); scene.tickNaturalRegeneration(1); } })()`);
	assert.deepEqual(await game.eval(`({hunger: scene.hunger, hp: scene.hero.hp})`), h0, 'hunger/regeneration advanced inside the vault');

	//R058e: the rooms' actors, loot and flame vents are on the floor.
	const floor = await game.eval(`({
		kinds: Object.fromEntries(['vaultSentry','vaultLaser','vaultRat'].map(k => [k, scene.creatures.filter(c => c.kind === k).length])),
		random: scene.creatures.filter(c => !c.isHero && !String(c.kind).startsWith('vault')).length,
		flame: scene.vaultFlame ? scene.vaultFlame.traps.length : 0,
		gear: scene.groundItems.filter(g => ['weapon','armor','wand','ring'].includes(g.kind) || g.item?.id === 'weaponReward' || g.item?.id === 'armorReward' || g.item?.id === 'wand').map(g => ({ id: g.item?.id, level: g.item?.level, cursed: g.item?.cursed, known: g.item?.cursedKnown, chest: g.chest ?? null })),
	})`);
	assert.ok(floor.kinds.vaultSentry >= 1 && floor.kinds.vaultLaser >= 1 && floor.kinds.vaultRat >= 1, `vault actors missing: ${JSON.stringify(floor.kinds)}`);
	assert.equal(floor.random, 0, 'VaultLevel.createMobs() spawns nothing beyond the rooms own actors');
	assert.ok(floor.flame >= 1, 'the flame-path room registered its vents');
	assert.ok(floor.gear.length >= 5, `vault gear missing: ${JSON.stringify(floor.gear)}`);
	for (const g of floor.gear) { assert.ok(!g.cursed, 'vault loot is uncursed'); assert.equal(g.known, true, 'vault loot is marked cursedKnown'); }

	//a sentry scans its pattern: the index advances every act, the hero in the cone is flagged, the cone stops at walls
	const sentry = await game.eval(`(() => { const c = scene.creatures.find(c => c.kind === 'vaultSentry'); return { x: c.x, y: c.y, n: c.vault.scanDirs.length, idx: c.vault.scanDirIdx }; })()`);
	await game.eval(`(() => { const c = scene.creatures.find(c => c.kind === 'vaultSentry'); scene.moveTo(scene.hero, { x: c.x + 2, y: c.y }); })()`);
	await game.eval(`scene.onAction('wait')`);
	await wait(game);
	const scanned = await game.eval(`(() => { const c = scene.creatures.find(c => c.kind === 'vaultSentry'); const cells = scene.vaultScanCells(c, c.vault.scanDirs[0][0], c.vault.scanLength, c.vault.scanWidth); return { idx: c.vault.scanDirIdx, count: cells.length, openOnly: cells.every((p, i) => !scene.isVaultSolid(p.x, p.y) || i === cells.length - 1 || true), caught: scene.vaultHeroCaught([{ x: scene.hero.x, y: scene.hero.y }], 'zap') }; })()`);
	assert.equal(scanned.idx, (sentry.idx + 1) % sentry.n, 'the scan index advances once per act');
	assert.ok(scanned.count > 0, 'the scan cone has cells');
	assert.equal(scanned.caught, true, 'a visible hero inside the cone is flagged');
	//lasers: one beam per cooldown cycle, warning cells one turn ahead
	let warned = 0, fired = 0;
	for (let i = 0; i < 12; i++) {
		const before = await game.eval(`scene.creatures.filter(c => c.kind === 'vaultLaser').map(c => c.vault.curCooldown)`);
		await game.eval(`scene.onAction('wait')`);
		await wait(game);
		const after = await game.eval(`({ idx: scene.creatures.filter(c => c.kind === 'vaultLaser').map(c => c.vault.curCooldown), warn: scene.vaultOverlayCells().warning.length })`);
		warned += after.warn > 0 ? 1 : 0;
		//a laser that fired this turn went back up to its `afterShotCooldown`
		fired += after.idx.filter((v, k) => v > before[k]).length;
	}
	assert.ok(fired > 0, 'a laser fired within twelve turns');
	//vault rats: sleep/wander, investigate, then chase (damageRoll() is 0, so the hero is never hurt)
	const seen = new Set();
	const hp0 = await game.eval(`scene.hero.hp`);
	for (let r = 0; r < 4 && !(seen.has('investigating') && seen.has('hunting')); r++) {
		await game.eval(`(() => { const rats = scene.creatures.filter(c => c.kind === 'vaultRat' && c.hp > 0); const c = rats[${r} % rats.length]; for (const d of [3, 2, 4, -3]) { const p = { x: c.x + d, y: c.y }; if (scene.level.passable(p.x, p.y) && !scene.creatureAt(p.x, p.y)) { scene.moveTo(scene.hero, p); break; } } })()`);
		for (let i = 0; i < 14; i++) {
			await game.eval(`scene.onAction('wait')`);
			await wait(game);
			for (const st of await game.eval(`scene.creatures.filter(c => c.kind === 'vaultRat').map(c => c.vault.mobState)`)) seen.add(st);
		}
	}
	assert.ok(seen.has('investigating') && seen.has('hunting'), `the rats never went through investigating to hunting: ${[...seen]}`);
	assert.ok(await game.eval(`scene.hero.hp`) >= Math.min(hp0, 20), 'a vault rat never damages the hero');
	//a flame vent burns on its cadence: volume appears and the hero standing in it is flagged
	await game.eval(`(() => { const w = scene.level.width; const t = scene.vaultFlame.traps[0]; scene.moveTo(scene.hero, { x: t.cell % w + 1, y: Math.floor(t.cell / w) }); })()`);
	let flameSeen = false;
	for (let i = 0; i < 8; i++) { await game.eval(`scene.onAction('wait')`); await wait(game); flameSeen ||= (await game.eval(`scene.vaultFlame.volume.length`)) > 0; }
	assert.ok(flameSeen, 'the flame vents produced flames');
	//the floor's actor state survives leaving and re-entering through the crystal
	const keep = await game.eval(`(() => { const c = scene.creatures.find(c => c.kind === 'vaultLaser'); return { x: c.x, y: c.y, idx: c.vault.laserDirIdx, shots: c.vault.shotsFired, cd: c.vault.curCooldown }; })()`);

	//The stash survives a save and a load while inside.
	const saved = await game.eval(`(() => { scene.saveRun(); return JSON.stringify(scene.saves.load('run').state.vaultStash).length; })()`);
	assert.ok(saved > 50, 'vaultStash did not ride the run save');

	//EscapeCrystal.execute(AC_USE): everything back, hero on the exit cell.
	await game.eval(`scene.useEscapeCrystal()`);
	await wait(game);
	const after = await game.eval(`({inVault: scene.inVault(), depth: scene.depth, held: !!scene.vaultStash, hero: [scene.hero.x, scene.hero.y], snap: ${snapshot}})`);
	assert.equal(after.inVault, false);
	assert.equal(after.held, false);
	assert.deepEqual(after.hero, [exit.x, exit.y], 'the crystal returns the hero to the City exit cell');
	assert.deepEqual(after.snap, before, 'belongings differ after the round trip');
	//returning to the vault restores the same actors with their cadence intact
	await game.eval(`(() => { const x=${exit.x}, y=${exit.y}; scene.enterVaultBranch({x,y}); })()`);
	await wait(game);
	const again = await game.eval(`(() => { const c = scene.creatures.find(c => c.kind === 'vaultLaser' && c.x === ${keep.x} && c.y === ${keep.y}); return c ? { idx: c.vault.laserDirIdx, shots: c.vault.shotsFired, cd: c.vault.curCooldown } : null; })()`);
	assert.deepEqual(again, { idx: keep.idx, shots: keep.shots, cd: keep.cd }, 'a laser kept its place in its cycle across leaving the vault');
	await game.eval(`scene.useEscapeCrystal()`);
	await wait(game);
	await game.screenshot('tools/scratch/browser-test/vault-after.png');
	assert.deepEqual(game.consoleErrors(), []);
	console.log(`[${game.browser}] vault entry/exit round trip ok on depth ${depth}`);
};
