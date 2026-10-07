import { Container, Graphics, Rectangle, Sprite, Texture } from 'mwg/two-d/pixi-interop';
import { Bar, Label, NinePatch } from 'mwg';
import { SPD_TITLE_COLOR } from './spdTheme';
import { buffIconFade, buffIconText, buffIconTextColor } from './buffOverlays';
import type { BuffId } from '../simulation/buffs';
import { sealIconFade, sealIconText, sealIconTint, type SealIconState } from '../simulation/sealShield';

/**
 * The hero's status pane, ported from `ui/StatusPane.java` (small layout live, `large`
 * interface-size variant live as a scaled branch below).
 *
 * This replaces a single ~300-character `Label` that concatenated place, seed, HP, four
 * stats, gold, waterskin, hunger, a comma-joined list of buff keys, wand charges, ammo, the
 * whole bag and a keybind cheat-sheet onto one line. HP as a bar is legible mid-combat in a
 * way `HP 17/24` buried in that line is not, and buff *icons* say what is affecting you
 * where `[burning,cripple]` needed reading.
 *
 * Real geometry, from `StatusPane`'s small branch:
 *  - frame: `NinePatch(status_pane.png, 0, 0, 128, 36, 85, 0, 45, 0)` - a horizontal-only
 *    patch, hence the left/right-only border here.
 *  - HP fill: `Image(asset, 0, 36, 50, 4)`; shielded HP and raw shielding both
 *    `Image(asset, 0, 40, 50, 4)`; EXP fill `Image(asset, 0, 44, 16, 1)`.
 *  - fill maths (`StatusPane.update()`): `hp.scale.x = max(0, (health-shield)/max)` and
 *    `exp.scale.x = (width/exp.width) * hero.exp / hero.maxExp()`.
 *  - avatar: `HeroSprite.avatar(class, tier)` - the 12x15 tier row matching the worn armor
 *    (`HeroSprite.updateArmor()`'s tier rows), centred at (15,16).
 *  - `large` variant (`SPDSettings.interfaceSize() > 0`, Java's exact cuts, ported 2026-09-28):
 *    frame `NinePatch(asset, 0, 64, 41, 39, 33, 0, 4, 0)` sized 160x39; HP strip
 *    `Image(asset, 0, 103, 128, 9)` at (30,19), shielded/raw `(0, 112, 128, 9)`; EXP strip
 *    `Image(asset, 0, 121, 128, 7)` at (30,30); centred `hp/max` and `exp/max` readouts on the strips
 *    at 0.6 alpha; the level as `lv. N` under the portrait; buffs at (31,0) on the real
 *    `BUFFS_LARGE` 16x16 sheet. No place label (Java has none; the depth lives in the menu pane).
 *
 * Simplifications, all deliberate and listed in PORT_COVERAGE.md: shielding is represented
 * numerically in the HP bar/stats rather than with Java's separate gold strip, and no
 * `CircleArc` turn counter (the busy pip below is a text stand-in). `BuffIndicator`'s own
 * click-to-`WndInfoBuff` is ported (`onBuffClick`, resolved through `ui/buffInfo.ts`) rather
 * than left decorative.
 */

