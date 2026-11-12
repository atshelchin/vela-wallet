// A fake sub3 API for testing your backend end to end without a wallet, a chain or a network. It serves what an
// integration reads from sub3 (the session keys, /v1/products, /v1/access and /v1/orders) from state your test
// sets, and mints session tokens exactly like sub3's /login does (EdDSA JWTs). No dependencies: Node 22+ only.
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
// Responses follow https://sub3.dev/llms.txt section 6 (the fields an integration reads; real answers have more).
import { createServer } from 'node:http';
import { generateKeyPairSync, randomBytes, sign } from 'node:crypto';

const now = () => Math.floor(Date.now() / 1000);
const hex = (bytes) => `0x${randomBytes(bytes).toString('hex')}`;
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
 */
export async function startFakeSub3({
	product = 'acme/app',
	items = EXAMPLE_ITEMS,
	site = 'http://localhost:5317',
	audience = 'http://localhost:3317',
	chainId = 31337
} = {}) {
	const contract = `0x${'cc'.repeat(20)}`;
	const { privateKey, publicKey } = generateKeyPairSync('ed25519');
	const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'fake-1', alg: 'EdDSA', use: 'sig' };

	// What your test controls. access: user (lowercase) → { membership, lifetime }; orders: receipts, any kind.
	const state = { fail: false, hits: { access: 0, orders: 0, products: 0 }, access: {}, orders: [] };

	const server = createServer((req, res) => {
		const url = new URL(req.url, 'http://fake');
		const q = Object.fromEntries(url.searchParams);
		const send = (status, body) =>
			res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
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
				contract,
				confirmations: 1,
				testnet: true
			});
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
		async token(user, { issuer = site, audience: aud = audience, expires = 3600 } = {}) {
			const header = { alg: 'EdDSA', typ: 'JWT', kid: jwk.kid };
			const payload = { sub: user.toLowerCase(), iss: issuer, aud, iat: now(), exp: now() + expires };
			const input = `${base64url(header)}.${base64url(payload)}`;
			return `${input}.${sign(null, Buffer.from(input), privateKey).toString('base64url')}`;
		},

		/** An active membership for /v1/access. A new `cycle` number is a new allowance cycle (an upgrade). */
		membership(tier, level, { generation = 1, cycle = generation, days = 30 } = {}) {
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
		},

		/** A receipt for /v1/orders (default: a confirmed pack of 1000 credits). Push it to `state.orders`. */
		order(fields = {}) {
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
		},

		close: () => new Promise((done) => server.close(done))
	};
}
