import { gl } from './gl';

export function useDefault(): void {
	enable();
	setNormalMode();
}

export function enable(): void {
	gl().enable(gl().BLEND);
}

export function disable(): void {
	gl().disable(gl().BLEND);
}

/** colours overwrite each other, weighted by alpha */
export function setNormalMode(): void {
	gl().blendFunc(gl().SRC_ALPHA, gl().ONE_MINUS_SRC_ALPHA);
}

/** colours add to each other, eventually reaching pure white */
export function setLightMode(): void {
	gl().blendFunc(gl().SRC_ALPHA, gl().ONE);
}
