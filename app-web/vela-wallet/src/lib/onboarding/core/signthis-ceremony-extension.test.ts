/**
 * Spec 110 D16, B48: a create or a sign-in may go through SignThis's
 * extension, by the person's choice — one quiet line on the flow's first
 * card, only for an extension the core accepts; the choice held for the rest
 * of the flow; a flow never moved by itself (the extension gone: the card
 * says so and the person's press opens the web page); `wrong_rp` keeps the
 * card up; the account saved by such a flow signs in the extension and is not
 * offered it again.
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
	signThisDoor,
	type SignThisDeps
} from '#lib/signing/signthis-handoff.svelte.ts';
import { OFFERED_KEY, wasOffered } from '#lib/signing/signthis-offer.svelte.ts';
import { createOnboardingExecutor, operationFailure, type OnboardingEffect } from './executor';
import { setSignThisCeremonyDeps, signThisCeremony } from './signthis-ceremony.svelte';
import type { ShellOperation } from '../generated/ShellOperation';
import type { ShellResult } from '../generated/ShellResult';

const WEB = 'https://signthis.getvela.app';
const EXT = 'chrome-extension://akjipodoldpmankbgdefhiljmfjeemhl';
const H = '0f236eeb85f3507c5dff25cd312777e00c394f98bcefb49eb483b8c1a5165cc6';
const hexOf = (bytes: Uint8Array | ArrayBuffer) =>
	Buffer.from(new Uint8Array(bytes)).toString('hex');

/** A stored `signthis.getvela.app` account whose venue is the default (Vela's own). */
const ACCOUNT = {
	id: '5afa0001',
	name: 'Spending',
	address: '0x3333333333333333333333333333333333333333',
	public_key_hex: '04' + 'a1'.repeat(64),
	created_at_iso: '2026-10-31T00:00:00.000Z',
	keys: [
		{
			credential_id: '5afa0001',
			public_key_hex: '04' + 'a1'.repeat(64),
			name: 'Spending',
			transports: 'hybrid,internal'
		}
	],
	signing_domain: 'signthis.getvela.app',
	signing_venue: { type: 'in_vela' },
	sign_in_key: { credential_id: '5afa0001', method: 'platform', transports: 'internal' }
};

let passkeyAsks = 0;
let storage: Map<string, string>;

beforeEach(() => {
	passkeyAsks = 0;
	const location = { protocol: 'https:', hostname: 'getvela.app' };
	vi.stubGlobal('location', location);
	vi.stubGlobal('window', { location, PublicKeyCredential: function () {} });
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
	storage = new Map();
	vi.stubGlobal('localStorage', {
		getItem: (k: string) => storage.get(k) ?? null,
		setItem: (k: string, v: string) => void storage.set(k, v),
		removeItem: (k: string) => void storage.delete(k)
	});
	resetSignThisDoor();
});

afterEach(() => {
	vi.unstubAllGlobals();
	setSignThisCeremonyDeps(undefined);
	setSignThisDefaultDeps(undefined);
	resetSignThisDoor();
	signThisCeremony.current = null;
	signThisCeremony.extension = null;
});

type Extension = 'accepted' | 'absent' | 'other';

