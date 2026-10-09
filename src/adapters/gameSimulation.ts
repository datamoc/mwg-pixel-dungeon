import { Scheduler, SimulationRuntime, type Actor, type SimulationRuntimeRule } from 'mwg/simulation';
import { createHandles, type Generator } from 'mwg';
import { ambientGenerator, leaseRandom, resolveRandom } from './simulationStreams';
import type { Combatant } from '../simulation/combatState';
import { resolveAttack, type AttackResolution } from '../simulation/attackResolution';
import { advanceHunger, exertHunger, type HungerEvent, type HungerState } from '../simulation/hunger';
import { planHeroAction, type HeroActionPlan } from '../simulation/heroActions';
import { planMovement, type MovementPlan, type MovementWorld } from '../simulation/movement';
import { planSearch, type SearchOptions, type SearchOutcome, type SearchWorld } from '../simulation/search';
import { simulationRandom } from './mwgRandom';
import type { SimulationRandom } from '../simulation/random';
import { finishHeroTurn, type HeroTurnEffects, type HeroTurnResult } from '../simulation/heroTurn';
import { vertigoStep } from '../simulation/vertigo';
import { throwLanding } from '../simulation/throwLanding';
import { bruteRevival, endureBonus, postCurveAbsorbs, type PostCurveInputs, type PostCurveResult, lifeLinkShare, type EndureInputs, type EndureResult, type BruteRevival, type BruteRevivalInputs } from '../simulation/attackSoaks';
import { advanceBuffs, applyBuff, reigniteBuff, type BuffAppliedEvent, type BuffId, type BuffState } from '../simulation/buffs';
import { naturalRegenerationTurn, type NaturalRegenerationInput, type NaturalRegenerationResult } from '../simulation/regeneration';
import { defenseCuts, type DefenseCutInputs } from '../simulation/attackDefenseCuts';
import { shoveStep } from '../simulation/shove';
import { charmRecover } from '../simulation/charmRecover';
import { onHitDamage, type OnHitDamageInputs } from '../simulation/onHitDamage';
import { procRoll, type ProcRollInputs } from '../simulation/attackProcRolls';
import { heroMitigation, type HeroMitigation, type HeroMitigationInputs } from '../simulation/heroMitigation';
import { dartTrapDamage } from '../simulation/trapDamage';
import { heroFallLanding, type FallLanding } from '../simulation/chasmJump';
import { repulsionDecision, type RepulsionDecision } from '../simulation/attackGlyphs';
import { defenderGlyphDecision, type DefenderGlyphDecision, type DefenderGlyphInputs } from '../simulation/attackGlyphs';
import { resolveAttackWeaponAffixes, type WeaponAffixResolution, type WeaponAffixState } from '../simulation/attackWeaponAffixes';
import { modifyAttackDamage, type AttackModifierState } from '../simulation/attackModifiers';
import { resolveAttackTalentBonuses, type AttackTalentResolution, type AttackTalentState } from '../simulation/attackTalentBonuses';
import { attackFlags, attackGate, executeDecision, type AttackFlagInputs, type AttackFlags, type AttackGate, type ExecuteDecision, type ExecuteInputs, type GateDefender } from '../simulation/attackGates';
import { trapHitDamage } from '../simulation/trapDamage';
import { flashingTrapBleed, grippingTrapBleed } from '../simulation/trapDamage';
import { dm200VentRoll } from '../simulation/dm200Vent';
import { aiRoll, type AiRollInputs, type AiRollResult } from '../simulation/aiRolls';
import { cursedRoll, type CursedRollInputs, type CursedRollResult, type CursedValidWorld } from '../simulation/cursedRolls';
import { trapCellEffects, type TrapCellPlan, type TrapCellWorld } from '../simulation/trapCellEffects';
import { planTrapTrigger, type TrapTriggerInputs, type TrapTriggerPlan } from '../simulation/trapTrigger';

/** `VertigoCell`'s shape: plain board coordinates, kept structural so MWG can clone the command. */
interface Cell { x: number; y: number }

/** Live level predicates for the `vertigo-step` command - scene callbacks stay outside the
 * cloned payload, the same boundary every other world handle here uses. */
interface VertigoWorld {
	passable: (cell: Cell) => boolean;
	occupied: (cell: Cell) => boolean;
}

/** Live level predicates for the `throw-landing` command - scene callbacks stay behind a numeric handle like every other world here. */
interface ThrowLandingWorld {
	blocked: (x: number, y: number) => boolean;
	occupied: (x: number, y: number) => boolean;
}

/** Live level predicate for the `shove-step` command - a scene callback behind a numeric handle like every other world here. */
interface ShoveWorld { canStep: (x: number, y: number) => boolean }

/** The two guards with side effects of their own (`yogShielded`, `guardFist`): live scene callbacks, so they stay behind a numeric handle like every world here. */
interface AttackGateChecks { yogShielded: () => boolean; fistGuarded: () => boolean }

interface SpdActor extends Actor { id: string; }

export interface MonsterTurnEffects {
	act(): void;
	afterAct?(): void;
	cost?(): number;
}

