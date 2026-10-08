import { Rectangle, Texture } from 'mwg/two-d/pixi-interop';
import { I18n, setTheme, theme } from 'mwg';
import { colorblind, highContrast, systemFont } from '../settings';

/**
 * SPD's look, applied to `mwg/ui`'s theme.
 *
 * One `setTheme` call, made before any widget is built, so every `Window`, `ListView` and
 * `IconGrid` added later already draws SPD's frame and colours rather than mwg's default
 * dark panel - which is why this runs first in the batch.
 *
 * `Chrome.java`'s `Type.WINDOW` is `new NinePatch(chrome.png, 0, 0, 20, 20, 6)`: a 20x20
 * patch at the sheet's origin with a 6px fixed border. `mwg/ui`'s `NinePatch` takes a
 * `Texture` and one border number, so the region is cut here and handed over as-is.
 *
 * Colours are `Window.java`'s own (`TITLE_COLOR`/`SHPX_COLOR`) plus `CharSprite`'s status
 * palette, so text in a window matches text floating over a monster.
 */

/** `Window.TITLE_COLOR` - the gold SPD titles and highlights use */
export const SPD_TITLE_COLOR = 0xffff44;

/**
 * `CharSprite`'s status colours, the palette SPD uses for every piece of coloured feedback -
 * the game log, floating combat text and status flashes all read from these.
 */
const SPD_STATUS_COLOR_NORMAL = {
	default: 0xffffff,
	positive: 0x00ff00,
	negative: 0xff0000,
	warning: 0xff8800,
	neutral: 0xffff00,
} as const;

/**
 * The colorblind-safe swap for the palette above (`settings.colorblind()`, ROADMAP.md
 * section 8 - port-original, no Java source). Derived from the Okabe-Ito qualitative
 * palette, jointly distinguishable under deuteranopia/protanopia/tritanopia rather than
 * tuned per type: bluish green for positive, vermillion for negative (still reads
 * "hot"/dangerous, and stays apart from the greenish positive under every common CVD
 * simulation), amber for warning, sky blue for neutral.
 */
const SPD_STATUS_COLOR_COLORBLIND = {
	default: 0xffffff,
	positive: 0x009e73,
	negative: 0xd55e00,
	warning: 0xe69f00,
	neutral: 0x56b4e9,
} as const;

/**
 * The high-contrast pass over the palette above (`settings.highContrast()`,
 * ROADMAP.md section 8 - port-original, no Java source). Where the colorblind set
 * re-hues everything into Okabe-Ito, this one keeps full-saturation primaries and
 * re-hues only the red/green pair red-green colour vision confuses: positive goes
 * cyan, negative magenta, each owning a distinct dominant channel pattern
 * (positive GB, negative RB, warning R+G, neutral R+G full, default RGB) at maximum
 * luminance. Not clinically validated - a maximum-separation draft, stated as such.
 * Wins over the colorblind set where both settings are on.
 */
const SPD_STATUS_COLOR_HIGH_CONTRAST = {
	default: 0xffffff,
	positive: 0x00ffff,
	negative: 0xff00ff,
	warning: 0xff8800,
	neutral: 0xffff00,
} as const;

/** Live palette lookup so every existing `SPD_STATUS_COLOR.xxx` call site picks up a
 * settings change without touching any of them. */
function activeStatusPalette() {
	if (highContrast()) return SPD_STATUS_COLOR_HIGH_CONTRAST;
	if (colorblind()) return SPD_STATUS_COLOR_COLORBLIND;
	return SPD_STATUS_COLOR_NORMAL;
}

export const SPD_STATUS_COLOR = {
	get default() { return activeStatusPalette().default; },
	get positive() { return activeStatusPalette().positive; },
	get negative() { return activeStatusPalette().negative; },
	get warning() { return activeStatusPalette().warning; },
	get neutral() { return activeStatusPalette().neutral; },
};

