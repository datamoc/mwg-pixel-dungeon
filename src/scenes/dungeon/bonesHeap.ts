import type { DungeonScene } from '../dungeonScene';
import type { GroundItem } from '../../combat';
import { runState } from '../../runState';

/**
 * `Heap.Type.SKELETON` / `Heap.Type.REMAINS` (`items/Heap.java`, tag `v3.3.8`): the two container heaps that need no key.
 * A SKELETON is one in twenty random level items (`RegularLevel.createItems()`); a REMAINS pile holds the previous hero's
 * `Bones.get()` item and is marked `setHauntedIfCursed()`. Opening either plays BONES (`Hero.java` 2414); a haunted pile
 * spawns a Wraith on its cell (`Wraith.spawnAt()`), or - when no cell fits - curses the opener for half their HP.
 */
export const bonesHeapMethods = {
	/** `Heap.setHauntedIfCursed()` + `type = REMAINS`: the previous hero's item, drawn as bones, haunted when cursed. */
	markRemainsHeap(this: DungeonScene, heap: GroundItem): void {
		heap.chest = 'remains';
		if (heap.item?.cursed) {
			heap.haunted = true;
			heap.item.cursedKnown = true;
		}
	},

	/**
	 * `Heap.open()` for a TOMB (`Wraith.spawnAround(hero.pos)`, `Hero.java` 1175's TOMB cue and `shake(1, 0.5)`): a Wraith on each of the hero's four
	 * orthogonal neighbours that is free and not solid - no sideways fallback (`spawnAt(.., allowAdjacent = false)`). The Wealth bonus is rolled by the caller.
	 */
	openTombHeap(this: DungeonScene, _heap: GroundItem): void {
		runState.audio.cue('tomb', 0.6);
		this.shakeScreen(1, 0.5);
		for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]] as const) {
			const x = this.hero.x + dx;
			const y = this.hero.y + dy;
			if (this.level.passable(x, y) && !this.creatureAt(x, y)) this.spawnWraithAt('wraith', x, y);
		}
	},

	/**
	 * `Heap.open()` for a skeleton/remains pile (the Wealth bonus is rolled by the caller). Not ported: the `Speck.RATTLE`
	 * particle burst, the heap sprite's `link()`/`drop()` re-draw, and the curse particle burst - this port has no such layer.
	 * Deviation: a hero killed by the curse is attributed to the generic `foe` cause, not Java's `Dungeon.fail(Wraith.class)`.
	 */
	openBonesHeap(this: DungeonScene, heap: GroundItem): void {
		runState.audio.cue('bones', 0.6);
		if (!heap.haunted) return;
		heap.haunted = false;
		if (!this.spawnWraithAt('wraith', heap.x, heap.y)) {
			this.applyCharacterDamage(this.hero, Math.floor(this.hero.hp / 2), { pierceArmor: true, cause: 'foe', skipAura: true, deferKill: true });
			if (this.hero.hp <= 0) this.kill(this.hero, 'foe');
		}
		runState.audio.cue('cursed', 0.6);
	},
};
