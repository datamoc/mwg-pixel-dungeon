import { openGame } from '../browserTest.mjs';
export default async (game) => {
  await game.startGame();
  const result = await game.eval(`(() => {
    const s = scene;
    const originalRank = s.talentRank;
    s.talentRank = (id) => id === 'soul_eater' ? 3 : id === 'empowering_meal' ? 1 : 0;
    const before = s.wandBonusDamage ?? 0;
    let attempts = 0;
    while ((s.wandBonusDamage ?? 0) === before && attempts < 80) {
      let cell;
      for (let y = 1; y < s.level.height - 1 && !cell; y++) for (let x = 1; x < s.level.width - 1; x++) {
        if (s.level.passable(x, y) && !s.creatureAt(x, y)) { cell = { x, y }; break; }
      }
      if (!cell) break;
      const mob = s.spawnMonster('rat', cell);
      mob.buffs.soulmark = 3;
      s.kill(mob);
      attempts++;
    }
    s.talentRank = originalRank;
    return { triggered: (s.wandBonusDamage ?? 0) >= 2, before, after: s.wandBonusDamage ?? 0, attempts };
  })()`);
  console.log(`[${game.browser}] Soul Eater marked-kill result ${JSON.stringify(result)}`);
  await game.screenshot('tools/scratch/r036-soul-eater-livecheck.png');
  const errors = game.consoleErrors();
  if (!result?.triggered) throw new Error('Soul Eater meal effects did not trigger in the marked-kill sweep');
  if (errors.length) throw new Error(`console errors: ${errors[0]}`);
};
