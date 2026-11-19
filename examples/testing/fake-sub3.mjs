// A fake sub3 API for testing your backend end to end without a wallet, a chain or a network. It serves what an
// integration reads from sub3 (the session keys, /v1/products, /v1/access and /v1/orders) from state your test
// sets, and mints session tokens exactly like sub3's /login does (EdDSA JWTs). No dependencies: Node 22+ only.
// With { x402: true } it also plays the part an agent talks to: sign-in by message (/v1/auth) and x402 purchase
// links (/v1/x402), which record an order as a real purchase would. It checks no signature and moves no money.
//
//   import { startFakeSub3 } from './fake-sub3.mjs';
//   const sub3 = await startFakeSub3({ product: 'acme/app', audience: 'http://localhost:3317' });
//   // point your backend at it: SUB3_API = sub3.api, SUB3_SITE = sub3.site (the token issuer)
//   const token = await sub3.token(user);                  // what the browser would send as Bearer
//   sub3.state.access[user] = { membership: sub3.membership('pro', 2), lifetime: [] };  // "the user paid"
//   sub3.state.orders.push(sub3.order({ user, item: 'credits', credits: '1000' }));      // a pack receipt
//   sub3.state.fail = true;                                // sub3 is down: every call answers 502
//   await sub3.close();
//
// Responses follow the API reference of https://sub3.dev/llms.txt (the fields an integration reads; real answers
// have more).
import { createServer } from 'node:http';
import { createHash, generateKeyPairSync, randomBytes, sign } from 'node:crypto';

const now = () => Math.floor(Date.now() / 1000);
const hex = (bytes) => `0x${randomBytes(bytes).toString('hex')}`;
const base64 = (value) => Buffer.from(JSON.stringify(value)).toString('base64'); // x402 headers
const base64url = (value) =>
	Buffer.from(typeof value === 'string' ? value : JSON.stringify(value)).toString('base64url');

/** Items like a product created in the dashboard. Pass your own `items` to match your real product. */
export const EXAMPLE_ITEMS = [
	{ key: 'basic', kind: 'tier', name: 'Basic', level: 1, price: '5.00', credits: '0', active: true },
	{ key: 'pro', kind: 'tier', name: 'Pro', level: 2, price: '20.00', credits: '0', active: true },
	{ key: 'old', kind: 'tier', name: 'Old', level: 1, price: '1.00', credits: '0', active: false },
	{ key: 'forever', kind: 'lifetime', name: 'Forever', level: 0, price: '99.00', credits: '0', active: true },
	{ key: 'credits', kind: 'pack', name: '1000 credits', level: 0, price: '5.00', credits: '1000', active: true }
];

/**
 * Starts the fake on a free local port.
 * @param {object} [options]
 * @param {string} [options.product] the product your backend sells, `handle/key`
 * @param {object[]} [options.items] its items (default EXAMPLE_ITEMS)
 * @param {string} [options.site] the token issuer your backend expects (its SUB3_SITE)
 * @param {string} [options.audience] your app's exact origin (its APP_ORIGIN), the default token audience
 * @param {number} [options.chainId]
 * @param {boolean} [options.x402] also offer sign-in by message and x402 purchase links, for tests with an agent.
 *   Stock x402 clients pay only tokens they know: use `chainId: 5042002` (Arc Testnet) with them.
 */
