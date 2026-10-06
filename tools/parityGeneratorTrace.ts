/**
 * Standalone `Generator` item-stream parity (ROADMAP R013): diffs what the real Java `Generator.random()` and `Generator.random(Category)` produce - dumped by
 * `tools/parity/java/GeneratorHarness.java` at tag v3.3.8 - against this port's `generatorFullReset()` / `generatorRandom()` / `randomCategory()`.
 *
 *   node parityGeneratorTrace.mjs --java <generator_java_out.txt> [--known tools/parity/generator-known.json] [--report <file>]
 *
 * Both sides push the same seed (`SpdRandom.pushGenerator` applies the same MX3 scramble as `Random.pushGenerator`), run `fullReset()`, set the depth, and draw
 * the same count of items; each item carries its class, `level()`, `cursed`, the good-enchant/glyph flag and (gold only) the quantity. Every field compared is a
 * product of the draws, so one wrong deck table, category weight or `Item.random()` pattern desynchronises the stream from that item on: the report names the
 * first diverging item of each stream and counts the rest as consequences rather than separate findings. `generator-known.json` documents differences by
 * stream key with the stale-entry check the other stages use. Exit code 1 on an undocumented difference, a stale entry or a Java-side error.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { Cat, generatorFullReset, generatorRandom, randomCategory, setGeneratorDepth, type GenItem } from '../src/items/generator';
import { SpdRandom } from '../src/spdRng';

interface JavaItem { cls: string; level: number; cursed: boolean; good: boolean; qty: number }
interface JavaLine { kind: string; seed: number; depth: number; cat?: string; items?: JavaItem[]; error?: string }

/** Java `Generator.Category` constant -> the port's `Cat`. */
const CAT_BY_NAME: Readonly<Record<string, Cat>> = {
	WEAPON: Cat.WEAPON, WEP_T1: Cat.WEP_T1, WEP_T2: Cat.WEP_T2, WEP_T3: Cat.WEP_T3, WEP_T4: Cat.WEP_T4, WEP_T5: Cat.WEP_T5, ARMOR: Cat.ARMOR,
	MISSILE: Cat.MISSILE, MIS_T1: Cat.MIS_T1, MIS_T2: Cat.MIS_T2, MIS_T3: Cat.MIS_T3, MIS_T4: Cat.MIS_T4, MIS_T5: Cat.MIS_T5,
	WAND: Cat.WAND, RING: Cat.RING, ARTIFACT: Cat.ARTIFACT, FOOD: Cat.FOOD, POTION: Cat.POTION, SEED: Cat.SEED, SCROLL: Cat.SCROLL, STONE: Cat.STONE, GOLD: Cat.GOLD,
};

function readKnown(path: string | null): Record<string, string> {
	if (!path || !existsSync(path)) return {};
	return JSON.parse(readFileSync(path, 'utf8')) as Record<string, string>;
}

/** The port names a generated seed by its lower-camel plant (`Sorrowmoss$Seed` -> `sorrowmoss`); every other Java class keeps its simple name. */
function portClass(javaCls: string): string {
	const seed = /^(\w)(\w*)\$Seed$/.exec(javaCls);
	return seed ? seed[1].toLowerCase() + seed[2] : javaCls;
}

function describeFields(i: JavaItem, gold: boolean): string {
	return `${i.cls} lvl${i.level} cursed=${i.cursed} good=${i.good}${gold ? ` qty${i.qty}` : ''}`;
}

export function main(argv: string[]): number {
	const at = (flag: string): string | null => {
		const i = argv.indexOf(flag);
		return i >= 0 && i + 1 < argv.length ? argv[i + 1] : null;
	};
	const javaPath = at('--java');
	if (!javaPath) { console.error('usage: parityGeneratorTrace.mjs --java <generator_java_out.txt> [--known <file>] [--report <file>]'); return 2; }
	const known = readKnown(at('--known'));
	const reportPath = at('--report');
	const lines = readFileSync(javaPath, 'utf8').split('\n').map((l) => l.trim()).filter(Boolean).map((l) => JSON.parse(l) as JavaLine).filter((l) => l.kind !== undefined);

	const rows: string[] = [];
	const differences: string[] = [];
	const javaErrors: string[] = [];
	const knownUsed = new Set<string>();
	let streams = 0;
	let itemsCompared = 0;
	let documented = 0;

	for (const line of lines) {
		const key = `${line.kind === 'category' ? line.cat : 'random'}@${line.seed}:${line.depth}`;
		if (line.kind === 'error' || line.error) { javaErrors.push(`${key}: ${line.error}`); continue; }
		const java = line.items!;
		SpdRandom.pushGenerator(BigInt(line.seed));
		const port: GenItem[] = [];
		try {
			generatorFullReset();
			setGeneratorDepth(line.depth);
			for (let i = 0; i < java.length; i++) port.push(line.kind === 'category' ? randomCategory(CAT_BY_NAME[line.cat!]) : generatorRandom());
		} finally {
			SpdRandom.popGenerator();
		}
		streams++;
		let diverged = false;
		for (let i = 0; i < java.length; i++) {
			itemsCompared++;
			const j = java[i];
			const p = port[i];
			const gold = j.cls === 'Gold';
			const portFields: JavaItem = { cls: p.cls, level: p.level, cursed: p.cursed, good: p.hasGoodEnchant, qty: gold ? p.quantity : j.qty };
			const same = portClass(j.cls) === portFields.cls && j.level === portFields.level && j.cursed === portFields.cursed && j.good === portFields.good && j.qty === portFields.qty;
			if (same) continue;
			const label = `${key} item ${i}: java ${describeFields(j, gold)} vs port ${describeFields(portFields, gold)}`;
			diverged = true;
			//A documented difference is keyed by the exact stream or, as `<category>@*`, by every stream of one category.
			const wildcard = `${key.split('@')[0]}@*`;
			const knownKey = key in known ? key : wildcard in known ? wildcard : undefined;
			if (knownKey !== undefined) { documented++; knownUsed.add(knownKey); rows.push(`known\t${label}`); } else { differences.push(label); rows.push(`DIFF\t${label}`); }
			break; //the stream is desynchronised from here on; later items are consequences
		}
		if (!diverged) rows.push(`ok\t${key}\t${java.length} items`);
	}

	const stale = Object.keys(known).filter((k) => !knownUsed.has(k));
	const summary = `generator parity: ${streams} streams, ${itemsCompared} items walked - ${streams - differences.length - documented} streams identical, ${documented} documented, ${differences.length} undocumented, ${javaErrors.length} java errors`;
	console.log(summary);
	for (const d of differences.slice(0, 40)) console.log('DIFF ' + d);
	if (differences.length > 40) console.log(`... and ${differences.length - 40} more (see the report)`);
	for (const e of javaErrors) console.log('JAVA-ERROR ' + e);
	for (const s of stale) console.log('STALE-KNOWN ' + s);
	if (reportPath) writeFileSync(reportPath, `${summary}\n${rows.join('\n')}\n`);
	return differences.length === 0 && javaErrors.length === 0 && stale.length === 0 ? 0 : 1;
}

process.exit(main(process.argv.slice(2)));
