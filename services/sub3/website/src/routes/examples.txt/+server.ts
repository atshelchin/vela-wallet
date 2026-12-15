import { sources } from '#lib/docs/examples.ts';
import { SITE } from '#lib/config.ts';
import { GUIDE_SITE } from '#lib/docs/prompt.ts';
import { SANDBOX_SITE } from '#lib/docs/sites.ts';

export const prerender = true;
export function GET() {
	const intro = `# sub3 examples

Integration guide (read first): ${GUIDE_SITE}/llms.txt
Create your handle and product in the dashboard first (sandbox: ${SANDBOX_SITE}/dashboard)
Runnable Node app: ${SITE}/examples/node/README.md
Cloudflare Workers: ${SITE}/examples/cloudflare/README.md
Testing without a wallet (fake sub3 API): ${SITE}/examples/testing/README.md
An agent that buys by itself (x402; preview, sandbox only): ${SITE}/examples/agent/README.md
Optional, advanced: automate setup with the CLI: ${SITE}/examples/create-product.md

The Node app covers wallet sign-in (popup and redirect), checkout links, GET /v1/access with a short cache,
monthly allowance per cycle.id, upgrades, lifetime items, and credit packs fulfilled once from GET /v1/orders.
Its rules name no item keys, so it runs with any product. Copy node/sub3.mjs (server) and node/public/sub3.js
(browser) into your app; ledger.mjs is an example store.

Files:
`;
	return new Response(
		intro +
			Object.keys(sources)
				.map((key) => `${SITE}/examples/${key}`)
				.join('\n') +
			'\n',
		{ headers: { 'Content-Type': 'text/plain; charset=utf-8' } }
	);
}
