/**
 * Spec 110 step 3 on the web: every `getvela.app` account signs on SignThis
 * over the postMessage channel (SignThis `CHANNELS.md` §2) — the page checked
 * when the sheet opens (`DEPLOY.md` §1.5), opened in the confirm's press, no
 * card between, and the answer accepted only as the core accepts it
 * (`signthis::answer`, B1 in the core).
 *
 * The browser (fetch, the window, its messages, the clock and its timers) is
 * stood in for; the core is real, and so is the passkey's signature: a P-256
 * key made here signs exactly what an authenticator would, so an answer the
 * core accepts is one the chain would.
 */
import '#lib/i18n/wasm-init.server.ts';
import { createHash, webcrypto } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	keccak256,
	signThisAccept,
	signThisPins,
	signThisReminder,
	signThisSignatureRequest,
	signThisTriesForget
} from '#lib/core/kernels.ts';
import { PARALLEL_FLAG_KEY } from '#lib/dev/parallel-flag.svelte.ts';
import { notHere } from './account-not-here.svelte';
import { computeSafeMessageHash } from '#lib/services/safe-transaction.ts';
import { saveAccount } from '#lib/onboarding/core/storage.ts';
import type { Account } from '#lib/onboarding/generated/Account.ts';
import { pageHandoff, PageHandoffError, READY_MS } from './page-handoff.svelte';
import {
	ADOPT_MS,
	ANSWER_MS,
	AUTO_RETRIES,
	CHECK_REUSE_MS,
	RETRY_MS,
	handOffToSignThis,
	openSignThisInPress,
	prepareSignThis,
	releaseSignThisWindow,
	resetSignThisDoor,
	setSignThisDefaultDeps,
	signThisDoor,
	signThisSession,
	signThisWindowHeld,
	type SignThisDeps
} from './signthis-handoff.svelte';
import {
	inRecoveryHere,
	prepareSignThisFor,
	reminderHere,
	routeHere,
	signsOnSignThis
} from './signthis-route';
import { recoveryMode, signThisBack, signThisTries } from './signthis-recovery.svelte';
import {
	AccountNotHereError,
	RecoveryAnswerError,
	PageDeclinedError,
	PageSignFailedError,
	setPageHandoffDeps,
	setSignThisDeps,
	signChallenge,
	VenueBlockedError
} from './sign-challenge';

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

let passkeyAsks = 0;
/** What the wallet's own passkey call named (Recovery mode). */
let passkeyRpIds: string[] = [];
/**
 * The authenticator behind the wallet's own call, when a test gives it a key:
 * it signs what it is asked, for `hashRpId` (the rpId whose hash it writes;
 * the one asked for when absent). Without one, the call is refused.
 */
let ownKey: { pair: CryptoKeyPair; credentialId: string; hashRpId?: string } | null = null;

async function ownAssertion(options: { publicKey: { challenge: Uint8Array; rpId?: string } }) {
	const key = ownKey!;
	const rpId = key.hashRpId ?? options.publicKey.rpId ?? '';
	const auth = Buffer.concat([
		createHash('sha256').update(rpId).digest(),
		Buffer.from([0x05, 0, 0, 0, 1])
	]);
	const client = Buffer.from(
		JSON.stringify({
			type: 'webauthn.get',
			challenge: Buffer.from(options.publicKey.challenge).toString('base64url'),
			origin: 'https://wallet.getvela.app',
			crossOrigin: false
		})
	);
	const signed = Buffer.concat([auth, createHash('sha256').update(client).digest()]);
	const raw = new Uint8Array(
		await webcrypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key.pair.privateKey, signed)
	);
	const bytes = (b: Uint8Array | Buffer) => new Uint8Array(b).buffer;
	return {
		rawId: bytes(Buffer.from(key.credentialId, 'hex')),
		authenticatorAttachment: 'platform',
		response: {
			signature: bytes(der(raw)),
			authenticatorData: bytes(auth),
			clientDataJSON: bytes(client),
			userHandle: null
		}
	};
}

beforeEach(() => {
	passkeyAsks = 0;
	passkeyRpIds = [];
	ownKey = null;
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
		credentials: {
			get: (options: { publicKey: { challenge: Uint8Array; rpId?: string } }) => {
				passkeyAsks += 1;
				passkeyRpIds.push(options.publicKey.rpId ?? '');
				if (ownKey) return ownAssertion(options);
				return Promise.reject(new DOMException('cancelled', 'NotAllowedError'));
			}
		}
	});
	resetSignThisDoor();
});

afterEach(() => {
	signThisTriesForget();
	recoveryMode.forgetVisit();
	signThisTries.reminder = null;
	vi.unstubAllGlobals();
	setSignThisDeps(undefined);
	setSignThisDefaultDeps(undefined);
	setPageHandoffDeps(undefined);
	resetSignThisDoor();
	signThisSession.current = null;
	pageHandoff.current = null;
});

const PINS = signThisPins();
const ORIGIN = 'https://signthis.getvela.app';
const H = '624cc5a61d77c893e058363f7b51bd8f0b465396b88aa7fdbfcc82d8dd5e131f';
const CHAIN = 5042002;
const ADDRESS = '0x2222222222222222222222222222222222222222';
const hexOf = (bytes: Uint8Array | ArrayBuffer) =>
	Buffer.from(new Uint8Array(bytes)).toString('hex');

/** A raw `r ‖ s` ECDSA signature as the DER an authenticator returns. */
function der(raw: Uint8Array): Uint8Array {
	const int = (bytes: Uint8Array) => {
		let i = 0;
		while (i < bytes.length - 1 && bytes[i] === 0) i += 1;
		const trimmed = bytes.slice(i);
		const body = trimmed[0] & 0x80 ? [0, ...trimmed] : [...trimmed];
		return [0x02, body.length, ...body];
	};
	const r = int(raw.slice(0, 32));
	const s = int(raw.slice(32));
	return new Uint8Array([0x30, r.length + s.length, ...r, ...s]);
}

/** A `getvela.app` account with a real P-256 key, whose venue is `venue`. */
async function account(venue: unknown = { type: 'in_vela' }, domain = 'getvela.app') {
	const pair = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
		'sign',
		'verify'
	]);
	const raw = new Uint8Array(await webcrypto.subtle.exportKey('raw', pair.publicKey));
	const credentialId = hexOf(webcrypto.getRandomValues(new Uint8Array(16)));
	saveAccount({
		id: credentialId,
		name: 'Ann',
		address: ADDRESS,
		public_key_hex: hexOf(raw),
		created_at_iso: '2026-11-28T00:00:00.000Z',
		keys: [
			{
				credential_id: credentialId,
				public_key_hex: hexOf(raw),
				name: 'Mac',
				transports: 'internal'
			}
		],
		sign_in_key: { credential_id: credentialId, method: 'platform', transports: 'internal' },
		signing_domain: domain,
		signing_venue: venue
	} as unknown as Account);
	return { keys: [{ credentialId, publicKeyHex: hexOf(raw) }], pair, credentialId };
}

interface Answering {
	key: CryptoKey;
	credentialId: string;
	/** What the authenticator signed over, instead of the request's own `expect`. */
	challenge?: Uint8Array;
	origin?: string;
	version?: string;
	uv?: boolean;
}

/**
 * The page's `response` to `requestText` (SPEC §6), as SignThis writes it:
 * the authenticator's output, unchanged, signed by `key`.
 */
