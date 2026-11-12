// Which site opened a hosted page, as the browser says (never as the site claims), and handing the result back.
//
// Popup: the page announces itself to window.opener ({type: "sub3:ready"}); the opener answers
// ({type: "sub3:hello"}), and the answer's MessageEvent.origin is the site. The result goes back by postMessage to
// that origin only. Redirect: the site is the origin of the `return` URL, and the result is appended to it as
// `#sub3=<base64url JSON>`, so that it never reaches a server log. Direct: no site at all (a checkout link someone
// shared or pasted); only checkout allows it, and the result stays on the page.

export interface SiteContext {
	origin: string;
	mode: 'popup' | 'redirect' | 'direct';
	params: URLSearchParams;
	deliver(result: unknown): void;
	cancel(reason: string): void;
}

const HANDSHAKE_MS = 4_000;

function base64url(text: string): string {
	const bytes = new TextEncoder().encode(text);
	let binary = '';
	for (const b of bytes) binary += String.fromCharCode(b);
	return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function httpOrigin(url: string): string | null {
	try {
		const parsed = new URL(url);
		return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.origin : null;
	} catch {
		return null;
	}
}

/** The site that opened this page. With `direct`, a page opened by itself gets a context too: sub3's own origin,
 *  nothing to deliver to. Sign-in never allows it, because the session token is issued to a site. */
export async function siteContext({ direct = false } = {}): Promise<SiteContext> {
	const params = new URLSearchParams(location.search);
	const returnUrl = params.get('return');

	if (window.opener) {
		const origin = await new Promise<string | null>((resolve) => {
			const timer = setTimeout(() => resolve(null), HANDSHAKE_MS);
			window.addEventListener('message', function listen(event) {
				if (event.source !== window.opener || event.data?.type !== 'sub3:hello') return;
				clearTimeout(timer);
				window.removeEventListener('message', listen);
				resolve(httpOrigin(event.origin));
			});
			(window.opener as Window).postMessage({ type: 'sub3:ready' }, '*');
		});
		if (origin) {
			const send = (message: unknown) =>
				(window.opener as Window | null)?.postMessage(message, origin);
			return {
				origin,
				mode: 'popup',
				params,
				deliver(result) {
					send({ type: 'sub3:result', result });
					window.close();
				},
				cancel(reason) {
					send({ type: 'sub3:cancel', reason });
					window.close();
				}
			};
		}
	}

	if (returnUrl) {
		const origin = httpOrigin(returnUrl);
		if (origin) {
			const back = (fragment: string) => {
				const url = new URL(returnUrl);
				url.hash = fragment;
				location.assign(url.toString());
			};
			return {
				origin,
				mode: 'redirect',
				params,
				deliver: (result) => back(`sub3=${base64url(JSON.stringify(result))}`),
				cancel: (reason) => back(`sub3_error=${encodeURIComponent(reason)}`)
			};
		}
	}

	if (direct) {
		return {
			origin: location.origin,
			mode: 'direct',
			params,
			deliver: () => {},
			cancel: () => history.back()
		};
	}

	throw new Error(
		'Open this page from the site you are signing in to (as a popup, or with a return URL).'
	);
}
