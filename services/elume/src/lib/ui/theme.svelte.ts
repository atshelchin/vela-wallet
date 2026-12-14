/** The colour theme: the system's, or one chosen with the toggle (kept in localStorage). */
import { browser } from '$app/env';

export type Theme = 'system' | 'light' | 'dark';
const KEY = 'elume.theme';

class ThemeState {
	value: Theme = $state('system');

	start() {
		if (!browser) return;
		const saved = localStorage.getItem(KEY);
		this.value = saved === 'light' || saved === 'dark' ? saved : 'system';
	}

	set(theme: Theme) {
		this.value = theme;
		const root = document.documentElement;
		if (theme === 'system') {
			delete root.dataset.theme;
			localStorage.removeItem(KEY);
		} else {
			root.dataset.theme = theme;
			localStorage.setItem(KEY, theme);
		}
	}

	next() {
		this.set(this.value === 'system' ? 'light' : this.value === 'light' ? 'dark' : 'system');
	}
}

export const theme = new ThemeState();
