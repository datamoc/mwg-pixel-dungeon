import { Graphics, Rectangle, Sprite, Texture } from 'mwg/two-d/pixi-interop';
import { Game, theme, Window, type WindowStack } from 'mwg';
import { t } from '../i18n';
import { runState } from '../runState';
import { BUFF_ICON, BUFF_SIZE_SMALL, BUFF_COLUMNS_SMALL } from './statusPane';
import { SpdButton as Button, menuScale } from './spdButton';
import { SpdLabel as Label } from './spdLabel';
import { markedText } from './markedText';

/** `Window.TITLE_COLOR` (v3.3.8). */
export const WINDOW_TITLE_COLOR = 0xffff44;
/** `ItemSlot.UPGRADED` / `ItemSlot.DEGRADED` (v3.3.8), the title colours `WndInfoItem.fillFields(Item)` picks. */
export const ITEM_UPGRADED_COLOR = 0x44ff44;
export const ITEM_DEGRADED_COLOR = 0xff4444;

/** `HealthBar` (v3.3.8): red background, pale-green shield, green HP, 2px high. */
export interface HealthBarState { hp: number; shield: number; max: number }

export interface TitledInfoOptions {
	title: string;
	titleColor?: number;
	/** `IconTitle`'s icon (an item sprite) or `MobTitle`'s `image`; drawn at its natural size on the left. */
	icon?: Texture;
	/** `MobTitle`'s live `mob.sprite()`: used instead of `icon` when given (the caller advances it each frame). */
	animatedIcon?: Sprite;
	/** `MobTitle` extras: the bar under the name, and the small `BuffIndicator` icons right of it. */
	healthBar?: HealthBarState;
	buffIcons?: Texture[];
	body: string;
}

/** `HealthBar.level(Char)`: `max = Math.max(hp + shield, HT)`, bar widths `hp / max` and `(hp + shield) / max`. */
export function healthBarGraphic(state: HealthBarState, width: number): Graphics {
	const max = Math.max(state.hp + state.shield, state.max, 1);
	const g = new Graphics();
	g.rect(0, 0, width, 2).fill(0xcc0000);
	g.rect(0, 0, width * Math.min(1, (state.hp + state.shield) / max), 2).fill(0xbbeebb);
	g.rect(0, 0, width * Math.min(1, state.hp / max), 2).fill(0x00ee00);
	return g;
}

/** A 7x7 `buffs.png` cell for a buff id, as `BuffIndicator`'s small icons; undefined for a buff with no icon. */
export function smallBuffTexture(buff: string): Texture | undefined {
	const index = BUFF_ICON[buff];
	if (index === undefined || !runState.sprites?.uiBuffs) return undefined;
	return new Texture({
		source: runState.sprites.uiBuffs.source,
		frame: new Rectangle((index % BUFF_COLUMNS_SMALL) * BUFF_SIZE_SMALL, Math.floor(index / BUFF_COLUMNS_SMALL) * BUFF_SIZE_SMALL, BUFF_SIZE_SMALL, BUFF_SIZE_SMALL),
	});
}

/**
 * The `WndInfoItem` / `WndInfoMob` shape (v3.3.8): a coloured title beside an icon (and, for a mob, a health bar and
 * buff icons under/next to the name), then the body text. Layout follows `IconTitle` (icon left, GAP 2) and
 * `MobTitle.layout` (image at x 0, name beside it, bar 2px under the name, buffs right of the name at its bottom).
 */
export function showTitledInfoWindow(windows: WindowStack, o: TitledInfoOptions): Window {
	const scale = menuScale(Game.current.width, Game.current.height);
	const width = Math.min(180, Game.current.width / scale - 16);
	const window = new Window({ width, height: 100, anchor: 'center', blocker: true });
	const gap = 2;
	const cw = window.contentWidth;
	const icon = o.animatedIcon ?? (o.icon ? new Sprite(o.icon) : null);
	const iconW = icon ? icon.width : 0;
	const left = icon ? iconW + gap : 0;
	const buffs = o.buffIcons ?? [];
	const buffsW = buffs.length * (BUFF_SIZE_SMALL + 1);
	const name = new Label({ text: o.title, size: 9, color: o.titleColor ?? WINDOW_TITLE_COLOR, wrapWidth: Math.max(40, cw - left - buffsW) });
	const barH = o.healthBar ? 2 + gap : 0;
	const textH = name.height + barH;
	const headerH = Math.max(icon ? icon.height : 0, textH);
	if (icon) { icon.position.set(0, Math.max(0, textH - icon.height)); window.content.addChild(icon); }
	const nameY = icon && icon.height > name.height ? (icon.height - name.height) / 2 - (o.healthBar ? 1 : 0) : 0;
	name.position.set(left, Math.max(0, nameY));
	window.content.addChild(name);
	if (o.healthBar) {
		const bar = healthBarGraphic(o.healthBar, cw - left);
		bar.position.set(left, name.y + name.height + gap);
		window.content.addChild(bar);
	}
	buffs.forEach((texture, i) => {
		const s = new Sprite(texture);
		s.position.set(left + name.width + 2 + i * (BUFF_SIZE_SMALL + 1), name.y + name.height - BUFF_SIZE_SMALL - 2);
		window.content.addChild(s);
	});
	//`RenderedTextBlock` highlight markup (`_x_`), as `Item.info()` / `Mob.info()` strings use it.
	const body = markedText(o.body, { size: 6, maxWidth: cw, color: theme().color.text });
	body.position.set(0, headerH + gap + 2);
	window.content.addChild(body);
	const close = new Button({ width: cw, height: 18, text: t('port.window.close'), onClick: () => window.close() });
	//`markedText` stacks per-line labels; its bounds' bottom (not `height`) is what the last line really reaches.
	const bodyBottom = body.y + body.getLocalBounds().maxY;
	close.position.set(0, bodyBottom + 6);
	window.content.addChild(close);
	//Window height is OUTER: grow it by the measured frame inset so the Close button stays inside the frame.
	window.resize(width, close.y + close.height + 6 + (100 - window.contentHeight));
	windows.push(window);
	return window;
}
