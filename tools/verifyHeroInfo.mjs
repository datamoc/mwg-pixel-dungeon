import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Pins the hero-select info window's late tabs (`src/ui/heroInfoWindow.ts`) against
// `windows/WndHeroInfo.java` (tag `v3.3.8`): the Subclasses and Armor abilities tabs,
// their badge gates, Java's ordering, and the tab icons.
const windowSource = readFileSync(new URL('../src/ui/heroInfoWindow.ts', import.meta.url), 'utf8');

// `HeroClass` enum order (`HeroClass.java:87-92`): berserker/gladiator, battlemage/warlock,
for (const [cls, pair] of [
	['warrior', "['berserker', 'gladiator']"],
	['mage', "['battlemage', 'warlock']"],
	['rogue', "['assassin', 'freerunner']"],
	['huntress', "['sniper', 'warden']"],
	['duelist', "['champion', 'monk_sub']"],
	['cleric', "['priest', 'paladin']"],
]) {
	assert.ok(windowSource.includes(`${cls}: ${pair}`), `${cls} lists Java's subclass pair ${pair}`);
}
// The Duelist monk rides the talent table's `monk_sub` id, but its message key is plain `monk`.
assert.ok(windowSource.includes("id === 'monk_sub' ? 'monk' : id"), 'monk_sub maps to the monk message key');
// `WndHeroInfo.java:109-125`: subclasses need BOSS_SLAIN_2, abilities BOSS_SLAIN_4.
assert.ok(windowSource.includes('gates?.subclasses'), 'subclass tab honors its badge gate');
assert.ok(windowSource.includes('gates?.abilities'), 'ability tab honors its badge gate');
const selectSource = readFileSync(new URL('../src/scenes/classSelectScene.ts', import.meta.url), 'utf8');
assert.ok(selectSource.includes("this.badges.unlocked('boss2')"), 'subclass gate reads the second boss badge');
assert.ok(selectSource.includes("this.badges.unlocked('boss4')"), 'ability gate reads the fourth boss badge');
// Tab rows show the short descriptions with info buttons for the full ones.
assert.ok(windowSource.includes('_short_desc'), 'tab rows show the short descriptions');
assert.ok(windowSource.includes('infoDetailWindow'), 'info buttons open the full name/description window');
// `ItemSpriteSheet` MASK/CROWN (1-indexed `xy`: 59/60) are the late tab icons.
assert.ok(windowSource.includes('icons.push(59)'), 'subclass tab uses the MASK icon');
assert.ok(windowSource.includes('icons.push(60)'), 'ability tab uses the CROWN icon');
// The ability tab lists Java's full authored set in `HeroClass.armorAbilities()` order,
// not just the offered subset.
assert.ok(windowSource.includes('allArmorAbilitiesFor(id)'), 'ability tab lists the full authored set');
const abilitiesSource = readFileSync(new URL('../src/armorAbilities.ts', import.meta.url), 'utf8');
assert.match(abilitiesSource, /export function allArmorAbilitiesFor\(classId: ClassId\): string\[\] \{\s*return \[\.\.\.DEFINITIONS\.values\(\)\]\s*\.filter\(\(def\) => def\.classId === classId\)/,
	'allArmorAbilitiesFor keeps the authored (Java) order for the whole class set');

console.log('hero info tabs: subclass/ability tabs, badge gates, order and icons match Java');