/** `BuffIndicator`'s own icon indices, into `buffs.png`'s 7x7 grid */
export const BUFF_ICON: Record<string, number> = {
	//BuffIndicator.MIND_VISION = 0 - Monk's Focus uses this icon (tinted green in Java)
	focus: 0,
	mindvision: 0,
	hungry: 5,
	starving: 6,
	//FIRE = 2
	burning: 2,
	//BLEEDING = 26 (`Bleeding.java`, tag `v3.3.8`)
	bleeding: 26,
	//POISON = 3
	poison: 3,
	//FROST = 15; BLINDNESS = 16 (`BuffIndicator.java`, tag `v3.3.8`)
	frost: 15,
	blindness: 16,
	//DROWSY = 29; MAGIC_SLEEP = 30; AMOK = 9; TERROR = 10 (`BuffIndicator.java`)
	drowsy: 29,
	magicalSleep: 30,
	amok: 9,
	terror: 10,
	dread: 10, //`Dread.icon()` is TERROR (tinted red in Java)
	//OOZE = 8
	ooze: 8,
	//PARALYSIS = 4; ROOTS = 11; INVISIBLE = 12; LEVITATION = 1
	paralysis: 4,
	roots: 11,
	invisibility: 12,
	levitation: 1,
	//ElixirOfFeatherFall.FeatherBuff uses BuffIndicator.LEVITATION = 1.
	featherFall: 1,
	//SHADOWS = 13, the Cloak of Shadows buff
	cloak: 13,
	//WEAKNESS = 14
	weakness: 14,
	//StoneOfAggression.Aggression uses TARGETED = 54; WaywardBuff reuses WEAKNESS = 14.
	aggression: 54,
	wayward: 14,
	//FURY = 18
	fury: 18,
	//HEART = 21 (`Charm.java`)
	charm: 21,
	//CRIPPLE = 23
	cripple: 23,
	//BLESS = 37
	bless: 37,
	//BERSERK = 40
	berserk: 40,
	//MOMENTUM = 51 (`BuffIndicator.java`, tag `v3.3.8`)
	momentum: 51,
	//SEAL_SHIELD = 84 (`BuffIndicator.java`, tag `v3.3.8`): `BrokenSeal.WarriorShield.icon()`, drawn from the seal state, not a buff-map entry.
	sealShield: 84,
	//RECHARGING = 34; HASTE = 41 (`BuffIndicator.java`, tag `v3.3.8`)
	recharging: 34,
	//`BuffIndicator.WAND` (`ScrollEmpower.java`, tag `v3.3.8`).
	scrollEmpower: 72,
	//`ArtifactRecharge.icon()` reuses RECHARGING and hardlights it green (`ArtifactRecharge.java`).
	artifactRecharge: 34,
	haste: 41,
	//`Stamina.icon()` is HASTE (tinted green in Java); `MagicalSight.icon()` is MIND_VISION.
	stamina: 41,
	//`BuffIndicator.FORESIGHT` = 32; `MagicImmune.icon()` is COMBO (`MagicImmune.java:73`).
	foresight: 32,
	magicImmune: 17,
	challengeArena: 20, //`ChallengeArena.icon()` is ARMOR (tinted red in Java)
	magicalSight: 0,
	//VULNERABLE = 46
	vulnerable: 46,
	//CORRUPT = 36 (`Doom.java`'s icon, tag `v3.3.8`)
	doom: 36,
	//HEX = 47
	hex: 47,
	//DEGRADE = 48
	degrade: 48,
	//IMBUE = 55; IMMUNITY = 25 (`BuffIndicator.java`, tag `v3.3.8`)
	frostImbue: 55,
	fireImbue: 55,
	toxicImbue: 55,
	blobImmunity: 25,
	//WELL_FED = 43 (`BuffIndicator.java`, tag `v3.3.8`)
	wellFed: 43,
	//DAZE = 70
	daze: 70,
	//MONK_ENERGY = 68
	monkEnergy: 68,
	//COMBO = 17
	combo: 17,
	//VERTIGO = 33
	vertigo: 33,
	//LIGHT = 22
	light: 22,
	//ANKH = 52, the blessed ankh's revive shield
	invulnerability: 52,
	//ARMOR = 20, the PrismaticGuard shield-that-isn't (it hatches, it absorbs nothing)
	prismaticGuard: 20,
	//HOLY_WEAPON = 73, HOLY_ARMOR = 74, ILLUMINATED = 81 (`BuffIndicator.java`, tag
	//`v3.3.8`). These cells are blank in the old-checkout sheets, so `ui_buffs.png`
	//and `ui_large_buffs.png` are the v3.3.8 sheets byte-for-byte (every previously-used
	//cell verified pixel-identical first - see `src/images.ts`).
	holyWeapon: 73,
	holyWard: 74,
	illuminated: 81,
	//SPELL_FOOD = 75, LIGHT_SHIELD = 76 (`BuffIndicator.java`, tag `v3.3.8`) -
	//the same post-checkout sheet cells as the holy trio above.
	satiatedSpells: 75,
	shieldOfLight: 76,
	//HOLY_SIGHT = 77 (`BuffIndicator.java`, tag `v3.3.8`) - same post-checkout row.
	divineSense: 77,
	//`PowerOfMany.PowerBuff` uses `BuffIndicator.MANY_POWER = 83`.
	powerOfMany: 83,
	//`LifeLink.icon()` = HERB_HEALING (19), `LifeLinkSpellBuff.icon()` = HOLY_ARMOR (74) (`BuffIndicator.java`, tag `v3.3.8`).
	lifeLink: 19,
	lifeLinkSpellBuff: 74,
	//`StasisBuff.icon()` = MANY_POWER (83), the same cell as `PowerOfMany.PowerBuff` (`BuffIndicator.java`, tag `v3.3.8`).
	stasisBuff: 83,
	//LOCKED_FLOOR = 35 - `LockedFloor.icon()`; shown from the scene's lock state, not `hero.buffs`.
	lockedFloor: 35,
	//GLYPH_RECALL = 78 (same file) - the recall tracker's icon. The sunray markers
	//have no `icon()` override in Java (`NONE`), so they stay unmapped and unshown.
	recallUsed: 78,
	//IMMUNITY = 25 (`BuffIndicator.java`, tag `v3.3.8`) - `PotionOfCleansing.Cleanse`'s
	//own icon, which the Cleric's `Cleanse` spell prolongs (same post-checkout sheet).
	cleanseImmunity: 25,
	//Talent.RejuvenatingStepsCooldown reuses BuffIndicator.TIME (7), tag `v3.3.8`.
	rejuvenatingStepsCooldown: 7,
	//WAND = 72 (`BuffIndicator.java`, tag `v3.3.8`) - `ShardOfOblivion.WandUseTracker`'s own icon, hardlit blue by `tintIcon` below.
	wandUseTracker: 72,
	//THROWN_WEP = 85 (same file and tag) - `ShardOfOblivion.ThrownUseTracker`'s own icon, hardlit blue the same way.
	thrownUseTracker: 85,
	//MARK = 27 (`BuffIndicator.java`, tag `v3.3.8`) - `SnipersMark.icon()`; shown from the scene's mark state, not a `hero.buffs` entry.
	snipersMark: 27,
};

