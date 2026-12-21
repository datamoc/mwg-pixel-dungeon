import { Game } from '../noosa/Game';

export function speed(speed: number, acc: number): number {
	return acc !== 0 ? speed + acc * Game.elapsed : speed;
}

export function gate(min: number, value: number, max: number): number {
	if (value < min) return min;
	if (value > max) return max;
	return value;
}
