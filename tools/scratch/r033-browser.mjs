import assert from 'node:assert/strict';
export default async function (game) {
  await game.startGame();
  await new Promise(resolve => setTimeout(resolve, 8000));
  const state = await game.eval(`
    const starter = scene.weaponSourceClass;
    scene.heroStr = 22;
    scene.equippedRing = {id:'ring_force',level:1,cursed:false,identified:true};
    scene.resetGearToStarterState();
    scene.equippedRing = {id:'ring_force',level:1,cursed:false,identified:true};
    scene.syncHeroFromStats();
    scene.refreshInventoryPanel();
    return {starter, source:scene.weaponSourceClass, damage:scene.hero.damage,
      strReq:scene.hero.strReq ?? null, delay:scene.getAttackTurnCostMod(),
      phantomWeapon:scene.scoreBelongings().some(i=>i.sourceClass==='unarmed')};
  `);
  console.log(JSON.stringify(state));
  assert.equal(state.source, 'unarmed');
  assert.deepEqual(state.damage, [8,49]);
  assert.equal(state.strReq, null);
  assert.equal(state.phantomWeapon, false);
  await game.screenshot('tools/scratch/browser-test/r033-unarmed.png');
  assert.deepEqual(game.consoleErrors(), []);
}