/** buffs.png is 128x64 of 7x7 cells, so TextureFilm walks 18 to a row */
export const BUFF_SIZE_SMALL = 7;
export const BUFF_COLUMNS_SMALL = 18;
/** large_buffs.png is 256x128 of 16x16 cells, so TextureFilm walks 16 to a row */
export const BUFF_SIZE_LARGE = 16;
export const BUFF_COLUMNS_LARGE = 16;

const SCALE = 2;
const PANE_WIDTH = 128;
const BAR_WIDTH = 50;

export interface StatusPaneState {
	place: string;
	seed: string;
	level: number;
	hp: number;
	maxHp: number;
	shield?: number;
	exp: number;
	maxExp: number;
	accuracy: number;
	evasion: number;
	strength: number;
	gold: number;
	waterskin: number;
	waterskinMax: number;
	hunger: 'none' | 'hungry' | 'starving';
	/** The hero's live buffs with their remaining turns (`hero.buffs` entries) - the
	 * turns feed `BuffButton`'s large-mode text and fade overlays (see `layoutBuffs`). */
	buffs: { id: BuffId | 'hungry' | 'starving'; turns: number | undefined }[];
	/** Java `Berserk.iconFadePercent()`/`iconTextDisplay()` are state-dependent rather than a timer. */
	berserk?: { mode: 'normal' | 'berserk' | 'recovering'; power: number; maxPower: number; shield: number; maxShield: number; levelRecovery: number; turnRecovery: number; deathlessFuryRank: number };
	/** Java `Momentum.tintIcon()`/`iconTextDisplay()`/`iconFadePercent()` (Momentum.java
	 * 127-161, tag `v3.3.8`) are state-dependent rather than a timer; absent while the icon
	 * is hidden. */
	momentum?: { stacks: number; freerunTurns: number; freerunCooldown: number };
	/** `BrokenSeal.WarriorShield` icon state (`simulation/sealShield.ts`); absent while `icon()` would be `NONE`. */
	sealShield?: SealIconState;
	/** `CloakOfShadows.cloakStealth` icon state (`iconTextDisplay()` = turns to the next charge cost, `iconFadePercent()` = `(4 - turns)/4`, `tintIcon()` brightness 0.6); absent while the cloak is not active. */
	cloakStealth?: { turnsToCost: number };
	staff: { current: number; max: number } | null;
	ammo: number | null;
	carriedCount: number;
	/** `HeroSprite.updateArmor()` tier row (1-5 cloth..plate) for the avatar portrait. */
	armorTier?: number;
	/** `SPDSettings.interfaceSize()`: the port's normalized 0|1 for Java's 0/1/2 - 0 small, 1 large (Java's exact cuts, see the header). */
	interfaceSize?: 0 | 1;
	/** Whether the hero is busy (an action is resolving): shows the busy pip. */
	busy?: boolean;
	/** `StatusPane.talentBlink`'s real trigger - some unlocked tier still has an unspent
	 * point - simplified to a static corner dot rather than an animated avatar-tint pulse. */
	talentPointsAvailable?: boolean;
}

export class StatusPane extends Container {
	private hpBar: Bar;
	private expBar: Bar;
	private hpFill: Graphics;
	private expFill: Graphics;
	private hpText: Label;
	private levelText: Label;
	private placeText: Label;
	private statsText: Label;
	private buffLayer = new Container();
	private buffIconsSmall: Texture;
	private buffIconsLarge: Texture;
	private lastBuffs = '';
	private avatar: Sprite;
	private avatarSheet: Texture;
	private lastAvatarTier = -1;
	private busyPip: Label;
	private talentDot: Graphics;
	private large = false;
	private readonly statusSheet: Texture;
	private smallParts: Container[] = [];
	private largeGroup = new Container();
	private largeFrame!: NinePatch;
	private largeHp!: Sprite;
	private largeShielded!: Sprite;
	private largeRaw!: Sprite;
	private largeExp!: Sprite;
	private largeHpText!: Label;
	private largeExpText!: Label;
	private largeLevel!: Label;
	private onBuffClick?: (buff: string) => void;

