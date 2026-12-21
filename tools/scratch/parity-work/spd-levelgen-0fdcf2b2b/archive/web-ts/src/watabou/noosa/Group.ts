import { Gizmo } from './Gizmo';
import { Int } from '../utils/Random';

/**
 * A list of gizmos, updated and drawn in order.
 *
 * Removed members leave a null hole rather than shifting the list, so that indices stay
 * stable and a later add can reuse the slot. That is why `members` is full of nulls and
 * every loop has to check.
 */
export class Group extends Gizmo {
	protected members: (Gizmo | null)[] = [];

	/** kept alongside members because the java original read it in hot loops */
	length = 0;

	override destroy(): void {
		super.destroy();
		for (let i = 0; i < this.length; i++) {
			this.members[i]?.destroy();
		}
		this.members.length = 0;
		this.length = 0;
	}

	override update(): void {
		for (let i = 0; i < this.length; i++) {
			const g = this.members[i];
			if (g !== null && g.exists && g.active) {
				g.update();
			}
		}
	}

	override draw(): void {
		for (let i = 0; i < this.length; i++) {
			const g = this.members[i];
			if (g !== null && g.exists && g.isVisible()) {
				g.draw();
			}
		}
	}

	override kill(): void {
		//a killed group keeps its members, but kills them too
		for (let i = 0; i < this.length; i++) {
			const g = this.members[i];
			if (g !== null && g.exists) {
				g.kill();
			}
		}
		super.kill();
	}

	indexOf(g: Gizmo): number {
		return this.members.indexOf(g);
	}

	add<T extends Gizmo>(g: T): T {
		if (g.parent === this) return g;
		g.parent?.remove(g);

		//reuse a hole left by an erased member if there is one
		for (let i = 0; i < this.length; i++) {
			if (this.members[i] === null) {
				this.members[i] = g;
				g.parent = this;
				return g;
			}
		}

		this.members.push(g);
		g.parent = this;
		this.length++;
		return g;
	}

	addToFront<T extends Gizmo>(g: T): T {
		if (g.parent === this) return g;
		g.parent?.remove(g);

		//only reuse holes at the very front, never step over a live member
		for (let i = this.length - 1; i >= 0; i--) {
			if (this.members[i] === null) {
				if (i === 0 || this.members[i - 1] !== null) {
					this.members[i] = g;
					g.parent = this;
					return g;
				}
			} else {
				break;
			}
		}

		this.members.push(g);
		g.parent = this;
		this.length++;
		return g;
	}

	addToBack<T extends Gizmo>(g: T): T {
		if (g.parent === this) {
			this.sendToBack(g);
			return g;
		}
		g.parent?.remove(g);

		if (this.members.length > 0 && this.members[0] === null) {
			this.members[0] = g;
			g.parent = this;
			return g;
		}

		this.members.unshift(g);
		g.parent = this;
		this.length++;
		return g;
	}

	/** reuses a dead member of the given class, or adds a fresh one */
	recycle<T extends Gizmo>(c: new () => T): T {
		const found = this.getFirstAvailable(c);
		if (found) return found;
		return this.add(new c());
	}

	/** fast removal: leaves a hole rather than shifting everything after it */
	erase(g: Gizmo): Gizmo | null {
		const index = this.members.indexOf(g);
		if (index === -1) return null;

		this.members[index] = null;
		g.parent = null;
		return g;
	}

	remove(g: Gizmo): Gizmo | null {
		const index = this.members.indexOf(g);
		if (index === -1) return null;

		this.members.splice(index, 1);
		this.length--;
		g.parent = null;
		return g;
	}

	replace(oldOne: Gizmo, newOne: Gizmo): Gizmo | null {
		const index = this.members.indexOf(oldOne);
		if (index === -1) return null;

		this.members[index] = newOne;
		newOne.parent = this;
		oldOne.parent = null;
		return newOne;
	}

	getFirstAvailable<T extends Gizmo>(c: (new () => T) | null): T | null {
		for (let i = 0; i < this.length; i++) {
			const g = this.members[i];
			if (g !== null && !g.exists && (c === null || g.constructor === c)) {
				return g as T;
			}
		}
		return null;
	}

	countLiving(): number {
		let count = 0;
		for (let i = 0; i < this.length; i++) {
			const g = this.members[i];
			if (g !== null && g.exists && g.alive) count++;
		}
		return count;
	}

	countDead(): number {
		let count = 0;
		for (let i = 0; i < this.length; i++) {
			const g = this.members[i];
			if (g !== null && !g.alive) count++;
		}
		return count;
	}

	random(): Gizmo | null {
		return this.length > 0 ? this.members[Int(this.length)] : null;
	}

	clear(): void {
		for (let i = 0; i < this.length; i++) {
			const g = this.members[i];
			if (g !== null) g.parent = null;
		}
		this.members.length = 0;
		this.length = 0;
	}

	bringToFront(g: Gizmo): Gizmo | null {
		const index = this.members.indexOf(g);
		if (index === -1) return null;

		this.members.splice(index, 1);
		this.members.push(g);
		return g;
	}

	sendToBack(g: Gizmo): Gizmo | null {
		const index = this.members.indexOf(g);
		if (index === -1) return null;

		this.members.splice(index, 1);
		this.members.unshift(g);
		return g;
	}
}
