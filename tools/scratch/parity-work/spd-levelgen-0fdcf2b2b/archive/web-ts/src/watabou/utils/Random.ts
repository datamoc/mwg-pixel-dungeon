import { JavaRandom } from './JavaRandom';

/**
 * The game's random numbers all come through here.
 *
 * As in the Java original, generators are kept on a stack: level generation pushes a
 * seeded generator so a floor is reproducible, then pops it so unrelated rolls do not
 * consume from that stream. The bottom generator is unseeded and cannot be popped.
 */
const generators: JavaRandom[] = [];

export function resetGenerators(): void {
	generators.length = 0;
	generators.push(new JavaRandom());
}
resetGenerators();

function current(): JavaRandom {
	return generators[generators.length - 1];
}

export function pushGenerator(seed?: bigint | number): void {
	generators.push(seed === undefined ? new JavaRandom() : new JavaRandom(scrambleSeed(BigInt(seed))));
}

/**
 * Scrambles a seed so that similar seeds do not produce visibly similar dungeons.
 * Algorithm is MX3 by Jon Maiga (jonkagstrom.com), CC0 license.
 */
function scrambleSeed(seed: bigint): bigint {
	const C = 0xbea225f9eb34556dn;
	let s = BigInt.asUintN(64, seed);
	s ^= s >> 32n;
	s = BigInt.asUintN(64, s * C);
	s ^= s >> 29n;
	s = BigInt.asUintN(64, s * C);
	s ^= s >> 32n;
	s = BigInt.asUintN(64, s * C);
	s ^= s >> 29n;
	return BigInt.asIntN(64, s);
}

export function popGenerator(): void {
	if (generators.length === 1) {
		console.error('tried to pop the last random number generator!');
	} else {
		generators.pop();
	}
}

/** uniformly distributed float in [0, 1), or [0, max), or [min, max) */
export function Float(min?: number, max?: number): number {
	if (min === undefined) return current().nextFloat();
	if (max === undefined) return current().nextFloat() * min;
	return min + Float(max - min);
}

/** triangularly distributed float in [min, max) */
export function NormalFloat(min: number, max: number): number {
	return min + (Float(max - min) + Float(max - min)) / 2;
}

/** uniformly distributed int in [0, max), or [min, max) */
export function Int(min: number, max?: number): number {
	if (max === undefined) return min > 0 ? current().nextInt(min) : 0;
	return min + Int(max - min);
}

/** uniformly distributed int in [min, max] */
export function IntRange(min: number, max: number): number {
	return min + Int(max - min + 1);
}

/** triangularly distributed int in [min, max] */
export function NormalIntRange(min: number, max: number): number {
	return min + Math.trunc(((Float() + Float()) * (max - min + 1)) / 2);
}

export function Long(max?: bigint): bigint {
	const result = current().nextLong();
	if (max === undefined) return result;
	return (result < 0n ? result + 0x7fffffffffffffffn : result) % max;
}

/** an index into `chances`, each index weighted by its value. -1 if the weights are empty */
export function chances(weights: number[]): number {
	let sum = 0;
	for (const w of weights) sum += w;

	const value = Float(sum);
	sum = 0;
	for (let i = 0; i < weights.length; i++) {
		sum += weights[i];
		if (value < sum) return i;
	}
	return -1;
}

/** a key from `chances`, each key weighted by the value it maps to */
export function chancesMap<K>(weights: Map<K, number>): K | null {
	const keys = [...weights.keys()];
	const probs = keys.map((k) => weights.get(k) ?? 0);

	let sum = 0;
	for (const p of probs) sum += p;
	if (sum <= 0) return null;

	const value = Float(sum);
	sum = 0;
	for (let i = 0; i < keys.length; i++) {
		sum += probs[i];
		if (value < sum) return keys[i];
	}
	return null;
}

export function index(collection: { length: number } | { size: number }): number {
	return Int('length' in collection ? collection.length : collection.size);
}

export function oneOf<T>(...array: T[]): T {
	return array[Int(array.length)];
}

export function element<T>(array: readonly T[], max = array.length): T | null {
	return max > 0 ? array[Int(max)] : null;
}

/** in-place Fisher-Yates, matching the original's index ordering */
export function shuffle<T>(array: T[]): void {
	for (let i = 0; i < array.length - 1; i++) {
		const j = Int(i, array.length);
		if (j !== i) {
			const t = array[i];
			array[i] = array[j];
			array[j] = t;
		}
	}
}

/** shuffles two arrays with one permutation, keeping their entries aligned */
export function shuffle2<U, V>(u: U[], v: V[]): void {
	for (let i = 0; i < u.length - 1; i++) {
		const j = Int(i, u.length);
		if (j !== i) {
			const ut = u[i];
			u[i] = u[j];
			u[j] = ut;

			const vt = v[i];
			v[i] = v[j];
			v[j] = vt;
		}
	}
}