    constructor(statusSheet: Texture, buffs: Texture, buffsLarge: Texture, heroSheet: Texture, onBuffClick?: (buff: string) => void) {
		super();
		this.statusSheet = statusSheet;
		this.buffIconsSmall = buffs;
		this.buffIconsLarge = buffsLarge;
		this.onBuffClick = onBuffClick;

		//NinePatch(asset, 0, 0, 128, 36, 85, 0, 45, 0): stretches horizontally only
		const frameTexture = new Texture({
			source: statusSheet.source,
			frame: new Rectangle(0, 0, PANE_WIDTH, 36),
		});
		const frame = new NinePatch(frameTexture, { border: { left: 85, top: 0, right: 45, bottom: 0 } });
		frame.resize(PANE_WIDTH, 36);
		frame.scale.set(SCALE);
		this.addChild(frame);
		// HeroSprite.avatar(class, tier): the 12x15 tier-row cell matching the worn armor
		// (rows 0-6, see `update`'s own note), centred at StatusPane's (15,16).
		this.avatarSheet = heroSheet;
		this.avatar = new Sprite(new Texture({ source: heroSheet.source, frame: new Rectangle(1, 15, 12, 15) }));
		this.avatar.scale.set(SCALE);
		this.avatar.position.set(9 * SCALE, 8 * SCALE);
		this.addChild(this.avatar);
		//`StatusPane.talentBlink`: Java tints the whole avatar yellow with a cosine pulse
		//(`Math.abs(cos(talentBlink*FLASH_RATE))/2f` alpha) for 10s after a talent point becomes
		//available, and again on floor entry while any is still unspent, clearing early once the
		//WndHero talent tab is opened regardless of whether the point was spent. This port has
		//no avatar-tint layer for any state yet (`warningColors`' low-HP pulse isn't ported
		//either), so a static corner dot stands in rather than an animated tint, and it tracks
		//the real unspent-points state directly instead of Java's expiring timer - it stays lit
		//exactly while a point is actually unspent, including across saves, which is a small
		//deliberate improvement over a cosmetic clock that can go dark on an unspent point once
		//10 real-time seconds pass. See `PORT_COVERAGE.md`.
		this.talentDot = new Graphics().circle(0, 0, 2).fill({ color: 0xffee00 });
		this.talentDot.position.set(20 * SCALE, 9 * SCALE);
		this.talentDot.visible = false;
		this.addChild(this.talentDot);
		//`BusyIndicator`: Java's spinning arc while the hero acts. This port has no arc
		//primitive, so a text pip beside the level tag marks the busy state instead.
		this.busyPip = new Label({ size: 9, color: 0xffcc00 });
		this.busyPip.setText('…');
		this.busyPip.x = 22 * SCALE;
		this.busyPip.y = 26 * SCALE;
		this.busyPip.visible = false;
		this.addChild(this.busyPip);

		//HP uses the real (0,36,50,4) strip. Missing HP is black, not the shielding art.
		this.hpBar = new Bar({
			width: BAR_WIDTH,
			height: 4,
			fillTexture: new Texture({ source: statusSheet.source, frame: new Rectangle(0, 36, BAR_WIDTH, 4) }),
			background: 0x000000,
			//`HealthBar.layout()` lights a sliver of health rather than a sub-pixel nothing, and the
			//framework's `Bar` has that rule as an option rather than always, so it is asked for.
			roundUpToPixel: true,
		});
		this.hpBar.x = 30 * SCALE;
		this.hpBar.y = 3 * SCALE;
		this.hpBar.scale.set(SCALE);
		this.hpBar.visible = false;
		this.addChild(this.hpBar);
		//The framework Bar keeps the Java texture rectangles and value semantics above, but its
		//texture-filled Shape2D is not visible with this atlas source in the browser build. Keep a
		//small explicit pixel fill for the actual HUD presentation so HP cannot silently disappear.
		this.hpFill = new Graphics().rect(0, 0, BAR_WIDTH, 4).fill({ color: 0xb83a2a });
		this.hpFill.x = 30 * SCALE;
		this.hpFill.y = 3 * SCALE;
		this.hpFill.scale.set(SCALE);
		this.addChild(this.hpFill);

		//EXP: Image(asset, 0, 44, 16, 1), stretched across the pane's width
		this.expBar = new Bar({
			width: 16,
			height: 1,
			fillTexture: new Texture({ source: statusSheet.source, frame: new Rectangle(0, 44, 16, 1) }),
			background: 0x222222,
			roundUpToPixel: true,
		});
		this.expBar.x = 0;
		this.expBar.y = 0;
		this.expBar.scale.set(PANE_WIDTH / 16 * SCALE, SCALE);
		this.expBar.visible = false;
		this.addChild(this.expBar);
		this.expFill = new Graphics().rect(0, 0, PANE_WIDTH, 1).fill({ color: 0xe3b632 });
		this.expFill.x = 0;
		this.expFill.y = 0;
		this.expFill.scale.set(SCALE);
		this.addChild(this.expFill);

		//Java's `hpText` (`StatusPane.layout()`'s small branch): a half-scale pixel-font readout
		//at 0.6 alpha drawn ON the 4px bar (`x = hp.x + 1`, vertically centred on it), so the
		//numbers sit inside the bar rather than beside it. A size-12 label here stood 1.5x the
		//bar's own height and covered the fill's left end, which is exactly the "health bar
		//looks too thin" report - the bar shrinks visually next to giant text. Size 6 (≈ Java's
		//3px glyphs at 2x) restores Java's proportion; level/place text below stay at 12, which
		//already matches Java's own text-to-pane ratio.
		this.hpText = new Label({ size: 6, color: 0xffffff });
		this.hpText.alpha = 0.6;
		this.hpText.x = 31 * SCALE;
		this.hpText.y = 3 * SCALE + 1;
		this.addChild(this.hpText);

		//the level tag sits in the frame's left-hand plate, where Java draws it at ~27.5,28
		this.levelText = new Label({ size: 12, color: SPD_TITLE_COLOR, bold: true });
		this.levelText.anchor.set(0.5, 0.5);
		this.levelText.x = 27.5 * SCALE;
		this.levelText.y = 28 * SCALE;
		this.addChild(this.levelText);

		this.placeText = new Label({ size: 12, color: SPD_TITLE_COLOR });
		this.placeText.x = 32 * SCALE;
		this.placeText.y = 21 * SCALE;
		this.addChild(this.placeText);

		this.statsText = new Label({ size: 8, color: 0xcccccc });
		this.statsText.x = 0;
		this.statsText.y = 38 * SCALE;
		// Port-only diagnostic details remain available on hover; Java has WndHero.
		this.statsText.visible = false;
		this.eventMode = 'static';
		this.hitArea = new Rectangle(0, 0, PANE_WIDTH * SCALE, 36 * SCALE);
		// Details are shown by the portrait's modal hero-info action.
		this.cursor = 'pointer';
		this.on('pointerout', () => { this.statsText.visible = false; });
		this.addChild(this.statsText);

		this.buffLayer.x = 30 * SCALE;
		this.buffLayer.y = 9 * SCALE;
		this.addChild(this.buffLayer);
		this.smallParts = [frame, this.hpFill, this.expFill, this.hpText, this.levelText, this.placeText, this.busyPip];
		this.buildLarge();
	}

