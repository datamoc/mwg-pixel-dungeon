// Run after npm run build: node tools/scratch/r117-positive-livecheck.mjs
// Expose the built game's existing generator in a disposable copy. Only the effect
// selection draw is forced; production handlers, delayed ticks and damage run unchanged.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { openGame } from '../browserTest.mjs';

const dir = resolve('tools/scratch/r117-browser-dist');
mkdirSync(dir, { recursive: true });
const bundle = readFileSync('dist/game.js', 'utf8');
const getter = bundle.match(/function \w+\(a,e\)\{return e===void 0\?(\w+)\(\)\.int\(a\):a\+\1\(\)\.int\(e-a\)\}/)?.[1];
assert.ok(getter, 'locate the live Random.int generator getter in this build');
const end = bundle.lastIndexOf('})();');
assert.ok(end > 0, 'locate the bundle IIFE end');
writeFileSync(`${dir}/game.js`, bundle.slice(0, end) + `;window.__R117Random=${getter};` + bundle.slice(end));
writeFileSync(`${dir}/index.html`, readFileSync('dist/index.html'));
let game;
try {
  game = await openGame({ dist: dir });
  await game.startGame();
  await game.waitFor('scene && scene.awaitingInput === true', { timeout: 20000 });
  const result = await game.eval(`
    const h = scene.hero;
    const cells = [];
    for (let y=h.y-2; y<=h.y+2; y++) for (let x=h.x-2; x<=h.x+2; x++) {
      if (scene.level.inside(x,y) && scene.level.passable(x,y) && !scene.creatureAt(x,y)
          && !scene.isChasmCell(x,y)) cells.push({x,y});
    }
    if (cells.length < 2) throw new Error('need two nearby free cells');
    const foe = scene.spawnMonster('rat', cells[0], false);
    const ally = scene.spawnMonster('rat', cells[1], false);
    ally.isAlly = true;
    h.hp = h.maxHp-1;
    const before = {hero:h.hp, foe:foe.hp, ally:ally.hp};
    const rng = window.__R117Random();
    const originalInt = rng.int;
    function select(index, action) {
      let selected = false;
      rng.int = function(bound) {
        if (!selected) { selected=true; if(bound!==8) throw new Error('unexpected effect draw '+bound); return index; }
        return originalInt.call(this,bound);
      };
      try { action(); } finally { rng.int=originalInt; }
    }
    // CursedWand.java v3.3.8: positive HealthTransfer always heals the caster.
    select(0, () => scene.castCursedWandUncommonEffect(foe,cells[0],true));
    const transfer = {hero:h.hp, foe:foe.hp};
    foe.hp=foe.maxHp;
    select(5, () => scene.castCursedWandVeryRareEffect({x:h.x,y:h.y},{instanceId:'probe'},true));
    const queued = {...scene.superNova};
    for(let i=0;i<10;i++) scene.tickSuperNova();
    const waiting = {hero:h.hp,foe:foe.hp,ally:ally.hp,left:scene.superNova?.turnsLeft};
    scene.tickSuperNova();
    const exploded = {hero:h.hp,foe:foe.hp,ally:ally.hp,queued:scene.superNova};
    // GravityChaos's positive filter must spare both allied characters on every push.
    const allyCell={x:ally.x,y:ally.y},heroCell={x:h.x,y:h.y};
    select(7, () => scene.castCursedWandVeryRareEffect(cells[0],{instanceId:'probe'},true));
    for(let i=0;i<15;i++) scene.tickGravityChaos();
    const gravity={positive:scene.gravityChaos?.positiveOnly,hero:{x:h.x,y:h.y},ally:{x:ally.x,y:ally.y}};
    scene.refresh();
    return {before,transfer,queued,waiting,exploded,heroCell,allyCell,gravity};
  `);
  assert.equal(result.transfer.hero, result.before.hero + 1);
  assert.equal(result.transfer.foe, result.before.foe - 2);
  assert.equal(result.queued.harmsAllies, false);
  assert.equal(result.queued.turnsLeft, 10);
  assert.equal(result.waiting.left, 0);
  assert.equal(result.waiting.foe, result.before.foe);
  assert.ok(result.exploded.foe <= 0, 'nova kills the nearby hostile');
  assert.equal(result.exploded.hero, result.transfer.hero);
  assert.equal(result.exploded.ally, result.before.ally);
  assert.equal(result.exploded.queued, null);
  assert.equal(result.gravity.positive, true);
  assert.deepEqual(result.gravity.hero, result.heroCell);
  assert.deepEqual(result.gravity.ally, result.allyCell);
  await game.screenshot('tools/scratch/browser-test/r117-positive.png');
  assert.deepEqual(game.consoleErrors(), []);
  console.log('R117 PASS: positive HealthTransfer, ten-tick SuperNova delay and ally immunity, GravityChaos ally immunity', JSON.stringify(result));
} finally {
  await game?.close();
  rmSync(dir, { recursive: true, force: true });
}
