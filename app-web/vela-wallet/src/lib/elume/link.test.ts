/**
 * Spec 110 I3 on the web: "Explain with Elume" signs the account in — in the
 * person's press SignThis opens (its check already passed), the core's
 * EIP-4361 message is signed there as the wallet's own `personal_sign` on
 * Elume's chain, and the answer the core accepted becomes the account's
 * ERC-6492 signature in the exchange. SignThis is a stand-in window and
 * Elume a stand-in `fetch`; the core (wasm) runs for real.
 */
import '#lib/i18n/wasm-init.server.ts';
import { createHash, webcrypto } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { computeSafeAddressMulti } from '#lib/core/kernels.ts';
import { saveAccount } from '#lib/onboarding/core/storage.ts';
import type { Account } from '#lib/onboarding/generated/Account.ts';
import {
	openSignThisInPress,
	prepareSignThis,
	resetSignThisDoor,
	setSignThisDefaultDeps,
	signThisDoor,
	signThisSession,
	type SignThisDeps
} from '#lib/signing/signthis-handoff.svelte.ts';
import {
	elumeCredential,
	elumeDisconnectAccount,
	elumeLink,
	elumeSignedIn,
	elumeSignInInPress,
	type ElumeSignInOutcome
} from './link.svelte';

class MemoryStorage implements Storage {
	#map = new Map<string, string>();
	get length() {
		return this.#map.size;
	}
	clear() {
		this.#map.clear();
	}
	getItem(key: string) {
		return this.#map.get(key) ?? null;
	}
	key(index: number) {
		return [...this.#map.keys()][index] ?? null;
	}
	removeItem(key: string) {
		this.#map.delete(key);
	}
	setItem(key: string, value: string) {
		this.#map.set(key, value);
	}
}

const ORIGIN = 'https://signthis.getvela.app';
const H = '3226f51ea3223bd6b89af56cb2e9061fdcaa4f302c63467b993b12609bff6895';
const hexOf = (b: Uint8Array | ArrayBuffer) => Buffer.from(new Uint8Array(b)).toString('hex');

function der(raw: Uint8Array): Uint8Array {
	const int = (bytes: Uint8Array) => {
		let i = 0;
		while (i < bytes.length - 1 && bytes[i] === 0) i += 1;
		const t = bytes.slice(i);
		const body = t[0] & 0x80 ? [0, ...t] : [...t];
		return [0x02, body.length, ...body];
	};
	const r = int(raw.slice(0, 32));
	const s = int(raw.slice(32));
	return new Uint8Array([0x30, r.length + s.length, ...r, ...s]);
}

/** A `getvela.app` account: a real P-256 key, and the Safe it makes. */
async function account() {
	const pair = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
		'sign',
		'verify'
	]);
	const raw = new Uint8Array(await webcrypto.subtle.exportKey('raw', pair.publicKey));
	const credentialId = hexOf(webcrypto.getRandomValues(new Uint8Array(16)));
	const address = computeSafeAddressMulti([hexOf(raw)]).address;
	saveAccount({
		id: credentialId,
		name: 'Ann',
		address,
		public_key_hex: hexOf(raw),
		created_at_iso: '2026-11-30T00:00:00.000Z',
		keys: [
			{
				credential_id: credentialId,
				public_key_hex: hexOf(raw),
				name: 'Mac',
				transports: 'internal'
			}
		],
		sign_in_key: { credential_id: credentialId, method: 'platform', transports: 'internal' },
		signing_domain: 'getvela.app',
		signing_venue: { type: 'in_vela' }
	} as unknown as Account);
	return { pair, credentialId, address };
}

/** SignThis's answer to `requestText`, signed by `key` over its own `expect`. */
async function answerTo(requestText: string, key: CryptoKey, credentialId: string) {
	const request = JSON.parse(requestText) as { id: string; params: { expect: string } };
	const expect = Buffer.from(request.params.expect.slice(2), 'hex');
	const auth = Buffer.concat([
		createHash('sha256').update('getvela.app').digest(),
		Buffer.from([0x05, 0, 0, 0, 1])
	]);
	const client = Buffer.from(
		JSON.stringify({
			type: 'webauthn.get',
			challenge: expect.toString('base64url'),
			origin: ORIGIN,
			crossOrigin: false
		})
	);
	const signed = Buffer.concat([auth, createHash('sha256').update(client).digest()]);
	const raw = new Uint8Array(
		await webcrypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, signed)
	);
	return JSON.stringify({
		v: 1,
		id: request.id,
		requestHash: '0x' + createHash('sha256').update(requestText, 'utf8').digest('hex'),
		signer: { version: '0x' + H, rpId: 'getvela.app' },
		result: {
			challenge: '0x' + hexOf(expect),
			assertion: {
				credentialId: '0x' + credentialId,
				authenticatorData: '0x' + hexOf(auth),
				clientDataJSON: '0x' + hexOf(client),
				signature: '0x' + hexOf(der(raw)),
				userHandle: null,
				attachment: 'platform'
			}
		}
	});
}

