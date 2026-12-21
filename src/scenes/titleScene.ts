import { SpdLabel as Label } from '../ui/spdLabel';
import { Container, Graphics, Rectangle, Sprite, Texture } from 'mwg/two-d/pixi-interop';
import { Game, Scene2D, Input, WindowStack } from 'mwg';
import { t } from '../i18n/index';
import { titleIcon, type TitleIconName } from '../ui/titleIcons';
import { TitleBackground } from '../ui/titleBackground';
import { TitleFlame } from '../ui/titleFlame';
import { runState, APP_VERSION } from '../runState';
import { ClassSelectScene } from './classSelectScene';
import {
	showBadgesWindow,
	showInfoWindow,
	showRankingsWindow,
	showSettingsWindow,
} from '../ui/portWindows';

import { SpdButton as Button, menuScale } from '../ui/spdButton';

// -------------------------------------------------------------------- title

export class TitleScene extends Scene2D {
	private background!: TitleBackground;
	private signs!: Sprite;
	private signTime = 0;
	private readonly torches: TitleFlame[] = [];
	private readonly windows = new WindowStack();

	override create(): void {
		//v3.3.8's `TitleBackground.java` parallax, real `splashes/title/*.png` art
		this.background = new TitleBackground({
			archs: runState.sprites.titleArchs,
			backClusters: runState.sprites.titleBackClusters,
			midMixed: runState.sprites.titleMidMixed,
			frontSmall: runState.sprites.titleFrontSmall,
		});
		this.stage.addChild(this.background);
		
		// Play title music
		runState.audio.startTitle();

		//BannerSprites.PIXEL_DUNGEON and PIXEL_DUNGEON_SIGNS: real Java's own
		//interfaces/banners.png regions are 132x90/124x90, but this port's asset is a
		//custom "MWG Pixel Dungeon" redraw (see `banners old.png` for the original SPD
		//art it replaced), not byte-for-byte SPD art - three stacked lines instead of
		//"SHATTERED"/"PIXEL DUNGEON"'s two, so it needs 108px of height, not 90, or the
		//real Java frame rect clips the bottom of "Dungeon" against the next sprite
		//(BossSlain) below it in the sheet. Found live via browser screenshot.
		const title = new Sprite(new Texture({
			source: runState.sprites.banners.source,
			frame: new Rectangle(0, 0, 132, 108),
		}));
		const signs = new Sprite(new Texture({
			source: runState.sprites.banners.source,
			frame: new Rectangle(132, 0, 124, 108),
		}));
		this.stage.addChild(title);

		//`TitleScene.placeTorch` x2, flanking the title art like the real Java scene
		const torchLeft = new TitleFlame(runState.sprites.effectFireball, 0, 0);
		const torchRight = new TitleFlame(runState.sprites.effectFireball, 0, 0);
		this.torches.push(torchLeft, torchRight);
		this.stage.addChild(torchLeft, torchRight);

		this.stage.addChild(signs);
		signs.blendMode = 'add';
		this.signs = signs;

		const menuButtons: Button[] = [];
		const makeButton = (text: string, onClick?: () => void, iconName?: TitleIconName): Button => {
			const button = new Button({
				width: 1,
				height: 1,
				text,
				icon: iconName ? titleIcon(runState.sprites.uiIcons, iconName, 1) : undefined,
				onClick,
			});
			menuButtons.push(button);
			this.stage.addChild(button);
			return button;
		};
		//the windows themselves live in `ui/portWindows.ts`, so the in-game menu can open the same
		//ones (Java shares `WndSettings`/`WndChallenges`/`WndRankings` between scenes the same way)
		const info = (title: string, body: string) => showInfoWindow(this.windows, title, body);
		makeButton(t('scenes.titlescene.enter'), () => this.begin(), 'enter');
		makeButton(t('scenes.titlescene.support'), () => info(t('port.window.support.title'), t('port.window.support.body')), 'gold');
		makeButton(t('scenes.titlescene.rankings'), () => showRankingsWindow(this.windows), 'rankings');
		//`TitleScene.btnJournal` opens `JournalScene` (whose Badges tab is where Java keeps them); this port's
		//journal button opens its badges window, labelled and iconed like Java's. Order is Java's: Rankings, Journal, News.
		makeButton(t('scenes.titlescene.journal'), () => showBadgesWindow(this.windows), 'journal');
		makeButton(t('scenes.titlescene.news'), () => info(t('port.window.news.title'), t('port.window.news.body')), 'news');
		//a language change rebuilds the interface, and this scene is where it is rebuilt from
		makeButton(t('scenes.titlescene.settings'), () => showSettingsWindow(this.windows, () => Game.current.switchScene(TitleScene)), 'prefs');
		makeButton(
			t('scenes.titlescene.changes'),
			() => info(t('port.window.changes.title'), t('port.window.changes.body', { version: APP_VERSION })),
			'changes'
		);
		makeButton(t('scenes.titlescene.about'), () => info(t('port.window.about.title'), t('port.window.about.body', { version: APP_VERSION })), 'shpx');
		const version = new Label({ text: `v${APP_VERSION}`, size: 8, color: 0x888888 });
		this.stage.addChild(version);
		//Port-original keyboard-navigation accessibility work (ROADMAP.md section 8) - Java SPD
		//has no such system, so there is no source behavior to match, only this port's own
		//model: a single focused button, moved by the existing movement actions and activated
		//by `confirm`, with a visible ring so the focus is never invisible to a non-pointer
		//player. Drawn above every button (added to the stage after them, swept into `menu`
		//below in the same order) so it never disappears behind one.
		const focusRing = new Graphics();
		focusRing.eventMode = 'none';
		this.stage.addChild(focusRing);
		const menu = new Container();
		for (const child of [...this.stage.children]) menu.addChild(child);
		this.stage.addChild(menu);
		this.stage.addChild(this.windows);
		//The visual grid both layouts below lay buttons into: a top row of two half-width
		//buttons, then two rows of three thirds - identical grouping in landscape and portrait,
		//only the geometry differs. `moveFocus` walks this grid by row/column rather than
		//needing a generic nearest-neighbour search.
		const focusRows: readonly (readonly number[])[] = [[0, 1], [2, 3, 4], [5, 6, 7]];
		let focusedIndex = 0;
		const buttonBounds: { x: number; y: number; w: number; h: number }[] = menuButtons.map(() => ({ x: 0, y: 0, w: 0, h: 0 }));
		const drawFocusRing = () => {
			const b = buttonBounds[focusedIndex];
			focusRing.clear().rect(b.x - 2, b.y - 2, b.w + 4, b.h + 4).stroke({ width: 2, color: 0xffffff, alpha: 0.9 });
		};
		const moveFocus = (dRow: number, dCol: number): void => {
			const row = focusRows.findIndex((r) => r.includes(focusedIndex));
			const col = row >= 0 ? focusRows[row].indexOf(focusedIndex) : 0;
			const nextRow = Math.max(0, Math.min(focusRows.length - 1, row + dRow));
			const nextCols = focusRows[nextRow];
			const nextCol = Math.max(0, Math.min(nextCols.length - 1, col + dCol));
			focusedIndex = nextCols[nextCol];
			drawFocusRing();
		};

		this.layout = () => {
			const { width, height } = Game.current;
			const scale = menuScale(width, height);
			menu.scale.set(scale);
			const w = width / scale, h = height / scale;
			this.background.resize(w, h);
			const topRegion = Math.max(84, h * 0.45);
			//The redrawn "MWG Pixel Dungeon" art's own bbox (all 3 lines) is centred in
			//the 132px frame (x~7..124, centre 65.5, matching the frame's own 66) - but
			//the "Pixel" line the torches sit level with is narrower and shifted left
			//(x~8..110, centre 59). Flanking the torches on the frame centre (66, the
			//original 22/110 offsets) put them symmetric on the frame but visibly off
			//from the "Pixel" glyphs beside them; flanking them on the glyph centre (59)
			//fixed that but then threw the whole title+torches *group* off true screen
			//centre by 66-59=7px. GROUP_X_OFFSET shifts the whole group right by that
			//7px so the torch/glyph-centred layout also lands on screen centre - found
			//live via browser screenshot, both alignments confirmed together.
			const GROUP_X_OFFSET = 7;
			title.position.set(Math.round((w - 132) / 2) + GROUP_X_OFFSET, Math.round(2 + (topRegion - 108) / 2));
			signs.position.set(title.x + 4, title.y);
			torchLeft.position.set(title.x + 15, title.y + 46);
			torchRight.position.set(title.x + 103, title.y + 46);
			const landscape = w > h;
			const gap = Math.max(2, Math.floor(Math.floor((h - topRegion - (landscape ? 3 : 4) * 20) / 3) / (landscape ? 3 : 5)));
			const rect = (i: number, x: number, y: number, bw: number) => {
				const rx = Math.round(x), ry = Math.round(y);
				menuButtons[i].position.set(rx, ry);
				menuButtons[i].resize(bw, 20);
				buttonBounds[i] = { x: rx, y: ry, w: bw, h: 20 };
			};
			const y = topRegion + gap;
			if (landscape) {
				const x = title.x - 50, bw = 115, small = bw * 0.67 - 1;
				rect(0, x, y, bw); rect(1, x + bw + 2, y, bw);
				[2, 3, 4].forEach((i, col) => rect(i, x + col * (small + 2), y + 20 + gap, small));
				[5, 6, 7].forEach((i, col) => rect(i, x + col * (small + 2), y + 40 + 2 * gap, small));
			} else {
				//centred on the screen, not on `title.x`: that carries `GROUP_X_OFFSET` (a logo-art alignment), which pushed the
				//132px button block 7px right - off the edge of any screen narrower than 139 (a 412px phone at 3x is 137 wide)
				const bx = title.x - GROUP_X_OFFSET;
				rect(0, bx, y, 132); rect(1, bx, y + 20 + gap, 132);
				[[2, 5], [3, 6], [4, 7]].forEach((row, r) => row.forEach((i, c) => rect(i, bx + c * 67, y + (r + 2) * (20 + gap), 65)));
			}
			version.position.set(w - version.width - 4, h - version.height - 2);
			this.windows.scale.set(scale);
			this.windows.setViewport(w, h);
			drawFocusRing();
		};
		this.layout();

		this.onAction = (action) => {
			//The windows are asked first (MWG 0.8.0's public `WindowStack.handleAction`, item 325),
			//so an open window consumes its keys before the scene ever sees them - this handler
			//can no longer starve a window by returning `true` early, whatever it returns.
			//Keyboard navigation likewise only moves this scene's own focus while no window is
			//open, so a window's own tab/list handling (if it has any) is never fought over the
			//same arrow keys.
			if (this.windows.isEmpty) {
				if (action === 'up') { moveFocus(-1, 0); return; }
				if (action === 'down') { moveFocus(1, 0); return; }
				if (action === 'left') { moveFocus(0, -1); return; }
				if (action === 'right') { moveFocus(0, 1); return; }
			}
			//`Input.onAction` is a stack-mode `Signal`, so listeners added later are offered the
			//action *first* (`Signal`'s constructor doc: "new listeners are added at the front ...
			//so the most recently opened window is offered the event first") - this scene listener
			//runs before `WindowStack`'s own, which is why the chain goes through the stack
			//explicitly rather than relying on registration order. 'confirm' has no window-side
			//handler, so it is guarded here instead, or Enter would begin a run out from under
			//an open Support/Rankings/Badges/etc. window rather than dismissing it. Activates
			//whichever button keyboard focus is currently on, not always "Enter the Dungeon" -
			//a pointer user's click already goes straight to the button they clicked.
			if (!this.windows.handleAction(action) && action === 'confirm' && this.windows.isEmpty) menuButtons[focusedIndex].onClick.dispatch();
		};
		Input.onAction.add(this.onAction);
		this.onDestroy.add(() => Input.onAction.remove(this.onAction));
		//`TitleScene.create()` starts THEME_1/THEME_2 immediately in Java; a browser only
		//allows audio inside a player gesture, so the port rides the first gesture made on
		//this screen instead. It used to ride `begin()`'s click - the click that leaves for
		//class select - which left the menu itself silent, the opposite of the Java behavior
		//this mirrors (user-reported 2026-10-08). `begin()` keeps its own `startTitle()` for
		//any programmatic entry that somehow reached it without a gesture; `playMusicTracks`
		//no-ops on the same track key, so the double call is harmless.
		const startTitleMusic = () => {
			runState.audio.startTitle();
			window.removeEventListener('pointerdown', startTitleMusic);
			window.removeEventListener('keydown', startTitleMusic);
		};
		window.addEventListener('pointerdown', startTitleMusic);
		window.addEventListener('keydown', startTitleMusic);
		this.onDestroy.add(() => {
			window.removeEventListener('pointerdown', startTitleMusic);
			window.removeEventListener('keydown', startTitleMusic);
		});
	}

	private layout: () => void = () => {};
	private onAction: (action: string) => void = () => {};

	private begin(): void {
		runState.audio.startTitle();
		Game.current.switchScene(ClassSelectScene);
	}

	override update(dt: number): void {
		this.background.update(dt);
		this.signTime += dt;
		if (this.signTime >= 1.5 * Math.PI) this.signTime = 0;
		this.signs.alpha = Math.max(0, Math.sin(this.signTime));
		for (const torch of this.torches) torch.update(dt);
		this.windows.update(dt);
		runState.audio.update(dt);
	}

	override resize(_w: number, _h: number): void {
		this.layout();
	}
}
