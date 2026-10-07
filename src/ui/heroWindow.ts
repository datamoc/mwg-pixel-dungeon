import { Container, Rectangle, Sprite, Texture } from 'mwg/two-d/pixi-interop';
import { Window } from 'mwg';
import type { DungeonScene } from '../scenes/dungeonScene';
import { CLASSES } from '../classes';
import { capitalize, t, titleCase } from '../i18n';
import { runState } from '../runState';
import { SPD_LEVEL_CURVE } from '../scenes/dungeon/shared';
import { scoreStateFor } from '../rankings';
import { talentDescKey, talentTitleKey } from '../talents';
import { createHeroInfoWindow } from './heroInfoWindow';
import { showChoiceWindow } from './portWindows';
import { SpdButton } from './spdButton';
import { SpdLabel as Label } from './spdLabel';
import { createTalentInfoWindow, talentIconSprite, talentTierPane } from './talentPane';
import { titleIcon } from './titleIcons';
import { BUFF_ICON, BUFF_COLUMNS_LARGE, BUFF_SIZE_LARGE } from './statusPane';
import { WINDOW_TITLE_COLOR } from './titledInfoWindow';

/**
 * `windows/WndHero.java` (tag `v3.3.8`): a `WndTabbed` of three `IconTab`s - Stats, Talents, Buffs - 120x120 in Java.
 * The Stats tab is the hero avatar and `Level N Class` title with the info button (`WndHeroInfo`), then Strength (with the
 * `+ bonus` / `- penalty` against the base), Health (`HP+shield/HT`), Experience (`exp/maxExp`), Gold Collected, Maximum Depth
 * and the seed, as label/value rows (`GAP` 6, values at 55% of the width). The Buffs tab lists every hero buff that has an
 * icon, the large icon beside its title-cased name, a tap opening that buff's `WndInfoBuff`. `lastIdx` keeps the tab across opens.
 *
 * Simplified (`PORT_COVERAGE.md`): the Talents tab is the upgrading `TalentsPane` (tier panes, stars, tiles, shuffle; a tile opens the
 * info window with its upgrade button) embedded upgrading, like Java's `Mode.UPGRADE`; the tabs are text-free icon buttons on the window's first row rather than `WndTabbed` tabs hanging below the frame;
 * the daily/custom-seed rows are absent (the port has neither); two port rows (Accuracy, Evasion) stay after the seed.
 */
const WIDTH = 150;
const HEIGHT = 124;
const GAP = 6;
let lastIdx = 0;

function cut(texture: Texture, x: number, y: number, w: number, h: number): Texture {
	return new Texture({ source: texture.source, frame: new Rectangle(x, y, w, h) });
}

