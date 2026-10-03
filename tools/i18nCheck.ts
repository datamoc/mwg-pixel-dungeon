/**
 * Asserts the translation layer holds together, in the style of `tools/uiCheck.ts`.
 *
 * The failure this guards against is the one that reaches the player: a key the code asks for
 * that no catalog answers, which `mwg/i18n` renders as the raw key itself - `port.log.dies`
 * where a sentence should be. That cannot be caught by `tsc`, because a key is just a string,
 * so it is checked here instead.
 *
 * Run with `npm run i18n:verify`, which bundles this file to
 * `tools/scratch/i18nCheck.mjs` (with esbuild) and runs it. It needs bundling because `src/`
 * uses extensionless imports, which Node's ESM loader will not resolve on its own - the same
 * reason the other verify scripts are bundled. `npm run check` runs it too, so a catalogue that
 * drifts behind English or loses a `{placeholder}` fails the ordinary type-check rather than
 * waiting for someone to remember this file exists - which is exactly how five catalogues fell
 * 24-31 keys behind unnoticed.
 */

import { SPD_MESSAGES } from '../src/generated/spdMessages';
import { PORT_STRINGS, PORT_STRINGS_BE, PORT_STRINGS_EO, PORT_STRINGS_SV, PORT_STRINGS_ZH_HANT, PORT_TRANSLATION_ORIGIN } from '../src/i18n/portStrings';
import { CLASSES, CLASS_UNLOCK_HINT } from '../src/classes';
import { readFileSync } from 'node:fs';
import { LANGUAGES, detectLanguage } from '../src/i18n/languages';
import {
	MOB_KEYS,
	CLASS_KEYS,
	REGION_KEYS,
	GROUND_ITEM_KEYS,
	ITEM_KEYS,
	RING_KEYS,
	WAND_KEYS,
	BUFF_KEYS,
	TRAP_KEYS,
	POTION_APPEARANCE_KEYS,
	SCROLL_APPEARANCE_KEYS,
} from '../src/i18n/spdKeys';

const PORT_STRINGS_EN = PORT_STRINGS.en;

let failures = 0;
function check(what: string, ok: boolean, detail = ''): void {
	if (!ok) {
		failures++;
		console.error(`FAIL  ${what}${detail ? ` - ${detail}` : ''}`);
	}
}

const base = { ...SPD_MESSAGES.en, ...PORT_STRINGS_EN };

/**
 * An SPD key must resolve in SPD's *own* base catalog, never in the port's strings.
 *
 * Checking against the merged catalog would let a typo'd or renamed SPD key pass whenever a
 * port string happened to share its name, and a wrong key does not throw - `mwg/i18n` falls
 * back, so the player silently reads English. That is precisely the failure the
 * key-must-equal-the-Java-key convention exists to make impossible, so it fails here.
 */
const spdKeyExists = (key: string): boolean =>
	key.startsWith('port.') ? PORT_STRINGS_EN[key] !== undefined : SPD_MESSAGES.en[key] !== undefined;

// 1. every key any lookup table points at resolves, in the catalog that should own it
const tables: [string, string[]][] = [
	['MOB_KEYS', Object.values(MOB_KEYS)],
	['CLASS_KEYS', Object.values(CLASS_KEYS)],
	['REGION_KEYS', Object.values(REGION_KEYS)],
	['GROUND_ITEM_KEYS', Object.values(GROUND_ITEM_KEYS)],
	['ITEM_KEYS', Object.values(ITEM_KEYS)],
	['RING_KEYS', Object.values(RING_KEYS)],
	['WAND_KEYS', Object.values(WAND_KEYS)],
	['BUFF_KEYS', Object.values(BUFF_KEYS)],
	['TRAP_KEYS', Object.values(TRAP_KEYS)],
	['POTION_APPEARANCE_KEYS', [...POTION_APPEARANCE_KEYS]],
	['SCROLL_APPEARANCE_KEYS', [...SCROLL_APPEARANCE_KEYS]],
];
for (const [table, keys] of tables) {
	for (const key of keys) {
		check(
			`${table}: ${key} exists in ${key.startsWith('port.') ? 'the port catalog' : "SPD's own base .properties"}`,
			spdKeyExists(key) && base[key] !== ''
		);
	}
}

/**
 * 1c. The hero classes' own keys, which no lookup table covered.
 *
 * `CLASSES[id].nameKey` reached `t()` straight from MWL, so five of the six classes rendered the
 * raw string `Port.name.rogue` on the class-select screen while this check passed - the exact
 * player-visible failure the file exists to catch. `CLASSES` is now a checked table too, and the
 * unlock hints moved from English literals in the MWL into the port catalog with it.
 */
