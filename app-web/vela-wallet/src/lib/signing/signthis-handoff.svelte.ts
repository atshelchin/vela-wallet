/**
 * A signature handed to SignThis (spec 110 I1) — the web wallet's one place
 * to confirm (spec 111 B18), and the extension's when the person chose it. There is no card between
 * the wallet's sheet and the page ("What stays in the wallet": no second
 * card). Three moments, each on its own:
 *
 * 1. **The check, when the sheet opens** ({@link prepareSignThis}, SignThis
 *    `DEPLOY.md` §1.5): for the account's endpoint — Vela's own or the
 *    person's, verified the same way (spec 111 B18) — the core names the
 *    pinned release addresses (`b/<H>/sign.html`), this fetches them with no
 *    cache and no credentials, hashes the body, and the core rules
 *    (`checkEndpoint` → `signThisEndpointAdmit`). The door
 *    ({@link signThisDoor}) is `checking`, then `ready` with the address to
 *    open, or `failed` with why. Bytes that are not a pinned release are
 *    never opened.
 * 2. **The window, in the press** ({@link openSignThisInPress}): a browser
 *    opens a window only inside the person's gesture, and the wallet's
 *    confirm goes on to build the operation (nonce, fee leg, gas) before
 *    there is a digest to hand over. So the press opens the checked address
 *    with `#ch=post` (`CHANNELS.md` §2) at once, and listens for the page's
 *    `ready`; the request follows when the core has built it. A press on a
 *    door that is not `ready` opens nothing.
 * 3. **The request and the answer** ({@link handOffToSignThis}): the core
 *    builds the request for exactly the digest the shell signs (it refuses
 *    one whose `expect` is not that digest — B1), the window the press
 *    opened is adopted, and the request goes once, as the string the core
 *    built, on the page's first `ready`. Messages count only from that window
 *    (`event.source`) and only with the deployment's origin (`event.origin`:
 *    the endpoint's, or the extension's pin). One answer per request: a `response` for another `id`
 *    is ignored; the first for this `id` ends it, then `bye` and the window
 *    is closed. Nothing the page says is used before the core accepted it
 *    (the caller's `accept`: `signThisAccept` and kin).
 *
 * Outcomes are kept apart (`PageHandoffError`), as every caller already maps
 * them: the person's no on the page (`user_rejected`) or in the wallet (the
 * sheet's ✕ while it waits) is `declined` / `closed`; the page's refusal
 * (SPEC §6 `refused`, `malformed`, `mismatch`, `wrong_rp`, …) is `declined`
 * with the code `refused`; an answer the core would not take is
 * `unverified`; a page that could not be reached, verified or opened is
 * `not_opened`; a window closed before it answered, a page that never says
 * `ready` (`READY_MS`) and one that never answers (`ANSWER_MS`) are `silent`
 * (code `closed` for the window).
 *
 * **Two deployments** (spec 110, "Deployments Vela accepts"): the web page,
 * and SignThis's Chrome extension when the person chose it (D13). The door
 * checks the one asked for — the extension by fetching its `sign.html` and
 * letting the core rule on the hash (`signThisExtensionAdmit`, S6): only an
 * accepted version is opened. An extension that is gone (or no longer a
 * version the core accepts) is not a failure: the door checks the web page
 * instead and says so once ({@link SignThisDoor.notice}); the caller's
 * `onUnusable` puts the account back on the web page. Every message counts
 * only from the window opened and the origin of the deployment it shows, and
 * the core takes the answer only from that deployment (`channel` on the kept
 * request: an answer from the other one is `wrong_origin`).
 *
 */
import type { KeyLabel } from '#lib/core/generated/KeyLabel.ts';
import {
	signThisExtensionAdmit,
	signThisPins,
	type EndpointAdmission,
	type SignThisChannel,
	type SignThisKept
} from '#lib/core/kernels.ts';
import {
	CHECK_MS,
	KEEP_ALIVE_MS,
	PageHandoffError,
	READY_MS,
	type HandoffKind
} from './page-handoff.svelte';
import { checkEndpoint } from './signthis-endpoints.svelte';

