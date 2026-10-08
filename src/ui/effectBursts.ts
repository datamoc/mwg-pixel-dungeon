import { ParticleEmitter, type ParticleEmitterOptions } from 'mwg';
import { Container, Texture } from 'mwg/two-d/pixi-interop';
import { TILE } from '../dungeonConstants';
import type { DeathBurstSpec } from '../simulation/deathBursts';
import { gooWarnPourSpec, lotusLeafPourSpec, necroSummonPourSpec, pourAurasFor, type PourAuraSpec, type RemoteAuraCell } from '../simulation/pourAuras';
import type { Creature } from '../combat';
import { missingBlobCellEmitterOptions } from './blobCellEmitters';

/**
 * One-shot particle-burst constructors, moved verbatim from the scene as the
 * file-size refactor's forty-eighth extraction - the scene keeps thin wrappers
 * (`burstTeleportLight`, `burstShadowUp`, `playDeathBursts`) that bind its
 * emitter layer, live-burst list, FOV gate and audio cue. Behavior-identical:
 * every constant below is the scene's own, which for the shadow burst are
 * `ShadowParticle.UP`'s real values off `resetUp`/`update` (see the curse
 * infusion's coverage row) and for the death bursts are
 * `simulation/deathBursts.ts`'s Java-verified specs.
 */

/** A live one-shot burst owned by the scene's `updateEffectBursts` loop. */
export interface LiveBurst {
	emitter: ParticleEmitter;
	remaining: number;
}

function track(layer: Container, alive: LiveBurst[], emitter: ParticleEmitter, x: number, y: number, count: number, life: number): void {
	emitter.position.set(x * TILE, y * TILE);
	layer.addChild(emitter);
	emitter.burst(count);
	alive.push({ emitter, remaining: life });
}

/** `ScrollOfTeleportation.appear`'s arrival/departure light (shared by every
 * random teleport - scroll, Fadeleaf, curses, beacon, Blink, Golem, recall). */
export function spawnTeleportBurst(layer: Container, alive: LiveBurst[], x: number, y: number): void {
	const lightCurve = (t: number): number => (t < 0.2 ? t * 5 : (1 - t) * 1.25);
	const emitter = new ParticleEmitter({
		texture: Texture.WHITE,
		max: 3,
		rate: 0,
		life: 1,
		speed: 0,
		spin: Math.PI / 2,
		scale: lightCurve,
		alpha: lightCurve,
		spawn: { shape: 'rect', width: TILE, height: TILE },
	});
	track(layer, alive, emitter, x, y, 3, 1);
}

/** `new Flare(6, 32).color(color, true).show(ch.sprite, 2f)` - Java's own 6-point
 * star flare, `Cleanse.onCast()` (`actors/hero/spells/Cleanse.java`, pink 0xFF4CD2)
 * and `BlessSpell.castSpell()` (`actors/hero/spells/BlessSpell.java`, yellow
 * 0xFFFF00) both use the identical shape and 2s duration, only the color differs.
 * This port has no star-sprite flare, so colored sparkles on the same 2s beat
 * stand in for both (same colour, same duration). */
export function spawnFlare(layer: Container, alive: LiveBurst[], x: number, y: number, color: number): void {
	const emitter = new ParticleEmitter({
		texture: Texture.WHITE,
		max: 8,
		rate: 0,
		life: 2,
		speed: [8, 24] as [number, number],
		angle: [-Math.PI, 0] as [number, number],
		scale: [8, 0] as [number, number],
		alpha: (t: number) => 1 - t,
		tint: color,
		spawn: { shape: 'rect', width: TILE, height: TILE },
	});
	track(layer, alive, emitter, x, y, 8, 2);
}

/** `ch.sprite.burst(0xFFFFFF44, 5)` (`Sunray.java`'s hit flash, tag `v3.3.8`):
 * `CharSprite.burst()` is a quick outward poof of `count` particles in the
 * caller's tint/alpha, life ~0.4-1s per particle - reused here (not a
 * dedicated Sunray-only shape) since Java's own method is itself generic. */
export function spawnHitFlash(layer: Container, alive: LiveBurst[], x: number, y: number, count: number, color: number): void {
	const emitter = new ParticleEmitter({
		texture: Texture.WHITE,
		max: count,
		rate: 0,
		life: 0.6,
		speed: [8, 20] as [number, number],
		angle: [-Math.PI, 0] as [number, number],
		scale: [3, 0] as [number, number],
		alpha: (t: number) => 0.27 * (1 - t),
		tint: color,
		spawn: { shape: 'rect', width: TILE, height: TILE },
	});
	track(layer, alive, emitter, x, y, count, 0.6);
}

/** `Splash.at(p, dir, cone, color, n)` (`effects/Splash.java`, tag `v3.3.8`): `n` 4px `PixelParticle.Shrinking`
 * pixels of life 0.5-1.0s, thrown at 40-80px/s inside `dir +- cone/2` and pulled down at 100px/s^2. `x`/`y`
 * are the burst centre in tile units. The one stand-in: Java's particles stay fully opaque until they shrink
 * away, which `scale [4, 0]` with a flat alpha reproduces. */
export function spawnSplash(layer: Container, alive: LiveBurst[], x: number, y: number, dir: number, cone: number, color: number, n: number): void {
	if (n <= 0) return;
	const emitter = new ParticleEmitter({
		texture: Texture.WHITE, max: n, rate: 0, life: [0.5, 1] as [number, number],
		speed: [40, 80] as [number, number], angle: [dir - cone / 2, dir + cone / 2] as [number, number],
		gravity: { x: 0, y: 100 }, scale: [4, 0] as [number, number], alpha: () => 1, tint: color,
		spawn: { shape: 'rect', width: 0, height: 0 },
	});
	track(layer, alive, emitter, x, y, n, 1);
}

