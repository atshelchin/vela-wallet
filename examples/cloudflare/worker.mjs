// sub3 on Cloudflare Workers. Static pages are served from ../node/public; /api/* goes to one Durable Object per
// environment and product, which runs the shared routes (../node/app.mjs) on its own SQLite ledger. A Durable
// Object handles one request at a time between awaits, and every ledger change is one synchronous transaction,
// so credits are granted once and never spent twice.
import { DurableObject } from 'cloudflare:workers';
import { createApp } from '../node/app.mjs';
import { configuration } from '../node/config.mjs';
import { ledgerOn } from '../node/ledger.mjs';

const scopeOf = (config) => `${config.environment} ${config.api} ${config.product}`;

export class Ledger extends DurableObject {
	constructor(ctx, env) {
		super(ctx, env);
		const config = configuration(env);
		this.route = createApp(config, ledgerOn(ctx.storage, scopeOf(config)));
	}

	async fetch(request) {
		const url = new URL(request.url);
		try {
			const raw = request.method === 'POST' ? await request.text() : '';
			if (raw.length > 16_384) throw Object.assign(new Error('Request too large'), { status: 413 });
			let body = {};
			try {
				body = raw ? JSON.parse(raw) : {};
			} catch {
				throw Object.assign(new Error('Send JSON'), { status: 400 });
			}
			const result = await this.route({
				method: request.method,
				path: url.pathname,
				header: (name) => request.headers.get(name) ?? undefined,
				body: body ?? {}
			});
			return Response.json(result, { headers: { 'Cache-Control': 'no-store' } });
		} catch (error) {
			if (!error.status) console.error(error);
			return Response.json(
				{ error: error.status ? error.message : 'Something went wrong' },
				{ status: error.status ?? 500 }
			);
		}
	}
}

export default {
	fetch(request, env) {
		// Only /api/* and /.well-known/sub3.json reach the Worker (assets.run_worker_first); the rest is static.
		const config = configuration(env);
		if (new URL(request.url).pathname === '/.well-known/sub3.json') {
			// Answered here, not by the Durable Object: sub3 checks it with a short timeout.
			return Response.json(
				{ merchant: config.product.split('/')[0], logo: '/logo.svg' },
				{ headers: { 'Cache-Control': 'public, max-age=300' } }
			);
		}
		const ledger = env.LEDGER.get(env.LEDGER.idFromName(scopeOf(config)));
		return ledger.fetch(request);
	}
};
