import { Label, TintedSprite, theme } from 'mwg';
import { Container, Graphics, Rectangle, Sprite, Texture } from 'mwg/two-d/pixi-interop';
import { BUFF_COLUMNS_LARGE, BUFF_COLUMNS_SMALL, BUFF_ICON, BUFF_SIZE_LARGE, BUFF_SIZE_SMALL } from './statusPane';
import type { BuffId } from '../simulation/buffs';
import { buffIconFade, buffIconText, buffIconTextColor } from './buffOverlays';

/**
 * `ui/BossHealthBar.java` (tag `v3.3.8`), both layouts. `SPDSettings.interfaceSize() != 0` builds
 * the large one: a 128x30 frame whose 30x30 pane shows the boss's own sprite (`skull =
 * boss.sprite()`) instead of the 6x6 skull, 96x9 hp / shield strips, a centred hp label and a
 * `BuffIndicator` of 16 px icons under the bar. The small one is the 64x16 frame with the skull,
 * 47x4 strips and 7 px icons. All coordinates below are Java's, in sheet pixels; the chrome is
 * drawn at `SCALE` (the port's 2x HUD authoring scale, as `StatusPane`).
 *
 * Each layout is a complete "skin" built once; the scene points `bossChrome`/`bossHealthBar`/
 * `bossShieldBar`/`bossNameLabel` at the active one and swaps when the effective interface size
 * changes (Java rebuilds the component on a settings change; this has the same effect).
 */
export const BOSS_BAR_SCALE = 2;

interface SkinSpec {
	frame: Rectangle;
	pane: number;
	hpFrame: Rectangle;
	shieldFrame: Rectangle;
	/** hp strip offset inside the frame (`hp.x = bar.x + 15|30`, `hp.y = bar.y + 3|2`). */
	hp: { x: number; y: number };
	/** `BuffIndicator.setRect` for the boss row, relative to the hp strip's origin. */
	buffRect: { x: number; y: number; w: number; h: number };
	iconSize: number;
}

const SPECS: Record<'small' | 'large', SkinSpec> = {
	small: {
		frame: new Rectangle(0, 0, 64, 16), pane: 16,
		hpFrame: new Rectangle(71, 0, 47, 4), shieldFrame: new Rectangle(71, 5, 47, 4),
		hp: { x: 15, y: 3 }, buffRect: { x: 0, y: 5, w: 47, h: 16 }, iconSize: BUFF_SIZE_SMALL,
	},
	large: {
		frame: new Rectangle(0, 16, 128, 30), pane: 30,
		hpFrame: new Rectangle(0, 46, 96, 9), shieldFrame: new Rectangle(0, 55, 96, 9),
		hp: { x: 30, y: 2 }, buffRect: { x: 1, y: 12, w: 102, h: 34 }, iconSize: BUFF_SIZE_LARGE,
	},
};

/** `BuffIndicator.maxBuffs` for the boss row (`BossHealthBar.layout`). */
const MAX_BOSS_BUFFS = 12;

/**
 * `hp`/`shieldHP` (`BossHealthBar`): an `Image` of the strip art whose `scale.x` is the fraction
 * (`hp.scale.x = healthPercent`) - the art is squeezed, not cropped, and no track is drawn behind it
 * (the frame art is the track). Not an `mwg` `Bar`: that draws a flat track and fills by texture-space cropping.
 */
export class BossStrip extends Sprite {
	private readonly fullWidth: number;
	constructor(texture: Texture) {
		super(texture);
		this.fullWidth = BOSS_BAR_SCALE;
		this.scale.set(BOSS_BAR_SCALE);
	}
	setValue(fraction: number): void {
		this.scale.x = this.fullWidth * Math.max(0, Math.min(1, fraction));
	}
}

export interface BossBarSkin {
	large: boolean;
	chrome: Container;
	skull: TintedSprite;
	hp: BossStrip;
	shield: BossStrip;
	label: Label;
	buffs: Container;
	/** Joined buff ids last drawn into `buffs`, to rebuild only on change. */
	buffKey: string;
}