	private strip(y: number, h: number): Sprite {
		return new Sprite(new Texture({ source: this.statusSheet.source, frame: new Rectangle(0, y, PANE_WIDTH, h) }));
	}

	/** `StatusPane`'s `large` constructor/layout branch, kept in its own group and swapped in by `update`. */
	private buildLarge(): void {
		const frameTexture = new Texture({ source: this.statusSheet.source, frame: new Rectangle(0, 64, 41, 39) });
		this.largeFrame = new NinePatch(frameTexture, { border: { left: 33, top: 0, right: 4, bottom: 0 } });
		this.largeFrame.resize(160, 39);
		this.largeFrame.scale.set(SCALE);
		this.largeRaw = this.strip(112, 9);
		this.largeRaw.alpha = 0.5;
		this.largeShielded = this.strip(112, 9);
		this.largeHp = this.strip(103, 9);
		this.largeExp = this.strip(121, 7);
		for (const [sprite, y] of [[this.largeRaw, 19], [this.largeShielded, 19], [this.largeHp, 19], [this.largeExp, 30]] as const) {
			sprite.position.set(30 * SCALE, y * SCALE);
			sprite.scale.set(SCALE);
		}
		//pixel-font BitmapText at scale 1 is this port's size-12 Label (the level tag's size)
		this.largeHpText = new Label({ size: 12, color: 0xffffff });
		this.largeHpText.alpha = 0.6;
		this.largeExpText = new Label({ size: 12, color: 0xffffaa });
		this.largeExpText.alpha = 0.6;
		this.largeLevel = new Label({ size: 12, color: 0xffffaa });
		this.largeLevel.anchor.set(0.5, 0.5);
		this.largeLevel.position.set(15 * SCALE, 35 * SCALE);
		this.largeGroup.addChild(this.largeFrame, this.largeRaw, this.largeShielded, this.largeHp, this.largeExp, this.largeHpText, this.largeExpText, this.largeLevel);
		this.largeGroup.visible = false;
		//behind the avatar, like the small frame
		this.addChildAt(this.largeGroup, 0);
	}

	/** Rendered height of the current layout (`StatusPane.layout()`: 39 large, 32 small; the small frame is 36 tall). */
	get paneHeight(): number { return (this.large ? 39 : 36) * SCALE; }