/** The browser: the web page and the extension's page as `extension` says, a window per open. */
function browser(initial: Extension = 'accepted') {
	let extension: Extension = initial;
	const sent: { message: unknown; origin: string }[] = [];
	let handler: ((event: MessageEvent) => void) | null = null;
	const windows: { closed: boolean }[] = [];
	const makeWindow = () => {
		const win = {
			closed: false,
			postMessage: (message: unknown, origin: string) => sent.push({ message, origin }),
			focus: () => {},
			close() {
				this.closed = true;
			}
		};
		windows.push(win);
		return win;
	};
	let ids = 0;
	let skew = 0;
	const deps: SignThisDeps = {
		fetch: (async (input: RequestInfo | URL) => {
			const url = String(input);
			if (url.startsWith(EXT)) {
				if (extension === 'absent') throw new TypeError('Failed to fetch');
				return new Response(extension === 'accepted' ? 'the page' : 'another build', {
					status: 200
				});
			}
			return new Response('the page', { status: 200 });
		}) as typeof fetch,
		open: vi.fn(() => makeWindow() as unknown as Window),
		now: () => Date.now() + skew,
		listen: (h) => {
			handler = h;
			return () => (handler = null);
		},
		sha256: async (bytes) => (new TextDecoder().decode(bytes) === 'the page' ? H : 'ab'.repeat(32)),
		randomHex: (n) => (++ids).toString(16).padStart(2 * n, '0'),
		setInterval: () => 0,
		clearInterval: () => {}
	};
	const from = (data: unknown, origin: string) =>
		handler?.({ data, origin, source: windows.at(-1) } as unknown as MessageEvent);
	const lastRequest = () =>
		(
			sent.findLast((s) => (s.message as { signthis?: string }).signthis === 'request')?.message as
				{ request: string } | undefined
		)?.request ?? '';
	return {
		deps,
		sent,
		from,
		lastRequest,
		set extension(next: Extension) {
			extension = next;
		},
		/** Move the clock on by `ms`. */
		later(ms: number) {
			skew += ms;
		}
	};
}

/** A sign-in's answer, as SignThis writes it from `origin`. */
async function signInAnswer(requestText: string, key: CryptoKey, origin: string) {
	const request = JSON.parse(requestText) as {
		id: string;
		rpId: string;
		params: { expect: string };
	};
	const expect = Buffer.from(request.params.expect.slice(2), 'hex');
	const auth = Buffer.concat([
		createHash('sha256').update(request.rpId).digest(),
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
		signer: { version: '0x' + H, rpId: request.rpId },
		result: {
			challenge: request.params.expect,
			assertion: {
				credentialId: '0xab12',
				authenticatorData: '0x' + hexOf(auth),
				clientDataJSON: '0x' + hexOf(client),
				signature: '0x' + hexOf(der),
				userHandle: '0x' + Buffer.from('Ann').toString('hex'),
				attachment: 'platform'
			}
		}
	});
}

/** The page's refusal of the request it was sent (SPEC §6). */
function refusal(requestText: string, code: string) {
	const request = JSON.parse(requestText) as { id: string };
	return JSON.stringify({
		v: 1,
		id: request.id,
		requestHash: '0x' + createHash('sha256').update(requestText, 'utf8').digest('hex'),
		error: { code, reason: 'set to another domain' }
	});
}

const SIGN_IN = {
	type: 'authenticate_passkey',
	method: 'platform'
} as const satisfies ShellOperation;
const PROOF: ShellOperation = {
	type: 'sign_proof',
	credential_id: 'ab12',
	purpose: 'verify',
	transports: 'internal',
	method: 'platform'
} as ShellOperation;

/** One flow: one executor, as one machine has. */
function flow() {
	const execute = createOnboardingExecutor({ prompt: async () => false, complete: async () => {} });
	let id = 0;
	return (operation: ShellOperation): Promise<ShellResult> => {
		const effect: OnboardingEffect = { id: ++id, operation };
		return execute(effect, new AbortController().signal).catch((error: unknown) =>
			operationFailure(effect, error)
		);
	};
}

/** Answer the request on the window just opened, from `origin`. */
async function answer(b: ReturnType<typeof browser>, origin: string) {
	await vi.waitFor(() => {
		b.from({ signthis: 'ready', v: 1 }, origin);
		expect(b.lastRequest()).not.toBe('');
	});
	const pair = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
		'sign'
	]);
	b.from(
		{
			signthis: 'response',
			response: await signInAnswer(b.lastRequest(), pair.privateKey, origin)
		},
		origin
	);
}

