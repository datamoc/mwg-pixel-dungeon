import { bossFloorMusic } from './bossMusic';
import { Audio } from 'mwg';
import { isMusicMuted, isSfxMuted, setMusicMuted as persistMusicMuted, setSfxMuted as persistSfxMuted, musicVolume, sfxVolume, setMusicVolume as persistMusicVolume, setSfxVolume as persistSfxVolume, volumeCurve, playMusicInBackground } from './settings';

/**
 * SPD's original OGG/MP3 assets, bundled as data URLs so the exported game still works from
 * `file://`. `mwg/audio` owns playback, pooling and music crossfades; this class is only the
 * game's small semantic map from dungeon events to those primitives.
 */
const ASSETS = import.meta.glob('./assets/audio/**/*.{ogg,mp3}', {
	eager: true,
	query: '?url',
	import: 'default',
}) as Record<string, string>;

function asset(folder: 'music' | 'sounds', name: string): string {
	const suffix = `/audio/${folder}/${name}`;
	const found = Object.entries(ASSETS).find(([path]) => path.endsWith(suffix))?.[1];
	if (!found) throw new Error(`Missing bundled SPD audio asset: ${folder}/${name}`);
	return found;
}

/**
 * Element factory for `mwg`'s audio backend: `new Audio(path)` directly, never through
 * `mwg/assets`' `resolve()`. This build inlines every clip as a `data:` URI (see
 * `vite.config.ts`'s `assetsInlineLimit`), and a data URI is already loadable - but
 * `resolve()` reads it as a *key* into the compiled asset map, and the standalone page
 * seeds that map as an empty `{}` (`mwg/tools/single-file`), so the lookup misses and
 * every music switch throws `asset "data:audio/ogg;..." is not in this build`, which is
 * what killed the "enter the dungeon" click (the first music request on that path).
 * Bypassing resolution keeps the fades, playlists and suspend behavior - all of that
 * lives in `Music`/`Sound` themselves - while making playback independent of the map.
 * Pinned by `test:mwg` against the real 0.16.0 `resolve()` with a seeded-empty map.
 */
function createElement(path: string): HTMLAudioElement {
	//`Audio` alone would resolve to `mwg`'s imported `Audio` namespace here, not the
	//DOM constructor - hence the explicit `globalThis`.
	return new globalThis.Audio(path);
}

export type AudioRegion = 'sewers' | 'prison' | 'caves' | 'city' | 'halls';

const REGION_TRACK_QUEUE: Record<AudioRegion, readonly [string, string, string, string, string, string]> = {
	sewers: ['sewers_1.ogg', 'sewers_2.ogg', 'sewers_2.ogg', 'sewers_1.ogg', 'sewers_3.ogg', 'sewers_3.ogg'],
	prison: ['prison_1.ogg', 'prison_2.ogg', 'prison_2.ogg', 'prison_1.ogg', 'prison_3.ogg', 'prison_3.ogg'],
	caves: ['caves_1.ogg', 'caves_2.ogg', 'caves_2.ogg', 'caves_1.ogg', 'caves_3.ogg', 'caves_3.ogg'],
	city: ['city_1.ogg', 'city_2.ogg', 'city_2.ogg', 'city_1.ogg', 'city_3.ogg', 'city_3.ogg'],
	halls: ['halls_1.ogg', 'halls_2.ogg', 'halls_2.ogg', 'halls_1.ogg', 'halls_3.ogg', 'halls_3.ogg'],
};
const REGION_TRACK_CHANCES = [1, 1, 0.5, 0.25, 1, 0.5] as const;

// The added `_3`, `_tense`, and `*_boss_finale` OGGs are copied byte-for-byte from
// SPD `v3.3.8`'s core/src/main/assets/music/; that tag is the port's soundtrack source.

const MUSIC_BASE_VOLUME = 0.42;

export class SpdAudio {
	/** This port's full-volume music level - Java plays `Music` at device volume, this port
	 * at a fixed base the volume slider scales quadratically (`volumeCurve`), so 10 keeps
	 * today's level exactly. */
	private readonly music = new Audio.Music({ volume: MUSIC_BASE_VOLUME * volumeCurve(musicVolume()), create: createElement });
	private readonly cues = new Map<string, Audio.Sound>();
	private currentTrack: string | null = null;
	private readonly regionTrackQueues = new Map<AudioRegion, string[]>();
	private musicOff = isMusicMuted();
	private sfxOff = isSfxMuted();
	/** The last music request, so unmuting resumes what should be playing - Java's
	 * `SPDSettings.music(true)` only re-enables future playback, but leaving a freshly
	 * unmuted game silent until the next region change reads as broken, so this replays.
	 * Deliberate improvement, recorded in `PORT_COVERAGE.md`. */
	private lastMusic: { tracks: string[]; fade: number } | null = null;

	isMusicMuted(): boolean {
		return this.musicOff;
	}

