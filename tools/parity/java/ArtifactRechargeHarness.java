package com.shatteredpixel.shatteredpixeldungeon.items.artifacts;

import com.shatteredpixel.shatteredpixeldungeon.Dungeon;
import com.shatteredpixel.shatteredpixeldungeon.actors.buffs.Buff;
import com.shatteredpixel.shatteredpixeldungeon.actors.buffs.MagicImmune;
import com.shatteredpixel.shatteredpixeldungeon.actors.hero.Hero;
import com.shatteredpixel.shatteredpixeldungeon.items.rings.RingOfEnergy;
import com.shatteredpixel.shatteredpixeldungeon.levels.Level;
import com.shatteredpixel.shatteredpixeldungeon.sprites.CharSprite;

/**
 * Project-authored R013 oracle (the "artifacts" stage): drives the real v3.3.8 passive-recharge
 * `act()` loops of three carried artifacts on a bare hero and dumps the per-turn
 * (charge, partialCharge) curve as JSONL on stdout:
 *
 *   EtherealChains.chainsRecharge.act()          - 1 / (40f - missing*2f) times the energy-ring multiplier, MagicImmune gate
 *   LloydsBeacon.beaconRecharge.act()            - 1 / (100f - missing*10f), zeroed at cap, no MagicImmune gate
 *   TimekeepersHourglass.hourglassRecharge.act() - 1 / (90f - missing*3f), zeroed at cap, MagicImmune gate
 *
 * Every case runs the real act() once per turn. `charge`/`partialCharge` are the artifacts' own
 * protected fields (this class lives in their package); the level is raised through the real
 * `upgrade()` so `chargeCap` follows exactly as in play. Stated reductions: the cursed branches
 * draw `Random` (Cripple / an extra hero turn), so they stay unit-pinned on the port side; the
 * Ring of Energy is a real `RingOfEnergy` activated on the hero in the ring cases (the chains and the
 * hourglass scale by `artifactChargeMultiplier`, the beacon never reads it); `Regeneration.regenOn()`'s
 * LockedFloor/Vault gates are not entered (an anonymous unlocked Level).
 *
 * Usage: ArtifactRechargeHarness (no args; the matrix is fixed below)  (JSONL on stdout)
 */
public class ArtifactRechargeHarness {

	private static final int TURNS = 800;

	private static Hero bareHero() {
		Hero hero = new Hero();
		hero.damageInterrupt = false;
		hero.HP = hero.HT = 20;
		hero.sprite = new CharSprite();
		hero.sprite.visible = false;
		return hero;
	}

	private static Artifact make(String kind, int level) {
		Artifact artifact;
		switch (kind) {
			case "chains": artifact = new EtherealChains(); break;
			case "beacon": artifact = new LloydsBeacon(); break;
			default: artifact = new TimekeepersHourglass(); break;
		}
		for (int i = 0; i < level; i++) artifact.upgrade();
		return artifact;
	}

	private static Class<? extends Buff> passiveClass(String kind) {
		switch (kind) {
			case "chains": return EtherealChains.chainsRecharge.class;
			case "beacon": return LloydsBeacon.beaconRecharge.class;
			default: return TimekeepersHourglass.hourglassRecharge.class;
		}
	}

	private static void emit(StringBuilder out, String kind, int level, int start, boolean immune, int ringLevel) {
		Hero hero = bareHero();
		Dungeon.hero = hero;
		Artifact artifact = make(kind, level);
		artifact.charge = start;
		artifact.partialCharge = 0f;
		artifact.activate(hero);
		if (ringLevel > 0) {
			RingOfEnergy ring = new RingOfEnergy();
			ring.level(ringLevel);
			ring.activate(hero);
		}
		if (immune) Buff.affect(hero, MagicImmune.class);
		Buff passive = hero.buff(passiveClass(kind));
		StringBuilder rows = new StringBuilder();
		for (int t = 1; t <= TURNS; t++) {
			passive.act();
			if (t > 1) rows.append(',');
			rows.append('[').append(t).append(',').append(artifact.charge).append(',').append(artifact.partialCharge).append(']');
		}
		out.append("{\"case\":\"").append(kind)
			.append("\",\"level\":").append(level)
			.append(",\"start\":").append(start)
			.append(",\"ring\":").append(ringLevel)
			.append(",\"immune\":").append(immune)
			.append(",\"chargeCap\":").append(artifact.chargeCap)
			.append(",\"rows\":[").append(rows).append("]}\n");
	}

	public static void main(String[] args) {
		System.out.print(captureOutput());
	}

	public static String captureOutput() {
		Level level = new Level() {
			@Override protected boolean build() { return true; }
			@Override protected void createMobs() { }
			@Override protected void createItems() { }
		};
		level.setSize(4, 4);
		Dungeon.level = level;
		Dungeon.branch = 0;
		Dungeon.depth = 1;
		com.shatteredpixel.shatteredpixeldungeon.SPDSettings.intro(false);

		StringBuilder out = new StringBuilder();
		out.append("{\"tool\":\"parityArtifactRecharge-java\"}\n");

		// the hourglass starts full, the others empty: every level from an empty start,
		// plus one mid-bar start each (so the missing-charge denominator is entered halfway)
		for (int lvl = 0; lvl <= 5; lvl++) emit(out, "chains", lvl, 0, false, 0);
		for (int lvl = 0; lvl <= 3; lvl++) emit(out, "beacon", lvl, 0, false, 0);
		for (int lvl = 0; lvl <= 5; lvl++) emit(out, "hourglass", lvl, 0, false, 0);
		emit(out, "chains", 2, 4, false, 0);
		emit(out, "beacon", 2, 2, false, 0);
		emit(out, "hourglass", 3, 4, false, 0);
		// MagicImmune: chains and hourglass stop, the beacon does not check it at all
		emit(out, "chains", 2, 0, true, 0);
		emit(out, "beacon", 2, 0, true, 0);
		emit(out, "hourglass", 2, 0, true, 0);
		// a real Ring of Energy: `artifactChargeMultiplier` is (float) 1.175^bonus (the chains and the hourglass scale by it, the beacon never reads it)
		for (int ring : new int[]{1, 3}) {
			emit(out, "chains", 2, 0, false, ring);
			emit(out, "beacon", 2, 0, false, ring);
			emit(out, "hourglass", 2, 0, false, ring);
		}
		return out.toString();
	}
}
