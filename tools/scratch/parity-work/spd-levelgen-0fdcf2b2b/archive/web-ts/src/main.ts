import { Game } from './watabou/noosa/Game';
import * as Assets from './watabou/assets/Assets';
import { EngineDemoScene } from './demo/EngineDemoScene';

const canvas = document.getElementById('game');
if (!(canvas instanceof HTMLCanvasElement)) {
	throw new Error('the page is missing its game canvas');
}

function fail(err: unknown): void {
	console.error(err);

	//a failure before the first frame leaves a black page with nothing to go on, so say
	//what happened where it can actually be seen
	const message = document.createElement('pre');
	message.style.cssText =
		'position:fixed;inset:0;margin:0;padding:16px;color:#c66;background:#000;' +
		'font:12px/1.5 ui-monospace,Consolas,monospace;white-space:pre-wrap';
	message.textContent =
		'The game could not start.\n\n' + (err instanceof Error ? (err.stack ?? err.message) : String(err));
	document.body.appendChild(message);
}

//every image is decoded once here, so that everything afterwards can be synchronous
Assets.boot()
	.then(() => new Game(canvas as HTMLCanvasElement, EngineDemoScene).start())
	.catch(fail);