describe('a ceremony with no account may go through the SignThis extension (D16)', () => {
	it('the line appears for an accepted extension, opens it in the press, and the core takes its answer', async () => {
		const b = browser('accepted');
		setSignThisCeremonyDeps(b.deps);
		setSignThisDefaultDeps(b.deps);
		const run = flow();
		const running = run(SIGN_IN);
		await vi.waitFor(() => expect(signThisCeremony.extension).not.toBeNull());
		expect(signThisCeremony.current?.useExtension).toBeTypeOf('function');
		// Nothing opened by itself, and the button is still the web page's.
		expect(b.deps.open).not.toHaveBeenCalled();
		await vi.waitFor(() => expect(signThisDoor.phase).toBe('ready'));
		expect(signThisDoor.channel).toBe('web');
		signThisCeremony.current?.useExtension?.();
		expect(b.deps.open).toHaveBeenCalledWith(`${EXT}/sign.html#ch=post`);
		expect(signThisCeremony.current).toBeNull();
		await answer(b, EXT);
		const result = (await running) as { type: string };
		expect(result.type).toBe('passkey_authenticated');
		expect(passkeyAsks).toBe(0);

		// The next ceremony of the same flow: no line, and the button opens the extension.
		const next = run(PROOF);
		await vi.waitFor(() => expect(signThisCeremony.current?.line).toBe('confirm'));
		expect(signThisCeremony.current?.useExtension).toBeUndefined();
		await vi.waitFor(() => expect(signThisDoor.phase).toBe('ready'));
		expect(signThisDoor.channel).toBe('extension');
		signThisCeremony.current?.press();
		expect(b.deps.open).toHaveBeenLastCalledWith(`${EXT}/sign.html#ch=post`);
		await answer(b, EXT);
		expect(((await next) as { type: string }).type).toBe('proof_signed');

		// The account it saves signs in the extension, and is not offered it again.
		await run({ type: 'save_account', account: ACCOUNT } as ShellOperation);
		const saved = JSON.parse(storage.get('vela.accounts') ?? '[]') as {
			address: string;
			signing_venue: unknown;
		}[];
		expect(saved[0]?.signing_venue).toEqual({ type: 'signthis', channel: 'extension' });
		expect(wasOffered(ACCOUNT.address)).toBe(true);
	});

	it('an answer from the web page to a request handed to the extension is refused', async () => {
		const b = browser('accepted');
		setSignThisCeremonyDeps(b.deps);
		setSignThisDefaultDeps(b.deps);
		const running = flow()(SIGN_IN);
		await vi.waitFor(() => expect(signThisCeremony.extension).not.toBeNull());
		signThisCeremony.current?.useExtension?.();
		await vi.waitFor(() => {
			b.from({ signthis: 'ready', v: 1 }, EXT);
			expect(b.lastRequest()).not.toBe('');
		});
		const pair = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
			'sign'
		]);
		// Signed on the web page, handed back through the extension's window.
		b.from(
			{ signthis: 'response', response: await signInAnswer(b.lastRequest(), pair.privateKey, WEB) },
			EXT
		);
		const result = (await running) as { type: string; message?: string };
		expect(result.type).toBe('passkey_failed');
		expect(result.message).toContain('wrong_origin');
	});

	it('the line not pressed: the web page, for the whole flow; the account is saved as before', async () => {
		const b = browser('accepted');
		setSignThisCeremonyDeps(b.deps);
		setSignThisDefaultDeps(b.deps);
		const run = flow();
		const running = run(SIGN_IN);
		await vi.waitFor(() => expect(signThisDoor.phase).toBe('ready'));
		await vi.waitFor(() => expect(signThisCeremony.extension).not.toBeNull());
		signThisCeremony.current?.press();
		expect(b.deps.open).toHaveBeenCalledWith(`${WEB}/b/${H}/sign.html#ch=post`);
		await answer(b, WEB);
		expect(((await running) as { type: string }).type).toBe('passkey_authenticated');
		// Fixed for the flow: the next card has no line.
		const next = run(PROOF);
		await vi.waitFor(() => expect(signThisCeremony.current?.line).toBe('confirm'));
		expect(signThisCeremony.current?.useExtension).toBeUndefined();
		expect(signThisCeremony.extension).toBeNull();
		signThisCeremony.current?.cancel();
		await next;
		await run({ type: 'save_account', account: ACCOUNT } as ShellOperation);
		const saved = JSON.parse(storage.get('vela.accounts') ?? '[]') as { signing_venue: unknown }[];
		expect(saved[0]?.signing_venue).toEqual(ACCOUNT.signing_venue);
		expect(storage.get(OFFERED_KEY)).toBeUndefined();
	});

	it('no extension, or one the core does not accept: no line, nothing said', async () => {
		for (const found of ['absent', 'other'] as const) {
			const b = browser(found);
			setSignThisCeremonyDeps(b.deps);
			setSignThisDefaultDeps(b.deps);
			const running = flow()(SIGN_IN);
			await vi.waitFor(() => expect(signThisDoor.phase).toBe('ready'));
			// The look has had its time.
			await new Promise((r) => setTimeout(r, 30));
			expect(signThisCeremony.extension, found).toBeNull();
			expect(signThisDoor.notice).toBeNull();
			signThisCeremony.current?.cancel();
			expect(await running).toMatchObject({ type: 'passkey_failed', kind: 'cancelled' });
			resetSignThisDoor();
		}
	});

	it('the extension gone mid-flow: the card says so, and only the press opens the web page', async () => {
		const b = browser('accepted');
		setSignThisCeremonyDeps(b.deps);
		setSignThisDefaultDeps(b.deps);
		const run = flow();
		const first = run(SIGN_IN);
		await vi.waitFor(() => expect(signThisCeremony.extension).not.toBeNull());
		signThisCeremony.current?.useExtension?.();
		await answer(b, EXT);
		expect(((await first) as { type: string }).type).toBe('passkey_authenticated');

		b.extension = 'absent';
		const opened = (b.deps.open as ReturnType<typeof vi.fn>).mock.calls.length;
		const next = run(PROOF);
		await vi.waitFor(() => expect(signThisDoor.notice).toBe('extension_gone'));
		await vi.waitFor(() => expect(signThisDoor.phase).toBe('ready'));
		expect(signThisDoor.channel).toBe('web');
		// Nothing opened by itself.
		expect((b.deps.open as ReturnType<typeof vi.fn>).mock.calls.length).toBe(opened);
		signThisCeremony.current?.press();
		expect(b.deps.open).toHaveBeenLastCalledWith(`${WEB}/b/${H}/sign.html#ch=post`);
		await answer(b, WEB);
		expect(((await next) as { type: string }).type).toBe('proof_signed');
		// The person's press moved the flow: the account is saved for the web page.
		await run({ type: 'save_account', account: ACCOUNT } as ShellOperation);
		const saved = JSON.parse(storage.get('vela.accounts') ?? '[]') as { signing_venue: unknown }[];
		expect(saved[0]?.signing_venue).toEqual(ACCOUNT.signing_venue);
	});

	it('an extension set to another rpId: the card stays with the sentence, and opens the extension again', async () => {
		const b = browser('accepted');
		setSignThisCeremonyDeps(b.deps);
		setSignThisDefaultDeps(b.deps);
		const running = flow()(SIGN_IN);
		await vi.waitFor(() => expect(signThisCeremony.extension).not.toBeNull());
		signThisCeremony.current?.useExtension?.();
		await vi.waitFor(() => {
			b.from({ signthis: 'ready', v: 1 }, EXT);
			expect(b.lastRequest()).not.toBe('');
		});
		b.from({ signthis: 'response', response: refusal(b.lastRequest(), 'wrong_rp') }, EXT);
		await vi.waitFor(() => expect(signThisCeremony.current?.refusal).toBe('wrong_rp'));
		expect(signThisCeremony.current?.useExtension).toBeUndefined();
		await vi.waitFor(() => expect(signThisDoor.phase).toBe('ready'));
		expect(signThisDoor.channel).toBe('extension');
		signThisCeremony.current?.press();
		expect(b.deps.open).toHaveBeenLastCalledWith(`${EXT}/sign.html#ch=post`);
		await answer(b, EXT);
		expect(((await running) as { type: string }).type).toBe('passkey_authenticated');
	});

	it('a card closed with no press decides nothing: the next card offers the line again', async () => {
		const b = browser('accepted');
		setSignThisCeremonyDeps(b.deps);
		setSignThisDefaultDeps(b.deps);
		const run = flow();
		const first = run(SIGN_IN);
		await vi.waitFor(() => expect(signThisCeremony.extension).not.toBeNull());
		signThisCeremony.current?.cancel();
		expect(await first).toMatchObject({ type: 'passkey_failed', kind: 'cancelled' });
		const again = run(SIGN_IN);
		await vi.waitFor(() => expect(signThisCeremony.extension).not.toBeNull());
		expect(signThisCeremony.current?.useExtension).toBeTypeOf('function');
		signThisCeremony.current?.cancel();
		await again;
	});

	it('the line pressed after its look went stale (B13): the extension is checked again, and the button opens it', async () => {
		const b = browser('accepted');
		setSignThisCeremonyDeps(b.deps);
		setSignThisDefaultDeps(b.deps);
		const running = flow()(SIGN_IN);
		await vi.waitFor(() => expect(signThisCeremony.extension).not.toBeNull());
		await vi.waitFor(() => expect(signThisDoor.phase).toBe('ready'));
		b.later(61_000);
		signThisCeremony.current?.useExtension?.();
		// Nothing opened on a look that old; the line is gone, the flow is the extension's.
		expect(b.deps.open).not.toHaveBeenCalled();
		expect(signThisCeremony.extension).toBeNull();
		await vi.waitFor(() => expect(signThisDoor.phase).toBe('ready'));
		expect(signThisDoor.channel).toBe('extension');
		signThisCeremony.current?.press();
		expect(b.deps.open).toHaveBeenCalledWith(`${EXT}/sign.html#ch=post`);
		await answer(b, EXT);
		expect(((await running) as { type: string }).type).toBe('passkey_authenticated');
	});
});

