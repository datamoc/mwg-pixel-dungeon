import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import ts from 'typescript';

/**
 * Shared actor taxonomy (ROADMAP R128): `charState.ts` groups every kind's state and the
 * procs that apply to every kind in the `Char` class - statics for stateless callers,
 * instance methods for per-kind code holding a state. The 8-neighbourhood every kind steps
 * on stays a module table; `fear.ts` keeps the historical import path as aliases.
 * The negative-buff kind list is canonical on `Char` too; `buffs.ts` keeps the
 * historical `NEGATIVE_BUFFS` path as an alias.
 */
export function verifyCharState(require, check) {
	const { NEIGHBOURS8, Char } = require('./charState');

	check('every kind steps on the same 8-neighbourhood', () => {
		assert.deepEqual(NEIGHBOURS8, [
			[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1],
		]);
		assert.ok(NEIGHBOURS8.every(([dx, dy]) => Math.max(Math.abs(dx), Math.abs(dy)) === 1));
	});

	check('Char.damage subtracts and reports without clamping', () => {
		assert.deepEqual(Char.damage({ hp: 20 }, 7), { hp: 13, died: false });
		assert.deepEqual(Char.damage({ hp: 5 }, 5), { hp: 0, died: true });
		assert.deepEqual(Char.damage({ hp: 5 }, 9), { hp: -4, died: true });
	});

	check('Char instances carry their state and act through the same statics', () => {
		const hero = new Char({ id: 'hero-1', kind: 'hero', hp: 20, maxHp: 20, x: 3, y: 4 });
		assert.equal(hero.alive, true);
		assert.deepEqual(hero.damage(7), { hp: 13, died: false });
		assert.equal(hero.state.hp, 13);
		assert.deepEqual(hero.damage(13), { hp: 0, died: true });
		assert.equal(hero.alive, false);
		const fear = { terror: 20, dread: 5, other: 3 };
		hero.recoverFear(fear);
		assert.deepEqual(fear, { terror: 15, other: 3 });
	});

	check('fear recovery lowers terror and dread by 5, ending at 0', () => {
		assert.equal(Char.FEAR_RECOVERY, 5);
		const fear = { terror: 20, dread: 5, other: 3 };
		Char.recoverFear(fear);
		assert.deepEqual(fear, { terror: 15, other: 3 });
		const exact = { terror: 5, dread: 1 };
		Char.recoverFear(exact);
		assert.deepEqual(exact, {});
		Char.recoverFear({});
	});

	check('fear.ts stays as the import path over the Char core', () => {
		const shim = readFileSync(new URL('../src/simulation/fear.ts', import.meta.url), 'utf8');
		assert.ok(/from '\.\/charState'/.test(shim), 'fear re-exports from charState');
		assert.ok(!/export function recoverFromFear/.test(shim), 'no second implementation in fear');
	});

	check('skeletonKey and dm300Boss share the canonical table, with no second literal', () => {
		const key = readFileSync(new URL('../src/items/skeletonKey.ts', import.meta.url), 'utf8');
		const boss = readFileSync(new URL('../src/simulation/dm300Boss.ts', import.meta.url), 'utf8');
		assert.ok(/import \{ CIRCLE8, NEIGHBOURS8 \} from '\.\.\/simulation\/charState'/.test(key), 'key scans the Char tables');
		assert.ok(!/const NEIGHBOURS8/.test(key), 'no second table in key');
		assert.ok(/import \{ Char, NEIGHBOURS8 \} from '\.\/charState'/.test(boss), 'boss derives from the Char table');
		assert.ok(/const NEIGHBOURS8_STEPS: readonly Step\[\] = NEIGHBOURS8\.map/.test(boss), 'boss maps the canonical order to Steps');
		assert.ok(!/\{ x: -1, y: -1 \}, \{ x: 0, y: -1 \}/.test(boss), 'no second literal in boss');
	});

	check('ripperLeap, wandering and skeletonKey share the canonical CIRCLE8, with no second literal', () => {
		const core = readFileSync(new URL('../src/simulation/charState.ts', import.meta.url), 'utf8');
		const ripper = readFileSync(new URL('../src/simulation/ripperLeap.ts', import.meta.url), 'utf8');
		const wander = readFileSync(new URL('../src/simulation/wandering.ts', import.meta.url), 'utf8');
		const keyRings = readFileSync(new URL('../src/items/skeletonKey.ts', import.meta.url), 'utf8');
		assert.ok(/export const CIRCLE8: readonly \(readonly \[number, number\]\)\[\] = \[/.test(core), 'canonical ring lives in charState');
		assert.ok(/\[-1, -1\], \[0, -1\], \[1, -1\], \[1, 0\], \[1, 1\], \[0, 1\], \[-1, 1\], \[-1, 0\]/.test(core), 'canonical ring runs clockwise from the north-west');
		assert.ok(/import \{ Char, CIRCLE8 as RIPPER_CIRCLE8, NEIGHBOURS8 as RIPPER_NEIGHBOURS8 \} from '\.\/charState'/.test(ripper), 'ripper imports both tables');
		assert.ok(/export \{ RIPPER_CIRCLE8 \};/.test(ripper), 'ripper keeps the ring path');
		assert.ok(/export \{ RIPPER_NEIGHBOURS8 \};/.test(ripper), 'ripper keeps the neighbourhood path');
		assert.ok(!/RIPPER_(CIRCLE8|NEIGHBOURS8): ReadonlyArray/.test(ripper), 'no second literal in ripper');
		assert.ok(/import \{ CIRCLE8 as CIRCLE8_OFFSETS \} from '\.\/charState'/.test(wander), 'wandering imports the ring');
		assert.ok(/export \{ CIRCLE8_OFFSETS \};/.test(wander), 'wandering keeps the offsets path');
		assert.ok(!/CIRCLE8_OFFSETS: ReadonlyArray/.test(wander), 'no second literal in wandering');
		assert.ok(/import \{ CIRCLE8, NEIGHBOURS8 \} from '\.\.\/simulation\/charState'/.test(keyRings), 'key imports both tables');
		assert.ok(/export \{ CIRCLE8 \};/.test(keyRings), 'key keeps the ring path');
		assert.ok(!/const CIRCLE8:/.test(keyRings), 'no second ring in key');
	});

	check('Char.trueDistance is the Euclidean ruler with one home', () => {
		assert.equal(Char.trueDistance({ x: 0, y: 0 }, { x: 3, y: 4 }), 5);
		assert.equal(Char.trueDistance({ x: 1, y: 1 }, { x: 1, y: 1 }), 0);
		const censer = readFileSync(new URL('../src/simulation/chaoticCenser.ts', import.meta.url), 'utf8');
		assert.ok(/export const trueDistance: \(a: \{ x: number; y: number \}, b: \{ x: number; y: number \}\) => number = Char\.trueDistance;/.test(censer), 'censer aliases the Char ruler');
		assert.ok(!/Math\.hypot\(a\.x - b\.x/.test(censer), 'no second ruler in censer');
		const ripper = readFileSync(new URL('../src/simulation/ripperLeap.ts', import.meta.url), 'utf8');
		assert.ok(/export const ripperTrueDistance: \(a: LeapStep, b: LeapStep\) => number = Char\.trueDistance;/.test(ripper), 'ripper aliases the Char ruler');
		const dm300 = readFileSync(new URL('../src/simulation/dm300Boss.ts', import.meta.url), 'utf8');
		assert.ok(/Char\.trueDistance\(best, target\) > Char\.trueDistance\(at, target\)/.test(dm300), 'dm300 shares the Char ruler');
		const yog = readFileSync(new URL('../src/simulation/yogBoss.ts', import.meta.url), 'utf8');
		assert.ok(/Char\.trueDistance\(context\.hero, context\.yog\)/.test(yog), 'yog shares the Char ruler');
		assert.ok(/Char\.trueDistance\(\{ x, y \}, context\.yog\)/.test(yog), 'yog sweep shares the Char ruler');
		const keyscene = readFileSync(new URL('../src/scenes/dungeon/hero/skeletonKeyScene.ts', import.meta.url), 'utf8');
		assert.ok(/trueDistance: Char\.trueDistance,/.test(keyscene), 'keyscene injects the Char ruler');
		const bombs = readFileSync(new URL('../src/items/bombs.ts', import.meta.url), 'utf8');
		assert.ok(/Char\.trueDistance\(a, context\.tengu\) - Char\.trueDistance\(b, context\.tengu\)/.test(bombs), 'bomb sort shares the Char ruler');
		const arena = readFileSync(new URL('../src/scenes/dungeon/challengeArena.ts', import.meta.url), 'utf8');
		assert.ok(/Char\.trueDistance\(\{ x, y \}, hero\) <= 8/.test(arena), 'arena census shares the Char ruler');
		const prayer = readFileSync(new URL('../src/scenes/dungeon/hero/clericSpellFlows.ts', import.meta.url), 'utf8');
		assert.ok(/Char\.trueDistance\(\{ x, y \}, ally\)/.test(prayer), 'prayer scans share the Char ruler');
		const necro = readFileSync(new URL('../src/scenes/dungeon/monsters/monsterAi.ts', import.meta.url), 'utf8');
		assert.ok(/Char\.trueDistance\(necro, at\)/.test(necro), 'necro scans share the Char ruler');
		assert.ok(!/Math\.hypot\(necro\.x - at\.x/.test(necro), 'no raw ruler in necro scans');
		const paint = readFileSync(new URL('../src/spdLevelGen/paintLevel.ts', import.meta.url), 'utf8');
		assert.ok(/return Char\.trueDistance\(pa, pb\);/.test(paint), 'levelgen shares the Char ruler');
		const king = readFileSync(new URL('../src/scenes/dungeon/bosses/bossLogic.ts', import.meta.url), 'utf8');
		assert.ok(/Char\.trueDistance\(a, king\) - Char\.trueDistance\(b, king\)/.test(king), 'king scans share the Char ruler');
		assert.ok(!/Math\.hypot\(a\.x - king\.x/.test(king), 'no raw ruler in king scans');
		const prism = readFileSync(new URL('../src/scenes/dungeon/actorTurnsHazards.ts', import.meta.url), 'utf8');
		assert.ok(/distance: Char\.trueDistance\(\{ x, y \}, closest\)/.test(prism), 'prismatic scan shares the Char ruler');
		const chains = readFileSync(new URL('../src/scenes/dungeon/hero/armorAbilityUse.ts', import.meta.url), 'utf8');
		assert.ok(/Char\.trueDistance\(candidate, primary\)/.test(chains), 'chain scan shares the Char ruler');
		assert.ok(/Char\.trueDistance\(\{ x, y \}, this\.hero\)/.test(chains), 'warding tiebreak shares the Char ruler');
	});

	check('negative buffs live on Char with no second set', () => {
		for (const id of ['poison', 'burning', 'bleeding', 'terror', 'dread', 'hex', 'doom', 'chill']) {
			assert.equal(Char.isNegativeBuff(id), true, `${id} is negative`);
			assert.ok(Char.negativeBuffs.has(id), `${id} in the canonical set`);
		}
		for (const id of ['bless', 'timeStasis', 'hourglassStasis', 'invisibility', 'wellFed', 'haste']) {
			assert.equal(Char.isNegativeBuff(id), false, `${id} is not negative`);
		}
		const buffs = readFileSync(new URL('../src/simulation/buffs.ts', import.meta.url), 'utf8');
		assert.ok(/export const NEGATIVE_BUFFS: ReadonlySet<BuffId> = Char\.negativeBuffs;/.test(buffs), 'buffs aliases the Char set');
		assert.ok(!/new Set<BuffId>\(NEGATIVE_BUFF_DATA/.test(buffs), 'no second construction in buffs');
		assert.ok(/!Char\.isMob\(\{ isHero \}\) && hasTimeStasis && Char\.isNegativeBuff\(id\)/.test(buffs), 'stasis gate shares both Char predicates');
	});

	check('Char.removeNegativeBuffs clears only the negative set', () => {
		const buffs = { poison: 3, doom: 1, bless: 5, timeStasis: 2 };
		assert.equal(Char.removeNegativeBuffs(buffs), true);
		assert.deepEqual(buffs, { bless: 5, timeStasis: 2 });
		assert.equal(Char.removeNegativeBuffs({}), false);
		assert.equal(Char.removeNegativeBuffs({ bless: 1 }), false);
		assert.equal(Char.hasAnyNegativeBuff({ poison: 3, bless: 5 }), true);
		assert.equal(Char.hasAnyNegativeBuff({ bless: 5 }), false);
		assert.equal(Char.hasAnyNegativeBuff({}), false);
		const resolution = readFileSync(new URL('../src/scenes/dungeon/combatResolution.ts', import.meta.url), 'utf8');
		assert.ok(/Char\.removeNegativeBuffs\(defender\.buffs\);/.test(resolution), 'corrupting conversion shares the Char cleanse');
		assert.ok(!/for \(const buff of NEGATIVE_BUFFS\)/.test(resolution), 'no raw set loop in combatResolution');
		const seams = readFileSync(new URL('../src/scenes/dungeon/attackSeams.ts', import.meta.url), 'utf8');
		assert.ok(/Char\.removeNegativeBuffs\(defender\.buffs\);/.test(seams), 'shockwave mirror shares the Char cleanse');
		assert.ok(!/for \(const buff of NEGATIVE_BUFFS\)/.test(seams), 'no raw set loop in attackSeams');
	});

	check('Char.extendNegativeBuffs re-extends only active negatives', () => {
		const buffs = { poison: 3, bless: 5 };
		Char.extendNegativeBuffs(buffs, 2);
		assert.deepEqual(buffs, { poison: 5, bless: 5 });
		Char.extendNegativeBuffs({}, 2);
		const flows = readFileSync(new URL('../src/scenes/dungeon/hero/clericSpellFlows.ts', import.meta.url), 'utf8');
		assert.ok(/Char\.extendNegativeBuffs\(target\.buffs, extend\);/.test(flows), 'prayer enemy branch shares the Char extend');
		assert.ok(!/NEGATIVE_BUFFS/.test(flows), 'no raw set path in clericSpellFlows');
	});

	check('Char.isFoe gates the enemy side on the two flags', () => {
		assert.equal(Char.isFoe({}), true);
		assert.equal(Char.isFoe({ isHero: true }), false);
		assert.equal(Char.isFoe({ isAlly: true }), false);
		assert.equal(Char.isFoe({ isHero: true, isAlly: true }), false);
		assert.equal(Char.isFoe({ isHero: false, isAlly: false }), true);
		assert.equal(Char.isFoe({ isHero: false }), true);
		const combat = readFileSync(new URL('../src/simulation/combat.ts', import.meta.url), 'utf8');
		assert.ok(/Char\.isBoss\(defender\) && Char\.isFoe\(attacker\)/.test(combat), 'aggression shares isFoe');
		const cone = readFileSync(new URL('../src/scenes/dungeon/hero/elementalStrikeAbility.ts', import.meta.url), 'utf8');
		assert.ok(/foeInCone = \(c: Creature\): boolean => Char\.isFoe\(c\)/.test(cone), 'cone filter shares isFoe');
		const gear = readFileSync(new URL('../src/scenes/dungeon/hero/weaponSpellsGear.ts', import.meta.url), 'utf8');
		assert.ok(/Char\.isFoe\(attacker\) && attacker\.ratmogrifiedTurns/.test(gear), 'ratsistance gate shares isFoe');
		assert.ok(/Char\.isMob\(creature\)/.test(gear), 'census triple shares isMob');
		assert.ok(!/!c\.isHero && !c\.isAlly/.test(cone), 'no raw pair in elementalStrikeAbility');
		const eye = readFileSync(new URL('../src/scenes/dungeon/monsters/monsterAi.ts', import.meta.url), 'utf8');
		assert.ok(/\(victim\.boss \|\| victim\.miniboss\) && Char\.isFoe\(monster\)/.test(eye), 'eye-beam aggression shares isFoe');
		const ooze = readFileSync(new URL('../src/scenes/dungeon/hero/cursedWandCast.ts', import.meta.url), 'utf8');
		assert.ok(/\(!positiveOnly \|\| Char\.isFoe\(creature\)\)/.test(ooze), 'ooze gate shares isFoe');
		const ward = readFileSync(new URL('../src/scenes/dungeon/hero/armorAbilityUse.ts', import.meta.url), 'utf8');
		assert.ok(/const isFoe = Char\.isFoe\(mob\);/.test(ward), 'warding local shares isFoe');
		const quick = readFileSync(new URL('../src/scenes/dungeon/hero/inventoryQuickslot.ts', import.meta.url), 'utf8');
		assert.ok(/const removed = Char\.removeNegativeBuffs\(this\.hero\.buffs\);/.test(quick), 'cleanse talent shares the Char remove');
		assert.ok(/Char\.removeNegativeBuffs\(target\.buffs\);/.test(quick), 'potion cleanses share the Char remove');
		assert.ok(!/NEGATIVE_BUFFS/.test(quick), 'no raw set path in inventoryQuickslot');
		const hazards = readFileSync(new URL('../src/scenes/dungeon/actorTurnsHazards.ts', import.meta.url), 'utf8');
		assert.ok(/const debuffed = Char\.hasAnyNegativeBuff\(monster\.buffs\);/.test(hazards), 'wake check shares the Char query');
		const scroll = readFileSync(new URL('../src/items/scrollEffects.ts', import.meta.url), 'utf8');
		assert.ok(/if \(!Char\.isFoe\(creature\) \|\| !fov\.isVisible\(creature\.x, creature\.y\)\) continue;/.test(scroll), 'terror skip shares !isFoe');
		const prayer = readFileSync(new URL('../src/scenes/dungeon/hero/clericSpellFlows.ts', import.meta.url), 'utf8');
		assert.ok(/if \(!Char\.isFoe\(victim\) \|\| victim\.hp <= 0/.test(prayer), 'judgement skip shares !isFoe');
		const prayerLf = prayer.replace(/\r\n/g, '\n');
		assert.ok(/const extend = prayerExtension\(rank\);\n\t\tif \(!Char\.isFoe\(target\)\) \{/.test(prayerLf), 'prayer ally branch shares !isFoe');
		assert.ok(/chebyshevDistance\(target, cell\) > radius\) continue;\n\t\t\tif \(!Char\.isFoe\(target\)\) \{/.test(prayerLf), 'hallowed-ground heal branch shares !isFoe');
		assert.ok(!/target === this\.hero \|\| target\.isAlly/.test(prayer), 'no hero-or-ally pair left in clericSpellFlows');
		assert.ok(/\.filter\(\(c\) => Char\.isMob\(c\) && c\.kind !== 'crystalSpire'/.test(hazards), 'ally hostiles share isMob');
		assert.ok(/if \(!Char\.isMob\(mob\)\) continue;/.test(hazards), 'ascension beckon shares isMob');
		assert.ok(/if \(!Char\.isMob\(c\) \|\| c\.hp <= 0\) continue;/.test(hazards), 'vulnerable targeting shares isMob');
		const armor = readFileSync(new URL('../src/scenes/dungeon/combatResolution.ts', import.meta.url), 'utf8');
		assert.ok(/const sameAlignment = !Char\.isMob\(defender\);/.test(armor), 'armor alignment shares isMob');
		assert.ok(/const sameAlignment = !Char\.isMob\(target\);/.test(armor), 'aura alignment shares isMob');
	});

	check('Char.isHero gives the hero atom a class home', () => {
		assert.equal(Char.isHero({}), false);
		assert.equal(Char.isHero({ isHero: true }), true);
		assert.equal(Char.isHero({ isHero: false }), false);
		const combat = readFileSync(new URL('../src/simulation/combat.ts', import.meta.url), 'utf8');
		assert.ok(/&& !Char\.isHero\(defender\)\)\) acu = INFINITE_ACCURACY/.test(combat), 'surprise accuracy shares isHero');
		assert.ok(/const alter = Char\.isHero\(attacker\) \? \(attacker\.cloverChance/.test(combat), 'clover alter shares isHero');
		assert.ok(!/attacker\.isHero === true/.test(combat), 'no strict raw hero read in combat');
		assert.ok(!/!defender\.isHero/.test(combat), 'no negated raw hero read in combat');
		const talents = readFileSync(new URL('../src/simulation/attackTalentBonuses.ts', import.meta.url), 'utf8');
		assert.ok(/if \(Char\.isHero\(state\) && state\.surprise/.test(talents), 'sucker-punch gate shares isHero');
		assert.ok(!/if \(state\.isHero &&/.test(talents), 'no raw hero read in attackTalentBonuses');
		const darts = readFileSync(new URL('../src/scenes/dungeon/hero/tippedDartEffects.ts', import.meta.url), 'utf8');
		assert.ok(/seed === 'mageroyal' \? Char\.isHero\(other\)/.test(darts), 'charged-shot spare shares isHero');
		assert.ok(/Char\.isFoe\(other\) \|\| Char\.isHero\(other\)/.test(darts), 'sungrass spare shares isHero');
		assert.ok(/if \(Char\.isHero\(target\)\) this\.healingLeft/.test(darts), 'healing pool shares isHero');
		assert.ok(!/\.isHero === true/.test(darts), 'no strict raw hero read in tippedDartEffects');
		const scrolls = readFileSync(new URL('../src/items/scrollEffects.ts', import.meta.url), 'utf8');
		assert.ok(/\.filter\(\(c\) => !Char\.isHero\(c\) && fov\.isVisible\(c\.x, c\.y\)\)/.test(scrolls), 'psionic targets share isHero');
		assert.ok(!/!c\.isHero && fov/.test(scrolls), 'no raw hero filter in scrollEffects');
		const wand = readFileSync(new URL('../src/scenes/dungeon/hero/cursedWandCast.ts', import.meta.url), 'utf8');
		assert.ok(/if \(Char\.isHero\(victim\)\) reigniteBuff\(this\.hero, 'recharging'\);/.test(wand), 'blast hero grant shares isHero');
		assert.ok(!/if \(victim\.isHero\)/.test(wand), 'no raw hero read in cursedWandCast');
	});

	check('Char.isBoss gates bosshood on the two flags', () => {
		assert.equal(Char.isBoss({}), false);
		assert.equal(Char.isBoss({ boss: true }), true);
		assert.equal(Char.isBoss({ miniboss: true }), true);
		assert.equal(Char.isBoss({ boss: true, miniboss: true }), true);
		assert.equal(Char.isBoss({ boss: false, miniboss: false }), false);
		assert.equal(Char.isBoss({ boss: false }), false);
		const combat = readFileSync(new URL('../src/simulation/combat.ts', import.meta.url), 'utf8');
		assert.ok(/Char\.isBoss\(defender\) && Char\.isFoe\(attacker\)/.test(combat), 'aggression halve shares isBoss');
		assert.ok(!/defender\.boss \|\| defender\.miniboss/.test(combat), 'no raw boss pair in combat');
		const buffs = readFileSync(new URL('../src/simulation/buffs.ts', import.meta.url), 'utf8');
		assert.ok(/if \(Char\.isBoss\(defender\)\) return true;/.test(buffs), 'corruption immunity shares isBoss');
		assert.ok(!/defender\.boss \|\| defender\.miniboss/.test(buffs), 'no raw boss pair in buffs');
	});

	check('Char.isMob gates ordinary enemies on the three flags', () => {
		assert.equal(Char.isMob({}), true);
		assert.equal(Char.isMob({ isHero: true }), false);
		assert.equal(Char.isMob({ isAlly: true }), false);
		assert.equal(Char.isMob({ isNPC: true }), false);
		assert.equal(Char.isMob({ isHero: true, isAlly: true, isNPC: true }), false);
		assert.equal(Char.isMob({ isHero: false, isAlly: false, isNPC: false }), true);
		assert.equal(Char.isMob({ isAlly: true, isNPC: true }), false);
		assert.equal(Char.isMob({ isHero: false }), true);
	});

	check('Char.isNPC gates shopkeepers on the one flag', () => {
		assert.equal(Char.isNPC({}), false);
		assert.equal(Char.isNPC({ isNPC: true }), true);
		assert.equal(Char.isNPC({ isNPC: false }), false);
		assert.equal(Char.isNPC({ isNPC: undefined }), false);
		const brews = readFileSync(new URL('../src/simulation/brews.ts', import.meta.url), 'utf8');
		assert.ok(/if \(target && !Char\.isNPC\(target\)\) ctx\.afflictOoze\(target\);/.test(brews), 'caustic spare shares isNPC');
		assert.ok(!/\.isNPC/.test(brews.split('Char.isNPC').join('')), 'no raw NPC read in brews');
		const targeting = readFileSync(new URL('../src/simulation/targeting.ts', import.meta.url), 'utf8');
		assert.ok(/!Char\.isNPC\(c\) && c\.hp > 0 && c\.buffs\['aggression'\]/.test(targeting), 'aggression filter shares isNPC');
		assert.ok(/!Char\.isNPC\(c\) && c\.hp > 0$/m.test(targeting), 'amok filter shares isNPC');
		assert.ok(/c\.hp > 0 && !Char\.isNPC\(c\)\) \?\? null/.test(targeting), 'bee holder shares isNPC');
		const boss = readFileSync(new URL('../src/scenes/dungeon/bosses/bossLogic.ts', import.meta.url), 'utf8');
		assert.ok(/target === tengu \|\| Char\.isNPC\(target\) \|\| target\.hp <= 0/.test(boss), 'shocker spare shares isNPC');
		assert.ok(!/\.isNPC/.test(boss.split('Char.isNPC').join('')), 'no raw NPC read in bossLogic');
	});

	check('Char.isAlly gates sidekicks on the one flag', () => {
		assert.equal(Char.isAlly({}), false);
		assert.equal(Char.isAlly({ isAlly: true }), true);
		assert.equal(Char.isAlly({ isAlly: false }), false);
		assert.equal(Char.isAlly({ isAlly: undefined }), false);
		const targeting = readFileSync(new URL('../src/simulation/targeting.ts', import.meta.url), 'utf8');
		assert.ok(/allies\.filter\(\(creature\) => Char\.isAlly\(creature\) && creature\.hp > 0\)/.test(targeting), 'ranged candidacy shares isAlly');
		assert.ok(/\.filter\(\(c\) => Char\.isAlly\(c\) && c\.allyKind !== 'sheep'/.test(targeting), 'findEnemyAlly shares isAlly');
		const wands = readFileSync(new URL('../src/items/wandEffects.ts', import.meta.url), 'utf8');
		assert.ok(/if \(Char\.isAlly\(target\) \|\| target\.buffs\['charm'\] !== undefined\)/.test(wands), 'transfusion pick shares isAlly');
		assert.ok(/\.filter\(\(creature\) => Char\.isAlly\(creature\) && creature\.allyKind === 'ward'/.test(wands), 'ward count shares isAlly');
		const drop = readFileSync(new URL('../src/scenes/dungeon/hero/dropThrowScene.ts', import.meta.url), 'utf8');
		assert.ok(/if \(ch\.kind === 'bee' && !Char\.isAlly\(ch\)\)/.test(drop), 'bee conversion shares isAlly');
	});

	check('R128w-ah rules share the Char gates, tables and ruler', () => {
		const wand = readFileSync(new URL('../src/scenes/dungeon/hero/cursedWandCast.ts', import.meta.url), 'utf8');
		assert.ok(/targetIsAlly: !Char\.isFoe\(target\),/.test(wand), 'wand flag shares !isFoe');
		assert.ok(/if \(gravity\.positiveOnly && !Char\.isFoe\(ch\)\) continue;/.test(wand), 'gravity skip shares !isFoe');
		assert.ok(/\(!harmsAllies && !Char\.isFoe\(victim\)\)/.test(wand), 'harmsAllies gate shares !isFoe');
		assert.ok((wand.match(/positiveOnly && victim != null && !Char\.isFoe\(victim\)/g) || []).length === 2, 'nullable skips share null-safe !isFoe');
		assert.ok(!/victim\?\.isHero/.test(wand), 'no optional-chained pair left in wand');
		const dart = readFileSync(new URL('../src/scenes/dungeon/hero/tippedDartEffects.ts', import.meta.url), 'utf8');
		assert.ok(/const sameSide = !Char\.isFoe\(other\);/.test(dart), 'charged-shot side shares !isFoe');
		assert.ok(/Char\.isFoe\(other\) \|\| Char\.isHero\(other\)/.test(dart), 'sungrass spare shares isFoe');
		assert.ok(/if \(!Char\.isFoe\(target\)\) addBuff\(target, 'adrenalineSurge', 10\);/.test(dart), 'adrenaline split shares !isFoe');
		assert.ok(/Char\.removeNegativeBuffs\(target\.buffs\);/.test(dart), 'dart cleanse shares the Char remove');
		const aiming = readFileSync(new URL('../src/scenes/dungeon/turnLoopAiming.ts', import.meta.url), 'utf8');
		assert.ok(/targetIsAlly: !Char\.isFoe\(victim\),/.test(aiming), 'aiming flag shares !isFoe');
		assert.ok(/if \(!Char\.isFoe\(hit\) && !Char\.isFoe\(attacker\)\) continue;/.test(aiming), 'chain skip shares !isFoe');
		const duel = readFileSync(new URL('../src/scenes/dungeon/hero/armorAbilityUse.ts', import.meta.url), 'utf8');
		assert.ok(/const selfSide = !Char\.isFoe\(self\);/.test(duel), 'duel side shares !isFoe');
		assert.ok(/\(!Char\.isFoe\(other\)\) === selfSide/.test(duel), 'duel mirror shares !isFoe');
		const pitfall = readFileSync(new URL('../src/scenes/dungeon/pitfallCollapse.ts', import.meta.url), 'utf8');
		assert.ok(/!\(spareAllies && !Char\.isFoe\(target\)\)/.test(pitfall), 'pitfall spare shares !isFoe');
		const census = readFileSync(new URL('../src/scenes/dungeon/levelExplorePercent.ts', import.meta.url), 'utf8');
		assert.ok(/if \(!Char\.isFoe\(creature\) \|\| creature\.hp <= 0\) continue;/.test(census), 'explore census shares !isFoe');
		const ai = readFileSync(new URL('../src/scenes/dungeon/monsters/monsterAi.ts', import.meta.url), 'utf8');
		assert.ok(/victim\.hp > 0 && !Char\.isFoe\(victim\)\) \{/.test(ai), 'ripper pounce shares !isFoe');
		assert.ok(/const order: ReadonlyArray<readonly \[number, number\]> = NEIGHBOURS8;/.test(ai), 'necro order shares the Char table');
		const traps = readFileSync(new URL('../src/scenes/dungeon/environmentFireTraps.ts', import.meta.url), 'utf8');
		assert.ok((traps.match(/if \(!Char\.isMob\(mob\) \|\| mob\.hp <= 0\) continue;/g) || []).length === 2, 'alarm+guardian share isMob');
		assert.ok(/const ring8: ReadonlyArray<readonly \[number, number\]> = CIRCLE8;/.test(traps), 'teleport ring shares CIRCLE8');
		const hazards2 = readFileSync(new URL('../src/scenes/dungeon/actorTurnsHazards.ts', import.meta.url), 'utf8');
		assert.ok(/const around: ReadonlyArray<readonly \[number, number\]> = NEIGHBOURS8;/.test(hazards2), 'crystal sweep shares the Char table');
		assert.ok(/const neighbours: ReadonlyArray<readonly \[number, number\]> = NEIGHBOURS8;/.test(hazards2), 'beacon sweep shares the Char table');
		const stones = readFileSync(new URL('../src/items/stones.ts', import.meta.url), 'utf8');
		assert.ok(/for \(const \[dx, dy\] of NEIGHBOURS8\) \{/.test(stones), 'blink flood shares the Char table');
		const king = readFileSync(new URL('../src/scenes/dungeon/bosses/bossLogic.ts', import.meta.url), 'utf8');
		assert.ok((king.match(/const offsets: ReadonlyArray<readonly \[number, number\]> = NEIGHBOURS8;/g) || []).length === 2, 'entrance offsets share the Char table');
		const siren = readFileSync(new URL('../src/scenes/dungeon/sirensSong.ts', import.meta.url), 'utf8');
		assert.ok(/Char\.removeNegativeBuffs\(mob\.buffs\);/.test(siren), 'enthrall cleanse shares the Char remove');
		const talisman = readFileSync(new URL('../src/items/talisman.ts', import.meta.url), 'utf8');
		assert.ok(/\(Char\.isMob\(occupant\) \|\| occupant\.isAlly\)/.test(talisman), 'scry awareness shares isMob');
		assert.ok(/if \(Char\.isMob\(occupant\)\) ctx\.artifactProc/.test(talisman), 'scry proc shares isMob');
		const bone = readFileSync(new URL('../src/simulation/skeletonExplosion.ts', import.meta.url), 'utf8');
		assert.ok(/export const SKELETON_BONE_NEIGHBOURS = NEIGHBOURS8;/.test(bone), 'bone ring aliases the Char table');
		const blink = readFileSync(new URL('../src/simulation/succubusBlink.ts', import.meta.url), 'utf8');
		assert.ok(/SUCCUBUS_NEIGHBOURS8: ReadonlyArray<readonly \[number, number\]> = NEIGHBOURS8;/.test(blink), 'blink ring aliases the Char table');
		const rockfall = readFileSync(new URL('../src/simulation/dm300Boss.ts', import.meta.url), 'utf8');
		assert.ok(/const offsets: ReadonlyArray<readonly \[number, number\]> = NEIGHBOURS8;/.test(rockfall), 'rockfall shares the Char table');
		const yog = readFileSync(new URL('../src/simulation/yogBoss.ts', import.meta.url), 'utf8');
		assert.ok(/YOG_SPAWN_SWEEP: ReadonlyArray<readonly \[number, number\]> = NEIGHBOURS8;/.test(yog), 'spawn sweep shares the Char table');
		const tengu = readFileSync(new URL('../src/simulation/tenguBeam.ts', import.meta.url), 'utf8');
		assert.ok(/const circle: ReadonlyArray<readonly \[number, number\]> = CIRCLE8;/.test(tengu), 'cone ring shares CIRCLE8');
		const pour = readFileSync(new URL('../src/simulation/pourAuras.ts', import.meta.url), 'utf8');
		assert.ok(/Char\.trueDistance\(\{ x: dx, y: dy \}, \{ x: 0, y: 0 \}\)/.test(pour), 'lotus range shares the Char ruler');
		const vault = readFileSync(new URL('../src/spdLevelGen/rooms/special/crystalVaultRoom.ts', import.meta.url), 'utf8');
		assert.ok(/SpdRandom\.int\(CIRCLE8\.length\)/.test(vault), 'vault ring shares CIRCLE8');
		const bestiary = readFileSync(new URL('../src/ui/cellObjects.ts', import.meta.url), 'utf8');
		assert.ok(/Char\.isMob\(object\.mob\)/.test(bestiary), 'bestiary gate shares isMob');
		const halls = readFileSync(new URL('../src/scenes/dungeon/cityHallsTraps.ts', import.meta.url), 'utf8');
		//`cf9c3afe` converged disintegration onto the shared retarget seam: the range check
		//moved from an inline `Char.trueDistance` here into `pickTrapRetargetAt` (one ruler
		//for the trap strikes) - pin both halves of that route instead of the old call site.
		assert.ok(/scene\.pickTrapRetargetAt\(x, y, false\)/.test(halls), 'disintegration range rides the shared retarget picker');
		const envTraps = readFileSync(new URL('../src/scenes/dungeon/environmentFireTraps.ts', import.meta.url), 'utf8');
		assert.ok(/dist: Char\.trueDistance\(c, \{ x, y \}\)/.test(envTraps), 'disintegration range shares the Char ruler');
	});
}

// Self-run: `node tools/verifyCharState.mjs` transpiles the scene-free core into a temp tree
// (the same compile() scheme as verifyItemWorkflows) and runs every check.
{
	const out = mkdtempSync(join(tmpdir(), 'spd-charstate-'));
	writeFileSync(join(out, 'package.json'), '{"type":"commonjs"}');
	const target = join(out, 'charState.js');
	mkdirSync(dirname(target), { recursive: true });
	writeFileSync(target, ts.transpileModule(readFileSync(new URL('../src/simulation/charState.ts', import.meta.url), 'utf8'), {
		compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, rewriteRelativeImportExtensions: true },
	}).outputText);
	// Char.negativeBuffs is built from the MWL data module (leaf: no imports), so the
	// temp tree needs it beside charState for require('./mwlBuffDurations') to resolve.
	writeFileSync(join(out, 'mwlBuffDurations.js'), ts.transpileModule(readFileSync(new URL('../src/simulation/mwlBuffDurations.ts', import.meta.url), 'utf8'), {
		compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, rewriteRelativeImportExtensions: true },
	}).outputText);
	writeFileSync(join(out, 'harness.cjs'), 'module.exports = {};');
	const selfRequire = createRequire(join(out, 'harness.cjs'));
	let failed = 0;
	verifyCharState(selfRequire, (name, fn) => {
		try { fn(); console.log(`PASS ${name}`); }
		catch (error) { failed += 1; console.log(`FAIL ${name}: ${error.message}`); }
	});
	if (failed > 0) { console.log(`verifyCharState: ${failed} FAILED`); process.exit(1); }
	console.log('verifyCharState: OK');
}