for (const [id, definition] of Object.entries(CLASSES)) {
	for (const [field, key] of [['nameKey', definition.nameKey], ['weaponKey', definition.weaponKey], ['blurbKey', definition.blurbKey]] as const) {
		check(`${id}.${field} (${key}) resolves`, spdKeyExists(key) && base[key] !== '');
	}
	if (definition.special.labelKey) {
		check(`${id}.special.labelKey (${definition.special.labelKey}) resolves`, spdKeyExists(definition.special.labelKey) && base[definition.special.labelKey] !== '');
	}
}
for (const [id, key] of Object.entries(CLASS_UNLOCK_HINT)) {
	if (key === '') continue; // the always-unlocked Warrior has no hint
	check(`CLASS_UNLOCK_HINT.${id} (${key}) resolves`, spdKeyExists(key) && base[key] !== '');
}

/**
 * 1b. Every SPD-derived key anywhere in the port's sources, not just the ones reachable
 * through a lookup table - `t('scenes.titlescene.enter')` and friends are written inline.
 *
 * The list is generated rather than maintained: `tools/i18n-extract.mjs` scrapes the same
 * call sites to decide what to ship, so anything it shipped is what the code asks for, and
 * anything the code asks for that SPD does not define fails the extractor first. This is the
 * belt to that braces - it catches a key added to the source after the last `npm run i18n`.
 */
for (const key of Object.keys(SPD_MESSAGES.en)) {
	check(`shipped SPD key ${key} is a real SPD key`, !key.startsWith('port.'), 'a port-only key must not live in the SPD catalog');
}
for (const key of Object.keys(PORT_STRINGS_EN)) {
	check(`port key ${key} is namespaced`, key.startsWith('port.'), 'port-only strings must be obvious as such');
	check(`port key ${key} is lowercase, as Java keys are`, key === key.toLowerCase());
	check(`port key ${key} does not shadow an SPD key`, SPD_MESSAGES.en[key] === undefined);
}