type Command =
	| { kind: 'attack'; attacker: Combatant; defender: Combatant; randomId: number; magic: boolean; surprise: boolean; accFactor: number; damageMultiplier: number }
	| { kind: 'hero-turn'; effectsId: number; turnCost: number }
	| { kind: 'monster-turn'; effectsId: number }
	| { kind: 'hunger'; state: HungerState; step?: number; hungerDelay?: number }
	| { kind: 'hunger-exertion'; state: HungerState; amount: number }
	| { kind: 'hero-action'; action: string; paralysed: boolean; turnCostMod: number; hasMealTalent: boolean }
	| { kind: 'movement'; position: { x: number; y: number }; move: { x: number; y: number }; worldId: number }
	| { kind: 'search'; position: { x: number; y: number }; radius: number; worldId: number; options?: SearchOptions }
	| { kind: 'vertigo-step'; from: Cell; intended: Cell; roll: number; worldId: number }
	| { kind: 'attack-gate'; defender: GateDefender; checksId: number }
	| { kind: 'execute-decision'; inputs: ExecuteInputs }
	| { kind: 'attack-flags'; inputs: AttackFlagInputs }
	| { kind: 'talent-bonuses'; damage: number; state: AttackTalentState; randomId: number }
	| { kind: 'damage-modifiers'; damage: number; state: AttackModifierState }
	| { kind: 'weapon-affixes'; damage: number; state: WeaponAffixState; randomId: number }
	| { kind: 'glyph-decision'; inputs: DefenderGlyphInputs; randomId: number }
	| { kind: 'defense-cuts'; inputs: DefenseCutInputs; randomId: number }
	| { kind: 'natural-regeneration'; inputs: NaturalRegenerationInput }
	| { kind: 'throw-landing'; path: Cell[]; worldId: number }
	| { kind: 'brute-revival'; inputs: BruteRevivalInputs }
	| { kind: 'life-link-share'; role: 'subject' | 'king'; damage: number; liveSubjects: number }
	| { kind: 'endure-bonus'; inputs: EndureInputs }
	| { kind: 'post-curve-absorbs'; inputs: PostCurveInputs }
	| { kind: 'repulsion-decision'; level: number; procMultiplier: number; randomId: number }
	| { kind: 'fall-landing'; hp: number; maxHp: number; randomId: number }
	| { kind: 'dart-trap-damage'; armor: [number, number]; randomId: number }
	| { kind: 'dm200-vent-roll'; distance: number; randomId: number }
	| { kind: 'ai-roll'; inputs: AiRollInputs; randomId: number }
	| { kind: 'trap-trigger'; inputs: TrapTriggerInputs }
	| { kind: 'cursed-wand-roll'; inputs: CursedRollInputs; randomId: number; worldId: number }
	| { kind: 'trap-cell-effects'; trap: string; depth: number; x: number; y: number; worldId: number }
	| { kind: 'trap-bleed'; trap: 'gripping' | 'flashing'; depth: number; armor: [number, number]; randomId: number }
	| { kind: 'trap-hit-damage'; min: number; max: number; armor: [number, number]; randomId: number }
	| { kind: 'hero-mitigation'; inputs: HeroMitigationInputs; randomId: number }
	| { kind: 'proc-roll'; inputs: ProcRollInputs; randomId: number }
	| { kind: 'shove-step'; from: Cell; dx: number; dy: number; worldId: number }
	| { kind: 'charm-recover'; turns: number }
	| { kind: 'on-hit-damage'; inputs: OnHitDamageInputs }
	| { kind: 'buff-apply'; buffs: BuffState; id: BuffId; duration: number | undefined; reignite: boolean }
	| { kind: 'buff-tick'; buffs: BuffState; scalingDepth: number; poisonResistant: boolean; randomId: number };

type Event =
	| { type: 'attack-resolution'; resolution: AttackResolution }
	| { type: 'hero-turn-result'; result: HeroTurnResult }
	| { type: 'monster-turn-result'; cost: number }
	| { type: 'hunger-transition'; state: HungerState; events: HungerEvent[] }
	| { type: 'hero-action-plan'; plan: HeroActionPlan }
	| { type: 'movement-plan'; plan: MovementPlan }
	| { type: 'search-result'; outcome: SearchOutcome }
	| { type: 'vertigo-step-result'; cell: Cell | null }
	| { type: 'attack-gate-result'; gate: AttackGate }
	| { type: 'execute-decision-result'; decision: ExecuteDecision }
	| { type: 'attack-flags-result'; flags: AttackFlags }
	| { type: 'talent-bonuses-result'; resolution: AttackTalentResolution }
	| { type: 'damage-modifiers-result'; damage: number }
	| { type: 'weapon-affixes-result'; resolution: WeaponAffixResolution }
	| { type: 'glyph-decision-result'; decision: DefenderGlyphDecision }
	| { type: 'defense-cuts-result'; damage: number }
	| { type: 'natural-regeneration-result'; result: NaturalRegenerationResult }
	| { type: 'throw-landing-result'; cell: Cell }
	| { type: 'brute-revival-result'; result: BruteRevival }
	| { type: 'life-link-share-result'; share: number }
	| { type: 'endure-bonus-result'; result: EndureResult }
	| { type: 'post-curve-absorbs-result'; result: PostCurveResult }
	| { type: 'repulsion-decision-result'; decision: RepulsionDecision }
	| { type: 'fall-landing-result'; landing: FallLanding }
	| { type: 'dart-trap-damage-result'; damage: number }
	| { type: 'dm200-vent-roll-result'; vent: boolean }
	| { type: 'ai-roll-result'; result: AiRollResult }
	| { type: 'trap-trigger-result'; plan: TrapTriggerPlan }
	| { type: 'cursed-wand-roll-result'; result: CursedRollResult }
	| { type: 'trap-cell-effects-result'; plan: TrapCellPlan | null }
	| { type: 'trap-bleed-result'; bleed: number }
	| { type: 'trap-hit-damage-result'; damage: number }
	| { type: 'hero-mitigation-result'; result: HeroMitigation }
	| { type: 'proc-roll-result'; proc: boolean }
	| { type: 'shove-step-result'; cell: Cell | null }
	| { type: 'charm-recover-result'; left: number | null }
	| { type: 'on-hit-damage-result'; damage: number }
	| { type: 'buff-apply-result'; buffs: BuffState; event: BuffAppliedEvent }
	| { type: 'buff-tick-result'; buffs: BuffState; damage: number; bleedTick: number | null };

interface State { last: Event | null; }

// MWG journals commands with structuredClone. These callbacks are deliberately kept outside the command
// payload: they are live scene views, not replayable game state. Each is a core `Handles` lease (mwg 0.25.0
// `createHandles()`): `with()` puts the value, drops it afterwards even if the rule throws, and `get()` throws
// on an id that is unknown or already dropped (the hand-rolled `Map` + `++nextHandle` this replaced did the same).
const heroTurnEffects = createHandles<HeroTurnEffects>();
const monsterTurnEffects = createHandles<MonsterTurnEffects>();
const movementWorlds = createHandles<MovementWorld>();
const searchWorlds = createHandles<SearchWorld>();
const vertigoWorlds = createHandles<VertigoWorld>();
const gateChecks = createHandles<AttackGateChecks>();
const landingWorlds = createHandles<ThrowLandingWorld>();
const shoveWorlds = createHandles<ShoveWorld>();
const trapWorlds = createHandles<TrapCellWorld>();
const cursedWorlds = createHandles<CursedValidWorld>();