export function createBossBarSkin(sheet: Texture, large: boolean): BossBarSkin {
	const spec = SPECS[large ? 'large' : 'small'];
	const part = (frame: Rectangle) => new Texture({ source: sheet.source, frame });
	const chrome = new Container();
	chrome.addChild(new Sprite(part(spec.frame)));
	//small: the 6x6 skull at (64,0); large: replaced per refresh by the boss's own sprite texture
	const skull = new TintedSprite(large ? Texture.EMPTY : part(new Rectangle(64, 0, 6, 6)));
	chrome.addChild(skull);
	chrome.scale.set(BOSS_BAR_SCALE);
	const strip = (frame: Rectangle) => new BossStrip(part(frame));
	const shield = strip(spec.shieldFrame);
	const hp = strip(spec.hpFrame);
	const label = new Label({ text: '', size: large ? 12 : 7, align: 'center', color: theme().color.textHighlight });
	label.alpha = 0.6;
	const buffs = new Container();
	const skin: BossBarSkin = { large, chrome, skull, hp, shield, label, buffs, buffKey: '' };
	setSkinVisible(skin, false);
	positionSkullSprite(skin);
	return skin;
}

export function setSkinVisible(skin: BossBarSkin, visible: boolean): void {
	skin.chrome.visible = visible;
	skin.hp.visible = visible;
	skin.label.visible = visible;
	skin.buffs.visible = visible;
	if (!visible) skin.shield.visible = false;
}

/** `layout()`: `skull.x = bar.x + (paneSize - skull.width()) / 2`, likewise y. */
function positionSkullSprite(skin: BossBarSkin): void {
	const pane = SPECS[skin.large ? 'large' : 'small'].pane;
	skin.skull.position.set((pane - skin.skull.texture.width) / 2, (pane - skin.skull.texture.height) / 2);
}

/** Large layout: `skull = boss.sprite()` - mirror the live sprite's current frame. */
export function setBossPortrait(skin: BossBarSkin, texture: Texture | null): void {
	if (!skin.large || !texture || skin.skull.texture === texture) return;
	skin.skull.texture = texture;
	positionSkullSprite(skin);
}

/** `skull.tint(0xcc0000, large ? 0.3 : 0.6)` while bleeding, `resetColor()` otherwise. */
export function setSkullBleeding(skin: BossBarSkin, bleeding: boolean): void {
	if (bleeding) skin.skull.lerpTint(0xcc0000, skin.large ? 0.3 : 0.6); else skin.skull.resetColor();
}

/** Place the active skin's parts from its chrome origin (already set by the caller). */
export function layoutBossBar(skin: BossBarSkin): void {
	const spec = SPECS[skin.large ? 'large' : 'small'];
	const s = BOSS_BAR_SCALE;
	const { chrome, hp, shield, label, buffs } = skin;
	hp.x = shield.x = chrome.x + spec.hp.x * s;
	hp.y = shield.y = chrome.y + spec.hp.y * s;
	label.anchor.set(0, 0);
	if (skin.large) {
		//`hpText.x = hp.x + (96 - hpText.width()) / 2`, centred vertically in the 9 px strip
		label.x = hp.x + (96 * s - label.width) / 2;
		label.y = hp.y + (9 * s - label.height) / 2;
	} else {
		label.x = hp.x + 2;
		label.y = hp.y;
	}
	buffs.x = hp.x + spec.buffRect.x * s;
	buffs.y = hp.y + spec.buffRect.y * s;
}

/**
 * `BuffIndicator.layout()` for the boss row (`BuffIndicator.java`, tag `v3.3.8`): icons `size + 1` apart,
 * wrapping to a second row when `rowTop + 2*size + 2 <= height` and the row is full, at most 12, and the
 * last row squished (never by more than half an icon) when it overflows the width; icons still past the
 * right edge are hidden. A buff Java gives `NONE` as its icon has no `BUFF_ICON` entry and is skipped.
 * Overlays follow `BuffButton.updateIcon()` exactly as the hero's row does (`StatusPane.layoutBuffs`): a large icon
 * whose buff has an `iconTextDisplay()` countdown gets the bottom-right text, every other icon gets the
 * `iconFadePercent()` grey wash growing down from the top; `onClick` is the icon's `WndInfoBuff` (the scene
 * resolves the name and description). Simplified: no fade-in/out tween on appearance or removal (Java's
 * `AlphaTweener`; the row is rebuilt whenever a buff id or its turns change).
 */
