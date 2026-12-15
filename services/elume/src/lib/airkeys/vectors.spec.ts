/**
 * AirKeys's own test vectors for `evm-sign` (src/lib/vendor/airkeys/evm-sign-vectors.json, vendored as is), copied unchanged from
 * the AirKeys repository (`core/wallet/tests/data/evm-sign-vectors.json`, worktree
 * airkeys-evm-sign, then uncommitted; SHA-256
 * 3706bc6239177e3028efd54ada0ee65a12d10bdacd789b34b6acb4ee9b35ef88, 2026-11-27). Their digests were
 * computed there by viem, ethers, SignThis's core and Foundry cast.
 *
 * Every valid request must read as valid here, with the vector's digest and digits, the facts the
 * phone states (kind, type, domain; a Safe transaction's to, value, operation, data length; a
 * message's length and whether it shows as text), and a derivation that checks. Every request the
 * phone refuses as a message must be refused here. Of those it refuses at review (the request is
 * valid, but not for this wallet), Elume can see only one: an address not spelled as the phone
 * derives it (EIP-55); whether `from` is this phone's account at that number only the phone knows.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { deriveAirKeys } from './derive.ts';
import { readAirKeys } from './read.ts';

interface Valid {
	name: string;
	what: string;
	request: string;
	digest: string;
	digits: string;
	phone: {
		kind: 'safe' | 'typedData' | 'message';
		primaryType?: string;
		domainName?: string;
		chainId?: string;
		verifyingContract?: string;
		to?: string;
		value?: string;
		operation?: number;
		dataBytes?: number;
		bytes?: number;
		shownAs?: 'text' | 'hex';
	};
}
interface Refused {
	name: string;
	why: string;
	stage: 'message' | 'review';
	request: string;
}

const FILE = path.resolve('src/lib/vendor/airkeys/evm-sign-vectors.json');
const V = JSON.parse(fs.readFileSync(FILE, 'utf8')) as {
	safeTxType: string;
	valid: Valid[];
	refused: Refused[];
};
const utf8 = (s: string) => new TextEncoder().encode(s);

describe('AirKeys evm-sign vectors: valid', () => {
	it('has them', () => {
		expect(V.valid.length).toBeGreaterThanOrEqual(16);
	});
	for (const v of V.valid)
		it(`${v.name}: ${v.what}`, () => {
			const r = readAirKeys(utf8(v.request));
			expect(r.stopped).toBe(null);
			expect(r.digest).toBe(v.digest);
			expect(r.digits).toBe(v.digits);
			const p = v.phone;
			if (p.kind === 'message') {
				expect(r.kind).toBe('message');
				expect(((r.message as string).length - 2) / 2).toBe(p.bytes);
				expect(r.messageText === null ? 'hex' : 'text').toBe(p.shownAs);
			} else {
				expect(r.kind).toBe('typed');
				expect(r.safeTx !== null).toBe(p.kind === 'safe');
				expect(r.primaryType).toBe(p.primaryType);
				expect(r.domain?.name ?? undefined).toBe(p.domainName);
				expect(r.domain?.chainId ?? undefined).toBe(p.chainId);
				expect(r.domain?.verifyingContract ?? undefined).toBe(p.verifyingContract?.toLowerCase());
			}
			if (p.kind === 'safe') {
				const s = r.safeTx!;
				expect(s.safe).toBe(p.verifyingContract!.toLowerCase());
				expect(s.chainId).toBe(p.chainId);
				expect(s.to).toBe(p.to!.toLowerCase());
				expect(s.value).toBe(p.value);
				expect(s.operation).toBe(p.operation);
				expect(s.dataBytes).toBe(p.dataBytes);
			}
			const d = deriveAirKeys(r);
			expect(d.kind === 'derived' && d.checks).toBe(true);
			expect(d.kind === 'derived' && d.shape).toBe(
				p.kind === 'safe' ? 'safe-tx' : p.kind === 'message' ? 'message' : 'typed-data'
			);
		});
});

describe('AirKeys evm-sign vectors: refused', () => {
	it('has them', () => {
		expect(V.refused.filter((v) => v.stage === 'message').length).toBeGreaterThanOrEqual(60);
	});
	for (const v of V.refused.filter((x) => x.stage === 'message'))
		it(`${v.name}: ${v.why}`, () => {
			const r = readAirKeys(utf8(v.request));
			expect(r.stopped).not.toBe(null);
			expect(r.digits).toBe(null);
			expect(deriveAirKeys(r)).toEqual({ kind: 'none' });
		});
	for (const v of V.refused.filter((x) => x.stage === 'review'))
		it(`${v.name} (the phone's own check): ${v.why}`, () => {
			const r = readAirKeys(utf8(v.request));
			if (v.name === 'fromLowercase') expect(r.stopped?.reason).toBe('bad_checksum');
			// Another wallet's account, or an index with another account's address: valid as a
			// message; only the phone, which derives its accounts, refuses it.
			else expect(r.stopped).toBe(null);
		});
});