/** A short white chip burst for `Splash.at(cell, 0xFFFFFF, 5)` (`CrystalSpire.java`, v3.3.8).
 * The port uses five shrinking white pixels in place of Java's directional splash film. */
export function spawnCrystalSplash(layer: Container, alive: LiveBurst[], x: number, y: number): void {
	const emitter = new ParticleEmitter({
		texture: Texture.WHITE, max: 5, rate: 0, life: 0.45,
		speed: [12, 34] as [number, number], angle: [0, Math.PI * 2] as [number, number],
		scale: [3, 0] as [number, number], alpha: (t: number) => 1 - t, tint: 0xffffff,
		spawn: { shape: 'rect', width: TILE / 2, height: TILE / 2 },
	});
	track(layer, alive, emitter, x, y, 5, 0.45);
}

/** Particle stand-ins for SPD trap presentation factories (`levels/traps/*.java`,
 * tag `v3.3.8`). SPD's directional film particles are not available in the generic
 * white-pixel backend; burst counts, colors and broad direction are carried where known,
 * while timed emitter cadence and film artwork are simplified. */
export type TrapSpeckKind = 'rattle' | 'scream' | 'light' | 'frost' | 'ooze' | 'wool' | 'wound' | 'rock' | 'pitfall' | 'steam' | 'flame' | 'splash' | 'leaf' | 'blast' | 'elmo' | 'up';
export function spawnTrapSpecks(layer: Container, alive: LiveBurst[], x: number, y: number, kind: TrapSpeckKind): void {
	const options: Record<TrapSpeckKind, ParticleEmitterOptions & { count: number; duration: number }> = {
		scream: { texture: Texture.WHITE, max: 3, rate: 0, life: 0.8, speed: [10, 18] as [number, number], angle: [-Math.PI * 0.72, -Math.PI * 0.28] as [number, number], scale: [4, 0] as [number, number], alpha: (t) => 1 - t, tint: 0xFFFF88, spawn: { shape: 'rect', width: TILE / 3, height: TILE / 3 }, count: 3, duration: 0.8 },
		light: { texture: Texture.WHITE, max: 4, rate: 0, life: 1, speed: [8, 20] as [number, number], angle: [0, Math.PI * 2] as [number, number], scale: [4, 0] as [number, number], alpha: (t) => 1 - t, tint: 0xFFFFAA, spawn: { shape: 'rect', width: TILE, height: TILE }, count: 4, duration: 1 },
		frost: { texture: Texture.WHITE, max: 5, rate: 0, life: 0.45, speed: [12, 34] as [number, number], angle: [0, Math.PI * 2] as [number, number], scale: [3, 0] as [number, number], alpha: (t) => 1 - t, tint: 0xB2D6FF, spawn: { shape: 'rect', width: TILE / 2, height: TILE / 2 }, count: 5, duration: 0.45 },
		//`Goo.attackProc()` (`Goo.java`, tag `v3.3.8`): on the one-in-three Ooze proc,
		//`CharSprite.burst(0x000000, 5)` emits five black particles. White-pixel timing/shape
		//is a stand-in; color and count are preserved.
		ooze: { texture: Texture.WHITE, max: 5, rate: 0, life: 0.45, speed: [8, 24] as [number, number], angle: [0, Math.PI * 2] as [number, number], scale: [3, 0] as [number, number], alpha: (t) => 0.8 * (1 - t), tint: 0x000000, spawn: { shape: 'rect', width: TILE / 2, height: TILE / 2 }, count: 5, duration: 0.45 },
		wool: { texture: Texture.WHITE, max: 4, rate: 0, life: 0.7, speed: [4, 12] as [number, number], angle: [0, Math.PI * 2] as [number, number], scale: [5, 0] as [number, number], alpha: (t) => 1 - t, tint: 0xFFFFFF, spawn: { shape: 'rect', width: TILE / 2, height: TILE / 2 }, count: 4, duration: 0.7 },
		wound: { texture: Texture.WHITE, max: 5, rate: 0, life: 0.6, speed: [8, 20] as [number, number], angle: [0, Math.PI * 2] as [number, number], scale: [3, 0] as [number, number], alpha: (t) => 0.4 * (1 - t), tint: 0xCC2222, spawn: { shape: 'rect', width: TILE / 2, height: TILE / 2 }, count: 5, duration: 0.6 },
		rock: { texture: Texture.WHITE, max: 10, rate: 0, life: 0.7, speed: [28, 48] as [number, number], angle: [-Math.PI * 0.58, -Math.PI * 0.42] as [number, number], gravity: { x: 0, y: 90 }, scale: [5, 2] as [number, number], alpha: (t) => 1 - t, tint: 0x777777, spawn: { shape: 'rect', width: TILE, height: TILE / 4 }, count: 10, duration: 0.7 },
		pitfall: { texture: Texture.WHITE, max: 8, rate: 0, life: 0.8, speed: [8, 22] as [number, number], angle: [Math.PI * 0.35, Math.PI * 0.65] as [number, number], gravity: { x: 0, y: 36 }, scale: [4, 0] as [number, number], alpha: (t) => 1 - t, tint: 0x806044, spawn: { shape: 'rect', width: TILE, height: TILE }, count: 8, duration: 0.8 },
		steam: { texture: Texture.WHITE, max: 10, rate: 0, life: 1, speed: [10, 15] as [number, number], angle: [-Math.PI * 0.55, -Math.PI * 0.45] as [number, number], spin: [0, Math.PI] as [number, number], scale: (t) => 1 + t, alpha: (t) => Math.sqrt(Math.min(t, 1 - t) * 0.5), tint: 0xCCCCCC, spawn: { shape: 'rect', width: TILE / 2, height: TILE / 2 }, count: 10, duration: 1 },
		flame: { texture: Texture.WHITE, max: 10, rate: 0, life: 0.6, speed: 0, angle: [-Math.PI / 2, -Math.PI / 2] as [number, number], gravity: { x: 0, y: -80 }, scale: (t) => 4 * (1 - t), alpha: (t) => t < 1 / 5 ? t * 5 : 1 - t, tint: 0xEE7722, spawn: { shape: 'rect', width: TILE, height: TILE }, count: 10, duration: 0.6 },
		//`SewerLevel.destroy()` (tag `v3.3.8`): `Splash.at(pos, 0xFF507B5D, 10)` when a
		//barrel or alt burns - ten green-teal shards, same white-pixel stand-in.
		splash: { texture: Texture.WHITE, max: 10, rate: 0, life: 0.6, speed: [8, 28] as [number, number], angle: [0, Math.PI * 2] as [number, number], scale: [3, 0] as [number, number], alpha: (t) => 1 - t, tint: 0x507B5D, spawn: { shape: 'rect', width: TILE / 2, height: TILE / 2 }, count: 10, duration: 0.6 },
		//`Plant.wither()` (tag `v3.3.8`): `LeafParticle.GENERAL` bursts 6 leaves tinted
		//at random from 0x004400 to 0x88CC44 - the white-pixel stand-in takes the
		//midpoint 0x448822 as a single tint.
		leaf: { texture: Texture.WHITE, max: 6, rate: 0, life: 0.6, speed: [8, 28] as [number, number], angle: [0, Math.PI * 2] as [number, number], scale: [3, 0] as [number, number], alpha: (t) => 1 - t, tint: 0x448822, spawn: { shape: 'rect', width: TILE / 2, height: TILE / 2 }, count: 6, duration: 0.6 },
		//`Bomb.explode()` (tag `v3.3.8`): `BlastParticle.FACTORY` bursts 30 orange
		//(0xEE7722) motes when the blast is destructive, FOV-gated by the caller.
		blast: { texture: Texture.WHITE, max: 30, rate: 0, life: 0.8, speed: [32, 64] as [number, number], angle: [-Math.PI, 0] as [number, number], gravity: { x: 0, y: 50 }, scale: [8, 0] as [number, number], alpha: (t) => 1 - t, tint: 0xEE7722, spawn: { shape: 'rect', width: TILE, height: TILE }, count: 30, duration: 0.8 },
		//`GooSprite.triggerEmitters()` (tag `v3.3.8`): every warn emitter bursts 10 `ElmoParticle` (0x22EE66, 0.6s, static start rising at -80, shrinking from 4) - the same white-pixel stand-in shape as `flame`, only the tint differs.
		//`Speck.RATTLE` (the Necromancer's `summoningBones`, `NecromancerSprite`): five pale bone chips tossed up and settling.
		rattle: { texture: Texture.WHITE, max: 5, rate: 0, life: 0.6, speed: [14, 30] as [number, number], angle: [-Math.PI * 0.8, -Math.PI * 0.2] as [number, number], gravity: { x: 0, y: 90 }, scale: (t) => 3 * (1 - t * 0.5), alpha: (t) => 1 - t * t, tint: 0xE8E4D0, spawn: { shape: 'rect', width: TILE / 2, height: TILE / 4 }, count: 5, duration: 0.6 },
		elmo: { texture: Texture.WHITE, max: 10, rate: 0, life: 0.6, speed: 0, angle: [-Math.PI / 2, -Math.PI / 2] as [number, number], gravity: { x: 0, y: -80 }, scale: (t) => 4 * (1 - t), alpha: (t) => t < 1 / 5 ? t * 5 : 1 - t, tint: 0x22EE66, spawn: { shape: 'rect', width: TILE, height: TILE }, count: 10, duration: 0.6 },
		//`ScrollOfUpgrade.upgrade()` (`ScrollOfUpgrade.java:149-151`, tag `v3.3.8`):
		//`Speck.factory(Speck.UP)` x3 on the hero - the same call `StoneOfAugmentation.apply()`
		//makes with either augment choice. White up-drifting pixels stand in for the UP film.
		up: { texture: Texture.WHITE, max: 3, rate: 0, life: 0.6, speed: 0, angle: [-Math.PI / 2, -Math.PI / 2] as [number, number], gravity: { x: 0, y: -80 }, scale: (t) => 3 * (1 - t), alpha: (t) => t < 1 / 5 ? t * 5 : 1 - t, tint: 0xFFFFFF, spawn: { shape: 'rect', width: TILE / 2, height: TILE / 2 }, count: 3, duration: 0.6 },
	};
	const { count, duration, ...emitterOptions } = options[kind];
	const emitter = new ParticleEmitter(emitterOptions);
	track(layer, alive, emitter, x, y, count, duration);
}

