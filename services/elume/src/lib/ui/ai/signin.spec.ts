/**
 * The AI panel's sign-in and price, from data: a 401 that names the
 * deployment's audience is said as such (never "expired"), a page on another
 * origin offers no sign-in, a real expiry stays "expired"; one explanation's
 * price is the server's single figure in points, else nothing.
 */
import { describe, expect, it } from 'vitest';
import { unauthorized, wrongOrigin } from '#lib/account/session.svelte.ts';
import type { Config } from '#lib/account/types.ts';
import { explainPoints } from './explainer.svelte.ts';

const config = (over: Partial<Config> = {}): Config =>
	({
		billing: 'sandbox',
		sub3: {
			site: 'https://sub3.dev/sandbox',
			product: 'elume/app',
			loginUrl: 'https://sub3.dev/sandbox/login',
			audience: 'http://localhost:5188',
			requestOrigin: 'http://localhost:5188',
			originMismatch: false
		},
		ai: { enabled: true, provider: 'openrouter', writer: 'w', verifier: 'v' },
		prices: { perRequest: 1 },
		...over
	}) as Config;

describe('a 401', () => {
	it('naming the expected audience is that, not an expiry', () => {
		const n = unauthorized({
			code: 'sign_in',
			expectedAudience: 'http://localhost:5188',
			tokenAudience: 'http://localhost:4193'
		});
		expect(n).toMatchObject({ key: 'audience', expected: 'http://localhost:5188' });
	});
	it('without an audience hint is an expiry (and the explain path says so its way)', () => {
		expect(unauthorized({ code: 'sign_in' })).toEqual({ key: 'expired' });
		expect(unauthorized({}, 'explainExpired')).toEqual({ key: 'explainExpired' });
		expect(unauthorized(undefined)).toEqual({ key: 'expired' });
	});
});

describe('a page on another origin', () => {
	it('is told where to sign in, and offered no sign-in', () => {
		const c = config();
		c.sub3 = {
			...c.sub3!,
			requestOrigin: 'http://localhost:4193',
			originMismatch: true
		};
		expect(wrongOrigin(c)).toEqual({
			origin: 'http://localhost:4193',
			audience: 'http://localhost:5188'
		});
	});
	it('on the right origin signs in as usual', () => {
		expect(wrongOrigin(config())).toBeNull();
		expect(wrongOrigin(null)).toBeNull();
	});
});

describe('one explanation’s price', () => {
	it('is the server’s single figure, in points', () => {
		expect(explainPoints(config())).toBe(1);
		expect(explainPoints(config({ prices: { perRequest: 2 } }))).toBe(2);
	});
	it('is not shown when the data does not say it', () => {
		expect(explainPoints(config({ prices: {} as Config['prices'] }))).toBeNull();
		expect(explainPoints(null)).toBeNull();
	});
});
