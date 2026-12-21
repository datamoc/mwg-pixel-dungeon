import { Scene } from '../watabou/noosa/Scene';
import { Image } from '../watabou/noosa/Image';
import { MovieClip, Animation } from '../watabou/noosa/MovieClip';
import { TextureFilm } from '../watabou/noosa/TextureFilm';
import { Camera } from '../watabou/noosa/Camera';
import { Game } from '../watabou/noosa/Game';
import { Int, Float } from '../watabou/utils/Random';

const TILES = 'environment/tiles_sewers.png';
const RAT = 'sprites/rat.png';
const BANNERS = 'interfaces/banners.png';

/**
 * Exercises the ported engine against the game's real assets.
 *
 * It is deliberately not a port of any Java scene: it is here to prove that texture
 * loading, sprite sheets, animation, the colour transform, the camera and the scene graph
 * all behave. Note that it pulls textures inside create(), with no loading step, the same
 * way the Java scenes do.
 */
export class EngineDemoScene extends Scene {
	private rats: MovieClip[] = [];
	private ratSpeeds: number[] = [];
	private banner: Image | null = null;
	private elapsed = 0;

	override create(): void {
		super.create();

		//the dungeon is drawn at 3x, which is roughly what the game picks on a desktop
		const zoom = Math.max(2, Math.floor(Game.density * 2));
		Camera.reset(Camera.createFullscreen(zoom));

		const cam = Camera.main;

		this.tileFloor(cam);
		this.addRats();
		this.addBanner(cam);
	}

	/** fills the view with sewer floor tiles, which is a lot of quads sharing one texture */
	private tileFloor(cam: Camera): void {
		const film = TextureFilm.grid(TILES, 16, 16);
		//the first row of the sheet is the plain floor variants
		const floorKeys = [0, 1, 2, 3];

		const cols = Math.ceil(cam.width / 16) + 1;
		const rows = Math.ceil(cam.height / 16) + 1;

		for (let i = 0; i < rows; i++) {
			for (let j = 0; j < cols; j++) {
				const tile = new Image(TILES);
				tile.frame(film.get(floorKeys[Int(floorKeys.length)])!);
				tile.x = j * 16;
				tile.y = i * 16;
				//a touch of variation so the tiling reads as a floor rather than a grid
				tile.brightness(0.75 + Float(0.25));
				this.add(tile);
			}
		}
	}

	private addRats(): void {
		const film = TextureFilm.grid(RAT, 16, 15);

		const idle = new Animation(2, true).setFrames(film, 0, 0, 0, 1);
		const run = new Animation(10, true).setFrames(film, 6, 7, 8, 9, 10);

		for (let i = 0; i < 12; i++) {
			const rat = new MovieClip(RAT);
			rat.play(i % 3 === 0 ? idle : run);
			rat.x = Float(Camera.main.width - 16);
			rat.y = Float(Camera.main.height - 15);
			rat.flipHorizontal = i % 2 === 0;
			this.add(rat);

			this.rats.push(rat);
			this.ratSpeeds.push(i % 3 === 0 ? 0 : Float(8, 24) * (rat.flipHorizontal ? -1 : 1));
		}
	}

	private addBanner(cam: Camera): void {
		const banner = new Image(BANNERS);
		//the top-left 128x64 of the banner sheet is the game's title banner
		banner.framePixels(0, 0, 128, 64);
		banner.x = Math.round((cam.width - banner.width) / 2);
		banner.y = 8;
		this.add(banner);
		this.banner = banner;
	}

	override update(): void {
		super.update();

		this.elapsed += Game.elapsed;

		//walk the rats across the view and wrap them, so motion and flipping are visible
		for (let i = 0; i < this.rats.length; i++) {
			const rat = this.rats[i];
			const speed = this.ratSpeeds[i];
			if (speed === 0) continue;

			rat.x += speed * Game.elapsed;
			if (rat.x < -16) rat.x = Camera.main.width;
			if (rat.x > Camera.main.width) rat.x = -16;
		}

		//pulse the banner's alpha, which exercises the shader's colour transform
		if (this.banner) {
			this.banner.setAlpha(0.7 + 0.3 * Math.sin(this.elapsed * 2));
		}
	}
}
