import type { Creature } from '../../combat';
import { Char } from '../../simulation/charState';
import type { DungeonScene } from '../dungeonScene';

/**
 * `Honeypot.ShatteredPot` (`items/Honeypot.java` 154-250, tag `v3.3.8`): "the bee's broken home". The item does nothing itself; it tells hostile
 * Bees where their pot is and who carries it (`Bee.setPotInfo(cell, holder)`), which `simulation/targeting.ts` reads to guard it. Each hook finds
 * up to `quantity` hostile bees by pot cell or by holder and rewrites that pair:
 *   pick up -> the bees guarding that cell now follow the picker; drop / throw -> the picker's bees guard the landing cell;
 *   moved by a trap -> the bees at the old cell follow it; destroyed by a blast -> they lose the pot.
 * Java's `Bee.potPos`/`potHolderID` use -1 for "none"; here that is `undefined`.
 */
const isPotBee = (c: Creature): boolean => c.kind === 'bee' && !Char.isAlly(c) && c.hp > 0;

function beesAt(scene: DungeonScene, cell: { x: number; y: number }, quantity: number): Creature[] {
	return scene.creatures.filter((c) => isPotBee(c) && c.potPos?.x === cell.x && c.potPos?.y === cell.y).slice(0, Math.max(1, quantity));
}

function beesHeldBy(scene: DungeonScene, holder: Creature, quantity: number): Creature[] {
	return scene.creatures.filter((c) => isPotBee(c) && c.potHolderId === holder.id).slice(0, Math.max(1, quantity));
}

function setPotInfo(bee: Creature, cell: { x: number; y: number } | undefined, holder: Creature | undefined): void {
	if (cell) bee.potPos = { x: cell.x, y: cell.y }; else delete bee.potPos;
	if (holder) bee.potHolderId = holder.id; else delete bee.potHolderId;
}

/** `ShatteredPot.pickupPot(holder)` (called from `doPickUp`): bees guarding the cell the holder stands on now follow the holder. */
export function potPickedUp(scene: DungeonScene, holder: Creature, quantity: number): void {
	for (const bee of beesAt(scene, holder, quantity)) setPotInfo(bee, undefined, holder);
}

/** `ShatteredPot.dropPot(holder, dropPos)` (from `doDrop` and `onThrow`): the holder's bees guard the cell the pot landed on. */
export function potDropped(scene: DungeonScene, holder: Creature, cell: { x: number; y: number }, quantity: number): void {
	for (const bee of beesHeldBy(scene, holder, quantity)) setPotInfo(bee, cell, undefined);
}

/** `ShatteredPot.movePot(oldPos, newPos)` (Teleportation/Gateway/Disarming traps moving a heap). */
export function potMoved(scene: DungeonScene, from: { x: number; y: number }, to: { x: number; y: number }, quantity: number): void {
	for (const bee of beesAt(scene, from, quantity)) setPotInfo(bee, to, undefined);
}

/** `ShatteredPot.destroyPot(potPos)` (`Heap.explode()`): the bees lose their pot. */
export function potDestroyed(scene: DungeonScene, cell: { x: number; y: number }, quantity: number): void {
	for (const bee of beesAt(scene, cell, quantity)) setPotInfo(bee, undefined, undefined);
}
