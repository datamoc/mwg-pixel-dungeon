/**
 * R013 `cleric` parity stage, TypeScript half: compares the `ClericSpellHarness`
 * Java dump (every `ClericSpell.chargeUse(hero)` across talent ranks 0-3 plus the
 * Trinity imbue spells' public static level/duration helpers, tag `v3.3.8`, on a
 * headless hero with injected talent points) against the production seams in
 * `src/simulation/clericSpells.ts` - the same cost/formula functions the tome
 * window prices its rows with.
 *
 * What is gated: each spell's charge cost at every rank (including HolyIntuition's
 * rank-dependent `4 - points` and the Trinity imbue spells' 2/3/4), and the four
 * Trinity statics (`BodyForm.duration()`'s `round(13.33 + 6.67*points)`,
 * `MindForm.itemLevel()`'s `2 + points`, `SpiritForm.ringLevel()`'s `points` and
 * `artifactLevel()`'s `2 + 2*points`). No RNG anywhere: the dump is a pure
 * formula readout, so every case must match exactly.
 *
 * The bare-hero shape is deliberate: the rank-dependent chargeUse overrides that
 * read buffs (Stasis's free recast while a StasisBuff runs, GuidingLight's free
 * priest cast on a fresh cooldown, Flash's rising cost inside an AscendedForm)
 * are covered by the unit pins in `tools/verifyClericSpells.mjs`, which assert
 * the same sources this stage runs.
 *
 * Usage (wired into `tools/parity/run-parity.mjs --stage cleric`):
 *   node tools/scratch/parityClericSpellsTrace.mjs --java <dump>
 */
import { readFileSync } from 'node:fs';
import {
	TOME_SPELL_COST, AURA_COST, BEAMING_RAY_COST, BLESS_COST, BODY_FORM_COST, CLEANSE_COST,
	DIVINE_INTERVENTION_COST, DIVINE_SENSE_COST, HALLOWED_GROUND_COST, HOLY_LANCE_COST,
	JUDGEMENT_COST, LAY_ON_HANDS_COST, LIFE_LINK_COST, MIND_FORM_COST, PRAYER_COST,
	RADIANCE_COST, SHIELD_OF_LIGHT_COST, SMITE_COST, SPIRIT_FORM_COST, STASIS_COST,
	SUNRAY_COST, WALL_OF_LIGHT_COST, flashCost, holyIntuitionCost, recallInscriptionCost,
	trinityBodyDuration, trinityMindItemLevel, trinitySpiritArtifactLevel, trinitySpiritRingLevel,
} from '../src/simulation/clericSpells';

/** The Java class name -> the port's charge-cost seam, at the spell's gating rank. */
const CHARGE_BY_SPELL: Record<string, (rank: number) => number> = {
	GuidingLight: () => TOME_SPELL_COST.guidingLight,
	HolyWeapon: () => TOME_SPELL_COST.holyWeapon,
	HolyWard: () => TOME_SPELL_COST.holyWard,
	HolyIntuition: (rank) => holyIntuitionCost(rank),
	ShieldOfLight: () => SHIELD_OF_LIGHT_COST,
	RecallInscription: () => recallInscriptionCost(undefined),
	Sunray: () => SUNRAY_COST,
	DivineSense: () => DIVINE_SENSE_COST,
	BlessSpell: () => BLESS_COST,
	Cleanse: () => CLEANSE_COST,
	Radiance: () => RADIANCE_COST,
	Smite: () => SMITE_COST,
	LayOnHands: () => LAY_ON_HANDS_COST,
	AuraOfProtection: () => AURA_COST,
	WallOfLight: () => WALL_OF_LIGHT_COST,
	HolyLance: () => HOLY_LANCE_COST,
	HallowedGround: () => HALLOWED_GROUND_COST,
	MnemonicPrayer: () => PRAYER_COST,
	DivineIntervention: () => DIVINE_INTERVENTION_COST,
	Judgement: () => JUDGEMENT_COST,
	Flash: () => flashCost(0),
	BodyForm: () => BODY_FORM_COST,
	MindForm: () => MIND_FORM_COST,
	SpiritForm: () => SPIRIT_FORM_COST,
	BeamingRay: () => BEAMING_RAY_COST,
	LifeLinkSpell: () => LIFE_LINK_COST,
	Stasis: () => STASIS_COST,
};

