import { t } from '../i18n/index';
import { spdSeedValue } from '../genericDungeon';

/**
 * `HeroSelectScene.java`'s custom-seed window (`WndTextInput`, tag `v3.3.8`): title `custom_seed_title`, the
 * `custom_seed_desc` body, a text field and the `Set` / `Clear` buttons. Java's field accepts the 9-letter
 * `AAA-AAA-AAA` code (`DungeonSeed.convertFromText`) and the pre-existing numeric form is kept too, via
 * `spdSeedValue`. Simplified: this is a plain DOM overlay rather than a Pixi window, because the canvas UI has no
 * text-entry widget (a native `<input>` is what gives a browser player a keyboard, paste and mobile IME), and it
 * has no separate cancel button - Escape or a click on the dimmed backdrop dismisses it, as the Android back
 * key does for Java's window.
 */
export function promptCustomSeed(current: string | null, onResult: (seed: string | null) => void): void {
	if (typeof document === 'undefined') return;
	const backdrop = document.createElement('div');
	backdrop.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;z-index:50;font-family:inherit';
	const box = document.createElement('div');
	box.style.cssText = 'background:#2e3232;border:2px solid #6c7373;color:#fff;padding:12px;max-width:min(420px,92vw);box-sizing:border-box;font-size:14px;line-height:1.35';
	const title = document.createElement('div');
	title.textContent = t('scenes.heroselectscene.custom_seed_title');
	title.style.cssText = 'color:#ffff44;font-size:16px;margin-bottom:8px';
	const body = document.createElement('div');
	body.textContent = t('scenes.heroselectscene.custom_seed_desc').replace(/_/g, '');
	body.style.cssText = 'margin-bottom:10px';
	const input = document.createElement('input');
	input.type = 'text';
	input.value = current ?? '';
	input.placeholder = 'AAA-AAA-AAA';
	input.maxLength = 24;
	input.spellcheck = false;
	input.style.cssText = 'width:100%;box-sizing:border-box;font:inherit;padding:4px;margin-bottom:10px;text-transform:uppercase';
	const row = document.createElement('div');
	row.style.cssText = 'display:flex;gap:8px';
	const button = (label: string, click: () => void): HTMLButtonElement => {
		const b = document.createElement('button');
		b.textContent = label;
		b.style.cssText = 'flex:1;font:inherit;padding:6px;background:#b02a2a;color:#fff;border:2px solid #7a1c1c;cursor:pointer';
		b.addEventListener('click', click);
		return b;
	};
	const close = (): void => { backdrop.remove(); document.removeEventListener('keydown', onKey, true); };
	const set = (): void => {
		const text = input.value.trim();
		if (text === '') { close(); onResult(null); return; }
		if (spdSeedValue(text) === null) { input.style.outline = '2px solid #ff4444'; return; }
		close();
		onResult(text);
	};
	const onKey = (event: KeyboardEvent): void => {
		if (event.key === 'Escape') { event.stopPropagation(); close(); }
		else if (event.key === 'Enter') { event.stopPropagation(); set(); }
	};
	row.append(button(t('scenes.heroselectscene.custom_seed_set'), set), button(t('scenes.heroselectscene.custom_seed_clear'), () => { close(); onResult(null); }));
	box.append(title, body, input, row);
	backdrop.append(box);
	backdrop.addEventListener('pointerdown', (event) => { if (event.target === backdrop) close(); });
	document.addEventListener('keydown', onKey, true);
	document.body.append(backdrop);
	input.focus();
	input.select();
}
