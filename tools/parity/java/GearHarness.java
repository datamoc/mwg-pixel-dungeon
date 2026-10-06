package com.shatteredpixel.shatteredpixeldungeon.items;

import com.shatteredpixel.shatteredpixeldungeon.Dungeon;
import com.shatteredpixel.shatteredpixeldungeon.actors.hero.Hero;
import com.shatteredpixel.shatteredpixeldungeon.actors.hero.HeroClass;
import com.shatteredpixel.shatteredpixeldungeon.levels.Level;

import java.lang.reflect.Field;
import java.lang.reflect.Method;

/**
 * Parity harness (ROADMAP R013, inventory/equipment/shop seam), project-authored: instantiates the
 * real Java equipment and consumable classes and reports their closed-form numbers - no RNG, no
 * actor turns - so `tools/parityGearTrace.ts` can diff the port's authored tables against them.
 *
 * Per melee weapon class and level 0..6: tier, ACC/DLY/RCH, min(lvl), max(lvl), STRReq(), the
 * `defenseFactor(owner)` shield/parry bonus and `value()` with a known level. Per armor class:
 * tier, DRMin/DRMax(lvl), STRReq(), value(). Per missile class: tier, min/max(lvl), STRReq(),
 * value(). Per consumable class: `value()` of a single fresh item (plus the identified
 * Upgrade/Transmutation scroll). Output is JSONL; a class that throws reports an `error` line.
 */
public class GearHarness {

	private static final String[] MELEE = {
		"WornShortsword", "MagesStaff", "Dagger", "Gloves", "Rapier", "Shortsword", "HandAxe", "Spear",
		"Quarterstaff", "Dirk", "Sickle", "Sword", "Mace", "Scimitar", "RoundShield", "Sai", "Whip",
		"Longsword", "BattleAxe", "Flail", "RunicBlade", "AssassinsBlade", "Crossbow", "Katana",
		"Greatsword", "WarHammer", "Glaive", "Greataxe", "Greatshield", "Gauntlet", "WarScythe"
	};
	private static final String[] ARMOR = {"ClothArmor", "LeatherArmor", "MailArmor", "ScaleArmor", "PlateArmor"};
	private static final String[] MISSILE = {
		"ThrowingStone", "ThrowingKnife", "ThrowingSpike", "FishingSpear", "ThrowingClub", "Shuriken",
		"ThrowingSpear", "Kunai", "Bolas", "Javelin", "Tomahawk", "HeavyBoomerang", "Trident",
		"ThrowingHammer", "ForceCube"
	};
	/** Names relative to the `items` package. */
	private static final String[] UNIT = {
		"potions.PotionOfHealing", "potions.PotionOfStrength", "potions.PotionOfLiquidFlame", "potions.PotionOfMindVision",
		"potions.PotionOfInvisibility", "potions.PotionOfPurity", "potions.PotionOfLevitation", "potions.PotionOfExperience",
		"potions.PotionOfToxicGas", "potions.PotionOfParalyticGas", "potions.PotionOfHaste", "potions.PotionOfFrost",
		"potions.exotic.PotionOfShroudingFog", "potions.exotic.PotionOfStormClouds", "potions.exotic.PotionOfCorrosiveGas",
		"potions.exotic.PotionOfSnapFreeze", "potions.exotic.PotionOfEarthenArmor", "potions.exotic.PotionOfCleansing",
		"potions.exotic.PotionOfDragonsBreath", "potions.exotic.PotionOfDivineInspiration", "potions.exotic.PotionOfMastery",
		"potions.exotic.PotionOfStamina", "potions.exotic.PotionOfMagicalSight",
		"scrolls.ScrollOfIdentify", "scrolls.ScrollOfRemoveCurse", "scrolls.ScrollOfRecharging", "scrolls.ScrollOfTeleportation",
		"scrolls.ScrollOfTerror", "scrolls.ScrollOfRetribution", "scrolls.ScrollOfLullaby", "scrolls.ScrollOfMagicMapping",
		"scrolls.ScrollOfMirrorImage", "scrolls.ScrollOfRage",
		"scrolls.exotic.ScrollOfAntiMagic", "scrolls.exotic.ScrollOfChallenge", "scrolls.exotic.ScrollOfDivination",
		"scrolls.exotic.ScrollOfDread", "scrolls.exotic.ScrollOfEnchantment", "scrolls.exotic.ScrollOfForesight",
		"scrolls.exotic.ScrollOfMetamorphosis", "scrolls.exotic.ScrollOfMysticalEnergy", "scrolls.exotic.ScrollOfPrismaticImage",
		"scrolls.exotic.ScrollOfPsionicBlast", "scrolls.exotic.ScrollOfSirensSong",
		"scrolls.ScrollOfUpgrade", "scrolls.ScrollOfTransmutation",
		"food.Food", "food.SmallRation", "food.Berry", "food.Blandfruit", "food.SupplyRation", "food.PhantomMeat", "food.MysteryMeat",
		"bombs.Bomb", "bombs.Bomb.DoubleBomb", "bombs.Firebomb", "bombs.FrostBomb", "bombs.WoollyBomb", "bombs.Noisemaker", "bombs.FlashBangBomb",
		"bombs.SmokeBomb", "bombs.RegrowthBomb", "bombs.HolyBomb", "bombs.ArcaneBomb", "bombs.ShrapnelBomb",
		"stones.StoneOfAugmentation", "stones.StoneOfFear", "stones.StoneOfDeepSleep", "stones.StoneOfShock",
		"stones.StoneOfBlast", "stones.StoneOfBlink", "stones.StoneOfClairvoyance",
		"Ankh", "Honeypot", "Torch", "Stylus", "Honeypot.ShatteredPot"
	};