	/**
	 * `SPDSettings.music(value)`: `Music.INSTANCE.enable(value)` stops the music when
	 * muted and persists the flag; unmuting additionally replays the last request (see
	 * `lastMusic`), where Java waits for the next scene to start something.
	 */
	setMusicMuted(muted: boolean): void {
		persistMusicMuted(muted);
		this.musicOff = muted;
		if (muted) {
			this.currentTrack = null;
			this.music.stop(1);
		} else if (this.lastMusic) {
			this.currentTrack = null;
			this.playMusicTracks(this.lastMusic.tracks, this.lastMusic.fade);
		}
	}

	isSfxMuted(): boolean {
		return this.sfxOff;
	}

	/** `SPDSettings.soundFx(value)`: persists the flag and gates `cue()`; muting also
	 * silences already-playing one-shots via each cached pool's `stopAll()`. */
	setSfxMuted(muted: boolean): void {
		persistSfxMuted(muted);
		this.sfxOff = muted;
		if (muted) this.cues.forEach((sound) => sound.stopAll());
	}

	/**
	 * The `AudioSuspendRig` half of mwg 0.15.0's auto-pause on page hide (`Game` item 365):
	 * suspend parks the music mid-track and freezes cue playback; resume restarts them where
	 * they paused. Muted stays muted throughout - suspend/resume never touch `musicOff`/
	 * `sfxOff`, and a stopped-while-muted track has nothing suspended to resume.
	 */
	suspend(): void {
		// `SPDSettings.musicBackground()`: Java's `Game` foreground check only pauses the
		// music when background play is off - with it on, the track keeps playing under
		// the hidden tab. One-shots always park. `resume` is safe either way: `mwg`
		// only resumes what suspension parked.
		if (!playMusicInBackground()) this.music.suspend();
		this.cues.forEach((sound) => sound.suspend());
	}

	/** Counterpart to `suspend` above; only resumes what suspension parked. */
	resume(): void {
		this.music.resume();
		this.cues.forEach((sound) => sound.resume());
	}

	/** Browser autoplay rules defer audible playback until this runs in a player gesture. */
	startTitle(): void {
		this.playMusicTracks(['theme_1.ogg', 'theme_2.ogg'], 0);
	}

	enterDungeon(region: AudioRegion, boss: boolean, amuletObtained = false, bossUnlocked = false, depth = 0, questTense = false, bossLocked = false): void {
		//Boss floors follow `bossFloorMusic` (`*BossLevel.playLevelMusic()`): boss loop only while sealed, silence before the seal.
		const bossMusic = boss ? bossFloorMusic(bossUnlocked, bossLocked) : 'region';
		if (bossMusic === 'boss') this.playMusic(`${region}_boss.ogg`, 1);
		else if (bossMusic === 'silent') this.endMusic();
		else if (amuletObtained && region === 'sewers' && depth === 1) this.playMusic('theme_finale.ogg', 1);
		else if (amuletObtained || questTense) this.playMusic(`${region}_tense.ogg`, 1);
		else this.playMusicTracks(this.regionTrackQueue(region), 1);
	}

	/** `Music.INSTANCE.end()` (`Music.java` 230-234: clear the request, then a straight `player.dispose()`,
	 * no fade): silence that unmuting must not resurrect (same as `vaultMusic`'s Amulet branch). */
	endMusic(): void {
		this.lastMusic = null;
		this.currentTrack = null;
		if (!this.musicOff) this.music.stop(0);
	}

	/** A boss seal edge: `SewerBossLevel.seal()`, `PrisonBossLevel` `FIGHT_START`, `CavesBossLevel.seal()`,
	 * `CityBossLevel.seal()` and `YogDzewa.notice()` each `Music.play(*_BOSS, true)` at that moment. */
	bossSealed(region: AudioRegion): void {
		this.playMusic(`${region}_boss.ogg`, 1);
	}

	/** A boss unseal edge: every `*BossLevel.unseal()` (and Prison's `State.WON` when Tengu dies) fades the
	 * loop out over five seconds and ends it - `Music.INSTANCE.fadeOut(5f, () -> end())`, e.g.
	 * `SewerBossLevel.java` 208-213, `CavesBossLevel.java` 367-370, `PrisonBossLevel.java` 553-558.
	 * `HallsBossLevel.unseal()` is the one exception: its five-second fade lands on `THEME_FINALE`
	 * (`HallsBossLevel.java` 314-319). MWG's `Music` fades one span either way, so the Halls path is a
	 * plain five-second `play` and the others a five-second `stop`. */
	bossUnsealed(region: AudioRegion): void {
		if (region === 'halls') {
			this.playMusic('theme_finale.ogg', 5);
			return;
		}
		this.lastMusic = null;
		this.currentTrack = null;
		if (!this.musicOff) this.music.stop(5);
	}

	/** Deliberate timing divergence from SPD v3.3.8: `GameScene.create()` selects a
	 * boss loop from `BossHealthBar.isBleeding()`, but a later `bleed(true)` (for example,
	 * DM300's final pylon loss) does not re-run `playLevelMusic()` until the level is
	 * entered again. This port switches on the live boss-bar edge so the finale track
	 * accompanies the current fight instead of leaving its regular loop playing. */
	bossBleeding(region: AudioRegion, bleeding: boolean): void {
		if (region !== 'caves' && region !== 'city' && region !== 'halls') return;
		this.playMusic(bleeding ? `${region}_boss_finale.ogg` : `${region}_boss.ogg`, 1);
	}

