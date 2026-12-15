/**
 * VELA-ACCOUNT-001 (the whitepaper's Appendix A) held to the web wallet.
 *
 * The Rust core is checked against `docs/spec/VELA-ACCOUNT-001/` by
 * `rust/crates/vela-core/tests/spec_account_001.rs`. What the web still does
 * itself is checked here against the same files: the contract addresses it
 * builds with, the user operation signature it assembles (the 12-byte window
 * prefix is added in TypeScript), the SafeOp and SafeMessage hashes, and the
 * WebAuthn options every passkey ceremony of its own asks the browser for
 * (a self-hosted wallet's; for `getvela.app` it asks none, spec 113).
 * A value that differs from the specification fails here.
 */
import '#lib/i18n/wasm-init.server.ts';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	ENTRY_POINT,
	MULTI_SEND,
	SAFE_4337_MODULE,
	SAFE_MODULE_SETUP,
	SAFE_PROXY_FACTORY,
	SAFE_SINGLETON,
	WEBAUTHN_SIGNER,
	fromHex
} from '#lib/core/kernels.ts';
import {
	buildEip1271Signature,
	buildUserOpSignature,
	calculateSafeOpHash,
	computeSafeMessageHash,
	extractClientDataFields,
	type UserOperation
} from './safe-transaction';
import {
	MAX_USER_NAME_BYTES,
	SIGNTHIS_ONLY,
	authenticate,
	encodeUserHandle,
	register,
	relyingPartyId,
	sign,
	signWithAny
} from '#lib/onboarding/core/passkey.ts';

const SPEC = join(import.meta.dirname, '../../../../../docs/spec/VELA-ACCOUNT-001');
const parameters = JSON.parse(readFileSync(join(SPEC, 'parameters.json'), 'utf8'));
const vectors = JSON.parse(readFileSync(join(SPEC, 'vectors.json'), 'utf8'));

const hex = (u: Uint8Array) =>
	'0x' +
	Array.from(u)
		.map((b) => b.toString(16).padStart(2, '0'))
		.join('');
const bytes = (h: string) => fromHex(h.replace(/^0x/, ''));

describe('the contracts the web builds with are the specified ones', () => {
	it('every address, exactly', () => {
		const c = parameters.contracts;
		expect(SAFE_PROXY_FACTORY).toBe(c.SafeProxyFactory.address);
		expect(SAFE_SINGLETON).toBe(c.SafeL2.address);
		expect(MULTI_SEND).toBe(c.MultiSend.address);
		expect(SAFE_4337_MODULE).toBe(c.Safe4337Module.address);
		expect(SAFE_MODULE_SETUP).toBe(c.SafeModuleSetup.address);
		expect(ENTRY_POINT).toBe(c.EntryPoint.address);
		expect(WEBAUTHN_SIGNER).toBe(c.SafeWebAuthnSharedSigner.address);
	});
});

describe('the user operation vector', () => {
	const v = vectors.userOperation;
	const op: UserOperation = {
		sender: v.sender,
		nonce: v.nonce,
		initCode: bytes(v.initCode),
		callData: bytes(v.callData),
		verificationGasLimit: BigInt(v.verificationGasLimit),
		callGasLimit: BigInt(v.callGasLimit),
		preVerificationGas: BigInt(v.preVerificationGas),
		maxFeePerGas: BigInt(v.maxFeePerGas),
		maxPriorityFeePerGas: BigInt(v.maxPriorityFeePerGas),
		paymasterAndData: new Uint8Array(0),
		validAfter: BigInt(v.validAfter),
		validUntil: BigInt(v.validUntil),
		signature: new Uint8Array(0)
	};

	it('hashes to the specified SafeOp hash', () => {
		expect(hex(calculateSafeOpHash(op, v.chainId))).toBe(v.safeOpHash);
	});

	it('assembles each signature byte for byte (window prefix, envelope, WebAuthn payload)', () => {
		for (const [i, a] of v.assertions.entries()) {
			const s = v.signatures[i];
			const clientDataJSON = new TextEncoder().encode(a.clientDataJSON);
			expect(extractClientDataFields(clientDataJSON)).toBe(a.clientDataFields);
			const args = [
				bytes(a.authenticatorData),
				a.clientDataFields,
				bytes(a.r),
				bytes(a.s),
				a.verifier
			] as const;
			expect(hex(buildEip1271Signature(...args)), a.label).toBe(s.contractSignature);
			expect(
				hex(
					buildUserOpSignature(
						{ validAfter: BigInt(v.validAfter), validUntil: BigInt(v.validUntil) },
						...args
					)
				),
				a.label
			).toBe(s.userOpSignature);
		}
	});

	it('wraps a site message in the specified SafeMessage', () => {
		const m = vectors.safeMessage;
		expect(hex(computeSafeMessageHash(bytes(m.originalHash), m.chainId, m.safe))).toBe(
			m.safeMessageHash
		);
	});
});