	private static Object field(Object o, String name) throws Exception {
		for (Class<?> c = o.getClass(); c != null; c = c.getSuperclass()) {
			try { Field f = c.getDeclaredField(name); f.setAccessible(true); return f.get(o); }
			catch (NoSuchFieldException e) { /* keep climbing */ }
		}
		throw new NoSuchFieldException(name);
	}

	private static Object call(Object o, String name, Class<?>[] types, Object... args) throws Exception {
		for (Class<?> c = o.getClass(); c != null; c = c.getSuperclass()) {
			try { Method m = c.getDeclaredMethod(name, types); m.setAccessible(true); return m.invoke(o, args); }
			catch (NoSuchMethodException e) { /* keep climbing */ }
		}
		throw new NoSuchMethodException(name);
	}

	private static Item make(String pkg, String cls) throws Exception {
		return (Item) Class.forName("com.shatteredpixel.shatteredpixeldungeon.items." + pkg + cls).getDeclaredConstructor().newInstance();
	}

	private static Item makeUnit(String rel) throws Exception {
		//`Honeypot.ShatteredPot` is a nested class: retry the dotted name as a binary name.
		try { return (Item) Class.forName("com.shatteredpixel.shatteredpixeldungeon.items." + rel).getDeclaredConstructor().newInstance(); }
		catch (ClassNotFoundException e) {
			int i = rel.lastIndexOf('.');
			String bin = rel.substring(0, i) + "$" + rel.substring(i + 1);
			return (Item) Class.forName("com.shatteredpixel.shatteredpixeldungeon.items." + bin).getDeclaredConstructor().newInstance();
		}
	}

	private static String err(String kind, String cls, Throwable t) {
		//Whole cause chain with the top frame of each link: an ExceptionInInitializerError alone says nothing.
		StringBuilder msg = new StringBuilder();
		for (Throwable r = t; r != null; r = r.getCause()) {
			StackTraceElement[] st = r.getStackTrace();
			msg.append(r).append(st.length > 0 ? " @" + st[0] : "").append(" <- ");
		}
		return "{\"kind\":\"" + kind + "\",\"cls\":\"" + cls + "\",\"error\":\"" + msg.toString().replace("\"", "'").replace("\\", "/") + "\"}\n";
	}

