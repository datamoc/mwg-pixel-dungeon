import { Game, Input, TextModel, Window, theme, type WindowStack } from 'mwg';
import { Graphics } from 'mwg/two-d/pixi-interop';
import { t } from '../i18n/index';
import { spdSeedValue } from '../genericDungeon';
import { menuScale } from './spdButton';
import { SpdLabel as Label } from './spdLabel';

/** seconds per caret blink half-cycle, `TextPrompt`'s own */
const BLINK_PERIOD = 0.5;

/**
 * `HeroSelectScene.java`'s custom-seed window (`WndTextInput`, tag `v3.3.8`): title `custom_seed_title`, the
 * `custom_seed_desc` body, a text field and the `Set` / `Clear` buttons. Java's field accepts the 9-letter
 * `AAA-AAA-AAA` code (`DungeonSeed.convertFromText`) and the pre-existing numeric form is kept too, via
 * `spdSeedValue`.
 *
 * The chrome is this port's (a small `Window` with the SPD label style, sized like `portWindows`' windows),
 * but the typing itself is mwg's reviewed `TextPrompt` pattern over `TextModel`: raw text through
 * `Input.onText` (consumed while open, so the scene underneath never walks away mid-seed), caret edits
 * through the `left`/`right`/`backspace`/`delete` actions, `confirm` gated by validation, `cancel` giving up,
 * IME compositions previewed until they commit, the caret blinking where a measured width says it is. The
 * pre-switch DOM `<input>` overlay is gone: the field renders in the canvas at the scene's own scale and
 * theme, and a harness reaches it with canvas taps and `Input`'s own signals.
 *
 * **Divergence (deliberate)**: no separate `Clear` button. Java's `WndTextInput` has one; here confirming an
 * emptied field is the clear (select-all then Enter), because a keyboard-only window has no button row and
 * the 9-letter code is quicker to delete than to reach for a mouse.
 */
class SeedPromptWindow extends Window {
	private readonly model: TextModel;
	private readonly valueLabel: Label;
	private readonly previewLabel: Label;
	private readonly errorLabel: Label;
	private readonly caretBar = new Graphics();
	private readonly measurer = new Label({ size: 6 });
	private readonly lineHeight: number;

	private preview = '';
	private error: string | null = null;
	private canMeasureCaret = typeof document !== 'undefined';
	private blinkOn = true;
	private blinkElapsed = 0;

	private readonly textListener = (text: string): boolean => {
		if (this.closed) return false;
		this.edit(() => this.model.insert(text));
		return true;
	};

	private readonly compositionListener = (input: Input.CompositionInput): boolean => {
		if (this.closed) return false;
		if (input.phase === 'end') {
			this.edit(() => {
				this.preview = '';
				this.model.insert(input.text);
			});
		} else {
			this.preview = input.phase === 'start' ? '' : input.text;
			this.render();
		}
		return true;
	};

	constructor(current: string | null, private readonly onResult: (seed: string | null) => void) {
		const scale = menuScale(Game.current.width, Game.current.height);
		const width = Math.min(180, Game.current.width / scale - 16);
		const messageLabel = new Label({
			text: t('scenes.heroselectscene.custom_seed_desc').replace(/_/g, ''),
			size: 6,
			wrapWidth: width - 16,
			color: theme().color.textDim,
		});
		const fontLine = theme().font.size * theme().font.lineHeight;
		const gap = theme().spacing;

		super({
			width,
			height: messageLabel.height + fontLine * 4 + gap * 3,
			title: t('scenes.heroselectscene.custom_seed_title'),
			anchor: 'center',
			blocker: true,
			closable: false,
		});
		this.lineHeight = fontLine;
		this.model = new TextModel({ value: current ?? '', maxLength: 24 });

		this.content.addChild(messageLabel);

		const valueY = messageLabel.height + gap;
		this.valueLabel = new Label({ size: 6 });
		this.valueLabel.y = valueY;
		this.content.addChild(this.valueLabel);

		this.previewLabel = new Label({ size: 6, color: theme().color.textDim });
		this.previewLabel.y = valueY + fontLine + gap;
		this.content.addChild(this.previewLabel);

		this.errorLabel = new Label({ size: 6, color: theme().color.textHighlight });
		this.errorLabel.y = this.previewLabel.y + fontLine + gap;
		this.content.addChild(this.errorLabel);

		this.content.addChild(this.caretBar);

		Input.onText.add(this.textListener);
		Input.onComposition.add(this.compositionListener);
		this.render();
	}

	override handleAction(action: string): boolean {
		if (this.closed) return false;
		switch (action) {
			case 'left':
				this.model.moveCaret(-1);
				this.render();
				return true;
			case 'right':
				this.model.moveCaret(1);
				this.render();
				return true;
			case 'backspace':
				this.edit(() => this.model.backspace());
				return true;
			case 'delete':
				this.edit(() => this.model.deleteForward());
				return true;
			case 'confirm':
				this.confirm();
				return true;
			case 'cancel':
				this.close();
				return true;
			default:
				return false;
		}
	}

	override update(dt: number): void {
		this.blinkElapsed += dt;
		if (this.blinkElapsed < BLINK_PERIOD) return;
		this.blinkElapsed = 0;
		this.blinkOn = !this.blinkOn;
		this.caretBar.visible = this.blinkOn && this.canMeasureCaret;
	}

	override destroy(options?: Parameters<Window['destroy']>[0]): void {
		Input.onText.remove(this.textListener);
		Input.onComposition.remove(this.compositionListener);
		this.measurer.destroy();
		super.destroy(options);
	}

	/** runs an edit, dropping a stale validation error only when the text changed */
	private edit(run: () => void): void {
		const before = this.model.value;
		run();
		if (this.model.value !== before) this.error = null;
		this.render();
	}

	private confirm(): void {
		const text = this.model.value.trim();
		if (text !== '' && spdSeedValue(text) === null) {
			this.error = t('port.ui.customseedinvalid');
			this.render();
			return;
		}
		this.close();
		this.onResult(text === '' ? null : text);
	}

	private render(): void {
		this.valueLabel.setText(this.model.value);

		//the caret sits after the text before it, measured through a label that is never
		//added to the scene; with no document there is no width to read, so it stays hidden
		this.measurer.setText(this.model.value.slice(0, this.model.caret));
		let caretX = 0;
		if (this.canMeasureCaret) {
			try {
				caretX = this.measurer.width;
			} catch {
				this.canMeasureCaret = false;
			}
		}
		this.caretBar
			.clear()
			.rect(this.valueLabel.x + caretX, this.valueLabel.y, 1, this.lineHeight)
			.fill({ color: theme().color.text });
		this.caretBar.visible = this.blinkOn && this.canMeasureCaret;

		this.previewLabel.setText(this.preview);
		this.previewLabel.visible = this.preview.length > 0;

		this.errorLabel.setText(this.error ?? '');
		this.errorLabel.visible = this.error !== null;
	}
}

/** opens the custom-seed window on the scene's stack; `onResult(null)` is the clear */
export function promptCustomSeed(windows: WindowStack, current: string | null, onResult: (seed: string | null) => void): void {
	windows.push(new SeedPromptWindow(current, onResult));
}
