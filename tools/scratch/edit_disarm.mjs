import { readFileSync, writeFileSync } from 'node:fs';
const P = 'src/scenes/dungeon/cityHallsTraps.ts';
let s = readFileSync(P, 'utf8');
const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error('anchor: ' + a.slice(0, 40)); s = s.replace(a, () => b); };
rep("import { isMissileStack, isUpgradableItem } from '../../items/itemKinds';", "import { groundKindForItem, isMissileStack, isUpgradableItem } from '../../items/itemKinds';");
rep("\t\t\tspawnTrapSpecks(scene.effectLayer, scene.effectBursts, x, y, 'light');\n\t\t}\n\t} else if (kind === 'distortion') {",
 "\t\t\tspawnTrapSpecks(scene.effectLayer, scene.effectBursts, x, y, 'light');\n\t\t}\n\t\tif (scene.hero.x === x && scene.hero.y === y && !scene.weaponCursed && scene.hero.buffs['levitation'] === undefined) disarmHeroWeapon(scene, x, y);\n\t} else if (kind === 'distortion') {");
rep("a Statue on the cell dies the same way. Not ported: the\n\t\t//hero half (a non-cursed worn weapon is unequipped and dropped 10-20 steps away) - this port keeps\n\t\t//the worn weapon as a scene value with no real floor item to drop (a ground weapon is the \"+1 level\"\n\t\t//stand-in of `pickupWeapon`), so the trap leaves a hero's weapon alone. Java's re-roll loop for a\n\t\t//respawn cell is one `randomFreeCell` here, and an unlucky draw simply skips the relocation.\n",
 "a Statue on the cell dies the same way; a hero\n\t\t//standing on it loses a non-cursed weapon (`disarmHeroWeapon`). Java's re-roll loop for a respawn cell is one\n\t\t//`randomFreeCell` here, and an unlucky draw simply skips the heap relocation.\n");
const fn = readFileSync('tools/scratch/disarm_fn.txt', 'utf8');
rep("type CursableItem = ", fn + "\ntype CursableItem = ");
writeFileSync(P, s);
console.log('ok');
