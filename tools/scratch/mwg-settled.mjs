export default async (game) => {
  await game.startGame();
  await new Promise((resolve) => setTimeout(resolve, 7000));
  await game.screenshot('tools/scratch/browser-test/mwg-settled.png');
};
