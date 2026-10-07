/**
 * Gear / shop-value parity (ROADMAP R013, inventory/equipment seam): diffs what the real Java item
 * classes report - dumped by `tools/parity/java/GearHarness.java` at tag v3.3.8 - against the port's
 * authored tables and shared pure formulas:
 *
 *   - melee weapons (31 classes x levels 0..6): tier (id suffix in `items.mwl`), `Weapon.ACC/DLY/RCH`,
 *     `min(lvl)`, `max(lvl)`, `defenseFactor(owner)`, `STRReq()` and `value()` against
 *     `weaponCombat()`, `meleeWeaponSTRReq()` and `itemValue('weaponReward')`;
 *   - armor (5 classes x levels 0..6): tier, `DRMin/DRMax(lvl)`, `STRReq()`, `value()` against
 *     `armorReductionRange()`, `armorSTRReq()` and `itemValue('armorReward')`;
 *   - missiles (15 classes x levels 0..3): tier, `min/max(lvl)`, `STRReq()`, `value()` against
 *     `MWL_MISSILE_BY_CLASS`, `missileDamageRange()`, `missileSTRReq()` and `itemValue(<missile id>)`;
 *   - consumable/bomb/food/stone/misc `value()` against `itemValue()` (the MWL `itemUnitValues` table).
 *
 *   node parityGearTrace.mjs --java <gear_java_out.txt> [--known tools/parity/gear-known.json] [--report <file>]
 *
 * No RNG is involved on either side, so every comparison is exact except the float32 `ACC` fields
 * (compared within 1e-6 relative). `gear-known.json` is the documented-differences allowlist keyed by
 * `<kind>.<Class>.<field>`; a documented entry that stops differing fails as stale, like the loot stage.
 * Exit code 1 on any undocumented difference, stale entry or Java-side error.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { ARMOR_TIER_BY_CLASS, WEAPON_TIER_BY_CLASS, armorReductionRange, weaponCombat } from '../src/items/catalog';
import { missileDamageRange } from '../src/items/missiles';
import { BUFF_DURATION, advanceBuffs, corrosionTick, oozeTickDamage, type BuffState } from '../src/simulation/buffs';
import type { SimulationRandom } from '../src/simulation/random';
import { SpdJavaRandom, spdScramble } from '../src/spdRng';
import { armorAugmentEvasionTerm, heroAttackDelay, heroDefenseSkill, scaledAttackSkill } from '../src/simulation/heroSkills';
import { itemValue } from '../src/items/shopPricing';
import { PROC_CHANCE_BY_CLASS } from '../src/simulation/procChances';
import { armorSTRReq, meleeWeaponSTRReq, missileSTRReq } from '../src/items/strReq';
import { MWL_MISSILE_BY_CLASS } from '../src/mwlContent';

interface JavaLine {
	kind?: string;
	cls?: string;
	lvl?: number;
	known?: boolean;
	error?: string;
	[field: string]: unknown;
}

/** Java buff class -> port buff id where it is not simply the lower-camel class name. */
const DURATION_PORT_ID: Readonly<Record<string, string>> = { MindVision: 'mindvision', SoulMark: 'soulmark' };

