/**
 * Simple or Pro (Contract 5): two renderings of the same report. Chosen
 * with the switch above the result (kept in localStorage), or by
 * `?mode=simple|pro` in the URL; Simple by default. The full-report aliases
 * (`?view=full`, `#full`, the tests' saved view) read as Pro.
 */
import { browser } from '$app/env';

export type Mode = 'simple' | 'pro';
const KEY = 'elume.mode';

export const isMode = (v: unknown): v is Mode => v === 'simple' || v === 'pro';

class ModeState {
	value: Mode = $state('simple');
	#started = false;

	/** Reads the URL, then the saved choice. */
	start() {
		if (!browser || this.#started) return;
		this.#started = true;
		const url = new URL(location.href);
		const hash = new URLSearchParams(url.hash.slice(1));
		const asked = url.searchParams.get('mode') ?? hash.get('mode');
		const view = url.searchParams.get('view') ?? hash.get('view');
		let saved: string | null = null;
		let full = false;
		try {
			saved = localStorage.getItem(KEY);
			full = sessionStorage.getItem('elume.view') === 'full';
		} catch {
			// Storage refused: Simple.
		}
		if (isMode(asked)) this.value = asked;
		else if (view === 'full' || view === 'evidence' || hash.has('full') || full) this.value = 'pro';
		else if (isMode(saved)) this.value = saved;
	}

	/** Switches, keeps the choice, and keeps a `?mode=` in the URL in step. */
	set(mode: Mode) {
		this.value = mode;
		if (!browser) return;
		try {
			localStorage.setItem(KEY, mode);
		} catch {
			// Not kept: it still applies here.
		}
		const url = new URL(location.href);
		if (url.searchParams.has('mode')) {
			url.searchParams.set('mode', mode);
			history.replaceState(history.state, '', url);
		}
	}
}

export const mode = new ModeState();
