import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

/**
 * `src/simulation/clericSpells.ts` - the HolyTome charge cap, cast gates, and
 * `spendCharge` exp/upgrade math. The scene presentation around them (spell
 * picker, aim, buff ticks) has no DOM-free harness and is covered by the
 * type-check plus browser verification instead.
 */
export function verifyClericSpells(require, check) {
	const { tomeChargeCap, tomeCastGate, spendTomeCharge, TOME_SPELL_COST, holyIntuitionCost, SHIELD_OF_LIGHT_COST, satiatedShieldAmount, searingLightBonus, shieldOfLightRange, SHIELD_OF_LIGHT_TURNS, recallTrackerDuration, recallInscriptionCost, sunrayDamage, sunrayBlindDuration, SUNRAY_COST, DIVINE_SENSE_COST, divineSenseRange, BLESS_COST, blessSelfDurations, blessOtherDurations, enlighteningMealCharge, CLEANSE_COST, cleanseImmunityTurns, cleanseShield, JUDGEMENT_COST, judgementDamageBase, DIVINE_INTERVENTION_COST, divineInterventionShield, divineInterventionExtension, flashCost, flashRange, BEAMING_RAY_COST, BEAMING_RAY_BOOST_TURNS, STASIS_COST, stasisCost, stasisDuration, stasisKeepsBuff, beamingRayRange, beamingRayBoostFactor, auraDamageFactor, auraProtectedDamage, auraProcBonus, holyWeaponBonus, holyWardBlock, HOLY_LANCE_COST, holyLanceDamage, PRAYER_COST, prayerExtension, HALLOWED_GROUND_COST, hallowedGroundSide, HALLOWED_GROUND_HEAL, BODY_FORM_COST, MIND_FORM_COST, SPIRIT_FORM_COST, quickSpellToggle } = require('./simulation/clericSpells');
	const { BUFF_DURATION } = require('./simulation/buffs');
	const { setCreatureBarrier, tickCreatureBarrier, absorbCreatureShields } = require('./simulation/allyShields');

	check('the tome cap is min(level+3, 10)', () => {
		assert.equal(tomeChargeCap(0), 3);
		assert.equal(tomeChargeCap(4), 7);
		assert.equal(tomeChargeCap(7), 10);
		assert.equal(tomeChargeCap(10), 10);
	});

	check('AuraOfProtection reduces only active nearby same-alignment damage', () => {
		assert.equal(auraDamageFactor(1), 0.8);
		assert.equal(auraProtectedDamage(10, 1, true, true, true), 8);
		assert.equal(auraProtectedDamage(10, 2, true, true, true), 7);
		assert.equal(auraProtectedDamage(10, 3, true, true, true), 6);
		assert.equal(auraProtectedDamage(10, 3, false, true, true), 10);
		assert.equal(auraProtectedDamage(10, 3, true, false, true), 10);
		assert.equal(auraProtectedDamage(10, 3, true, true, false), 10);
	});

	check('Armor defend-side procs add the aura term near an active aura', () => {
		assert.equal(auraProcBonus(0, true, true, true), 0.25);
		assert.equal(auraProcBonus(1, true, true, true), 0.5);
		assert.equal(auraProcBonus(3, true, true, true), 1.0);
		assert.equal(auraProcBonus(9, true, true, true), 1.0);
		assert.equal(auraProcBonus(3, false, true, true), 0);
		assert.equal(auraProcBonus(3, true, false, true), 0);
		assert.equal(auraProcBonus(3, true, true, false), 0);
	});

	check('tier-1 spell costs are 1/2/1 - HolyWard has no chargeUse override in Java', () => {
		assert.deepEqual([TOME_SPELL_COST.guidingLight, TOME_SPELL_COST.holyWeapon, TOME_SPELL_COST.holyWard], [1, 2, 1]);
	});

	check('cast gates read cursed, then MagicImmune, then charges', () => {
		assert.equal(tomeCastGate(true, true, 0, 1), 'cursed');
		assert.equal(tomeCastGate(false, true, 9, 1), 'warded');
		assert.equal(tomeCastGate(false, false, 1, 2), 'charges');
		assert.equal(tomeCastGate(false, false, 2, 2), 'ok');
	});

	check('a spend borrows whole charges off partialCharge', () => {
		const state = { charge: 3, partialCharge: 0.7, level: 0, exp: 0 };
		spendTomeCharge(state, 1, 1);
		assert.deepEqual([state.charge, state.partialCharge], [2, 0.7]);
	});

	check('exp scales up past the target level and down below it', () => {
		//target is 1+2*level: a level-1 hero with a +0 tome is exactly on target.
		const onTarget = { charge: 3, partialCharge: 0, level: 0, exp: 0 };
		spendTomeCharge(onTarget, 1, 1);
		assert.equal(onTarget.exp, 10);
		const above = { charge: 3, partialCharge: 0, level: 0, exp: 0 };
		spendTomeCharge(above, 1, 2);
		assert.equal(above.exp, Math.round(10 * 1.1));
		const below = { charge: 3, partialCharge: 0, level: 0, exp: 0 };
		spendTomeCharge(below, 1, 0);
		assert.equal(below.exp, Math.round(10 * 0.75));
		//past 6 the target gains an extra level per tome level: 1+2*7+1 = 16,
		//so a level-16 hero is exactly on target for base exp.
		const high = { charge: 9, partialCharge: 0, level: 7, exp: 0 };
		spendTomeCharge(high, 1, 16);
		assert.equal(high.exp, 10);
	});

	check('hitting (level+1)*50 upgrades and subtracts the new level times 50', () => {
		const state = { charge: 3, partialCharge: 0, level: 0, exp: 45 };
		const leveled = spendTomeCharge(state, 1, 1);
		assert.equal(leveled, true);
		assert.deepEqual([state.level, state.exp], [1, 5]);
		assert.equal(tomeChargeCap(state.level), 4);
	});

	check('the cap is 10: a +10 tome banks exp without leveling', () => {
		const state = { charge: 10, partialCharge: 0, level: 10, exp: 0 };
		const leveled = spendTomeCharge(state, 2, 30);
		assert.equal(leveled, false);
		assert.equal(state.level, 10);
		assert.ok(state.exp > 0);
	});

	check('HolyIntuition costs 4-points: 3 at rank 1, 2 at rank 2', () => {
		assert.equal(holyIntuitionCost(1), 3);
		assert.equal(holyIntuitionCost(2), 2);
	});

	check('ShieldOfLight costs the ClericSpell default 1 and prolongs 4 turns', () => {
		assert.equal(SHIELD_OF_LIGHT_COST, 1);
		assert.equal(SHIELD_OF_LIGHT_TURNS, 4);
	});

	check('Satiated converts a cast to a 1+2*points Barrier: 3 at rank 1, 5 at rank 2', () => {
		assert.equal(satiatedShieldAmount(1), 3);
		assert.equal(satiatedShieldAmount(2), 5);
	});

	check('Searing Light adds 1+2*points on an illuminated hit: 3 at rank 1, 5 at rank 2', () => {
		assert.equal(searingLightBonus(1), 3);
		assert.equal(searingLightBonus(2), 5);
	});

	check('Paladin holy halves scale 6/3, anyone else 2/1 (R029)', () => {
		assert.equal(holyWeaponBonus('paladin'), 6);
		assert.equal(holyWeaponBonus(undefined), 2);
		assert.equal(holyWeaponBonus('priest'), 2);
		assert.equal(holyWardBlock('paladin'), 3);
		assert.equal(holyWardBlock(undefined), 1);
		assert.equal(holyWardBlock('priest'), 1);
	});

	check('the run-start weapon names its Java class, cudgel included (R110)', () => {
		const catalog = readFileSync(new URL('../src/items/catalog.ts', import.meta.url), 'utf8');
		assert.match(catalog, /cleric: 'cudgel',/,
			'cleric starts with the Java Cudgel');
		const names = readFileSync(new URL('../src/items/displayName.ts', import.meta.url), 'utf8');
		assert.match(names, /STARTING_WEAPON_CLASS\[scene\.heroClass \?\? ''\]/,
			'startingWeapon resolves its class from the hero class');
		assert.match(names, /startClass === 'cudgel' \? 'port\.name\.cudgel' : WEAPON_NAME_BY_CLASS\[startClass\]/,
			'the cudgel falls back to its own port name key');
	});

	check('tier-4 talent spells cost and scale like Java (R029-b)', () => {
		assert.equal(HOLY_LANCE_COST, 4);
		assert.deepEqual(holyLanceDamage(1), [30, 55]);
		assert.equal(PRAYER_COST, 1);
		assert.equal(prayerExtension(1), 3);
		assert.equal(prayerExtension(3), 5);
		assert.equal(HALLOWED_GROUND_COST, 2);
		assert.equal(hallowedGroundSide(1), 3);
		assert.equal(hallowedGroundSide(3), 7);
		assert.equal(HALLOWED_GROUND_HEAL, 15);
		const flows = readFileSync(new URL('../src/scenes/dungeon/hero/clericSpellFlows.ts', import.meta.url), 'utf8');
		assert.match(flows, /resolveHolyLance[\s\S]*?this\.subclass\(\) !== 'priest'/,
			'holy lance is priest-gated');
		assert.match(flows, /resolvePrayer[\s\S]*?this\.subclass\(\) !== 'priest'/,
			'mnemonic prayer is priest-gated');
	});

	check('wand zaps run the shared priest/searing/sunray tail (R029-b)', () => {
		const aiming = readFileSync(new URL('../src/scenes/dungeon/turnLoopAiming.ts', import.meta.url), 'utf8');
		assert.match(aiming, /talismanArtifactProcPlan\(\{/,
			'fireWandShot plans each victim through the shared proc gates');
		assert.match(aiming, /targetIsAlly: !Char.isFoe\(victim\)/,
			'the zap tail keys the ally gate on alignment like Java');
		assert.match(aiming, /zapPlan\.armSearingLightCooldown/,
			'the zap tail arms the searing cooldown');
		assert.match(aiming, /zapPlan\.sunrayChance > 0 && Random\.int\(20\) < zapPlan\.sunrayChance/,
			'the zap tail rolls the 15/25% sunray blind');
	});

	check('the specialized wand paths run the shared proc tail too (R029-c)', () => {
		const effects = readFileSync(new URL('../src/items/wandEffects.ts', import.meta.url), 'utf8');
		const traps = readFileSync(new URL('../src/scenes/dungeon/environmentFireTraps.ts', import.meta.url), 'utf8');
		const hazards = readFileSync(new URL('../src/scenes/dungeon/actorTurnsHazards.ts', import.meta.url), 'utf8');
		const aiming = readFileSync(new URL('../src/scenes/dungeon/turnLoopAiming.ts', import.meta.url), 'utf8');
		assert.match(aiming, /wandZapProc\(this: DungeonScene, victim: Creature, wandLevel: number, chargesUsed: number\)/,
			'the shared Wand.wandProc seam exists');
		assert.match(effects, /wandProc\?\.\(victim\);/,
			'fireblast procs each affected char ahead of the damage roll');
		assert.match(effects, /wandProc\?\.\(creature\);/,
			'regrowth procs each grassed cell\'s char ahead of the roots');
		assert.match(effects, /context\.wandProc\?\.\(target\);/,
			'transfusion procs its mob target before the heal/damage branches');
		assert.match(traps, /wandProc: \(creature\) => this\.wandZapProc\(creature, level, charges\)/,
			'the regrowth adapter wires the tail');
		assert.match(traps, /wandProc: \(victim\) => this\.wandZapProc\(victim, levelOverride \?\? this\.effectiveZapLevel\(\), chargesPerCast\)/,
			'the fireblast adapter wires the tail');
		assert.match(traps, /wandProc: \(target\) => this\.wandZapProc\(target, level, 1\)/,
			'the transfusion adapter wires the tail');
		assert.match(hazards, /if \(target\.hp > 0\) this\.wandZapProc\(target, ward\.wardWandLevel \?\? 0, 1\)/,
			'the ward zap procs the survivor');
	});

	check('the Trinity imbue spells assign the forms for tome charges (R028-d)', () => {
		const tome = readFileSync(new URL('../src/items/holyTome.ts', import.meta.url), 'utf8');
		const flows = readFileSync(new URL('../src/scenes/dungeon/hero/trinityFormSpells.ts', import.meta.url), 'utf8');
		const dsr = readFileSync(new URL('../src/scenes/dungeon/deathSaveRefresh.ts', import.meta.url), 'utf8');
		const psu = readFileSync(new URL('../src/scenes/dungeon/panelsSingleUse.ts', import.meta.url), 'utf8');
		assert.equal(BODY_FORM_COST, 2, 'BodyForm charges 2');
		assert.equal(MIND_FORM_COST, 3, 'MindForm charges 3');
		assert.equal(SPIRIT_FORM_COST, 4, 'SpiritForm charges 4');
		assert.match(tome, /rows\.push\(\{ spell: 'bodyForm'/, 'the body form row is offered behind its talent');
		assert.match(tome, /rows\.push\(\{ spell: 'mindForm'/, 'the mind form row is offered');
		assert.match(tome, /rows\.push\(\{ spell: 'spiritForm'/, 'the spirit form row is offered');
		assert.match(tome, /ctx\.resolveTrinityFormSpell\('body', instanceId\)/, 'the body row routes to the imbue flow');
		assert.match(flows, /spendTomeForCast\(tome, cost, spell\)/, 'the imbue commit spends tome charges through the shared tail');
		const commit = flows.slice(flows.indexOf('commitTrinityFormImbue(this'), flows.indexOf('applyStoredTrinityBody'));
		assert.ok(!/spendHeroAction|spendHeroTurn/.test(commit), 'the imbue spends no turn, like Java\'s WndItemConfirm');
		assert.match(flows, /this\.trinityStoredBody = `enchant:/, 'the body pick stores the enchant id');
		assert.match(flows, /storeMindFormFlow\(this\.mindFormFlowContext\(0\), catalog/, 'the mind imbue uses the store-only pick');
		assert.match(flows, /this\.trinityStoredSpirit = id/, 'the spirit pick stores the effect id');
		assert.match(flows, /this\.commitTrinityBodyEffect\(id, cost\)/, 'the stored body apply dispatches to the commit flow');
		assert.match(dsr, /trinityStoredBody: this\.trinityStoredBody/, 'the stored body effect is saved');
		assert.match(psu, /this\.trinityStoredBody = s\.trinityStoredBody \?\? null/, 'the stored body effect is loaded');
	});

	check('shield of light illuminates and tracks the powered ally for 3 turns (R029-b)', () => {
		const quickslot = readFileSync(new URL('../src/scenes/dungeon/hero/inventoryQuickslot.ts', import.meta.url), 'utf8');
		assert.match(quickslot, /resolveShieldOfLight[\s\S]*?if \(this\.subclass\(\) === 'priest'\)/,
			'the priest branch runs on a priest cast');
		assert.match(quickslot, /addBuff\(shieldAlly, 'shieldOfLight', SHIELD_OF_LIGHT_TURNS - 1\)/,
			'the powered ally tracks for one turn less');
		const combat = readFileSync(new URL('../src/scenes/dungeon/attackSeams.ts', import.meta.url), 'utf8');
		assert.match(combat, /defender\.buffs\['shieldOfLight'\] !== undefined && defender\.shieldOfLightTarget === attacker\.id/,
			'the tracked-enemy cut also runs on the ally side');
	});

	check('imbued gear reads through the real ench_name/glyph_name keys (R029)', () => {
		const names = readFileSync(new URL('../src/items/displayName.ts', import.meta.url), 'utf8');
		assert.match(names, /t\('actors\.hero\.spells\.holyweapon\.ench_name', \{ '0': base \}\)/,
			'wielded imbued weapon uses ench_name');
		assert.match(names, /t\('actors\.hero\.spells\.holyward\.glyph_name', \{ '0': base \}\)/,
			'worn imbued armor uses glyph_name');
	});

	check('ShieldOfLight blocks NormalIntRange(1+points, 2+2points): 2-4 at rank 1, 3-6 at rank 2', () => {
		assert.deepEqual(shieldOfLightRange(1), [2, 4]);
		assert.deepEqual(shieldOfLightRange(2), [3, 6]);
	});

	check('the recall tracker runs 10 turns at rank 1, 300 at rank 2', () => {
		assert.equal(recallTrackerDuration(1), 10);
		assert.equal(recallTrackerDuration(2), 300);
	});

	check('recall prices the tracked class: exotic 8/4, transmutation 6, scrolls 3, aug/ench stones 4, stones 2, untracked 0', () => {
		assert.equal(recallInscriptionCost(undefined), 0);
		assert.equal(recallInscriptionCost('ScrollOfMetamorphosis'), 8);
		assert.equal(recallInscriptionCost('ScrollOfEnchantment'), 8);
		assert.equal(recallInscriptionCost('ScrollOfTransmutation'), 6);
		assert.equal(recallInscriptionCost('ScrollOfIdentify'), 3);
		assert.equal(recallInscriptionCost('ScrollOfTerror'), 3);
		assert.equal(recallInscriptionCost('StoneOfAugmentation'), 4);
		assert.equal(recallInscriptionCost('StoneOfEnchantment'), 4);
		assert.equal(recallInscriptionCost('StoneOfFlock'), 2);
		assert.equal(recallInscriptionCost('StoneOfBlink'), 2);
	});

	check('sunray deals flat 8/12 to undead or demonic foes, heroDamageIntRange 4-8/6-12 otherwise', () => {
		assert.deepEqual(sunrayDamage(1, true), { flat: 8 });
		assert.deepEqual(sunrayDamage(2, true), { flat: 12 });
		assert.deepEqual(sunrayDamage(1, false), { min: 4, max: 8 });
		assert.deepEqual(sunrayDamage(2, false), { min: 6, max: 12 });
	});

	check('sunray blinds 2+2*points: 4 at rank 1, 6 at rank 2', () => {
		assert.equal(sunrayBlindDuration(1), 4);
		assert.equal(sunrayBlindDuration(2), 6);
	});

	check('Sunray and Bless cost the ClericSpell default 1; DivineSense costs 2 for a 50-turn tracker', () => {
		assert.equal(SUNRAY_COST, 1);
		assert.equal(BLESS_COST, 1);
		assert.equal(DIVINE_SENSE_COST, 2);
		assert.equal(BUFF_DURATION['divineSense'], 50);
	});

	check('divine sense reaches 4+4*points: 8 at rank 1, 12 at rank 2', () => {
		assert.equal(divineSenseRange(1), 8);
		assert.equal(divineSenseRange(2), 12);
	});

	check('spell/cooldown durations are single-sourced in authored buff data', () => {
		assert.equal(BUFF_DURATION['guidingPriestCooldown'], 50);
		assert.equal(BUFF_DURATION['lanceCooldown'], 30);
		assert.equal(BUFF_DURATION['auraProtection'], 20);
		assert.equal(BUFF_DURATION['holyWeapon'], 50);
		assert.equal(BUFF_DURATION['holyWard'], 50);
	});

	check('bless grants 2+4*points Bless and 5+5*points shield on the hero: 6/10 at rank 1, 10/15 at rank 2', () => {
		assert.deepEqual(blessSelfDurations(1), { bless: 6, shield: 10 });
		assert.deepEqual(blessSelfDurations(2), { bless: 10, shield: 15 });
	});

	check('bless grants 5+5*points Bless and healing on others: 10/10 at rank 1, 15/15 at rank 2', () => {
		assert.deepEqual(blessOtherDurations(1), { bless: 10, heal: 10 });
		assert.deepEqual(blessOtherDurations(2), { bless: 15, heal: 15 });
	});

	check('enlightening meal grants (1+points)/3 of a charge: 2/3 at rank 1, 1 at rank 2', () => {
		assert.equal(enlighteningMealCharge(1), 2 / 3);
		assert.equal(enlighteningMealCharge(2), 1);
	});

	check('Cleanse costs 2 charges, grants 0/2/4 immunity above rank 1 and 10/20/30 shielding', () => {
		assert.equal(CLEANSE_COST, 2);
		assert.equal(cleanseImmunityTurns(1), 0);
		assert.equal(cleanseImmunityTurns(2), 2);
		assert.equal(cleanseImmunityTurns(3), 4);
		assert.equal(cleanseShield(1), 10);
		assert.equal(cleanseShield(2), 20);
		assert.equal(cleanseShield(3), 30);
	});

	check('Judgement costs 3 and adds round(base*prior casts/3) to its rank-scaled base', () => {
		assert.equal(JUDGEMENT_COST, 3);
		assert.equal(judgementDamageBase(1, 0), 10);
		assert.equal(judgementDamageBase(2, 3), 30);
		assert.equal(judgementDamageBase(4, 1), 33);
	});

	check('Flash costs 2 plus prior Flash casts and reaches 2+rank cells', () => {
		assert.equal(flashCost(0), 2);
		assert.equal(flashCost(3), 5);
		assert.equal(flashRange(1), 3);
		assert.equal(flashRange(4), 6);
	});

	check('DivineIntervention costs 5, shields 100+50*rank and extends the form by 2+rank', () => {
		assert.equal(DIVINE_INTERVENTION_COST, 5);
		assert.equal(divineInterventionShield(1), 150);
		assert.equal(divineInterventionShield(4), 300);
		assert.equal(divineInterventionExtension(1), 3);
		assert.equal(divineInterventionExtension(4), 6);
	});

	check('DivineIntervention resolves its shields and extension before spending the turn, once per form', () => {
		const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
		const flows = read('../src/scenes/dungeon/hero/clericSpellFlows.ts');
		const body = flows.slice(flows.indexOf('resolveDivineIntervention(this'), flows.indexOf('resolveJudgement(this'));
		const order = ['ally.divineShield = Math.max', 'spendTomeForCast(tome, DIVINE_INTERVENTION_COST', 'this.ascendedBarrier.add(shield', 'this.ascendedDivineCast = true', 'this.ascendedTurns += divineInterventionExtension', 'this.spendHeroTurn(1)'];
		let at = -1;
		for (const step of order) {
			const next = body.indexOf(step);
			assert.ok(next > at, `${step} out of Java's onCast order`);
			at = next;
		}
		assert.match(body, /allyKind === 'sheep' \|\| ally\.allyKind === 'lotus'/);
		const ability = read('../src/scenes/dungeon/hero/armorAbilityUse.ts');
		const activate = ability.slice(ability.indexOf('activateAscendedForm(this'));
		assert.match(activate, /if \(this\.ascendedTurns <= 0\) \{[^}]*this\.ascendedDivineCast = false;/, 'a mid-form recast must keep the history/flag (AscendBuff.reset())');
		const turn = read('../src/scenes/dungeon/turnLoopAiming.ts');
		assert.match(turn, /this\.ascendedDivineCast = false;\s*for \(const creature of this\.creatures\) delete creature\.divineShield;/);
	});

	check('Judgement damage passes through Doom scaling like Java Char.damage()', () => {
		const flows = readFileSync(new URL('../src/scenes/dungeon/hero/clericSpellFlows.ts', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
		const body = flows.slice(flows.indexOf('resolveJudgement(this'), flows.indexOf('resolveFlash(this'));
		assert.match(body, /const rawDamage = Random\.normalRange\(base, base \* 2\);/);
		assert.match(body, /this\.applyCharacterDamage\(victim, rawDamage, \{ pierceArmor: true/);
	});
	check('BeamingRay costs 1, ranges 4xrank, boosts 1.3+0.05xrank for 10 turns', () => {
		assert.equal(BEAMING_RAY_COST, 1);
		assert.equal(beamingRayRange(1), 4);
		assert.equal(beamingRayRange(4), 16);
		assert.equal(beamingRayBoostFactor(1), 1.35);
		assert.equal(beamingRayBoostFactor(4), 1.5);
		assert.equal(BEAMING_RAY_BOOST_TURNS, 10);
		assert.equal(BUFF_DURATION['beamingRayBoost'], 10);
	});

	check('Stasis (Stasis.java): 2 charges to start, free early-end recast, 30+30xrank turns, only POSITIVE/revivePersists buffs survive', () => {
		assert.equal(STASIS_COST, 2);
		assert.equal(stasisCost(false), 2);
		assert.equal(stasisCost(true), 0);
		assert.deepEqual([1, 2, 3, 4].map(stasisDuration), [60, 90, 120, 150]);
		for (const kept of ['powerOfMany', 'lifeLink', 'lifeLinkSpellBuff', 'beamingRayBoost', 'holyWard', 'haste']) assert.equal(stasisKeepsBuff(kept), true, kept);
		for (const dropped of ['burning', 'poison', 'paralysis', 'charm', 'cripple', 'doom', 'stasisBuff']) assert.equal(stasisKeepsBuff(dropped), false, dropped);
		assert.equal(BUFF_DURATION['stasisBuff'], 60);
	});

	check('Stasis parks the powered ally (buff filter, LifeLink detach) and reappears it beside the hero; LifeLink/BeamingRay take the stored ally', () => {
		const stasis = readFileSync(new URL('../src/scenes/dungeon/hero/stasis.ts', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
		assert.match(stasis, /if \(!stasisKeepsBuff\(id\)\) delete ally\.buffs\[id\];/);
		assert.match(stasis, /delete this\.hero\.buffs\['lifeLink'\];/);
		assert.match(stasis, /parked\.buffs\['lifeLink'\]/);
		const flows = readFileSync(new URL('../src/scenes/dungeon/hero/clericSpellFlows.ts', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
		assert.match(flows.slice(flows.indexOf('resolveLifeLink(this'), flows.indexOf('resolveBeamingRay(this')), /const ally = powered \?\? this\.stasisAllyOf\(\);/);
		assert.match(flows.slice(flows.indexOf('resolveBeamingRay(this'), flows.indexOf('resolveRadiance(this')), /this\.releaseStasisAlly\(landing\);/);
	});

	check('BeamingRay teleports the powered ally onto its mark and boosts it', () => {
		const flows = readFileSync(new URL('../src/scenes/dungeon/hero/clericSpellFlows.ts', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
		const body = flows.slice(flows.indexOf('resolveBeamingRay(this'), flows.indexOf('resolveRadiance(this'));
		assert.match(body, /const ally = this\.poweredAlly\(\) \?\? stored;/);
		assert.match(body, /tomeCastGate\(tome\.cursed === true,[\s\S]*?BEAMING_RAY_COST\) !== 'ok'/);
		assert.match(body, /actors\.hero\.spells\.beamingray\.no_space/);
		assert.match(body, /actors\.hero\.spells\.beamingray\.out_of_range/);
		assert.match(body, /zapBeam[^;]*0xffff44/);
		assert.match(body, /let landing: Step \| undefined = this\.level\.passable\(cell\.x, cell\.y\)/);
		assert.match(body, /if \(d > bestDist\) \{ bestDist = d; best = c; \}/);
		assert.match(body, /addBuff\(chTarget, 'illuminated'\);[\s\S]*?if \(!chTarget\)/);
		assert.match(body, /ally\.beamingRayTarget = chTarget\.id;/);
		assert.match(body, /addBuff\(ally, 'beamingRayBoost', BEAMING_RAY_BOOST_TURNS\);/);
		assert.match(body, /this\.spendTomeForCast\(tome, BEAMING_RAY_COST, 'beamingRay'\);/);
		const tome = readFileSync(new URL('../src/items/holyTome.ts', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
		assert.match(tome, /talentRank\('beaming_ray'\) > 0\) rows\.push\(\{ spell: 'beamingRay'/);
		assert.match(tome, /if \(spell === 'beamingRay'\) return BEAMING_RAY_COST;/);
		assert.match(tome, /spell === 'beamingRay' \? 'beamingray'/);
	});
	check('the creature Barrier keeps the higher pool and resets decay on a set (R029)', () => {
		const fresh = {};
		setCreatureBarrier(fresh, 5);
		assert.equal(fresh.powerOfManyBarrier, 5);
		assert.equal(fresh.powerOfManyBarrierPartial, 0);
		setCreatureBarrier(fresh, 3);
		assert.equal(fresh.powerOfManyBarrier, 5);
		fresh.powerOfManyBarrierPartial = 0.7;
		setCreatureBarrier(fresh, 5);
		assert.equal(fresh.powerOfManyBarrierPartial, 0);
		fresh.powerOfManyBarrierPartial = 0.7;
		setCreatureBarrier(fresh, 8);
		assert.equal(fresh.powerOfManyBarrier, 8);
		assert.equal(fresh.powerOfManyBarrierPartial, 0);
		setCreatureBarrier(fresh, 0);
		setCreatureBarrier(fresh, -2);
	});

	check('ally Barrier decays min(1, shielding/20) per actor turn (R029)', () => {
		const small = { powerOfManyBarrier: 10, powerOfManyBarrierPartial: 0 };
		tickCreatureBarrier(small);
		assert.deepEqual(small, { powerOfManyBarrier: 10, powerOfManyBarrierPartial: 0.5 });
		tickCreatureBarrier(small);
		assert.deepEqual(small, { powerOfManyBarrier: 9, powerOfManyBarrierPartial: 0 });
		const big = { powerOfManyBarrier: 40, powerOfManyBarrierPartial: 0 };
		tickCreatureBarrier(big);
		assert.deepEqual(big, { powerOfManyBarrier: 39, powerOfManyBarrierPartial: 0 });
	});

	check('creature shields absorb block, divine, the boss pools, then the Barrier, then BruteRage (R001/R029)', () => {
		const holder = { divineShield: 4, powerOfManyBarrier: 6, powerOfManyBarrierPartial: 0.5 };
		const left = absorbCreatureShields(holder, 7, true);
		assert.equal(left, 0);
		assert.equal(holder.divineShield, undefined);
		assert.equal(holder.powerOfManyBarrier, 3);
		const noDivine = { divineShield: 4, powerOfManyBarrier: 6 };
		assert.equal(absorbCreatureShields(noDivine, 7, false), 1);
		assert.equal(noDivine.divineShield, 4);
		assert.equal(noDivine.powerOfManyBarrier, undefined);
		const king = { kind: 'king', kingShield: 5, powerOfManyBarrier: 6 };
		assert.equal(absorbCreatureShields(king, 10, false), 0);
		assert.equal(king.kingShield, 0);
		assert.equal(king.powerOfManyBarrier, 1);
	});
	check('Satiated shares its Barrier through the LifeLinkSpellBuff ally (R029, merged design)', () => {
		const resolution = readFileSync(new URL('../src/scenes/dungeon/combatResolution.ts', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
		const satiated = resolution.slice(resolution.indexOf('consumeSatiatedSpells(this'), resolution.indexOf('mobOnHit(this: DungeonScene'));
		assert.match(satiated, /const linked = this\.lifeLinkedAlly\(\);/);
		assert.match(satiated, /if \(linked !== undefined\) this\.setBarrierOn\(linked, amount\);/);
	});
	check('the quick-cast assignment toggle is Java\'s re-assign-same-clears rule (R028-e)', () => {
		// `HolyTome.setQuickSpell` (tag `v3.3.8`): assigning the assigned spell clears
		// the slot. The rule is a pure clericSpells function so both the standalone run
		// and verifySimulation\'s temp tree exercise it; the flow delegates to it.
		assert.equal(quickSpellToggle('sunray', 'sunray'), null, 're-assigning the current spell clears the assignment');
		assert.equal(quickSpellToggle(null, 'sunray'), 'sunray', 'a fresh assignment sticks');
		assert.equal(quickSpellToggle('sunray', 'bless'), 'bless', 'a different spell switches the assignment');
		const tome = readFileSync(new URL('../src/items/holyTome.ts', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
		assert.match(tome, /ctx\.setQuickSpell\(quickSpellToggle\(current, spell\)\)/, 'the assignment flow delegates to the pure toggle');
	}),

	check('the quick-cast button, dispatch and persistence are wired (R028-e)', () => {
		const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
		const tome = read('../src/items/holyTome.ts');
		const flows = read('../src/scenes/dungeon/hero/clericSpellFlows.ts');
		const bar = read('../src/ui/toolbar.ts');
		const save = read('../src/scenes/dungeon/deathSaveRefresh.ts');
		const load = read('../src/scenes/dungeon/panelsSingleUse.ts');
		assert.match(flows, /castQuickSpell\(this: DungeonScene\)/, 'the quick-cast scene flow exists');
		assert.match(flows, /castPickedSpell\(this\.holyTomeContext\(\), quick/, 'doAction casts the assigned spell through the shared routing');
		assert.match(flows, /assignQuickSpellFlow\(this\.holyTomeContext\(\)\)/, 'an unassigned button opens the assignment picker');
		assert.match(bar, /onAction\('quickCast'\)/, 'the toolbar button dispatches the quickCast action');
		assert.match(bar, /setQuickCast\(label: string \| null\)/, 'the button has its sync setter');
		assert.match(save, /tomeQuickSpell: \(item as typeof item & \{ quickSpell\?: string \| null \}\)\.quickSpell \?\? null/, 'the assignment is saved');
		assert.match(load, /tome\.quickSpell = source\.tomeQuickSpell/, 'the assignment is loaded');
		assert.match(tome, /quickSpellToggle\(current, spell\)/, 'the pure flow carries the same-clears toggle');
	}),

	check('Judgement illuminates its victims for a Priest (R028-e)', () => {
		const flows = readFileSync(new URL('../src/scenes/dungeon/hero/clericSpellFlows.ts', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
		const judgement = flows.slice(flows.indexOf('resolveJudgement(this'), flows.indexOf('resolveFlash(this'));
		assert.match(judgement, /if \(this\.subclass\(\) === 'priest'\) addBuff\(victim, 'illuminated'\);/,
			'the Priest branch adds the plain Illuminated mark');
	}),

	check('a non-hero attacker detonates the mark for a Priest (R028-e)', () => {
		const seams = readFileSync(new URL('../src/scenes/dungeon/attackSeams.ts', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
		assert.match(seams, /if \(!Char\.isHero\(attacker\) && this\.subclass\(\) === 'priest'\)/,
			'the Char.attack() Priest half is keyed on the non-hero attacker');
		assert.match(seams, /applyCharacterDamage\(defender, 5 \+ this\.progression\.level/,
			'the detonation deals 5+lvl GuidingLight damage');
	}),

	check('Sunray illuminates a surviving target for a Priest (R028)', () => {
		const quickslot = readFileSync(new URL('../src/scenes/dungeon/hero/inventoryQuickslot.ts', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
		const sunray = quickslot.slice(quickslot.indexOf('resolveSunray(this'), quickslot.indexOf('resolveDivineSense(this'));
		assert.match(sunray, /if \(this\.subclass\(\) === 'priest'\) addBuff\(victim, 'illuminated'\);/);
	});
}