/**
 * `WandOfBlastWave.BlastWave.blast(pos, radius)` (`items/wands/WandOfBlastWave.java`, tag
 * `v3.3.8`): the 16x16 `Effects.Type.RIPPLE` frame, centred on the tile, scaled from 0 to
 * `radius` (in tiles, since the frame is one tile wide) while its alpha falls 1 -> 0 over
 * `TIME_TO_FADE = 0.2s`. Rides the one-shot `LiveBurst` list as a single-particle emitter whose
 * sprite is the ripple frame, so no scene state is added. `x`/`y` are the tile's cell
 * coordinates; `hardLight` is Java's optional `hardlight` tint (unused by `FireBall`).
 */
export function spawnBlastWave(layer: Container, alive: LiveBurst[], ripple: Texture, x: number, y: number, radius: number, hardLight?: number): void {
	const emitter = new ParticleEmitter({
		texture: ripple,
		max: 1,
		rate: 0,
		life: 0.2,
		speed: 0,
		scale: (t) => t * radius,
		alpha: (t) => 1 - t,
		...(hardLight !== undefined ? { tint: hardLight } : {}),
	});
	track(layer, alive, emitter, x + 0.5, y + 0.5, 1, 0.2);
}

/** Rising purple motes: the curse infusion's five, and the death-burst
 * table's guard/succubus/ward counts through `spawnDeathBursts` below. */