async function answerTo(requestText: string, a: Answering): Promise<string> {
	const request = JSON.parse(requestText) as { id: string; params: { expect: string } };
	const expect = a.challenge ?? Buffer.from(request.params.expect.slice(2), 'hex');
	const auth = Buffer.concat([
		createHash('sha256').update('getvela.app').digest(),
		Buffer.from([a.uv === false ? 0x01 : 0x05, 0, 0, 0, 1])
	]);
	const client = Buffer.from(
		JSON.stringify({
			type: 'webauthn.get',
			challenge: Buffer.from(expect).toString('base64url'),
			origin: a.origin ?? ORIGIN,
			crossOrigin: false
		})
	);
	const signed = Buffer.concat([auth, createHash('sha256').update(client).digest()]);
	const raw = new Uint8Array(
		await webcrypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, a.key, signed)
	);
	return JSON.stringify({
		v: 1,
		id: request.id,
		requestHash: '0x' + createHash('sha256').update(requestText, 'utf8').digest('hex'),
		signer: { version: '0x' + (a.version ?? H), rpId: 'getvela.app' },
		result: {
			challenge: '0x' + hexOf(expect),
			assertion: {
				credentialId: '0x' + a.credentialId,
				authenticatorData: '0x' + hexOf(auth),
				clientDataJSON: '0x' + hexOf(client),
				signature: '0x' + hexOf(der(raw)),
				userHandle: null,
				attachment: 'platform'
			}
		}
	});
}

/** The page's failure answer (SPEC §6) to `requestText`. */
function failureTo(requestText: string, code: string, reason = ''): string {
	const request = JSON.parse(requestText) as { id: string };
	return JSON.stringify({
		v: 1,
		id: request.id,
		requestHash: '0x' + createHash('sha256').update(requestText, 'utf8').digest('hex'),
		signer: { version: '0x' + H, rpId: 'getvela.app' },
		error: { code, reason }
	});
}

/** A stand-in browser: the deployment, its windows, their messages, a clock and timers the test moves. */
function browser(
	opts: {
		served?: string | null;
		blocked?: number;
		never?: boolean;
		/** What the SignThis extension's sign.html serves; absent: not installed. */
		extension?: string;
		/** D3: whether another host the wallet talks to answers; absent: yes. */
		otherHost?: boolean;
	} = {}
) {
	const sent: { message: unknown; origin: string }[] = [];
	const fetched: { url: string; init?: RequestInit }[] = [];
	let handler: ((event: MessageEvent) => void) | null = null;
	let listening = 0;
	let blocked = opts.blocked ?? 0;
	const win = {
		closed: false,
		postMessage: (message: unknown, origin: string) => sent.push({ message, origin }),
		focus: () => {},
		close() {
			this.closed = true;
		}
	};
	let clock = 1_800_000_000_000;
	const watches: (() => void)[] = [];
	let timers: { at: number; fn: () => void; live: boolean }[] = [];
	let ids = 0;
	const deps: SignThisDeps = {
		fetch: (async (input: RequestInfo | URL, init?: RequestInit) => {
			fetched.push({ url: String(input), init });
			if (String(input).startsWith('chrome-extension://')) {
				if (opts.extension === undefined) throw new TypeError('Failed to fetch');
				return new Response(opts.extension, { status: 200 });
			}
			if (opts.never) return new Promise<Response>(() => {});
			if (opts.served === null) throw new TypeError('Failed to fetch');
			return new Response(opts.served ?? 'the page', { status: 200 });
		}) as typeof fetch,
		open: vi.fn(() => {
			if (blocked > 0) {
				blocked -= 1;
				return null;
			}
			win.closed = false;
			return win as unknown as Window;
		}),
		now: () => clock,
		listen: (h) => {
			handler = h;
			listening += 1;
			return () => {
				if (handler === h) handler = null;
				listening -= 1;
			};
		},
		// The page's bytes stand for themselves: "the page" hashes to H.
		sha256: async (bytes) =>
			new TextDecoder().decode(bytes) === 'the page'
				? H
				: createHash('sha256').update(Buffer.from(bytes)).digest('hex'),
		// A new id for every request: 16 bytes, counting.
		randomHex: (n) => (++ids).toString(16).padStart(2 * n, '0'),
		probe: async () => opts.otherHost ?? true,
		setInterval: (fn) => {
			watches.push(fn);
			return watches.length - 1;
		},
		clearInterval: (id) => {
			watches[id as number] = () => {};
		},
		setTimeout: (fn, ms) => {
			const timer = { at: clock + ms, fn, live: true };
			timers.push(timer);
			return timer;
		},
		clearTimeout: (id) => {
			if (id && typeof id === 'object') (id as { live: boolean }).live = false;
		}
	};
	const from = (data: unknown, origin = ORIGIN, source: unknown = win) =>
		handler?.({ data, origin, source } as MessageEvent);
	const requests = () =>
		sent.filter((s) => (s.message as { signthis?: string }).signthis === 'request');
	const requestText = (n = 0) =>
		(requests()[n]?.message as { request: string } | undefined)?.request ?? '';
	const byes = () => sent.filter((s) => (s.message as { signthis?: string }).signthis === 'bye');
	const pass = (ms: number) => {
		clock += ms;
		const due = timers.filter((t) => t.live && t.at <= clock);
		timers = timers.filter((t) => !due.includes(t));
		for (const t of due) t.fn();
		for (const watch of [...watches]) watch();
	};
	return {
		opts,
		deps,
		win,
		sent,
		fetched,
		from,
		requests,
		requestText,
		byes,
		pass,
		listening: () => listening
	};
}

/** A site's `personal_sign` of `text`, and the bytes this shell signs for it. */
function personalSign(words = 'hello') {
	const text = new TextEncoder().encode(words);
	const prefix = new TextEncoder().encode(`\x19Ethereum Signed Message:\n${text.length}`);
	const original = keccak256(new Uint8Array([...prefix, ...text]));
	return {
		request: {
			method: 'personal_sign',
			params: ['0x' + Buffer.from(text).toString('hex'), ADDRESS],
			origin: 'https://app.example',
			chainId: CHAIN
		},
		challenge: computeSafeMessageHash(original, CHAIN, ADDRESS)
	};
}

/** The sheet opened (the check), then the person pressed (the window), then the core signs. */
async function start(
	b: ReturnType<typeof browser>,
	keys: { credentialId: string; publicKeyHex: string }[],
	words = 'hello'
) {
	setSignThisDeps(b.deps);
	setSignThisDefaultDeps(b.deps);
	await prepareSignThis(b.deps);
	expect(signThisDoor.phase).toBe('ready');
	expect(openSignThisInPress(b.deps)).toBe(true);
	const asks = personalSign(words);
	const pending = signChallenge(asks.challenge, {
		account: ADDRESS,
		keys,
		credentials: [],
		request: asks.request
	});
	pending.catch(() => {});
	// The request is built and the window adopted on the next turn.
	await vi.waitFor(() => expect(signThisSession.current).not.toBeNull());
	return { pending, asks };
}