/**
 * The script-coverage tail both font stacks share: it is script coverage, not taste.
 * Twelve of SPD's languages need glyphs no Latin monospace font has - Japanese, Korean,
 * Chinese, Russian, Ukrainian, Greek - and a browser that finds no font for a codepoint
 * draws tofu (a hollow box) rather than falling back on its own. Naming the platform CJK
 * faces first (each OS ships different ones, so all three families are listed) and then a
 * broad sans keeps those languages legible; the head of the stack still wins for Latin
 * text, since the earlier entries cover it.
 */
const SCRIPT_FONT_COVERAGE = [
	'"Yu Gothic"',
	'"Hiragino Kaku Gothic ProN"',
	'"Noto Sans CJK JP"',
	'"Malgun Gothic"',
	'"Noto Sans CJK KR"',
	'"Microsoft YaHei"',
	'"PingFang SC"',
	'"Noto Sans CJK SC"',
	'"Segoe UI"',
	'sans-serif',
];

/** `SPDSettings.systemFont()`: the platform UI face replaces the pixel font and its
 * monospace preference - exactly what Java's platform default means - while the
 * script-coverage tail above stays in both stacks. */
function spdFontFamily(): string {
	const lead = systemFont()
		? ['"Segoe UI"', 'sans-serif']
		: ['"SPD Pixel"', 'ui-monospace', 'Consolas', '"DejaVu Sans Mono"', 'monospace'];
	return [...lead, ...SCRIPT_FONT_COVERAGE].join(', ');
}

/** Re-applies the theme's font stack for a `systemFont()` flip. `setTheme` fires
 * `themeChanged`, which `mwg`'s `Label`/`MarkupText` restyle in place, so the flip is
 * visible immediately in the very window it came from. */
export function applySpdSystemFont(): void {
	setTheme({ ...theme(), font: { ...theme().font, family: spdFontFamily() } });
}

export function applySpdTheme(chrome: Texture): void {
	//Chrome.Type.WINDOW: (0,0) 20x20, border 6
	const panel = new Texture({
		source: chrome.source,
		frame: new Rectangle(0, 0, 20, 20),
	});

	setTheme({
		panel,
		panelBorder: 6,
		padding: 6,
		spacing: 2,
		//`theme.direction` is what `mwg/ui` lays every widget out against, and the framework asks a
		//game with `mwg/i18n` to set it from `I18n.direction()`. Every catalogue this port ships is
		//LTR (`src/i18n/index.ts` says so), so this is a no-op today that keeps the contract wired;
		//`applySpdDirection` re-applies it if a language with another direction ever lands.
		direction: I18n.direction(),
		color: {
			text: SPD_STATUS_COLOR.default,
			//Window.java's own dimmed body text
			textDim: 0xcccccc,
			textHighlight: SPD_TITLE_COLOR,
			panelFill: 0x000000,
			panelBorder: 0x666644,
			selection: 0x8a8a6a,
			overlay: 0x000000,
		},
		//`pixel_font.ttf` is SPD's supplied scalable form of PixelScene.pixelFont. It is
		//registered before this theme is applied; the stack head (see `spdFontFamily`) and
		//the script-coverage tail retain coverage for the translations the Latin bitmap
		//face does not contain.
		font: {
			family: spdFontFamily(),
			size: 8,
			lineHeight: 1.35,
		},
	});
}

/**
 * Re-points `theme.direction` at the active catalogue after a language change.
 *
 * `theme.d.ts` asks a game with `mwg/i18n` to set `direction` "from `I18n.direction()` whenever the
 * active language changes"; the only place this port can change it is the title screen's language
 * cycle (`TitleScene`), so that is where this is called from. `setTheme` takes a partial and fires
 * `themeChanged`, so widgets already built restyle in place. Unobservable today - every catalogue
 * here is LTR - which is exactly why it is wired now rather than discovered later.
 */
export function applySpdDirection(): void {
	setTheme({ ...theme(), direction: I18n.direction() });
}
