// R131: the second ring slot. Pins `Ring.getBonus()`'s summing of every worn ring of a class, `Hero.updateHT()`'s Might share over both
// rings, `KindofMisc.doEquip()`'s slot choice (ring first, then misc, a swap window when both are full) and the `combined_stats`
// paragraph of `Ring.statsInfo()` (tag v3.3.8). Run through `npm run test:ringslots`.
import { Actors } from 'mwg';
import { equipRing, refreshRingMight, type RingEquipmentContext, type RingSlot } from '../src/items/equipment';
import { combinedStatBonusLevel, ringMightHtBonus, ringMightBonus, ringTenacityMultiplier, type EquippedRing } from '../src/items/ringModifiers';
import { ringStatsInfo } from '../src/items/itemInfoParagraphs';
import { LANGUAGES, setLanguage } from '../src/i18n';
setLanguage(LANGUAGES[0]);

let failed = 0;
const check = (name: string, ok: boolean): void => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; };
const ring = (id: string, level = 0, over: Partial<EquippedRing> = {}): EquippedRing => ({ id, level, ...over });

//Ring.getBonus(): bonus += buff.level() for every worn ring of the class.
check('two accuracy rings stack: +0 and +2 -> 1 + 3 = 4', combinedStatBonusLevel({ ...ring('ring_accuracy', 0), misc: ring('ring_accuracy', 2) }, null, 'accuracy') === 4);
check('a ring of another class contributes nothing', combinedStatBonusLevel({ ...ring('ring_accuracy', 0), misc: ring('ring_haste', 2) }, null, 'accuracy') === 1);
check('a cursed partner subtracts (min(0, level-2) = -2)', combinedStatBonusLevel({ ...ring('ring_accuracy', 1), misc: ring('ring_accuracy', 0, { cursed: true }) }, null, 'accuracy') === 0);
check('MagicImmune zeroes both', combinedStatBonusLevel({ ...ring('ring_accuracy', 3), misc: ring('ring_accuracy', 3) }, null, 'accuracy', true) === 0);
check('the Trinity spirit ring only applies while the sum is exactly 0', combinedStatBonusLevel({ ...ring('ring_accuracy', 1), misc: ring('ring_accuracy', 0, { cursed: true }) }, ring('ring_accuracy', 2), 'accuracy') === 3);
check('and is shut out by a non-zero sum', combinedStatBonusLevel({ ...ring('ring_accuracy', 0), misc: ring('ring_accuracy', 0) }, ring('ring_accuracy', 2), 'accuracy') === 2);
check('might strength sums over both rings', ringMightBonus({ ...ring('ring_might', 1), misc: ring('ring_might', 0) }) === 3);
check('tenacity multiplier uses the summed bonus', Math.abs(ringTenacityMultiplier({ ...ring('ring_tenacity', 0), misc: ring('ring_tenacity', 0) }, 5, 10) - Math.pow(0.85, 2 * 0.5)) < 1e-12);

//Hero.updateHT(): round(HT * 1.035^getBonus(Might)).
check('max HP share of two +0 might rings: round(20 * (1.035^2 - 1)) = 1', ringMightHtBonus(20, [ring('ring_might'), ring('ring_might')]) === 1);
check('a non-might ring adds no HP', ringMightHtBonus(100, [ring('ring_haste', 5), null]) === 0);
check('100 HP and +0/+2 might rings: round(100 * (1.035^4 - 1)) = 15', ringMightHtBonus(100, [ring('ring_might', 0), ring('ring_might', 2)]) === 15);

//Ring.statsInfo(): combined_stats only when a worn same-class partner changes the total.
const view = (suffix: string, level: number, partner?: { level: number; cursed: boolean } | null) => ({ suffix, level, cursed: false, identified: true, partner });
check('a lone worn ring prints no combined paragraph', !ringStatsInfo(view('accuracy', 0, null), 12).includes('combining'));
check('a worn pair prints it: accuracy +0/+0 -> 1.3^2 - 1 = 69%', ringStatsInfo(view('accuracy', 0, { level: 0, cursed: false }), 12).includes('increasing your accuracy by _69%_ in total'));
check('might: strength 2 and 1.035^2 - 1 = 7.12%', ringStatsInfo(view('might', 0, { level: 0, cursed: false }), 12).includes('strength by _2_ and max HP by _7.12%_'));
check('sharpshooting: level 2 and 1.2^2 - 1 = 44%', ringStatsInfo(view('sharpshooting', 0, { level: 0, cursed: false }), 12).includes('level by _2_ and increasing their durability by _44%_'));
check('force prints its combined damage', /dealing a total of _\d+-\d+ damage_ without a weapon, or increasing damage by _2_/.test(ringStatsInfo(view('force', 0, { level: 0, cursed: false }), 12)));
check('a partner whose bonus is 0 changes nothing (cursed +1: min(0, -1) = -1 is not 0)', ringStatsInfo(view('accuracy', 0, { level: 0, cursed: true }), 12).includes('combining'));
check('Enhanced Rings lifts only the buffed bonus: 1.3^2 - 1 = 69% for a +0 ring', ringStatsInfo({ ...view('accuracy', 0), buffedBoost: 1 }, 12).includes('69%'));
check('an unidentified ring never combines', !ringStatsInfo({ ...view('accuracy', 0, { level: 0, cursed: false }), identified: false }, 12).includes('combining'));

