import { SpriteSheet, TileMap } from 'mwg';
import type { DungeonScene } from '../dungeonScene';
import { TILE } from '../../dungeonConstants';
import { runState } from '../../runState';

/**
 * `AmbitiousImpRoom.QuestEntrance` (5x5 at centre-2) and `EntranceBarrier` (3x3 at centre-1, alpha
 * 0.3 + 0.3 sin(t), animated by `DungeonScene.update`) on the `CITY_QUEST` atlas, tag `v3.3.8`.
 * The atlas is 128px wide, so 8 columns of 16px: `mapSimpleImage(0, 0, 128)` and `mapSimpleImage(5, 1, 128)`.
 * Simplified: visual only - the custom tile's `name`/`desc` ("Vault Entrance") are not wired into the
 * tile-examine window, same as the Blacksmith's `QuestEntrance` (PORT_COVERAGE, Imp-room row).
 */
export function buildImpShrineTiles(scene: DungeonScene): void {
	const w = scene.level.width;
	const entrance = new Array<number>(scene.level.cellCount).fill(-1);
	const barrier = new Array<number>(scene.level.cellCount).fill(-1);
	for (const cell of scene.portedBranchExitCells) {
		const cx = cell % w, cy = Math.floor(cell / w);
		for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) entrance[(cy - 2 + j) * w + cx - 2 + i] = j * 8 + i;
		for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) barrier[(cy - 1 + j) * w + cx - 1 + i] = (1 + j) * 8 + 5 + i;
	}
	const make = (layer: string, frames: number[]): TileMap => {
		const map = new TileMap({ width: scene.level.width, height: scene.level.height,
			sheet: SpriteSheet.fromTexture(runState.sprites.cityQuest, TILE) });
		map.addLayer(layer, frames);
		scene.camera.world.addChild(map);
		return map;
	};
	scene.branchQuestEntrance = make('questEntrance', entrance);
	scene.impBarrier = make('entranceBarrier', barrier);
}
