/**
 * `/api/v1/inspect` with a SignThis request or an AirKeys `evm-sign` request (handed-requests.ts),
 * against the signers' own vectors:
 *
 * - every vector of SignThis's four conformance files (recipes, policy, policy2, accounts: the
 *   copy vendored in src/lib/vendor/signthis/vectors), as a request: the challenge Elume computes
 *   is the vector's `expect`, and the fingerprint is SPEC §4's (the first 4 bytes of the
 *   challenge, or of its SHA-256 when the top step is `text` or `packed`), worked out here from
 *   the vector alone; a recipe the page refuses is refused with the page's reason;
 * - SignThis's own whole requests (fixtures/signthis-requests.json: Vela Wallet's two requests and
 *   the channel vectors' sign-in), byte for byte;
 * - every valid vector of AirKeys's evm-sign file: the digest and the 8 digits the phone shows.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ALL, requestBytes, vector } from '#lib/signthis/fixtures.ts';
import { HANDED_FIELDS, airKeysRequest, handedRequest, type Handed } from './handed-requests.ts';
import { deriveAirKeys } from '#lib/airkeys/derive.ts';
import { readAirKeys } from '#lib/airkeys/read.ts';
import { Problem } from './problem.ts';

const b64 = (bytes: Uint8Array) => Buffer.from(bytes).toString('base64url');

/** SPEC §4: the fingerprint, from the vector's own expect and its top step. */
function fingerprintOf(expect: string, topOp: string): string {
	const bytes = Buffer.from(expect.slice(2), 'hex');
	const of =
		topOp === 'text' || topOp === 'packed'
			? crypto.createHash('sha256').update(bytes).digest()
			: bytes;
	return of.subarray(0, 4).toString('hex');
}

/** The handed request, or the 400 it is refused with. */
function hand(body: Record<string, unknown>): { ok: Handed } | { refused: Problem } {
	try {
		const h = handedRequest(body);
		if (!h) throw new Error('not handed');
		return { ok: h };
	} catch (error) {
		if (error instanceof Problem) return { refused: error };
		throw error;
	}
}

const blockOf = (r: { ok: Handed } | { refused: Problem }, field: 'signthis' | 'airkeys') =>
	('ok' in r ? r.ok.block[field] : r.refused.details[field]) as Record<string, unknown> | undefined;

describe('a SignThis request: every vector of SignThis’s four files', () => {
	const accepted = ALL.filter((v) => v.expect !== undefined);
	const refused = ALL.filter((v) => v.expect === undefined);
	it('holds the 421 vectors of the vendored copy', () => {
		expect(ALL.length).toBe(421);
		expect(accepted.length + refused.length).toBe(421);
	});
	for (const v of accepted)
		it(`${v.name}: the vector's challenge and its fingerprint`, () => {
			const top = (v.recipe as { op: string }).op;
			const r = hand({ signthis: b64(requestBytes(v.name)), fields: 'gist' });
			const block = blockOf(r, 'signthis')!;
			// Some recipes are refused by the page's policy (§5) though the evaluator builds them:
			// those come back refused, with the page's own reason.
			if ('refused' in r && (block?.stopped as { code?: string } | undefined)) {
				expect(r.refused.status).toBe(400);
				expect(['refused', 'malformed', 'unsupported']).toContain(
					(block.stopped as { code: string }).code
				);
				return;
			}
			expect(block.challenge).toBe(v.expect);
			expect(block.matches).toBe(true);
			expect(block.fingerprint).toBe(fingerprintOf(v.expect!, top));
			expect(block.fingerprintOf).toBe(top === 'text' || top === 'packed' ? 'sha256' : 'challenge');
			expect(block.requestHash).toBe(
				crypto.createHash('sha256').update(requestBytes(v.name)).digest('hex').replace(/^/, '0x')
			);
			if ('ok' in r) {
				// Explained: the engine request is in the body, its chain the signed one.
				expect(typeof r.ok.body.request).toBe('string');
				expect(r.ok.body.signthis).toBeUndefined();
				expect(r.ok.body.fields).toBe('gist');
			} else {
				expect(r.refused.status).toBe(400);
				expect(['not_explained', 'not_rebuilt']).toContain(block.reason);
			}
		});
	for (const v of refused)
		it(`${v.name}: refused as the signing page refuses it`, () => {
			const r = hand({ signthis: b64(requestBytes(v.name)) });
			expect('refused' in r).toBe(true);
			const block = blockOf(r, 'signthis')!;
			const stopped = block.stopped as { code: string; reason: string };
			expect(stopped.code).toBe(v.error === 'unsupported' ? 'unsupported' : v.error);
			if (v.reason !== undefined) expect(stopped.reason).toBe(v.reason);
		});
});

