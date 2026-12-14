/**
 * The session kept in this browser, from data: sub3's `expiresAt` is Unix
 * seconds (`/v1/auth/verify`, the hosted login) and is kept in milliseconds;
 * a session kept in seconds still reads; one that is not a session, or is
 * over, is dropped with a notice that says so, never silently.
 */
import { describe, expect, it } from 'vitest';
import { epochMs, expiryOf, readSession } from './session.svelte.ts';

const NOW = Date.UTC(2026, 10, 21, 12);
const S = NOW / 1000;
const ADDRESS = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';
/** A JWT-shaped token whose payload holds `exp` (seconds); the signature is not read here. */
const jwt = (exp: number) =>
	`h.${btoa(JSON.stringify({ sub: ADDRESS, exp }))
		.replace(/\+/g, '-')
		.replace(/\//g, '_')
		.replace(/=+$/, '')}.sig`;

describe('a time', () => {
	it('in Unix seconds (as sub3 says it) reads as milliseconds', () => {
		expect(epochMs(S + 3600)).toBe(NOW + 3_600_000);
		expect(epochMs(String(S + 3600))).toBe(NOW + 3_600_000);
	});
	it('already in milliseconds, or an ISO date, reads as it is', () => {
		expect(epochMs(NOW)).toBe(NOW);
		expect(epochMs(new Date(NOW).toISOString())).toBe(NOW);
	});
	it('that is none is null', () => {
		for (const v of [undefined, null, '', 'soon', 0, -1, NaN, true, {}])
			expect(epochMs(v)).toBeNull();
	});
});

describe('a sub3 sign-in’s expiry', () => {
	it('is its expiresAt (seconds), in milliseconds', () => {
		expect(expiryOf({ token: 'opaque', expiresAt: S + 7 * 86400 }, NOW)).toBe(NOW + 7 * 86_400_000);
	});
	it('is the token’s exp when that comes first, or when there is no expiresAt', () => {
		expect(expiryOf({ token: jwt(S + 60), expiresAt: S + 3600 }, NOW)).toBe(NOW + 60_000);
		expect(expiryOf({ token: jwt(S + 60) }, NOW)).toBe(NOW + 60_000);
	});
	it('with neither, is a day (the server decides)', () => {
		expect(expiryOf({ token: 'opaque' }, NOW)).toBe(NOW + 86_400_000);
	});
});

describe('the session kept in this browser', () => {
	const kept = (over: Record<string, unknown> = {}) =>
		JSON.stringify({
			address: ADDRESS.toLowerCase(),
			token: 't',
			expiresAt: NOW + 60_000,
			...over
		});

	it('none kept: no session, nothing to say', () => {
		expect(readSession(null, NOW)).toEqual({ session: null, notice: null });
	});
	it('valid: kept, its expiry in milliseconds', () => {
		expect(readSession(kept(), NOW)).toEqual({
			session: { address: ADDRESS.toLowerCase(), token: 't', expiresAt: NOW + 60_000 },
			notice: null
		});
	});
	it('kept in seconds: still valid (never taken for 1970 and dropped)', () => {
		const { session, notice } = readSession(kept({ expiresAt: S + 60, address: ADDRESS }), NOW);
		expect(notice).toBeNull();
		expect(session).toEqual({
			address: ADDRESS.toLowerCase(),
			token: 't',
			expiresAt: NOW + 60_000
		});
	});
	it('over: dropped, and said as an expiry', () => {
		expect(readSession(kept({ expiresAt: NOW - 1 }), NOW)).toEqual({
			session: null,
			notice: { key: 'expired' }
		});
		expect(readSession(kept({ expiresAt: S - 1 }), NOW).notice).toEqual({ key: 'expired' });
	});
	it('not a session: dropped, and said ("Session invalid, please sign in again")', () => {
		for (const raw of [
			'{not json',
			'null',
			'"a string"',
			kept({ token: '' }),
			kept({ token: 42 }),
			kept({ address: 'vitalik.eth' }),
			kept({ address: undefined }),
			kept({ expiresAt: undefined }),
			kept({ expiresAt: 'soon' })
		])
			expect(readSession(raw, NOW), raw).toEqual({ session: null, notice: { key: 'invalid' } });
	});
});