/** A stand-in SignThis window, its messages, a clock. */
function signThis() {
	const sent: unknown[] = [];
	let handler: ((event: MessageEvent) => void) | null = null;
	const win = {
		closed: false,
		postMessage: (message: unknown) => sent.push(message),
		focus: () => {},
		close() {
			this.closed = true;
		}
	};
	const deps: SignThisDeps = {
		fetch: (async () => new Response('the page', { status: 200 })) as typeof fetch,
		open: vi.fn(() => {
			win.closed = false;
			return win as unknown as Window;
		}),
		now: () => 1_800_000_000_000,
		listen: (h: (event: MessageEvent) => void) => {
			handler = h;
			return () => (handler = null);
		},
		sha256: async () => H,
		randomHex: (n: number) => '01'.repeat(n),
		probe: async () => true,
		setInterval: () => 0,
		clearInterval: () => {},
		setTimeout: () => 0,
		clearTimeout: () => {}
	};
	const from = (data: unknown) =>
		handler?.({ data, origin: ORIGIN, source: win } as unknown as MessageEvent);
	const request = () =>
		(
			sent.find((m) => (m as { signthis?: string }).signthis === 'request') as
				{ request: string } | undefined
		)?.request ?? '';
	return { deps, win, from, request };
}

/** Elume, stood in: the nonce, then the exchange (checked), then a removal. */
function elume(answer: (body: Record<string, string>) => Response = () => new Response('{}')) {
	const calls: { url: string; method: string; body: string | null; auth: string | null }[] = [];
	const fetch = vi.fn(async (url: string, init: RequestInit) => {
		const headers = (init.headers ?? {}) as Record<string, string>;
		calls.push({
			url,
			method: init.method ?? 'GET',
			body: (init.body as string | undefined) ?? null,
			auth: headers.authorization ?? null
		});
		if (url.endsWith('/api/v1/clients/nonce')) {
			return Response.json({
				nonce: '3f9c0a1b2c3d4e5f60718293a4b5c6d7',
				issuedAt: new Date(Date.now() - 1_000).toISOString(),
				expiresAt: new Date(Date.now() + 600_000).toISOString(),
				domain: 'elume.dev',
				uri: 'https://elume.dev',
				chainId: 5042002,
				version: '1'
			});
		}
		if (url.endsWith('/api/v1/clients')) return answer(JSON.parse(String(init.body)));
		return Response.json({ client_id: 'cl_x', removed: true });
	});
	return { fetch, calls };
}

beforeEach(() => {
	const location = {
		protocol: 'https:',
		hostname: 'getvela.app',
		origin: 'https://wallet.getvela.app'
	};
	vi.stubGlobal('localStorage', new MemoryStorage());
	vi.stubGlobal('location', location);
	vi.stubGlobal('window', { location, PublicKeyCredential: function () {} });
	vi.stubGlobal('PublicKeyCredential', function () {});
	vi.stubGlobal('navigator', {
		credentials: { get: () => Promise.reject(new Error('the wallet asks no passkey itself')) }
	});
	resetSignThisDoor();
	elumeLink.signingIn = null;
	elumeLink.failedFor = null;
	elumeLink.justSignedIn = null;
});

afterEach(() => {
	vi.unstubAllGlobals();
	setSignThisDefaultDeps(undefined);
	resetSignThisDoor();
	signThisSession.current = null;
});

