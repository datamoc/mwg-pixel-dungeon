// R028-e live check: boot a run, inject the HolyTome (the AGENTS.md private-state
// convention), and drive the quick-cast end to end.
// Usage: node tools/browserTest.mjs --browser firefox --script tools/scratch/r028e-livecheck.mjs
export default async (game) => {
	const results = [];
	const check = (name, ok, detail = '') => {
		results.push(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` - ${detail}` : ''}`);
		if (!ok) process.exitCode = 1;
	};
	// Evaluate an expression with `scene` bound to the current dungeon scene.
	const ev = (expr) => game.eval(`(function(){ const scene = window.__MWG__.currentScene; return (${expr}); })()`);

	await game.startGame();

	// Inject the tome exactly the way the Cleric start does (coreSpawnTiles' own call).
	await ev("(function(){ scene.bag.add({ id: 'holyTome', quantity: 1, identified: true }); const tome = scene.bag.find('holyTome'); tome.charge = 3; tome.level = 0; scene.quickCastSync(); })()");
	const tome0 = await ev("scene.bag.find('holyTome') ? 'present' : 'missing'");
	check('the tome is in the bag', tome0 === 'present', String(tome0));
	const label0 = await ev("scene.quickCastButtonLabel()");
	check('unassigned button shows the assign label', label0 === 'quick-cast...', JSON.stringify(label0));
	const visible0 = await ev("scene.actionBar && scene.actionBar.quickCastButton ? scene.actionBar.quickCastButton.visible : 'no-bar'");
	check('the quick-cast toolbar button is visible', visible0 === true, String(visible0));

	// Assign guiding light (a base spell, no talent or subclass gate), then the label follows.
	const assigned = await ev("(function(){ const tome = scene.bag.find('holyTome'); tome.quickSpell = 'guidingLight'; scene.quickCastSync(); return tome.quickSpell; })()");
	check('assigning the quick spell stores it on the tome', assigned === 'guidingLight', String(assigned));
	const label1 = await ev("scene.quickCastButtonLabel()");
	check('the button label is the spell name', label1 === 'guiding light', JSON.stringify(label1));

	// The same-clears toggle through the scene's own context (Java's setQuickSpell rule).
	const toggle = await ev("(function(){ const flows = scene.holyTomeContext(); flows.setQuickSpell(flows.quickSpell() === 'guidingLight' ? null : 'guidingLight'); return flows.quickSpell(); })()");
	check('the same-clears toggle clears the assignment', toggle === null, String(toggle));

	// Cast through the button path: a targeted assigned spell opens its aim.
	await ev("(function(){ const tome = scene.bag.find('holyTome'); tome.quickSpell = 'guidingLight'; scene.quickCastSync(); })()");
	const aiming = await ev("(function(){ scene.castQuickSpell(); return scene.aiming ? 'aiming' : 'no-aim'; })()");
	check('casting the assigned targeted spell opens its aim', aiming === 'aiming', String(aiming));
	await ev("scene.cancelAiming()");

	// A non-targeted assigned spell casts straight through: holy ward (a base spell).
	await ev("(function(){ const tome = scene.bag.find('holyTome'); tome.quickSpell = 'holyWard'; scene.quickCastSync(); })()");
	const charges0 = await ev("scene.bag.find('holyTome').charge");
	await ev("scene.castQuickSpell()");
	const charges1 = await ev("scene.bag.find('holyTome').charge");
	check('casting holy ward from the button spends a charge', charges1 === charges0 - 1, `${charges0} -> ${charges1}`);

	// Save/load round-trip keeps the assignment.
	await ev("(function(){ const tome = scene.bag.find('holyTome'); tome.quickSpell = 'guidingLight'; })()");
	await ev("scene.saveRun()");
	const loaded = await ev("scene.loadRun(), scene.bag.find('holyTome').quickSpell ?? null");
	check('the assignment survives a save/load round-trip', loaded === 'guidingLight', String(loaded));

	const errors = await game.consoleErrors();
	check('no console errors', errors.length === 0, errors.slice(0, 2).join(' | '));
	await game.screenshot('r028e-quickcast');
	for (const line of results) console.log(line);
};