/** Java consumable class (relative to `items`) -> port item id. */
const UNIT_IDS: Readonly<Record<string, string>> = {
	'potions.PotionOfHealing': 'potionHealing', 'potions.PotionOfStrength': 'potionStrength',
	'potions.PotionOfLiquidFlame': 'potionFlame', 'potions.PotionOfMindVision': 'potionMindVision',
	'potions.PotionOfInvisibility': 'potionInvis', 'potions.PotionOfPurity': 'potionPurity',
	'potions.PotionOfLevitation': 'potionLevitation', 'potions.PotionOfExperience': 'potionExperience',
	'potions.PotionOfToxicGas': 'potionToxicGas', 'potions.PotionOfParalyticGas': 'potionParalyticGas',
	'potions.PotionOfHaste': 'potionHaste', 'potions.PotionOfFrost': 'potionFrost',
	'potions.exotic.PotionOfShroudingFog': 'potionShrouding', 'potions.exotic.PotionOfStormClouds': 'potionStormClouds',
	'potions.exotic.PotionOfCorrosiveGas': 'potionCorrosiveGas', 'potions.exotic.PotionOfSnapFreeze': 'potionSnapFreeze',
	'potions.exotic.PotionOfEarthenArmor': 'potionEarthenArmor', 'potions.exotic.PotionOfCleansing': 'potionCleansing',
	'potions.exotic.PotionOfDragonsBreath': 'potionDragonsBreath', 'potions.exotic.PotionOfDivineInspiration': 'potionDivineInspiration',
	'potions.exotic.PotionOfMastery': 'potionMastery', 'potions.exotic.PotionOfStamina': 'potionStamina',
	'potions.exotic.PotionOfMagicalSight': 'potionMagicalSight',
	'scrolls.ScrollOfIdentify': 'scrollIdentify', 'scrolls.ScrollOfRemoveCurse': 'scrollCleanse',
	'scrolls.ScrollOfRecharging': 'scrollRecharging', 'scrolls.ScrollOfTeleportation': 'scrollTeleportation',
	'scrolls.ScrollOfTerror': 'scrollTerror', 'scrolls.ScrollOfRetribution': 'scrollRetribution',
	'scrolls.ScrollOfLullaby': 'scrollLullaby', 'scrolls.ScrollOfMagicMapping': 'scrollMapping',
	'scrolls.ScrollOfMirrorImage': 'scrollMirror', 'scrolls.ScrollOfRage': 'scrollRage',
	'scrolls.exotic.ScrollOfAntiMagic': 'scrollAntiMagic', 'scrolls.exotic.ScrollOfChallenge': 'scrollChallenge',
	'scrolls.exotic.ScrollOfDivination': 'scrollDivination', 'scrolls.exotic.ScrollOfDread': 'scrollDread',
	'scrolls.exotic.ScrollOfEnchantment': 'scrollEnchantment', 'scrolls.exotic.ScrollOfForesight': 'scrollForesight',
	'scrolls.exotic.ScrollOfMetamorphosis': 'scrollMetamorphosis', 'scrolls.exotic.ScrollOfMysticalEnergy': 'scrollMysticalEnergy',
	'scrolls.exotic.ScrollOfPrismaticImage': 'scrollPrismatic', 'scrolls.exotic.ScrollOfPsionicBlast': 'scrollPsionicBlast',
	'scrolls.exotic.ScrollOfSirensSong': 'scrollSirensSong',
	'scrolls.ScrollOfUpgrade': 'scrollUpgrade', 'scrolls.ScrollOfTransmutation': 'scrollTransmutation',
	'food.Food': 'food', 'food.SmallRation': 'smallRation', 'food.Berry': 'berry', 'food.Blandfruit': 'blandfruit',
	'food.SupplyRation': 'supplyRation', 'food.PhantomMeat': 'phantomMeat', 'food.MysteryMeat': 'meat',
	'bombs.Bomb': 'bomb', 'bombs.Bomb.DoubleBomb': 'doubleBomb','bombs.Firebomb': 'fireBomb', 'bombs.FrostBomb': 'frostBomb', 'bombs.WoollyBomb': 'woollyBomb',
	'bombs.Noisemaker': 'noisemaker', 'bombs.FlashBangBomb': 'flashbang', 'bombs.SmokeBomb': 'smokeBomb',
	'bombs.RegrowthBomb': 'regrowthBomb', 'bombs.HolyBomb': 'holyBomb', 'bombs.ArcaneBomb': 'arcaneBomb',
	'bombs.ShrapnelBomb': 'shrapnelBomb',
	'stones.StoneOfAugmentation': 'stoneOfAugmentation', 'stones.StoneOfFear': 'stoneOfFear',
	'stones.StoneOfDeepSleep': 'stoneOfDeepSleep', 'stones.StoneOfShock': 'stoneOfShock',
	'stones.StoneOfBlast': 'stoneOfBlast', 'stones.StoneOfBlink': 'stoneOfBlink', 'stones.StoneOfClairvoyance': 'stoneOfClairvoyance',
	'Ankh': 'ankh', 'Honeypot': 'honeypot', 'Torch': 'torch', 'Stylus': 'stylus', 'Honeypot.ShatteredPot': 'shatteredPot',
};

const FLOAT_TOL = 1e-6;
/** `Hero.attackSkill` / `Hero.defenseSkill` field defaults (a fresh level-1 hero, `Hero.java`). */
const HERO_BASE_ATTACK_SKILL = 10;
const HERO_BASE_DEFENSE_SKILL = 5;

function readKnown(path: string | null): Record<string, string> {
	if (!path || !existsSync(path)) return {};
	return JSON.parse(readFileSync(path, 'utf8')) as Record<string, string>;
}