//KindofMisc.doEquip(): ring slot first, then misc, then a choice.
function harness(maxHp = 20) {
	const bag = new Actors.Inventory();
	const log: string[] = [];
	let picker: ((slot: RingSlot) => void) | null = null;
	let offered = 0;
	const ctx: RingEquipmentContext = {
		bag, heroClass: 'warrior', hero: { hp: maxHp, maxHp }, equippedRing: null, equippedRing2: null, ringHtBonus: 0,
		talentRank: () => 0, markRingTypesKnown: () => {}, procIdentifyTalents: () => {}, itemDisplayName: (id) => id,
		syncHeroFromStats: () => {}, say: (line) => { log.push(line); }, spendTurn: (cost) => { log.push(`turn:${cost}`); },
		chooseRingSlot: (onPick) => { offered++; picker = onPick; },
	};
	const give = (id: string, level: number, cursed = false) => { const instanceId = `${id}#${bag.items.length}${level}`; bag.add({ id, quantity: 1, instanceId, level, cursed, identified: true }); return instanceId; };
	return { ctx, give, log, bag, pick: (slot: RingSlot) => picker!(slot), offered: () => offered };
}
{
	const h = harness();
	const a = h.give('ring_might', 0);
	const b = h.give('ring_might', 0);
	const c = h.give('ring_haste', 3);
	equipRing(h.ctx, 'ring_might', a);
	check('first ring goes to the ring slot', h.ctx.equippedRing?.instanceId === a && h.ctx.equippedRing2 === null && h.log.includes('turn:1'));
	equipRing(h.ctx, 'ring_might', b);
	check('second ring goes to misc, costs one turn, and Might HP adds up', h.ctx.equippedRing2?.instanceId === b && h.ctx.ringHtBonus === 1 && h.ctx.hero.maxHp === 21 && h.ctx.hero.hp === 21);
	equipRing(h.ctx, 'ring_haste', c);
	check('a third ring opens the swap window and changes nothing yet', h.offered() === 1 && h.ctx.equippedRing?.instanceId === a && h.ctx.equippedRing2?.instanceId === b && !!h.bag.find('ring_haste', c));
	h.pick('misc');
	check('choosing misc swaps that slot: the old ring returns to the bag, 2 turns, Might share recomputed from the one left (round(20 * 0.035) = 1)', h.ctx.equippedRing2?.instanceId === c && !!h.bag.find('ring_might', b) && h.ctx.ringHtBonus === 1 && h.ctx.hero.maxHp === 21 && h.log.filter((l) => l === 'turn:2').length === 1);
	const before = h.log.length;
	h.ctx.equippedRing = { ...h.ctx.equippedRing!, cursed: true };
	const d = h.give('ring_force', 0);
	equipRing(h.ctx, 'ring_force', d);
	h.pick('ring');
	check('a cursed worn ring cannot be swapped out (the new ring stays carried)', h.ctx.equippedRing?.instanceId === a && !!h.bag.find('ring_force', d) && h.log.slice(before).some((l) => l.includes('cursed')));
	refreshRingMight(h.ctx); //the worn Might ring is now cursed: min(0, 0 - 2) = -2 -> round(20 * (1.035^-2 - 1)) = -1
	const settled = [h.ctx.ringHtBonus, h.ctx.hero.maxHp];
	refreshRingMight(h.ctx);
	check('a cursed Might ring docks max HP, and refreshRingMight is idempotent', settled[0] === -1 && settled[1] === 19 && h.ctx.ringHtBonus === -1 && h.ctx.hero.maxHp === 19);
}
{
	//The ring slot frees first: with only misc occupied a new ring takes `ring` (Java: `ring == null ? ring : misc`).
	const h = harness();
	const a = h.give('ring_haste', 0);
	h.ctx.equippedRing2 = { id: 'ring_haste', level: 1, instanceId: 'x' };
	equipRing(h.ctx, 'ring_haste', a);
	check('with misc worn and ring free, the ring slot is filled', h.ctx.equippedRing?.instanceId === a && h.ctx.equippedRing2?.instanceId === 'x');
}

if (failed > 0) { console.log(`verifyRingSlots: ${failed} FAILED`); process.exit(1); }
console.log('verifyRingSlots: OK');
