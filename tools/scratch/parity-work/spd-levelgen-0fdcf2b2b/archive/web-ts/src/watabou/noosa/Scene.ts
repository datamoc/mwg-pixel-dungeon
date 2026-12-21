import { Group } from './Group';
import { Camera } from './Camera';

/**
 * A screen: the title, the hero select, the dungeon itself.
 *
 * Scenes are built exactly as in the Java version: `create` may pull any texture it needs
 * on the spot, because every image was decoded during boot.
 */
export class Scene extends Group {
	create(): void {
		//subclasses build their contents here
	}

	onPause(): void {
		//nothing by default
	}

	onResume(): void {
		//nothing by default
	}

	override camera(): Camera {
		return Camera.main;
	}

	onBackPressed(): void {
		//subclasses decide where back goes
	}
}