const rule: SimulationRuntimeRule<State, Command, Event, SpdActor> = (_state, command, context) => {
	switch (command.kind) {
		case 'attack': {
			const random = resolveRandom(command.randomId, context.random);
			const resolution = resolveAttack(command.attacker, command.defender, random, command.magic, command.surprise, command.accFactor, command.damageMultiplier);
			return { state: { last: { type: 'attack-resolution', resolution } }, events: [{ type: 'attack-resolution', resolution }], status: 'ready', cost: null };
		}
		case 'hero-turn': {
			const effects = heroTurnEffects.get(command.effectsId);
			const result = finishHeroTurn(effects, command.turnCost);
			return { state: { last: { type: 'hero-turn-result', result } }, events: [{ type: 'hero-turn-result', result }], status: 'ready', cost: null };
		}
		case 'monster-turn': {
			const effects = monsterTurnEffects.get(command.effectsId);
			effects.act();
			effects.afterAct?.();
			const cost = effects.cost?.() ?? 1;
			return { state: { last: { type: 'monster-turn-result', cost } }, events: [{ type: 'monster-turn-result', cost }], status: 'ready', cost: null };
		}
		case 'hunger': {
			const result = advanceHunger(command.state, command.step, command.hungerDelay);
			const event = { type: 'hunger-transition' as const, state: result.state, events: result.events };
			return { state: { last: event }, events: [event], status: 'ready', cost: null };
		}
		case 'hunger-exertion': {
			const result = exertHunger(command.state, command.amount);
			const event = { type: 'hunger-transition' as const, state: result.state, events: result.events };
			return { state: { last: event }, events: [event], status: 'ready', cost: null };
		}
		case 'hero-action': {
			const plan = planHeroAction(command.action, command.paralysed, command.turnCostMod, command.hasMealTalent);
			return { state: { last: { type: 'hero-action-plan', plan } }, events: [{ type: 'hero-action-plan', plan }], status: 'ready', cost: null };
		}
		case 'movement': {
			const world = movementWorlds.get(command.worldId);
			const plan = planMovement(command.position, command.move, world);
			return { state: { last: { type: 'movement-plan', plan } }, events: [{ type: 'movement-plan', plan }], status: 'ready', cost: null };
		}
		case 'search': {
			const world = searchWorlds.get(command.worldId);
			const outcome = planSearch(command.position, command.radius, world, command.options);
			return { state: { last: { type: 'search-result', outcome } }, events: [{ type: 'search-result', outcome }], status: 'ready', cost: null };
		}
		case 'attack-gate': {
			const checks = gateChecks.get(command.checksId);
			const gate = attackGate(command.defender, checks);
			return { state: { last: { type: 'attack-gate-result', gate } }, events: [{ type: 'attack-gate-result', gate }], status: 'ready', cost: null };
		}
		case 'execute-decision': {
			const decision = executeDecision(command.inputs);
			return { state: { last: { type: 'execute-decision-result', decision } }, events: [{ type: 'execute-decision-result', decision }], status: 'ready', cost: null };
		}
		case 'attack-flags': {
			const flags = attackFlags(command.inputs);
			return { state: { last: { type: 'attack-flags-result', flags } }, events: [{ type: 'attack-flags-result', flags }], status: 'ready', cost: null };
		}
		case 'talent-bonuses': {
			const random = resolveRandom(command.randomId, context.random);
			const resolution = resolveAttackTalentBonuses(command.damage, command.state, random);
			return { state: { last: { type: 'talent-bonuses-result', resolution } }, events: [{ type: 'talent-bonuses-result', resolution }], status: 'ready', cost: null };
		}
		case 'damage-modifiers': {
			const damage = modifyAttackDamage(command.damage, command.state);
			return { state: { last: { type: 'damage-modifiers-result', damage } }, events: [{ type: 'damage-modifiers-result', damage }], status: 'ready', cost: null };
		}
		case 'weapon-affixes': {
			const random = resolveRandom(command.randomId, context.random);
			const resolution = resolveAttackWeaponAffixes(command.damage, command.state, random);
			return { state: { last: { type: 'weapon-affixes-result', resolution } }, events: [{ type: 'weapon-affixes-result', resolution }], status: 'ready', cost: null };
		}
		case 'glyph-decision': {
			const random = resolveRandom(command.randomId, context.random);
			const decision = defenderGlyphDecision(command.inputs, random);
			return { state: { last: { type: 'glyph-decision-result', decision } }, events: [{ type: 'glyph-decision-result', decision }], status: 'ready', cost: null };
		}
		case 'defense-cuts': {
			const random = resolveRandom(command.randomId, context.random);
			const damage = defenseCuts(command.inputs, random);
			return { state: { last: { type: 'defense-cuts-result', damage } }, events: [{ type: 'defense-cuts-result', damage }], status: 'ready', cost: null };
		}
		case 'natural-regeneration': {
			const result = naturalRegenerationTurn(command.inputs);
			return { state: { last: { type: 'natural-regeneration-result', result } }, events: [{ type: 'natural-regeneration-result', result }], status: 'ready', cost: null };
		}
		case 'throw-landing': {
			const world = landingWorlds.get(command.worldId);
			const cell = throwLanding(command.path, world.blocked, world.occupied);
			return { state: { last: { type: 'throw-landing-result', cell } }, events: [{ type: 'throw-landing-result', cell }], status: 'ready', cost: null };
		}
		case 'buff-apply': {
			const r = command.reignite ? reigniteBuff(command.buffs, command.id, command.duration) : applyBuff(command.buffs, command.id, command.duration);
			return { state: { last: { type: 'buff-apply-result', buffs: r.buffs, event: r.event } }, events: [{ type: 'buff-apply-result', buffs: r.buffs, event: r.event }], status: 'ready', cost: null };
		}
		case 'buff-tick': {
			const random = resolveRandom(command.randomId, context.random);
			let bleedTick: number | null = null;
			const r = advanceBuffs(command.buffs, random, command.scalingDepth, command.poisonResistant, (tick) => { bleedTick = tick; });
			return { state: { last: { type: 'buff-tick-result', buffs: r.buffs, damage: r.damage, bleedTick } }, events: [{ type: 'buff-tick-result', buffs: r.buffs, damage: r.damage, bleedTick }], status: 'ready', cost: null };
		}
		case 'brute-revival': {
			const result = bruteRevival(command.inputs);
			return { state: { last: { type: 'brute-revival-result', result } }, events: [{ type: 'brute-revival-result', result }], status: 'ready', cost: null };
		}
		case 'life-link-share': {
			const share = lifeLinkShare(command.role, command.damage, command.liveSubjects);
			return { state: { last: { type: 'life-link-share-result', share } }, events: [{ type: 'life-link-share-result', share }], status: 'ready', cost: null };
		}
		case 'endure-bonus': {
			const result = endureBonus(command.inputs);
			return { state: { last: { type: 'endure-bonus-result', result } }, events: [{ type: 'endure-bonus-result', result }], status: 'ready', cost: null };
		}
		case 'post-curve-absorbs': {
			const result = postCurveAbsorbs(command.inputs);
			return { state: { last: { type: 'post-curve-absorbs-result', result } }, events: [{ type: 'post-curve-absorbs-result', result }], status: 'ready', cost: null };
		}
		case 'repulsion-decision': {
			const random = resolveRandom(command.randomId, context.random);
			const decision = repulsionDecision(command.level, command.procMultiplier, random);
			return { state: { last: { type: 'repulsion-decision-result', decision } }, events: [{ type: 'repulsion-decision-result', decision }], status: 'ready', cost: null };
		}
		case 'fall-landing': {
			const random = resolveRandom(command.randomId, context.random);
			const landing = heroFallLanding(command.hp, command.maxHp, random);
			return { state: { last: { type: 'fall-landing-result', landing } }, events: [{ type: 'fall-landing-result', landing }], status: 'ready', cost: null };
		}
		case 'trap-trigger': {
			const plan = planTrapTrigger(command.inputs);
			return { state: { last: { type: 'trap-trigger-result', plan } }, events: [{ type: 'trap-trigger-result', plan }], status: 'ready', cost: null };
		}
		case 'trap-hit-damage': {
			const random = resolveRandom(command.randomId, context.random);
			const damage = trapHitDamage(command.min, command.max, command.armor, random);
			return { state: { last: { type: 'trap-hit-damage-result', damage } }, events: [{ type: 'trap-hit-damage-result', damage }], status: 'ready', cost: null };
		}
		case 'trap-bleed': {
			const random = resolveRandom(command.randomId, context.random);
			const bleed = (command.trap === 'gripping' ? grippingTrapBleed : flashingTrapBleed)(command.depth, command.armor, random);
			return { state: { last: { type: 'trap-bleed-result', bleed } }, events: [{ type: 'trap-bleed-result', bleed }], status: 'ready', cost: null };
		}
		case 'dm200-vent-roll': {
			const random = resolveRandom(command.randomId, context.random);
			const vent = dm200VentRoll(command.distance, random);
			return { state: { last: { type: 'dm200-vent-roll-result', vent } }, events: [{ type: 'dm200-vent-roll-result', vent }], status: 'ready', cost: null };
		}
		case 'ai-roll': {
			const random = resolveRandom(command.randomId, context.random);
			const result = aiRoll(command.inputs, random);
			return { state: { last: { type: 'ai-roll-result', result } }, events: [{ type: 'ai-roll-result', result }], status: 'ready', cost: null };
		}
		case 'cursed-wand-roll': {
			const random = resolveRandom(command.randomId, context.random);
			const result = cursedRoll(command.inputs, random, command.worldId === 0 ? null : cursedWorlds.get(command.worldId));
			return { state: { last: { type: 'cursed-wand-roll-result', result } }, events: [{ type: 'cursed-wand-roll-result', result }], status: 'ready', cost: null };
		}
		case 'trap-cell-effects': {
			const world = trapWorlds.get(command.worldId);
			const plan = trapCellEffects(command.trap, command.depth, command.x, command.y, world);
			return { state: { last: { type: 'trap-cell-effects-result', plan } }, events: [{ type: 'trap-cell-effects-result', plan }], status: 'ready', cost: null };
		}
		case 'dart-trap-damage': {
			const random = resolveRandom(command.randomId, context.random);
			const damage = dartTrapDamage(command.armor, random);
			return { state: { last: { type: 'dart-trap-damage-result', damage } }, events: [{ type: 'dart-trap-damage-result', damage }], status: 'ready', cost: null };
		}
		case 'hero-mitigation': {
			const random = resolveRandom(command.randomId, context.random);
			const result = heroMitigation(command.inputs, random);
			return { state: { last: { type: 'hero-mitigation-result', result } }, events: [{ type: 'hero-mitigation-result', result }], status: 'ready', cost: null };
		}
		case 'proc-roll': {
			const random = resolveRandom(command.randomId, context.random);
			const proc = procRoll(command.inputs, random);
			return { state: { last: { type: 'proc-roll-result', proc } }, events: [{ type: 'proc-roll-result', proc }], status: 'ready', cost: null };
		}
		case 'shove-step': {
			const world = shoveWorlds.get(command.worldId);
			const cell = shoveStep(command.from, command.dx, command.dy, world.canStep);
			return { state: { last: { type: 'shove-step-result', cell } }, events: [{ type: 'shove-step-result', cell }], status: 'ready', cost: null };
		}
		case 'charm-recover': {
			const left = charmRecover(command.turns);
			return { state: { last: { type: 'charm-recover-result', left } }, events: [{ type: 'charm-recover-result', left }], status: 'ready', cost: null };
		}
		case 'on-hit-damage': {
			const damage = onHitDamage(command.inputs);
			return { state: { last: { type: 'on-hit-damage-result', damage } }, events: [{ type: 'on-hit-damage-result', damage }], status: 'ready', cost: null };
		}
		case 'vertigo-step': {
			const world = vertigoWorlds.get(command.worldId);
			const cell = vertigoStep(command.from, command.intended, command.roll, world.passable, world.occupied);
			return { state: { last: { type: 'vertigo-step-result', cell } }, events: [{ type: 'vertigo-step-result', cell }], status: 'ready', cost: null };
		}
	}
};