describe('the route: every getvela.app account signs on SignThis, nothing stored changes', () => {
	it("an account Vela's sheet signed for goes to SignThis — its own passkey is never asked", async () => {
		const { keys, pair, credentialId } = await account({ type: 'in_vela' });
		const before = localStorage.getItem('vela.accounts');
		const b = browser();
		const { pending } = await start(b, keys);
		b.from({ signthis: 'ready', v: 1 });
		b.from({
			signthis: 'response',
			response: await answerTo(b.requestText(), { key: pair.privateKey, credentialId })
		});
		await expect(pending).resolves.toMatchObject({ credentialId });
		expect(passkeyAsks).toBe(0);
		// The record is read as stored: nothing in it was rewritten.
		expect(localStorage.getItem('vela.accounts')).toBe(before);
	});

	it('an account that signed on sign.getvela.app goes to SignThis — the old page is not asked', async () => {
		const { keys } = await account({ type: 'page', url: 'https://sign.getvela.app/' });
		expect(signsOnSignThis(ADDRESS, 'personal_sign')).toBe(true);
		expect(signsOnSignThis(ADDRESS, '')).toBe(true);
		expect(signsOnSignThis(ADDRESS, 'vela_multisigApprove')).toBe(true);
		const b = browser();
		const old = vi.fn(async () => new Response('', { status: 500 }));
		setPageHandoffDeps({
			fetch: old as unknown as typeof fetch,
			open: () => null,
			now: () => Date.now(),
			lang: () => 'en',
			listen: () => () => {},
			sha256: async () => ''
		});
		await start(b, keys);
		expect(old).not.toHaveBeenCalled();
		expect(pageHandoff.current).toBeNull();
		expect(b.fetched[0].url).toBe(`${ORIGIN}/b/${H}/sign.html`);
	});

	it('a custom-domain account keeps its own page, and SignThis is never fetched', async () => {
		const { keys } = await account(
			{ type: 'page', url: 'https://sign.example.com/' },
			'sign.example.com'
		);
		expect(
			routeHere(JSON.parse(localStorage.getItem('vela.accounts')!)[0], 'personal_sign')
		).toEqual({
			type: 'page',
			url: 'https://sign.example.com/'
		});
		expect(signsOnSignThis(ADDRESS, 'personal_sign')).toBe(false);
		const b = browser();
		setSignThisDeps(b.deps);
		setSignThisDefaultDeps(b.deps);
		setPageHandoffDeps({
			fetch: (async () => {
				throw new TypeError('offline');
			}) as typeof fetch,
			open: () => null,
			now: () => Date.now(),
			lang: () => 'en',
			listen: () => () => {},
			sha256: async () => ''
		});
		const asks = personalSign();
		const pending = signChallenge(asks.challenge, {
			account: ADDRESS,
			keys,
			credentials: [],
			request: asks.request
		});
		pending.catch(() => {});
		await vi.waitFor(() => expect(pageHandoff.current?.host).toBe('sign.example.com'));
		expect(b.fetched).toHaveLength(0);
		pageHandoff.current?.cancel();
		await expect(pending).rejects.toBeInstanceOf(PageDeclinedError);
	});

	it('a custom-domain account Vela cannot reach stays blocked with its reason', async () => {
		const { keys } = await account({ type: 'in_vela' }, 'sign.example.com');
		const b = browser();
		setSignThisDeps(b.deps);
		const asks = personalSign();
		await expect(
			signChallenge(asks.challenge, {
				account: ADDRESS,
				keys,
				credentials: [],
				request: asks.request
			})
		).rejects.toBeInstanceOf(VenueBlockedError);
		expect(b.fetched).toHaveLength(0);
		expect(passkeyAsks).toBe(0);
	});

	it('a method no venue signs is refused for a SignThis account — the passkey is not asked in its place', async () => {
		const { keys } = await account();
		const asks = personalSign();
		await expect(
			signChallenge(asks.challenge, {
				account: ADDRESS,
				keys,
				credentials: [],
				request: { ...asks.request, method: 'eth_sign' }
			})
		).rejects.toBeInstanceOf(PageSignFailedError);
		expect(passkeyAsks).toBe(0);
	});
});

describe('the check, when the sheet opens', () => {
	it('fetches b/<H>/sign.html with no cache and no credentials; nothing opens until the press', async () => {
		const b = browser();
		await prepareSignThis(b.deps);
		expect(b.fetched).toHaveLength(1);
		expect(b.fetched[0].url).toBe(`${ORIGIN}/b/${H}/sign.html`);
		expect(b.fetched[0].init?.cache).toBe('no-store');
		expect(b.fetched[0].init?.credentials).toBe('omit');
		expect(b.fetched[0].init?.redirect).toBe('error');
		expect(signThisDoor.phase).toBe('ready');
		expect(signThisDoor.line?.version).toBe(H.slice(0, 8));
		expect(b.deps.open).not.toHaveBeenCalled();
		expect(openSignThisInPress(b.deps)).toBe(true);
		expect(b.deps.open).toHaveBeenCalledWith(`${ORIGIN}/b/${H}/sign.html#ch=post`);
		expect(PINS.webLaunch).toBe(`${ORIGIN}/b/${H}/sign.html#ch=post`);
	});

	it('a page whose hash is not accepted is never opened — not by the press, not by the hand-off', async () => {
		const { keys } = await account();
		const b = browser({ served: 'a page someone changed' });
		setSignThisDeps(b.deps);
		setSignThisDefaultDeps(b.deps);
		await prepareSignThis(b.deps);
		expect(signThisDoor.phase).toBe('failed');
		expect(signThisDoor.failure).toBe('not_accepted');
		expect(signThisDoor.line?.opens).toBe(false);
		expect(openSignThisInPress(b.deps)).toBe(false);
		const asks = personalSign();
		const error = await signChallenge(asks.challenge, {
			account: ADDRESS,
			keys,
			credentials: [],
			request: asks.request
		}).catch((e) => e);
		expect(error).toBeInstanceOf(PageSignFailedError);
		expect((error as PageSignFailedError).page).toBe('not_opened');
		expect(b.deps.open).not.toHaveBeenCalled();
		expect(passkeyAsks).toBe(0);
	});

	it('a page that cannot be fetched is unreachable, and never opened', async () => {
		const b = browser({ served: null });
		await prepareSignThis(b.deps);
		expect(signThisDoor.failure).toBe('unreachable');
		expect(openSignThisInPress(b.deps)).toBe(false);
		expect(b.deps.open).not.toHaveBeenCalled();
	});

	it('a check that never finishes is slow, and never opened', async () => {
		const b = browser({ never: true });
		const run = prepareSignThis(b.deps);
		expect(signThisDoor.phase).toBe('checking');
		b.pass(20_000);
		await run;
		expect(signThisDoor.failure).toBe('slow');
		expect(openSignThisInPress(b.deps)).toBe(false);
	});

	it('a passed check is reused for a while; Try again always checks again', async () => {
		const b = browser();
		await prepareSignThis(b.deps);
		await prepareSignThis(b.deps);
		expect(b.fetched).toHaveLength(1);
		await prepareSignThis(b.deps, true);
		expect(b.fetched).toHaveLength(2);
		b.pass(CHECK_REUSE_MS);
		await prepareSignThis(b.deps);
		expect(b.fetched).toHaveLength(3);
	});
});

describe('the press opens the page; no card', () => {
	it('a blocked window opens nothing and says so; the next try opens it', async () => {
		const b = browser({ blocked: 1 });
		await prepareSignThis(b.deps);
		expect(openSignThisInPress(b.deps)).toBe(false);
		expect(signThisDoor.failure).toBe('blocked');
		expect(b.sent).toHaveLength(0);
		await prepareSignThis(b.deps, true);
		expect(openSignThisInPress(b.deps)).toBe(true);
		expect(b.deps.open).toHaveBeenCalledTimes(2);
	});

	it('a window the press opened and no request came for is closed', async () => {
		const b = browser();
		await prepareSignThis(b.deps);
		openSignThisInPress(b.deps);
		expect(signThisWindowHeld()).toBe(true);
		b.pass(ADOPT_MS);
		expect(signThisWindowHeld()).toBe(false);
		expect(b.win.closed).toBe(true);
		expect(b.byes()).toHaveLength(1);
	});

	it('released when the flow stopped before its signature: bye, closed', async () => {
		const b = browser();
		await prepareSignThis(b.deps);
		openSignThisInPress(b.deps);
		releaseSignThisWindow();
		expect(b.win.closed).toBe(true);
		expect(b.byes()).toHaveLength(1);
		expect(b.listening()).toBe(0);
	});

	it('a ready said before the request was built is kept: the request goes once it is', async () => {
		const { keys } = await account();
		const b = browser();
		setSignThisDeps(b.deps);
		setSignThisDefaultDeps(b.deps);
		await prepareSignThis(b.deps);
		openSignThisInPress(b.deps);
		b.from({ signthis: 'ready', v: 1 });
		expect(b.requests()).toHaveLength(0);
		const asks = personalSign();
		signChallenge(asks.challenge, {
			account: ADDRESS,
			keys,
			credentials: [],
			request: asks.request
		}).catch(() => {});
		await vi.waitFor(() => expect(b.requests()).toHaveLength(1));
		b.from({ signthis: 'ready', v: 1 });
		expect(b.requests()).toHaveLength(1);
	});

	it('no card is ever drawn for SignThis', async () => {
		const { keys } = await account();
		const b = browser();
		await start(b, keys);
		expect(pageHandoff.current).toBeNull();
		expect(signThisSession.current?.kind).toBe('signature');
	});

	it('without a window from the press, the hand-off opens the checked page itself — or fails as blocked', async () => {
		const { keys } = await account();
		const b = browser({ blocked: 1 });
		setSignThisDeps(b.deps);
		setSignThisDefaultDeps(b.deps);
		const asks = personalSign();
		const error = await signChallenge(asks.challenge, {
			account: ADDRESS,
			keys,
			credentials: [],
			request: asks.request
		}).catch((e) => e);
		expect((error as PageSignFailedError).page).toBe('not_opened');
		expect((error as PageSignFailedError).code).toBe('blocked');
		expect(b.fetched).toHaveLength(1);
	});
});

