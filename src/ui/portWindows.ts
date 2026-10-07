import { Rectangle, Sprite, Texture } from 'mwg/two-d/pixi-interop';
import { Game, theme, Window, WindowStack } from 'mwg';
import { t } from '../i18n/index';
import { runState } from '../runState';
import { BADGE_DEFS, BADGE_ICON, badgeDescriptionKey, loadBadges } from '../badges';
import { CHALLENGES, challenges, challengeDescription, challengeLabel, challengesFromMask, setupChallenges, toggleChallenge } from '../challenges';
import { rankings } from '../rankings';
import { SpdButton as Button, menuScale } from './spdButton';
import { SpdLabel as Label } from './spdLabel';

/** `WndSettings`' tabbed window lives in `settingsWindow.ts`; re-exported here so the
 * title scene and the in-game menu keep their single import. */
export { showSettingsWindow } from './settingsWindow';

/**
 * The windows SPD opens over a scene, extracted from `TitleScene` so the in-game menu
 * (`WndGame`) can open the same ones - Java shares them the same way, since `WndSettings`,
 * `WndChallenges` and `WndRankings` are plain windows any scene can `show`.
 *
 * Each takes the scene's own `WindowStack` (the caller owns it, its viewport and its `update`),
 * and each is sized the way its Java counterpart is: `WndChallenges` at `24` per row, the
 * rankings window to its content, the badges grid to `5` columns of `16px` icons. Every window
 * here passes `blocker: true` (MWG 0.8.0, item 324): Java's `Window` carries a full-screen
 * blocker that swallows outside clicks and dismisses the window, so no caller has to add one.
 */
function windowWidth(cap: number): number {
	return Math.min(cap, Game.current.width / menuScale(Game.current.width, Game.current.height) - 16);
}

/** `WndOptions`/`WndInfo`-style single-message window, close-only - used by every title-screen
 * button that has no richer content to show, and by the rankings window's empty case. */
export function showInfoWindow(windows: WindowStack, title: string, body: string): void {
	const width = windowWidth(180);
	const label = new Label({ text: body, size: 6, wrapWidth: width - 16, color: theme().color.text });
	const window = new Window({ width, height: label.height + 48, title, anchor: 'center', blocker: true });
	window.content.addChild(label);
	const close = new Button({
		width: window.contentWidth,
		height: 18,
		text: t('port.window.close'),
		onClick: () => window.close(),
	});
	close.position.set(0, label.height + 6);
	window.content.addChild(close);
	// Size from the actual title/content inset: a translated title can wrap, and
	// the old fixed 48px allowance let the close button extend below the frame.
	const missingHeight = close.y + close.height + 6 - window.contentHeight;
	if (missingHeight > 0) window.resize(width, label.height + 48 + missingHeight);
	windows.push(window);
}

/** `WndOptions`' two-button shape, for the one place this port needs a real yes/no rather than a
 * message: `MissileWeapon.doThrow`'s warning before throwing the last of an upgraded stack.
 * Java builds the same thing out of `WndOptions` with an `onSelect(index)`; this is that, worded
 * with SPD's own `break_upgraded_warn_*` strings. The chasm-jump warning reuses the same shape
 * with Java's own `levels.features.chasm.*` strings. */
export function showConfirmWindow(windows: WindowStack, title: string, body: string, yes: string, no: string, onYes: () => void,
	//`Chasm.heroJump()`'s 0.2s anti-misclick guard (the window neither hides nor selects
	//before it): clicks before the delay are ignored, not queued. Defaults to 0, which
	//keeps the older missile confirmation exactly as it was.
	minDelayMs = 0,
	/** Runs after "No" closes the window (R129: gives a borrowed missile stack back to the bag). */
	onNo?: () => void): void {
	const width = windowWidth(180);
	const label = new Label({ text: body, size: 6, wrapWidth: width - 16, color: theme().color.text });
	const window = new Window({ width, height: label.height + 70, title, anchor: 'center', blocker: true });
	window.content.addChild(label);
	const half = Math.floor((window.contentWidth - 6) / 2);
	const openedAt = Date.now();
	const tooSoon = () => Date.now() - openedAt < minDelayMs;
	const yesButton = new Button({ width: half, height: 18, text: yes, onClick: () => { if (tooSoon()) return; window.close(); onYes(); } });
	yesButton.position.set(0, label.height + 6);
	window.content.addChild(yesButton);
	const noButton = new Button({ width: half, height: 18, text: no, onClick: () => { if (tooSoon()) return; window.close(); onNo?.(); } });
	noButton.position.set(half + 6, label.height + 6);
	window.content.addChild(noButton);
	windows.push(window);
}

