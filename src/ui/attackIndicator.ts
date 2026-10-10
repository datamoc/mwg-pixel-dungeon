import { Container, Rectangle, Sprite, Texture } from 'mwg/two-d/pixi-interop';
import { NinePatch } from 'mwg';
import { runState } from '../runState';

/** `Tag.SIZE`, in Java's UI pixels. */
export const TAG_SIZE = 24;
/** `DangerIndicator.COLOR`, which `AttackIndicator` passes to `Tag`. */
const TAG_COLOR = 0xc03838;
const ENABLED = 1;
const DISABLED = 0.3;

/**
 * `ui/AttackIndicator.java` + `ui/Tag.java` (tag `v3.3.8`): the red tag above the toolbar showing the
 * sprite of the enemy the hero can hit right now; tapping it attacks that enemy. The tag background is
 * `Chrome.Type.TAG` (`NinePatch(chrome, 22, 18, 16, 14, 3)`) tinted by `hardlight(COLOR)`; the sprite is
 * scaled down to fit 20 px when larger, and is dimmed to 0.3 while the hero cannot act.
 *
 * Not ported: `Tag.flash()` (the brief lightening when the tag appears), `GameScene.tagDisappeared`'s
 * layout hold, and the `flipTags` setting (the tag always sits on the right).
 */
export class AttackIndicator extends Container {
	private readonly bg: NinePatch;
	private sprite: Sprite | null = null;

	constructor(onClick: () => void) {
		super();
		this.bg = new NinePatch(new Texture({ source: runState.sprites.uiChrome.source, frame: new Rectangle(22, 18, 16, 14) }), { border: 3 });
		this.bg.resize(TAG_SIZE, TAG_SIZE);
		this.bg.tint = TAG_COLOR;
		this.addChild(this.bg);
		this.eventMode = 'static';
		this.cursor = 'pointer';
		this.on('pointertap', (event) => { event.stopPropagation(); onClick(); });
		this.visible = false;
	}

	/** `updateImage()`: shows the target's sprite, or hides the tag when there is none. */
	setTarget(texture: Texture | null): void {
		if (this.sprite) { this.removeChild(this.sprite); this.sprite.destroy(); this.sprite = null; }
		this.visible = texture !== null;
		if (!texture) return;
		const sprite = new Sprite(texture);
		const scale = Math.max(sprite.width, sprite.height) > 20 ? 20 / Math.max(sprite.width, sprite.height) : 1;
		sprite.scale.set(scale);
		//`layout()`: centred horizontally with a 1 px nudge, and vertically.
		sprite.position.set(Math.floor((TAG_SIZE - sprite.width) / 2 + 1), Math.floor((TAG_SIZE - sprite.height) / 2));
		this.sprite = sprite;
		this.addChild(sprite);
	}

	/** `enable()`: the sprite is dimmed while the hero cannot act. */
	setEnabled(enabled: boolean): void {
		if (this.sprite) this.sprite.alpha = enabled ? ENABLED : DISABLED;
	}

	/** `GameScene.layoutTags()`: flush with the right edge, its bottom on the toolbar's top. */
	place(width: number, toolbarTop: number, zoom: number): void {
		this.scale.set(zoom);
		this.position.set(width - TAG_SIZE * zoom, toolbarTop - TAG_SIZE * zoom);
	}
}