describe('the channel (CHANNELS §2)', () => {
	it('an honest answer comes back as the core accepted it; then bye, and the window is closed', async () => {
		const { keys, pair, credentialId } = await account();
		const b = browser();
		const { pending, asks } = await start(b, keys);
		b.from({ signthis: 'ready', v: 1 });
		expect(b.requests()).toHaveLength(1);
		const posted = b.requests()[0];
		expect(posted.origin).toBe(ORIGIN);
		expect(Object.keys(posted.message as object).sort()).toEqual(['request', 'signthis']);
		const request = JSON.parse(b.requestText()) as {
			id: string;
			rpId: string;
			method: string;
			params: { expect: string };
			claims?: Record<string, string>;
		};
		expect(request.id).toMatch(/^0x[0-9a-f]{32}$/);
		expect(request.rpId).toBe('getvela.app');
		expect(request.method).toBe('get');
		expect(request.params.expect).toBe('0x' + hexOf(asks.challenge));
		expect(request.claims?.site).toBe('https://app.example');
		b.from({
			signthis: 'response',
			response: await answerTo(b.requestText(), { key: pair.privateKey, credentialId })
		});
		const assertion = await pending;
		expect(assertion.credentialId).toBe(credentialId);
		expect(assertion.clientDataJSONHex).toContain(
			Buffer.from('"origin":"https://signthis.getvela.app"').toString('hex')
		);
		expect(b.byes()).toHaveLength(1);
		expect(b.win.closed).toBe(true);
		expect(signThisSession.current).toBeNull();
		expect(passkeyAsks).toBe(0);
	});

	it('a message with another origin is ignored', async () => {
		const { keys } = await account();
		const b = browser();
		await start(b, keys);
		b.from({ signthis: 'ready', v: 1 }, 'https://signthis.dev');
		b.from({ signthis: 'ready', v: 1 }, 'https://getvela.app');
		expect(b.requests()).toHaveLength(0);
		b.from({ signthis: 'ready', v: 1 });
		expect(b.requests()).toHaveLength(1);
	});

	it('a message from another window is ignored', async () => {
		const { keys } = await account();
		const b = browser();
		await start(b, keys);
		b.from({ signthis: 'ready', v: 1 }, ORIGIN, { postMessage: () => {} });
		b.from({ signthis: 'ready', v: 1 }, ORIGIN, null);
		expect(b.requests()).toHaveLength(0);
	});

	it('ready twice sends the request once', async () => {
		const { keys } = await account();
		const b = browser();
		await start(b, keys);
		b.from({ signthis: 'ready', v: 1 });
		b.from({ signthis: 'ready', v: 1 });
		expect(b.requests()).toHaveLength(1);
	});

	it('an answer for another request is refused (dropped); the one for this request is taken, once', async () => {
		const { keys, pair, credentialId } = await account();
		const b = browser();
		const { pending } = await start(b, keys);
		b.from({ signthis: 'ready', v: 1 });
		const id = (JSON.parse(b.requestText()) as { id: string }).id;
		const other = b.requestText().replace(id, '0x' + 'cd'.repeat(16));
		b.from({
			signthis: 'response',
			response: await answerTo(other, { key: pair.privateKey, credentialId })
		});
		b.from({ signthis: 'response', response: 'not json' });
		b.from({ signthis: 'response', response: { id } });
		expect(signThisSession.current).not.toBeNull();
		expect(b.byes()).toHaveLength(0);
		const honest = await answerTo(b.requestText(), { key: pair.privateKey, credentialId });
		b.from({ signthis: 'response', response: honest });
		b.from({ signthis: 'response', response: honest });
		await expect(pending).resolves.toMatchObject({ credentialId });
		expect(b.byes()).toHaveLength(1);
	});

	it('a response before the request was sent is not an answer', async () => {
		const { keys, pair, credentialId } = await account();
		const b = browser();
		await start(b, keys);
		const early = await answerTo(
			JSON.stringify({ id: '0x' + '00'.repeat(15) + '01', params: { expect: '0x00' } }),
			{ key: pair.privateKey, credentialId }
		);
		b.from({ signthis: 'response', response: early });
		expect(signThisSession.current).not.toBeNull();
	});

	it('a window closed before it answered is its own outcome — not the person declining', async () => {
		const { keys } = await account();
		const b = browser();
		const { pending } = await start(b, keys);
		b.from({ signthis: 'ready', v: 1 });
		b.win.closed = true;
		b.pass(500);
		const error = (await pending.catch((e) => e)) as PageSignFailedError;
		expect(error).toBeInstanceOf(PageSignFailedError);
		expect(error.page).toBe('unanswered');
		expect(error.code).toBe('closed');
		expect(b.listening()).toBe(0);
		expect(signThisSession.current).toBeNull();
	});

	it('a page that never says ready is silent', async () => {
		const { keys } = await account();
		const b = browser();
		const { pending } = await start(b, keys);
		b.pass(READY_MS - 1);
		expect(signThisSession.current).not.toBeNull();
		b.pass(1);
		const error = await pending.catch((e) => e);
		expect((error as PageSignFailedError).page).toBe('unanswered');
		expect(b.win.closed).toBe(true);
	});

	it('a page that has the request and never answers is withdrawn: bye, closed, silent', async () => {
		const { keys } = await account();
		const b = browser();
		const { pending } = await start(b, keys);
		b.from({ signthis: 'ready', v: 1 });
		b.pass(READY_MS);
		expect(signThisSession.current).not.toBeNull();
		b.pass(ANSWER_MS);
		const error = await pending.catch((e) => e);
		expect((error as PageSignFailedError).page).toBe('unanswered');
		expect(b.byes()).toHaveLength(1);
		expect(b.win.closed).toBe(true);
	});

	it('giving up from the wallet (the sheet’s ✕) is the person declining: bye, closed', async () => {
		const { keys } = await account();
		const b = browser();
		const { pending } = await start(b, keys);
		b.from({ signthis: 'ready', v: 1 });
		signThisSession.current!.cancel();
		await expect(pending).rejects.toBeInstanceOf(PageDeclinedError);
		expect(b.byes()).toHaveLength(1);
		expect(b.win.closed).toBe(true);
	});
});