export function spawnShadowBurst(layer: Container, alive: LiveBurst[], x: number, y: number, count: number): void {
	const emitter = new ParticleEmitter({
		texture: Texture.WHITE,
		max: count,
		rate: 0,
		life: 1,
		speed: [32, 48.7] as [number, number],
		angle: [-Math.PI / 2 - 0.245, -Math.PI / 2 + 0.245] as [number, number],
		scale: [6, 0] as [number, number],
		alpha: (t: number) => (t > 0.5 ? (1 - t) * (1 - t) * 4 : t * 2),
		tint: 0x440044,
		spawn: { shape: 'rect', width: TILE, height: TILE },
	});
	track(layer, alive, emitter, x, y, count, 1);
}

/** `MagicMissile.EarthParticle` (`effects/MagicMissile.java:368-427`, tag v3.3.8): a 0.5s
 * `PixelParticle.Shrinking` pixel whose constructor sets `acc.set(0, +40)`, tinted one-in-ten
 * gold (`ColorMath.random(0xFFF266, 0x80771A)`) and otherwise brown
 * (`ColorMath.random(0x805500, 0x332500)`). `WandOfLivingEarth` bursts it from
 * `centerEmitter()` on its zap/reform sites, in two flavours:
 * - `burst` (`resetBurst`) flies outwards at `polar(0..2pi, 40..60)`;
 * - `attract` (`resetAttract`) rolls the same omni direction at 24-32px/s but is then placed
 *   `speed * lifespan` *back* from the emitter with `acc` cleared, so the mote drifts *into*
 *   the sprite over its whole life - this is the guardian/hero "rock gathers" tell.
 * Callers pass Java's own counts: `8 + buffedLvl()/2` per `ATTRACT` site, `5 + buffedLvl()/2`
 * per `BURST` one.
 * Simplified (white-pixel backend, same constraint as the trap specks above): the counts,
 * 0.5s life, both speed bands, `burst`'s +40px/s^2 fall and the brown midpoint tint are kept,
 * but the backend has no per-particle target, so `attract` spawns across the 12-16px ring
 * Java's pre-positioning lays out (ellipse, radius 16) and drifts rather than converging, and
 * the 1-in-10 gold shimmer is not rolled. */
export function spawnEarthBurst(
	layer: Container, alive: LiveBurst[], x: number, y: number,
	kind: 'burst' | 'attract', count: number,
): void {
	if (count <= 0) return;
	const attract = kind === 'attract';
	const emitter = new ParticleEmitter({
		texture: Texture.WHITE,
		max: count,
		rate: 0,
		life: 0.5,
		speed: attract ? ([24, 32] as [number, number]) : ([40, 60] as [number, number]),
		angle: [0, Math.PI * 2] as [number, number],
		gravity: attract ? { x: 0, y: 0 } : { x: 0, y: 40 },
		scale: [4, 0] as [number, number],
		alpha: () => 1,
		tint: 0x5a3d00,
		spawn: attract
			? { shape: 'ellipse' as const, width: 32, height: 32 }
			: { shape: 'rect' as const, width: TILE, height: TILE },
	});
	track(layer, alive, emitter, x, y, count, 0.5);
}

/** A continuous pour aura owned by `syncPourAuras` below, pinned to its own cell so remote warn emitters can sit off-creature. */
export interface LiveAura {
	x: number;
	y: number;
	emitter: ParticleEmitter;
	key: string;
}

function auraKey(specs: PourAuraSpec[]): string {
	return JSON.stringify(specs);
}

function spawnPourAura(layer: Container, spec: PourAuraSpec, x: number, y: number): ParticleEmitter {
	//`ParticleEmitter.start()` is the pour switch: Java's `pour(factory,
	//interval)` becomes `rate: 1/interval` with the pool sized for two
	//lifetimes of headroom. `life`/`speed`/`tint` ranges are Java's own
	//`Random.Float` ranges; the `size` pair is not expressible (an emitter
	//`scale` pair reads birth-to-death, not a per-particle draw), so ranged
	//sizes settle on the midpoint, stated not silent.
	const lifeMax = Array.isArray(spec.life) ? spec.life[1] : spec.life;
	const size = Array.isArray(spec.size) ? (spec.size[0] + spec.size[1]) / 2 : spec.size;
	const emitter = new ParticleEmitter({
		texture: Texture.WHITE,
		max: Math.ceil(spec.rate * lifeMax * 2) + 8,
		rate: spec.rate,
		life: spec.life,
		speed: [spec.speedMin, spec.speedMax] as [number, number],
		angle: [-Math.PI / 2 + (spec.angleOffset ?? 0) - spec.spread, -Math.PI / 2 + (spec.angleOffset ?? 0) + spec.spread] as [number, number],
		gravity: { x: 0, y: spec.gravity },
		scale: (spec.grow ? [spec.grow[0], spec.grow[1]] : spec.shrink ? [size, 0] : [size, size]) as [number, number],
		alpha: spec.fade === 'shadow'
			? (t: number) => (t > 0.5 ? (1 - t) * (1 - t) * 4 : t * 2)
			: spec.fade === 'smoke'
				? (t: number) => { const remaining = 1 - t; return remaining > 0.8 ? 1 - remaining : remaining * 0.25; }
				: (t: number) => 1 - t,
		tint: spec.tint,
		spawn: { shape: 'rect', width: spec.spawnRect?.[0] ?? TILE, height: spec.spawnRect?.[1] ?? TILE },
	});
	emitter.position.set(x * TILE + (spec.spawnRect?.[2] ?? 0), y * TILE + (spec.spawnRect?.[3] ?? 0));
	layer.addChild(emitter);
	emitter.start();
	return emitter;
}