function statsTab(scene: DungeonScene, openWindow: (window: Window) => void): Container {
	const tab = new Container();
	//`HeroSprite.avatar(class, tier)`: the 12x15 tier-row cell of the worn armor on the hero's class sheet.
	const avatar = new Sprite(cut(runState.sprites[scene.heroClass], 1, Math.max(0, Math.min(6, scene.armorTier ?? 1)) * 15, 12, 15));
	tab.addChild(avatar);
	const className = capitalize(t(CLASSES[scene.heroClass].nameKey));
	const title = new Label({
		text: t('windows.wndhero$statstab.title', { '0': scene.progression.level, '1': className }).toUpperCase(),
		size: 9, color: WINDOW_TITLE_COLOR, wrapWidth: WIDTH - 16 - 14 - 2,
	});
	title.position.set(14 + 2, Math.max(0, (avatar.height - title.height) / 2));
	tab.addChild(title);
	const info = new SpdButton({ width: 16, height: 16, icon: titleIcon(runState.sprites.uiIcons, 'info', 1), onClick: () => openWindow(createHeroInfoWindow(scene.heroClass, openWindow)) });
	info.position.set(WIDTH - 16, 0);
	tab.addChild(info);

	let pos = Math.max(avatar.height, title.height) + 2 * GAP;
	const slot = (label: string, value: string): void => {
		const key = new Label({ text: label, size: 7 });
		key.position.set(0, pos);
		const amount = new Label({ text: value, size: 7, color: WINDOW_TITLE_COLOR });
		amount.position.set(Math.round(WIDTH * 0.55), pos);
		tab.addChild(key, amount);
		pos += GAP + Math.max(key.height, amount.height);
	};
	const base = scene.heroStr;
	//`hero.STR() - hero.STR`: the port keeps one effective strength (`heroStr`), so the bonus row never shows.
	slot(t('windows.wndhero$statstab.str'), String(base));
	const shield = scene.heroShieldPoolTotal();
	slot(t('windows.wndhero$statstab.health'), shield > 0
		? `${Math.max(0, scene.hero.hp)}+${shield}/${scene.hero.maxHp}` : `${Math.max(0, scene.hero.hp)}/${scene.hero.maxHp}`);
	//`hero.exp / hero.maxExp()` is progress within the level; mwg's Progression keeps a running total.
	const level = scene.progression.level;
	slot(t('windows.wndhero$statstab.exp'),
		`${scene.progression.experience - SPD_LEVEL_CURVE.experienceFor(level)}/${SPD_LEVEL_CURVE.experienceFor(level + 1) - SPD_LEVEL_CURVE.experienceFor(level)}`);
	pos += GAP;
	slot(t('windows.wndhero$statstab.gold'), String(scoreStateFor(scene).goldCollected));
	slot(t('windows.wndhero$statstab.depth'), String(Math.max(scene.deepestDepth, scene.depth)));
	slot(t('windows.wndhero$statstab.dungeon_seed'), scene.runSeedLabel);
	pos += GAP;
	slot(t('port.ui.accuracy'), String(scene.hero.accuracy));
	slot(t('port.ui.evasion'), String(scene.hero.evasion));
	return tab;
}

function talentsTab(scene: DungeonScene, openWindow: (window: Window) => void, rebuild: () => void): Container {
	const tab = new Container();
	let top = 0;
	//`TalentsPane(Mode.UPGRADE)`: the same upgrading pane as the port's spend window, embedded; a spent point or a shuffle rebuilds the tab.
	for (const { tier, defs } of scene.unlockedTalentTiers()) {
		const { pane, height } = talentTierPane({
			tier, width: WIDTH, open: scene.talentPoints[tier - 1] ?? 0,
			spent: defs.reduce((sum, def) => sum + scene.talentRank(def.id), 0),
			tiles: defs.map((def) => ({ id: def.id, title: t(talentTitleKey(def.id)), rank: scene.talentRank(def.id), max: def.maxRank })),
			onSelect: (id) => {
				const def = defs.find((candidate) => candidate.id === id);
				if (!def) return;
				const rank = scene.talentRank(id);
				const canUpgrade = rank < def.maxRank && (scene.talentPoints[tier - 1] ?? 0) > 0;
				openWindow(createTalentInfoWindow({
					id, title: t(talentTitleKey(id)), rank, description: t(talentDescKey(id)),
					onUpgrade: canUpgrade ? () => { if (scene.spendTalentPoint(def, tier)) { scene.qualifiedForRandomVictory = false; rebuild(); } } : undefined,
				}));
			},
			qualified: () => scene.qualifiedForRandomVictory && scene.progression.level >= 3,
			onShuffle: () => showChoiceWindow(scene.gameWindows, t('ui.talentspane.random_title'), t('ui.talentspane.random_sure'), [
				{ label: t('ui.talentspane.random_yes'), onPick: () => { scene.shuffleTalentTier(tier, defs, false, false); rebuild(); } },
				{ label: t('ui.talentspane.random_one'), onPick: () => { scene.shuffleTalentTier(tier, defs, true, false); rebuild(); } },
				{ label: t('ui.talentspane.random_no'), onPick: () => {} },
			]),
		});
		pane.position.set(0, top);
		tab.addChild(pane);
		top += height + 8;
	}
	return tab;
}

