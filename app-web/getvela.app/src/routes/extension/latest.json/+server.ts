/**
 * `GET /extension/latest.json` — the release feed Vela's browser extension
 * read to say a newer version was out (spec 111 D8). The extension is retired
 * (D15): Vela is the web wallet, and there will be no newer version.
 *
 * Answered 410 Gone, as JSON, not redirected — as the desktop feed is
 * (`/desktop/releases/*`): what asks here is a program, and a redirect to an
 * HTML page would hand it a document it cannot read; 410 says the resource is
 * gone for good. A person is pointed at the page that says what to do: use
 * the web wallet with the same passkey.
 */
import type { RequestHandler } from './$types';

export const prerender = false;

export const GET: RequestHandler = () =>
	new Response(
		JSON.stringify({
			error: 'gone',
			reason:
				'The Vela browser extension is retired; there is no newer version. Use the web wallet at https://wallet.getvela.app and sign in with the same passkey.',
			page: 'https://getvela.app/docs/vela-extension'
		}),
		{
			status: 410,
			headers: {
				'Content-Type': 'application/json',
				'Access-Control-Allow-Origin': '*',
				'Cache-Control': 'public, max-age=86400'
			}
		}
	);