describe('the answer: only what the core accepts; the four outcomes kept apart', () => {
	async function answered(response: (requestText: string) => Promise<string> | string) {
		const { keys } = await account();
		const b = browser();
		const { pending } = await start(b, keys);
		b.from({ signthis: 'ready', v: 1 });
		b.from({ signthis: 'response', response: await response(b.requestText()) });
		const error = await pending.catch((e) => e);
		expect(b.byes()).toHaveLength(1);
		expect(b.win.closed).toBe(true);
		return error as unknown;
	}

	it('user_rejected is the person’s no', async () => {
		expect(await answered((r) => failureTo(r, 'user_rejected'))).toBeInstanceOf(PageDeclinedError);
	});

	for (const code of ['refused', 'malformed', 'unsupported', 'wrong_rp', 'failed', 'mismatch']) {
		it(`${code} is the page refusing the request: nothing signed, not the person’s no`, async () => {
			const error = await answered((r) => failureTo(r, code, 'why'));
			expect(error).toBeInstanceOf(PageSignFailedError);
			expect((error as PageSignFailedError).page).toBe('refused');
		});
	}

	it('another key, another challenge, another origin, another version, no UV: the answer does not verify', async () => {
		const stranger = await webcrypto.subtle.generateKey(
			{ name: 'ECDSA', namedCurve: 'P-256' },
			true,
			['sign', 'verify']
		);
		const cases: [
			string,
			(r: string, a: Awaited<ReturnType<typeof account>>) => Promise<string>
		][] = [
			['foreign_key', (r) => answerTo(r, { key: stranger.privateKey, credentialId: 'ffff' })],
			[
				'bad_signature',
				(r, a) => answerTo(r, { key: stranger.privateKey, credentialId: a.credentialId })
			],
			[
				'wrong_challenge',
				(r, a) =>
					answerTo(r, {
						key: a.pair.privateKey,
						credentialId: a.credentialId,
						challenge: new Uint8Array(32)
					})
			],
			[
				'wrong_origin',
				(r, a) =>
					answerTo(r, {
						key: a.pair.privateKey,
						credentialId: a.credentialId,
						origin: 'https://signthis.dev'
					})
			],
			[
				'unknown_version',
				(r, a) =>
					answerTo(r, {
						key: a.pair.privateKey,
						credentialId: a.credentialId,
						version: '0'.repeat(64)
					})
			],
			[
				'not_verified',
				(r, a) => answerTo(r, { key: a.pair.privateKey, credentialId: a.credentialId, uv: false })
			]
		];
		for (const [code, make] of cases) {
			localStorage.clear();
			resetSignThisDoor();
			const a = await account();
			const b = browser();
			const { pending } = await start(b, a.keys);
			b.from({ signthis: 'ready', v: 1 });
			b.from({ signthis: 'response', response: await make(b.requestText(), a) });
			const error = (await pending.catch((e) => e)) as PageSignFailedError;
			expect(error, code).toBeInstanceOf(PageSignFailedError);
			expect(error.page, code).toBe('mismatch');
			expect(error.code, code).toBe(code);
		}
	});

	it('an answer whose requestHash is another request’s is refused', async () => {
		const a = await account();
		const error = await answered(async (r) => {
			const honest = JSON.parse(
				await answerTo(r, { key: a.pair.privateKey, credentialId: a.credentialId })
			) as Record<string, unknown>;
			return JSON.stringify({ ...honest, requestHash: '0x' + '00'.repeat(32) });
		});
		expect((error as PageSignFailedError).code).toBe('not_this_request');
	});
});

describe('choices come first: a request is built from the last one, and a new one gets a new id', () => {
	it('two signatures in turn (a choice changed: another digest) are two requests, each over its own digest', async () => {
		const { keys, pair, credentialId } = await account();
		const b = browser();
		const first = await start(b, keys, 'hello');
		b.from({ signthis: 'ready', v: 1 });
		const one = JSON.parse(b.requestText(0)) as { id: string; params: { expect: string } };
		const firstAnswer = await answerTo(b.requestText(0), { key: pair.privateKey, credentialId });
		b.from({ signthis: 'response', response: firstAnswer });
		await first.pending;
		// The person changes a choice (here: what is signed) and presses again.
		const second = await start(b, keys, 'hello, again');
		b.from({ signthis: 'ready', v: 1 });
		const two = JSON.parse(b.requestText(1)) as { id: string; params: { expect: string } };
		expect(two.id).not.toBe(one.id);
		expect(two.params.expect).not.toBe(one.params.expect);
		expect(two.params.expect).toBe('0x' + hexOf(second.asks.challenge));
		// The first request's answer is not the second's.
		b.from({ signthis: 'response', response: firstAnswer });
		expect(signThisSession.current).not.toBeNull();
		b.from({
			signthis: 'response',
			response: await answerTo(b.requestText(1), { key: pair.privateKey, credentialId })
		});
		await expect(second.pending).resolves.toMatchObject({ credentialId });
	});

	it('one press that signs twice (approve and execute) hands both requests to one window', async () => {
		const { keys, pair, credentialId } = await account();
		const b = browser();
		setSignThisDeps(b.deps);
		setSignThisDefaultDeps(b.deps);
		await prepareSignThis(b.deps);
		expect(openSignThisInPress(b.deps, 2)).toBe(true);
		const sign = (words: string) => {
			const asks = personalSign(words);
			const pending = signChallenge(asks.challenge, {
				account: ADDRESS,
				keys,
				credentials: [],
				request: asks.request
			});
			pending.catch(() => {});
			return pending;
		};
		const one = sign('approve');
		await vi.waitFor(() => expect(signThisSession.current).not.toBeNull());
		b.from({ signthis: 'ready', v: 1 });
		b.from({
			signthis: 'response',
			response: await answerTo(b.requestText(0), { key: pair.privateKey, credentialId })
		});
		await one;
		expect(b.win.closed).toBe(false);
		expect(signThisWindowHeld()).toBe(true);
		const two = sign('execute');
		await vi.waitFor(() => expect(b.requests()).toHaveLength(2));
		b.from({
			signthis: 'response',
			response: await answerTo(b.requestText(1), { key: pair.privateKey, credentialId })
		});
		await two;
		expect(b.deps.open).toHaveBeenCalledTimes(1);
		expect(b.win.closed).toBe(true);
	});
});

describe('B1: the core holds the request and the answer to the shell’s digest', () => {
	it('a request whose expect is not the digest this shell signs is not built; nothing opens', async () => {
		const { keys } = await account();
		const b = browser();
		setSignThisDeps(b.deps);
		setSignThisDefaultDeps(b.deps);
		await prepareSignThis(b.deps);
		openSignThisInPress(b.deps);
		const asks = personalSign();
		const other = new Uint8Array(asks.challenge);
		other[0] ^= 1;
		const error = (await signChallenge(other, {
			account: ADDRESS,
			keys,
			credentials: [],
			request: asks.request
		}).catch((e) => e)) as PageSignFailedError;
		expect(error).toBeInstanceOf(PageSignFailedError);
		expect(error.code).toMatch(/^mismatch:/);
		expect(b.requests()).toHaveLength(0);
		// The window the press opened is closed: nothing waits on it.
		expect(b.win.closed).toBe(true);
	});

	it('an answer is refused for any digest but the request’s own', async () => {
		const { keys, pair, credentialId } = await account();
		const asks = personalSign();
		const digestHex = hexOf(asks.challenge);
		const kept = signThisSignatureRequest(
			{
				...asks.request,
				account: ADDRESS,
				accountName: 'Ann',
				credentialIdsHex: keys.map((k) => k.credentialId),
				digestHex
			},
			'11'.repeat(16)
		);
		const answer = await answerTo(kept.request, { key: pair.privateKey, credentialId });
		expect(signThisAccept({ request: kept, answer, keys, digestHex }).credentialId).toBe(
			credentialId
		);
		expect(() =>
			signThisAccept({ request: kept, answer, keys, digestHex: '00'.repeat(32) })
		).toThrow('wrong_challenge');
	});
});

