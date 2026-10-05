// Live check for the "/simplify heroes" pass (berserkRage / heroQuickslots / monkAbilities /
// clericSpellFlows refactors). Run: node tools/browserTest.mjs --script tools/scratch/bt-simplify-heroes.mjs
const fail = (what, got) => {
	throw new Error(`FAIL ${what}: ${JSON.stringify(got)}`);
};
const int = (v) => Number.isInteger(v) && v >= 0;

export default async (game) => {
	await game.startGame();
	await new Promise((r) => setTimeout(r, 300));

	// 1. berserkRage.holdFastDecayFactor - the early-return path (a Warrior has no hold_fast talent).
	const decay = await game.eval("scene['holdFastDecayFactor']()");
	if (decay !== 1) fail('holdFastDecayFactor', decay);

	// 2. heroQuickslots.quickslotContext().itemFrame - the potion/scroll branch and the passthrough.
	const frames = await game.eval(`
		const ctx = scene['quickslotContext']();
		return {
			potion: ctx.itemFrame('potionHealing'),
			scroll: ctx.itemFrame('scrollIdentify'),
			other: ctx.itemFrame('gold'),
		};
	`);
	if (!int(frames.potion) || !int(frames.scroll) || !int(frames.other)) fail('quickslot itemFrame', frames);

	// 3. monkAbilities.monkArmCombinedEnergy - fresh-window arm, then the paired use pays the energy.
	const arm = await game.eval(`
		const s = scene;
		s.monk.energy = 5;
		s.monk.combinedTurns = 0;
		s.monk.combinedMonk = false;
		s.monk.combinedWep = false;
		s['monkArmCombinedEnergy']('combinedMonk', 'combinedWep');
		const fresh = { turns: s.monk.combinedTurns, monk: s.monk.combinedMonk, wep: s.monk.combinedWep };
		s['monkArmCombinedEnergy']('combinedWep', 'combinedMonk');
		return {
			fresh,
			paid: { turns: s.monk.combinedTurns, monk: s.monk.combinedMonk, wep: s.monk.combinedWep, energy: s.monk.energy },
		};
	`);
	if (arm.fresh.turns !== 5 || arm.fresh.monk !== true || arm.fresh.wep !== false) fail('arm fresh window', arm);
	if (arm.paid.turns !== 0 || arm.paid.monk !== false || arm.paid.wep !== false || arm.paid.energy !== 6) fail('arm paired pay', arm);

	// 4. monkAbilities.useMonkAbility - the 'focus' switch case (monkUsable only needs the energy).
	const focus = await game.eval(`
		const s = scene;
		s.monk.energy = 10;
		delete s.hero.buffs['focus'];
		s['useMonkAbility']('focus');
		return { buff: s.hero.buffs['focus'], energy: s.monk.energy };
	`);
	// The buff reads 9999, or 9998 when the spent turn ticked it before the read.
	if (!(focus.buff >= 9998 && focus.buff <= 9999)) fail('focus buff attached', focus);
	if (!(focus.energy > 0 && focus.energy < 10)) fail('focus paid its cost', focus);
	await new Promise((r) => setTimeout(r, 1200)); // let the spent turn resolve

	// 5. clericSpellFlows.applyTargetedSpellHit - boss-disqualify no-op, pierce-armor hit, wake-up.
	const hit = await game.eval(`
		const s = scene;
		const pool = s.creatures.filter((c) => !c.isHero && !c.isAlly && !c.isNPC && c.hp > 0);
		const victim = pool.sort((a, b) => b.hp - a.hp)[0];
		if (!victim) return { skipped: true };
		const before = victim.hp;
		const sleepingBefore = victim.sleeping;
		s['applyTargetedSpellHit'](victim, 3);
		return { kind: victim.kind, before, after: victim.hp, sleepingBefore, sleepingAfter: victim.sleeping };
	`);
	if (hit.skipped) fail('no creature to hit', hit);
	if (hit.after !== hit.before - 3) fail('pierce-armor hit', hit);
	if (hit.sleepingAfter !== false) fail('victim woken', hit);

	// 6. No console errors from any of the above.
	const errs = game.consoleErrors();
	if (errs.length) fail('console errors', errs.slice(0, 3));

	// 7. Let the run-start "Descending" interlevel overlay finish, then capture the settled level.
	await new Promise((r) => setTimeout(r, 4000));
	const sceneTag = await game.eval('scene.constructor.name');
	await game.screenshot('tools/scratch/browser-test/simplify-heroes-ok.png');
	console.log(`[${game.browser}] ok decay=${decay} frames=${JSON.stringify(frames)} arm=${JSON.stringify(arm)} focus=${JSON.stringify(focus)} hit=${JSON.stringify(hit)} scene=${sceneTag}`);
};
