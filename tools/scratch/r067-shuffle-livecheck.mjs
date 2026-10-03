import assert from 'node:assert/strict';
export default async (game) => {
  await game.startGame();
  await game.waitFor('scene && scene.awaitingInput === true', { timeout: 20000 });
  await game.eval(`scene.talentPoints=[3,0,0,0]; scene.talentRanks={}; scene.talentOpen=true; scene.refresh();`);
  const shuffle = async () => {
    await game.eval('await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));');
    const point = await game.eval(`
      const scroll=scene.talentPanel.children.find(c=>c.content);
      const button=scroll.content.children[0].children.find(c=>c.hitArea?.width===16 && c.cursor==='pointer');
      if(!button) throw new Error('shuffle button absent');
      const b=button.getBounds(),screen=mwg.app.renderer.screen;
      return {x:(b.x+b.width/2)/screen.width,y:(b.y+b.height/2)/screen.height};
    `);
    await game.tap(point.x, point.y);
    await game.waitFor('scene.gameWindows.top!==scene.talentWindow');
    await game.eval('await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));');
  };
  await game.screenshot('tools/scratch/browser-test/r067-pane.png');
  await shuffle();
  await game.screenshot('tools/scratch/browser-test/r067-choices.png');
  await game.tapText('choisirai plus tard|decide later');
  await game.waitFor('scene.gameWindows.top===scene.talentWindow');
  assert.equal(await game.eval('scene.talentPoints[0]'),3);
  await shuffle();
  await game.tapText('un seul|just one|only one');
  try { await game.waitFor('scene.talentPoints[0]===2', {timeout:3000}); }
  catch(error) {
    console.log(await game.eval('({points:scene.talentPoints,ranks:scene.talentRanks,open:scene.talentOpen,closed:scene.talentWindow?.closed,top:scene.gameWindows.top?.title,depth:scene.gameWindows.depth})'));
    console.log(game.consoleErrors());
    await game.screenshot('tools/scratch/browser-test/r067-failure.png');
    throw error;
  }
  assert.equal(await game.eval('scene.talentPoints[0]'),2);
  assert.equal(await game.eval('Object.values(scene.talentRanks).reduce((a,b)=>a+b,0)'),1);
  await shuffle();
  await game.tapText('tous les d|spend them all');
  try { await game.waitFor('scene.talentPoints[0]===0', {timeout:3000}); }
  catch(error) {
    console.log(await game.eval('({points:scene.talentPoints,ranks:scene.talentRanks,open:scene.talentOpen,closed:scene.talentWindow?.closed,top:scene.gameWindows.top?.title,depth:scene.gameWindows.depth})'));
    console.log(game.consoleErrors());
    await game.screenshot('tools/scratch/browser-test/r067-failure.png');
    throw error;
  }
  assert.equal(await game.eval('scene.talentPoints[0]'),0);
  assert.equal(await game.eval('Object.values(scene.talentRanks).reduce((a,b)=>a+b,0)'),3);
  await game.screenshot('tools/scratch/browser-test/r067-spent.png');
  assert.deepEqual(game.consoleErrors(),[]);
  console.log('R067 PASS: shuffle cancel, one point, all points through real pointer UI; no console errors');
};
