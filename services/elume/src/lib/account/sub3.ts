/**
 * sub3's hosted pages (https://sub3.dev/llms.txt): login and checkout, in a
 * popup (from a click) or, when the popup is blocked, by redirect. Every URL
 * comes from the server's config / account answers, which derive it from
 * `SUB3_SITE` (production or sandbox); nothing here names a site.
 */
import type { Sub3Result } from './types.ts';

export class PopupBlocked extends Error {
	constructor() {
		super('The popup was blocked.');
		this.name = 'PopupBlocked';
	}
}

/** The shell's own reasons a hosted page ended without a result (said in the reader's words). */
export const CLOSED = 'The window was closed';
export const CANCELLED = 'Cancelled';

/** Opens a hosted page in a popup and resolves with its result. Call from a click. */
export function openPopup(href: string): Promise<Sub3Result> {
	const url = new URL(href);
	const origin = url.origin;
	return new Promise((resolve, reject) => {
		const popup = window.open(url.href, 'sub3', 'popup,width=440,height=760');
		if (!popup) return reject(new PopupBlocked());
		const timer = setInterval(() => popup.closed && stop(new Error(CLOSED)), 500);
		function stop(error: Error | null, result?: Sub3Result) {
			clearInterval(timer);
			window.removeEventListener('message', receive);
			if (error) reject(error);
			else resolve(result ?? {});
		}
		function receive(event: MessageEvent) {
			if (event.origin !== origin || event.source !== popup) return;
			const message = (event.data ?? {}) as { type?: string; result?: Sub3Result; reason?: string };
			if (message.type === 'sub3:ready') popup!.postMessage({ type: 'sub3:hello' }, origin);
			if (message.type === 'sub3:result') stop(null, message.result);
			if (message.type === 'sub3:cancel') stop(new Error(message.reason || CANCELLED));
		}
		window.addEventListener('message', receive);
	});
}

/** The error for a result this page did not ask for. */
export const IGNORED = 'ignored';

const STATE = 'elume.sub3.state';
const STATE_PARAM = 'sub3state';

function randomState(): string {
	const bytes = crypto.getRandomValues(new Uint8Array(16));
	return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Leaves for the hosted page; sub3 comes back to this page with `#sub3=…`.
 * The return URL carries a fresh random state, also kept in sessionStorage:
 * a result is accepted only on a return that carries the same state, so a
 * link crafted elsewhere cannot sign this browser in (login CSRF).
 */
export function redirectTo(href: string): void {
	const state = randomState();
	sessionStorage.setItem(STATE, state);
	const back = new URL(location.href);
	back.hash = '';
	back.searchParams.set(STATE_PARAM, state);
	const url = new URL(href);
	url.searchParams.set('return', back.href);
	location.assign(url.href);
}

/**
 * After a redirect: the result in `#sub3=…` / `#sub3_error=…`, or null.
 * Clears the fragment and the state parameter. A result without the state
 * this browser set before leaving is refused.
 */
export function readRedirect(): { result: Sub3Result } | { error: string } | null {
	const url = new URL(location.href);
	const hash = new URLSearchParams(url.hash.slice(1));
	const returned = url.searchParams.get(STATE_PARAM);
	if (!hash.has('sub3') && !hash.has('sub3_error')) {
		if (returned) {
			url.searchParams.delete(STATE_PARAM);
			history.replaceState(history.state, '', url.pathname + url.search + url.hash);
		}
		return null;
	}
	const expected = sessionStorage.getItem(STATE);
	sessionStorage.removeItem(STATE);
	url.searchParams.delete(STATE_PARAM);
	history.replaceState(history.state, '', url.pathname + url.search);
	if (!expected || returned !== expected) {
		return { error: IGNORED };
	}
	if (hash.has('sub3_error')) return { error: hash.get('sub3_error') || CANCELLED };
	try {
		const base64 = hash.get('sub3')!.replace(/-/g, '+').replace(/_/g, '/');
		const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
		return { result: JSON.parse(new TextDecoder().decode(bytes)) as Sub3Result };
	} catch {
		return { error: 'The answer from sub3 could not be read' };
	}
}