describe('a SignThis request: SignThis’s own requests, byte for byte', () => {
	const F = JSON.parse(
		fs.readFileSync(new URL('./fixtures/signthis-requests.json', import.meta.url), 'utf8')
	) as { requests: { name: string; request: string; expect: string }[] };
	for (const v of F.requests)
		it(`${v.name}: as base64url and as text, the same challenge and fingerprint`, () => {
			const bytes = new TextEncoder().encode(v.request);
			const top = (JSON.parse(v.request) as { params: { challenge: { op: string } } }).params
				.challenge.op;
			for (const given of [b64(bytes), v.request]) {
				const r = hand({ signthis: given });
				const block = blockOf(r, 'signthis')!;
				expect(block.challenge).toBe(v.expect);
				expect(block.fingerprint).toBe(fingerprintOf(v.expect, top));
				expect(block.requestHash).toBe(
					`0x${crypto.createHash('sha256').update(bytes).digest('hex')}`
				);
			}
		});
	it('Vela’s first send is explained as the Safe’s call, on the chain it signs (Gnosis, 100)', () => {
		const r = hand({ signthis: F.requests[0].request });
		expect('ok' in r).toBe(true);
		const h = (r as { ok: Handed }).ok;
		expect(h.body.chain).toBe('100');
		const block = h.block.signthis as Record<string, unknown>;
		expect(block).toMatchObject({ shape: 'safe-op', chain: '100', matches: true });
		expect(JSON.parse(block.request as string).method).toBe('eth_sendTransaction');
	});
	it('a text challenge (a sign-in) is read, its fingerprint given, and not explained', () => {
		const r = hand({ signthis: F.requests[2].request });
		expect('refused' in r).toBe(true);
		const block = blockOf(r, 'signthis')!;
		expect(block).toMatchObject({ reason: 'not_explained', why: 'text', fingerprintOf: 'sha256' });
	});
});

describe('a SignThis request: what is refused', () => {
	const name = 'vela/safeop-erc20-send';
	it('a request whose expect is not its challenge: mismatch, with the challenge built', () => {
		const r = hand({ signthis: b64(requestBytes(name, { expect: `0x${'11'.repeat(32)}` })) });
		const block = blockOf(r, 'signthis')!;
		expect(block).toMatchObject({
			reason: 'mismatch',
			matches: false,
			expect: `0x${'11'.repeat(32)}`
		});
		expect(block.challenge).toBe(vector(name).expect);
	});
	it('an unknown field: malformed, as the page says it', () => {
		const r = hand({ signthis: b64(requestBytes(name, { extra: { foo: 1 } })) });
		expect(blockOf(r, 'signthis')!.stopped).toMatchObject({
			code: 'malformed',
			reason: 'unknown_field'
		});
	});
	it('more than 1 MiB: too_large', () => {
		const big = {
			...JSON.parse(new TextDecoder().decode(requestBytes(name))),
			claims: { x: 'a'.repeat(1024 * 1024) }
		};
		const r = hand({ signthis: JSON.stringify(big) });
		expect(blockOf(r, 'signthis')!.stopped).toMatchObject({
			code: 'malformed',
			reason: 'too_large'
		});
	});
	it('not base64url, nor JSON text', () => {
		for (const signthis of ['eyJ2Ijox=', 'a b', '', 42]) {
			const r = hand({ signthis });
			expect('refused' in r && r.refused.details.field).toBe('signthis');
		}
	});
	it('with request, or with airkeys too: one of the three', () => {
		const signthis = b64(requestBytes(name));
		for (const body of [
			{ signthis, request: '{}' },
			{ signthis, airkeys: signthis }
		]) {
			const r = hand(body);
			expect('refused' in r && r.refused.message).toBe('Send one of request, signthis and airkeys');
		}
	});
	it('a chain other than the one signed is refused; the same one is taken', () => {
		const signthis = b64(requestBytes(name));
		const chain = (vector(name).recipe as { domain: { chainId: number } }).domain.chainId;
		expect('refused' in hand({ signthis, chain: chain + 1 })).toBe(true);
		const same = hand({ signthis, chain: `0x${chain.toString(16)}` });
		expect('ok' in same && same.ok.body.chain).toBe(String(chain));
	});
	it('a body without either is not handed', () => {
		expect(handedRequest({ request: '{}' })).toBeNull();
		expect(HANDED_FIELDS).toEqual(['signthis', 'airkeys']);
	});
});

describe('an AirKeys evm-sign request: every valid vector of AirKeys’s file', () => {
	const V = JSON.parse(
		fs.readFileSync(new URL('../vendor/airkeys/evm-sign-vectors.json', import.meta.url), 'utf8')
	) as {
		valid: {
			name: string;
			request: string;
			digest: string;
			digits: string;
			phone: { kind: string };
		}[];
		refused: { name: string; request: string; stage: string }[];
	};
	it('holds the vectors', () => expect(V.valid.length).toBeGreaterThanOrEqual(16));
	for (const v of V.valid)
		it(`${v.name}: the digest and the digits the phone shows`, () => {
			const r = hand({ airkeys: v.request });
			expect('ok' in r).toBe(true);
			const block = blockOf(r, 'airkeys')!;
			expect(block.digest).toBe(v.digest);
			expect(block.fingerprint).toBe(v.digits);
			expect(block.safeTxHash).toBe(v.phone.kind === 'safe' ? v.digest : null);
			const b = hand({ airkeys: b64(new TextEncoder().encode(v.request)) });
			expect(blockOf(b, 'airkeys')!.digest).toBe(v.digest);
			// The same engine request the /inspect page derives in the browser.
			const read = readAirKeys(new TextEncoder().encode(v.request));
			const page = deriveAirKeys(read);
			expect(page.kind).toBe('derived');
			if (page.kind === 'derived')
				expect(airKeysRequest(read)).toEqual({
					shape: page.shape,
					request: page.request,
					chain: page.chain,
					checks: true
				});
		});
	for (const v of V.refused.filter((x) => x.stage === 'message'))
		it(`${v.name}: refused, as the phone refuses it`, () => {
			const r = hand({
				airkeys: v.request.trimStart().startsWith('{')
					? v.request
					: b64(new TextEncoder().encode(v.request))
			});
			expect('refused' in r).toBe(true);
		});
});