describe('handOffToSignThis on its own', () => {
	it('a request the core will not build opens nothing and fetches nothing', async () => {
		const b = browser();
		const outcome = handOffToSignThis(
			{
				kind: 'signature',
				signer: 'Ann',
				build: () => {
					throw new Error('refused: Vela does not sign this (eth_sign)');
				},
				accept: () => 'never'
			},
			b.deps
		);
		await expect(outcome).rejects.toThrow('eth_sign');
		expect(b.fetched).toHaveLength(0);
		expect(b.deps.open).not.toHaveBeenCalled();
		expect(signThisSession.current).toBeNull();
	});

	it('an aborted request ends as closed before anything is fetched', async () => {
		const b = browser();
		const controller = new AbortController();
		controller.abort();
		const outcome = handOffToSignThis(
			{
				kind: 'signature',
				signer: 'Ann',
				build: () => ({ kind: 'personal_sign', id: '', expect: '', requestHash: '', request: '' }),
				accept: () => 'never',
				signal: controller.signal
			},
			b.deps
		);
		const error = (await outcome.catch((e) => e)) as PageHandoffError;
		expect(error.failure).toBe('closed');
		expect(b.fetched).toHaveLength(0);
	});
});

const EXTENSION = 'chrome-extension://akjipodoldpmankbgdefhiljmfjeemhl';

describe('the extension (D13, S6): found by its hash, opened only when the core accepts it', () => {
	it('an extension the person chose, at an accepted version, is the one opened — and answers from its origin', async () => {
		const { keys, pair, credentialId } = await account({ type: 'signthis', channel: 'extension' });
		const b = browser({ extension: 'the page' });
		setSignThisDeps(b.deps);
		setSignThisDefaultDeps(b.deps);
		await prepareSignThisFor(ADDRESS, 'personal_sign');
		expect(b.fetched.map((f) => f.url)).toEqual([`${EXTENSION}/sign.html`]);
		expect(signThisDoor.phase).toBe('ready');
		expect(signThisDoor.channel).toBe('extension');
		expect(openSignThisInPress(b.deps)).toBe(true);
		expect(b.deps.open).toHaveBeenCalledWith(`${EXTENSION}/sign.html#ch=post`);
		const asks = personalSign();
		const pending = signChallenge(asks.challenge, {
			account: ADDRESS,
			keys,
			credentials: [],
			request: asks.request
		});
		pending.catch(() => {});
		await vi.waitFor(() => expect(signThisSession.current).not.toBeNull());
		// The web page's origin is not this window's: ignored.
		b.from({ signthis: 'ready', v: 1 });
		expect(b.requests()).toHaveLength(0);
		b.from({ signthis: 'ready', v: 1 }, EXTENSION);
		expect(b.requests()).toHaveLength(1);
		expect(b.requests()[0].origin).toBe(EXTENSION);
		b.from(
			{
				signthis: 'response',
				response: await answerTo(b.requestText(), {
					key: pair.privateKey,
					credentialId,
					origin: EXTENSION
				})
			},
			EXTENSION
		);
		const assertion = await pending;
		expect(assertion.clientDataJSONHex).toContain(
			Buffer.from(`"origin":"${EXTENSION}"`).toString('hex')
		);
		expect(passkeyAsks).toBe(0);
	});

	it('an extension page whose hash is not accepted is never opened: the web page is, and the sheet says why', async () => {
		await account({ type: 'signthis', channel: 'extension' });
		const b = browser({ extension: 'another build of the same id' });
		setSignThisDefaultDeps(b.deps);
		const unusable = vi.fn();
		await prepareSignThis(b.deps, false, { channel: 'extension', onUnusable: unusable });
		expect(signThisDoor.channel).toBe('web');
		expect(signThisDoor.notice).toBe('extension_not_accepted');
		expect(unusable).toHaveBeenCalledWith('extension_not_accepted');
		expect(openSignThisInPress(b.deps)).toBe(true);
		expect(b.deps.open).toHaveBeenCalledTimes(1);
		expect(b.deps.open).toHaveBeenCalledWith(`${ORIGIN}/b/${H}/sign.html#ch=post`);
	});

	it('an extension that is gone: the web page is used, said once, and the account goes back to it', async () => {
		const b = browser();
		setSignThisDefaultDeps(b.deps);
		const unusable = vi.fn();
		await prepareSignThis(b.deps, false, { channel: 'extension', onUnusable: unusable });
		expect(signThisDoor.phase).toBe('ready');
		expect(signThisDoor.channel).toBe('web');
		expect(signThisDoor.notice).toBe('extension_gone');
		expect(unusable).toHaveBeenCalledWith('extension_gone');
		// Stage 3 (found live): the account now on the web page, the same sheet
		// asks the door again for the web page — that check was just made in
		// this run, so it is reused and the line is still said, once.
		const fetched = b.fetched.length;
		await prepareSignThis(b.deps, false, { channel: 'web' });
		expect(b.fetched).toHaveLength(fetched);
		expect(signThisDoor.notice).toBe('extension_gone');
		// The next check, for the web page, says nothing.
		await prepareSignThis(b.deps, true);
		expect(signThisDoor.notice).toBeNull();
	});

	it('an answer from the other deployment than the window opened is refused by the core', async () => {
		// Opened on the web page; an answer signed under the extension's origin.
		const { keys, pair, credentialId } = await account();
		const b = browser();
		const { pending } = await start(b, keys);
		b.from({ signthis: 'ready', v: 1 });
		b.from({
			signthis: 'response',
			response: await answerTo(b.requestText(), {
				key: pair.privateKey,
				credentialId,
				origin: EXTENSION
			})
		});
		const error = (await pending.catch((e) => e)) as PageSignFailedError;
		expect(error).toBeInstanceOf(PageSignFailedError);
		expect(error.failure).toBe('unverified');
		expect(error.code).toBe('wrong_origin');
	});

	it('an extension set to another rpId refuses with wrong_rp, and the sheet can say why', async () => {
		const { keys } = await account({ type: 'signthis', channel: 'extension' });
		const b = browser({ extension: 'the page' });
		setSignThisDeps(b.deps);
		setSignThisDefaultDeps(b.deps);
		await prepareSignThisFor(ADDRESS, 'personal_sign');
		expect(openSignThisInPress(b.deps)).toBe(true);
		const asks = personalSign();
		const pending = signChallenge(asks.challenge, {
			account: ADDRESS,
			keys,
			credentials: [],
			request: asks.request
		});
		pending.catch(() => {});
		await vi.waitFor(() => expect(signThisSession.current).not.toBeNull());
		b.from({ signthis: 'ready', v: 1 }, EXTENSION);
		const refusal = JSON.parse(failureTo(b.requestText(), 'wrong_rp', 'rp_id_differs'));
		refusal.signer.rpId = 'example.org';
		b.from({ signthis: 'response', response: JSON.stringify(refusal) }, EXTENSION);
		const error = (await pending.catch((e) => e)) as PageSignFailedError;
		expect(error).toBeInstanceOf(PageSignFailedError);
		expect(error.page).toBe('refused');
		expect(signThisSession.lastRefusal).toBe('wrong_rp');
		expect(passkeyAsks).toBe(0);
	});
});

/**
 * Spec 110 D3 on the web: recovery is the core's to offer, from what this
 * shell saw of the deployment — three tries at least ten seconds apart that
 * failed while another host answered and no accepted extension was there —
 * and the person's to take. Each rule, held here by a test that fails when
 * the core's check is taken away.
 */