/** Per-scene live auras, so `syncPourAuras` never touches scene state (the
 * file-size budget leaves `dungeonScene.ts` no room for even a field). */
const aurasByScene = new WeakMap<object, Map<unknown, LiveAura[]>>();

/** Minimal scene surface the aura sync reads - everything here already exists. */
export interface PourAuraScene {
	creatures: Iterable<Creature & { x: number; y: number; allyKind?: string; elementalType?: 'fire' | 'frost' | 'shock' | 'chaos'; yogFistType?: 'burning' | 'soiled' | 'rotting' | 'rusted' | 'bright' | 'dark'; dmSupercharged?: boolean; beamCharged?: boolean; hasGnollSapper?: boolean }>;
	fov: { isVisible(x: number, y: number): boolean };
	effectLayer: Container;
	gnollHasSapper?: (creature: Creature) => boolean;
	/** Remote warn cells for a charging Goo (`simulation/pourAuras.ts`'s `gooPumpWarnCells`); absent (or returning undefined) means no remote emitters. */
	gooPumpWarnCells?: (creature: Creature) => RemoteAuraCell[] | undefined;
	/** Leaf-range cells for a Lotus ally (`simulation/pourAuras.ts`'s `lotusLeafCells`); absent (or returning undefined) means no remote emitters. */
	lotusLeafCells?: (creature: Creature) => RemoteAuraCell[] | undefined;
	/** Summoning-telegraph cells for a Necromancer/Spectral (`simulation/pourAuras.ts`'s `necroSummonCells`); absent (or returning undefined) means no remote emitters. */
	necroSummonCells?: (creature: Creature) => RemoteAuraCell[] | undefined;
	/** Boss-bar bleed latch and chrome (`BossHealthBar.blood`); absent in headless callers, which then get no bar emitter. */
	bossBleeding?: boolean;
	bossChrome?: Container;
	bossNameLabel?: Container;
	stage?: Container;
}

const bossBloodByScene = new WeakMap<object, ParticleEmitter>();

/**
 * `BossHealthBar.blood` (`ui/BossHealthBar.java` 127-132 and 197-203, tag `v3.3.8`): a `BloodParticles.FACTORY`
 * pour at interval 0.3 s over the 6x6 skull while `bleeding`. `BloodParticles`: tint 0xCC0000, life 0.8,
 * size 4 shrinking, `acc` +40 px/s^2, speed 0, `am = p > 0.6 ? (1 - p) * 2.5 : 1` with `p = left / lifespan`
 * (so the fade-in is over the first 0.32 s: `t = 1 - p`, `am = t < 0.4 ? t * 2.5 : 1`). The chrome is drawn at 2x
 * here, so size, gravity and spawn box are doubled. Stand-in: the skull is the chrome's own baked-in pixels
 * (it is not a separate `Image` that can be tinted), so Java's `skull.tint(0xcc0000, 0.6)` is reproduced by the bar and label tint.
 */
function syncBossBlood(scene: PourAuraScene, dt: number): void {
	const chrome = scene.bossChrome;
	const stage = scene.stage;
	if (!chrome || !stage) return;
	let emitter = bossBloodByScene.get(scene);
	const on = scene.bossBleeding === true && chrome.visible;
	if (!emitter) {
		if (!on) return;
		const scale = chrome.scale.x;
		emitter = new ParticleEmitter({
			texture: Texture.WHITE, max: 12, rate: 1 / 0.3, life: 0.8, speed: 0,
			gravity: { x: 0, y: 40 * scale }, scale: [4 * scale, 0] as [number, number],
			alpha: (t: number) => (t < 0.4 ? t * 2.5 : 1), tint: 0xcc0000,
			spawn: { shape: 'rect', width: 6 * scale, height: 6 * scale },
		});
		const label = scene.bossNameLabel;
		const at = label && label.parent === stage ? stage.getChildIndex(label) + 1 : stage.children.length;
		stage.addChildAt(emitter, at);
		bossBloodByScene.set(scene, emitter);
		emitter.start();
	}
	const scale = chrome.scale.x;
	emitter.position.set(chrome.x + 5 * scale, chrome.y + 5 * scale);
	//`blood.on = bleeding`: switching off stops emission, live drops finish falling (Java's emitter keeps updating).
	if (on) emitter.start(); else emitter.stop();
	emitter.visible = chrome.visible;
	if (dt > 0) emitter.update(dt);
}

/**
 * Continuous pour auras (`simulation/pourAuras.ts`), synced every frame the
 * way Java's sprite `update()` re-poses its emitters: a creature whose spec
 * set changed (supercharge lit, goo bloodied or pumped, eye charged, warn ring moved) is rebuilt, a
 * creature with none loses its emitter, and everything follows cells and FOV.
 */