	update(state: StatusPaneState): void {
		//`SPDSettings.interfaceSize() > 0`: Java's exact large cuts (see the header).
		const wantLarge = (state.interfaceSize ?? 0) === 1;
		if (wantLarge !== this.large) {
			this.large = wantLarge;
			this.largeGroup.visible = wantLarge;
			for (const part of this.smallParts) part.visible = !wantLarge;
			this.avatar.position.set(9 * SCALE, (wantLarge ? 7.5 : 8) * SCALE);
			this.buffLayer.position.set((wantLarge ? 31 : 30) * SCALE, (wantLarge ? 0 : 9) * SCALE);
			this.hitArea = new Rectangle(0, 0, (wantLarge ? 160 : PANE_WIDTH) * SCALE, (wantLarge ? 39 : 36) * SCALE);
			//force layoutBuffs to rebuild with the other sheet even if the buff set itself
			//did not change across this toggle
			this.lastBuffs = '';
		}
		//Armor-dependent portrait: `HeroSprite.avatar(class, tier)` is the 12x15 cell of the
		//worn-tier row on the hero's own class sheet - `Hero.tier()` 0 (no armor) through 6
		//(`ClassArmor`), `new Rectangle(1, tier*15, 12, 15)`. Both ends are unreachable here
		//(armor is never unequipped to nothing, class armor is not a ported item), but the
		//rule itself is Java's exact 0..6 clamp. The `HeroDisguise` class-swap branch has no
		//source here either (its only producer is the unported `CursedWand` random effect).
		const tier = Math.max(0, Math.min(6, state.armorTier ?? 1));
		if (tier !== this.lastAvatarTier) {
			this.lastAvatarTier = tier;
			this.avatar.texture = new Texture({ source: this.avatarSheet.source, frame: new Rectangle(1, tier * 15, 12, 15) });
		}
		this.busyPip.visible = !this.large && state.busy === true;
		this.talentDot.visible = state.talentPointsAvailable === true;
		if (this.large) this.talentDot.position.set(20 * SCALE, 9 * SCALE);
		//hp.scale.x = max(0, (health - shield)/max); no shielding here, so health/max
		const shield = state.shield ?? 0;
		const hpFraction = state.maxHp > 0 ? Math.max(0, state.hp - shield) / state.maxHp : 0;
		this.hpBar.setValue(hpFraction);
		this.hpFill.scale.x = SCALE * hpFraction;
		this.hpText.setText(`${Math.max(0, state.hp)}/${state.maxHp}`);

		//exp.scale.x = (width/exp.width) * hero.exp / hero.maxExp() - the width factor is
		//baked into this bar's own scale, so only the fraction is set here
		const expFraction = state.maxExp > 0 ? state.exp / state.maxExp : 0;
		this.expBar.setValue(expFraction);
		this.expFill.scale.x = SCALE * expFraction;

		this.levelText.setText(String(state.level));
		if (this.large) {
			const max = Math.max(1, state.maxHp);
			this.largeHp.scale.x = SCALE * Math.max(0, state.hp - shield) / max;
			this.largeShielded.scale.x = SCALE * Math.max(0, state.hp) / max;
			this.largeRaw.scale.x = shield > state.hp ? SCALE * Math.min(1, shield / max) : 0;
			this.largeExp.scale.x = SCALE * expFraction;
			this.largeHpText.setText(shield <= 0 ? `${Math.max(0, state.hp)}/${state.maxHp}` : `${Math.max(0, state.hp)}+${shield}/${state.maxHp}`);
			this.largeHpText.position.set((30 + (128 - this.largeHpText.width / SCALE) / 2) * SCALE, 20 * SCALE);
			this.largeExpText.setText(`${state.exp}/${state.maxExp}`);
			this.largeExpText.position.set((30 + (128 - this.largeExpText.width / SCALE) / 2) * SCALE, 30 * SCALE);
			this.largeLevel.setText(`lv. ${state.level}`);
		}
		this.placeText.setText(state.place);

		const hunger =
			state.hunger === 'starving' ? '  STARVING' : state.hunger === 'hungry' ? '  hungry' : '';
		this.statsText.setText(
			`seed ${state.seed}  ACC ${state.accuracy}  EVA ${state.evasion}  STR ${state.strength}  ` +
				`gold ${state.gold}  water ${state.waterskin}/${state.waterskinMax}` +
				(state.staff ? `  staff ${state.staff.current}/${state.staff.max}` : '') +
			(state.ammo !== null ? `  ammo ${state.ammo}` : '') +
			(shield > 0 ? `  SHLD ${shield}` : '') +
				`  bag ${state.carriedCount}` +
				hunger
		);
		this.statsText.setColor(state.hunger === 'starving' ? 0xff8800 : 0xcccccc);

		this.layoutBuffs([...state.buffs, ...(state.hunger === 'none' ? [] : [{ id: state.hunger, turns: undefined }]), ...(state.sealShield ? [{ id: 'sealShield' as const, turns: undefined }] : [])], state.berserk, state.momentum, state.sealShield, state.cloakStealth);
	}

