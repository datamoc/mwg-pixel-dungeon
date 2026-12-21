package com.shatteredpixel.shatteredpixeldungeon.actors.mobs;

import com.shatteredpixel.shatteredpixeldungeon.Dungeon;
import com.shatteredpixel.shatteredpixeldungeon.actors.Actor;
import com.shatteredpixel.shatteredpixeldungeon.actors.buffs.AscensionChallenge;
import com.shatteredpixel.shatteredpixeldungeon.actors.buffs.Buff;
import com.shatteredpixel.shatteredpixeldungeon.actors.hero.Hero;
import com.shatteredpixel.shatteredpixeldungeon.actors.hero.HeroClass;
import com.shatteredpixel.shatteredpixeldungeon.levels.Level;
import com.shatteredpixel.shatteredpixeldungeon.messages.Messages;
import com.shatteredpixel.shatteredpixeldungeon.sprites.BruteSprite;
import com.shatteredpixel.shatteredpixeldungeon.sprites.ShieldedSprite;
import com.watabou.noosa.Group;

import java.lang.reflect.Field;
import java.util.ArrayList;

/**
 * Project-authored traces of v3.3.8 Brute/ArmoredBrute rage (`Brute.java`,
 * `ArmoredBrute.java`, tag `v3.3.8`) for the TS port's `brute` parity stage
 * (ROADMAP R001/R013): the real `triggerEnrage()` shield sizes, the real
 * per-`act()` shield drains with their `cooldown()` cadence, the heal-detach
 * and the ascended drains - all deterministic, no RNG draws involved, so no
 * seed is needed (stronger than fixed-seed: any seed gives the same dump).
 *
 * Headless notes: sprites are recording stubs in a throwaway `Group` (Java
 * shows a SHIELDING status, the BERSERK spell and an "enraged" line); `heroFOV`
 * stays all-false so the BERSERK spell branch never runs; `Messages` bundles
 * are null headless, so the static list is initialized reflectively once (its
 * lookups then return `NO_TEXT_FOUND`, which the trace never reads). The fatal
 * decay act (`die(null)`, which drops loot through the level) is never
 * executed: the loop stops while shielding still covers one more drain and the
 * dump reports the computed emptying act instead.
 *
 * Usage: BruteRageHarness (JSONL on stdout)
 */
public class BruteRageHarness {

	public static void main(String[] args) {
		System.out.print(captureOutput());
	}

	public static String captureOutput() {
		ensureMessages();
		StringBuilder out = new StringBuilder("{\"tool\":\"parityBruteTrace-java\"}\n");

		out.append(reviveCase(false)).append('\n');
		out.append(decayCase(false, false)).append('\n');
		out.append(healDetachCase(false)).append('\n');

		out.append(reviveCase(true)).append('\n');
		out.append(decayCase(true, false)).append('\n');
		out.append(healDetachCase(true)).append('\n');

		out.append(decayCase(false, true)).append('\n');
		out.append(decayCase(true, true)).append('\n');

		Actor.clear();
		return out.toString();
	}

	private static void ensureMessages() {
		try {
			Field bundles = Messages.class.getDeclaredField("bundles");
			bundles.setAccessible(true);
			if (bundles.get(null) == null) {
				bundles.set(null, new ArrayList<>());
			}
		} catch (ReflectiveOperationException e) {
			throw new IllegalStateException(e);
		}
	}

	private static Level freshLevel() {
		Actor.clear();
		Level level = new Level() {
			@Override protected boolean build() { return true; }
			@Override protected void createMobs() { }
			@Override protected void createItems() { }
		};
		level.setSize(4, 4);
		level.heroFOV = new boolean[level.length()];
		Dungeon.level = level;
		Hero hero = new Hero();
		hero.heroClass = HeroClass.WARRIOR;
		hero.damageInterrupt = false;
		hero.pos = 0;
		Dungeon.hero = hero;
		return level;
	}

	private static Brute freshBrute(boolean armored, Group parent) {
		Brute brute = armored ? new ArmoredBrute() : new Brute();
		brute.pos = 1;
		if (armored) {
			HarnessShieldedSprite sprite = new HarnessShieldedSprite();
			parent.add(sprite);
			brute.sprite = sprite;
		} else {
			HarnessBruteSprite sprite = new HarnessBruteSprite();
			parent.add(sprite);
			brute.sprite = sprite;
		}
		return brute;
	}