/**
 * A titled window with one button per option - `WndOptions`' general shape, which Java's
 * `WndBlacksmith` uses for its service list (each entry `<b>Label (cost favor):</b> description`,
 * greyed out when the player cannot afford it). Rows are full-width and left-justified like Java's
 * `RedButton`s there; the caller supplies already-translated labels and whether each is enabled.
 */
export function showChoiceWindow(
	windows: WindowStack,
	title: string,
	body: string,
	options: readonly { label: string; disabled?: boolean; onPick: () => void }[],
): void {
	const width = windowWidth(180);
	const label = new Label({ text: body, size: 6, wrapWidth: width - 16, color: theme().color.text });
	// Each row is as tall as its wrapped text, which is what Java's `b.setSize(width,
	// b.reqHeight())` does for the same list - a service label is a full sentence plus its cost,
	// and one line's worth of height would overflow the frame on every locale.
	// measured a little narrower than the button's own label area, so the row is never shorter
	// than the wrapped text it ends up holding
	const rowHeights = options.map((option) =>
		Math.max(22, new Label({ text: option.label, size: 6, wrapWidth: width - 40, color: theme().color.text }).height + 10));
	const total = rowHeights.reduce((sum, height) => sum + height + 4, 0);
	const window = new Window({ width, height: label.height + total + 34, title, anchor: 'center', blocker: true });
	window.content.addChild(label);
	let y = label.height + 6;
	options.forEach((option, index) => {
		const button = new Button({
			width: window.contentWidth,
			height: rowHeights[index]!,
			text: option.label,
			label: { wrapWidth: width - 22 },
			disabled: option.disabled === true,
			onClick: () => {
				if (option.disabled) return;
				window.close();
				option.onPick();
			},
		});
		button.position.set(0, y);
		window.content.addChild(button);
		y += rowHeights[index]! + 4;
	});
	windows.push(window);
}

/** Row pitch of the challenge list: nine rows + title + description + close must fit a 779px-high canvas at the window scale (the old 24 pushed the last row into the close button). */
const ROW_PITCH = 19;
/**
 * `WndChallenges(checked, editable)` (tag `v3.3.8`): `editable` is the hero-select setup screen
 * (`HeroSelectScene.java:798-924`), whose selection persists between runs like `SPDSettings.challenges()`;
 * in a run (`WndGame.java:65`, `MenuPane.java:121-138`) it opens read-only over the run's own mask.
 * Rows follow `Challenges.NAME_IDS` order; the description shows on hover/tap of a row (Java's per-row
 * info button opens the same `_desc` text).
 */
export function showChallengesWindow(windows: WindowStack, editable = true): void {
	const width = windowWidth(250);
	const window = new Window({ width, height: CHALLENGES.length * ROW_PITCH + 84, title: t('windows.wndchallenges.title'), anchor: 'center', blocker: true });
	const description = new Label({ size: 6, wrapWidth: width - 16, color: theme().color.textDim });
	description.position.set(0, CHALLENGES.length * ROW_PITCH + 2);
	window.content.addChild(description);
	CHALLENGES.forEach((def, index) => {
		const button = new Button({
			width: window.contentWidth,
			height: ROW_PITCH - 3,
			text: `${(editable ? setupChallenges() : challenges()).has(def.id) ? '✓ ' : ''}${challengeLabel(def)}`,
			onClick: () => {
				if (!editable) { description.setText(challengeDescription(def)); return; }
				toggleChallenge(def.id);
				window.close();
				showChallengesWindow(windows, editable);
			},
		});
		button.position.set(0, index * ROW_PITCH);
		button.on('pointerover', () => description.setText(challengeDescription(def)));
		button.on('pointertap', () => description.setText(challengeDescription(def)));
		window.content.addChild(button);
	});
	const close = new Button({ width: window.contentWidth, height: 18, text: t('port.window.close'), onClick: () => window.close() });
	close.position.set(0, window.contentHeight - 18);
	window.content.addChild(close);
	windows.push(window);
}

