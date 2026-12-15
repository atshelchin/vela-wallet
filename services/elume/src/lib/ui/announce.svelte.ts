/**
 * One polite live region for the whole page (copy confirmations and the
 * like), so small actions are announced without each adding its own.
 */
import { i18n } from './i18n/index.svelte.ts';
class Announcer {
	message = $state('');
	#timer: ReturnType<typeof setTimeout> | undefined;

	say(message: string) {
		this.message = '';
		clearTimeout(this.#timer);
		// A fresh text node, so the same message twice is announced twice.
		queueMicrotask(() => (this.message = message));
		this.#timer = setTimeout(() => (this.message = ''), 4000);
	}
}

export const announcer = new Announcer();

export async function copyText(text: string, what: string): Promise<boolean> {
	try {
		await navigator.clipboard.writeText(text);
		announcer.say(i18n.t.common.copied(what));
		return true;
	} catch {
		announcer.say(i18n.t.common.copyFailed);
		return false;
	}
}
