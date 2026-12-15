/**
 * The generic Crux shell: the one effect loop every app runs through.
 *
 * The shell holds no business state and makes no business decisions. It
 *   1. turns an `Event` into bytes and hands it to the core,
 *   2. performs each effect the core asks for and hands back the result,
 *   3. exposes the core's latest `ViewModel` as reactive `view`.
 *
 * `Render` is handled here; every other effect kind needs a handler. A handler
 * returns the effect's encoded output (sync or async) to resolve it, or
 * nothing for a fire-and-forget notification.
 */

/** What every `bridge!`-generated wasm class looks like (elume-core-wasm). */
export interface Bridge {
	update(event: Uint8Array): Uint8Array;
	resolve(id: number, output: Uint8Array): Uint8Array;
	view(): Uint8Array;
	free(): void;
}

/** Bincode in and out, from the app's generated types. */
export interface Codec<Event, Effect extends { kind: string }, View> {
	encodeEvent(event: Event): Uint8Array;
	decodeRequests(bytes: Uint8Array): { id: number; effect: Effect }[];
	decodeView(bytes: Uint8Array): View;
}

type Output = Uint8Array | Promise<Uint8Array> | void;

export type Handlers<Effect extends { kind: string }> = {
	[K in Exclude<Effect['kind'], 'Render'>]: (effect: Extract<Effect, { kind: K }>) => Output;
};

export class Shell<Event, Effect extends { kind: string }, View> {
	/** The core's latest view model. Reactive; replaced wholesale on each render. */
	view = $state.raw() as View;

	#bridge: Bridge;
	#codec: Codec<Event, Effect, View>;
	#handlers: Handlers<Effect>;
	// Bookkeeping, not UI state: deliberately not reactive.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity
	#inflight = new Set<Promise<void>>();
	#failures: unknown[] = [];
	#disposed = false;

	constructor(bridge: Bridge, codec: Codec<Event, Effect, View>, handlers: Handlers<Effect>) {
		this.#bridge = bridge;
		this.#codec = codec;
		this.#handlers = handlers;
		this.view = codec.decodeView(bridge.view());
	}

	dispatch(event: Event): void {
		this.#assertLive();
		this.#process(this.#bridge.update(this.#codec.encodeEvent(event)));
	}

	/**
	 * Resolves once no effect is in flight, including ones started by effects
	 * that finished meanwhile. Server code awaits this before reading `view`.
	 * Rejects if any effect handler failed.
	 */
	async settled(): Promise<void> {
		while (this.#inflight.size > 0) await Promise.all(this.#inflight);
		if (this.#failures.length > 0) {
			const failures = this.#failures.splice(0);
			throw failures.length === 1 ? failures[0] : new AggregateError(failures, 'effects failed');
		}
	}

	/** Frees the core. Answers that arrive afterwards are dropped. */
	dispose(): void {
		if (this.#disposed) return;
		this.#disposed = true;
		this.#bridge.free();
	}

	#process(requests: Uint8Array): void {
		for (const { id, effect } of this.#codec.decodeRequests(requests)) {
			if (effect.kind === 'Render') {
				this.view = this.#codec.decodeView(this.#bridge.view());
				continue;
			}
			const handler = this.#handlers[effect.kind as keyof Handlers<Effect>] as
				((effect: Effect) => Output) | undefined;
			if (!handler) throw new Error(`no handler for effect "${effect.kind}"`);

			const output = handler(effect);
			if (output === undefined) continue;
			if (output instanceof Uint8Array) {
				this.#process(this.#bridge.resolve(id, output));
				continue;
			}
			const task: Promise<void> = output
				.then((bytes) => {
					if (!this.#disposed) this.#process(this.#bridge.resolve(id, bytes));
				})
				.catch((error: unknown) => {
					this.#failures.push(error);
					console.error(`[core] effect "${effect.kind}" failed`, error);
				})
				.finally(() => this.#inflight.delete(task));
			this.#inflight.add(task);
		}
	}

	#assertLive(): void {
		if (this.#disposed) throw new Error('this core has been disposed');
	}
}

/** Bincode-encodes one value with its generated `serializeX` function. */
export function encodeWith<T, S extends { getBytes(): Uint8Array }>(
	makeSerializer: () => S,
	serialize: (value: T, serializer: S) => void
): (value: T) => Uint8Array {
	return (value) => {
		const serializer = makeSerializer();
		serialize(value, serializer);
		return serializer.getBytes();
	};
}
