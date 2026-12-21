export default async (game) => {
  await game.startGame();
  await new Promise(resolve => setTimeout(resolve, 8000));
  await game.screenshot('tools/scratch/browser-test/t160-dungeon.png');
  if (game.consoleErrors().length) throw new Error(game.consoleErrors()[0]);
};
