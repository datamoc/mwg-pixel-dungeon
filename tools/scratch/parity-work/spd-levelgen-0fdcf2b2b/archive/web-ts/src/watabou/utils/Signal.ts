/** a listener returns true when it has handled the signal, which stops the dispatch */
export type SignalListener<T> = (t: T) => boolean;

export class Signal<T> {
	private listeners: SignalListener<T>[] = [];
	private readonly stackMode: boolean;

	constructor(stackMode = false) {
		this.stackMode = stackMode;
	}

	add(listener: SignalListener<T>): void {
		if (!this.listeners.includes(listener)) {
			if (this.stackMode) this.listeners.unshift(listener);
			else this.listeners.push(listener);
		}
	}

	remove(listener: SignalListener<T>): void {
		const i = this.listeners.indexOf(listener);
		if (i !== -1) this.listeners.splice(i, 1);
	}

	removeAll(): void {
		this.listeners.length = 0;
	}

	replace(listener: SignalListener<T>): void {
		this.removeAll();
		this.add(listener);
	}

	numListeners(): number {
		return this.listeners.length;
	}

	dispatch(t: T): void {
		//iterate a copy, and skip listeners a previous one removed mid-dispatch
		const list = this.listeners.slice();
		for (const listener of list) {
			if (this.listeners.includes(listener) && listener(t)) {
				return;
			}
		}
	}
}