describe('Recovery mode (D14, D15): a setting the person turns on; the wallet only reminds', () => {
	/** The sheet opens, then the door tries again by itself, spaced, until three tries failed. */
	async function threeFailures(b: ReturnType<typeof browser>, spacing = RETRY_MS) {
		setSignThisDeps(b.deps);
		setSignThisDefaultDeps(b.deps);
		await prepareSignThisFor(ADDRESS, 'personal_sign');
		for (let i = 1; i < 3; i++) {
			b.pass(spacing);
			await vi.waitFor(() => expect(signThisDoor.phase).toBe('failed'));
			await flush();
		}
	}
	const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
	const webTries = (b: ReturnType<typeof browser>) =>
		b.fetched.filter((f) => f.url === `${ORIGIN}/b/${H}/sign.html`).length;
	/** Stored as the setting writes it, and read back as another document would. */
	const stored = (value: string | null) => {
		if (value === null) localStorage.removeItem('vela.recoveryMode');
		else localStorage.setItem('vela.recoveryMode', value);
		recoveryMode.forgetVisit();
	};

	it('the reminder: a failed check is tried again by itself; the third spaced failure makes it due — never the first two, and it routes nothing', async () => {
		await account();
		const b = browser({ served: null });
		setSignThisDeps(b.deps);
		setSignThisDefaultDeps(b.deps);
		await prepareSignThisFor(ADDRESS, 'personal_sign');
		expect(signThisDoor.failure).toBe('unreachable');
		expect(reminderHere(ADDRESS, 'personal_sign')).toBe(false);
		b.pass(RETRY_MS);
		await vi.waitFor(() => expect(webTries(b)).toBe(2));
		await flush();
		expect(reminderHere(ADDRESS, 'personal_sign')).toBe(false);
		b.pass(RETRY_MS);
		await vi.waitFor(() => expect(webTries(b)).toBe(3));
		await flush();
		expect(reminderHere(ADDRESS, 'personal_sign')).toBe(true);
		expect(signThisTries.reminder).toEqual({ state: 'due', failed: 'unreachable', failures: 3 });
		// A reminder is not recovery: the route is SignThis until the person turns the mode on.
		expect(recoveryMode.on()).toBe(false);
		expect(signsOnSignThis(ADDRESS, 'personal_sign')).toBe(true);
		expect(inRecoveryHere(ADDRESS, 'personal_sign')).toBe(false);
		// The door stops trying by itself after its few tries.
		for (let i = 0; i < AUTO_RETRIES + 2; i++) {
			b.pass(RETRY_MS);
			await flush();
		}
		expect(webTries(b)).toBe(1 + AUTO_RETRIES);
	});

	it('turned on, every signature for value is the wallet’s own for getvela.app — no try needed — and the core takes the answer', async () => {
		const { keys, pair, credentialId } = await account();
		const b = browser();
		setSignThisDeps(b.deps);
		setSignThisDefaultDeps(b.deps);
		recoveryMode.set('getvela.app');
		expect(inRecoveryHere(ADDRESS, 'personal_sign')).toBe(true);
		expect(signsOnSignThis(ADDRESS, 'personal_sign')).toBe(false);
		ownKey = { pair, credentialId };
		const asks = personalSign();
		const assertion = await signChallenge(asks.challenge, {
			account: ADDRESS,
			keys,
			credentials: [],
			request: asks.request
		});
		expect(passkeyAsks).toBe(1);
		expect(passkeyRpIds).toEqual(['getvela.app']);
		expect(assertion.credentialId).toBe(credentialId);
		expect(b.deps.open).not.toHaveBeenCalled();
	});

	it('an answer whose rpId hash is not the recovery rpId’s is refused: nothing is used', async () => {
		const { keys, pair, credentialId } = await account();
		recoveryMode.set('getvela.app');
		ownKey = { pair, credentialId, hashRpId: 'sign.example.com' };
		const asks = personalSign();
		const error = await signChallenge(asks.challenge, {
			account: ADDRESS,
			keys,
			credentials: [],
			request: asks.request
		}).catch((e) => e);
		expect(error).toBeInstanceOf(RecoveryAnswerError);
		expect((error as RecoveryAnswerError).code).toBe('wrong_rp_id_hash');
	});

	it('it stays on when SignThis answers again: the wallet says SignThis is back, and signs in Vela still', async () => {
		await account();
		const b = browser();
		setSignThisDeps(b.deps);
		setSignThisDefaultDeps(b.deps);
		recoveryMode.set('getvela.app');
		await prepareSignThisFor(ADDRESS, 'personal_sign');
		expect(signThisDoor.phase).toBe('ready');
		expect(signThisBack()).toBe(true);
		expect(recoveryMode.on()).toBe(true);
		expect(inRecoveryHere(ADDRESS, 'personal_sign')).toBe(true);
		// The person turns it off: nothing asked, the next request is SignThis's.
		recoveryMode.set(null);
		expect(inRecoveryHere(ADDRESS, 'personal_sign')).toBe(false);
		expect(signsOnSignThis(ADDRESS, 'personal_sign')).toBe(true);
	});

	it('a stored value that is not a domain reads as off: no malformed value opens it', async () => {
		await account();
		for (const value of [
			'on',
			'true',
			'1',
			'GetVela.app',
			' getvela.app',
			'https://getvela.app',
			'getvela.app/',
			'{"rpId":"getvela.app"}',
			'off',
			''
		]) {
			stored(value);
			expect(recoveryMode.on(), value).toBe(false);
			expect(routeHere(storedRecord(), 'personal_sign')?.type, value).toBe('signthis');
		}
		stored('getvela.app');
		expect(routeHere(storedRecord(), 'personal_sign')?.type).toBe('recovery');
		stored(null);
		expect(routeHere(storedRecord(), 'personal_sign')?.type).toBe('signthis');
	});

	it('nothing else turns it on: not the account record, not a venue, not the parallel-space flag, not the tries', async () => {
		await account();
		const b = browser({ served: null });
		await threeFailures(b);
		expect(reminderHere(ADDRESS, 'personal_sign')).toBe(true);
		localStorage.setItem(PARALLEL_FLAG_KEY, '1');
		localStorage.setItem('vela.recovery', '1');
		const records = JSON.parse(localStorage.getItem('vela.accounts') ?? '[]') as Record<
			string,
			unknown
		>[];
		records[0] = {
			...records[0],
			signing_venue: { type: 'recovery' },
			recovery_mode: 'getvela.app'
		};
		localStorage.setItem('vela.accounts', JSON.stringify(records));
		expect(recoveryMode.on()).toBe(false);
		expect(routeHere(storedRecord(), 'personal_sign')?.type).toBe('signthis');
	});

	it('the key a screen reads before the core is aboard is the core’s', async () => {
		const { RECOVERY_MODE_KEY } = await import('./signthis-recovery.svelte.ts');
		const { recoveryModeKey } = await import('#lib/core/kernels.ts');
		expect(RECOVERY_MODE_KEY).toBe(recoveryModeKey());
	});

	it('with the mode on every ceremony and proof is in Vela; with it off none is — by the mode the flow started with', async () => {
		const { ceremoniesOnSignThis, recoveryRpIdHere, recoveryRpIdFor } =
			await import('#lib/onboarding/core/executor.ts');
		await account();
		const op = (type: string, rp_id: string | null) =>
			({
				type,
				name: 'Ann',
				exclude_credential_ids: [],
				credential_id: 'aa',
				transports: '',
				method: 'platform',
				purpose: 'verify',
				page: null,
				...(rp_id === null ? {} : { rp_id })
			}) as unknown as Parameters<typeof recoveryRpIdFor>[0];
		const kinds = ['register_passkey', 'sign_proof', 'sign_member_proof', 'authenticate_passkey'];
		// Off: an owner's or member's proof through the sheet, and every ceremony — SignThis.
		expect(routeHere(storedRecord(), 'vela_multisigCreate')?.type).toBe('signthis');
		expect(ceremoniesOnSignThis(null)).toBe(true);
		expect(recoveryRpIdHere()).toBeNull();
		for (const kind of kinds) expect(recoveryRpIdFor(op(kind, null))).toBeNull();
		// On: the next flow is told so; a proof through the sheet is in Vela.
		recoveryMode.set('getvela.app');
		expect(recoveryRpIdHere()).toBe('getvela.app');
		expect(ceremoniesOnSignThis(null)).toBe(false);
		expect(routeHere(storedRecord(), 'vela_multisigCreate')).toEqual({
			type: 'recovery',
			rp_id: 'getvela.app'
		});
		// A ceremony follows the mode its flow started with (the machine's
		// `rp_id`), never the setting as it is now.
		for (const kind of kinds) {
			expect(recoveryRpIdFor(op(kind, null))).toBeNull();
			expect(recoveryRpIdFor(op(kind, 'getvela.app'))).toBe('getvela.app');
		}
		recoveryMode.set(null);
		for (const kind of kinds) expect(recoveryRpIdFor(op(kind, 'getvela.app'))).toBe('getvela.app');
		// An rpId the web wallet cannot name: nothing in Vela, nothing said.
		recoveryMode.set('sign.example.com');
		expect(recoveryRpIdHere()).toBeNull();
		expect(recoveryRpIdFor(op('register_passkey', 'sign.example.com'))).toBeNull();
		recoveryMode.set(null);
	});

	it('the rpId: on for another domain, getvela.app accounts keep SignThis; the web wallet never names that domain', async () => {
		await account();
		recoveryMode.set('sign.example.com');
		expect(routeHere(storedRecord(), 'personal_sign')?.type).toBe('signthis');
		// A custom-domain account under that rpId, on the web wallet: not tried here.
		localStorage.clear();
		await account({ type: 'page', url: 'https://sign.example.com/' }, 'sign.example.com');
		recoveryMode.set('sign.example.com');
		expect(routeHere(storedRecord(), 'personal_sign')?.type).toBe('page');
	});

	it('in the Chrome extension, recovery for another domain signs for that domain — the core holds the answer to it', async () => {
		const extension = {
			protocol: 'chrome-extension:',
			hostname: 'bjbdmnmpgcfkocfcfdocopkioacojkhl',
			origin: 'https://wallet.getvela.app'
		};
		vi.stubGlobal('location', extension);
		vi.stubGlobal('window', { location: extension, PublicKeyCredential: function () {} });
		const { keys, pair, credentialId } = await account(
			{ type: 'page', url: 'https://sign.example.com/' },
			'sign.example.com'
		);
		recoveryMode.set('sign.example.com');
		expect(routeHere(storedRecord(), 'personal_sign')).toEqual({
			type: 'recovery',
			rp_id: 'sign.example.com'
		});
		ownKey = { pair, credentialId };
		const asks = personalSign();
		await signChallenge(asks.challenge, {
			account: ADDRESS,
			keys,
			credentials: [],
			request: asks.request
		});
		expect(passkeyRpIds).toEqual(['sign.example.com']);
		// A getvela.app answer for it is not taken.
		ownKey = { pair, credentialId, hashRpId: 'getvela.app' };
		const again = personalSign('again');
		const error = await signChallenge(again.challenge, {
			account: ADDRESS,
			keys,
			credentials: [],
			request: again.request
		}).catch((e) => e);
		expect(error).toBeInstanceOf(RecoveryAnswerError);
	});

	it('with the mode on, the reminder is not said', async () => {
		await account();
		const b = browser({ served: null });
		await threeFailures(b);
		expect(reminderHere(ADDRESS, 'personal_sign')).toBe(true);
		recoveryMode.set('getvela.app');
		expect(reminderHere(ADDRESS, 'personal_sign')).toBe(false);
	});

	it('fewer than three failures, failures closer than ten seconds, no other host, a slow network, an accepted extension: no reminder', async () => {
		await account();
		const cases: { b: ReturnType<typeof browser>; spacing?: number }[] = [
			{ b: browser({ served: null, otherHost: false }) },
			{ b: browser({ served: null, extension: 'the page' }) },
			{ b: browser({ served: null }), spacing: 1_500 }
		];
		for (const { b, spacing } of cases) {
			signThisTriesForget();
			resetSignThisDoor();
			await threeFailures(b, spacing);
			expect(reminderHere(ADDRESS, 'personal_sign')).toBe(false);
		}
		signThisTriesForget();
		const slow = browser({ never: true, otherHost: false });
		setSignThisDeps(slow.deps);
		setSignThisDefaultDeps(slow.deps);
		for (let i = 0; i < 3; i++) {
			const run = prepareSignThisFor(ADDRESS, 'personal_sign', true);
			slow.pass(20_000);
			await run;
		}
		expect(reminderHere(ADDRESS, 'personal_sign')).toBe(false);
	});

	it('a blackhole (no answer by the time limit while another host answers) counts like any failure', async () => {
		await account();
		const b = browser({ never: true });
		setSignThisDeps(b.deps);
		setSignThisDefaultDeps(b.deps);
		for (let i = 0; i < 3; i++) {
			const run = prepareSignThisFor(ADDRESS, 'personal_sign', true);
			b.pass(20_000);
			await run;
		}
		expect(reminderHere(ADDRESS, 'personal_sign')).toBe(true);
		expect(signThisReminder(b.deps.now())).toEqual({ state: 'due', failed: 'slow', failures: 3 });
	});

	it('a blocked pop-up is not a try of the deployment, and is not tried again', async () => {
		await account();
		const b = browser({ blocked: 1 });
		setSignThisDeps(b.deps);
		setSignThisDefaultDeps(b.deps);
		await prepareSignThisFor(ADDRESS, 'personal_sign');
		expect(openSignThisInPress(b.deps)).toBe(false);
		expect(signThisDoor.failure).toBe('blocked');
		const tries = webTries(b);
		b.pass(RETRY_MS * 3);
		await flush();
		expect(webTries(b)).toBe(tries);
		expect(signThisTries.reminder).toEqual({ state: 'quiet', quiet: { why: 'answers' } });
	});
});

