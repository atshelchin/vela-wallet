import init, { initSync } from './generated/wasm/elume_core_wasm.js';

export { InspectCore, WaitlistCore, WaitlistJoinCore } from './generated/wasm/elume_core_wasm.js';

let ready: Promise<void> | undefined;

/**
 * Instantiates the core's wasm, once per realm (a page, or a Worker isolate).
 * Await it before constructing any `*Core` class.
 *
 * - Browser: streams and compiles the `.wasm` asset Vite emits.
 * - Server: the Worker cannot compile wasm at runtime, so it receives the
 *   module pre-compiled (vite/wasm-module.ts) and instantiates it synchronously.
 */
export function loadCore(): Promise<void> {
	ready ??= (
		import.meta.env.SSR
			? import('./wasm-module.ts').then(({ default: module }) => void initSync({ module }))
			: init().then(() => undefined)
	).catch((error: unknown) => {
		ready = undefined; // let a later call retry (e.g. after a network blip)
		throw error;
	});
	return ready;
}
