import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NEGATIVE_BUFFS, heroTimeStasisBlocksNegativeBuff } from '../src/simulation/buffs';

assert.ok(NEGATIVE_BUFFS.size > 0, 'MWL must provide the represented negative buff types');
for (const id of NEGATIVE_BUFFS) {
	assert.equal(heroTimeStasisBlocksNegativeBuff(true, true, id), true, `${id} is rejected during hero TimeStasis`);
	assert.equal(heroTimeStasisBlocksNegativeBuff(true, false, id), false, `${id} remains attachable without TimeStasis`);
	assert.equal(heroTimeStasisBlocksNegativeBuff(false, true, id), false, `${id} remains attachable to non-heroes`);
}
assert.equal(heroTimeStasisBlocksNegativeBuff(true, true, 'bless'), false, 'positive buffs remain attachable during TimeStasis');
assert.equal(heroTimeStasisBlocksNegativeBuff(true, true, 'timeStasis'), false, 'TimeStasis is itself positive in Java');

const combatSource = readFileSync(new URL('../../src/combat.ts', import.meta.url), 'utf8');
assert.match(combatSource, /heroTimeStasisBlocksNegativeBuff\(Char\.isHero\(c\), c\.buffs\['timeStasis'\] !== undefined, id\)/,
	'the shared buff gate applies the Java Hero.add immunity');

console.log(`TimeStasis rejects all ${NEGATIVE_BUFFS.size} represented negative buffs on the hero and leaves positive/non-hero applications alone.`);