/**
 * How long the page has to answer once it has the request: long enough to
 * read a long batch and find a passkey, then the request is withdrawn
 * (`bye`) and the window closed. SignThis itself ends an idle session after
 * five minutes without a request (`CHANNELS.md` §2); with one, it waits.
 */
export const ANSWER_MS = 10 * 60_000;

/**
 * How long a window the press opened waits for its request — the operation
 * being built after the press. Past it, nothing is coming: it is closed.
 */
export const ADOPT_MS = 2 * 60_000;

/** A passed check is reused by a sheet that opens within this long of it. */
export const CHECK_REUSE_MS = 60_000;

/** What the browser and the clock give, so a test can stand in for both. */
export interface SignThisDeps {
	fetch: typeof fetch;
	/** `window.open(url, name, features)`: the window, or `null` when blocked. */
	open: (url: string) => Window | null;
	now: () => number;
	listen: (handler: (event: MessageEvent) => void) => () => void;
	sha256: (bytes: ArrayBuffer) => Promise<string>;
	/** `n` random bytes, hex: the request id (16 bytes, SPEC §1). */
	randomHex: (n: number) => string;
	setInterval?: (fn: () => void, ms: number) => unknown;
	clearInterval?: (id: unknown) => void;
	setTimeout?: (fn: () => void, ms: number) => unknown;
	clearTimeout?: (id: unknown) => void;
}

async function sha256Hex(bytes: ArrayBuffer): Promise<string> {
	const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
	return Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('');
}

export const signThisBrowserDeps: SignThisDeps = {
	fetch: (input, init) => fetch(input, init),
	// The page answers `window.opener`: no `noopener`.
	open: (url) => window.open(url, 'vela-signthis', 'popup,width=520,height=820'),
	now: () => Date.now(),
	listen: (handler) => {
		window.addEventListener('message', handler);
		return () => window.removeEventListener('message', handler);
	},
	sha256: sha256Hex,
	randomHex: (n) =>
		Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) =>
			b.toString(16).padStart(2, '0')
		).join('')
};

/** Stands in for the browser everywhere this module is used (tests). */
let defaultDeps: SignThisDeps = signThisBrowserDeps;
export function setSignThisDefaultDeps(deps: SignThisDeps | undefined): void {
	defaultDeps = deps ?? signThisBrowserDeps;
}

/** The clock the door and the core's tries are read by. */
export function signThisNow(): number {
	return defaultDeps.now();
}

const timersOf = (deps: SignThisDeps) => ({
	every: deps.setInterval ?? ((fn: () => void, ms: number) => setInterval(fn, ms)),
	stop:
		deps.clearInterval ?? ((id: unknown) => clearInterval(id as ReturnType<typeof setInterval>)),
	later: deps.setTimeout ?? ((fn: () => void, ms: number) => setTimeout(fn, ms)),
	unlater: deps.clearTimeout ?? ((id: unknown) => clearTimeout(id as ReturnType<typeof setTimeout>))
});

/** The official endpoint: Vela's own deployment (the core's pin). */
export function officialEndpoint(): string {
	return signThisPins().webOrigin;
}

/**
 * Check the web endpoint at `origin` (Vela's own when absent): the core's
 * ruling, and the address to open — `null` unless it serves a pinned release.
 */
export async function checkSignThis(
	deps: SignThisDeps = defaultDeps,
	origin: string = officialEndpoint()
): Promise<{ admission: EndpointAdmission; launch: string | null }> {
	const admission = await checkEndpoint(origin, { fetch: deps.fetch, sha256: deps.sha256 });
	return { admission, launch: admission.state === 'verified' ? admission.launch : null };
}

