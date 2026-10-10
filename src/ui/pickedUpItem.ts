import { Container, Sprite, type Texture } from 'mwg/two-d/pixi-interop';

/**
 * `Toolbar.PickedUpItem` (tag `v3.3.8`): the picked-up item's sprite flies from the heap's cell to the
 * backpack button over `DURATION` seconds, moving linearly while its scale shrinks with the square root
 * of the time left, and vanishes on arrival. `GameScene.pickUp(item, cell)` starts it for every hero
 * pick-up (`Item.doPickUp`). Java keeps one instance and `reset`s it, so a second pick-up inside the
 * half second replaces the first; this keeps each flight (several heaps can be taken in one walk),
 * a stated, harmless difference.
 */
const DURATION = 0.5;

interface Flight { sprite: Sprite; startX: number; startY: number; endX: number; endY: number; startScale: number; left: number }

export class PickedUpItems extends Container {
	private readonly flights: Flight[] = [];

	/** `start`/`end` are in this container's (screen) space, `startScale` the world zoom the item was seen at. */
	launch(texture: Texture, start: { x: number; y: number }, end: { x: number; y: number }, startScale: number): void {
		const sprite = new Sprite(texture);
		sprite.anchor.set(0.5);
		sprite.position.set(start.x, start.y);
		sprite.scale.set(startScale);
		this.addChild(sprite);
		this.flights.push({ sprite, startX: start.x, startY: start.y, endX: end.x, endY: end.y, startScale, left: DURATION });
	}

	update(dt: number): void {
		for (let i = this.flights.length - 1; i >= 0; i--) {
			const flight = this.flights[i]!;
			flight.left -= dt;
			if (flight.left <= 0) {
				flight.sprite.destroy();
				this.flights.splice(i, 1);
				continue;
			}
			const p = flight.left / DURATION;
			flight.sprite.scale.set(flight.startScale * Math.sqrt(p));
			flight.sprite.position.set(flight.startX * p + flight.endX * (1 - p), flight.startY * p + flight.endY * (1 - p));
		}
	}

	get active(): number { return this.flights.length; }

	clear(): void {
		for (const flight of this.flights.splice(0)) flight.sprite.destroy();
	}
}