/** The scene's real turn queue, once a `SceneSimulationAdapter` has bound it (see `bindSimulationScheduler`). */
let sceneScheduler: Scheduler<SpdActor> | null = null;
const idleScheduler = new Scheduler<SpdActor>();
let bound: { random: Generator; scheduler: Scheduler<SpdActor>; runtime: SimulationRuntime<State, Command, Event, SpdActor> } | null = null;

/**
 * Point the runtime at the scene's own `Roguelike.Scheduler` (mwg 0.25.0 lets the runtime share
 * it). The `hero-turn` and `monster-turn` commands therefore report their cost in the event but
 * charge the scheduler with `cost: null`: the turn loop (`advanceToInput` for monsters,
 * `spendScheduledTurn` for the hero, which honours TimeBubble/Hourglass absorption) already
 * spends once, so a runtime-side `scheduler.spend` would charge every turn twice.
 * The scene scheduler is typed over `Creature`; the runtime only needs `Actor` + `id`.
 */
export function bindSimulationScheduler(scheduler: Scheduler<SpdActor & object> | null): void {
	sceneScheduler = scheduler as Scheduler<SpdActor> | null;
}

/**
 * The runtime for the stream and queue that are live right now. `Random.active()` is the
 * generator the scene draws from and changes whenever a level or a seeded block pushes a new one
 * (`Random.push`/`pop`), so the facade is rebuilt around whichever generator is on top;
 * its only state is the last event, which no caller reads across dispatches.
 * `journal: null`: this facade dispatches synchronously and used to `truncate(0)` after every
 * command, so recording only cost a `structuredClone` per hit. Replayable use builds its own
 * runtime with `createSimulationRuntime` (see `verifySimulation`'s journal replay pin).
 */
function liveRuntime(): SimulationRuntime<State, Command, Event, SpdActor> {
	const random = ambientGenerator();
	const scheduler = sceneScheduler ?? idleScheduler;
	if (!bound || bound.random !== random || bound.scheduler !== scheduler) {
		bound = { random, scheduler, runtime: createSimulationRuntime({ random, scheduler, journal: null }) };
	}
	return bound.runtime;
}