interface SpellLine {
	spell: string;
	rank: number;
	chargeUse: number;
}

interface TrinityLine {
	rank: number;
	bodyDuration: number;
	mindItemLevel: number;
	spiritRingLevel: number;
	spiritArtifactLevel: number;
}

function parseDump(text: string): { spells: SpellLine[]; trinity: TrinityLine[] } {
	const spells: SpellLine[] = [];
	const trinity: TrinityLine[] = [];
	for (const line of text.split('\n')) {
		const spellMatch = /^spell=(\S+) rank=(\d+) chargeUse=([\d.]+)$/.exec(line);
		if (spellMatch) {
			spells.push({ spell: spellMatch[1]!, rank: Number(spellMatch[2]!), chargeUse: Number(spellMatch[3]!) });
			continue;
		}
		const trinityMatch = /^trinity rank=(\d+) bodyDuration=(\d+) mindItemLevel=(\d+) spiritRingLevel=(\d+) spiritArtifactLevel=(\d+)$/.exec(line);
		if (trinityMatch) {
			trinity.push({
				rank: Number(trinityMatch[1]!),
				bodyDuration: Number(trinityMatch[2]!),
				mindItemLevel: Number(trinityMatch[3]!),
				spiritRingLevel: Number(trinityMatch[4]!),
				spiritArtifactLevel: Number(trinityMatch[5]!),
			});
		}
	}
	return { spells, trinity };
}

function main(): void {
	const javaArg = process.argv.indexOf('--java');
	if (javaArg < 0 || process.argv.length <= javaArg + 1) {
		console.error('usage: parityClericSpellsTrace.mjs --java <cleric_spell_java_out.txt>');
		process.exit(2);
	}
	const { spells, trinity } = parseDump(readFileSync(process.argv[javaArg + 1]!, 'utf8'));
	if (spells.length === 0 || trinity.length === 0) {
		console.error('cleric parity: the Java dump parsed empty - is this the ClericSpellHarness output?');
		process.exit(2);
	}
	let mismatches = 0;
	let cases = 0;
	for (const line of spells) {
		cases++;
		const seam = CHARGE_BY_SPELL[line.spell];
		if (seam === undefined) {
			console.log(`FAIL spell=${line.spell} rank=${line.rank}: no port cost seam for this Java spell class`);
			mismatches++;
			continue;
		}
		const port = seam(line.rank);
		if (port !== line.chargeUse) {
			console.log(`FAIL spell=${line.spell} rank=${line.rank}: java chargeUse=${line.chargeUse} port=${port}`);
			mismatches++;
		} else {
			console.log(`ok spell=${line.spell} rank=${line.rank} chargeUse=${line.chargeUse}`);
		}
	}
	for (const line of trinity) {
		cases++;
		const expected: TrinityLine = {
			rank: line.rank,
			bodyDuration: trinityBodyDuration(line.rank),
			mindItemLevel: trinityMindItemLevel(line.rank),
			spiritRingLevel: trinitySpiritRingLevel(line.rank),
			spiritArtifactLevel: trinitySpiritArtifactLevel(line.rank),
		};
		const fields: (keyof TrinityLine)[] = ['bodyDuration', 'mindItemLevel', 'spiritRingLevel', 'spiritArtifactLevel'];
		const bad = fields.filter((f) => expected[f] !== line[f]);
		if (bad.length > 0) {
			for (const f of bad) {
				console.log(`FAIL trinity rank=${line.rank} ${f}: java=${line[f]} port=${expected[f]}`);
				mismatches++;
			}
		} else {
			console.log(`ok trinity rank=${line.rank} bodyDuration=${line.bodyDuration} mindItemLevel=${line.mindItemLevel} spiritRingLevel=${line.spiritRingLevel} spiritArtifactLevel=${line.spiritArtifactLevel}`);
		}
	}
	console.log(`cleric spell parity: ${cases - mismatches}/${cases} cases match`);
	if (mismatches > 0) process.exit(1);
}

main();
