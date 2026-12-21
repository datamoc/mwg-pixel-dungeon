import type { Group } from './Group';
import type { Camera } from './Camera';

/** the base of everything in the scene graph: something that can update and draw */
export class Gizmo {
	exists = true;
	alive = true;
	active = true;
	visible = true;

	parent: Group | null = null;

	cam: Camera | null = null;

	destroy(): void {
		this.parent = null;
	}

	update(): void {
		//nothing by default
	}

	draw(): void {
		//nothing by default
	}

	kill(): void {
		this.alive = false;
		this.exists = false;
	}

	/** not exactly the opposite of kill */
	revive(): void {
		this.alive = true;
		this.exists = true;
	}

	camera(): Camera | null {
		if (this.cam !== null) {
			return this.cam;
		}
		if (this.parent !== null) {
			return (this.cam = this.parent.camera());
		}
		return null;
	}

	isVisible(): boolean {
		return this.parent === null ? this.visible : this.visible && this.parent.isVisible();
	}

	isActive(): boolean {
		return this.parent === null ? this.active : this.active && this.parent.isActive();
	}

	killAndErase(): void {
		this.kill();
		this.parent?.erase(this);
	}

	/**
	 * Takes this gizmo out of its parent.
	 *
	 * The Java engine calls this `remove()`, overloading against `Group.remove(Gizmo)`.
	 * TypeScript cannot have a subclass narrow a method that way, so the two are named
	 * apart: a gizmo removes itself, a group removes a member.
	 */
	removeSelf(): void {
		this.parent?.remove(this);
	}
}
