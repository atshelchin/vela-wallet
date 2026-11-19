// The app's routes, shared by the Node server (server.mjs) and the Cloudflare Worker (../cloudflare): sign-in,
// a tier with a monthly allowance and an upgrade, a lifetime item, and credit packs. `db` is the ledger
// (sqlite.mjs on Node, ledgerOn in a Durable Object); `header(name)` reads a lowercase request header.
import { actionCost, allowanceFor, entitlements, premiumLevel } from './config.mjs';
import { balances, finish, problem, reserve } from './ledger.mjs';
import { afterCheckout, getAccess, purchaseLinks, sub3, syncPacks, verifySession } from './sub3.mjs';

// Takes what an action costs (`take` is the ledger's reserve; `items` reads the product's active items).
// When the balance is short, packs paid for outside this page are credited first (an agent's x402 purchase,
// another device), so a caller who has just paid is served on the retry. If it is still short, the 402 says
// where an agent can buy more, and how many payments are still confirming: wait for those, never pay again.
async function charge(config, db, user, items, take) {
	try {
		return take();
	} catch (error) {
		if (error.status !== 402) throw error;
	}
	const { pending } = await syncPacks(config, db, user);
	try {
		return take();
	} catch (error) {
		if (error.status !== 402) throw error;
		const purchase = await purchaseLinks(config, await items(), user);
		throw Object.assign(error, { details: { code: 'payment_required', pending, purchase } });
	}
}

export function createApp(config, db) {
	let catalog;

	// The product's active items, from GET /v1/products, at most a minute old.
	async function activeItems() {
		if (!catalog || Date.now() - catalog.at > 60_000)
			catalog = { at: Date.now(), product: await sub3(config, `/v1/products/${config.product}`) };
		return catalog.product.items.filter((item) => item.active);
	}

	// The user's state for the page: their access, allowance left in this cycle and purchased credits.
	// `sub3` is sub3's own answer (GET /v1/access), returned so the page can show where each number comes from.
	async function account(user, { fresh = false } = {}) {
		const access = await getAccess(config, user, { fresh });
		const can = entitlements(access);
		// balances() replaces the tier's allowance with what is left of it in this cycle.
		return { user, ...can, ...balances(db, user, can.cycle, can.allowance), sub3: access };
	}

	return async function route({ method, path, header, body }) {
		// Your logo on sub3's sign-in and checkout pages: any site that opens them serves this file naming the
		// merchant (it need not be the merchant's own website; never change the merchant's url for it).
		if (method === 'GET' && path === '/.well-known/sub3.json')
			return { merchant: config.product.split('/')[0], logo: '/logo.svg' };
		if (method === 'GET' && path === '/api/config') {
			const items = await activeItems();
			return {
				site: config.site,
				api: config.api, // where an agent signs in (POST /v1/auth/…); the same as `site` on sub3.dev
				environment: config.environment,
				// Set when one deployment serves both networks (examples/cloudflare): environment → its page.
				...(config.networks && { networks: config.networks }),
				product: config.product,
				items,
				// This app's own rules (config.mjs), shown on the page; sub3 knows nothing about them.
				rules: {
					allowances: Object.fromEntries(
						items
							.filter((item) => item.kind === 'tier')
							.map((item) => [item.key, allowanceFor(item.level).toString()])
					),
					actionCost: actionCost.toString(),
					premiumLevel
				}
			};
		}
		const token = /^Bearer (\S+)$/i.exec(header('authorization') ?? '')?.[1];
		if (!token) throw problem(401, 'Sign in first');
		const user = await verifySession(config, token);
		if (method === 'GET' && path === '/api/account') return account(user);
		if (method !== 'POST') throw problem(404, 'Not found');
		if (header('origin') && header('origin') !== config.origin) throw problem(403, 'Wrong origin');

		// After sign-in, after a checkout and on "Refresh": re-read sub3 and credit any paid packs.
		if (path === '/api/refresh') {
			const { pending } = body.order
				? await afterCheckout(config, db, user, body.order)
				: { pending: false };
			const packs = await syncPacks(config, db, user);
			return { ...(await account(user, { fresh: true })), pending, waiting: packs.pending };
		}

		if (path === '/api/run') {
			const can = entitlements(await getAccess(config, user));
			if (body.premium === true && !can.premium)
				throw problem(
					403,
					`The premium feature needs a tier of level ${premiumLevel} or higher, or any lifetime item`
				);
			if (typeof body.text !== 'string' || body.text.length > 1000) throw problem(400, 'Send text');
			const id = header('idempotency-key');
			if (!/^[\w-]{8,100}$/.test(id ?? '')) throw problem(400, 'Send an Idempotency-Key header');
			const input = { text: body.text, premium: body.premium === true, fail: body.fail === true };
			const op = await charge(config, db, user, activeItems, () =>
				reserve(db, user, id, input, actionCost, can.cycle, can.allowance)
			);
			if (!op.fresh) {
				if (op.state === 'reserved') throw problem(409, 'This action is still running');
				return op.result;
			}
			// Your paid work goes here. Pass `id` on to providers that accept an idempotency key.
			if (input.fail) {
				finish(db, user, id, { error: 'The action failed; nothing was charged' }, { failed: true });
				throw problem(422, 'The action failed; nothing was charged');
			}
			const result = { text: input.text.toUpperCase(), id, charged: op.charged };
			finish(db, user, id, result);
			return result;
		}
		throw problem(404, 'Not found');
	};
}
