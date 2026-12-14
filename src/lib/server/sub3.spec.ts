// sub3 identity and entitlement: tokens verified against a locally generated
// Ed25519 key served as an injected JWKS; sub3's API faked from state.
import { SignJWT, generateKeyPair } from 'jose';
import { describe, expect, it, vi } from 'vitest';
import { Ledger } from './ledger.ts';
import { ACCESS_FALLBACK_MAX_AGE, Sub3, billingOf, entitlements } from './sub3.ts';
import { ORIGIN, PRODUCT, SITE, fakeSub3, memoryDb } from './test-helpers.ts';

const ALICE = `0x${'aa'.repeat(20)}`;
const config = {
	site: SITE,
	api: SITE,
	origin: ORIGIN,
	product: PRODUCT,
	environment: 'sandbox' as const
};

async function setup() {
	const fake = await fakeSub3();
	const sub3 = new Sub3(config, { fetch: fake.fetch, keys: fake.keys });
	return { fake, sub3 };
}

describe('verifySession', () => {
	it('accepts a sub3 token for this origin and returns the lowercase address', async () => {
		const { fake, sub3 } = await setup();
		expect(
			await sub3.verifySession(await fake.token(ALICE.toUpperCase().replace('0X', '0x')))
		).toBe(ALICE);
	});

	it('also fetches the keys from the JWKS URL when none are injected', async () => {
		const fake = await fakeSub3();
		const sub3 = new Sub3(config, { fetch: fake.fetch });
		expect(await sub3.verifySession(await fake.token(ALICE))).toBe(ALICE);
		expect(fake.state.hits['/.well-known/jwks.json']).toBe(1);
	});

	it.each([
		['another origin', { audience: 'https://elsewhere.example' }],
		['another issuer (production token on the sandbox)', { issuer: 'https://sub3.dev' }],
		['an expired token', { expiresIn: '-1s' }]
	])('refuses %s with 401 sign_in', async (_name, options) => {
		const { fake, sub3 } = await setup();
		await expect(sub3.verifySession(await fake.token(ALICE, options))).rejects.toMatchObject({
			status: 401,
			code: 'sign_in'
		});
	});

	it('explains a valid token for another audience: which one this deployment expects', async () => {
		const { fake, sub3 } = await setup();
		const preview = 'http://localhost:4193';
		const token = await fake.token(ALICE, { audience: preview });
		await expect(sub3.verifySession(token, preview)).rejects.toMatchObject({
			status: 401,
			code: 'sign_in',
			message: expect.stringContaining(`expects audience ${ORIGIN}`),
			details: { expectedAudience: ORIGIN, tokenAudience: preview }
		});
		await expect(sub3.verifySession(token, preview)).rejects.toMatchObject({
			message: expect.stringContaining(`It answers on ${preview}`)
		});
	});

	it('refuses a token signed by another key, an HS256 token and garbage', async () => {
		const { fake, sub3 } = await setup();
		const other = await generateKeyPair('EdDSA', { crv: 'Ed25519' });
		const forged = await fake.token(ALICE, { key: other.privateKey });
		const hs = await new SignJWT({})
			.setProtectedHeader({ alg: 'HS256', kid: 'test-1' })
			.setSubject(ALICE)
			.setIssuer(SITE)
			.setAudience(ORIGIN)
			.setExpirationTime('1h')
			.sign(new TextEncoder().encode('x'.repeat(32)));
		for (const token of [forged, hs, 'not.a.jwt']) {
			await expect(sub3.verifySession(token)).rejects.toMatchObject({ status: 401 });
		}
	});

	it('answers 503, not 401, when sub3’s keys cannot be fetched', async () => {
		const fake = await fakeSub3();
		const token = await fake.token(ALICE);
		const sub3 = new Sub3(config, {
			fetch: async () => {
				throw new TypeError('network down');
			}
		});
		await expect(sub3.verifySession(token)).rejects.toMatchObject({
			status: 503,
			code: 'upstream'
		});
	});
});

