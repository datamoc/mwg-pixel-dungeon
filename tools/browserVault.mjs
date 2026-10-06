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
	await game.screenshot('tools/scratch/browser-test/vault-after.png');
	assert.deepEqual(game.consoleErrors(), []);
	console.log(`[${game.browser}] vault entry/exit round trip ok on depth ${depth}`);
};