describe('signing in to Elume (spec 110 I3)', () => {
	it('opens SignThis in the press, signs the core’s message on Elume’s chain, keeps the credential', async () => {
		const { pair, credentialId, address } = await account();
		const s = signThis();
		setSignThisDefaultDeps(s.deps);
		await prepareSignThis(s.deps);
		expect(signThisDoor.phase).toBe('ready');
		const e = elume((body) =>
			Response.json({
				client_token: 'elume_ct_Tok3n',
				client_id: 'cl_0123456789abcdef',
				address: address.toLowerCase(),
				expires_at: new Date(Date.now() + 90 * 86_400_000).toISOString(),
				echo: body
			})
		);
		vi.stubGlobal('fetch', e.fetch);
		let outcome: ElumeSignInOutcome | null = null;
		expect(elumeSignInInPress(address, (o) => (outcome = o))).toBe(true);
		// Opened in the press, before anything was asked of Elume.
		expect(s.deps.open).toHaveBeenCalledTimes(1);
		expect(elumeLink.signingIn).toBe(address);
		await vi.waitFor(() => expect(signThisSession.current?.kind).toBe('elume'));
		s.from({ signthis: 'ready', v: 1 });
		const requestText = s.request();
		const request = JSON.parse(requestText);
		// The wallet's own personal_sign — no site — of the message, on Arc Testnet.
		expect(request.claims?.site).toBeUndefined();
		expect(requestText).toContain('5042002');
		const message = Buffer.from(
			JSON.stringify(request.params.challenge).match(/"0x([0-9a-f]{200,})"/)?.[1] ?? '',
			'hex'
		).toString('utf8');
		expect(message).toContain('elume.dev wants you to sign in with your Ethereum account:');
		expect(message).toContain('Let this Vela Wallet use your Elume account.');
		expect(message).toContain('Chain ID: 5042002');
		expect(message).toContain('urn:elume:label:Web');
		s.from({
			signthis: 'response',
			response: await answerTo(requestText, pair.privateKey, credentialId)
		});
		await vi.waitFor(() => expect(outcome).not.toBeNull());
		expect(outcome).toEqual({ kind: 'signed_in' });
		// Elume was asked for a nonce, then the exchange — nothing else.
		expect(e.calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
			'POST /api/v1/clients/nonce',
			'POST /api/v1/clients'
		]);
		const exchange = JSON.parse(e.calls[1].body ?? '{}');
		expect(Object.keys(exchange).sort()).toEqual(['installation', 'label', 'message', 'signature']);
		expect(exchange.message).toBe(message);
		expect(exchange.label).toBe('Web');
		expect(exchange.installation).toMatch(/^[A-Za-z0-9_-]{22}$/);
		expect(exchange.signature.endsWith('6492'.repeat(16))).toBe(true);
		expect(localStorage.getItem('vela.elume.installation')).toBe(exchange.installation);
		expect(elumeSignedIn(address)).toBe(true);
		expect(elumeCredential(address)?.client_token).toBe('elume_ct_Tok3n');
		expect(elumeLink.justSignedIn).toBe(address);
		expect(elumeLink.signingIn).toBeNull();

		// Disconnect: forgotten here first, then Elume asked to remove it with the client's own token.
		expect(await elumeDisconnectAccount(address)).toBe(true);
		expect(elumeCredential(address)).toBeNull();
		const removal = e.calls[2];
		expect(removal.method).toBe('DELETE');
		expect(new URL(removal.url).pathname).toBe('/api/v1/clients/cl_0123456789abcdef');
		expect(removal.auth).toBe('Bearer elume_ct_Tok3n');
	});

	it('opens nothing and asks nothing when SignThis cannot be opened', async () => {
		const { address } = await account();
		const e = elume();
		vi.stubGlobal('fetch', e.fetch);
		expect(signThisDoor.phase).not.toBe('ready');
		expect(elumeSignInInPress(address)).toBe(false);
		expect(e.calls).toEqual([]);
		expect(openSignThisInPress()).toBe(false);
	});

	it('the chain’s refusal keeps nothing and says so once', async () => {
		const { pair, credentialId, address } = await account();
		const s = signThis();
		setSignThisDefaultDeps(s.deps);
		await prepareSignThis(s.deps);
		const e = elume(
			() =>
				new Response('{"code":"sign_in","reason":"signature","chainId":5042002}', { status: 401 })
		);
		vi.stubGlobal('fetch', e.fetch);
		let outcome: ElumeSignInOutcome | null = null;
		elumeSignInInPress(address, (o) => (outcome = o));
		await vi.waitFor(() => expect(signThisSession.current?.kind).toBe('elume'));
		s.from({ signthis: 'ready', v: 1 });
		s.from({
			signthis: 'response',
			response: await answerTo(s.request(), pair.privateKey, credentialId)
		});
		await vi.waitFor(() => expect(outcome).not.toBeNull());
		expect(outcome).toEqual({ kind: 'failed', why: { kind: 'sign_in', detail: 'signature' } });
		expect(elumeSignedIn(address)).toBe(false);
		expect(elumeLink.failedFor).toBe(address);
	});
});