export function syncPourAuras(scene: PourAuraScene, dt = 0): void {
	let live = aurasByScene.get(scene);
	if (!live) {
		live = new Map();
		aurasByScene.set(scene, live);
	}
	syncBossBlood(scene, dt);
	const warnSpec = gooWarnPourSpec();
	const leafSpec = lotusLeafPourSpec();
	const summonSpec = necroSummonPourSpec();
	const seen = new Set<unknown>();
	for (const creature of scene.creatures) {
		seen.add(creature);
		const specs = pourAurasFor({
			...creature,
			hasGnollSapper: creature.kind === 'gnollGeomancer' && (scene.gnollHasSapper?.(creature) ?? false),
		});
		//Remote pour rings (Goo's pump-up warn cells, the Lotus ally's leaf range) pour their own spec onto remote cells; each gets its own emitter so it can sit (and FOV-gate) at its own cell instead of following the creature.
		const warn = scene.gooPumpWarnCells?.(creature) ?? [];
		const leaves = scene.lotusLeafCells?.(creature) ?? [];
		const summons = scene.necroSummonCells?.(creature) ?? [];
		const key = `${auraKey(specs)}|${warn.map((cell) => `${cell.x},${cell.y}`).join(';')}|${leaves.map((cell) => `${cell.x},${cell.y}`).join(';')}|${summons.map((cell) => `${cell.x},${cell.y}`).join(';')}`;
		const placements: { spec: PourAuraSpec; x: number; y: number }[] = [...specs.map((spec) => ({ spec, x: creature.x, y: creature.y })), ...warn.map((cell) => ({ spec: warnSpec, x: cell.x, y: cell.y })), ...leaves.map((cell) => ({ spec: leafSpec, x: cell.x, y: cell.y })), ...summons.map((cell) => ({ spec: summonSpec, x: cell.x, y: cell.y }))];
		const current = live.get(creature);
		if (current && current[0]?.key === key && current.length === placements.length) {
			//P36: position and FOV visibility are the emitters' own now - `attach`'s thunk and
			//`visible` callback, consulted on every `update` tick below. The pass keeps only the
			//spec-change rebuild keyed above (and the stepping: hidden auras keep simulating,
			//the framework's documented visibility semantics - the old pass froze them, this is
			//the one behavior change the adoption carries, closer to Java's always-running FX).
			for (let i = 0; i < placements.length; i++) {
				if (dt > 0) current[i]!.emitter.update(dt);
			}
			continue;
		}
		if (current) {
			for (const aura of current) aura.emitter.destroy();
			live.delete(creature);
		}
		if (placements.length === 0) continue;
		const built: LiveAura[] = placements.map((placement, i) => {
			const emitter = spawnPourAura(scene.effectLayer, placement.spec, placement.x, placement.y);
			//P36: the aura's own cells follow the live source - the creature for its own specs,
			//the recorded cell for the remote rings (stable for the aura's life, since the key
			//covers the cells and any change rebuilds above); the spawn-rect offset rides along,
			//and FOV gates drawing without freezing the simulation.
			const offX = placement.spec.spawnRect?.[2] ?? 0;
			const offY = placement.spec.spawnRect?.[3] ?? 0;
			const source = i < specs.length ? creature : placement;
			emitter.attach(() => ({ x: source.x * TILE + offX, y: source.y * TILE + offY }), { visible: () => scene.fov.isVisible(source.x, source.y) });
			if (dt > 0) emitter.update(dt);
			return { emitter, key, x: placement.x, y: placement.y };
		});
		live.set(creature, built);
	}
	for (const [creature, auras] of live) {
		if (seen.has(creature)) continue;
		for (const aura of auras) aura.emitter.destroy();
		live.delete(creature);
	}
}

/** Minimal blob-cell surface used by the visual sync below. */
export interface BlobVisualLayer { id: string; tint: number; volumeAt: (x: number, y: number) => number; }
interface BlobVolumeSource { volumeAt(x: number, y: number): number; }
export interface BlobVisualScene {
	level: { width: number; height: number };
	fov: { isVisible(x: number, y: number): boolean };
	effectLayer: Container;
	plantFreeze?: BlobVolumeSource;
	paralyticGas?: BlobVolumeSource;
	stenchGas?: BlobVolumeSource;
	confusionGas?: BlobVolumeSource;
	inferno?: BlobVolumeSource;
	electricity?: BlobVolumeSource;
}

const blobCellsByScene = new WeakMap<object, Map<string, LiveAura>>();

/** Java's Speck gas/snow angles are in degrees/sec (`Speck.reset` cases TOXIC/CORROSION/SMOKE
 * `angularSpeed = 30`, BLIZZARD `Random.Float(200, 300) * ±1`). */
const DEG = Math.PI / 180;

/** Half-life triangle fade used by Speck TOXIC/BLIZZARD (`am = sqrt(min(p,1-p)*0.5)` with
 * Java's `p = left/lifespan` counting down, so `min(t, 1-t)` in age-forward time) and by
 * CORROSION/SMOKE without the `*0.5`. WebParticle is the plain triangle (`min(t,1-t)`). */
function speckHalfLifeAlpha(withHalf: boolean): (t: number) => number {
	return (t: number) => Math.sqrt(Math.min(t, 1 - t) * (withHalf ? 0.5 : 1));
}

/**
 * Per-kind cell factories from each blob's Java `use()` (tag `v3.3.8`):
 * Fire every 0.03s; Toxic/Corrosive/Paralytic/Stench/Confusion/Inferno/Blizzard Specks every
 * 0.4s; WebParticle every 0.25s (three particles per emit); SmokeScreen every 0.1s; Freezing
 * SnowParticle and Electricity SparkParticle every 0.05s.
 * Cadence is `rate = 1/interval` (Web multiplies by its 3-per-emit). Shapes approximate the
 * Java particle classes with `Texture.WHITE` + tint/spin/curves - no Speck/steam film frames.
 * Remaining gaps (stated, not silent): Speck STEAM film art; `CorrosionParticle`'s life-time
 * tint lerp `0xAAAAAA -> 0xFF8800` (mwg `tint` draws once at birth); FlameParticle's
 * light-mode blend; Web's Y-only stretch (`scale.y = 12 + p*6`) as a uniform scale; Java's
 * per-particle random Confusion tint is a fixed blue-purple per cell, and Inferno spin's random
 * sign is fixed positive per emitter.
 */
