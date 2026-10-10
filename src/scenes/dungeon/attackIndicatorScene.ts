import type { DungeonScene } from '../dungeonScene';
import { Game } from 'mwg';
import { AttackIndicator } from '../../ui/attackIndicator';
import { hudZoom } from '../../ui/interfaceMode';
import { Char } from '../../simulation/charState';
import { TILE } from '../../dungeonConstants';
import type { Creature } from '../../combat';
import { Roguelike } from 'mwg';

/**
 * Scene side of `AttackIndicator` (`ui/AttackIndicator.java`, tag `v3.3.8`): `checkEnemies()` collects the
 * visible enemies `hero.canAttack`, keeps `lastTarget` while it is still among them, and otherwise picks one.
 *
 * DELIBERATE DIVERGENCE: Java picks `Random.element(candidates)`; this port picks the nearest candidate, because
 * a purely visual HUD pick must not draw from the simulation's random stream. Reach is the wielded weapon's
 * (`comboReach`), a distance test without Java's line check for reach weapons.
 */
interface IndicatorState { tag: AttackIndicator; target: Creature | null }

const states = new WeakMap<DungeonScene, IndicatorState>();

function stateOf(scene: DungeonScene): IndicatorState {
	let state = states.get(scene);
	if (!state) {
		const tag = new AttackIndicator(() => attackIndicatedTarget(scene));
		state = { tag, target: null };
		states.set(scene, state);
		scene.stage.addChild(tag);
	}
	return state;
}

function attackIndicatedTarget(scene: DungeonScene): void {
	const target = states.get(scene)?.target;
	if (!target || !scene.awaitingInput || scene.gameOver) return;
	//A tap on the enemy's own cell: `handleMapPointer` attacks an adjacent one and walks toward a farther one.
	const point = scene.camera.toScreen((target.x + 0.5) * TILE, (target.y + 0.5) * TILE);
	scene.handleMapPointer(point.x, point.y);
}

/** Re-derives the target after any state change, then places the tag; called from the HUD refresh. */
export function refreshAttackIndicator(scene: DungeonScene): void {
	const state = stateOf(scene);
	const reach = scene.comboReach();
	const candidates = scene.hero.hp > 0 && !scene.gameOver
		? scene.creatures.filter((c) => Char.isMob(c) && c.hp > 0 && scene.fov.isVisible(c.x, c.y)
			&& Roguelike.chebyshevDistance(c, scene.hero) <= reach)
			.sort((a, b) => Roguelike.chebyshevDistance(a, scene.hero) - Roguelike.chebyshevDistance(b, scene.hero))
		: [];
	const kept = state.target && candidates.includes(state.target) ? state.target : null;
	const next = kept ?? candidates[0] ?? null;
	if (next !== state.target) {
		state.target = next;
		const sprite = next ? scene.sprite(next) : null;
		state.tag.setTarget(sprite && !sprite.destroyed ? sprite.texture : null);
	}
	state.tag.setEnabled(scene.awaitingInput);
	placeAttackIndicator(scene, Game.current.width, Game.current.height);
}

export function placeAttackIndicator(scene: DungeonScene, width: number, height: number): void {
	const state = states.get(scene);
	if (state && scene.actionBar) state.tag.place(width, scene.actionBar.y, hudZoom(width, height));
}
