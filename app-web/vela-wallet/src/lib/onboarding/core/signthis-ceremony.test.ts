/**
 * Spec 110 step 3, the ceremonies on the web: a `getvela.app` sign-in (and
 * every other ceremony) goes to SignThis — the line and the button, the
 * window opened in that press, the core's request, the answer the core
 * accepted — and the wallet's own passkey call is not made. Off
 * `getvela.app` (a development host) the wallet's own call stays.
 *
 * The browser is stood in for; the core is real, and the passkey's
 * signature is a real P-256 signature over what an authenticator signs.
 */
import '#lib/i18n/wasm-init.server.ts';
import { createHash, webcrypto } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	resetSignThisDoor,
	setSignThisDefaultDeps,
	type SignThisDeps
} from '#lib/signing/signthis-handoff.svelte.ts';
import {
	createOnboardingExecutor,
	onSignThis,
	operationFailure,
	type OnboardingEffect
} from './executor';
import { setSignThisCeremonyDeps, signThisCeremony } from './signthis-ceremony.svelte';
import type { ShellOperation } from '../generated/ShellOperation';

const ORIGIN = 'https://signthis.getvela.app';
const H = '624cc5a61d77c893e058363f7b51bd8f0b465396b88aa7fdbfcc82d8dd5e131f';
const hexOf = (bytes: Uint8Array | ArrayBuffer) =>
	Buffer.from(new Uint8Array(bytes)).toString('hex');

let passkeyAsks = 0;

function host(hostname: string) {
	const location = { protocol: 'https:', hostname };
	vi.stubGlobal('location', location);
	vi.stubGlobal('window', { location, PublicKeyCredential: function () {} });
}

beforeEach(() => {
	passkeyAsks = 0;
	host('getvela.app');
	vi.stubGlobal('PublicKeyCredential', function () {});
	vi.stubGlobal('navigator', {
		userAgent: 'test',
		credentials: {
			get: () => {
				passkeyAsks += 1;
				return Promise.reject(new DOMException('cancelled', 'NotAllowedError'));
			},
			create: () => {
				passkeyAsks += 1;
				return Promise.reject(new DOMException('cancelled', 'NotAllowedError'));
			}
		}
	});
	resetSignThisDoor();
});

afterEach(() => {
	vi.unstubAllGlobals();
	setSignThisCeremonyDeps(undefined);
	setSignThisDefaultDeps(undefined);
	resetSignThisDoor();
	signThisCeremony.current = null;
});

function browser() {
	const sent: { message: unknown; origin: string }[] = [];
	let handler: ((event: MessageEvent) => void) | null = null;
	const win = {
		closed: false,
		postMessage: (message: unknown, origin: string) => sent.push({ message, origin }),
		focus: () => {},
		close() {
			this.closed = true;
		}
	};
	let ids = 0;
	const deps: SignThisDeps = {
		fetch: (async () => new Response('the page', { status: 200 })) as typeof fetch,
		open: vi.fn(() => win as unknown as Window),
		now: () => Date.now(),
		listen: (h) => {
			handler = h;
			return () => (handler = null);
		},
		sha256: async (bytes) => (new TextDecoder().decode(bytes) === 'the page' ? H : 'other'),
		randomHex: (n) => (++ids).toString(16).padStart(2 * n, '0'),
		setInterval: () => 0,
		clearInterval: () => {}
	};
	const from = (data: unknown, origin = ORIGIN) =>
		handler?.({ data, origin, source: win } as unknown as MessageEvent);
	const requestText = () =>
		(
			sent.find((s) => (s.message as { signthis?: string }).signthis === 'request')?.message as
				{ request: string } | undefined
		)?.request ?? '';
	return { deps, win, sent, from, requestText };
}

/** A sign-in's answer, as SignThis writes it: a real key's signature over what an authenticator signs. */
async function signInAnswer(
	requestText: string,
	key: CryptoKey,
	credentialId: string,
	origin = ORIGIN
) {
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
			origin,
			crossOrigin: false
		})
	);
	const raw = new Uint8Array(
		await webcrypto.subtle.sign(
			{ name: 'ECDSA', hash: 'SHA-256' },
			key,
			Buffer.concat([auth, createHash('sha256').update(client).digest()])
		)
	);
	const int = (b: Uint8Array) => {
		let i = 0;
		while (i < b.length - 1 && b[i] === 0) i += 1;
		const t = b.slice(i);
		const body = t[0] & 0x80 ? [0, ...t] : [...t];
		return [0x02, body.length, ...body];
	};
	const r = int(raw.slice(0, 32));
	const s = int(raw.slice(32));
	const der = new Uint8Array([0x30, r.length + s.length, ...r, ...s]);
	return JSON.stringify({
		v: 1,
		id: request.id,
		requestHash: '0x' + createHash('sha256').update(requestText, 'utf8').digest('hex'),
		signer: { version: '0x' + H, rpId: 'getvela.app' },
		result: {
			challenge: request.params.expect,
			assertion: {
				credentialId: '0x' + credentialId,
				authenticatorData: '0x' + hexOf(auth),
				clientDataJSON: '0x' + hexOf(client),
				signature: '0x' + hexOf(der),
				userHandle: '0x' + Buffer.from('Ann').toString('hex'),
				attachment: 'platform'
			}
		}
	});
}

