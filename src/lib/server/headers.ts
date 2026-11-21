/**
 * Headers for every response (no node imports: runs in the Worker). Pages
 * other than /embed may not be framed; /embed is meant to be.
 */
export const COMMON_HEADERS: Readonly<Record<string, string>> = {
	'x-content-type-options': 'nosniff',
	'referrer-policy': 'no-referrer',
	'permissions-policy': 'camera=(self), microphone=(), geolocation=()',
	// sub3's popup sign-in posts back to window.opener: `same-origin` would cut it.
	'cross-origin-opener-policy': 'same-origin-allow-popups'
};

/** Sent as its own policy, so it adds to the page's CSP (browsers enforce both). */
export const NO_FRAMING_CSP = "frame-ancestors 'none'";

export const isEmbed = (pathname: string) =>
	pathname === '/embed' || pathname.startsWith('/embed/');

/** Adds the headers to a response, in place when it can, else on a copy. */
export function withSecurityHeaders(response: Response, pathname: string): Response {
	let out = response;
	try {
		apply(out.headers, pathname);
	} catch {
		// Immutable headers (a response passed through from fetch): copy it.
		out = new Response(response.body, response);
		apply(out.headers, pathname);
	}
	return out;
}

function apply(headers: Headers, pathname: string) {
	for (const [name, value] of Object.entries(COMMON_HEADERS)) headers.set(name, value);
	if (isEmbed(pathname)) {
		headers.delete('x-frame-options');
		return;
	}
	headers.set('x-frame-options', 'DENY');
	headers.append('content-security-policy', NO_FRAMING_CSP);
}