	private static void seedBlankTextures() {
		for (Class<?> c : com.shatteredpixel.shatteredpixeldungeon.Assets.class.getDeclaredClasses()) {
			for (Field f : c.getDeclaredFields()) {
				try {
					if (f.getType() != String.class) continue;
					String path = (String) f.get(null);
					if (path != null && path.endsWith(".png") && !com.watabou.gltextures.TextureCache.contains(path)) {
						com.watabou.gltextures.TextureCache.create(path, 512, 512);
					}
				} catch (Throwable ignored) { /* a non-image or inaccessible constant */ }
			}
		}
	}

	public static String captureOutput() {
		Hero hero = new Hero();
		hero.heroClass = HeroClass.WARRIOR;
		hero.damageInterrupt = false;
		Level level = new Level() {
			@Override protected boolean build() { return true; }
			@Override protected void createMobs() { }
			@Override protected void createItems() { }
		};
		level.setSize(8, 8);
		Dungeon.level = level;
		Dungeon.hero = hero;
		Dungeon.depth = 1;
		hero.pos = 0;

		//The exported SPD tree carries no image assets, and constructing a potion/scroll/bomb loads its
		//sprite sheet (`ItemSpriteSheet.Icons`, ...). Pre-seed the texture cache with blank textures for
		//every `Assets` image path so those constructors run; nothing here reads a pixel.
		seedBlankTextures();
		//`Scroll.handler` (the identified-state table `isKnown()`/`identify()` read) is null until a run initialises it.
		com.shatteredpixel.shatteredpixeldungeon.items.scrolls.Scroll.initLabels();
		com.shatteredpixel.shatteredpixeldungeon.items.potions.Potion.initColors();

		StringBuilder out = new StringBuilder();
		out.append("{\"tool\":\"parityGear-java\"}\n");

		for (String cls : MELEE) {
			try {
				for (int lvl = 0; lvl <= 6; lvl++) {
					Item w = make("weapon.melee.", cls);
					w.level(lvl);
					w.levelKnown = true;
					int defense;
					try { defense = (Integer) call(w, "defenseFactor", new Class<?>[]{com.shatteredpixel.shatteredpixeldungeon.actors.Char.class}, hero); }
					catch (Exception ignored) { defense = Integer.MIN_VALUE; }
					out.append("{\"kind\":\"melee\",\"cls\":\"").append(cls).append("\",\"lvl\":").append(lvl)
						.append(",\"tier\":").append(field(w, "tier"))
						.append(",\"acc\":").append(field(w, "ACC"))
						.append(",\"dly\":").append(field(w, "DLY"))
						.append(",\"rch\":").append(field(w, "RCH"))
						.append(",\"min\":").append(call(w, "min", new Class<?>[]{int.class}, lvl))
						.append(",\"max\":").append(call(w, "max", new Class<?>[]{int.class}, lvl))
						.append(",\"str\":").append(call(w, "STRReq", new Class<?>[]{}))
						.append(",\"defense\":").append(defense)
						.append(",\"value\":").append(w.value()).append("}\n");
				}
			} catch (Throwable t) { out.append(err("melee", cls, t)); }
		}

		for (String cls : ARMOR) {
			try {
				for (int lvl = 0; lvl <= 6; lvl++) {
					Item a = make("armor.", cls);
					a.level(lvl);
					a.levelKnown = true;
					out.append("{\"kind\":\"armor\",\"cls\":\"").append(cls).append("\",\"lvl\":").append(lvl)
						.append(",\"tier\":").append(field(a, "tier"))
						.append(",\"drmin\":").append(call(a, "DRMin", new Class<?>[]{int.class}, lvl))
						.append(",\"drmax\":").append(call(a, "DRMax", new Class<?>[]{int.class}, lvl))
						.append(",\"str\":").append(call(a, "STRReq", new Class<?>[]{}))
						.append(",\"value\":").append(a.value()).append("}\n");
				}
			} catch (Throwable t) { out.append(err("armor", cls, t)); }
		}

		//Hero formulas with real gear (ROADMAP R013): `Hero.defenseSkill()` (armor strength divisor, augment term, final
		//`Math.round`, `max(1, ...)`), `Hero.attackSkill()` and `Hero.attackDelay()` (weapon `delayFactor`: DLY, augment, 1.2^enc).
		//No RNG, no buffs, no rings: the hero is the harness Warrior with `STR` set.
		int[] strs = {7, 9, 10, 12, 14, 16};
		com.shatteredpixel.shatteredpixeldungeon.items.armor.Armor.Augment[] armorAugments =
			com.shatteredpixel.shatteredpixeldungeon.items.armor.Armor.Augment.values();
		for (String cls : ARMOR) {
			try {
				for (int lvl : new int[]{0, 1, 3, 5}) {
					for (com.shatteredpixel.shatteredpixeldungeon.items.armor.Armor.Augment aug : armorAugments) {
						for (int str : strs) {
							com.shatteredpixel.shatteredpixeldungeon.items.armor.Armor a =
								(com.shatteredpixel.shatteredpixeldungeon.items.armor.Armor) make("armor.", cls);
							a.level(lvl);
							a.levelKnown = true;
							a.augment = aug;
							hero.belongings.armor = a;
							hero.STR = str;
							out.append("{\"kind\":\"herodef\",\"cls\":\"").append(cls).append("\",\"lvl\":").append(lvl)
								.append(",\"augment\":\"").append(aug.name()).append("\",\"str\":").append(str)
								.append(",\"strreq\":").append(a.STRReq())
								.append(",\"defense\":").append(hero.defenseSkill(hero)).append("}\n");
						}
					}
				}
			} catch (Throwable t) { out.append(err("herodef", cls, t)); }
		}
		hero.belongings.armor = null;
		com.shatteredpixel.shatteredpixeldungeon.items.weapon.Weapon.Augment[] weaponAugments =
			com.shatteredpixel.shatteredpixeldungeon.items.weapon.Weapon.Augment.values();
		for (String cls : MELEE) {
			try {
				for (int lvl : new int[]{0, 3}) {
					for (com.shatteredpixel.shatteredpixeldungeon.items.weapon.Weapon.Augment aug : weaponAugments) {
						for (int str : new int[]{6, 10, 13, 16}) {
							com.shatteredpixel.shatteredpixeldungeon.items.weapon.melee.MeleeWeapon w =
								(com.shatteredpixel.shatteredpixeldungeon.items.weapon.melee.MeleeWeapon) make("weapon.melee.", cls);
							w.level(lvl);
							w.levelKnown = true;
							w.augment = aug;
							hero.belongings.weapon = w;
							hero.STR = str;
							out.append("{\"kind\":\"herowep\",\"cls\":\"").append(cls).append("\",\"lvl\":").append(lvl)
								.append(",\"augment\":\"").append(aug.name()).append("\",\"str\":").append(str)
								.append(",\"strreq\":").append(w.STRReq())
								.append(",\"skill\":").append(hero.attackSkill(hero))
								.append(",\"delay\":").append(hero.attackDelay()).append("}\n");
						}
					}
				}
			} catch (Throwable t) { out.append(err("herowep", cls, t)); }
		}
		hero.belongings.weapon = null;

		//Status-effect ticks (ROADMAP R013): the real `Poison.act()`, `Bleeding.act()` and `Burning.act()` driven on a Crab with a huge HP
		//pool and an invisible bare `CharSprite` (Bleeding reads `target.sprite.visible`; `visible = false` skips its blood splash). Each
		//line is the per-tick damage until the buff detaches (at most 40 ticks); Bleeding and Burning draw from a seeded generator
		//pushed the way `Random.pushGenerator(seed)` does, Poison is closed-form. Burning uses `Dungeon.scalingDepth()`.
		com.shatteredpixel.shatteredpixeldungeon.actors.mobs.Crab crab = new com.shatteredpixel.shatteredpixeldungeon.actors.mobs.Crab();
		crab.HP = crab.HT = 1000000;
		crab.pos = 1;
		crab.sprite = new com.shatteredpixel.shatteredpixeldungeon.sprites.CharSprite();
		crab.sprite.visible = false;
		//`Poison.attachTo()` bursts a particle emitter when the target has a sprite, so Poison runs without one.
		com.shatteredpixel.shatteredpixeldungeon.sprites.CharSprite dummySprite = crab.sprite;
		crab.sprite = null;
		try {
			for (int dur : new int[]{1, 2, 3, 4, 5, 6, 10, 20, 35}) {
				for (com.shatteredpixel.shatteredpixeldungeon.actors.buffs.Buff b : crab.buffs()) b.detach();
				crab.HP = crab.HT;
				com.shatteredpixel.shatteredpixeldungeon.actors.buffs.Poison poison =
					com.shatteredpixel.shatteredpixeldungeon.actors.buffs.Buff.affect(crab, com.shatteredpixel.shatteredpixeldungeon.actors.buffs.Poison.class);
				poison.set(dur);
				StringBuilder ticks = new StringBuilder();
				for (int i = 0; i < 40 && crab.buff(com.shatteredpixel.shatteredpixeldungeon.actors.buffs.Poison.class) != null; i++) {
					int before = crab.HP;
					poison.act();
					ticks.append(i == 0 ? "" : ",").append(before - crab.HP);
				}
				out.append("{\"kind\":\"tick\",\"cls\":\"Poison\",\"param\":").append(dur).append(",\"ticks\":[").append(ticks).append("]}\n");
			}
		} catch (Throwable t) { out.append(err("tick", "Poison", t)); }
		crab.sprite = dummySprite;
		for (long seed : new long[]{1L, 42L, 123456789L}) {
			try {
				for (float bleedLevel : new float[]{1f, 2f, 3f, 5f, 8f, 13f}) {
					for (com.shatteredpixel.shatteredpixeldungeon.actors.buffs.Buff b : crab.buffs()) b.detach();
					crab.HP = crab.HT;
					com.shatteredpixel.shatteredpixeldungeon.actors.buffs.Bleeding bleed =
						com.shatteredpixel.shatteredpixeldungeon.actors.buffs.Buff.affect(crab, com.shatteredpixel.shatteredpixeldungeon.actors.buffs.Bleeding.class);
					bleed.set(bleedLevel);
					com.watabou.utils.Random.pushGenerator(seed);
					StringBuilder ticks = new StringBuilder();
					for (int i = 0; i < 40 && crab.buff(com.shatteredpixel.shatteredpixeldungeon.actors.buffs.Bleeding.class) != null; i++) {
						int before = crab.HP;
						bleed.act();
						ticks.append(i == 0 ? "" : ",").append(before - crab.HP);
					}
					com.watabou.utils.Random.popGenerator();
					out.append("{\"kind\":\"tick\",\"cls\":\"Bleeding\",\"seed\":").append(seed).append(",\"param\":").append((int) bleedLevel)
						.append(",\"ticks\":[").append(ticks).append("]}\n");
				}
			} catch (Throwable t) { out.append(err("tick", "Bleeding", t)); }
			try {
				for (int depth : new int[]{1, 4, 5, 9, 13, 17, 21, 25}) {
					Dungeon.depth = depth;
					for (com.shatteredpixel.shatteredpixeldungeon.actors.buffs.Buff b : crab.buffs()) b.detach();
					crab.HP = crab.HT;
					com.shatteredpixel.shatteredpixeldungeon.actors.buffs.Burning burn =
						com.shatteredpixel.shatteredpixeldungeon.actors.buffs.Buff.affect(crab, com.shatteredpixel.shatteredpixeldungeon.actors.buffs.Burning.class);
					burn.reignite(crab);
					com.watabou.utils.Random.pushGenerator(seed);
					StringBuilder ticks = new StringBuilder();
					for (int i = 0; i < 40 && crab.buff(com.shatteredpixel.shatteredpixeldungeon.actors.buffs.Burning.class) != null; i++) {
						int before = crab.HP;
						burn.act();
						ticks.append(i == 0 ? "" : ",").append(before - crab.HP);
					}
					com.watabou.utils.Random.popGenerator();
					out.append("{\"kind\":\"tick\",\"cls\":\"Burning\",\"seed\":").append(seed).append(",\"param\":").append(Dungeon.scalingDepth())
						.append(",\"ticks\":[").append(ticks).append("]}\n");
				}
				Dungeon.depth = 1;
			} catch (Throwable t) { out.append(err("tick", "Burning", t)); }
		}

		//More status ticks (ROADMAP R013): `Ooze.act()` (depth-scaled damage, a coin flip in the Sewers: seeded) and `Corrosion.act()` (damage
		//ramps by 1 until `scalingDepth/2 + 2`, then by 0.5; closed-form). Same Crab target, per-tick HP loss until the buff detaches.
		try {
			for (long seed : new long[]{1L, 42L, 123456789L}) {
				for (int depth : new int[]{1, 2, 4, 5, 6, 9, 14, 25}) {
					Dungeon.depth = depth;
					for (com.shatteredpixel.shatteredpixeldungeon.actors.buffs.Buff b : crab.buffs()) b.detach();
					crab.HP = crab.HT;
					com.shatteredpixel.shatteredpixeldungeon.actors.buffs.Ooze ooze =
						com.shatteredpixel.shatteredpixeldungeon.actors.buffs.Buff.affect(crab, com.shatteredpixel.shatteredpixeldungeon.actors.buffs.Ooze.class);
					ooze.set(com.shatteredpixel.shatteredpixeldungeon.actors.buffs.Ooze.DURATION);
					com.watabou.utils.Random.pushGenerator(seed);
					StringBuilder ticks = new StringBuilder();
					for (int i = 0; i < 40 && crab.buff(com.shatteredpixel.shatteredpixeldungeon.actors.buffs.Ooze.class) != null; i++) {
						int before = crab.HP;
						ooze.act();
						ticks.append(i == 0 ? "" : ",").append(before - crab.HP);
					}
					com.watabou.utils.Random.popGenerator();
					out.append("{\"kind\":\"tick\",\"cls\":\"Ooze\",\"seed\":").append(seed).append(",\"param\":").append(Dungeon.scalingDepth())
						.append(",\"ticks\":[").append(ticks).append("]}\n");
				}
			}
			for (int depth : new int[]{1, 4, 5, 9, 14, 25}) {
				for (int startDamage : new int[]{1, 3}) {
					Dungeon.depth = depth;
					for (com.shatteredpixel.shatteredpixeldungeon.actors.buffs.Buff b : crab.buffs()) b.detach();
					crab.HP = crab.HT;
					com.shatteredpixel.shatteredpixeldungeon.actors.buffs.Corrosion corrosion =
						com.shatteredpixel.shatteredpixeldungeon.actors.buffs.Buff.affect(crab, com.shatteredpixel.shatteredpixeldungeon.actors.buffs.Corrosion.class);
					corrosion.set(12f, startDamage);
					StringBuilder ticks = new StringBuilder();
					for (int i = 0; i < 40 && crab.buff(com.shatteredpixel.shatteredpixeldungeon.actors.buffs.Corrosion.class) != null; i++) {
						int before = crab.HP;
						corrosion.act();
						ticks.append(i == 0 ? "" : ",").append(before - crab.HP);
					}
					out.append("{\"kind\":\"tick\",\"cls\":\"Corrosion\",\"param\":").append(Dungeon.scalingDepth()).append(",\"start\":").append(startDamage)
						.append(",\"ticks\":[").append(ticks).append("]}\n");
				}
			}
			Dungeon.depth = 1;
		} catch (Throwable t) { out.append(err("tick", "OozeCorrosion", t)); }

		//Buff durations (ROADMAP R013): the `DURATION` constant each real buff class declares - the number `Buff.prolong()`/`Buff.affect()`
		//callers pass by default - so `parityGearTrace.ts` can diff it against the port's `BUFF_DURATION` table. A class with no
		//`DURATION` field reports `null` (Java then takes the duration from the call site, which this fixture does not see).
		for (String name : new String[]{"AdrenalineSurge", "Amok", "ArtifactRecharge", "Awareness", "Barkskin", "Bless", "Blindness", "BlobImmunity",
				"Charm", "Chill", "Cripple", "Daze", "Degrade", "Dread", "Drowsy", "FireImbue", "Foresight", "Frost", "FrostImbue", "Haste",
				"Hex", "Invisibility", "Invulnerability", "Levitation", "Light", "MagicImmune", "MagicalSight", "MagicalSleep", "MindVision",
				"Ooze", "Paralysis", "Poison", "Recharging", "Roots", "Slow", "SoulMark", "Stamina", "Terror", "TimeStasis", "ToxicImbue",
				"Vertigo", "Vulnerable", "Weakness", "WellFed", "Burning", "Corrosion", "Bleeding"}) {
			try {
				Class<?> c = Class.forName("com.shatteredpixel.shatteredpixeldungeon.actors.buffs." + name);
				Field f = c.getDeclaredField("DURATION");
				f.setAccessible(true);
				out.append("{\"kind\":\"duration\",\"cls\":\"").append(name).append("\",\"value\":").append(f.get(null)).append("}\n");
			} catch (NoSuchFieldException nf) {
				out.append("{\"kind\":\"duration\",\"cls\":\"").append(name).append("\",\"value\":null}\n");
			} catch (Throwable t) { out.append(err("duration", name, t)); }
		}

		for (String cls : MISSILE) {
			try {
				for (int lvl = 0; lvl <= 3; lvl++) {
					Item m = make("weapon.missiles.", cls);
					m.quantity(1); //classes construct with a stack (Throwing Stone 3, darts 2...); value() multiplies by it
					m.level(lvl);
					m.levelKnown = true;
					out.append("{\"kind\":\"missile\",\"cls\":\"").append(cls).append("\",\"lvl\":").append(lvl)
						.append(",\"tier\":").append(field(m, "tier"))
						.append(",\"min\":").append(call(m, "min", new Class<?>[]{int.class}, lvl))
						.append(",\"max\":").append(call(m, "max", new Class<?>[]{int.class}, lvl))
						.append(",\"str\":").append(call(m, "STRReq", new Class<?>[]{}))
						.append(",\"value\":").append(m.value()).append("}\n");
				}
			} catch (Throwable t) { out.append(err("missile", cls, t)); }
		}

		for (String rel : UNIT) {
			try {
				Item it = makeUnit(rel);
				out.append("{\"kind\":\"unit\",\"cls\":\"").append(rel).append("\",\"known\":false,\"value\":").append(it.value()).append("}\n");
				if (rel.endsWith("ScrollOfUpgrade") || rel.endsWith("ScrollOfTransmutation")) {
					it.identify();
					out.append("{\"kind\":\"unit\",\"cls\":\"").append(rel).append("\",\"known\":true,\"value\":").append(it.value()).append("}\n");
				}
			} catch (Throwable t) { out.append(err("unit", rel, t)); }
		}
		return out.toString();
	}
}