/**
 * The origin a deployment's messages and answers come from: the web
 * endpoint's own (Vela's when absent), or the extension's pin.
 */
export function originOf(channel: SignThisChannel, endpoint?: string | null): string {
	return channel === 'extension'
		? signThisPins().extensionOrigin
		: (endpoint ?? officialEndpoint());
}

/** The extension, as the core found it: there or not, and the address to open. */
export interface FoundExtension {
	found: 'absent' | 'accepted' | 'not_accepted';
	launch: string | null;
	/** The SHA-256 of what was served; `null` when nothing could be fetched. */
	observed: string | null;
}

/**
 * Look for SignThis's Chrome extension (spec 110 S6, `DEPLOY.md` §1.5): fetch
 * its `sign.html` (a web-accessible resource) and hash it; the core rules.
 * Nothing fetched is `absent` — not installed, or not in this browser.
 */
export async function checkSignThisExtension(
	deps: SignThisDeps = defaultDeps
): Promise<FoundExtension> {
	const { extensionPage } = signThisPins();
	let observed: string | null = null;
	try {
		const response = await deps.fetch(extensionPage, {
			cache: 'no-store',
			credentials: 'omit',
			redirect: 'error'
		});
		if (response.ok) observed = await deps.sha256(await response.arrayBuffer());
	} catch {
		observed = null;
	}
	const ruled = signThisExtensionAdmit(observed);
	return { found: ruled.found, launch: ruled.launch, observed };
}

// ---------------------------------------------------------------------------
// The door: the check, started when the sheet opens
// ---------------------------------------------------------------------------

/** Why the signing page cannot be opened from this sheet. */
export type SignThisDoorFailure =
	/** Nothing came back: no network, the host down, a redirect, not 200. */
	| 'unreachable'
	/** Bytes came back, and they are not a version this wallet accepts. */
	| 'not_accepted'
	/** The check did not finish in time (`CHECK_MS`). */
	| 'slow'
	/** The browser blocked the window the press opened. */
	| 'blocked'
	/**
	 * Spec 114 (C4): a legacy `getvela.app` key signs only in SignThis's
	 * extension, and no extension Vela accepts is in this browser. No web
	 * page is checked in its place.
	 */
	| 'extension_needed';

export type SignThisDoorPhase = 'idle' | 'checking' | 'ready' | 'failed';

/** Why the extension the person chose is not the one opened: said once. */
export type SignThisDoorNotice = 'extension_gone' | 'extension_not_accepted';

class SignThisDoor {
	phase = $state<SignThisDoorPhase>('idle');
	failure = $state<SignThisDoorFailure | null>(null);
	/** The core's ruling on the last check of a web endpoint. */
	admission = $state<EndpointAdmission | null>(null);
	/** The deployment checked — and, while `ready`, the one the press opens. */
	channel = $state<SignThisChannel>('web');
	/** The web endpoint checked (its origin), for the web channel. */
	endpoint = $state<string | null>(null);
	/**
	 * The extension was asked for and could not be used: a web endpoint was
	 * checked instead. Said on the sheet, once.
	 */
	notice = $state<SignThisDoorNotice | null>(null);
	/** The deployment the caller asked for (the account's choice). */
	asked: SignThisChannel = 'web';
	/** The web endpoint the caller asked for. */
	askedEndpoint: string | null = null;
	/** The checked address (`#ch=post`), only while `ready`. */
	launch: string | null = null;
	checkedAt = 0;
	generation = 0;
	inflight: Promise<void> | null = null;
}