/** A runtime around this port's rule. `journal` defaults to recording, which is what replay needs. */
export function createSimulationRuntime(options: { random: Generator; scheduler?: Scheduler<SpdActor>; journal?: null }): SimulationRuntime<State, Command, Event, SpdActor> {
	return new SimulationRuntime<State, Command, Event, SpdActor>({
		state: { last: null }, scheduler: options.scheduler ?? new Scheduler<SpdActor>(), random: options.random, rule,
		actorId: (actor) => actor.id,
		...(options.journal === null ? { journal: null } : {}),
	});
}

export { rule as simulationRule };
export type { State as SimulationState, Command as SimulationCommand, Event as SimulationEvent, SpdActor as SimulationActor };

function dispatch(command: Command): Event {
	return liveRuntime().dispatch(command).events[0]!;
}

export function runAttackResolution(attacker: Combatant, defender: Combatant, random: SimulationRandom, magic = false, surprise = false, accFactor = 1, damageMultiplier = 1): AttackResolution {
	return leaseRandom(random, (randomId) => {
		return (dispatch({ kind: 'attack', attacker, defender, randomId, magic, surprise, accFactor, damageMultiplier }) as { type: 'attack-resolution'; resolution: AttackResolution }).resolution;
	});
}

/** Route the extracted hero-turn sequence through the same runtime as the other decisions.
 * The effects object is a live scene binding, so only its numeric handle enters MWG's cloned
 * command journal; presentation and persistence remain scene-owned until the full snapshot
 * boundary is introduced. */
export function runHeroTurn(effects: HeroTurnEffects, turnCost = 1): HeroTurnResult {
	return heroTurnEffects.with(effects, (effectsId) => (dispatch({ kind: 'hero-turn', effectsId, turnCost }) as { type: 'hero-turn-result'; result: HeroTurnResult }).result);
}

/** Route a scheduled monster action through the shared runtime while keeping live scene hooks
 * outside MWG's cloneable command payload. The returned cost is read immediately after the
 * action, preserving special actors such as Necromancer's variable-cost summon. */
export function runMonsterTurn(effects: MonsterTurnEffects): number {
	return monsterTurnEffects.with(effects, (effectsId) => (dispatch({ kind: 'monster-turn', effectsId }) as { type: 'monster-turn-result'; cost: number }).cost);
}

export function runHungerStep(state: HungerState, step = 1, hungerDelay = 1): { state: HungerState; events: HungerEvent[] } {
	const event = dispatch({ kind: 'hunger', state, step, hungerDelay }) as { type: 'hunger-transition'; state: HungerState; events: HungerEvent[] };
	return { state: event.state, events: [...event.events] };
}

export function runHungerExertion(state: HungerState, amount: number): { state: HungerState; events: HungerEvent[] } {
	const event = dispatch({ kind: 'hunger-exertion', state, amount }) as { type: 'hunger-transition'; state: HungerState; events: HungerEvent[] };
	return { state: event.state, events: [...event.events] };
}

export function runHeroActionPlan(action: string, paralysed: boolean, turnCostMod = 1, hasMealTalent = false): HeroActionPlan {
	return (dispatch({ kind: 'hero-action', action, paralysed, turnCostMod, hasMealTalent }) as { type: 'hero-action-plan'; plan: HeroActionPlan }).plan;
}

export function runMovement(position: { x: number; y: number }, move: { x: number; y: number }, world: MovementWorld): MovementPlan {
	return movementWorlds.with(world, (worldId) => (dispatch({ kind: 'movement', position, move, worldId }) as { type: 'movement-plan'; plan: MovementPlan }).plan);
}

export function runSearch(position: { x: number; y: number }, radius: number, world: SearchWorld, options?: SearchOptions): SearchOutcome {
	return searchWorlds.with(world, (worldId) => (dispatch({ kind: 'search', position, radius, worldId, options }) as { type: 'search-result'; outcome: SearchOutcome }).outcome);
}

/** Route `Char.move()`'s Vertigo neighbour re-roll through the shared runtime - one more
 * command type on the T60 dispatch migration. The passable/occupied predicates are live
 * level callbacks, so only their numeric handle enters MWG's cloned command journal, the
 * same boundary the movement and search worlds already use. */
export function runVertigoStep(from: Cell, intended: Cell, roll: number, world: VertigoWorld): Cell | null {
	return vertigoWorlds.with(world, (worldId) => (dispatch({ kind: 'vertigo-step', from, intended, roll, worldId }) as { type: 'vertigo-step-result'; cell: Cell | null }).cell);
}

/** Route the pre-roll attack gates (`simulation/attackGates.ts`) through the shared runtime - the T60 migration's next command type. Only the defender's plain
 * gate fields and a numeric handle for the side-effecting guards enter MWG's cloned command journal. */
export function runAttackGate(defender: GateDefender, checks: AttackGateChecks): AttackGate {
	return gateChecks.with(checks, (checksId) => (dispatch({ kind: 'attack-gate', defender: { kind: defender.kind, buffs: { ...defender.buffs }, pylonActive: defender.pylonActive, dmSupercharged: defender.dmSupercharged }, checksId }) as { type: 'attack-gate-result'; gate: AttackGate }).gate);
}

/** Route the hero-execute decision (`simulation/attackGates.ts` `executeDecision`) through the shared runtime - the T60 migration's eleventh command type. */
export function runExecuteDecision(inputs: ExecuteInputs): ExecuteDecision {
	return (dispatch({ kind: 'execute-decision', inputs: { ...inputs } }) as { type: 'execute-decision-result'; decision: ExecuteDecision }).decision;
}

/** Route the surprise / forced-hit flags (`simulation/attackGates.ts` `attackFlags`) through the shared runtime - the T60 migration's twelfth command type. */
export function runAttackFlags(inputs: AttackFlagInputs): AttackFlags {
	return (dispatch({ kind: 'attack-flags', inputs: { surprise: { ...inputs.surprise }, forced: { ...inputs.forced } } }) as { type: 'attack-flags-result'; flags: AttackFlags }).flags;
}

/** Route the hero's ordered talent damage bonuses (`simulation/attackTalentBonuses.ts`) through the shared runtime - the T60 migration's thirteenth command type. The random source stays behind a numeric handle. */
export function runTalentBonuses(damage: number, state: AttackTalentState, random: SimulationRandom): AttackTalentResolution {
	return leaseRandom(random, (randomId) => {
		return (dispatch({ kind: 'talent-bonuses', damage, state: { ...state }, randomId }) as { type: 'talent-bonuses-result'; resolution: AttackTalentResolution }).resolution;
	});
}

/** Route the pre-armor damage chain (`simulation/attackModifiers.ts`: charm/spectator zeroing, weapon augment, Weapon Recharging, Ring of Force) through the shared runtime - the T60 migration's fourteenth command type. */
export function runDamageModifiers(damage: number, state: AttackModifierState): number {
	return (dispatch({ kind: 'damage-modifiers', damage, state: { ...state } }) as { type: 'damage-modifiers-result'; damage: number }).damage;
}