const SIGN_IN: ShellOperation = { type: 'authenticate_passkey', method: 'platform', page: null };

function run(operation: ShellOperation) {
	const execute = createOnboardingExecutor({ prompt: async () => false, complete: async () => {} });
	const effect: OnboardingEffect = { id: 1, operation };
	return execute(effect, new AbortController().signal).catch((error: unknown) =>
		operationFailure(effect, error)
	);
}

describe('a getvela.app ceremony on the web goes to SignThis', () => {
	it('the rule is the core’s: SignThis for getvela.app, the named page as before, the host’s own keys elsewhere', () => {
		expect(onSignThis(SIGN_IN)).toBe(true);
		expect(
			onSignThis({ ...SIGN_IN, page: 'https://sign.example.com/' } as ShellOperation & {
				type: 'authenticate_passkey';
			})
		).toBe(false);
		host('localhost');
		expect(onSignThis(SIGN_IN)).toBe(false);
	});

	it('sign-in: the line and the button, SignThis opened in the press, the answer the core accepted — no passkey call here', async () => {
		const b = browser();
		setSignThisCeremonyDeps(b.deps);
		setSignThisDefaultDeps(b.deps);
		const running = run(SIGN_IN);
		await vi.waitFor(() => expect(signThisCeremony.current?.line).toBe('sign_in'));
		// Nothing opens before the press.
		expect(b.deps.open).not.toHaveBeenCalled();
		await vi.waitFor(() => {
			signThisCeremony.current?.press();
			expect(b.deps.open).toHaveBeenCalledWith(`${ORIGIN}/b/${H}/sign.html#ch=post`);
		});
		expect(signThisCeremony.current).toBeNull();
		await vi.waitFor(() => {
			b.from({ signthis: 'ready', v: 1 });
			expect(b.requestText()).not.toBe('');
		});
		const request = JSON.parse(b.requestText()) as {
			method: string;
			rpId: string;
			params: { challenge: { text?: string }; credentials?: unknown };
		};
		expect(request.method).toBe('get');
		expect(request.rpId).toBe('getvela.app');
		expect(request.params.credentials).toBeUndefined();
		const pair = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
			'sign'
		]);
		b.from({
			signthis: 'response',
			response: await signInAnswer(b.requestText(), pair.privateKey, 'ab12')
		});
		const result = (await running) as {
			type: string;
			assertion?: { credential_id: string; user_id_hex: string | null };
		};
		expect(result.type).toBe('passkey_authenticated');
		expect(result.assertion?.credential_id).toBe('ab12');
		expect(result.assertion?.user_id_hex).toBe(Buffer.from('Ann').toString('hex'));
		expect(passkeyAsks).toBe(0);
	});

	it('an answer from another origin is refused: nothing reaches the machine', async () => {
		const b = browser();
		setSignThisCeremonyDeps(b.deps);
		setSignThisDefaultDeps(b.deps);
		const running = run(SIGN_IN);
		await vi.waitFor(() => {
			signThisCeremony.current?.press();
			expect(b.deps.open).toHaveBeenCalled();
		});
		await vi.waitFor(() => {
			b.from({ signthis: 'ready', v: 1 });
			expect(b.requestText()).not.toBe('');
		});
		const pair = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
			'sign'
		]);
		b.from({
			signthis: 'response',
			response: await signInAnswer(
				b.requestText(),
				pair.privateKey,
				'ab12',
				'https://wallet.getvela.app'
			)
		});
		const result = (await running) as { type: string; kind?: string; message?: string };
		expect(result.type).toBe('passkey_failed');
		expect(result.message).toContain('wrong_origin');
		expect(passkeyAsks).toBe(0);
	});

	it('closing the line cancels the ceremony: nothing opened, nothing asked', async () => {
		const b = browser();
		setSignThisCeremonyDeps(b.deps);
		setSignThisDefaultDeps(b.deps);
		const running = run({
			type: 'register_passkey',
			name: 'Ann',
			exclude_credential_ids: [],
			method: 'platform',
			page: null
		});
		await vi.waitFor(() => expect(signThisCeremony.current?.line).toBe('create'));
		signThisCeremony.current?.cancel();
		const result = (await running) as { type: string; kind?: string };
		expect(result).toMatchObject({ type: 'passkey_failed', kind: 'cancelled' });
		expect(b.deps.open).not.toHaveBeenCalled();
		expect(passkeyAsks).toBe(0);
	});

	it('off getvela.app (a development host) the wallet’s own passkey call stays', async () => {
		host('localhost');
		const result = (await run(SIGN_IN)) as { type: string };
		expect(result.type).toBe('passkey_failed');
		expect(passkeyAsks).toBe(1);
		expect(signThisCeremony.current).toBeNull();
	});
});
