// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	/** The legacy full report is built in (the e2e build; see vite.config.ts `define`). */
	const __ELUME_LEGACY_VIEW__: boolean;
	namespace App {
		// interface Error {}
		// interface Locals {}
		// interface PageData {}
		// interface PageState {}
	}
}

export {};
