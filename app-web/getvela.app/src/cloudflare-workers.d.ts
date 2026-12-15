/**
 * The part of the Workers runtime module (`cloudflare:workers`) this site uses.
 * Since adapter-cloudflare 8 the bindings and `waitUntil` come from here, not
 * from `event.platform`; under `vite dev` the adapter backs it with Wrangler's
 * platform proxy.
 *
 * Declared by hand, not by `wrangler types`: the runtime's own declarations
 * replace DOM globals (`Response`, `WebAssembly`, …) for the whole program,
 * and this program is also the browser's. The types come from the module form
 * of `@cloudflare/workers-types`, which declares no globals.
 */
declare module 'cloudflare:workers' {
	type Workers = typeof import('@cloudflare/workers-types').CloudflareWorkersModule;

	/** The bindings this site's code reads: none today (the R2 bucket went with the bug report, spec 111 D18). */
	export const env: Record<string, never>;
	export const waitUntil: Workers['waitUntil'];
}