export function refreshBossBuffs(skin: BossBarSkin, buffs: Readonly<Record<string, number>> | undefined, small: Texture, large: Texture, onClick?: (id: string, turns: number | undefined) => void): void {
	const ids = Object.keys(buffs ?? {}).filter((id) => BUFF_ICON[id] !== undefined);
	const key = ids.map((id) => `${id}:${buffs?.[id] ?? ''}`).join(',');
	if (key === skin.buffKey) return;
	skin.buffKey = key;
	skin.buffs.removeChildren().forEach((child) => child.destroy());
	const spec = SPECS[skin.large ? 'large' : 'small'];
	const size = spec.iconSize;
	const sheet = skin.large ? large : small;
	const columns = skin.large ? BUFF_COLUMNS_LARGE : BUFF_COLUMNS_SMALL;
	const { w: width, h: height } = spec.buffRect;
	const icons: { sprite: Sprite; x: number; y: number; row: number; extras: { node: Container; dx: number; dy: number }[] }[] = [];
	let row = 1, rowTop = 0, pos = 0, lastRight = 0;
	for (const id of ids.slice(0, MAX_BOSS_BUFFS)) {
		const index = BUFF_ICON[id]!;
		const sprite = new Sprite(new Texture({
			source: sheet.source,
			frame: new Rectangle((index % columns) * size, Math.floor(index / columns) * size, size, size),
		}));
		const x = pos * (size + 1);
		sprite.scale.set(BOSS_BAR_SCALE);
		sprite.position.set(x * BOSS_BAR_SCALE, rowTop * BOSS_BAR_SCALE);
		const turns = buffs?.[id];
		if (onClick) {
			sprite.eventMode = 'static';
			sprite.cursor = 'pointer';
			sprite.on('pointertap', (event) => { event.stopPropagation(); onClick(id, turns); });
		}
		//`StatusPane.layoutBuffs`' two overlay branches in this row's own (unscaled, device-pixel) space; neither takes the
		//icon's click. They are siblings of the icon, so the squish below moves them with it (`extras`).
		const displayed = size * BOSS_BAR_SCALE;
		const extras: { node: Container; dx: number; dy: number }[] = [];
		const text = skin.large ? buffIconText(id as BuffId, turns) : null;
		if (text !== null) {
			const overlay = new Label({ text, size: 7 });
			overlay.setColor(buffIconTextColor(id as BuffId));
			overlay.alpha = 0.7;
			overlay.eventMode = 'none';
			if (overlay.width > displayed) overlay.scale.set(0.5);
			extras.push({ node: overlay, dx: displayed - overlay.width - 1, dy: displayed - overlay.height - 2 });
		} else {
			const fadeHeight = buffIconFade(id as BuffId, turns) * size;
			const snapped = fadeHeight <= 0 ? 0
				: fadeHeight < size / 2 ? Math.ceil(BOSS_BAR_SCALE * fadeHeight) / BOSS_BAR_SCALE
					: Math.floor(BOSS_BAR_SCALE * fadeHeight) / BOSS_BAR_SCALE;
			if (snapped > 0) {
				const wash = new Graphics().rect(0, 0, displayed, snapped * BOSS_BAR_SCALE).fill({ color: 0x666666, alpha: 0.8 });
				wash.eventMode = 'none';
				extras.push({ node: wash, dx: 0, dy: 0 });
			}
		}
		icons.push({ sprite, x, y: rowTop, row, extras });
		skin.buffs.addChild(sprite);
		for (const extra of extras) skin.buffs.addChild(extra.node);
		placeExtras(sprite, extras);
		pos++;
		lastRight = x + size;
		if (rowTop + 2 * size + 2 <= height && pos * (size + 1) + size > width) {
			row++;
			rowTop += size + 1;
			pos = 0;
		}
	}
	const excess = lastRight - width;
	if (excess > 0) {
		const last = icons.filter((icon) => icon.row === row);
		let adjust = last.length > 1 ? excess / (last.length - 1) : 0;
		if (adjust >= size * 0.48) adjust = size * 0.5;
		let cumulative = adjust * (last.length - 1);
		for (const icon of last.reverse()) {
			icon.sprite.x = (icon.x - cumulative) * BOSS_BAR_SCALE;
			icon.sprite.visible = icon.x - cumulative + size <= width + 1;
			placeExtras(icon.sprite, icon.extras);
			cumulative -= adjust;
		}
	}
}

/** Put an icon's overlay siblings on the icon's current position and visibility. */
function placeExtras(sprite: Sprite, extras: readonly { node: Container; dx: number; dy: number }[]): void {
	for (const extra of extras) {
		extra.node.position.set(sprite.x + extra.dx, sprite.y + extra.dy);
		extra.node.visible = sprite.visible;
	}
}
