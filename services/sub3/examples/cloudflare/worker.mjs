// sub3 on Cloudflare Workers. Static pages are served from ../node/public; /api/* goes to one Durable Object per
// environment and product, which runs the shared routes (../node/app.mjs) on its own SQLite ledger. A Durable
// Object handles one request at a time between awaits, and every ledger change is one synchronous transaction,
// so credits are granted once and never spent twice.
//
// Optional: with SUB3_SANDBOX_PATH (e.g. "/sandbox") a production deployment also serves the same app on the sub3
// sandbox under that path, for the same product: a demo that shows both networks. Each network has its own
// Durable Object (ledger) and its own sessions; nothing is shared between them.
import { DurableObject } from 'cloudflare:workers';
import { createApp } from '../node/app.mjs';
import { configuration } from '../node/config.mjs';
import { ledgerOn } from '../node/ledger.mjs';

const scopeOf = (config) => `${config.environment} ${config.api} ${config.product}`;

/** The networks this deployment serves: environment → its page. Null when it serves one. */
function networksOf(env) {
	const path = env.SUB3_SANDBOX_PATH;
	if (!path) return null;
	if ((env.SUB3_ENVIRONMENT ?? 'sandbox') !== 'production')
		throw new Error('SUB3_SANDBOX_PATH needs SUB3_ENVIRONMENT=production: the root serves production');
	if (!/^\/[a-z0-9-]+$/.test(path)) throw new Error('SUB3_SANDBOX_PATH must look like /sandbox');
	return { production: '/', sandbox: `${path}/` };
}

/** The configuration of one network: the deployment's own, or the sandbox's under SUB3_SANDBOX_PATH. */
function configFor(env, environment) {
	const networks = networksOf(env);
	return {
		...configuration(environment ? { ...env, SUB3_ENVIRONMENT: environment } : env),
		...(networks && { networks })
	};
}

export class Ledger extends DurableObject {
	async fetch(request) {
		// The Worker names the network; one Durable Object only ever serves the one it was created for.
		this.route ??= (() => {
			const config = configFor(this.env, request.headers.get('X-Sub3-Environment') || undefined);
			return createApp(config, ledgerOn(this.ctx.storage, scopeOf(config)));
		})();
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
				{ error: error.status ? error.message : 'Something went wrong', ...error.details },
				{ status: error.status ?? 500 }
			);
		}
	}
}

export default {
	fetch(request, env) {
		// Only /api/*, /.well-known/sub3.json and the sandbox path reach the Worker (assets.run_worker_first).
		const url = new URL(request.url);
		const sandboxPath = networksOf(env) && env.SUB3_SANDBOX_PATH;
		let environment;
		if (sandboxPath && (url.pathname === sandboxPath || url.pathname.startsWith(`${sandboxPath}/`))) {
			if (url.pathname === sandboxPath) return Response.redirect(`${url.origin}${sandboxPath}/`, 301);
			environment = 'sandbox';
			url.pathname = url.pathname.slice(sandboxPath.length);
		}
		const config = configFor(env, environment);
		if (url.pathname === '/.well-known/sub3.json') {
			// Answered here, not by the Durable Object: sub3 checks it with a short timeout. Both networks use the same
			// product, so the same merchant handle.
			return Response.json(
				{ merchant: config.product.split('/')[0], logo: '/logo.svg' },
				{ headers: { 'Cache-Control': 'public, max-age=300' } }
			);
		}
		if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(new Request(url, request));
		const ledger = env.LEDGER.get(env.LEDGER.idFromName(scopeOf(config)));
		const forwarded = new Request(url, request);
		forwarded.headers.set('X-Sub3-Environment', config.environment);
		return ledger.fetch(forwarded);
	}
};
