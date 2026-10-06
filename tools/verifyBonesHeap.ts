// Pins the SKELETON / REMAINS heap subtypes (`Heap.Type`, tag `v3.3.8`; ROADMAP R009). Run through `npm run test:bonesheap`.
import { readFileSync } from 'node:fs';

let failed = 0;
const check = (name: string, ok: boolean): void => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; };
const read = (p: string): string => readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
const placement = read('src/items/groundPlacement.ts');
const pickup = read('src/items/groundPickup.ts');
const combat = read('src/combat.ts');
const bones = read('src/scenes/dungeon/bonesHeap.ts');
const drop = read('src/scenes/dungeon/hero/dropThrowScene.ts');
const traps = read('src/scenes/dungeon/environmentFireTraps.ts');
const spawn = read('src/scenes/dungeon/coreSpawnTiles.ts');
const frames = read('src/dungeonConstants.ts');

check('the heap model carries skeleton and remains containers plus the haunted flag', /chest\?: 'normal' \| 'locked' \| 'crystal' \| 'skeleton' \| 'remains'/.test(combat) && /haunted\?: boolean/.test(combat));
check('RegularLevel.createItems case 0 of Random.Int(20) is a SKELETON heap, cases 1-4 a CHEST', /heapRoll === 0 \? 'skeleton' : heapRoll >= 1 && heapRoll <= 4 \? 'normal' : undefined/.test(placement));
check('the skeleton and remains pictures are the BONES / REMAINS cells of the container row', /BONES_FRAME = 32/.test(frames) && /REMAINS_FRAME = 33/.test(frames));
check('opening a plain chest, a skeleton or remains rolls the Wealth bonus; the last two also open as bones', /item\.chest === 'normal' \|\| item\.chest === 'skeleton' \|\| item\.chest === 'remains'/.test(pickup) && /item\.chest !== 'normal'\) context\.openBonesHeap/.test(pickup));
check('a haunted pile spawns a Wraith on its cell, else curses the opener for half their HP; remains are haunted only when cursed', /spawnWraithAt\('wraith', heap\.x, heap\.y\)/.test(bones) && /Math\.floor\(this\.hero\.hp \/ 2\)/.test(bones) && /heap\.item\?\.cursed/.test(bones) && /heap\.chest = 'remains'/.test(bones));
check('Heap.explode() breaks a skeleton open like a chest but leaves remains alone', /ground\.chest === 'normal' \|\| ground\.chest === 'skeleton'/.test(drop));
check('both Bones placements (room pick and the Mining entrance cell) mark the heap as remains', /placeQueuedPortedItem\(item\.id, rooms, item, true\)/.test(traps) && /markRemainsHeap\(remains\)/.test(traps) && /if \(asRemains && heap\) this\.markRemainsHeap\(heap\)/.test(traps));
check('the haunted flag survives a floor save', /tomb, haunted, hidden, seen \}\) =>/.test(spawn) && /heap\.haunted = item\.haunted/.test(spawn));

check('level-generator heaps tagged skeleton (Mass Grave room) become skeleton piles', /split\(','\)\.includes\('skeleton'\) \? 'skeleton'/.test(traps));
check('opening a tomb (crypt / grassy grave) rolls the Wealth bonus and spawns a Wraith on each free orthogonal neighbour of the hero, with no sideways fallback', /if \(item\.tomb\) \{\s+context\.openTombHeap\?\.\(item\);\s+context\.rollWealthBonusOnOpen\(\);/.test(pickup) && /\[\[0, -1\], \[1, 0\], \[0, 1\], \[-1, 0\]\]/.test(bones) && /!this\.creatureAt\(x, y\)\) this\.spawnWraithAt\('wraith', x, y\)/.test(bones));

if (failed > 0) { console.log(`verifyBonesHeap: ${failed} FAILED`); process.exit(1); }
console.log('verifyBonesHeap: OK');