export function main(argv: string[]): number {
	const at = (flag: string): string | null => {
		const i = argv.indexOf(flag);
		return i >= 0 && i + 1 < argv.length ? argv[i + 1] : null;
	};
	const javaPath = at('--java');
	if (!javaPath) {
		console.error('usage: parityGearTrace.mjs --java <gear_java_out.txt> [--known <file>] [--report <file>]');
		return 2;
	}
	const known = readKnown(at('--known'));
	const reportPath = at('--report');
	const lines: JavaLine[] = readFileSync(javaPath, 'utf8').split('\n').map((l) => l.trim()).filter(Boolean).map((l) => JSON.parse(l) as JavaLine).filter((l) => l.kind !== undefined);

	const rows: string[] = [];
	const differences: string[] = [];
	const javaErrors: string[] = [];
	const knownUsed = new Set<string>();
	let compared = 0;
	let matched = 0;
	let documented = 0;

	/** Compares one field; the tolerance only applies to float32 fields. */
	const check = (kind: string, cls: string, lvl: number | undefined, field: string, java: number, port: number, float = false): void => {
		compared++;
		const same = float ? Math.abs(java - port) <= FLOAT_TOL * Math.max(1, Math.abs(java)) : java === port;
		const where = `${kind}.${cls}.${field}`;
		const label = `${where}${lvl === undefined ? '' : `[lvl ${lvl}]`}`;
		if (same) { matched++; rows.push(`ok\t${label}\t${java}`); return; }
		if (where in known) { documented++; knownUsed.add(where); rows.push(`known\t${label}\tjava=${java}\tport=${port}`); return; }
		differences.push(`${label}: java ${java} vs port ${port}`);
		rows.push(`DIFF\t${label}\tjava=${java}\tport=${port}`);
	};

	for (const line of lines) {
		const kind = line.kind!;
		const cls = line.cls!;
		if (line.error) { javaErrors.push(`${kind}.${cls}: Java threw ${line.error}`); continue; }
		const n = (field: string): number => line[field] as number;
		const lvl = line.lvl;
		if (kind === 'melee') {
			const key = cls.toLowerCase();
			const tier = WEAPON_TIER_BY_CLASS[key];
			if (tier === undefined) { differences.push(`melee.${cls}: no port weapon id (WEAPON_TIER_BY_CLASS)`); continue; }
			check(kind, cls, undefined, 'tier', n('tier'), tier);
			// Feed Java's own tier on, so one wrong tier row does not cascade through every other field.
			const combat = weaponCombat(key, n('tier'), lvl!);
			check(kind, cls, lvl, 'min', n('min'), combat.min);
			check(kind, cls, lvl, 'max', n('max'), combat.max);
			check(kind, cls, lvl, 'acc', n('acc'), combat.accuracy, true);
			check(kind, cls, lvl, 'dly', n('dly'), combat.delay, true);
			check(kind, cls, lvl, 'rch', n('rch'), combat.reach);
			if (n('defense') !== -2147483648) check(kind, cls, lvl, 'defense', n('defense'), combat.defense);
			check(kind, cls, lvl, 'str', n('str'), meleeWeaponSTRReq(key, n('tier'), lvl!));
			check(kind, cls, lvl, 'value', n('value'), itemValue('weaponReward', 1, true, { tier: n('tier'), level: lvl }));
		} else if (kind === 'armor') {
			const key = cls.toLowerCase();
			const tier = ARMOR_TIER_BY_CLASS[key];
			if (tier === undefined) { differences.push(`armor.${cls}: no port armor id (ARMOR_TIER_BY_CLASS)`); continue; }
			check(kind, cls, undefined, 'tier', n('tier'), tier);
			const [drMin, drMax] = armorReductionRange(n('tier'), lvl!);
			check(kind, cls, lvl, 'drmin', n('drmin'), drMin);
			check(kind, cls, lvl, 'drmax', n('drmax'), drMax);
			check(kind, cls, lvl, 'str', n('str'), armorSTRReq(n('tier'), lvl!));
			check(kind, cls, lvl, 'value', n('value'), itemValue('armorReward', 1, true, { tier: n('tier'), level: lvl }));
		} else if (kind === 'missile') {
			const def = MWL_MISSILE_BY_CLASS.get(cls);
			if (!def) { differences.push(`missile.${cls}: no port missile definition`); continue; }
			check(kind, cls, undefined, 'tier', n('tier'), def.tier);
			const [min, max] = missileDamageRange(cls, lvl!);
			check(kind, cls, lvl, 'min', n('min'), min);
			check(kind, cls, lvl, 'max', n('max'), max);
			check(kind, cls, lvl, 'str', n('str'), missileSTRReq(n('tier'), lvl!));
			check(kind, cls, lvl, 'value', n('value'), itemValue(def.id, 1, true, { level: lvl }));
		} else if (kind === 'herodef') {
			//`Hero.defenseSkill()` with a real armor worn: base `defenseSkill` 5, `Armor.evasionFactor()` (strength divisor, augment term), `Math.round`.
			const tier = ARMOR_TIER_BY_CLASS[cls.toLowerCase()];
			if (tier === undefined) { differences.push(`herodef.${cls}: no port armor id (ARMOR_TIER_BY_CLASS)`); continue; }
			const augment = String(line.augment).toLowerCase() as 'evasion' | 'defense' | 'none';
			const req = armorSTRReq(tier, lvl!);
			check(kind, cls, lvl, `strreq@${augment}`, n('strreq'), req);
			check(kind, cls, lvl, `defense@${augment}/str${n('str')}`, n('defense'),
				heroDefenseSkill({ evasion: HERO_BASE_DEFENSE_SKILL, armorEncumbrance: req - n('str'), augmentTerm: armorAugmentEvasionTerm(augment, lvl!) }));
		} else if (kind === 'herowep') {
			//`Hero.attackSkill()` (base 10, `Weapon.accuracyFactor()`) and `Hero.attackDelay()` (`Weapon.delayFactor()`: DLY, augment, 1.2^enc).
			const key = cls.toLowerCase();
			const tier = WEAPON_TIER_BY_CLASS[key];
			if (tier === undefined) { differences.push(`herowep.${cls}: no port weapon id (WEAPON_TIER_BY_CLASS)`); continue; }
			const augment = String(line.augment).toLowerCase() as 'speed' | 'damage' | 'none';
			const combat = weaponCombat(key, tier, lvl!);
			const enc = meleeWeaponSTRReq(key, tier, lvl!) - n('str');
			const where = `@${augment}/str${n('str')}`;
			check(kind, cls, lvl, `skill${where}`, n('skill'), scaledAttackSkill(HERO_BASE_ATTACK_SKILL, combat.accuracy, enc));
			check(kind, cls, lvl, `delay${where}`, n('delay'), heroAttackDelay({ dly: combat.delay, augment, encumbrance: enc }), true);
		} else if (kind === 'tick') {
			//`Poison.act()` / `Bleeding.act()` / `Burning.act()` on a non-hero target: per-tick damage until the buff detaches, from the port's
			//production `advanceBuffs()` over a `Random.java`-formula adapter seeded like `pushGenerator(seed)`.
			const javaTicks = line.ticks as number[];
			const seed = line.seed === undefined ? 0n : BigInt(line.seed as number);
			if (cls === 'Ooze' || cls === 'Corrosion') {
				//`Ooze.act()` / `Corrosion.act()`: the port's shared closed-form helpers (`simulation/buffs.ts`), the same ones the scene calls.
				const oozeRng = new SpdJavaRandom(spdScramble(seed));
				const portTicks: number[] = [];
				if (cls === 'Ooze') {
					for (let left = BUFF_DURATION.ooze; left > 0; left--) portTicks.push(oozeTickDamage(n('param'), () => oozeRng.nextInt(2) === 0));
				} else {
					let damage = n('start');
					for (let left = 12; left > 0; left--) { const t = corrosionTick(damage, n('param')); portTicks.push(t.dealt); damage = t.next; }
				}
				const label = `${cls}.${line.param}${line.seed === undefined ? `@start${line.start}` : `@seed${line.seed}`}`;
				check(kind, label, undefined, 'ticks', javaTicks.length, portTicks.length);
				javaTicks.forEach((dmg, i) => check(kind, label, undefined, `tick${i}`, dmg, portTicks[i] ?? -1));
				continue;
			}
			const rng = new SpdJavaRandom(spdScramble(seed));
			const random: SimulationRandom = {
				float: (max) => rng.nextFloat() * max, normalRange: () => { throw new Error('unused'); },
				range: () => { throw new Error('unused'); }, int: () => { throw new Error('unused'); }, chance: () => { throw new Error('unused'); },
			};
			const id = cls === 'Poison' ? 'poison' : cls === 'Bleeding' ? 'bleeding' : 'burning';
			let buffs: BuffState = { [id]: id === 'burning' ? BUFF_DURATION.burning : n('param') } as BuffState;
			const depth = id === 'burning' ? n('param') : 1;
			const portTicks: number[] = [];
			for (let i = 0; i < 40 && buffs[id] !== undefined; i++) {
				const result = advanceBuffs(buffs, random, depth);
				portTicks.push(result.damage);
				buffs = result.buffs;
			}
			const label = `${cls}.${line.param}${line.seed === undefined ? '' : `@seed${line.seed}`}`;
			check(kind, label, undefined, 'ticks', javaTicks.length, portTicks.length);
			javaTicks.forEach((dmg, i) => check(kind, label, undefined, `tick${i}`, dmg, portTicks[i] ?? -1));
		} else if (kind === 'duration') {
			//The `DURATION` constant each real buff class declares (`null`: the class has none, Java takes it from the call site) against
			//the port's default-grant table `BUFF_DURATION`. A port id that is absent is informational, not a difference.
			if (line.value === null) continue;
			const id = DURATION_PORT_ID[cls] ?? cls.charAt(0).toLowerCase() + cls.slice(1);
			const portValue = (BUFF_DURATION as Record<string, number | undefined>)[id];
			if (portValue === undefined) { rows.push(`skip\tduration.${cls}\tjava=${n('value')}\t(no port buff id ${id})`); continue; }
			check(kind, cls, undefined, 'value', n('value'), portValue);
		} else if (kind === 'enchproc') {
			//`Weapon.Enchantment.proc()` / `Armor.Glyph.proc()` decisions: Java ran the real proc under `Random.pushGenerator(seed)` for seeds 1..N and reported
			//whether it did anything (see `GearHarness.enchProcLines`); every proc here opens with one `Random.Float() < chance`, so the port's decision for a seed is
			//that seed's first float against `PROC_CHANCE_BY_CLASS` (the same functions the scene rolls) at multiplier 1 and the harness hero's HP.
			const chanceOf = PROC_CHANCE_BY_CLASS[cls];
			if (!chanceOf) { differences.push(`enchproc.${cls}: no port proc chance (PROC_CHANCE_BY_CLASS)`); continue; }
			const bits = String(line.bits);
			const hurt = line.variant === 'lowhp';
			const chance = Math.fround(chanceOf({ level: lvl!, multiplier: 1, hp: hurt ? 10 : 20, maxHp: 20 }));
			let mismatches = 0;
			let firstMismatch = 0;
			for (let seed = 1; seed <= bits.length; seed++) {
				const first = new SpdJavaRandom(spdScramble(BigInt(seed))).nextFloat();
				const port = Math.fround(first) < chance ? 1 : 0;
				if (port !== Number(bits[seed - 1])) { if (mismatches === 0) firstMismatch = seed; mismatches++; }
			}
			const label = `${cls}${line.variant ? `/${line.variant}` : ''}`;
			check(kind, label, lvl, `procBits(${bits.length} seeds, chance ${chance.toFixed(4)}${mismatches ? `, first mismatch seed ${firstMismatch}` : ''})`, 0, mismatches);
		} else if (kind === 'unit') {
			const id = UNIT_IDS[cls];
			if (!id) { differences.push(`unit.${cls}: no port id mapping in parityGearTrace.ts`); continue; }
			check(kind, `${cls}${line.known ? '(known)' : ''}`, undefined, 'value', n('value'), itemValue(id, 1, line.known === true));
		}
	}

	const stale = Object.keys(known).filter((k) => !knownUsed.has(k));
	const summary = `gear parity: ${compared} fields over ${lines.length} Java lines - ${matched} match, ${documented} documented, ${differences.length} undocumented, ${javaErrors.length} java errors`;
	console.log(summary);
	for (const d of differences) console.log('DIFF ' + d);
	for (const e of javaErrors) console.log('JAVA-ERROR ' + e);
	for (const s of stale) console.log('STALE-KNOWN ' + s);
	if (reportPath) writeFileSync(reportPath, `${summary}\n${rows.join('\n')}\n`);
	return differences.length === 0 && javaErrors.length === 0 && stale.length === 0 ? 0 : 1;
}

process.exit(main(process.argv.slice(2)));
