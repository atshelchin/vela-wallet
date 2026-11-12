import { sources } from '#lib/docs/examples.ts';
import { SITE } from '#lib/config.ts';

export const prerender = true;
export function GET() {
	const intro = `# sub3 examples

Integration guide (read first): ${SITE}/llms.txt
Runnable Node app: ${SITE}/examples/node/README.md
Management CLI (merchant, products, items, stats, domain check): ${SITE}/sub3.mjs
CLI how-to: ${SITE}/examples/create-product.md

The Node app covers wallet sign-in (popup and redirect), checkout links, GET /v1/access with a short cache,
monthly allowance per cycle.id, upgrades, lifetime items, and credit packs fulfilled once from GET /v1/orders.
Copy node/sub3.mjs (server) and node/public/sub3.js (browser) into your app; ledger.mjs is an example store.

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
