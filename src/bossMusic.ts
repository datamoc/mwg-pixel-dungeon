/**
 * Which music a boss floor plays on entry, from each boss level's `playLevelMusic()`
 * (`Sewer/Prison/Caves/City/HallsBossLevel.java`, v3.3.8): the boss loop only while the floor
 * is sealed (`locked`; Prison's `FIGHT_*` states), the region queue once the boss is
 * dealt with, and SILENCE (`Music.end()`) in between - Goo alive and unsealed, Prison
 * `State.START`, Caves wall intact, City top door locked, Halls exit not yet unlocked.
 * The loop then starts at the seal edge itself (`seal()`'s `Music.play(*_BOSS)`; Prison's
 * `FIGHT_START`; Halls at `YogDzewa.notice()`), and `unseal()` ends it (`Music.end()`).
 * Pure so a pin can cover it without an audio backend.
 */
export type BossFloorMusic = 'boss' | 'silent' | 'region';

export function bossFloorMusic(unsealed: boolean, locked: boolean): BossFloorMusic {
	if (locked) return 'boss';
	return unsealed ? 'region' : 'silent';
}