/** Route the Polarized / Sacrificial / Displacing proc rolls (`simulation/attackWeaponAffixes.ts`) through the shared runtime - the T60 migration's fifteenth command type. The random source stays behind a numeric handle. */
export function runWeaponAffixes(damage: number, state: WeaponAffixState, random: SimulationRandom): WeaponAffixResolution {
	return leaseRandom(random, (randomId) => {
		return (dispatch({ kind: 'weapon-affixes', damage, state: { ...state }, randomId }) as { type: 'weapon-affixes-result'; resolution: WeaponAffixResolution }).resolution;
	});
}

/** Route the defender-glyph decisions (`simulation/attackGlyphs.ts`: Stone's cut, Displacement's roll) through the shared runtime - the T60 migration's sixteenth command type. The random source stays behind a numeric handle. */
export function runGlyphDecision(inputs: DefenderGlyphInputs, random: SimulationRandom): DefenderGlyphDecision {
	return leaseRandom(random, (randomId) => {
		return (dispatch({ kind: 'glyph-decision', inputs: { ...inputs }, randomId }) as { type: 'glyph-decision-result'; decision: DefenderGlyphDecision }).decision;
	});
}

/** Route the Skeleton-ward and ShieldOfLight cuts (`simulation/attackDefenseCuts.ts`) through the shared runtime - the T60 migration's seventeenth command type. The random source stays behind a numeric handle. */
export function runDefenseCuts(inputs: DefenseCutInputs, random: SimulationRandom): number {
	return leaseRandom(random, (randomId) => {
		return (dispatch({ kind: 'defense-cuts', inputs: { ...inputs }, randomId }) as { type: 'defense-cuts-result'; damage: number }).damage;
	});
}

/** Route one natural-regeneration tick (`simulation/regeneration.ts` `naturalRegenerationTurn`: the heal and the `LockedFloor` clock) through the shared runtime - the T60 migration's eighteenth command type. */
export function runNaturalRegeneration(inputs: NaturalRegenerationInput): NaturalRegenerationResult {
	return (dispatch({ kind: 'natural-regeneration', inputs: { ...inputs, delay: { ...inputs.delay } } }) as { type: 'natural-regeneration-result'; result: NaturalRegenerationResult }).result;
}

/** Route where a thrown item lands (`items/dropThrow.ts` `throwLanding`) through the shared runtime - the T60 migration's nineteenth command type. The two level predicates stay behind a numeric handle. */
export function runThrowLanding(path: readonly Cell[], world: ThrowLandingWorld): Cell {
	return landingWorlds.with(world, (worldId) => (dispatch({ kind: 'throw-landing', path: path.map((c) => ({ x: c.x, y: c.y })), worldId }) as { type: 'throw-landing-result'; cell: Cell }).cell);
}

/** Route applying (`reignite = false`) or keep-max reigniting a buff (`simulation/buffs.ts`) through the shared runtime - the T60 migration's twentieth command type. */
export function runBuffApply(buffs: BuffState, id: BuffId, duration: number | undefined, reignite: boolean): { buffs: BuffState; event: BuffAppliedEvent } {
	const r = dispatch({ kind: 'buff-apply', buffs: { ...buffs }, id, duration, reignite }) as { type: 'buff-apply-result'; buffs: BuffState; event: BuffAppliedEvent };
	return { buffs: r.buffs, event: r.event };
}

/** Route one buff clock tick (`simulation/buffs.ts` `advanceBuffs`: DoT rolls, expiry) through the shared runtime - the twenty-first command type. The random source stays behind a numeric handle; `Bleeding.act()`'s own tick comes back as `bleedTick` instead of through a callback. */
export function runBuffTick(buffs: BuffState, random: SimulationRandom, scalingDepth: number, poisonResistant: boolean): { buffs: BuffState; damage: number; bleedTick: number | null } {
	return leaseRandom(random, (randomId) => {
		const r = dispatch({ kind: 'buff-tick', buffs: { ...buffs }, scalingDepth, poisonResistant, randomId }) as { type: 'buff-tick-result'; buffs: BuffState; damage: number; bleedTick: number | null };
		return { buffs: r.buffs, damage: r.damage, bleedTick: r.bleedTick };
	});
}

/** Route the Brute's first-death revival decision (`simulation/attackSoaks.ts` `bruteRevival`) through the shared runtime - the twenty-third command type. */
export function runBruteRevival(inputs: BruteRevivalInputs): BruteRevival {
	return (dispatch({ kind: 'brute-revival', inputs: { ...inputs } }) as { type: 'brute-revival-result'; result: BruteRevival }).result;
}

/** Route LifeLink's damage division (`simulation/attackSoaks.ts` `lifeLinkShare`) through the shared runtime - the T60 migration's twenty-fourth command type. */
export function runLifeLinkShare(role: 'subject' | 'king', damage: number, liveSubjects: number): number {
	return (dispatch({ kind: 'life-link-share', role, damage, liveSubjects }) as { type: 'life-link-share-result'; share: number }).share;
}

/** Route the Endure counter-attack bonus (`simulation/attackSoaks.ts` `endureBonus`) through the shared runtime - the twenty-fifth command type. */
export function runEndureBonus(inputs: EndureInputs): EndureResult {
	return (dispatch({ kind: 'endure-bonus', inputs: { ...inputs } }) as { type: 'endure-bonus-result'; result: EndureResult }).result;
}

/** Route the Earthroot and PhantomPiranha absorbs (`simulation/attackSoaks.ts` `postCurveAbsorbs`) through the shared runtime - the T60 migration's twenty-sixth command type. */
export function runPostCurveAbsorbs(inputs: PostCurveInputs): PostCurveResult {
	return (dispatch({ kind: 'post-curve-absorbs', inputs: { ...inputs, earthroot: inputs.earthroot ? { ...inputs.earthroot } : undefined } }) as { type: 'post-curve-absorbs-result'; result: PostCurveResult }).result;
}

/** Route Repulsion's proc roll and push power (`simulation/attackGlyphs.ts` `repulsionDecision`) through the shared runtime - the T60 migration's twenty-seventh command type. The random source stays behind a numeric handle. */
export function runRepulsionDecision(level: number, procMultiplier: number, random: SimulationRandom): RepulsionDecision {
	return leaseRandom(random, (randomId) => {
		return (dispatch({ kind: 'repulsion-decision', level, procMultiplier, randomId }) as { type: 'repulsion-decision-result'; decision: RepulsionDecision }).decision;
	});
}

