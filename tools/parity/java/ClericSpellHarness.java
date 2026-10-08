package com.shatteredpixel.shatteredpixeldungeon.actors.hero.spells;

import com.shatteredpixel.shatteredpixeldungeon.actors.hero.Talent;

/**
 * Parity harness (tools/parity/run-parity.mjs --stage cleric): dumps every
 * ClericSpell's chargeUse(hero) across talent ranks 0-3 plus the four public
 * static level/duration helpers the Trinity imbue spells expose, against a
 * headless hero whose talent points are injected directly into Hero.talents.
 * No RNG: the dump is a pure formula readout for the TypeScript probe to
 * recompute from src/simulation/clericSpells.ts.
 *
 * Each spell's own gating talent is spelled out in the SPELL_TALENT switch so
 * a rank injection reaches the rank-dependent chargeUse() overrides
 * (HolyIntuition's 4-points) exactly the way a real hero's points would.
 */
public class ClericSpellHarness {

	public static void main(String[] args) {
		System.out.print(captureOutput());
	}

	public static String captureOutput() {
		ensureMessages();
		com.shatteredpixel.shatteredpixeldungeon.Dungeon.hero = hero();
		StringBuilder out = new StringBuilder("{\"tool\":\"parityClericSpells-java\"}\n");
		for (ClericSpell spell : ClericSpell.getAllSpells()) {
			Talent talent = spellTalent(spell);
			for (int rank = 0; rank <= 3; rank++) {
				setPoints(talent, rank);
				out.append("spell=").append(spell.getClass().getSimpleName())
					.append(" rank=").append(rank)
					.append(" chargeUse=").append(spell.chargeUse(com.shatteredpixel.shatteredpixeldungeon.Dungeon.hero))
					.append('\n');
			}
		}
		// The Trinity imbue spells' public static helpers, per rank 0-3.
		for (int rank = 0; rank <= 3; rank++) {
			setPoints(Talent.BODY_FORM, rank);
			int bodyDuration = BodyForm.duration();
			setPoints(Talent.MIND_FORM, rank);
			int mindItemLevel = MindForm.itemLevel();
			setPoints(Talent.SPIRIT_FORM, rank);
			int spiritRingLevel = SpiritForm.ringLevel();
			int spiritArtifactLevel = SpiritForm.artifactLevel();
			out.append("trinity rank=").append(rank)
				.append(" bodyDuration=").append(bodyDuration)
				.append(" mindItemLevel=").append(mindItemLevel)
				.append(" spiritRingLevel=").append(spiritRingLevel)
				.append(" spiritArtifactLevel=").append(spiritArtifactLevel)
				.append('\n');
		}
		return out.toString();
	}

	private static com.shatteredpixel.shatteredpixeldungeon.actors.hero.Hero hero() {
		// A bare Level (WallOfLight.chargeUse reads Dungeon.level.blobs) and a bare
		// CLERIC Hero with injected talent points, the BruteRageHarness setup shape.
		com.shatteredpixel.shatteredpixeldungeon.actors.Actor.clear();
		com.shatteredpixel.shatteredpixeldungeon.levels.Level level =
			new com.shatteredpixel.shatteredpixeldungeon.levels.Level() {
				@Override protected boolean build() { return true; }
				@Override protected void createMobs() { }
				@Override protected void createItems() { }
			};
		level.setSize(4, 4);
		level.blobs = new java.util.HashMap<>();
		com.shatteredpixel.shatteredpixeldungeon.Dungeon.level = level;
		com.shatteredpixel.shatteredpixeldungeon.actors.hero.Hero hero =
			new com.shatteredpixel.shatteredpixeldungeon.actors.hero.Hero();
		hero.heroClass = com.shatteredpixel.shatteredpixeldungeon.actors.hero.HeroClass.CLERIC;
		hero.lvl = 1;
		hero.pos = 0;
		return hero;
	}

	/** The gating talent whose points each spell's chargeUse()/statics read. */
	private static Talent spellTalent(ClericSpell spell) {
		if (spell == HolyIntuition.INSTANCE) return Talent.HOLY_INTUITION;
		if (spell == RecallInscription.INSTANCE) return Talent.RECALL_INSCRIPTION;
		if (spell == Sunray.INSTANCE) return Talent.SUNRAY;
		if (spell == DivineSense.INSTANCE) return Talent.DIVINE_SENSE;
		if (spell == BlessSpell.INSTANCE) return Talent.BLESS;
		if (spell == Cleanse.INSTANCE) return Talent.CLEANSE;
		if (spell == HolyLance.INSTANCE) return Talent.HOLY_LANCE;
		if (spell == HallowedGround.INSTANCE) return Talent.HALLOWED_GROUND;
		if (spell == MnemonicPrayer.INSTANCE) return Talent.MNEMONIC_PRAYER;
		if (spell == LayOnHands.INSTANCE) return Talent.LAY_ON_HANDS;
		if (spell == AuraOfProtection.INSTANCE) return Talent.AURA_OF_PROTECTION;
		if (spell == WallOfLight.INSTANCE) return Talent.WALL_OF_LIGHT;
		if (spell == DivineIntervention.INSTANCE) return Talent.DIVINE_INTERVENTION;
		if (spell == Judgement.INSTANCE) return Talent.JUDGEMENT;
		if (spell == Flash.INSTANCE) return Talent.FLASH;
		if (spell == BodyForm.INSTANCE) return Talent.BODY_FORM;
		if (spell == MindForm.INSTANCE) return Talent.MIND_FORM;
		if (spell == SpiritForm.INSTANCE) return Talent.SPIRIT_FORM;
		if (spell == BeamingRay.INSTANCE) return Talent.BEAMING_RAY;
		if (spell == LifeLinkSpell.INSTANCE) return Talent.LIFE_LINK;
		if (spell == Stasis.INSTANCE) return Talent.STASIS;
		return null;
	}

	/** Injects `rank` points into `talent` on the headless hero, exactly the way
	 * Hero.pointsInTalent() reads them back (one tier map holding the one talent). */
	private static void setPoints(Talent talent, int rank) {
		com.shatteredpixel.shatteredpixeldungeon.actors.hero.Hero hero =
			com.shatteredpixel.shatteredpixeldungeon.Dungeon.hero;
		hero.talents.clear();
		if (talent != null && rank > 0) {
			java.util.LinkedHashMap<Talent, Integer> tier = new java.util.LinkedHashMap<>();
			tier.put(talent, rank);
			hero.talents.add(tier);
		}
	}

	private static void ensureMessages() {
		try {
			java.lang.reflect.Field bundles = com.shatteredpixel.shatteredpixeldungeon.messages.Messages.class.getDeclaredField("bundles");
			bundles.setAccessible(true);
			if (bundles.get(null) == null) {
				bundles.set(null, new java.util.ArrayList<>());
			}
		} catch (ReflectiveOperationException e) {
			throw new IllegalStateException(e);
		}
	}
}