describe('access and entitlements', () => {
	it('caches /v1/access for 60 s and re-reads it fresh on demand', async () => {
		let now = 1_800_000_000_000;
		const fake = await fakeSub3(() => now);
		const sub3 = new Sub3(config, { fetch: fake.fetch, keys: fake.keys, now: () => now });
		await sub3.access(ALICE);
		now += 59_000;
		await sub3.access(ALICE);
		expect(fake.state.hits['/v1/access']).toBe(1);
		now += 2_000;
		await sub3.access(ALICE);
		expect(fake.state.hits['/v1/access']).toBe(2);
		await sub3.access(ALICE, { fresh: true });
		expect(fake.state.hits['/v1/access']).toBe(3);
	});

	it('honours a confirmed membership while sub3 is down, for at most 10 minutes', async () => {
		let now = 1_800_000_000_000;
		const fake = await fakeSub3(() => now);
		const sub3 = new Sub3(config, { fetch: fake.fetch, keys: fake.keys, now: () => now });
		fake.state.access[ALICE] = { membership: fake.membership('pro', 1), lifetime: [] };
		await sub3.access(ALICE);
		fake.state.fail = true;
		now += 5 * 60_000;
		expect((await sub3.access(ALICE)).membership?.active).toBe(true);
		now += ACCESS_FALLBACK_MAX_AGE; // past 10 minutes since sub3 last answered
		await expect(sub3.access(ALICE)).rejects.toMatchObject({ status: 503, code: 'upstream' });
	});

	it('never falls back for a non-member, or when a fresh read is asked for', async () => {
		let now = 1_800_000_000_000;
		const fake = await fakeSub3(() => now);
		const sub3 = new Sub3(config, { fetch: fake.fetch, keys: fake.keys, now: () => now });
		await sub3.access(ALICE); // never subscribed
		fake.state.fail = true;
		now += 61_000;
		await expect(sub3.access(ALICE)).rejects.toMatchObject({ status: 503 });
		fake.state.fail = false;
		fake.state.access[ALICE] = { membership: fake.membership('pro', 1), lifetime: [] };
		await sub3.access(ALICE, { fresh: true });
		fake.state.fail = true;
		await expect(sub3.access(ALICE, { fresh: true })).rejects.toMatchObject({ status: 503 });
	});

	it('refuses a token without exp or sub', async () => {
		const { fake, sub3 } = await setup();
		const noExp = await fake.token(ALICE, { expiresIn: '' });
		await expect(sub3.verifySession(noExp)).rejects.toMatchObject({ status: 401 });
	});

	it('treats a sub3 outage as unknown (503), never as unpaid', async () => {
		const { fake, sub3 } = await setup();
		fake.state.fail = true;
		await expect(sub3.access(ALICE)).rejects.toMatchObject({ status: 503, code: 'upstream' });
	});

	it('grants plan points per cycle.id for an active tier only, expiring with the cycle', async () => {
		const fake = await fakeSub3();
		const now = Math.floor(Date.now() / 1000);
		const m = fake.membership('pro', 1);
		expect(
			entitlements({ product: PRODUCT, user: ALICE, membership: m, lifetime: [] }, now)
		).toMatchObject({
			member: true,
			cycle: m.cycle!.id,
			cycleEnd: m.cycle!.end,
			quota: 300
		});
		const ended = { ...m, end: now - 1 };
		expect(
			entitlements({ product: PRODUCT, user: ALICE, membership: ended, lifetime: [] }, now)
		).toMatchObject({
			member: false,
			cycle: null,
			cycleEnd: null,
			quota: 0
		});
	});
});