/** Route the chasm landing's damage and bleed (`simulation/chasmJump.ts` `heroFallLanding`) through the shared runtime - the T60 migration's twenty-eighth command type. The random source stays behind a numeric handle. */
export function runFallLanding(hp: number, maxHp: number, random: SimulationRandom): FallLanding {
	return leaseRandom(random, (randomId) => {
		return (dispatch({ kind: 'fall-landing', hp, maxHp, randomId }) as { type: 'fall-landing-result'; landing: FallLanding }).landing;
	});
}

/** Route a trap or blast hit that rolls its own range then the target's `drRoll()` (`simulation/trapDamage.ts` `trapHitDamage`: `ExplosiveTrap`'s stock `Bomb.explode()`, `RockfallTrap`) through the shared runtime - the thirty-fifth command type. The stream is the runtime's ambient one, so the command is journal-replayable. */
export function runTrapHitDamage(min: number, max: number, armor: readonly [number, number], random: SimulationRandom): number {
	return leaseRandom(random, (randomId) => (dispatch({ kind: 'trap-hit-damage', min, max, armor: [armor[0], armor[1]], randomId }) as { type: 'trap-hit-damage-result'; damage: number }).damage);
}

/** Route the Gripping / Flashing trap bleed (`simulation/trapDamage.ts` `grippingTrapBleed`/`flashingTrapBleed`: `max(0, base + depth/2 - drRoll()/2)`, one armor draw) through the shared runtime - the thirty-sixth command type. Ambient random, so the command is journal-replayable. */
export function runTrapBleed(trap: 'gripping' | 'flashing', depth: number, armor: readonly [number, number], random: SimulationRandom): number {
	return leaseRandom(random, (randomId) => (dispatch({ kind: 'trap-bleed', trap, depth, armor: [armor[0], armor[1]], randomId }) as { type: 'trap-bleed-result'; bleed: number }).bleed);
}

/** Route the DM-200's distance-scaled vent roll (`simulation/dm200Vent.ts`, `DM200.Hunting.act()`) through the shared runtime - the thirty-seventh command type, and the first monster-AI decision. Ambient random, journal-replayable. */
export function runDm200VentRoll(distance: number, random: SimulationRandom): boolean {
	return leaseRandom(random, (randomId) => (dispatch({ kind: 'dm200-vent-roll', distance, randomId }) as { type: 'dm200-vent-roll-result'; vent: boolean }).vent);
}

/** Route the poison/worn dart trap's hit damage (`simulation/trapDamage.ts` `dartTrapDamage`) through the shared runtime - the T60 migration's twenty-ninth command type. The random source stays behind a numeric handle. */
export function runDartTrapDamage(armor: readonly [number, number], random: SimulationRandom): number {
	return leaseRandom(random, (randomId) => {
		return (dispatch({ kind: 'dart-trap-damage', armor: [armor[0], armor[1]], randomId }) as { type: 'dart-trap-damage-result'; damage: number }).damage;
	});
}

/** Route the hero's Tenacity-to-Viscosity scaling chain (`simulation/heroMitigation.ts`) through the shared runtime - the T60 migration's thirtieth command type. The random source stays behind a numeric handle. */
export function runHeroMitigation(inputs: HeroMitigationInputs, random: SimulationRandom): HeroMitigation {
	return leaseRandom(random, (randomId) => {
		return (dispatch({ kind: 'hero-mitigation', inputs: { ...inputs, doomTarget: { ...inputs.doomTarget, buffs: { ...inputs.doomTarget.buffs } }, antiMagic: inputs.antiMagic ? { ...inputs.antiMagic } : null }, randomId }) as { type: 'hero-mitigation-result'; result: HeroMitigation }).result;
	});
}

/** Route a single-draw `attack()` proc roll (`simulation/attackProcRolls.ts`: Friendly, Corrupting, Grim, Lethal Momentum) through the shared runtime - the T60 migration's thirty-first command type. The random source stays behind a numeric handle. */
export function runProcRoll(inputs: ProcRollInputs, random: SimulationRandom): boolean {
	return leaseRandom(random, (randomId) => {
		return (dispatch({ kind: 'proc-roll', inputs: { ...inputs }, randomId }) as { type: 'proc-roll-result'; proc: boolean }).proc;
	});
}

/** Route one cell of a straight shove (`simulation/shove.ts` `shoveStep`: Crossbow knockback, Spear/Glaive spike, Repulsion) through the shared runtime - the T60 migration's thirty-second command type. The enterable-cell predicate stays behind a numeric handle. */
export function runShoveStep(from: Cell, dx: number, dy: number, canStep: (x: number, y: number) => boolean): Cell | null {
	return shoveWorlds.with({ canStep }, (worldId) => (dispatch({ kind: 'shove-step', from: { x: from.x, y: from.y }, dx, dy, worldId }) as { type: 'shove-step-result'; cell: Cell | null }).cell);
}

/** Route `Charm.recover()` (`simulation/charmRecover.ts`) through the shared runtime - the T60 migration's thirty-third command type. */
export function runCharmRecover(turns: number): number | null {
	return (dispatch({ kind: 'charm-recover', turns }) as { type: 'charm-recover-result'; left: number | null }).left;
}

/** Route the Mirror Image's holy on-hit bonus and the Shocking arc's ELECTRIC halving (`simulation/onHitDamage.ts`) through the shared runtime - the T60 migration's thirty-fourth command type. */
export function runOnHitDamage(inputs: OnHitDamageInputs): number {
	const copy = inputs.rule === 'mirrorHoly' ? { ...inputs } : { ...inputs, target: { ...inputs.target } };
	return (dispatch({ kind: 'on-hit-damage', inputs: copy }) as { type: 'on-hit-damage-result'; damage: number }).damage;
}


/** Route the small monster/weapon decision draws (`simulation/aiRolls.ts`: the Shaman/Warlock 1-in-2 debuff coin, the Eye beam cooldown, the `Random.element` index pick behind the Unstable delegate and the wander/flee candidates) through the shared runtime - the thirty-eighth command type. Ambient random, journal-replayable. */
export function runAiRoll(inputs: AiRollInputs, random: SimulationRandom): AiRollResult {
	return leaseRandom(random, (randomId) => (dispatch({ kind: 'ai-roll', inputs: { ...inputs }, randomId }) as { type: 'ai-roll-result'; result: AiRollResult }).result);
}

/** A bare `Random.Int(min, max)` (exclusive max, as mwg draws it) through the runtime (R124). */
export function runDrawInt(min: number, max: number, random: SimulationRandom = simulationRandom): number {
	return (runAiRoll({ roll: 'int', min, max }, random) as { roll: 'value'; value: number }).value;
}

/** A bare `Random.IntRange(min, max)` (inclusive) through the runtime (R124). */
export function runDrawRange(min: number, max: number, random: SimulationRandom = simulationRandom): number {
	return (runAiRoll({ roll: 'range', min, max }, random) as { roll: 'value'; value: number }).value;
}