type Asked = {
	rp?: { id: string };
	user?: { id: Uint8Array };
	rpId?: string;
	pubKeyCredParams?: { type: string; alg: number }[];
	authenticatorSelection?: Record<string, unknown>;
	attestation?: string;
	userVerification?: string;
};

describe('the WebAuthn options are the specified ones', () => {
	let asked: Asked[] = [];
	/** The page's host: `getvela.app`'s, or a self-hosted wallet's own. */
	function at(hostname: string): void {
		const location = { protocol: 'https:', hostname };
		vi.stubGlobal('location', location);
		vi.stubGlobal('window', { location, PublicKeyCredential: function () {} });
	}
	beforeEach(() => {
		asked = [];
		const location = { protocol: 'https:', hostname: 'getvela.app' };
		vi.stubGlobal('location', location);
		vi.stubGlobal('window', { location, PublicKeyCredential: function () {} });
		vi.stubGlobal('PublicKeyCredential', function () {});
		const record = (options: { publicKey: Asked }) => {
			asked.push(options.publicKey);
			return Promise.reject(new DOMException('cancelled', 'NotAllowedError'));
		};
		vi.stubGlobal('navigator', { credentials: { get: record, create: record } });
	});
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	const w = parameters.webauthn;

	it('the relying party on wallet.getvela.app is the legacy one; every new passkey is signthis.getvela.app (spec 114)', () => {
		// The wallet's own host is under getvela.app — the legacy keys' rpId —
		// and asks the browser nothing for it (spec 113); new keys are
		// SignThis's own host's.
		expect(w.legacyRpIds).toContain(relyingPartyId());
		expect(w.rpId).toBe('signthis.getvela.app');
	});

	/*
	 * Spec 113: for `getvela.app` the wallet asks the browser nothing — SignThis
	 * makes and uses those passkeys (SIGNTHIS-PROTOCOL-001 §2, the same options).
	 * The wallet's own ceremonies are a self-hosted wallet's, for its own rpId,
	 * and ask what the specification asks.
	 */
	it('for getvela.app the wallet asks the browser nothing: every direct ceremony is refused', async () => {
		const refusals = await Promise.all([
			register('Ann', []).catch((e: Error) => e.message),
			authenticate().catch((e: Error) => e.message),
			sign('00'.repeat(32), 'aa01').catch((e: Error) => e.message),
			signWithAny('00'.repeat(32), [{ id: 'aa01' }]).catch((e: Error) => e.message)
		]);
		expect(refusals).toEqual([SIGNTHIS_ONLY, SIGNTHIS_ONLY, SIGNTHIS_ONLY, SIGNTHIS_ONLY]);
		at('wallet.getvela.app');
		await expect(authenticate()).rejects.toThrow(SIGNTHIS_ONLY);
		expect(asked).toEqual([]);
	});

	it('creating a passkey: ES256 only, discoverable, user verification, direct attestation', async () => {
		at('wallet.example.org');
		await register('Ann', []).catch(() => {});
		const created = asked.at(-1);
		expect(created?.rp?.id).toBe('wallet.example.org');
		expect(created?.pubKeyCredParams).toEqual(w.pubKeyCredParams);
		expect(created?.authenticatorSelection).toMatchObject({
			residentKey: w.residentKey,
			requireResidentKey: w.requireResidentKey,
			userVerification: w.userVerification
		});
		expect(created?.attestation).toBe(w.attestation);
		// user.id = UTF8(name) ‖ 0x00 ‖ UTF8(uuid-v4)
		const id = new TextDecoder().decode(created?.user?.id);
		expect(id).toMatch(
			/^Ann\0[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
		);
	});

	it("signing in: user verification required, for the page's own relying party", async () => {
		at('wallet.example.org');
		await authenticate().catch(() => {});
		expect(asked.at(-1)).toMatchObject({
			rpId: 'wallet.example.org',
			userVerification: w.userVerification
		});
	});

	it('the user handle fits WebAuthn’s 64 bytes at the longest name the wallet allows', () => {
		expect(MAX_USER_NAME_BYTES).toBe(w.maxNameBytes);
		const handle = new TextEncoder().encode(encodeUserHandle('x'.repeat(MAX_USER_NAME_BYTES)));
		expect(handle.length).toBe(w.userIdMaxBytes);
	});
});