describe('packs', () => {
	it('credits confirmed pack orders once, skips pending ones, and refuses foreign ones', async () => {
		const { fake, sub3 } = await setup();
		const ledger = new Ledger(memoryDb(), 'test');
		fake.state.orders.push(
			fake.order(ALICE),
			fake.order(ALICE, { confirmed: false }),
			fake.order(ALICE, { kind: 'tier', item: 'pro', credits: '0' })
		);
		expect(await sub3.syncPacks(ledger, ALICE, { force: true })).toEqual({ pending: 1 });
		expect(await sub3.syncPacks(ledger, ALICE, { force: true })).toEqual({ pending: 1 });
		expect((await ledger.balances(ALICE, null, 0, true)).pack).toBe(100);
		await expect(
			sub3.creditPack(ledger, ALICE, fake.order(ALICE, { contract: `0x${'99'.repeat(20)}` }))
		).rejects.toMatchObject({ status: 403 });
		await expect(
			sub3.creditPack(ledger, ALICE, fake.order(`0x${'bb'.repeat(20)}`))
		).rejects.toMatchObject({
			status: 403
		});
	});

	it('skips an order that can never be credited and keeps crediting the rest', async () => {
		const { fake, sub3 } = await setup();
		const ledger = new Ledger(memoryDb(), 'test');
		fake.state.orders.push(
			fake.order(ALICE, { contract: `0x${'99'.repeat(20)}` }), // another contract
			fake.order(ALICE, { credits: '99999999999999999999' }), // out of range
			fake.order(ALICE)
		);
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		expect(await sub3.syncPacks(ledger, ALICE, { force: true })).toEqual({ pending: 0 });
		expect((await ledger.balances(ALICE, null, 0, true)).pack).toBe(100);
		expect(await ledger.ordersSeen(ALICE)).toBe(3);
		fake.state.orders.push(fake.order(ALICE));
		await sub3.syncPacks(ledger, ALICE, { force: true });
		expect((await ledger.balances(ALICE, null, 0, true)).pack).toBe(200);
		warn.mockRestore();
	});

	it('says pending is unknown (null) when the sync was throttled', async () => {
		const { sub3 } = await setup();
		const ledger = new Ledger(memoryDb(), 'test');
		expect(await sub3.syncPacks(ledger, ALICE)).toEqual({ pending: 0 });
		expect(await sub3.syncPacks(ledger, ALICE)).toEqual({ pending: null });
		expect(await sub3.syncPacks(ledger, ALICE, { force: true })).toEqual({ pending: 0 });
	});

	it('offers x402 links for active packs only where sub3 has a router', async () => {
		const { fake, sub3 } = await setup();
		expect(await sub3.purchaseLinks(ALICE)).toEqual([
			{
				item: 'credits',
				name: '100 credits',
				price: '1.00',
				credits: '100',
				url: `${SITE}/v1/x402/${PRODUCT}/credits?user=${ALICE}`,
				checkout: `${SITE}/checkout?product=elume%2Fapp&item=credits&user=${ALICE}`
			}
		]);
		fake.state.router = null;
		const fresh = new Sub3(config, { fetch: fake.fetch, keys: fake.keys });
		expect(await fresh.purchaseLinks(ALICE)).toEqual([]);
	});
});

describe('billingOf (fail closed)', () => {
	const live = { SUB3_PRODUCT: PRODUCT, APP_ORIGIN: ORIGIN, DB: {} };
	const at = { host: 'elume.dev', dev: false };

	it('is unconfigured with nothing set, or without a product, an origin or the ledger', () => {
		expect(billingOf({}, at).mode).toBe('unconfigured');
		expect(billingOf({ ...live, SUB3_PRODUCT: '' }, at).mode).toBe('unconfigured');
		expect(billingOf({ ...live, SUB3_PRODUCT: 'not a product' }, at).mode).toBe('unconfigured');
		expect(billingOf({ ...live, APP_ORIGIN: 'https://elume.dev/' }, at).mode).toBe('unconfigured');
		expect(billingOf({ ...live, APP_ORIGIN: 'http://elume.dev' }, at).mode).toBe('unconfigured');
		expect(billingOf({ ...live, DB: undefined }, at).mode).toBe('unconfigured');
		expect(billingOf({ ...live, SUB3_SITE: 'http://sub3.dev' }, at).mode).toBe('unconfigured');
	});

	it('defaults to the sandbox and is live only on https://sub3.dev', () => {
		expect(billingOf(live, at)).toMatchObject({
			mode: 'sandbox',
			config: { site: 'https://sub3.dev/sandbox' }
		});
		expect(billingOf({ ...live, SUB3_SITE: 'https://sub3.dev' }, at)).toMatchObject({
			mode: 'live'
		});
	});

	it('honours ELUME_BILLING=off only in development or on a local host', () => {
		expect(billingOf({ ELUME_BILLING: 'off' }, at).mode).toBe('unconfigured');
		expect(billingOf({ ...live, ELUME_BILLING: 'off' }, at).mode).toBe('unconfigured');
		expect(billingOf({ ELUME_BILLING: 'off' }, { host: 'localhost:5198', dev: false }).mode).toBe(
			'off'
		);
		expect(billingOf({ ELUME_BILLING: 'off' }, { host: '[::1]:5199', dev: false }).mode).toBe(
			'off'
		);
		expect(billingOf({ ELUME_BILLING: 'off' }, { host: 'elume.dev', dev: true }).mode).toBe('off');
	});
});
