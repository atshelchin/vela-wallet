import { sources } from '#lib/docs/examples.ts';
import { SITE } from '#lib/config.ts';

export const prerender = true;
export function GET() {
	const intro = `# sub3 integration demos

Start: ${SITE}/examples/README.md
Runnable Node guide: ${SITE}/examples/node/README.md

Direct contract product creation: ${SITE}/examples/create-product.md

Profiles: login, subscription, lifetime, credits, hybrid.
Cases: renewal, full-price immediate upgrade, expiry/downgrade, lost callbacks, pending payments, idempotent fulfillment, concurrent spending and failed-action returns.

Read config.mjs first, then server.mjs and the modules needed by your profile.

`;
	return new Response(
		intro +
			Object.keys(sources)
				.map((key) => `${SITE}/examples/${key}`)
				.join('\n'),
		{
			headers: { 'Content-Type': 'text/plain; charset=utf-8' }
		}
	);
}