describe('spec 114 (C4): an older passkey of getvela.app signs in through the extension only', () => {
	it('the sign-in card offers it; the extension opens, asked for getvela.app; the core takes its answer', async () => {
		const b = browser('accepted');
		setSignThisCeremonyDeps(b.deps);
		setSignThisDefaultDeps(b.deps);
		const run = flow();
		const running = run(SIGN_IN);
		await vi.waitFor(() => expect(signThisCeremony.extension).not.toBeNull());
		expect(signThisCeremony.current?.useLegacy).toBeTypeOf('function');
		signThisCeremony.current?.useLegacy?.();
		expect(b.deps.open).toHaveBeenCalledWith(`${EXT}/sign.html#ch=post`);
		await vi.waitFor(() => {
			b.from({ signthis: 'ready', v: 1 }, EXT);
			expect(b.lastRequest()).not.toBe('');
		});
		expect((JSON.parse(b.lastRequest()) as { rpId: string }).rpId).toBe('getvela.app');
		const pair = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
			'sign'
		]);
		b.from(
			{ signthis: 'response', response: await signInAnswer(b.lastRequest(), pair.privateKey, EXT) },
			EXT
		);
		const result = (await running) as { type: string };
		expect(result.type).toBe('passkey_authenticated');
		expect(passkeyAsks).toBe(0);
	});

	it('no extension here: the card says where those keys sign, and nothing opens', async () => {
		const b = browser('absent');
		setSignThisCeremonyDeps(b.deps);
		setSignThisDefaultDeps(b.deps);
		const run = flow();
		void run(SIGN_IN);
		await vi.waitFor(() => expect(signThisCeremony.current?.useLegacy).toBeTypeOf('function'));
		signThisCeremony.current?.useLegacy?.();
		expect(signThisCeremony.legacyBlocked).toBe(true);
		expect(b.deps.open).not.toHaveBeenCalled();
		signThisCeremony.current?.cancel();
	});

	it('a creation card offers no older passkey', async () => {
		const b = browser('accepted');
		setSignThisCeremonyDeps(b.deps);
		setSignThisDefaultDeps(b.deps);
		const run = flow();
		void run({
			type: 'register_passkey',
			name: 'Ann',
			exclude_credential_ids: [],
			method: 'platform'
		} as ShellOperation);
		await vi.waitFor(() => expect(signThisCeremony.current).not.toBeNull());
		expect(signThisCeremony.current?.useLegacy).toBeUndefined();
		signThisCeremony.current?.cancel();
	});
});
