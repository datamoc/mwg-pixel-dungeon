import { Random, createHandles, type Generator } from 'mwg';
import type { SimulationRandom } from '../simulation/random';
import { simulationRandom } from './mwgRandom';

/**
 * How a `SimulationRuntime` command reaches a random stream (mwg 0.25.0 `Random.active()`,
 * `core.createHandles()`). Two routes, one command field (`randomId`):
 *
 * - `AMBIENT_RANDOM` (0): the caller passed `simulationRandom`, i.e. the live scene stream. The
 *   command carries no live value at all, and the rule draws from the runtime's own
 *   `context.random`, which `gameSimulation.ts` binds to `Random.active()` - the same
 *   `Generator` the scene's `Random.int(...)` calls use. Draws, snapshots and a restore of that
 *   generator are therefore one sequence, and the command is plain data a journal can replay.
 * - a `Handles` lease (>= 1, ids start at 1): the caller passed any other `SimulationRandom`
 *   (a scripted verifier source, or a bespoke stream). That live object cannot be cloned into a
 *   command, so it is leased for the duration of the dispatch and dropped even if the rule throws.
 *   Such a command is not journal-replayable, by construction.
 */
export const AMBIENT_RANDOM = 0;

const randomLeases = createHandles<SimulationRandom>();

/** Lease `random` for one dispatch: the ambient stream needs no lease, anything else is `Handles.with`-scoped. */
export function leaseRandom<R>(random: SimulationRandom, body: (randomId: number) => R): R {
	if (random === simulationRandom) return body(AMBIENT_RANDOM);
	return randomLeases.with(random, body);
}

/** Rule side of {@link leaseRandom}: `randomId === AMBIENT_RANDOM` reads the context's generator. */
export function resolveRandom(randomId: number, ambient: Generator): SimulationRandom {
	return randomId === AMBIENT_RANDOM ? generatorRandom(ambient) : randomLeases.get(randomId);
}

/** Number of live non-ambient random leases (a leak check for the verifiers). */
export function liveRandomLeases(): number {
	return randomLeases.size;
}

/**
 * `simulationRandom`'s draws over an explicit `Generator`. Each formula is `mwg`'s own free
 * function (`core/Random.js` `float`/`int`/`range`/`normalRange`/`chance`) with `current()`
 * replaced by `generator`, so for `generator === Random.active()` the draw count and order are
 * identical to calling `simulationRandom` - which `verifySimulation` pins draw for draw.
 */
export function generatorRandom(generator: Generator): SimulationRandom {
	return {
		float: (max) => generator.float() * max,
		normalRange: (min, max) => min + Math.floor(((generator.float() + generator.float()) * (max - min + 1)) / 2),
		range: (min, max) => min + generator.int(max - min + 1),
		int: (min, max) => min + generator.int(max - min),
		chance: (probability) => generator.float() < probability,
	};
}

/** The ambient generator the scene's free `Random.*` calls draw from right now. */
export function ambientGenerator(): Generator {
	return Random.active();
}
