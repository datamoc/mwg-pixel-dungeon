// Pins the Trinity BodyForm glyph table against Java's positive armor glyphs (`Armor.hasGlyph()` accepts the BodyForm glyph for every query, tag
// `v3.3.8`) and that each passive glyph's consumer checks the BodyForm glyph too. Run through `npm run test:trinityglyphs`.
import { readFileSync } from 'node:fs';

let failed = 0;
const check = (name: string, ok: boolean): void => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; };
const read = (file: string): string => readFileSync(file, 'utf8');

const abilities = read('src/scenes/dungeon/hero/armorAbilityUse.ts');
const table = /const TRINITY_BODY_GLYPH_CLASSES[^=]*= \{([^}]*)\}/.exec(abilities)?.[1] ?? '';
const ids = [...table.matchAll(/(\w+): '/g)].map((m) => m[1]!).sort();
const javaPositive = ['affection', 'antimagic', 'brimstone', 'camouflage', 'entanglement', 'flow', 'obfuscation', 'potential', 'repulsion', 'stone', 'swiftness', 'thorns', 'viscosity'];
check('every one of Java\'s 13 positive glyphs is offered by Trinity BodyForm', ids.join() === javaPositive.join());

check('Brimstone: the Burning immunity flag reads the BodyForm glyph and is refreshed when the form starts and ends', /fireImmune = \(this\.armorGlyphActive\(\) && this\.armorGlyph === 'brimstone'\) \|\| this\.trinityBodyGlyphIs\('brimstone'\)/.test(read('src/scenes/dungeon/coreSpawnTiles.ts'))
	&& /this\.syncHeroFromStats\(\);\s*\n\s*this\.spendHeroAction\(1\);\s*\n\s*this\.say\(`Trinity body form: Glyph/.test(abilities) && /this\.trinitySpiritEffect = null;\s*\n\s*this\.syncHeroFromStats\(\);/.test(read('src/scenes/dungeon/turnLoopAiming.ts')));
const panels = read('src/scenes/dungeon/panelsSingleUse.ts');
check('Swiftness and Flow speed read the BodyForm glyph', /armorGlyph === 'swiftness'\) \|\| this\.trinityBodyGlyphIs\('swiftness'\)/.test(panels) && /armorGlyph === 'flow'\) \|\| this\.trinityBodyGlyphIs\('flow'\)\) && this\.level\.get/.test(panels));
check('Camouflage reads the BodyForm glyph', /armorGlyph === 'camouflage'\) \|\| scene\.trinityBodyGlyphIs\('camouflage'\)/.test(read('src/scenes/dungeon/environmentFireTraps.ts')));
check('Obfuscation stealth reads the BodyForm glyph', /armorGlyph !== 'obfuscation' && !this\.trinityBodyGlyphIs\('obfuscation'\)\) return 0/.test(read('src/scenes/dungeon/combatResolution.ts')));

if (failed > 0) { console.log(`verifyTrinityGlyphs: ${failed} FAILED`); process.exit(1); }
console.log('verifyTrinityGlyphs: OK');