function blobCellEmitterOptions(layer: BlobVisualLayer): ParticleEmitterOptions {
	const missingKind = missingBlobCellEmitterOptions(layer);
	if (missingKind) return missingKind;
	const base = { texture: Texture.WHITE, tint: layer.tint, spawn: { shape: 'rect' as const, width: TILE, height: TILE } };
	switch (layer.id) {
		case 'fire': {
			//`FlameParticle`: color 0xEE7722, life 0.6, speed 0, acc (0,-80), size 4
			//shrinking (`PixelParticle.Shrinking`), alpha fades in over the first 20%
			//of age (`p > 0.8 ? (1-p)*5 : 1` with `p = left/lifespan`).
			const interval = 0.03;
			const life = 0.6;
			return {
				...base, tint: 0xEE7722,
				max: Math.ceil((1 / interval) * life * 2) + 8,
				rate: 1 / interval,
				life,
				speed: 0,
				gravity: { x: 0, y: -80 },
				scale: (t: number) => 4 * (1 - t),
				alpha: (t: number) => (t < 0.2 ? t * 5 : 1),
			};
		}
		case 'toxicGas': {
			//`Speck.TOXIC`: hardlight 0x50FF60, angularSpeed 30, life 1-3s, STEAM film.
			const interval = 0.4;
			return {
				...base, tint: 0x50FF60,
				max: Math.ceil((1 / interval) * 3 * 2) + 8,
				rate: 1 / interval,
				life: [1, 3] as [number, number],
				speed: 0,
				angle: [0, Math.PI * 2] as [number, number],
				spin: 30 * DEG,
				scale: (t: number) => 2 - t,
				alpha: speckHalfLifeAlpha(true),
			};
		}
		case 'corrosiveGas': {
			//`Speck.CORROSION`: hardlight 0xAAAAAA (Java then lerps to 0xFF8800 over
			//age in `Speck.update` - not modelled on this birth-time tint), life 1-3s.
			const interval = 0.4;
			return {
				...base, tint: 0xAAAAAA,
				max: Math.ceil((1 / interval) * 3 * 2) + 8,
				rate: 1 / interval,
				life: [1, 3] as [number, number],
				speed: 0,
				angle: [0, Math.PI * 2] as [number, number],
				spin: 30 * DEG,
				scale: (t: number) => 2 - t,
				alpha: speckHalfLifeAlpha(false),
			};
		}
		case 'blizzard': {
			//`Speck.BLIZZARD`: hardlight 0xFFFFFF, angularSpeed ±(200..300) per particle
			//in Java (sign rolled at reset); mwg picks one positive range per emitter, so
			//the spin direction is fixed here - stated, not silent.
			const interval = 0.4;
			return {
				...base, tint: 0xFFFFFF,
				max: Math.ceil((1 / interval) * 3 * 2) + 8,
				rate: 1 / interval,
				life: [1, 3] as [number, number],
				speed: 0,
				angle: [0, Math.PI * 2] as [number, number],
				spin: [200 * DEG, 300 * DEG] as [number, number],
				scale: (t: number) => 2 - t,
				alpha: speckHalfLifeAlpha(true),
			};
		}
		case 'stormCloud': {
			//`StormCloud.use()` pours `Speck.STORM` every 0.4s (life 1-3s); the film is a spinning, expanding pale-blue square here.
			const interval = 0.4;
			return {
				...base, tint: 0x8EE3FF,
				max: Math.ceil((1 / interval) * 3 * 2) + 8,
				rate: 1 / interval, life: [1, 3] as [number, number], speed: 0,
				angle: [0, Math.PI * 2] as [number, number], spin: [-30 * DEG, 30 * DEG] as [number, number],
				scale: (t: number) => 1 + t,
				alpha: speckHalfLifeAlpha(true),
			};
		}
		case 'plantFreeze': {
			//`Freezing.use()` starts `SnowParticle.FACTORY` every 0.05s; the Java flakes
			//fall at 5-8px/s for 1.2s and pulse alpha triangularly to 0.75.
			const interval = 0.05;
			return {
				...base, tint: 0xFFFFFF,
				max: Math.ceil((1 / interval) * 1.2 * 2) + 8,
				rate: 1 / interval, life: 1.2, speed: [5, 8] as [number, number],
				angle: [Math.PI / 2, Math.PI / 2] as [number, number],
				alpha: (t: number) => 1.5 * Math.min(t, 1 - t),
			};
		}
		case 'paralyticGas':
		case 'stenchGas':
		case 'confusionGas':
		case 'inferno': {
			//These `Blob.use()` methods pour one `Speck` every 0.4s (life 1-3s).
			//The Java speck film is represented by a spinning, expanding tinted square.
			const interval = 0.4;
			const specs = {
				paralyticGas: { tint: 0xFFFF66, spin: -30 * DEG, half: true },
				stenchGas: { tint: 0x003300, spin: -30 * DEG, half: false },
				confusionGas: { tint: 0x500080, spin: [-20 * DEG, 20 * DEG] as [number, number], half: true },
				inferno: { tint: 0xEE7722, spin: [200 * DEG, 300 * DEG] as [number, number], half: true },
			}[layer.id as 'paralyticGas' | 'stenchGas' | 'confusionGas' | 'inferno'];
			return {
				...base, tint: specs.tint,
				max: Math.ceil((1 / interval) * 3 * 2) + 8,
				rate: 1 / interval, life: [1, 3] as [number, number], speed: 0,
				angle: [0, Math.PI * 2] as [number, number], spin: specs.spin,
				scale: (t: number) => 1 + t,
				alpha: speckHalfLifeAlpha(specs.half),
			};
		}
		case 'electricity': {
			//`Electricity.use()` starts `SparkParticle.FACTORY` every 0.05s; Java
			//sparks launch upward at 20-40px/s, fall under +50px/s², and live 0.5-1s.
			const interval = 0.05;
			return {
				...base, tint: 0xFFFFFF,
				max: Math.ceil((1 / interval) * 1 * 2) + 8,
				rate: 1 / interval, life: [0.5, 1] as [number, number],
				speed: [20, 40] as [number, number], angle: [-Math.PI, 0] as [number, number],
				gravity: { x: 0, y: 50 }, scale: (t: number) => 5 * (1 - t),
			};
		}
		case 'web': {
			//`WebParticle`: color 0xCCCCCC, life 2s, three particles per pour tick
			//(`FACTORY.emit` recycles 3), random initial angle, triangle alpha,
			//`scale.y = 12 + p*6` (Java stretches only Y; approximated uniformly).
			const interval = 0.25;
			const perEmit = 3;
			const rate = (perEmit / interval);
			return {
				...base, tint: 0xCCCCCC,
				max: Math.ceil(rate * 2 * 2) + 8,
				rate,
				life: 2,
				speed: 0,
				angle: [0, Math.PI * 2] as [number, number],
				scale: (t: number) => 12 + (1 - t) * 6,
				alpha: (t: number) => Math.min(t, 1 - t),
			};
		}
		case 'smokeScreen': {
			//`Speck.SMOKE`: hardlight 0x000000, angularSpeed 30, life 1-1.5s.
			const interval = 0.1;
			return {
				...base, tint: 0x000000,
				max: Math.ceil((1 / interval) * 1.5 * 2) + 8,
				rate: 1 / interval,
				life: [1, 1.5] as [number, number],
				speed: 0,
				angle: [0, Math.PI * 2] as [number, number],
				spin: 30 * DEG,
				scale: (t: number) => 2 - t,
				alpha: speckHalfLifeAlpha(false),
			};
		}
		default: {
			//Unknown kind (or a caller that only supplies a tint): keep the old
			//generic rising mote so nothing silently loses its cell marker.
			return {
				...base,
				max: 5, rate: 2, life: 1.2,
				speed: [2, 8] as [number, number], angle: [-Math.PI, 0] as [number, number],
				scale: [4, 0] as [number, number], alpha: (t: number) => 1 - t,
			};
		}
	}
}