/** What a sheet asks the door to check. */
export interface SignThisDoorAsk {
	/** The account's SignThis: a web endpoint (the default), or the extension it chose. */
	channel?: SignThisChannel;
	/** The web endpoint (its origin) the account signs on; absent: Vela's own. */
	endpoint?: string;
	/**
	 * The chosen extension is gone, or not a version the core accepts: a web
	 * endpoint is checked in its place — and this is told why, to put the
	 * account back on the web.
	 */
	onUnusable?: (why: SignThisDoorNotice) => void;
	/**
	 * Spec 114 (C4): the extension or nothing — for a legacy `getvela.app`
	 * key. Gone or not accepted, the door fails (`extension_needed`) and no
	 * web page is checked or opened.
	 */
	extensionOnly?: boolean;
}

/** The SignThis page's check for the sheet on screen. */
export const signThisDoor = new SignThisDoor();

/**
 * Start the check (when a sheet that signs on SignThis opens) — or reuse one
 * that passed within {@link CHECK_REUSE_MS} for the same deployment, or join
 * one in flight. `again`: the person's "Try again", always a new check.
 *
 * `ask.channel` `extension`: the extension's page is fetched and the core
 * rules on its hash; accepted, the door opens it. Absent, or a version the
 * core does not accept — never opened: the web endpoint is checked instead,
 * the door says why ({@link SignThisDoor.notice}) and `ask.onUnusable` is
 * told.
 */
export function prepareSignThis(
	deps: SignThisDeps = defaultDeps,
	again = false,
	ask: SignThisDoorAsk = {}
): Promise<void> {
	const door = signThisDoor;
	const asked = ask.channel ?? 'web';
	const endpoint = ask.endpoint ?? officialEndpoint();
	const same = door.asked === asked && (asked === 'extension' || door.askedEndpoint === endpoint);
	if (!again && same && door.phase === 'checking' && door.inflight) {
		return door.inflight;
	}
	// A passed check of this deployment is reused — also one made in place of
	// the extension the account chose (it was gone).
	if (
		!again &&
		door.phase === 'ready' &&
		(same || (door.channel === asked && door.endpoint === endpoint)) &&
		deps.now() - door.checkedAt < CHECK_REUSE_MS
	) {
		return Promise.resolve();
	}
	const generation = ++door.generation;
	const { later, unlater } = timersOf(deps);
	door.asked = asked;
	door.askedEndpoint = endpoint;
	door.phase = 'checking';
	door.failure = null;
	door.launch = null;
	door.notice = null;
	const run = (async () => {
		let deadline: unknown = null;
		const checked = await Promise.race([
			(async () => {
				if (asked === 'extension') {
					const extension = await checkSignThisExtension(deps);
					if (extension.launch !== null) return { channel: 'extension' as const, extension };
					if (ask.extensionOnly) return { channel: 'none' as const };
					return {
						channel: 'web' as const,
						unusable: extension.found,
						web: await checkSignThis(deps, endpoint)
					};
				}
				return { channel: 'web' as const, web: await checkSignThis(deps, endpoint) };
			})(),
			new Promise<null>((resolve) => {
				deadline = later(() => resolve(null), CHECK_MS);
			})
		]);
		unlater(deadline);
		if (generation !== door.generation) return;
		door.inflight = null;
		if (checked === null) {
			door.phase = 'failed';
			door.failure = 'slow';
			return;
		}
		if (checked.channel === 'none') {
			door.channel = 'extension';
			door.endpoint = null;
			door.phase = 'failed';
			door.failure = 'extension_needed';
			return;
		}
		if (checked.channel === 'extension') {
			door.channel = 'extension';
			door.endpoint = null;
			door.launch = checked.extension.launch;
			door.checkedAt = deps.now();
			door.phase = 'ready';
			return;
		}
		if ('unusable' in checked && checked.unusable !== undefined) {
			const why: SignThisDoorNotice =
				checked.unusable === 'not_accepted' ? 'extension_not_accepted' : 'extension_gone';
			door.notice = why;
			try {
				ask.onUnusable?.(why);
			} catch {
				/* the account stays as it was; the web endpoint is used now all the same */
			}
		}
		door.channel = 'web';
		door.endpoint = endpoint;
		door.admission = checked.web.admission;
		if (checked.web.launch === null) {
			door.phase = 'failed';
			door.failure = checked.web.admission.state === 'not_release' ? 'not_accepted' : 'unreachable';
			return;
		}
		// The endpoint served a pinned release: SignThis answers.
		door.launch = checked.web.launch;
		door.checkedAt = deps.now();
		door.phase = 'ready';
	})();
	door.inflight = run;
	return run;
}