/** `RankingsScene` backed by completed local runs, rather than the former informational stub. */
export function showRankingsWindow(windows: WindowStack): void {
	const records = rankings();
	const width = windowWidth(220);
	const title = t('scenes.rankingsscene.title');
	if (records.length === 0) {
		showInfoWindow(windows, title, t('scenes.rankingsscene.no_games'));
		return;
	}
	const body = records.slice(0, 8).map((record, index) => {
		const result = t(record.result === 'won' ? 'rankings$record.won' : 'rankings$record.something');
		const ascent = record.highestAscent && record.highestAscent > 0
			? `\n${t('windows.wndranking$statstab.ascent')}: ${record.highestAscent}` : '';
		//`WndRanking.java:116,446-466`: a record with challenges lists them under the score.
		const chal = record.challenges ? `\n${t('windows.wndchallenges.title')}: ${challengesFromMask(record.challenges).map(challengeLabel).join(', ')}` : '';
		return `#${index + 1}  ${result}\n${t('windows.wndranking$statstab.score')}: ${record.score}${ascent}${chal}`;
	}).join('\n\n');
	const total = new Label({ text: `${t('scenes.rankingsscene.total')} ${records.length}`, size: 7, color: theme().color.textDim });
	const entries = new Label({ text: body, size: 6, wrapWidth: width - 16, color: theme().color.text });
	// Size the frame to what is actually inside it. The old `entries.height + 50` guess did not
	// account for the frame/title chrome or the close button, so the button was drawn over the
	// last row and the final score fell below the panel's own edge - measured live, three runs
	// needed 97px of content in the 74px the guess produced. `Window` does not expose its chrome
	// height, so derive it from a window of known size and then `resize`.
	const window = new Window({ width, height: 100, title, anchor: 'center', blocker: true });
	window.content.addChild(total, entries);
	entries.y = total.height + 5;
	const close = new Button({ width: window.contentWidth, height: 18, text: t('port.window.close'), onClick: () => window.close() });
	const chrome = window.height - window.contentHeight;
	window.resize(width, Math.min(400, chrome + total.height + 5 + entries.height + 8 + close.height));
	close.position.set(0, window.contentHeight - close.height);
	window.content.addChild(close);
	windows.push(window);
}

/** BadgesGrid presentation, limited to the badge set implemented by this port. */
export function showBadgesWindow(windows: WindowStack): void {
	const badges = loadBadges();
	const width = 156;
	const rows = Math.ceil(BADGE_DEFS.length / 5);
	const window = new Window({ width, height: rows * 24 + 75, title: t('port.window.badges.title'), anchor: 'center', blocker: true });
	const description = new Label({ size: 6, wrapWidth: window.contentWidth, align: 'center' });
	description.position.set(0, rows * 24 + 2);
	window.content.addChild(description);
	BADGE_DEFS.forEach((def, i) => {
		const index = BADGE_ICON[def.id] ?? 0;
		const columns = Math.floor(runState.sprites.uiBadges.width / 16);
		const icon = new Sprite(new Texture({ source: runState.sprites.uiBadges.source, frame: new Rectangle(index % columns * 16, Math.floor(index / columns) * 16, 16, 16) }));
		icon.position.set(10 + i % 5 * 26, 2 + Math.floor(i / 5) * 24);
		icon.tint = badges.unlocked(def.id) ? 0xffffff : 0x555555;
		icon.eventMode = 'static'; icon.cursor = 'pointer';
		const describe = () => description.setText(`${t(badgeDescriptionKey(def.id))}${badges.unlocked(def.id) ? '' : ` — ${t('port.window.badges.locked')}`}`);
		icon.on('pointerover', describe); icon.on('pointertap', describe);
		window.content.addChild(icon);
	});
	const close = new Button({ width: window.contentWidth, height: 18, text: t('port.window.close'), onClick: () => window.close() });
	close.position.set(0, window.contentHeight - 18); window.content.addChild(close);
	windows.push(window);
}
