/**
 * Hero-gear parity (ROADMAP R013): diffs what Java's own hero-gear formulas answer - the
 * STR-requirement grid of every weapon/armor tier (plus the Greataxe/Pickaxe overrides and
 * MissileWeapon's -1, with and without the mastery bonus), every armor tier's
 * DRMin/DRMax across all three augments, and the encumbrance powers
 * (`1.5^enc` / `1.2^enc` / the `2*enc` dr penalty) - dumped by
 * `tools/parity/java/HeroGearHarness.java` - against this port's pure gear seams:
 *
 *  - `items/strReq.ts`: `weaponSTRReq`/`meleeWeaponSTRReq`/`missileSTRReq`/`armorSTRReq`
 *    and `accuracyDivisor`/`delayMultiplier`/`drPenalty` (the same formulas the scene's
 *    `strengthGear.ts` reads off the hero's live gear);
 *  - `items/catalog.ts`'s `armorReductionRange` (the MWL `armorReduction` formula) for the
 *    unaugmented armor range, and `coreSpawnTiles.ts`'s augmented-armor formula mirrored
 *    here with its citation (the scene computes it inline at `this.hero.armor`).
 *
 *   node parityHeroGearTrace.mjs --java <herogear_java_out.txt> [--report <file>]
 *   node parityHeroGearTrace.mjs check        # hand-computed self-tests, no Java needed
 *
 * Every integer case (STRReq, DRMin/DRMax, drPenalty) must match exactly - these are pure
 * integer formulas, so any difference is a real formula divergence, and there is no
 * known-differences allowlist to hide one in. The two `Math.pow` encumbrance doubles are
 * compared two-tier like the loot stage: identical bits, or relative error <= 1e-9 (Java's
 * libm and V8's may disagree on the last ulp of `pow(1.2, n)`).
 * Exit code 1 on any mismatch or Java-side error row.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { accuracyDivisor, armorSTRReq, delayMultiplier, drPenalty, meleeWeaponSTRReq, missileSTRReq, weaponSTRReq } from '../src/items/strReq';
import { armorReductionRange } from '../src/items/catalog';

interface StrreqRow { kind: 'strreq'; cat: string; cls: string; tier: number; lvl: number; mastery: boolean; value: number }
interface ArmorDrRow { kind: 'armor-dr'; cls: string; tier: number; augment: string; lvl: number; min: number; max: number }
interface EncRow { kind: 'enc-factor'; enc: number; accDiv: number; delayMul: number; drPenalty: number }
type JavaRow = StrreqRow | ArmorDrRow | EncRow | { kind: string; error?: string };

const POW_TOL = 1e-9;

/** `coreSpawnTiles.ts`'s augmented-armor formula (tag `v3.3.8`), mirrored with its citation:
 *  `max = tier*(2+lvl) + augment.defenseFactor(lvl)` (DEFENSE `+(2+lvl)`, EVASION `-(2+lvl)`),
 *  a max below the level collapses to `trunc((lvl - max + 1)/2)`, `min = lvl >= max ? lvl-max : lvl`. */
function augmentedArmorRange(tier: number, lvl: number, augment: 'defense' | 'evasion' | 'none'): [number, number] {
	const defenseFactor = augment === 'defense' ? 2 + lvl : augment === 'evasion' ? -(2 + lvl) : 0;
	let max = tier * (2 + lvl) + defenseFactor;
	if (lvl > max) max = Math.trunc((lvl - max + 1) / 2);
	return [lvl >= max ? lvl - max : lvl, max];
}

/** The port's answer for one Java `armor-dr` row. */
function portArmorDr(row: ArmorDrRow): [number, number] {
	if (row.augment === 'NONE') return armorReductionRange(row.tier, row.lvl);
	return augmentedArmorRange(row.tier, row.lvl, row.augment.toLowerCase() as 'defense' | 'evasion');
}

function portStrreq(row: StrreqRow): number {
	switch (row.cat) {
		case 'weapon': return weaponSTRReq(row.tier, row.lvl, row.mastery);
		case 'weapon-override':
			return meleeWeaponSTRReq(row.cls.toLowerCase(), row.tier, row.lvl, row.mastery);
		case 'missile': return missileSTRReq(row.tier, row.lvl, row.mastery);
		case 'armor': return armorSTRReq(row.tier, row.lvl, row.mastery);
		default: throw new Error(`unknown strreq cat: ${row.cat}`);
	}
}

function nearPow(javaValue: number, portValue: number): boolean {
	return javaValue === portValue || Math.abs(javaValue - portValue) <= POW_TOL * Math.max(1, Math.abs(javaValue));
}

