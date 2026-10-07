/**
 * VaultLevel assembly data (`levels/VaultLevel.java`, tag `v3.3.8`).
 *
 * The fixed half of the R058d wiring: `initRooms()` builds exactly this
 * 25-room list (entrance first, final last) and `build()` draws ten loot
 * items from the weighted one-of table below. Everything else the level
 * needs stays open: the `GridBuilder` layout itself (no port equivalent -
 * the port's branch levels compose differently), the branch-1/depths-16-19
 * routing, the `CrystalKey`/`EscapeCrystal` items, the inert transitions,
 * the no-respawn rule, and the actor/flame placement the R058e kernels will
 * drive. Loot mutations (uncurse, strip enchant/glyph, mark known) belong to
 * the future spawn step with the item records, not to this table.
 */

import { Cat } from '../../../../items/generator';
import type { VaultRoomKind } from './vaultRoomMeta';

/**
 * `VaultLevel.initRooms()` in order (`VaultLevel.java` 97-128, tag `v3.3.8`):
 * the entrance, ten ring-family rooms, five trial rooms, two treasure rooms,
 * two enemy-treasure rooms, two long rooms and the final room.
 */
export function vaultLevelRoomKinds(): VaultRoomKind[] {
	return [
		'entrance',
		'ring', 'ring',
		'circle', 'circle',
		'cross', 'cross',
		'quadrants', 'quadrants',
		'rings', 'rings',
		'enemyCenter', 'enemyCenter',
		'simpleEnemyTreasure',
		'alternatingTraps',
		'lasers',
		'laserTreasure',
		'flamePath',
		'bookcaseTreasure',
		'singleEnemyTreasure',
		'multipleEnemyTreasure',
		'manyScans',
		'long', 'long',
		'final',
	];
}

/** Ten draws are made from this table (`VaultLevel.java` 67-93). */
export const VAULT_LEVEL_LOOT_DRAWS = 10;

/**
 * The `Random.oneOf` table each loot draw picks from: two weapon-2 and two
 * armor weights against one wand and one ring (`VaultLevel.java` 71-76).
 */
export const VAULT_LEVEL_LOOT_ONE_OF: Cat[] = [
	Cat.WEP_T2, Cat.WEP_T2,
	Cat.ARMOR, Cat.ARMOR,
	Cat.WAND,
	Cat.RING,
];

/**
 * Whether a rolled wand is dropped from the loot: regrowth is disallowed as
 * it can be used to farm HP regen (`VaultLevel.java` 77-80). Java rolls the
 * item first and `continue`s the loop, so a banned roll leaves its slot
 * empty rather than re-rolling. Takes the rolled deck class (`GenItem.cls`,
 * Java class names like the wand deck's `WandOfRegrowth`).
 */
export function isVaultLevelLootBanned(wandClass: string): boolean {
	return wandClass === 'WandOfRegrowth';
}