/** Forget the door (tests; a sheet for an account that does not sign here). */
export function resetSignThisDoor(): void {
	releaseSignThisWindow();
	signThisDoor.generation += 1;
	signThisDoor.phase = 'idle';
	signThisDoor.failure = null;
	signThisDoor.admission = null;
	signThisDoor.channel = 'web';
	signThisDoor.endpoint = null;
	signThisDoor.notice = null;
	signThisDoor.asked = 'web';
	signThisDoor.askedEndpoint = null;
	signThisDoor.launch = null;
	signThisDoor.checkedAt = 0;
	signThisDoor.inflight = null;
}

// ---------------------------------------------------------------------------
// The window, opened in the press
// ---------------------------------------------------------------------------

interface PendingWindow {
	win: Window;
	/** The deployment it shows: its messages count only from that origin. */
	channel: SignThisChannel;
	/** The web endpoint it shows, for the web channel. */
	endpoint: string | null;
	/** The page said `ready` before its request was built. */
	ready: boolean;
	/** How many requests this press will hand it (one, or two for "approve and execute"). */
	left: number;
	stopListening: () => void;
	expire: unknown;
	deps: SignThisDeps;
}

let pending: PendingWindow | null = null;

/**
 * Inside the person's press: open the checked page, and hold the window for
 * the request the core is about to build. `false` — nothing opened: the door
 * is not `ready` (a page that failed its check is never opened), or the
 * browser blocked the window (the door then says so, with a way to try
 * again).
 */
export function openSignThisInPress(deps: SignThisDeps = defaultDeps, requests = 1): boolean {
	const door = signThisDoor;
	if (door.phase !== 'ready' || door.launch === null) return false;
	releaseSignThisWindow();
	const win = deps.open(door.launch);
	if (win === null) {
		door.phase = 'failed';
		door.failure = 'blocked';
		return false;
	}
	const held: PendingWindow = {
		win,
		channel: door.channel,
		endpoint: door.endpoint,
		ready: false,
		left: Math.max(1, requests),
		stopListening: () => {},
		expire: null,
		deps
	};
	hold(held, ADOPT_MS);
	return true;
}

/** The extension as a card's own look found it (`checkSignThisExtension`), and when. */
export interface CheckedExtension {
	/** The core's address to open: only for a version it accepts. */
	launch: string;
	checkedAt: number;
}

/**
 * Spec 110 D16, B48: inside the person's press on a ceremony card's line —
 * open the extension that card's own look found, as the door would after
 * checking it: the core's address (`launch`, given only for a version it
 * accepts), while that look is fresh ({@link CHECK_REUSE_MS}, B13). The door
 * is then the extension's, so a second request of the same press, and the
 * window's messages, are held to its origin. `false` — nothing opened: the
 * look is too old (check again), or the browser blocked the window (the door
 * says so).
 */
export function openCheckedExtensionInPress(
	found: CheckedExtension,
	deps: SignThisDeps = defaultDeps,
	requests = 1
): boolean {
	if (deps.now() - found.checkedAt >= CHECK_REUSE_MS) return false;
	const door = signThisDoor;
	// Whatever the door was checking for this card (the web page) is dropped.
	door.generation += 1;
	door.inflight = null;
	door.asked = 'extension';
	door.channel = 'extension';
	door.endpoint = null;
	door.failure = null;
	door.notice = null;
	door.launch = found.launch;
	door.checkedAt = found.checkedAt;
	door.phase = 'ready';
	return openSignThisInPress(deps, requests);
}

