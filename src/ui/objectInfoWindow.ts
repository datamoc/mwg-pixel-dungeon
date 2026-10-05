import { Game, Window, type WindowStack, theme } from 'mwg';
import { Sprite, type Texture } from 'mwg/two-d/pixi-interop';
import { t } from '../i18n';
import { SpdLabel } from './spdLabel';
import { SpdButton, menuScale } from './spdButton';

/** WndInfoItem/IconTitle (v3.3.8): 9px coloured title beside a >=16px icon. */
export function showObjectInfoWindow(windows: WindowStack, title: string, body: string, color: number, texture?: Texture, hidden = false): void {
	const width = Math.min(180, Game.current.width / menuScale(Game.current.width, Game.current.height) - 16);
	const window = new Window({ width, height: 60, anchor: 'center', blocker: true });
	const icon = texture === undefined ? undefined : new Sprite(texture);
	const iconWidth = icon === undefined ? 0 : Math.max(16, icon.width);
	const header = new SpdLabel({ text: title, size: 9, wrapWidth: window.contentWidth - iconWidth - (icon ? 2 : 0), color });
	const headerHeight = Math.max(icon === undefined ? 0 : Math.max(16, icon.height), header.height);
	if (icon) {
		icon.position.set(Math.max(0, (16 - icon.width) / 2), (headerHeight - icon.height) / 2);
		icon.alpha = hidden ? 0.15 : 1; // ItemSprite.view(Heap.hidden).
		window.content.addChild(icon);
	}
	header.position.set(iconWidth + (icon ? 2 : 0), (headerHeight - header.height) / 2);
	window.content.addChild(header);
	const label = new SpdLabel({ text: body, size: 6, wrapWidth: window.contentWidth, color: theme().color.text });
	label.y = headerHeight + 2;
	window.content.addChild(label);
	// Java dismisses WndInfoItem through its window controls. Keep the port's
	// explicit close button and measured 180px layout; Java widens 120..220 in
	// landscape according to body height. Full class-specific art/crops remain
	// absent from the older atlas, so the caller uses its existing heap texture.
	const close = new SpdButton({ width: window.contentWidth, height: 18, text: t('port.window.close'), onClick: () => window.close() });
	close.y = label.y + label.height + 6;
	window.content.addChild(close);
	window.resize(width, 60 + Math.max(0, close.y + close.height + 6 - window.contentHeight));
	windows.push(window);
}
