/** Receiving and reading a SignThis request: by content, byte for byte, as the signing page reads it. */
import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { analyse } from '#lib/vendor/signthis/core/analyse.ts';
import { decodeFragment, encodeInspection } from '#lib/ui/deeplink.ts';
import {
	fromBase64Url,
	isSignThisShape,
	isSignThisText,
	readSignThis,
	signThisFragment,
	signThisInFragment
} from './read.ts';
import { requestBytes, requestFor, vector, VELA } from './fixtures.ts';

const b64 = (bytes: Uint8Array) => Buffer.from(bytes).toString('base64url');

describe('telling a SignThis request from what else Elume reads', () => {
	it('is the shape { v, method, params: { challenge, expect } }', () => {
		expect(isSignThisShape(requestFor(VELA.transfer))).toBe(true);
		expect(isSignThisShape({ ...requestFor(VELA.transfer), v: 2 })).toBe(true);
		expect(
			isSignThisShape({ method: 'personal_sign', params: ['0x00', '0x' + '11'.repeat(20)] })
		).toBe(false);
		expect(isSignThisShape({ request: requestFor(VELA.transfer) })).toBe(false);
		expect(isSignThisShape({ v: 1, method: 'get', params: { challenge: {} } })).toBe(false);
		expect(isSignThisText(new TextDecoder().decode(requestBytes(VELA.transfer)))).toBe(true);
		expect(isSignThisText('{"method":"eth_sendTransaction","params":[{}]}')).toBe(false);
	});

	it('reads the signing page’s own link: #r=<base64url(request bytes)>, the exact bytes', () => {
		const bytes = requestBytes(VELA.transfer);
		const got = signThisInFragment(`#r=${b64(bytes)}`);
		expect(got && Buffer.from(got).equals(Buffer.from(bytes))).toBe(true);
		expect(signThisFragment(bytes)).toBe(`r=${b64(bytes)}`);
		// Elume's own deep link is never taken for one, and it ignores the SignThis link (no `request`).
		const own = `#${encodeInspection({ request: '{"method":"personal_sign","params":["0x00","0x00"]}' })}`;
		expect(signThisInFragment(own)).toBeNull();
		expect(decodeFragment(`#r=${b64(bytes)}`)).toBeNull();
	});

	it('takes base64url strictly (no padding, no other alphabet, canonical)', () => {
		expect(fromBase64Url('QQ')).toEqual(new Uint8Array([0x41]));
		expect(fromBase64Url('QQ==')).toBeNull();
		expect(fromBase64Url('QR')).toBeNull();
		expect(fromBase64Url('Q+')).toBeNull();
	});
});

describe('the fingerprint', () => {
	it('of a text challenge is the start of its SHA-256, as SignThis’s analyse gives it', () => {
		const v = vector(VELA.signIn);
		const r = readSignThis(requestBytes(VELA.signIn));
		const sha = crypto
			.createHash('sha256')
			.update(Buffer.from(v.expect!.slice(2), 'hex'))
			.digest('hex');
		expect(r.view?.fingerprintOf).toBe('sha256');
		expect(r.view?.fingerprint).toBe(sha.slice(0, 8));
		expect(r.view?.fingerprint).toBe(analyse(v.recipe).view.fingerprint);
	});
	it('of a top-level packed challenge too', () => {
		const r = readSignThis(requestBytes('account/daimo-v2/userop-challenge-is-38-packed-bytes'));
		expect(r.view?.fingerprintOf).toBe('sha256');
	});
	it('is the same for a wrong expect: it is of the challenge built, not of expect', () => {
		const v = vector(VELA.transfer);
		const r = readSignThis(requestBytes(VELA.transfer, { expect: `0x${'00'.repeat(32)}` }));
		expect(r.view?.fingerprint).toBe(v.expect!.slice(2, 10));
	});
});

describe('reading it as the signing page does', () => {
	it('builds the challenge and finds it equal to expect', () => {
		const v = vector(VELA.transfer);
		const r = readSignThis(requestBytes(VELA.transfer));
		expect(r.stopped).toBeNull();
		expect(r.challenge).toBe(v.expect);
		expect(r.matches).toBe(true);
		expect(r.method).toBe('get');
		expect(r.reading?.wrappers.map((w) => w.kind)).toEqual(['SafeOp']);
		expect(r.prepared?.claims).toEqual([{ key: 'requester', display: 'Elume test' }]);
		expect(r.requestHash).toMatch(/^0x[0-9a-f]{64}$/);
		// The fingerprint SignThis defines (SPEC §4): the challenge's first 4 bytes when it is a hash.
		expect(r.view?.fingerprintOf).toBe('challenge');
		expect(r.view?.fingerprint).toBe(v.expect!.slice(2, 10));
	});

	it('a wrong expect: still builds and shows the challenge, says it differs (the page: mismatch)', () => {
		const v = vector(VELA.transfer);
		const wrong = v.expect!.slice(0, -1) + (v.expect!.endsWith('0') ? '1' : '0');
		const r = readSignThis(requestBytes(VELA.transfer, { expect: wrong }));
		expect(r.stopped).toBeNull();
		expect(r.challenge).toBe(v.expect);
		expect(r.expect).toBe(wrong);
		expect(r.matches).toBe(false);
		expect(r.reading?.substance.kind).toBe('actions');
		expect(r.prepared?.claims.length).toBe(1);
	});

	it('the rpId is the requester’s: never checked here (no wrong_rp)', () => {
		const r = readSignThis(requestBytes(VELA.personalSign, { rpId: 'example.com' }));
		expect(r.stopped).toBeNull();
		expect(r.rpId).toBe('example.com');
	});

	it('says why the page will not show it: malformed, unsupported, refused, with the reason', () => {
		const unknown = readSignThis(requestBytes(VELA.personalSign, { extra: { extra: true } }));
		expect(unknown.stopped).toEqual({
			code: 'malformed',
			reason: 'unknown_field',
			detail: 'extra'
		});
		expect(unknown.challenge).toBeNull();
		const v2 = readSignThis(
			new TextEncoder().encode(JSON.stringify({ ...requestFor(VELA.transfer), v: 2 }))
		);
		expect(v2.stopped?.code).toBe('unsupported');
		expect(v2.stopped?.reason).toBe('unknown_version');
		const refused = readSignThis(
			requestBytes('policy/refuse/delegatecall_target/random-address/safeop-executeUserOp')
		);
		expect(refused.stopped?.code).toBe('refused');
		expect(refused.stopped?.reason).toBe('delegatecall_target');
		expect(
			readSignThis(requestBytes('policy/refuse/no_expiry/safeop-validUntil-0')).stopped?.reason
		).toBe('no_expiry');
		const dup = readSignThis(new TextEncoder().encode('{"v":1,"v":1}'));
		expect(dup.stopped).toEqual({ code: 'malformed', reason: 'duplicate_key', detail: 'v' });
		expect(readSignThis(new Uint8Array([0xff])).stopped?.reason).toBe('bad_utf8');
	});

	it('a create: the new passkey’s name is the requester’s', () => {
		const r = readSignThis(requestBytes('sha256/abc', { method: 'create' }));
		expect(r.method).toBe('create');
		expect(r.matches).toBe(true);
		expect(r.prepared?.nameDisplay).toBe('Alice');
	});
});