/** Continuous per-cell emitters for active blobs: Java's `Blob.use(BlobEmitter)` pours a
 * factory over every cell with volume (tag `v3.3.8` - see `blobCellEmitterOptions` for the
 * per-kind Java cites). FOV-gated; cells that empty destroy their emitter. */
export function syncBlobCells(scene: BlobVisualScene, layers: readonly BlobVisualLayer[], dt = 0): void {
	let live = blobCellsByScene.get(scene);
	if (!live) { live = new Map(); blobCellsByScene.set(scene, live); }
	const seen = new Set<string>();
	const activeLayers = [...layers];
	const present = new Set(layers.map((layer) => layer.id));
	const extra: ReadonlyArray<readonly [string, BlobVolumeSource | undefined, number]> = [
		['plantFreeze', scene.plantFreeze, 0xFFFFFF],
		['paralyticGas', scene.paralyticGas, 0xFFFF66],
		['stenchGas', scene.stenchGas, 0x003300],
		['confusionGas', scene.confusionGas, 0x500080],
		['inferno', scene.inferno, 0xEE7722],
		['electricity', scene.electricity, 0xFFFFFF],
	];
	for (const [id, blob, tint] of extra) if (blob && !present.has(id)) activeLayers.push({ id, tint, volumeAt: (x, y) => blob.volumeAt(x, y) });
	for (const layer of activeLayers) for (let y = 1; y < scene.level.height - 1; y++) for (let x = 1; x < scene.level.width - 1; x++) {
		if (layer.volumeAt(x, y) <= 0) continue;
		const key = `${layer.id}:${x}:${y}`; seen.add(key);
		let current = live.get(key);
		if (!current) {
			const emitter = new ParticleEmitter(blobCellEmitterOptions(layer));
			emitter.position.set(x * TILE, y * TILE); scene.effectLayer.addChild(emitter); emitter.start();
			current = { emitter, key, x, y }; live.set(key, current);
		} else current.emitter.position.set(x * TILE, y * TILE);
		current.emitter.visible = scene.fov.isVisible(x, y);
		if (current.emitter.visible && dt > 0) current.emitter.update(dt);
	}
	for (const [key, current] of live) if (!seen.has(key)) { current.emitter.destroy(); live.delete(key); }
}

/** One-shot monster death/zap bursts from `simulation/deathBursts.ts`. */
export function spawnDeathBursts(layer: Container, alive: LiveBurst[], specs: DeathBurstSpec[], x: number, y: number, cue: (name: string) => void): void {
	for (const spec of specs) {
		const emitter = new ParticleEmitter({
			texture: Texture.WHITE,
			max: spec.count,
			rate: 0,
			life: spec.life,
			speed: [spec.speedMin, spec.speedMax] as [number, number],
			angle: [-Math.PI / 2 - spec.spread, -Math.PI / 2 + spec.spread] as [number, number],
			gravity: { x: 0, y: spec.gravity },
			scale: (spec.shrink ? [spec.size, 0] : [spec.size, spec.size]) as [number, number],
			alpha: spec.fade === 'shadow'
				? (t: number) => (t > 0.5 ? (1 - t) * (1 - t) * 4 : t * 2)
				: (t: number) => 1 - t,
			tint: spec.tint,
			spawn: { shape: 'rect', width: TILE, height: TILE },
		});
		track(layer, alive, emitter, x, y, spec.count, spec.life);
		if (spec.sound) cue(spec.sound);
	}
}