/** A bare `Random.NormalIntRange(min, max)` through the runtime (R124). */
export function runDrawNormal(min: number, max: number, random: SimulationRandom = simulationRandom): number {
	return (runAiRoll({ roll: 'normalRange', min, max }, random) as { roll: 'value'; value: number }).value;
}

/** A bare `Random.Float(max)` through the runtime (R124 bucket 3). */
export function runDrawFloat(max: number, random: SimulationRandom = simulationRandom): number {
	return (runAiRoll({ roll: 'float', max }, random) as { roll: 'value'; value: number }).value;
}

/** `Random.weighted(weights)` through the runtime: one `float()` scaled by the total, `null` when nothing has weight (R124 bucket 5). */
export function runWeighted(weights: readonly number[], random: SimulationRandom = simulationRandom): number | null {
	const result = runAiRoll({ roll: 'weighted', weights: [...weights] }, random);
	return result.roll === 'pickIndex' ? result.index : null;
}

/** `Random.shuffle(items)` through the runtime: Fisher-Yates in place, one `int(i + 1)` per step from the end, the same draws as mwg's own shuffle (R124 bucket 5). */
export function runShuffle<T>(items: T[], random: SimulationRandom = simulationRandom): T[] {
	const result = runAiRoll({ roll: 'shuffle', length: items.length }, random);
	if (result.roll === 'shuffle') {
		for (let k = 0; k < result.partners.length; k++) {
			const i = items.length - 1 - k;
			const j = result.partners[k]!;
			[items[i], items[j]] = [items[j]!, items[i]!];
		}
	}
	return items;
}

/** A bare `Random.chance(p)` through the runtime (R124). */
export function runDrawChance(probability: number, random: SimulationRandom = simulationRandom): boolean {
	return (runAiRoll({ roll: 'chance', probability }, random) as { roll: 'chance'; hit: boolean }).hit;
}

/** `Random.element(items)` through the runtime: one `int(length)` draw, `null` for an empty list (the same stream use as mwg's own `Random.element`). */
export function runPickElement<T>(items: readonly T[], random: SimulationRandom): T | null {
	const result = runAiRoll({ roll: 'pickIndex', length: items.length }, random);
	return result.roll === 'pickIndex' && result.index !== null ? items[result.index]! : null;
}

/** Route what a sprung trap does to its own cell and neighbourhood (`simulation/trapCellEffects.ts`: the gas/fire/electricity seeds of Toxic, Confusion, Corrosion, Burning, Shocking and Storm traps) through the shared runtime - the thirty-ninth command type. The level predicates stay behind a `Handles` lease; no random draws. `null` for a kind with no cell plan. */
/** Route the `Level.pressCell` trigger gate (`simulation/trapTrigger.ts` `planTrapTrigger`) through the shared runtime as `trap-trigger` (R124, main's own command). */
export function runTrapTrigger(inputs: TrapTriggerInputs): TrapTriggerPlan {
	return (dispatch({ kind: 'trap-trigger', inputs: { ...inputs } }) as { type: 'trap-trigger-result'; plan: TrapTriggerPlan }).plan;
}

export function runTrapCellEffects(trap: string, depth: number, x: number, y: number, world: TrapCellWorld): TrapCellPlan | null {
	return trapWorlds.with(world, (worldId) => (dispatch({ kind: 'trap-cell-effects', trap, depth, x, y, worldId }) as { type: 'trap-cell-effects-result'; plan: TrapCellPlan | null }).plan);
}

/** Route the `CursedWand.cursedZap()` decision draws (`simulation/cursedRolls.ts`: tier, effect catalogs with the live `valid()` re-roll loop, coins, slot, disguise) through the shared runtime - the fortieth command type. The `valid` predicate (the scene's read of creatures and the level) stays behind a `Handles` lease and never draws. */
export function runCursedRoll(inputs: CursedRollInputs, random: SimulationRandom, valid?: (effect: string) => boolean): CursedRollResult {
	return leaseRandom(random, (randomId) => {
		const send = (worldId: number): CursedRollResult => (dispatch({ kind: 'cursed-wand-roll', inputs: { ...inputs }, randomId, worldId }) as { type: 'cursed-wand-roll-result'; result: CursedRollResult }).result;
		return valid ? cursedWorlds.with({ valid }, send) : send(0);
	});
}

/** The cursed-wand tier roll through the runtime. */
export function runCursedTier(random: SimulationRandom): 'common' | 'uncommon' | 'rare' | 'veryRare' {
	return (runCursedRoll({ roll: 'tier' }, random) as { roll: 'tier'; tier: 'common' | 'uncommon' | 'rare' | 'veryRare' }).tier;
}

/** One `randomValidEffect` pick of a tier's catalog through the runtime; `valid` is the live `valid()` test (omit when the tier has none). */
export function runCursedEffect<T extends string>(tier: 'common' | 'uncommon' | 'rare' | 'veryRare', random: SimulationRandom, valid?: (effect: T) => boolean, randomPlantAllowed = true): T {
	const r = runCursedRoll({ roll: 'effect', tier, randomPlantAllowed, hasValid: valid !== undefined }, random, valid as ((effect: string) => boolean) | undefined);
	return (r as { roll: 'pick'; id: string }).id as T;
}

/** `Random.Int(n) == 0` as a cursed-wand coin through the runtime. */
export function runCursedOneIn(n: number, random: SimulationRandom): boolean {
	return (runCursedRoll({ roll: 'oneIn', n }, random) as { roll: 'oneIn'; hit: boolean }).hit;
}

/** `RandomAreaEffect` / `ConeOfColors` single catalog pick through the runtime. */
export function runCursedCatalogPick<T extends string>(roll: 'area' | 'cone', random: SimulationRandom): T {
	return (runCursedRoll({ roll }, random) as { roll: 'pick'; id: string }).id as T;
}

/** `CurseEquipment`'s preferred-slot pick through the runtime. */
export function runCursedSlot(weaponEligible: boolean, weaponHasAffix: boolean, armorEligible: boolean, armorHasAffix: boolean, random: SimulationRandom): 'weapon' | 'armor' | undefined {
	return (runCursedRoll({ roll: 'slot', weaponEligible, weaponHasAffix, armorEligible, armorHasAffix }, random) as { roll: 'slot'; slot: 'weapon' | 'armor' | undefined }).slot;
}

/** `HeroDisguise.fx()`'s class pick, re-rolled until it differs from the real class, through the runtime. */
export function runCursedDisguise<T extends string>(classes: readonly T[], current: string, random: SimulationRandom): T {
	return (runCursedRoll({ roll: 'disguise', classes, current }, random) as { roll: 'disguise'; id: string }).id as T;
}