/**
 * Hold `held` for its next request: its `ready` is listened for, and past
 * `ms` with no request it is closed.
 */
function hold(held: PendingWindow, ms: number): void {
	const { deps, win } = held;
	const origin = originOf(held.channel, held.endpoint);
	const { later } = timersOf(deps);
	held.stopListening = deps.listen((event) => {
		if (event.source !== win || event.origin !== origin) return;
		const data = event.data as { signthis?: unknown } | null;
		if (data !== null && typeof data === 'object' && data.signthis === 'ready') held.ready = true;
	});
	held.expire = later(() => {
		if (pending === held) releaseSignThisWindow();
	}, ms);
	pending = held;
}

/**
 * Close a window the press opened that no request was handed to — the
 * operation failed before its digest existed, or the sheet went.
 */
export function releaseSignThisWindow(): void {
	const held = pending;
	pending = null;
	if (held === null) return;
	held.stopListening();
	timersOf(held.deps).unlater(held.expire);
	try {
		if (!held.win.closed) {
			held.win.postMessage({ signthis: 'bye' }, originOf(held.channel, held.endpoint));
		}
	} catch {
		/* gone already */
	}
	try {
		held.win.close();
	} catch {
		/* gone already */
	}
}

/** Whether a window opened in the press is waiting for its request. */
export function signThisWindowHeld(): boolean {
	return pending !== null;
}

function adoptWindow(): PendingWindow | null {
	const held = pending;
	pending = null;
	if (held === null) return null;
	held.stopListening();
	timersOf(held.deps).unlater(held.expire);
	return held;
}

// ---------------------------------------------------------------------------
// The session: the request on the page, waiting for its answer
// ---------------------------------------------------------------------------

/** The signature SignThis has now, for the hosts' "waiting" status. */
export interface SignThisSession {
	kind: HandoffKind;
	/** Give up from the wallet: `bye`, the window closed, nothing signed. */
	cancel: () => void;
	/** Bring the page's window back. */
	focus: () => void;
}

class SignThisSessions {
	current = $state<SignThisSession | null>(null);
	/**
	 * The page's own refusal code of the last request it refused, for the
	 * words: `wrong_rp` is the extension set to sign for another domain (or
	 * not allowed to use `getvela.app`), which the person can fix in its
	 * settings. `null` once another request is handed over.
	 */
	lastRefusal = $state<string | null>(null);
}

export const signThisSession = new SignThisSessions();

export interface SignThisHandoffInput<T> {
	/** Which host's signature this is (`signature` for the signing sheet's, `ceremony` for a key ceremony). */
	kind: HandoffKind;
	/** The account signing, by its name on this device. */
	signer: string;
	keyLabel?: KeyLabel | null;
	/**
	 * The core's request for this id (16 random bytes, hex) — what is sent,
	 * and kept until the answer arrives. Throws when the core will not build
	 * one (or will not build it over the shell's digest): nothing is opened.
	 */
	build: (idHex: string) => SignThisKept;
	/** The answer as the core accepts it — throws (its code as the message) when it is not. */
	accept: (answer: string, kept: SignThisKept) => T;
	signal?: AbortSignal;
	/**
	 * The account's SignThis, for a path whose press opened no window: the
	 * deployment checked (and opened) here. A web endpoint when absent.
	 */
	channel?: SignThisChannel;
	/** The web endpoint (its origin) for such a path; absent: Vela's own. */
	endpoint?: string;
	/** Told when the chosen extension cannot be used (the web page is used instead). */
	onUnusable?: SignThisDoorAsk['onUnusable'];
	/** Spec 114 (C4): a legacy key — the extension or nothing ({@link SignThisDoorAsk.extensionOnly}). */
	extensionOnly?: boolean;
	/** Tell the asker the request is still being answered (the extension's request claim). */
	keepAlive?: () => Promise<boolean>;
}

