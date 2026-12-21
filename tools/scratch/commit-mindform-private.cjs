const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = process.cwd();
const index = path.join(root, 'tools', 'scratch', 'mindform-private-index');
process.env.GIT_INDEX_FILE = index;
const git = (args, input) => execFileSync('git', args, { cwd: root, env: process.env, input, encoding: 'utf8' });
try { fs.unlinkSync(index); } catch {}
git(['read-tree', 'HEAD']);
function head(file) { return git(['show', `HEAD:${file}`]); }
function put(file, text) {
	const blob = git(['hash-object', '-w', '--path=' + file, '--stdin'], text).trim();
	git(['update-index', '--cacheinfo', `100644,${blob},${file}`]);
}
function replace(file, oldText, newText) {
	const text = head(file);
	if (!text.includes(oldText)) throw new Error(`missing anchor in ${file}`);
	put(file, text.replace(oldText, newText));
}

replace('src/items/missiles.ts',
`export function missileDamageRange(sourceClass: string, level: number, flatBonus = 0): [number, number] {
	const definition = MWL_MISSILE_BY_CLASS.get(sourceClass);
	if (!definition) throw new Error(\`MWL missile definition is missing for \${sourceClass}\`);
	const upgrade = MWL_MISSILE_UPGRADE_RULES[sourceClass];
	if (!upgrade) throw new Error(\`MWL missile upgrade rule is missing for \${sourceClass}\`);
	return [
		definition.minDamage + upgrade.minPerLevel * level + flatBonus,
		definition.maxDamage + upgrade.maxPerLevel * level + flatBonus,
	];
}
`,
`export function missileDamageRange(sourceClass: string, level: number, flatBonus = 0): [number, number] {
	const definition = MWL_MISSILE_BY_CLASS.get(sourceClass);
	if (!definition) throw new Error(\`MWL missile definition is missing for \${sourceClass}\`);
	const upgrade = MWL_MISSILE_UPGRADE_RULES[sourceClass];
	if (!upgrade) throw new Error(\`MWL missile upgrade rule is missing for \${sourceClass}\`);
	return [
		definition.minDamage + upgrade.minPerLevel * level + flatBonus,
		definition.maxDamage + upgrade.maxPerLevel * level + flatBonus,
	];
}

/** \`MissileWeapon.STRReq(lvl)\` (MissileWeapon.java:128-133, tag \`v3.3.8\`):
 * missile classes require one less Strength than an ordinary weapon of the same
 * tier, with the level reduction supplied by the shared Weapon formula. */
export function missileStrengthRequirement(sourceClass: string, level: number): number {
	const definition = MWL_MISSILE_BY_CLASS.get(sourceClass);
	if (!definition) throw new Error(\`MWL missile definition is missing for \${sourceClass}\`);
	const lvl = Math.max(0, level);
	return (8 + definition.tier * 2)
		- Math.trunc(Math.trunc(Math.sqrt(8 * lvl + 1) - 1) / 2) - 1;
}
`);
replace('src/scenes/dungeon/combatResolution.ts',
`\t\t//A thrown missile is judged by its own \`STRReq()\` in Java, not the wielded weapon's; this port carries the melee weapon's
\t\t//requirement on the hero, so a throw falls back to the base strength it always used (the missile requirement is not ported).
\t\tif (attacker.isHero && attacker.attackMode === 'throw' && attacker.strReq !== undefined) attacker = { ...attacker, strReq: MWL_HERO_BASE_STATS.strength };`,
`\t\t//A thrown missile is judged by its own \`STRReq()\` in Java. MindForm supplies that
\t\t//requirement on its synthetic attacker; ordinary throws still use the historical
\t\t//base-strength fallback until their item-instance path carries the missile level.
\t\tif (attacker.isHero && attacker.attackMode === 'throw' && attacker.strReq !== undefined && thrownSourceClass === undefined) {
\t\t\tattacker = { ...attacker, strReq: MWL_HERO_BASE_STATS.strength };
\t\t}`);
replace('src/scenes/dungeon/hero/armorAbilityUse.ts',
`import { TIPPED_DART_BY_SEED, bolasCrippleTurns, missileAdjacentAccFactor, missileDamageRange, missileFlightArt, tippedDartNameKey, tomahawkBleedRange } from '../../../items/missiles';`,
`import { TIPPED_DART_BY_SEED, bolasCrippleTurns, missileAdjacentAccFactor, missileDamageRange, missileFlightArt, missileStrengthRequirement, tippedDartNameKey, tomahawkBleedRange } from '../../../items/missiles';`);
replace('src/scenes/dungeon/hero/armorAbilityUse.ts',
`\t\t\t\tconst acc = missileAdjacentAccFactor(adjacent, true, this.talentRank('point_blank'));
\t\t\t\tconst hit = this.attack({ ...this.hero, kind: undefined, attackMode: 'throw', damage: [lo, hi] }, target, acc, 1, missileClass);`,
`\t\t\t\t//\`MissileWeapon.accuracyFactor()\` plus \`Hero.attackSkill()\`'s Projectile Momentum
\t\t\t\t//branch (MissileWeapon.java, tag v3.3.8): the synthetic throw gets the same
\t\t\t\t//freerunning accuracy multiplier as an ordinary missile attack.
\t\t\t\tconst acc = missileAdjacentAccFactor(adjacent, true, this.talentRank('point_blank'))
\t\t\t\t\t* this.projectileMomentumAccFactor();
\t\t\t\tconst definition = MWL_MISSILE_BY_CLASS.get(missileClass);
\t\t\t\tif (!definition) throw new Error(\`MWL missile definition is missing for \${missileClass}\`);
\t\t\t\tconst hit = this.attack({ ...this.hero, kind: undefined, attackMode: 'throw', damage: [lo, hi],
\t\t\t\t\tstrReq: missileStrengthRequirement(missileClass, level),
\t\t\t\t\tdamageRollMultiplier: this.projectileMomentumDmgFactor() }, target, acc, 1, missileClass);`);
replace('tools/verifyMindForm.mjs',
`\tfor (const file of ['simulation/mindFormCast', 'items/mindFormDiscovery', 'items/mindForm']) {`,
`\tfor (const file of ['simulation/mindFormCast', 'items/mindFormDiscovery', 'items/mindForm']) {`);
let verifier = head('tools/verifyMindForm.mjs');
verifier = verifier.replace(
`\t\tassert.match(scene, /this\\.attack\\(\\{ \\.\\.\\.this\\.hero, kind: undefined, attackMode: 'throw', damage: \\[lo, hi\\] \}, target, acc, 1, missileClass\\)/,
\t\t\t'thrown MindForm attacks pass their conjured source class into class-specific proc gates');`,
`\t\tassert.match(scene, /this\\.attack\\(\\{ \\.\\.\\.this\\.hero, kind: undefined, attackMode: 'throw', damage: \\[lo, hi\\],[\\s\\S]{0,180}strReq: missileStrengthRequirement\\(missileClass, level\\)/,
\t\t\t'thrown MindForm attacks pass their conjured source class into class-specific proc gates');
\t\tassert.match(scene, /missileStrengthRequirement\\(missileClass, level\\)/,
\t\t\t'MindForm thrown casts use the synthetic missile level for Java STRReq');
\t\tassert.match(scene, /damageRollMultiplier: this\\.projectileMomentumDmgFactor\\(\\)/,
\t\t\t'MindForm thrown casts apply Java Projectile Momentum damage scaling');
\t\tassert.match(scene, /missileAdjacentAccFactor\\(adjacent, true, this\\.talentRank\\('point_blank'\\)\\)[\\s\\S]{0,100}this\\.projectileMomentumAccFactor\\(\\)/,
\t\t\t'MindForm thrown casts apply Java Projectile Momentum accuracy scaling');`);
verifier = verifier.replace(
`\tcheck('the Mind button gate refuses wands under MagicImmune and short charge', () => {`,
`\tcheck('conjured missiles use Java STRReq one below their tier formula', () => {
\t\tconst missiles = readFileSync(new URL('../src/items/missiles.ts', import.meta.url), 'utf8');
\t\tassert.match(missiles, /export function missileStrengthRequirement\\(sourceClass: string, level: number\\)/);
\t\tassert.match(missiles, /definition\\.tier \\* 2\\)[\\s\\S]{0,140}- 1;/,
\t\t\t'the missile helper keeps Java\\'s one-Strength reduction');
\t});

\tcheck('the Mind button gate refuses wands under MagicImmune and short charge', () => {`);
if (verifier === head('tools/verifyMindForm.mjs')) throw new Error('verifier anchors did not change');
put('tools/verifyMindForm.mjs', verifier);
const backlog = head('BACKLOG.md').replace("MindForm's remaining projectile reductions stay open;", "MindForm's missile Strength requirement and Projectile Momentum accuracy/damage factors are now ported; remaining projectile reductions stay open;");
put('BACKLOG.md', backlog);
const coverage = head('coverage/rows-hero-and-armor-abilities.md') + `\n| Trinity \`MindForm\` synthetic missile damage modifiers (\`MindForm.java\`, \`MissileWeapon.damageRoll()\` 506-513, tag \`v3.3.8\`; BACKLOG B9) | \`items/missiles.ts\` (\`missileStrengthRequirement\`), \`scenes/dungeon/hero/armorAbilityUse.ts\` MindForm throw, \`scenes/dungeon/combatResolution.ts\` | **Ported (2026-10-03):** a conjured thrown effect now carries Java's \`MissileWeapon.STRReq(level)\` (one below its tier formula), so excess effective hero Strength contributes the same \`Random.Int(0, excess)\` damage bonus; while Projectile Momentum is freerunning it also rounds the roll by Java's \`1 + 0.15*talent rank\` factor and multiplies accuracy by Java's \`1 + rank/2\` factor. The shared ordinary throw path remains separately documented until it carries the individual missile level. Pinned by \`tools/verifyMindForm.mjs\`. |\n`;
put('coverage/rows-hero-and-armor-abilities.md', coverage);

const tree = git(['write-tree']).trim();
const parent = git(['rev-parse', 'HEAD']).trim();
const commit = git(['commit-tree', tree, '-p', parent], 'Port MindForm projectile modifiers\n').trim();
const current = git(['rev-parse', 'HEAD']).trim();
if (current !== parent) throw new Error(`HEAD moved from ${parent} to ${current}`);
git(['update-ref', 'HEAD', commit, parent]);
console.log(commit);