	// `Char.buff(Class)` matches the exact class only ("Not just assignable"),
	// so an ArmoredBrute's `ArmoredRage` needs its own literal.
	private static Brute.BruteRage rageOf(Brute brute, boolean armored) {
		if (armored) {
			return brute.buff(ArmoredBrute.ArmoredRage.class);
		} else {
			return brute.buff(Brute.BruteRage.class);
		}
	}

	// The first lethal hit: `isAlive()` triggers the enrage, so calling the
	// real `triggerEnrage()` (protected, same package) is that exact path.
	private static String reviveCase(boolean armored) {
		freshLevel();
		Group parent = new Group();
		Brute brute = freshBrute(armored, parent);
		int ht = brute.HT;
		brute.HP = 0;
		if (armored) {
			((ArmoredBrute) brute).triggerEnrage();
		} else {
			brute.triggerEnrage();
		}
		Brute.BruteRage rage = rageOf(brute, armored);
		return "{\"kind\":\"revive\",\"armored\":" + armored
			+ ",\"ht\":" + ht
			+ ",\"shield\":" + rage.shielding()
			+ ",\"hasRaged\":" + brute.hasRaged
			+ ",\"alive\":" + brute.isAlive() + "}";
	}

	private static String decayCase(boolean armored, boolean ascended) {
		freshLevel();
		if (ascended) {
			Buff.affect(Dungeon.hero, AscensionChallenge.class);
		}
		Group parent = new Group();
		Brute brute = freshBrute(armored, parent);
		if (armored) {
			((ArmoredBrute) brute).triggerEnrage();
		} else {
			brute.triggerEnrage();
		}
		//The rage only ever runs at 0 HP: `isAlive()` triggers it on the lethal
		//hit, so every `act()` below must see HP 0, or it detaches (the heal
		//case, covered separately) instead of draining.
		brute.HP = 0;
		Brute.BruteRage rage = rageOf(brute, armored);
		int start = rage.shielding();
		StringBuilder drains = new StringBuilder("[");
		//`cooldown()` is only meaningful after an `act()` spends (`TICK` vs
		//`3*TICK`): read it off the first draining act below.
		float cooldown = -1f;
		int acts = 0;
		// Stop while one more drain still fits: the next act past empty calls
		// `die(null)`, which drops loot through the level and is out of scope.
		while (acts < 500) {
			int before = rage.shielding();
			// A per-act drain of 0 would loop forever; it never happens (4/1,
			// 9/2 ascended), but guard anyway.
			rage.act();
			acts++;
			if (cooldown < 0) cooldown = rage.cooldown();
			int drain = before - rage.shielding();
			if (drains.length() > 1) drains.append(",");
			drains.append(drain);
			if (drain <= 0 || rage.shielding() <= drain) break;
		}
		drains.append("]");
		int perAct = acts > 0 ? (start - rage.shielding()) / acts : -1;
		return "{\"kind\":\"decay\",\"armored\":" + armored
			+ ",\"ascended\":" + ascended
			+ ",\"start\":" + start
			+ ",\"drains\":" + drains
			+ ",\"perAct\":" + perAct
			+ ",\"cooldownPerAct\":" + cooldown
			+ ",\"shieldLeft\":" + rage.shielding() + "}";
	}

	// Healing back above 0 HP ends the rage: `act()` detaches (clearing the
	// pool) instead of draining.
	private static String healDetachCase(boolean armored) {
		freshLevel();
		Group parent = new Group();
		Brute brute = freshBrute(armored, parent);
		if (armored) {
			((ArmoredBrute) brute).triggerEnrage();
		} else {
			brute.triggerEnrage();
		}
		brute.HP = 1;
		Brute.BruteRage rage = rageOf(brute, armored);
		rage.act();
		Brute.BruteRage after = rageOf(brute, armored);
		return "{\"kind\":\"heal-detach\",\"armored\":" + armored
			+ ",\"detached\":" + (after == null)
			+ ",\"shielding\":" + (after == null ? 0 : after.shielding()) + "}";
	}

	private static final class HarnessBruteSprite extends BruteSprite {
		String status = "";
		@Override public void showStatusWithIcon(int color, String text, int icon, Object... args) { status = text; }
		@Override public void showStatus(int color, String text, Object... args) { status = text; }
	}

	private static final class HarnessShieldedSprite extends ShieldedSprite {
		String status = "";
		@Override public void showStatusWithIcon(int color, String text, int icon, Object... args) { status = text; }
		@Override public void showStatus(int color, String text, Object... args) { status = text; }
	}
}
