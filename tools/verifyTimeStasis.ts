import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BUFF_DURATION, NEGATIVE_BUFFS, heroTimeStasisBlocksNegativeBuff } from '../src/simulation/buffs';

assert.ok(NEGATIVE_BUFFS.size > 0, 'MWL must provide the represented negative buff types');
for (const id of NEGATIVE_BUFFS) {
	assert.equal(heroTimeStasisBlocksNegativeBuff(true, true, id), true, `${id} is rejected during hero TimeStasis`);
	assert.equal(heroTimeStasisBlocksNegativeBuff(true, false, id), false, `${id} remains attachable without TimeStasis`);
	assert.equal(heroTimeStasisBlocksNegativeBuff(false, true, id), false, `${id} remains attachable to non-heroes`);
}
assert.equal(heroTimeStasisBlocksNegativeBuff(true, true, 'bless'), false, 'positive buffs remain attachable during TimeStasis');
assert.equal(heroTimeStasisBlocksNegativeBuff(true, true, 'timeStasis'), false, 'TimeStasis is itself positive in Java');
assert.equal(heroTimeStasisBlocksNegativeBuff(true, true, 'hourglassStasis'), false, "the Hourglass's own timeStasis is likewise positive in Java");

const src = (rel: string): string => readFileSync(new URL(`../../src/${rel}`, import.meta.url), 'utf8');
const combatSource = src('combat.ts');
assert.match(combatSource, /heroTimeStasisBlocksNegativeBuff\(Char\.isHero\(c\), c\.buffs\['timeStasis'\] !== undefined \|\| c\.buffs\['hourglassStasis'\] !== undefined, id\)/,
	'the shared buff gate applies the Java Hero.add immunity for either TimeStasis source');

// R123: the Hourglass's nested `timeStasis` class is its own `hourglassStasis` timer, with
// Java's charge spend, invisibility dispel, hunger feed and paralysis/invisibility holds.
assert.equal(BUFF_DURATION.hourglassStasis, 10, 'hourglassStasis defaults to the 5*2 spend ceiling');
const actions = src('items/artifactActions.ts');
assert.ok(actions.includes("if (scene.hero.buffs['hourglassStasis'] !== undefined) return;"),
	'activating inside stasis does nothing, like Java with an active timeStasis buff');
assert.ok(actions.includes('chooseHourglassMode'), 'activation offers the stasis/freeze choice');
assert.ok(actions.includes('const usedCharge = Math.min(charge, 2);'), 'stasis spends up to 2 charges');
assert.ok(actions.includes("scene.hero.buffs['hourglassStasis'] = stasisTurns;"), 'stasis runs on its own timer');
assert.ok(actions.includes("delete scene.hero.buffs['invisibility'];"), 'stasis entry dispels invisibility first');
assert.ok(actions.includes('if (scene.hunger < STARVING) scene.satisfyHunger?.(stasisTurns);'),
	'stasis entry feeds unless starving');
assert.ok(actions.includes("Math.max(scene.hero.buffs['paralysis'] ?? 0, stasisTurns)"),
	'stasis holds paralysis to the later expiry');
const scene = src('scenes/dungeonScene.ts');
assert.ok(scene.includes("!!this.hero.buffs['hourglassStasis']"), 'stasis paralyses the hero');
const turns = src('scenes/dungeon/turnLoopAiming.ts');
assert.ok(turns.includes("this.hero.buffs['hourglassStasis'] === undefined"), 'stasis pauses hunger');

console.log(`TimeStasis rejects all ${NEGATIVE_BUFFS.size} represented negative buffs on the hero and leaves positive/non-hero applications alone.`);


//R123 (chain): `Char.invisible`/`Char.paralysed` are counts that Invisibility/Paralysis/TimeStasis each bump,
//so the predicate is 'any source live'; TimeStasis alone must satisfy both without the other two buffs.
import { charInvisible, charParalysed } from '../src/simulation/buffs';
assert.equal(charInvisible({ timeStasis: 100 }), true, 'TimeStasis alone makes the char invisible');
assert.equal(charParalysed({ timeStasis: 100 }), true, 'TimeStasis alone paralyses the char');
assert.equal(charInvisible({ invisibility: 3 }), true);
