/**
 * A bit-exact reimplementation of java.util.Random.
 *
 * This is not a convenience: the whole dungeon is generated from a seed, and daily
 * challenges and shared seeds only line up across platforms if this produces the same
 * stream of numbers as the JVM does. Math.random() cannot be substituted here.
 *
 * The generator state is 48 bits, which does not fit in a double once multiplied, so the
 * seed is kept as two 24-bit halves and the multiply is done by hand.
 */

const POW24 = 0x1000000;

//0x5DEECE66D, split into the same two 24-bit halves as the seed
const MULT_HI = 0x5de;
const MULT_LO = 0xece66d;
const ADDEND = 0xb;

export class JavaRandom {
	//seed, as high and low 24-bit halves
	private hi = 0;
	private lo = 0;

	//java.util.Random uses a distinct nanotime-based sequence per instance when unseeded;
	//an unseeded generator here just needs to be unpredictable, so the source differs
	constructor(seed?: bigint | number) {
		if (seed === undefined) {
			const rnd = Math.floor(Math.random() * Number.MAX_SAFE_INTEGER);
			this.setSeed(BigInt(rnd));
		} else {
			this.setSeed(typeof seed === 'bigint' ? seed : BigInt(Math.trunc(seed)));
		}
	}

	setSeed(seed: bigint): void {
		const scrambled = (seed ^ 0x5deece66dn) & 0xffffffffffffn;
		this.hi = Number((scrambled >> 24n) & 0xffffffn);
		this.lo = Number(scrambled & 0xffffffn);
	}

	/** the protected next(bits) of java.util.Random */
	next(bits: number): number {
		//(hi:lo) * (MULT_HI:MULT_LO) + ADDEND, all mod 2^48
		const lolo = this.lo * MULT_LO;
		const cross = this.hi * MULT_LO + this.lo * MULT_HI;

		let newLo = (lolo % POW24) + ADDEND;
		let carry = Math.floor(lolo / POW24);
		if (newLo >= POW24) {
			newLo -= POW24;
			carry += 1;
		}
		const newHi = (cross + carry) % POW24;

		this.hi = newHi;
		this.lo = newLo;

		//the result is the top `bits` bits of the 48-bit seed, as a signed 32-bit int
		const top32 = newHi * 256 + Math.floor(newLo / 65536);
		return top32 >>> (32 - bits);
	}

	nextInt(bound?: number): number {
		if (bound === undefined) {
			return this.next(32) | 0;
		}
		if (bound <= 0) {
			throw new Error('bound must be positive');
		}

		let r = this.next(31);
		const m = bound - 1;

		//power of two: java keeps the high bits of bound*r, which is exactly a shift
		if ((bound & m) === 0) {
			//bound*r >> 31 with bound == 2^k is r >> (31-k), which stays inside 32 bits
			return r >>> (31 - Math.log2(bound));
		}

		//java rejects the values that would bias the modulo and redraws. the guard is an
		//int overflow in the original, so the arithmetic is forced back to 32 bits here
		for (let u = r; ((u - (r = u % bound) + m) | 0) < 0; u = this.next(31)) {
			//intentionally empty, as in the original: the work is in the loop header
		}
		return r;
	}

	nextFloat(): number {
		return this.next(24) / (1 << 24);
	}

	nextLong(): bigint {
		const high = BigInt(this.next(32) | 0);
		const low = BigInt(this.next(32) | 0);
		return BigInt.asIntN(64, (high << 32n) + low);
	}
}
