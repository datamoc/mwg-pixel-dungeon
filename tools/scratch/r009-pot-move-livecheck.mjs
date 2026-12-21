export default async (game) => {
  await game.startGame();
  const result = await game.eval(`(() => {
    const scene = window.__MWG__.currentScene;
    const available = [];
    for (let y = 1; y < scene.level.height - 1; y++) for (let x = 1; x < scene.level.width - 1; x++) {
      if (scene.level.passable(x,y) && !scene.creatureAt(x,y) && !scene.groundItemAt(x,y)) available.push({x,y});
    }
    const used = new Set();
    const take = (near) => {
      const cell = available.find(p => !used.has(scene.level.index(p.x,p.y)) && (!near || Math.max(Math.abs(p.x-near.x),Math.abs(p.y-near.y)) <= 1));
      if (!cell) throw new Error('no free cell');
      used.add(scene.level.index(cell.x,cell.y)); return cell;
    };
    const install = (heapCell, beeCell) => {
      const bee = scene.spawnMonster('bee', beeCell, false);
      bee.potPos = {x:heapCell.x,y:heapCell.y};
      scene.spawnGroundItem('shatteredPot',heapCell.x,heapCell.y,{id:'shatteredPot',quantity:2,identified:true,sourceClass:'ShatteredPot'});
      return bee;
    };
    const teleCenter = take(); const teleHeap = take(teleCenter); const teleBeeCell = take(); const teleDest = take();
    const teleBee = install(teleHeap,teleBeeCell);
    const oldFree = scene.randomFreeCell;
    scene.randomFreeCell = () => teleDest;
    scene.activateUtilityTrap('teleportation',teleCenter.x,teleCenter.y);
    scene.randomFreeCell = oldFree;
    const telePot = scene.groundItems.find(g=>g.item?.id==='shatteredPot');
    const tele = {bee:teleBee.potPos,pot:telePot&&{x:telePot.x,y:telePot.y}};
    const gateCenter = take(); const gateHeap = take(gateCenter); const gateBeeCell = take(); const gateLinked = take();
    const gateBee = install(gateHeap,gateBeeCell);
    scene.gatewayTelePos.set(scene.level.index(gateCenter.x,gateCenter.y),scene.level.index(gateLinked.x,gateLinked.y));
    scene.activateGatewayTrap(gateCenter.x,gateCenter.y);
    const gatePot = scene.groundItems.find(g=>g.item?.id==='shatteredPot' && g.x===gateLinked.x && g.y===gateLinked.y);
    return {tele,gateway:{bee:gateBee.potPos,pot:gatePot&&{x:gatePot.x,y:gatePot.y}}};
  })()`);
  console.log(`[${game.browser}] ShatteredPot trap movement ${JSON.stringify(result)}`);
  await game.screenshot('tools/scratch/r009-pot-move-livecheck.png');
  if (game.consoleErrors().length) throw new Error(`console errors: ${game.consoleErrors()[0]}`);
  if (JSON.stringify(result.tele.bee) !== JSON.stringify(result.tele.pot)) throw new Error('TeleportationTrap bee did not follow its pot');
  if (JSON.stringify(result.gateway.bee) !== JSON.stringify(result.gateway.pot)) throw new Error('GatewayTrap bee did not follow its pot');
};