function buffsTab(scene: DungeonScene, openWindow: (window: Window) => void): Container {
	const tab = new Container();
	let pos = 0;
	for (const { id } of scene.heroBuffEntries()) {
		const index = BUFF_ICON[id];
		const info = scene.heroBuffInfo(id);
		if (index === undefined || !info) continue;
		const row = new Container();
		const icon = new Sprite(cut(runState.sprites.uiLargeBuffs, (index % BUFF_COLUMNS_LARGE) * BUFF_SIZE_LARGE, Math.floor(index / BUFF_COLUMNS_LARGE) * BUFF_SIZE_LARGE, BUFF_SIZE_LARGE, BUFF_SIZE_LARGE));
		const name = new Label({ text: titleCase(info.name), size: 8, wrapWidth: WIDTH - BUFF_SIZE_LARGE - 2 });
		name.position.set(BUFF_SIZE_LARGE + 2, (BUFF_SIZE_LARGE - name.height) / 2);
		row.addChild(icon, name);
		row.position.set(0, pos);
		row.hitArea = new Rectangle(0, 0, WIDTH, BUFF_SIZE_LARGE);
		row.eventMode = 'static';
		row.cursor = 'pointer';
		//`BuffSlot.onClick` -> `GameScene.show(new WndInfoBuff(buff))`.
		row.on('pointertap', () => scene.showBuffInfo(id));
		tab.addChild(row);
		pos += 2 + BUFF_SIZE_LARGE;
	}
	return tab;
}

export function showHeroWindow(scene: DungeonScene): void {
	const window = new Window({ width: WIDTH + 12, height: HEIGHT, anchor: 'center', blocker: true });
	const openWindow = (child: Window): void => {
		child.place(scene.windowViewport().width, scene.windowViewport().height);
		scene.gameWindows.push(child);
	};
	const bar = new Container();
	const icons: Container[] = [
		titleIcon(runState.sprites.uiIcons, 'rankings', 1),
		talentIconSprite('heroic_energy') ?? titleIcon(runState.sprites.uiIcons, 'badges', 1),
		new Sprite(cut(runState.sprites.uiLargeBuffs, 0, 0, BUFF_SIZE_LARGE, BUFF_SIZE_LARGE)),
	];
	const body = new Container();
	body.position.set(0, 24);
	const builders = [
		() => statsTab(scene, openWindow),
		() => talentsTab(scene, openWindow, () => select(lastIdx)),
		() => buffsTab(scene, openWindow),
	];
	const buttons = icons.map((icon, index) => {
		const button = new SpdButton({ width: (WIDTH - 4) / 3, height: 20, icon: icon as Sprite, onClick: () => select(index) });
		button.position.set(index * ((WIDTH - 4) / 3 + 2), 0);
		bar.addChild(button);
		return button;
	});
	const select = (index: number): void => {
		lastIdx = index;
		body.removeChildren().forEach((child) => child.destroy({ children: true }));
		body.addChild(builders[index]!());
		buttons.forEach((button, i) => { button.alpha = i === index ? 1 : 0.6; });
	};
	window.content.addChild(bar, body);
	//The frame fits the tallest tab (Java's fixed 120x120 holds a scroll pane for the overflow).
	const bodyHeight = Math.max(HEIGHT - 24, ...builders.map((build) => { const tab = build(); const h = tab.getLocalBounds().maxY; tab.destroy({ children: true }); return Math.ceil(h) + 4; }));
	select(lastIdx);
	//`Window`'s height is outer: grow the frame by its own inset around the content.
	window.resize(WIDTH + 12, 24 + bodyHeight + (HEIGHT - window.contentHeight));
	openWindow(window);
}
