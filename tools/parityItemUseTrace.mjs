/** R013: compare real Java item transactions with the built game's production
 * action adapter, bag and effect/talent methods. Scheduling is intercepted only
 * after dispatch, so the snapshot measures the same pre-Actor.process boundary
 * as Java's execute(). Presentation remains live and is captured in a PNG. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { openGame } from './browserTest.mjs';

const file = process.argv[process.argv.indexOf('--java') + 1];
const rows = readFileSync(file, 'utf8').trim().split('\n').map(line => JSON.parse(line));
assert.equal(rows.shift().tool, 'parityItemUse-java');
assert.equal(rows.length, 9, 'oracle must complete every transaction');
const game = await openGame({ browser: 'chrome' });
try {
  await game.startGame();
  await new Promise(resolve => setTimeout(resolve, 8000));
  const observed = await game.eval(`
    const cases = ${JSON.stringify(rows)};
    const result = [];
    const spend = scene.spendHeroTurn;
    const begin = scene.heroActions.beginTurn;
    scene.inventoryOpen = false;
    scene.heroActions.beginTurn = () => {};
    try {
      for (const row of cases) {
        scene.bag.items.splice(0);
        scene.bag.add({id:row.kind,quantity:2,stackable:true,identified:true});
        scene.requestedItemId = row.kind;
        scene.requestedItemInstanceId = undefined;
        scene.heroClass = row.kind === 'scrollRecharging' ? 'mage' : 'warrior';
        scene.talentRanks = {[row.kind === 'food' ? 'hearty_meal' : row.kind === 'potionStrength' ? 'liquid_willpower' : 'inscribed_power']:row.rank};
        scene.hero.buffs = {};
        scene.heroStr = 10;
        scene.syncHeroFromStats();
        scene.hero.hp = 5;
        scene.hunger = row.kind === 'food' ? 400 : 0;
        scene.heroBarrier.clear();
        scene.scrollEmpowerCharges = 0;
        scene.freeTurnNext = false;
        let spent = 0;
        scene.spendHeroTurn = cost => {spent += cost ?? 1;};
        const ok = scene.onAction(row.kind === 'food' ? 'eat' : row.kind === 'potionStrength' ? 'quaff' : 'read');
        if (!ok) throw Error('item transaction refused: '+row.kind);
        result.push({kind:row.kind,rank:row.rank,remaining:scene.bag.items.filter(i=>i.id===row.kind).reduce((n,i)=>n+i.quantity,0),
          hp:scene.hero.hp,str:scene.heroStr,hunger:scene.hunger,shield:scene.heroBarrier.total,
          zaps:scene.scrollEmpowerCharges,recharging:scene.hero.buffs.recharging !== undefined,spent});
      }
    } finally {scene.spendHeroTurn = spend; scene.heroActions.beginTurn = begin;}
    scene.refreshInventoryPanel();
    return result;
  `);
  for (let i = 0; i < rows.length; i++) assert.deepEqual(observed[i], rows[i], `${rows[i].kind} rank ${rows[i].rank}`);
  await game.screenshot('tools/scratch/browser-test/r013-itemuse.png');
  assert.deepEqual(game.consoleErrors(), []);
  console.log('PASS 9 Java-vs-live-port item transactions (81 fields)');
} finally { await game.close(); }