/** The core's refusal of an answer, as the hand-off's outcome. */
function answerFailure(code: string): PageHandoffError {
	// The person said no on the page.
	if (code === 'declined') return new PageHandoffError('declined', 'user_rejected');
	// The page refused the request by its own rules (SPEC §6), `mismatch` too.
	if (code.startsWith('refused:')) {
		signThisSession.lastRefusal = code.slice('refused:'.length);
		return new PageHandoffError('declined', 'refused');
	}
	// The core would not take the answer: it is not this request's signature.
	return new PageHandoffError('unverified', code);
}

/**
 * Hand the core's request to SignThis and bring back what `input.accept`
 * made of its answer — or a {@link PageHandoffError} saying why not.
 *
 * The window is the one the press opened ({@link openSignThisInPress}).
 * With none (a path whose confirm did not open one), the page is opened here
 * — after its check, and only if it passed — which a browser allows only
 * while the press's activation lasts; blocked, nothing is signed.
 */
export async function handOffToSignThis<T>(
	input: SignThisHandoffInput<T>,
	deps: SignThisDeps = defaultDeps
): Promise<T> {
	const { every, stop } = timersOf(deps);
	// The one origin a message counts from: the core's pin for the deployment
	// the window shows, never the page's word. Set once the window is known.
	let channel: SignThisChannel = 'web';
	let endpoint: string | null = null;
	let origin = originOf(channel);
	let settle: { resolve: (a: T) => void; reject: (e: unknown) => void } | null = null;
	const done = new Promise<T>((resolve, reject) => {
		settle = { resolve, reject };
	});
	let win: Window | null = null;
	let stopListening: (() => void) | null = null;
	let watch: unknown = null;
	let alive: unknown = null;
	let finished = false;

	const closeWindow = () => {
		try {
			win?.close();
		} catch {
			/* gone already */
		}
	};
	const bye = () => {
		try {
			if (win && !win.closed) win.postMessage({ signthis: 'bye' }, origin);
		} catch {
			/* gone already */
		}
	};
	const finish = (error: unknown, value?: { ok: T }) => {
		if (finished) return;
		finished = true;
		stopListening?.();
		if (watch !== null) stop(watch);
		if (alive !== null) stop(alive);
		if (signThisSession.current?.cancel === cancel) signThisSession.current = null;
		if (value) settle?.resolve(value.ok);
		else settle?.reject(error);
	};
	/** End the session with the page (`bye`), close it, and settle. */
	const end = (error: unknown, value?: { ok: T }) => {
		if (finished) return;
		bye();
		closeWindow();
		finish(error, value);
	};
	const cancel = () => {
		if (win === null) releaseSignThisWindow();
		end(new PageHandoffError('closed'));
	};
	if (input.signal?.aborted) {
		cancel();
		return done;
	}
	input.signal?.addEventListener('abort', cancel, { once: true });

	signThisSession.lastRefusal = null;
	// The request first: one the core will not build (or not over the digest
	// this shell signs) is never shown a page, and the window the press opened
	// is closed.
	let kept: SignThisKept;
	try {
		kept = input.build(deps.randomHex(16));
	} catch (error) {
		releaseSignThisWindow();
		finish(error);
		return done;
	}

	let readySeen = false;
	// Requests the press will still hand this window after this one.
	let after = 0;
	const held = adoptWindow();
	if (held !== null) {
		win = held.win;
		channel = held.channel;
		endpoint = held.endpoint;
		origin = originOf(channel, endpoint);
		readySeen = held.ready;
		after = held.left - 1;
		let closed: boolean;
		try {
			closed = win.closed;
		} catch {
			closed = true;
		}
		if (closed) {
			finish(new PageHandoffError('silent', 'closed'));
			return done;
		}
	} else {
		// No window from the press: the check (only a passed one opens), then
		// the window — which the browser may block outside the press.
		const asked = input.channel ?? 'web';
		await prepareSignThis(deps, false, {
			channel: asked,
			endpoint: input.endpoint,
			onUnusable: input.onUnusable,
			extensionOnly: input.extensionOnly
		});
		if (finished) return done;
		const launch = signThisDoor.phase === 'ready' ? signThisDoor.launch : null;
		if (launch === null) {
			finish(new PageHandoffError('not_opened', signThisDoor.failure ?? ''));
			return done;
		}
		channel = signThisDoor.channel;
		endpoint = signThisDoor.endpoint;
		origin = originOf(channel, endpoint);
		win = deps.open(launch);
		if (win === null) {
			signThisDoor.phase = 'failed';
			signThisDoor.failure = 'blocked';
			finish(new PageHandoffError('not_opened', 'blocked'));
			return done;
		}
	}
	const opened = win;
	let handed = false;
	let answered = false;
	let readyBy: number | null = null;
	let answerBy: number | null = null;

	const send = () => {
		if (handed) return;
		handed = true;
		readyBy = null;
		answerBy = deps.now() + ANSWER_MS;
		opened.postMessage({ signthis: 'request', request: kept.request }, origin);
	};

	const onMessage = (event: MessageEvent) => {
		if (finished || event.source !== opened || event.origin !== origin) return;
		const data = event.data as { signthis?: unknown; response?: unknown } | null;
		if (data === null || typeof data !== 'object' || typeof data.signthis !== 'string') return;
		if (data.signthis === 'ready') {
			send();
			return;
		}
		if (data.signthis !== 'response' || typeof data.response !== 'string' || !handed) return;
		let id: unknown;
		try {
			id = (JSON.parse(data.response) as { id?: unknown } | null)?.id ?? null;
		} catch {
			return;
		}
		// Not this request's: dropped (CHANNELS.md §1, as for every channel).
		if (id !== kept.id || answered) return;
		answered = true;
		let accepted: T;
		try {
			// Held by the core to the deployment this window shows.
			accepted = input.accept(data.response, {
				...kept,
				channel,
				endpoint: channel === 'web' ? (endpoint ?? undefined) : undefined
			});
		} catch (error) {
			end(answerFailure(error instanceof Error ? error.message : String(error)));
			return;
		}
		if (after > 0) {
			// The same press hands this window another request ("approve and
			// execute"): the session stays (CHANNELS §2, several requests per
			// session), held for it as the press held it.
			finish(null, { ok: accepted });
			hold(
				{
					win: opened,
					channel,
					endpoint,
					ready: true,
					left: after,
					stopListening: () => {},
					expire: null,
					deps
				},
				ADOPT_MS
			);
			return;
		}
		end(null, { ok: accepted });
	};

	stopListening = deps.listen(onMessage);
	if (readySeen) send();
	else readyBy = deps.now() + READY_MS;
	watch = every(() => {
		let closed: boolean;
		try {
			closed = opened.closed;
		} catch {
			closed = true;
		}
		const now = deps.now();
		// Closed before it answered: neither the person's "no" on the page nor
		// the page's refusal — its own outcome, nothing signed.
		if (closed) finish(new PageHandoffError('silent', 'closed'));
		else if (readyBy !== null && now >= readyBy) end(new PageHandoffError('silent'));
		else if (answerBy !== null && now >= answerBy) end(new PageHandoffError('silent'));
	}, 500);
	if (input.keepAlive) {
		const keepAlive = input.keepAlive;
		alive = every(() => {
			void keepAlive().then(
				(live) => {
					if (live || finished) return;
					end(new PageHandoffError('gone'));
				},
				() => {}
			);
		}, KEEP_ALIVE_MS);
	}
	signThisSession.current = {
		kind: input.kind,
		cancel,
		focus: () => {
			try {
				opened.focus();
			} catch {
				/* gone already */
			}
		}
	};
	return done;
}