/**
 * Spec 110 D1, stage 3: a signer this device holds no readable record of
 * once fell back to the wallet's own passkey call (`signWithAny`) — a
 * signature that left SignThis unnoticed. On `getvela.app` it is refused.
 */
describe('D1: no readable record here is never signed outside SignThis', () => {
	it('an account removed meanwhile (another tab): refused, the passkey not asked', async () => {
		const asks = personalSign();
		const error = await signChallenge(asks.challenge, {
			account: ADDRESS,
			keys: [{ credentialId: 'aa01', publicKeyHex: '04' + '11'.repeat(64) }],
			credentials: [{ id: 'aa01' }],
			request: asks.request
		}).catch((e) => e);
		expect(error).toBeInstanceOf(AccountNotHereError);
		expect(passkeyAsks).toBe(0);
		// The sheet that asked is told which account, for its own sentence.
		expect(notHere(ADDRESS)).toBe(true);
		expect(notHere('0x' + '33'.repeat(20))).toBe(false);
	});

	it('a record this build cannot read (a newer build wrote it): refused, the passkey not asked', async () => {
		// A field in a shape this build does not read (here the domain).
		const { keys } = await account({ type: 'in_vela' }, 5 as unknown as string);
		expect(storedRecord()).not.toBeUndefined();
		expect(routeHere(storedRecord(), 'personal_sign')).toBeNull();
		const asks = personalSign();
		const error = await signChallenge(asks.challenge, {
			account: ADDRESS,
			keys,
			credentials: [],
			request: asks.request
		}).catch((e) => e);
		expect(error).toBeInstanceOf(AccountNotHereError);
		expect(passkeyAsks).toBe(0);
	});

	it('off getvela.app (a host whose passkeys are its own) it signs as it always did', async () => {
		const location = { protocol: 'http:', hostname: 'localhost' };
		vi.stubGlobal('location', location);
		vi.stubGlobal('window', { location, PublicKeyCredential: function () {} });
		const asks = personalSign();
		await signChallenge(asks.challenge, {
			account: ADDRESS,
			keys: [],
			credentials: [{ id: 'aa01' }],
			request: asks.request
		}).catch(() => {});
		expect(passkeyAsks).toBe(1);
	});
});

/** The account the tests saved, as stored. */
function storedRecord(): unknown {
	return (JSON.parse(localStorage.getItem('vela.accounts') ?? '[]') as unknown[])[0];
}