export async function startFakeSub3({
	product = 'acme/app',
	items = EXAMPLE_ITEMS,
	site = 'http://localhost:5317',
	audience = 'http://localhost:3317',
	chainId = 31337,
	x402 = false
} = {}) {
	const contract = `0x${'cc'.repeat(20)}`;
	const router = `0x${'dd'.repeat(20)}`;
	const token = '0x3600000000000000000000000000000000000000'; // USDC on Arc
	const { privateKey, publicKey } = generateKeyPairSync('ed25519');
	const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'fake-1', alg: 'EdDSA', use: 'sig' };

	// What your test controls. access: user (lowercase) → { membership, lifetime }; orders: receipts, any kind.
	const state = { fail: false, hits: { access: 0, orders: 0, products: 0 }, access: {}, orders: [] };

	/** A session token for `user`, as /login issues it. */
	function mint(user, { issuer = site, audience: aud = audience, expires = 3600 } = {}) {
		const header = { alg: 'EdDSA', typ: 'JWT', kid: jwk.kid };
		const payload = { sub: user.toLowerCase(), iss: issuer, aud, iat: now(), exp: now() + expires };
		const input = `${base64url(header)}.${base64url(payload)}`;
		return `${input}.${sign(null, Buffer.from(input), privateKey).toString('base64url')}`;
	}

	/** An active membership for /v1/access. */
	function membership(tier, level, { generation = 1, cycle = generation, days = 30 } = {}) {
		const id = (n) => `0x${n.toString(16).padStart(64, '0')}`;
		return {
			active: true,
			tier,
			tierId: id(level),
			level,
			start: now() - 100,
			end: now() + days * 86400,
			generation: String(generation),
			revision: String(generation),
			cycle: { id: id(cycle), index: '0', start: now() - 100, end: now() + 86400 }
		};
	}

	/** A receipt for /v1/orders. */
	function order(fields = {}) {
		const user = fields.user ?? `0x${'aa'.repeat(20)}`;
		return {
			payer: user,
			orderId: hex(32),
			product,
			productId: hex(32),
			item: 'credits',
			itemId: hex(32),
			kind: 'pack',
			action: 'purchase',
			user,
			units: 1,
			credits: '1000',
			amount: '5.00',
			amountUnits: '5000000',
			confirmed: true,
			chainId,
			contract,
			...fields
		};
	}

	// GET /v1/x402/<handle>/<key>/<item>?user=0x…: a quote (402), or with a PAYMENT-SIGNATURE header the purchase.
	function purchase(req, url, send) {
		const [handle, key, itemKey] = url.pathname.split('/').slice(3);
		const item = `${handle}/${key}` === product && items.find((i) => i.key === itemKey);
		if (!item) return send(404, { error: 'Not found', code: 'unknown_item' });
		if (!item.active) return send(409, { error: 'This item is not sold any more', code: 'item_inactive' });
		const user = (url.searchParams.get('user') ?? '').toLowerCase();
		const units = item.kind === 'lifetime' ? 1 : Number(url.searchParams.get('units') ?? 1);
		if (!/^0x[0-9a-f]{40}$/.test(user) || !Number.isInteger(units) || units < 1)
			return send(400, { error: 'Bad request', code: 'bad_request' });
		if (item.kind === 'lifetime' && state.access[user]?.lifetime.includes(item.key))
			return send(409, { error: 'Already owned', code: 'already_owned' });
		const amount = String(Math.round(Number(item.price) * 1e6) * units);
		const quote = (status, error, code) => {
			const terms = { kind: item.kind, item: item.key, units, beneficiary: user, refundTo: user, salt: hex(32) };
			const required = {
				x402Version: 2,
				error,
				resource: { url: api + url.pathname + url.search, description: item.name, mimeType: 'application/json' },
				accepts: [
					{
						scheme: 'exact',
						network: `eip155:${chainId}`,
						asset: token,
						amount,
						payTo: hex(20), // the real API derives this address from the order
						maxTimeoutSeconds: 300,
						extra: { name: 'USDC', version: '2', order: terms }
					}
				]
			};
			send(status, { ...required, code }, { 'PAYMENT-REQUIRED': base64(required) });
		};
		const header = req.headers['payment-signature'];
		if (!header) return quote(402, 'Payment required', 'payment_required');
		let payment;
		try {
			payment = JSON.parse(Buffer.from(header, 'base64').toString());
		} catch {
			return send(400, { error: 'Bad request', code: 'bad_request' });
		}
		const { accepted, payload } = payment;
		const terms = accepted?.extra?.order;
		const transfer = payload?.authorization;
		if (terms?.item !== item.key || terms.beneficiary !== user || terms.units !== units)
			return quote(402, 'The payment is for another order', 'order_mismatch');
		if (transfer?.to?.toLowerCase() !== accepted.payTo.toLowerCase() || transfer.value !== amount)
			return quote(402, 'The signed transfer cannot be used for this order', 'invalid_payment');
		// An order is bought at most once: the same payment again answers the same receipt.
		const orderId = `0x${createHash('sha256').update(JSON.stringify(terms)).digest('hex')}`;
		let receipt = state.orders.find((o) => o.orderId === orderId);
		const transaction = receipt ? null : hex(32);
		if (!receipt) {
			receipt = order({
				payer: router,
				orderId,
				user,
				item: item.key,
				kind: item.kind,
				units,
				credits: String(BigInt(item.credits) * BigInt(units)),
				amount: (Number(amount) / 1e6).toFixed(2),
				amountUnits: amount
			});
			state.orders.push(receipt);
			const access = (state.access[user] ??= { membership: null, lifetime: [] });
			if (item.kind === 'tier') access.membership = membership(item.key, item.level, { days: 30 * units });
			if (item.kind === 'lifetime') access.lifetime.push(item.key);
		}
		const settled = { success: true, transaction, network: `eip155:${chainId}`, payer: transfer.from };
		send(200, { ...receipt, transaction }, { 'PAYMENT-RESPONSE': base64(settled) });
	}

	const server = createServer(async (req, res) => {
		const url = new URL(req.url, 'http://fake');
		const q = Object.fromEntries(url.searchParams);
		const send = (status, body, headers = {}) =>
			res.writeHead(status, { 'content-type': 'application/json', ...headers }).end(JSON.stringify(body));
		const missing = (code) => send(404, { error: 'Not found', code });
		if (state.fail) return send(502, { error: 'Could not read the chain', code: 'unavailable' });
		const path = url.pathname;
		if (path === '/.well-known/jwks.json') return send(200, { keys: [jwk] });
		if (path === '/v1/network')
			return send(200, {
				environment: 'local',
				chainId,
				name: 'Fake',
				symbol: 'USDC',
				decimals: 6,
				token,
				contract,
				router: x402 ? router : null,
				confirmations: 1,
				testnet: true
			});
		if (x402 && path.startsWith('/v1/x402/')) return purchase(req, url, send);
		if (x402 && req.method === 'POST' && path === '/v1/auth/nonce')
			return send(200, {
				nonce: randomBytes(32).toString('hex'),
				issuedAt: new Date().toISOString().replace(/\.\d+Z$/, 'Z'),
				expiresAt: now() + 300,
				domain: new URL(site).host,
				uri: `${site}/login`
			});
		if (x402 && req.method === 'POST' && path === '/v1/auth/verify') {
			// The address and the site are read from the signed message; the signature itself is not checked.
			let text = '';
			for await (const chunk of req) text += chunk;
			const { message = '' } = JSON.parse(text || '{}');
			const address = /^(0x[0-9a-fA-F]{40})$/m.exec(message)?.[1];
			const origin = /^Resources:\n- (\S+)$/m.exec(message)?.[1];
			if (!address || !origin)
				return send(401, { error: 'Malformed sign-in message', code: 'unauthorized' });
			return send(200, {
				address,
				audience: origin,
				token: mint(address, { audience: origin }),
				expiresAt: now() + 3600
			});
		}
		if (path.startsWith('/v1/products/')) {
			state.hits.products++;
			if (path !== `/v1/products/${product}`) return missing('unknown_product');
			return send(200, { product, key: product.split('/')[1], items, chainId, contract });
		}
		if (path === '/v1/access') {
			if (q.product !== product) return missing('unknown_product');
			state.hits.access++;
			const user = (q.user ?? '').toLowerCase();
			const access = state.access[user] ?? { membership: null, lifetime: [] };
			return send(200, { product, user, ...access, chainId, contract, confirmed: true });
		}
		if (path === '/v1/orders') {
			state.hits.orders++;
			const user = (q.user ?? '').toLowerCase();
			const all = state.orders.filter((o) => o.user.toLowerCase() === user && o.product === q.product);
			const offset = Number(q.offset ?? 0);
			const orders = all.slice(offset, offset + Number(q.limit ?? 50));
			return send(200, {
				total: String(all.length),
				offset,
				limit: Number(q.limit ?? 50),
				nextOffset: String(offset + orders.length),
				orders
			});
		}
		const [, v1, orders, payer, orderId] = path.split('/');
		if (v1 === 'v1' && orders === 'orders' && payer && orderId) {
			const found = state.orders.find(
				(o) =>
					o.payer.toLowerCase() === payer.toLowerCase() &&
					o.orderId.toLowerCase() === orderId.toLowerCase()
			);
			return found ? send(200, found) : missing('unknown_order');
		}
		missing('not_found');
	});
	await new Promise((done) => server.listen(0, '127.0.0.1', done));
	const api = `http://127.0.0.1:${server.address().port}`;

	return {
		/** Your backend's SUB3_API. */
		api,
		/** Your backend's SUB3_SITE: the issuer of the tokens below. */
		site,
		product,
		state,

		/** A session token for `user`, as /login issues it. `expires` is in seconds from now (negative: expired). */
		token: async (user, options) => mint(user, options),

		/** An active membership for /v1/access. A new `cycle` number is a new allowance cycle (an upgrade). */
		membership,

		/** A receipt for /v1/orders (default: a confirmed pack of 1000 credits). Push it to `state.orders`. */
		order,

		close: () => new Promise((done) => server.close(done))
	};
}