/** Hand-computed pins for the port's own seams - run without any Java dump. */
function selfCheck(): number {
	const failures: string[] = [];
	const expect = (label: string, actual: number, wanted: number): void => {
		if (actual !== wanted) failures.push(`${label}: got ${actual}, want ${wanted}`);
	};
	//Weapon.STRReq (tier 1): 10 at +0, 9 at +1, 8 at +3, 7 at +6 ("decreases at +1,+3,+6,...");
	expect('weaponSTRReq(1,0)', weaponSTRReq(1, 0), 10);
	expect('weaponSTRReq(1,1)', weaponSTRReq(1, 1), 9);
	expect('weaponSTRReq(1,3)', weaponSTRReq(1, 3), 8);
	expect('weaponSTRReq(1,6)', weaponSTRReq(1, 6), 7);
	//Tier 5 at +10: 18 - trunc(trunc(sqrt(81)-1)/2) = 18 - 4.
	expect('weaponSTRReq(5,10)', weaponSTRReq(5, 10), 14);
	expect('weaponSTRReq(5,10,mastery)', weaponSTRReq(5, 10, true), 12);
	//Armor tier 5: Math.round(5*2) = the same 18.
	expect('armorSTRReq(5,0)', armorSTRReq(5, 0), 18);
	//Greataxe: tier+1 (20 base); Pickaxe: super + 2.
	expect('greataxe', meleeWeaponSTRReq('greataxe', 5, 0), 20);
	expect('pickaxe', meleeWeaponSTRReq('pickaxe', 2, 0), 14);
	//MissileWeapon: one less than the tier.
	expect('missileSTRReq(1,0)', missileSTRReq(1, 0), 9);
	//The unaugmented armor range: min = lvl, max = tier*(2+lvl) (MWL armorReduction).
	const [dMin, dMax] = armorReductionRange(3, 2);
	expect('armorReductionRange(3,2).min', dMin, 2);
	expect('armorReductionRange(3,2).max', dMax, 12);
	//The EVASION collapse on tier 1 at +1: max = 3 - 3 = 0 -> ((1-0)+1)/2 = 1, min = 1-1 = 0.
	const [eMin, eMax] = augmentedArmorRange(1, 1, 'evasion');
	expect('augmentedArmorRange(1,1,evasion).max', eMax, 1);
	expect('augmentedArmorRange(1,1,evasion).min', eMin, 0);
	//The encumbrance powers and the dr penalty.
	expect('drPenalty(3)', drPenalty(3), 6);
	if (Math.abs(accuracyDivisor(3) - 3.375) > 1e-12) failures.push('accuracyDivisor(3) != 3.375');
	if (Math.abs(delayMultiplier(2) - 1.44) > 1e-12) failures.push('delayMultiplier(2) != 1.44');
	for (const f of failures) console.error(`FAIL ${f}`);
	console.log(failures.length === 0 ? 'herogear TS self-checks passed' : `${failures.length} self-check failures`);
	return failures.length === 0 ? 0 : 1;
}

export function main(argv: string[]): number {
	if (argv[0] === 'check') return selfCheck();
	const javaFile = argv[argv.indexOf('--java') + 1];
	if (!javaFile || !existsSync(javaFile)) {
		console.error('usage: parityHeroGearTrace.mjs --java <herogear_java_out.txt> [--report <file>] | check');
		return 1;
	}
	const reportFile = argv[argv.indexOf('--report') + 1] ?? null;

	const lines = readFileSync(javaFile, 'utf8').split('\n').filter((l) => l.trim().startsWith('{'));
	const rows: JavaRow[] = [];
	for (const line of lines) {
		try { rows.push(JSON.parse(line) as JavaRow); } catch { rows.push({ kind: 'parse-error', error: line.slice(0, 120) }); }
	}

	const mismatches: string[] = [];
	let compared = 0;
	for (const row of rows) {
		if (row.kind === 'strreq') {
			const r = row as StrreqRow;
			const port = portStrreq(r);
			compared++;
			if (port !== r.value) mismatches.push(`strreq ${r.cat}/${r.cls} lvl ${r.lvl} mastery ${r.mastery}: java ${r.value}, port ${port}`);
		} else if (row.kind === 'armor-dr') {
			const r = row as ArmorDrRow;
			const [pMin, pMax] = portArmorDr(r);
			compared++;
			if (pMin !== r.min || pMax !== r.max) mismatches.push(`armor-dr ${r.cls} ${r.augment} lvl ${r.lvl}: java [${r.min},${r.max}], port [${pMin},${pMax}]`);
		} else if (row.kind === 'enc-factor') {
			const r = row as EncRow;
			compared++;
			const problems: string[] = [];
			if (!nearPow(r.accDiv, accuracyDivisor(r.enc))) problems.push(`accDiv java ${r.accDiv}, port ${accuracyDivisor(r.enc)}`);
			if (!nearPow(r.delayMul, delayMultiplier(r.enc))) problems.push(`delayMul java ${r.delayMul}, port ${delayMultiplier(r.enc)}`);
			if (drPenalty(r.enc) !== r.drPenalty) problems.push(`drPenalty java ${r.drPenalty}, port ${drPenalty(r.enc)}`);
			if (problems.length > 0) mismatches.push(`enc-factor ${r.enc}: ${problems.join('; ')}`);
		} else if ('error' in row && row.error) {
			mismatches.push(`java error row: ${row.error}`);
		}
	}

	const report = [
		`herogear parity: ${compared} cases compared, ${mismatches.length} mismatches`,
		...mismatches.slice(0, 40),
	].join('\n');
	if (reportFile) writeFileSync(reportFile, report + '\n');
	console.log(report);
	return mismatches.length === 0 ? 0 : 1;
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, '/')}` || process.argv[1]?.endsWith('parityHeroGearTrace.mjs')) {
	process.exit(main(process.argv.slice(2)));
}
