export default async (game) => {
  await game.startGame();
  await new Promise((resolve) => setTimeout(resolve, 7000));
  const sample = await game.eval(`
    const h = scene.hero;
    h.isAlly = true; h.allyKind = 'mirror';
    scene.registerCreatureVisuals(h, 0x5577aa);
    scene.showDamage(h, 1);
    const sprite = scene.sprite(h);
    const start = sprite.colorAdd;
    scene.update(0.045);
    const nearEnd = sprite.colorAdd;
    scene.update(0.01);
    const ended = sprite.colorAdd;
    sprite.colorAdd = nearEnd;
    scene.update = () => {};
    return { start, nearEnd, ended };
  `);
  if (sample.start !== 0xffffff) throw new Error(`flash start expected white, got ${sample.start.toString(16)}`);
  if (sample.nearEnd === 0xffffff || sample.nearEnd === 0x5577aa) throw new Error(`50ms flash did not blend at nearEnd: ${sample.nearEnd.toString(16)}`);
  if (sample.ended !== 0x5577aa) throw new Error(`flash failed to restore identity tint: ${sample.ended.toString(16)}`);
  await game.screenshot('tools/scratch/browser-test/status-visuals-flash-near-end.png');
  console.log(`[${game.browser}] StatusVisuals flash ${sample.start.toString(16)} -> ${sample.nearEnd.toString(16)} -> ${sample.ended.toString(16)}`);
  if (game.consoleErrors().length) throw new Error(`console errors: ${game.consoleErrors()[0]}`);
};