	private regionTrackQueue(region: AudioRegion): string[] {
		let queue = this.regionTrackQueues.get(region);
		if (!queue) {
			// SPD v3.3.8's region arrays and chances (e.g. SewerLevel.SEWER_TRACK_LIST /
			// SEWER_TRACK_CHANCES) are filtered once by Music.playTracks, then rerolled
			// each completed playlist. MWG repeats one fixed list, so this port samples
			// once per region per run and keeps that selected queue stable. Math.random
			// keeps cosmetic track choices out of the game's simulation RNG; Java uses
			// its shared Random stream here.
			queue = REGION_TRACK_QUEUE[region].filter((_, index) => Math.random() < REGION_TRACK_CHANCES[index]!);
			this.regionTrackQueues.set(region, queue);
		}
		return queue;
	}

	/** `LastLevel.playLevelMusic()`: the endgame vault plays `THEME_FINALE` on loop while the
	 * Amulet is still in it, and only goes silent once the Amulet has been taken (`Music.end()`).
	 * This port used to stop the music on entry, which is Java's *second* branch applied to the
	 * first - the vault was silent even with the prize still on the floor. */
	vaultMusic(amuletObtained: boolean): void {
		if (amuletObtained) {
			//Java's `Music.end()`: silence that unmuting must not resurrect, so the
			//standing replay request goes with it.
			this.lastMusic = null;
			this.currentTrack = null;
			if (!this.musicOff) this.music.stop(1);
		} else {
			this.playMusic('theme_finale.ogg', 1);
		}
	}

	/** `AmuletScene.create()`'s own pair - `THEME_2` then `THEME_1`, the reverse of the title
	 * screen's `THEME_1`/`THEME_2` order, both played by the same `playTracks`. */
	winMusic(): void {
		this.playMusicTracks(['theme_2.ogg', 'theme_1.ogg'], 1);
	}

	/**
	 * `pitch` is Java's per-playback `Sample.play(id, volume, pitch)` rate, passed through to
	 * `mwg`'s `Sound.play(gain, pitch)` (its `pitch` parameter landed in MWG 0.12.0 and maps to
	 * `HTMLAudioElement.playbackRate`). Java varies it per call site rather than per clip, so each
	 * caller passes its own Java site's value; `1` is Java's own default for the plain
	 * `play(id)`/`play(id, volume)` overloads. Java's stereo overload accepts separate left/right gains,
	 * but the v3.3.8 sites represented here pass equal channel gains, so mono `Sound.play` preserves
	 * their balance. The separate Web Audio `AudioBus.playSe` path supports panning; this port has
	 * no cue that needs it.
	 */
	cue(name: string, volume = 0.7, pitch = 1): void {
		if (this.sfxOff) return;
		let sound = this.cues.get(name);
		if (!sound) {
			sound = new Audio.Sound(asset('sounds', `${name}.mp3`), { poolSize: name === 'step' ? 6 : 4, volume, create: createElement });
			this.cues.set(name, sound);
		}
		// Ready-made sfx path - Java's `Sample.play(id, volume)` multiplies the call-site
		// volume by the master `SPDSettings.volume()` curve, so playback (not the cached
		// base) carries the slider: default 10 leaves every existing level untouched.
		sound.play(volumeCurve(sfxVolume()), pitch);
	}

	/**
	 * `SPDSettings.musicVol(value)`: persists the 0-10 slider and rebases live music gain.
	 * `mwg` only reads `Music.volume` at fade/(un)duck time, so the current track is
	 * re-glided onto the new base via `unduck` - a no-op when nothing is playing, and
	 * nothing in this port holds a real duck (nothing calls `duck()`), so no duck state
	 * is disturbed.
	 */
	setMusicVolume(volume: number): void {
		persistMusicVolume(volume);
		this.music.volume = MUSIC_BASE_VOLUME * volumeCurve(volume);
		this.music.unduck(0.25);
	}

	/**
	 * `SPDSettings.soundFxVol(value)`: persists the 0-10 slider; one-shots pick it up on
	 * their next `cue` playback, so there is no live gain to touch here.
	 */
	setSfxVolume(volume: number): void {
		persistSfxVolume(volume);
	}

	update(dt: number): void {
		this.music.update(dt);
	}

	private playMusic(track: string, fade: number): void {
		this.lastMusic = { tracks: [track], fade };
		if (this.currentTrack === track) return;
		this.currentTrack = track;
		if (!this.musicOff) this.music.play(asset('music', track), fade);
	}

	/** `Music.playTracks` mirrors SPD's non-looping `playTracks`: normal regions alternate
	 * their two ambient tracks rather than looping the shorter first one indefinitely. */
	private playMusicTracks(tracks: readonly string[], fade: number): void {
		this.lastMusic = { tracks: [...tracks], fade };
		const key = tracks.join('|');
		if (this.currentTrack === key) return;
		this.currentTrack = key;
		if (!this.musicOff) this.music.playTracks(tracks.map(track => asset('music', track)), fade);
	}
}