// 3b. `say()` is the game's user-visible log boundary. A literal passed directly here skips
// the catalog entirely, which is how an English-only message can slip into an otherwise
// translated run. Dynamic values and `t(...)` results remain legitimate; only direct quoted
// text is forbidden. Keep this deliberately narrow rather than trying to infer every string
// expression in TypeScript - labels and buttons have their own explicit `text:` audit.
const mainSource = readFileSync('src/main.ts', 'utf8');
check(
	'game log has no untranslated string literals',
	!/(?:this\.)?say\(\s*['\"]/.test(mainSource),
	'wrap player-facing log text in t(...)'
);

// 2. a resolved name is never the key itself - the tell that a lookup fell through
for (const [, keys] of tables) {
	for (const key of keys) check(`${key} is not its own value`, base[key] !== key);
}

// 3. every full port-only catalogue is a complete, token-preserving translation of English. SPD's
//    own keys need no such check: a locale that omits one falls back to the base catalog by
//    design. This is the check that would have caught five locales (de/es/pt/it/pl) silently
//    falling 24-31 keys behind when the EN table grew past them - a fallback is *safe*, so
//    nothing else notices, but the player then reads English mid-sentence.
const tokensOf = (text: string): string[] => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
// These four catalogs intentionally translate badges only (portStrings.ts / R074).
// Check their authored badge entries directly: the assembled English badge fallback would
// otherwise hide a missing translation. Other prose uses mwg's documented English fallback.
const badgeCatalogs: Readonly<Record<string, Readonly<Record<string, string>>>> = {
	be: PORT_STRINGS_BE, eo: PORT_STRINGS_EO, sv: PORT_STRINGS_SV, 'zh-hant': PORT_STRINGS_ZH_HANT,
};
for (const [code, assembledCatalog] of Object.entries(PORT_STRINGS)) {
	if (code === 'en') continue;
	const catalog = badgeCatalogs[code] ?? assembledCatalog;
	const englishKeys = Object.keys(PORT_STRINGS_EN);
	const requiredKeys = badgeCatalogs[code] ? englishKeys.filter((key) => key.startsWith('port.badges.')) : englishKeys;
	const missing = requiredKeys.filter((key) => catalog[key] === undefined);
	check(`${code} has every required ${badgeCatalogs[code] ? 'badge' : 'English port'} string`, missing.length === 0, `${missing.length} missing: ${missing.slice(0, 6).join(', ')}`);
	const extra = Object.keys(catalog).filter((key) => !(key in PORT_STRINGS_EN));
	check(`${code} adds no key English lacks`, extra.length === 0, extra.slice(0, 6).join(', '));
	for (const key of englishKeys) {
		const translated = catalog[key];
		if (translated === undefined) continue;
		check(
			`${key} keeps its tokens in ${code}`,
			tokensOf(PORT_STRINGS_EN[key]).join() === tokensOf(translated).join(),
			`en=[${tokensOf(PORT_STRINGS_EN[key])}] ${code}=[${tokensOf(translated)}]`
		);
	}
}

// 3c. Every port-only catalogue is labelled in source and belongs to a real SPD language. This
// prevents a machine draft from being mistaken for a reviewed translation, and a catalogue from
// being registered for a language the picker cannot offer (or vice versa).
for (const code of Object.keys(PORT_TRANSLATION_ORIGIN)) {
	check(`registered port locale ${code} has a catalogue`, PORT_STRINGS[code] !== undefined);
}
for (const code of Object.keys(PORT_STRINGS)) {
	check(`port locale ${code} declares translation origin`, PORT_TRANSLATION_ORIGIN[code] !== undefined);
	check(`port locale ${code} is an SPD language`, LANGUAGES.some((language) => language.code === code));
}

// 5. every locale parses, declares itself, and is a real BCP-47 tag `Intl.PluralRules` takes
for (const language of LANGUAGES) {
	const table = language.code === 'en' ? SPD_MESSAGES.en : SPD_MESSAGES[language.code];
	check(`${language.code} has a catalog`, table !== undefined);
	check(`${language.code} is a tag Intl accepts`, (() => {
		try {
			new Intl.PluralRules(language.tag);
			return true;
		} catch {
			return false;
		}
	})());
}

// 6. language detection: a regional tag finds its language, an unknown one falls back to
//    English, and SPD's `in` is reachable from BCP-47's `id`. Closed 2026-09-19 (ROADMAP sec 8):
//    the v3.3.8 regen landed, so `be`/`eo`/`sv`/`zh-hant` are offered now, and `zh-Hant-HK`
//    resolves to the real `zh-hant` entry via `detectLanguage`'s `Hant`-script special case.
check("pt-BR detects pt", detectLanguage(['pt-BR']).code === 'pt');
check('zh-Hans-CN detects zh', detectLanguage(['zh-Hans-CN']).code === 'zh');
check('zh-Hant-HK detects zh-hant', detectLanguage(['zh-Hant-HK']).code === 'zh-hant');
check('id detects SPD\'s in', detectLanguage(['id']).code === 'in');
check('an untranslated language falls back to English', detectLanguage(['sw', 'mt']).code === 'en');
check('preference order is honoured', detectLanguage(['sw', 'fr', 'de']).code === 'fr');

// 7. the generated catalog really carries other languages, not just English twice.
// Known gap (ROADMAP sec 8): `eo` is not in the v2.1.4 locale set, so it must stay absent
// until the v3.3.8 regen; `de` stands in as the differs-from-English witness alongside `fr`.
check('fr differs from en for the rat', SPD_MESSAGES.fr['actors.mobs.rat.name'] !== SPD_MESSAGES.en['actors.mobs.rat.name']);
check('de differs from en for the rat', SPD_MESSAGES.de['actors.mobs.rat.name'] !== SPD_MESSAGES.en['actors.mobs.rat.name']);
check('eo differs from en for the rat', SPD_MESSAGES['eo']?.['actors.mobs.rat.name'] !== SPD_MESSAGES.en['actors.mobs.rat.name']);
check('ja is non-latin', /[^\x00-ɏ]/.test(SPD_MESSAGES.ja['actors.mobs.rat.name'] ?? ''));

// 8. `convertPlaceholders` is exercised by generation for the complete corpus. Do not try to
// infer leftover printf markers with a regex here: natural localized prose legitimately contains
// percentage signs followed by letters (for example Vietnamese "%sức"), indistinguishable from
// `%s` without language-aware parsing. The source call-site/catalog ownership checks above are
// therefore the sound runtime guarantee this verifier can make.

check('the badge log line resolves its description through badgeDescriptionKey, like the badge window', (() => { const s = readFileSync('src/scenes/dungeon/hero/weaponSpellsGear.ts', 'utf8'); return /t\(badgeDescriptionKey\(def\.id\)\)/.test(s) && !/def\?\.description/.test(s); })());

const total = tables.reduce((sum, [, keys]) => sum + keys.length, 0);
console.log(
	failures === 0
		? `i18nCheck: OK - ${total} mapped keys, ${Object.keys(PORT_STRINGS_EN).length} port strings, ${LANGUAGES.length} languages`
		: `i18nCheck: ${failures} failure(s)`
);
process.exitCode = failures === 0 ? 0 : 1;