	/**
	 * `BuffIndicator` rebuilds its row from the live buff set each update, skipping any buff
	 * whose `icon()` is `NONE`. Java animates icons in and out with an `AlphaTweener`; this
	 * rebuilds the row outright, a stated simplification - which is also why the key carries
	 * each buff's remaining turns: a ticking countdown re-renders the text below every turn.
	 *
	 * Overlays follow `BuffIndicator.BuffButton.updateIcon()`'s two branches: a large icon
	 * whose buff has an `iconTextDisplay()` countdown gets the bottom-right text (tinted
	 * `POSITIVE` green / `NEGATIVE` red at 0.7 alpha, halved when wider than the icon);
	 * every other icon - all small ones, large ones with no text - gets the `iconFadePercent()`
	 * grey wash growing down from the top as the buff expires.
	 */
	private layoutBuffs(buffs: { id: BuffId | 'hungry' | 'starving' | 'sealShield'; turns: number | undefined }[], berserk?: StatusPaneState['berserk'], momentum?: StatusPaneState['momentum'], seal?: SealIconState, cloak?: StatusPaneState['cloakStealth']): void {
		const key = `${buffs.map((buff) => `${buff.id}:${buff.turns ?? ''}`).join(',')}|${berserk ? `${berserk.mode}:${berserk.power}:${berserk.maxPower}:${berserk.shield}:${berserk.maxShield}:${berserk.levelRecovery}:${berserk.turnRecovery}:${berserk.deathlessFuryRank}` : ''}|${momentum ? `${momentum.stacks}:${momentum.freerunTurns}:${momentum.freerunCooldown}` : ''}|${seal ? `${seal.cooldown}:${seal.shielding}:${seal.initialShield}` : ''}|${cloak ? cloak.turnsToCost : ''}`;
		if (key === this.lastBuffs) return;
		this.lastBuffs = key;
		this.buffLayer.removeChildren().forEach((child) => child.destroy());

		const buffIcons = this.large ? this.buffIconsLarge : this.buffIconsSmall;
		const buffSize = this.large ? BUFF_SIZE_LARGE : BUFF_SIZE_SMALL;
		const buffColumns = this.large ? BUFF_COLUMNS_LARGE : BUFF_COLUMNS_SMALL;
		let x = 0;
		for (const { id: buff, turns } of buffs) {
			const index = BUFF_ICON[buff];
			if (index === undefined) continue;
			const icon = new Sprite(
				new Texture({
					source: buffIcons.source,
					frame: new Rectangle(
						(index % buffColumns) * buffSize,
						Math.floor(index / buffColumns) * buffSize,
						buffSize,
						buffSize
					),
				})
			);
			//`cloakStealth.tintIcon()`: `icon.brightness(0.6f)`, a multiply tint's closest form.
			if (buff === 'invisibility' && cloak) icon.tint = 0x999999;
			//Monk's Focus is hardlit green in Java (tintIcon: 0.25, 1.5, 1.0)
			if (buff === 'focus') icon.tint = 0x40ff80;
			if (buff === 'artifactRecharge') icon.tint = 0x00ff00;
			//`ScrollEmpower.tintIcon()` hardlights the icon in the scroll's parchment colour.
			if (buff === 'scrollEmpower') icon.tint = 0xd6c9a6;
			//`PotionOfCleansing.Cleanse.tintIcon` hardlights the immunity icon pink
			//(1.0, 0.0, 2.0); a multiply tint cannot exceed 1 per channel, so this
			//is the closest magenta (red kept, green dropped, blue kept).
			if (buff === 'cleanseImmunity') icon.tint = 0xff00ff;
			//Talent.RejuvenatingStepsCooldown.tintIcon() hardlights dark green.
			if (buff === 'rejuvenatingStepsCooldown') icon.tint = 0x005926;
			//`ShardOfOblivion.WandUseTracker.tintIcon()` hardlights (0, 0.6, 1).
			if (buff === 'wandUseTracker') icon.tint = 0x0099ff;
			//`ShardOfOblivion.ThrownUseTracker.tintIcon()` hardlights the same (0, 0.6, 1).
			if (buff === 'thrownUseTracker') icon.tint = 0x0099ff;
			//`Berserk.tintIcon()`, `iconTextDisplay()` and `iconFadePercent()` in
			//actors/buffs/Berserk.java (tag v3.3.8) depend on rage mode, power and shield.
			if (buff === 'berserk' && berserk) {
				icon.tint = berserk.mode === 'recovering' ? 0x0000ff : berserk.mode === 'berserk' || berserk.power >= 1 ? 0xff0000 : 0xff8000;
			}
			//`Momentum.tintIcon()` (Momentum.java 137-143, tag v3.3.8): yellow while a run
			//is available or running, blue (0.5, 0.5, 1) while resting off the cooldown -
			//a multiply tint's closest form of Java's hardlight values.
			if (buff === 'momentum' && momentum) {
				icon.tint = momentum.freerunCooldown === 0 || momentum.freerunTurns > 0 ? 0xffff00 : 0x8080ff;
			}
			//`WarriorShield.tintIcon()`: brightness 0.3 while cooling down with the shield gone; `invert()` on a negative cooldown (a lethal-defense talent can
			//drive it below zero) has no multiply-tint form and the pixi interop exposes no colour-matrix filter, so a light-blue tint marks that state - a stated reduction.
			if (buff === 'sealShield' && seal) {
				const tint = sealIconTint(seal);
				if (tint === 'dim') icon.tint = 0x4d4d4d; else if (tint === 'invert') icon.tint = 0x66ccff;
			}
			icon.x = x;
			icon.scale.set(SCALE);
			//`WndInfoBuff`: Java opens the buff's own info window on click. `onBuffClick` reads
			//the current turns-remaining value itself (this array only carries ids), so no
			//value needs to travel through the icon.
			if (this.onBuffClick) {
				icon.eventMode = 'static';
				icon.cursor = 'pointer';
				icon.on('pointertap', (event) => { event.stopPropagation(); this.onBuffClick?.(buff); });
			}
			this.buffLayer.addChild(icon);
			const displayed = buffSize * SCALE;
			//Both overlays sit above the icon but must never swallow its own click, so
			//they opt out of hit-testing outright.
			const rageText = buff === 'berserk' && berserk
				? berserk.mode === 'normal' ? `${Math.floor(berserk.power * 100)}%`
					: berserk.mode === 'berserk' ? String(Math.max(0, Math.trunc(berserk.shield)))
						: berserk.levelRecovery > 0 ? String(Number(berserk.levelRecovery.toFixed(2))) : String(Math.max(0, Math.trunc(berserk.turnRecovery)))
				: null;
			//`Momentum.iconTextDisplay()` (Momentum.java 145-152): turns left while running,
			//the cooldown while resting, nothing while building - and the momentum id never
			//falls through to the generic sentinel countdown below (9999 is not a timer).
			const momentumText = momentum && buff === 'momentum'
				? momentum.freerunTurns > 0 ? String(Math.max(0, Math.trunc(momentum.freerunTurns)))
					: momentum.freerunCooldown > 0 ? String(Math.max(0, Math.trunc(momentum.freerunCooldown)))
						: null
				: null;
			const sealText = seal && buff === 'sealShield' ? sealIconText(seal) : null;
			const cloakText = cloak && buff === 'invisibility' ? String(Math.max(0, Math.trunc(cloak.turnsToCost))) : null;
			const text = this.large ? rageText ?? momentumText ?? sealText ?? cloakText ?? (buff === 'momentum' || buff === 'sealShield' || (buff === 'invisibility' && cloak) ? null : buffIconText(buff, turns)) : null;
			if (text !== null) {
				const overlay = new Label({ text, size: 7 });
				overlay.setColor(buffIconTextColor(buff));
				overlay.alpha = 0.7;
				overlay.eventMode = 'none';
				if (overlay.width > displayed) overlay.scale.set(0.5);
				overlay.x = icon.x + displayed - overlay.width - 1;
				overlay.y = icon.y + displayed - overlay.height - 2;
				this.buffLayer.addChild(overlay);
			} else {
				//`grey`: Java's `0xCC666666` solid scaled to `(width, fadeHeight)` from the
				//icon's top, pixel-snapped up below half height and down above it.
				const fade = buff === 'scrollEmpower'
					? Math.min(1, Math.max(0, (3 - (turns ?? 0)) / 3))
					: buff === 'berserk' && berserk
					? Math.min(1, Math.max(0, berserk.mode === 'normal'
						? (berserk.maxPower - berserk.power) / Math.max(1, berserk.maxPower)
						: berserk.mode === 'berserk' ? 1 - berserk.shield / Math.max(1, berserk.maxShield)
							: berserk.levelRecovery > 0
								? berserk.levelRecovery / Math.max(1, 4 - berserk.deathlessFuryRank)
								: berserk.turnRecovery / 100))
					//`Momentum.iconFadePercent()` (Momentum.java 154-161, tag v3.3.8): the
					//running run drains as `(20 - turns)/20`, the resting cooldown as `cd/30`
					//(`cd` is at most 30 once a run has finished, so the fraction stays <=1),
					//and a building momentum shows no wash.
					: buff === 'momentum' && momentum
					? Math.min(1, Math.max(0, momentum.freerunTurns > 0
						? (20 - momentum.freerunTurns) / 20
						: momentum.freerunCooldown > 0 ? momentum.freerunCooldown / 30 : 0))
					: buff === 'invisibility' && cloak ? Math.min(1, Math.max(0, (4 - cloak.turnsToCost) / 4))
					: buff === 'sealShield' && seal ? sealIconFade(seal)
					: buffIconFade(buff, turns);
				const fadeHeight = fade * buffSize;
				const snapped = fadeHeight <= 0 ? 0
					: fadeHeight < buffSize / 2
						? Math.ceil(SCALE * fadeHeight) / SCALE
						: Math.floor(SCALE * fadeHeight) / SCALE;
				if (snapped > 0) {
					const wash = new Graphics()
						.rect(0, 0, displayed, snapped * SCALE)
						.fill({ color: 0x666666, alpha: 0.8 });
					wash.eventMode = 'none';
					wash.x = icon.x;
					wash.y = icon.y;
					this.buffLayer.addChild(wash);
				}
			}
			x += (buffSize + 1) * SCALE;
		}
	}
}
