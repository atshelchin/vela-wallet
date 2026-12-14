/**
 * Test doubles for the server specs (never imported by app code):
 * - `memoryDb`: the D1 calls the ledger makes, over node:sqlite, with the
 *   real migration applied and `batch` as one transaction, as D1 runs it;
 * - `fakeSub3`: sub3's API (access, network, products, orders, JWKS) from
 *   state a test sets, with session tokens minted like sub3's /login
 *   (EdDSA, its issuer, the app's audience). Modelled on sub3's own
 *   examples/testing/fake-sub3.mjs.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair, type JWK } from 'jose';
import type { SqlDb, SqlStatement } from './ledger.ts';
import type { Access, Item, Membership, Order } from './sub3.ts';

const MIGRATIONS = new URL('../../../migrations/', import.meta.url);

export function memoryDb(): SqlDb & { raw: DatabaseSync } {
	const db = new DatabaseSync(':memory:');
	for (const file of readdirSync(MIGRATIONS)
		.filter((f) => f.endsWith('.sql'))
		.sort()) {
		db.exec(readFileSync(new URL(file, MIGRATIONS), 'utf8'));
	}
	const statement = (sql: string, args: unknown[] = []): SqlStatement & { exec(): unknown } => ({
		bind: (...values: unknown[]) => statement(sql, values),
		first: async <T>() => (db.prepare(sql).get(...(args as never[])) ?? null) as T | null,
		all: async <T>() => ({ results: db.prepare(sql).all(...(args as never[])) as T[] }),
		run: async () => ({
			meta: { changes: Number(db.prepare(sql).run(...(args as never[])).changes) }
		}),
		exec: () => ({ meta: { changes: Number(db.prepare(sql).run(...(args as never[])).changes) } })
	});
	return {
		raw: db,
		prepare: (sql) => statement(sql),
		async batch(statements) {
			db.exec('BEGIN IMMEDIATE');
			try {
				const results = statements.map((s) => (s as ReturnType<typeof statement>).exec());
				db.exec('COMMIT');
				return results;
			} catch (error) {
				db.exec('ROLLBACK');
				throw error;
			}
		}
	};
}

export const SITE = 'https://sub3.test/sandbox';
export const ORIGIN = 'https://elume.test';
export const PRODUCT = 'elume/app';
export const CONTRACT = '0x00000000000000000000000000000000000c0de1';
export const CHAIN_ID = 5042002;

export const ITEMS: Item[] = [
	{ key: 'pro', kind: 'tier', name: 'Pro', active: true, level: 1, price: '9.00', credits: '0' },
	{
		key: 'credits',
		kind: 'pack',
		name: '100 credits',
		active: true,
		level: 0,
		price: '1.00',
		credits: '100'
	},
	{
		key: 'old',
		kind: 'pack',
		name: 'Old pack',
		active: false,
		level: 0,
		price: '5.00',
		credits: '900'
	}
];

export interface FakeState {
	access: Record<string, { membership: Membership | null; lifetime: string[] }>;
	orders: Order[];
	router: string | null;
	fail: boolean;
	hits: Record<string, number>;
}

let orderSeq = 0;

export async function fakeSub3(now: () => number = () => Date.now()) {
	const { privateKey, publicKey } = await generateKeyPair('EdDSA', { crv: 'Ed25519' });
	const jwk: JWK = { ...(await exportJWK(publicKey)), kid: 'test-1', alg: 'EdDSA', use: 'sig' };
	const keys = createLocalJWKSet({ keys: [jwk] });
	const state: FakeState = {
		access: {},
		orders: [],
		router: '0x00000000000000000000000000000000000r0ute'.replace('r0ute', '0000'),
		fail: false,
		hits: {}
	};

	const fetch: typeof globalThis.fetch = async (input) => {
		const url = new URL(String(input instanceof Request ? input.url : input));
		const path = url.pathname.replace(/^\/sandbox/, '');
		state.hits[path] = (state.hits[path] ?? 0) + 1;
		const reply = (body: unknown, status = 200) => Response.json(body, { status });
		if (state.fail) return reply({ error: 'unavailable', code: 'unavailable' }, 502);
		if (path === '/.well-known/jwks.json') return reply({ keys: [jwk] });
		if (path === '/v1/network') {
			return reply({ chainId: CHAIN_ID, contract: CONTRACT, router: state.router, sources: [] });
		}
		if (path === `/v1/products/${PRODUCT}`) return reply({ product: PRODUCT, items: ITEMS });
		const user = url.searchParams.get('user')?.toLowerCase() ?? '';
		if (path === '/v1/access') {
			const a = state.access[user] ?? { membership: null, lifetime: [] };
			const access: Access = { product: PRODUCT, user, ...a };
			return reply(access);
		}
		if (path === '/v1/orders') {
			const mine = state.orders.filter((o) => o.user.toLowerCase() === user);
			const offset = Number(url.searchParams.get('offset') ?? 0);
			const limit = Number(url.searchParams.get('limit') ?? 50);
			const page = mine.slice(offset, offset + limit);
			return reply({
				total: String(mine.length),
				offset,
				limit,
				nextOffset: String(offset + page.length),
				orders: page
			});
		}
		const one = /^\/v1\/orders\/(0x[0-9a-fA-F]{40})\/(0x[0-9a-fA-F]{64})$/.exec(path);
		if (one) {
			const order = state.orders.find(
				(o) => o.payer.toLowerCase() === one[1].toLowerCase() && o.orderId === one[2].toLowerCase()
			);
			return order ? reply(order) : reply({ error: 'unknown order', code: 'unknown_order' }, 404);
		}
		return reply({ error: 'not found', code: 'not_found' }, 404);
	};

	return {
		state,
		fetch,
		keys,
		/** A session token as sub3's /login issues it. */
		token: (
			user: string,
			{
				audience = ORIGIN,
				issuer = SITE,
				expiresIn = '7d',
				key = privateKey
			}: { audience?: string; issuer?: string; expiresIn?: string; key?: CryptoKey } = {}
		) => {
			const jwt = new SignJWT({})
				.setProtectedHeader({ alg: 'EdDSA', kid: 'test-1' })
				.setSubject(user.toLowerCase())
				.setIssuer(issuer)
				.setAudience(audience)
				.setIssuedAt(Math.floor(now() / 1000));
			// expiresIn '' leaves exp out (sub3 always sets it; elume requires it).
			return (expiresIn ? jwt.setExpirationTime(expiresIn) : jwt).sign(key);
		},
		membership(tier: string, level: number, cycleId = `0x${'c1'.repeat(32)}`): Membership {
			const t = Math.floor(now() / 1000);
			return {
				active: true,
				tier,
				level,
				start: t - 86_400,
				end: t + 29 * 86_400,
				cycle: { id: cycleId, index: '0', start: t - 86_400, end: t + 29 * 86_400 }
			};
		},
		order(user: string, overrides: Partial<Order> = {}): Order {
			orderSeq++;
			return {
				payer: user.toLowerCase(),
				orderId: `0x${orderSeq.toString(16).padStart(64, '0')}`,
				product: PRODUCT,
				item: 'credits',
				kind: 'pack',
				user: user.toLowerCase(),
				credits: '100',
				confirmed: true,
				chainId: CHAIN_ID,
				contract: CONTRACT,
				...overrides
			};
		}
	};
}
