import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NEGATIVE_BUFFS, charInvisible, charParalysed, heroTimeStasisBlocksNegativeBuff } from '../src/simulation/buffs';
import { shadowCloneGlyphLevel } from '../src/simulation/rogueAbilities';

assert.ok(NEGATIVE_BUFFS.size > 0, 'MWL must provide the represented negative buff types');
for (const id of NEGATIVE_BUFFS) {
	assert.equal(heroTimeStasisBlocksNegativeBuff(true, true, id), true, `${id} is rejected during hero TimeStasis`);
	assert.equal(heroTimeStasisBlocksNegativeBuff(true, false, id), false, `${id} remains attachable without TimeStasis`);
	assert.equal(heroTimeStasisBlocksNegativeBuff(false, true, id), false, `${id} remains attachable to non-heroes`);
}
assert.equal(heroTimeStasisBlocksNegativeBuff(true, true, 'bless'), false, 'positive buffs remain attachable during TimeStasis');
assert.equal(heroTimeStasisBlocksNegativeBuff(true, true, 'timeStasis'), false, 'TimeStasis is itself positive in Java');

//R123: `Char.invisible`/`Char.paralysed` are counts that Invisibility/Paralysis/TimeStasis each bump, so the
//predicate is "any source live"; TimeStasis alone must satisfy both without the other two buffs.
assert.equal(charInvisible({ timeStasis: 100 }), true, 'TimeStasis alone makes the char invisible');
assert.equal(charParalysed({ timeStasis: 100 }), true, 'TimeStasis alone paralyses the char');
assert.equal(charInvisible({ invisibility: 3 }), true);
assert.equal(charParalysed({ paralysis: 3 }), true);
assert.equal(charInvisible({ paralysis: 3 }), false, 'paralysis does not imply invisibility');
assert.equal(charParalysed({ invisibility: 3 }), false, 'invisibility does not imply paralysis');
assert.equal(charInvisible({}), false);
//Overlap: a 5-turn Paralysis ending while 100 turns of stasis remain leaves the char frozen and unseen.
assert.equal(charParalysed({ timeStasis: 95 }), true, 'stasis outlives an overlapping paralysis');

//ShadowAlly.glyphLevel: a roll below CLONED_ARMOR points lends the hero's level, otherwise -1.
assert.equal(shadowCloneGlyphLevel(0, 1, 3), 3);
assert.equal(shadowCloneGlyphLevel(1, 1, 3), -1);
assert.equal(shadowCloneGlyphLevel(3, 4, 5), 5);
assert.equal(shadowCloneGlyphLevel(0, 2, -1), -1, 'a hero without the glyph lends nothing');

const combatSource = readFileSync(new URL('../../src/combat.ts', import.meta.url), 'utf8');
assert.match(combatSource, /heroTimeStasisBlocksNegativeBuff\(c\.isHero, c\.buffs\['timeStasis'\] !== undefined, id\)/,
	'the shared buff gate applies the Java Hero.add immunity');

console.log(`TimeStasis rejects all ${NEGATIVE_BUFFS.size} represented negative buffs on the hero and leaves positive/non-hero applications alone.`);
