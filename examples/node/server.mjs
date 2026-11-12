import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { configuration } from './config.mjs';
import { Ledger, problem } from './ledger.mjs';
import { Billing } from './sub3.mjs';

export function app(config) {
	const ledger = config.metered
		? new Ledger(config.database, `${config.environment}:${config.chain}:${config.product}`)
		: null;
	const billing = new Billing(config, ledger);
	const publicFiles = {
		'/': ['index.html', 'text/html'],
		'/app.js': ['app.js', 'text/javascript'],
		'/sub3.js': ['sub3.js', 'text/javascript']
	};
	const server = createServer(async (request, response) => {
		const reply = (status, body) => {
			response.writeHead(status, {
				'Content-Type': 'application/json',
				'Cache-Control': 'no-store'
			});
			response.end(JSON.stringify(body));
		};
		try {
			const url = new URL(request.url, config.origin);
			if (request.method === 'GET' && publicFiles[url.pathname]) {
				const [file, contentType] = publicFiles[url.pathname];
				const body = await readFile(new URL(`./public/${file}`, import.meta.url));
				response.writeHead(200, {
					'Content-Type': contentType,
					'Cache-Control': 'no-store',
					'Content-Security-Policy':
						"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'",
					'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
					'X-Content-Type-Options': 'nosniff'
				});
				response.end(body);
				return;
			}
			if (request.method === 'GET' && url.pathname === '/api/config') {
				await billing.ready();
				reply(200, {
					mode: config.mode,
					environment: config.environment,
					site: config.site,
					product: config.product,
					plans: billing.catalog(),
					cost: config.cost
				});
				return;
			}
			const user = await billing.userFrom(request);
			// Bearer sessions, no cookies: third-party pages cannot submit authenticated mutations by ordinary forms.
			if (
				request.method === 'POST' &&
				request.headers.origin &&
				request.headers.origin !== config.origin
			)
				throw problem(403, 'Origin mismatch');
			if (request.method === 'GET' && url.pathname === '/api/account') {
				reply(200, await billing.sync(user));
				return;
			}
			if (request.method === 'POST' && ['/api/sync', '/api/run'].includes(url.pathname)) {
				let raw = '';
				for await (const chunk of request) {
					raw += chunk;
					if (raw.length > 16_384) throw problem(413, 'Request is too large');
				}
				let input;
				try {
					input = JSON.parse(raw || '{}');
				} catch {
					throw problem(400, 'Expected JSON');
				}
				if (!input || typeof input !== 'object' || Array.isArray(input))
					throw problem(400, 'Expected an object');
				const state = await billing.sync(
					user,
					url.pathname === '/api/sync' ? input.order : undefined
				);
				if (url.pathname === '/api/sync') {
					reply(200, state);
					return;
				}
				if (config.mode === 'login') {
					reply(200, { user, message: 'This response belongs to your verified account.' });
					return;
				}
				if (!config.metered && !state.membership?.active)
					throw problem(403, 'An active subscription is required');
				if (input.premium === true && (!state.membership?.active || state.membership.tier < 2))
					throw problem(403, 'Upgrade to Pro to unlock this feature');
				if (typeof input.text !== 'string' || input.text.length > 1000)
					throw problem(400, 'Text must be at most 1000 characters');
				if (!config.metered) {
					if (input.fail === true) throw problem(422, 'Simulated business failure');
					reply(200, { text: input.text.toUpperCase() });
					return;
				}
				const id = request.headers['idempotency-key'];
				const operation = ledger.reserve(user, id, input, config.cost, undefined, state.membership);
				if (!operation.fresh) {
					reply(
						operation.state === 'reserved' ? 202 : operation.state === 'released' ? 422 : 200,
						operation.result ?? {
							pending: true,
							message: 'Operation is still processing; keep the same operation ID'
						}
					);
					return;
				}
				// Replace only this block with your business action. Send id as the downstream provider's idempotency key.
				let result;
				try {
					if (input.fail === true) throw new Error('Simulated business failure');
					result = { text: input.text.toUpperCase(), operationId: id };
				} catch {
					const result = {
						error: 'Action failed; reserved credits were returned',
						operationId: id
					};
					ledger.finish(user, id, result, true);
					reply(422, result);
					return;
				}
				// A persistence failure after successful work is unknown, not a known business failure to refund.
				ledger.finish(user, id, result);
				reply(200, result);
				return;
			}
			reply(404, { error: 'Not found' });
		} catch (error) {
			if (!response.headersSent)
				reply(error.status ?? 500, {
					error: error.status ? error.message : 'The request could not be completed'
				});
			else response.end();
			if (!error.status) console.error(error);
		}
	});
	server.on('close', () => ledger?.close());
	return { server, ledger, billing };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	const config = configuration();
	const { server } = app(config);
	server.listen(config.port, () =>
		console.log(`sub3 ${config.mode} demo: ${config.origin} (${config.environment})`)
	);
}
