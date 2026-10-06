import { ParticleEmitter, Random } from 'mwg';
import { Container, Rectangle, Texture } from 'mwg/two-d/pixi-interop';
import type { LiveBurst } from './effectBursts';

const stars = new WeakMap<Texture, Texture>();

/** `Speck.STAR` (`effects/Speck.java`, tag `v3.3.8`): frame 1 of the 7px film. */
export function talentStarTexture(atlas: Texture): Texture {
	let star = stars.get(atlas);
	if (!star) {
		star = new Texture({ source: atlas.source, frame: new Rectangle(7, 0, 7, 7) });
		stars.set(atlas, star);
	}
	return star;
}

/** `TalentButton.upgradeTalent()` / `Speck.reset(STAR)` / `Speck.update()` (v3.3.8).
 * The caller supplies UI-local coordinates at the midpoint of the newly filled segment.
 * One birth at a time preserves Java's angle/speed/rotation/spin draw order. */
export function burstTalentStars(layer: Container, alive: LiveBurst[], atlas: Texture, x: number, y: number): void {
	const emitter = new ParticleEmitter({
		texture: talentStarTexture(atlas), max: 12, rate: 0, life: 1,
		speed: [0, 128], angle: [0, Math.PI * 2], gravity: { x: 0, y: 128 },
		scale: [1, 0], alpha: (p) => p < 0.2 ? p * 5 : (1 - p) * 1.25,
		spin: 0,
	});
	emitter.position.set(x, y);
	layer.addChild(emitter);
	for (let i = 0; i < 12; i++) {
		emitter.burst(1);
		const particle = emitter.particles[i]!;
		particle.rotation = Random.float(Math.PI * 2);
		particle.spin = Random.float(-Math.PI * 2, Math.PI * 2);
	}
	alive.push({ emitter, remaining: 1 });
}
