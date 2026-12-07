/**
 * "A new version is available" for the self-distributed extension (spec 111
 * D8). The extension is never on the Chrome Web Store — a store must never be
 * a precondition for reaching one's assets — so nothing updates it behind the
 * person's back either: Chrome does not auto-update an unpacked extension,
 * and this never installs anything. It only reads Vela's own release feed and
 * says when the release is newer than what is running, with a link to the
 * download page and its instructions.
 *
 * - **The feed**: `GET https://getvela.app/extension/latest.json` — the
 *   extension's own (not the desktop's), served by getvela.app from the
 *   GitHub Release, and only when that Release carries the extension's zip,
 *   so it never names a version that cannot be downloaded. Of its answer this
 *   reads `version` alone; the link drawn is this build's own constant, never
 *   a URL from the network.
 * - **Silent on failure**: no answer, a malformed one, an offline browser, a
 *   denied storage — nothing is drawn and nothing waits on it. It blocks
 *   nothing, ever.
 * - **Seldom**: at most one read per {@link CHECK_EVERY_MS}, the last answer
 *   kept in `localStorage` (`vela.ext.updateChecked`, under `vela.` so
 *   clearing Vela's data takes it). "Later" hides that version until a newer
 *   one is published (`vela.ext.updateDismissed`).
 * - **What it sends**: a plain GET with no body and no identifier — the IP
 *   address is all getvela.app learns (privacy page). Only the packaged
 *   extension asks; the hosted wallet updates by being reloaded.
 *
 * It is a read, so the test-build rule (§28: test builds never WRITE to
 * production) does not refuse it; the tests stub it all the same — the unit
 * tests hand in their own `fetch`, the e2e routes the feed URL.
 */

/** The extension's release feed on getvela.app. */
export const RELEASE_FEED_URL = 'https://getvela.app/extension/latest.json';

/** Where the download and its install/update instructions are, per locale. */
export function downloadPage(locale: string): string {
	return locale === 'zh'
		? 'https://getvela.app/zh/get-started#extension'
		: 'https://getvela.app/get-started#extension';
}

/** Six hours between reads of the feed. */
export const CHECK_EVERY_MS = 6 * 60 * 60 * 1000;
/** No answer within this is no answer. */
export const CHECK_TIMEOUT_MS = 8_000;

export const CHECKED_KEY = 'vela.ext.updateChecked';
export const DISMISSED_KEY = 'vela.ext.updateDismissed';

const VERSION = /^(\d+)\.(\d+)\.(\d+)$/;

/** `a` newer than `b`, both `x.y.z`; anything else is never newer. */
export function isNewer(a: string, b: string): boolean {
	const x = VERSION.exec(a.trim());
	const y = VERSION.exec(b.trim());
	if (!x || !y) return false;
	for (let i = 1; i <= 3; i++) {
		const d = Number(x[i]) - Number(y[i]);
		if (d !== 0) return d > 0;
	}
	return false;
}

export interface UpdateOffer {
	current: string;
	latest: string;
}

type KeyValue = Pick<Storage, 'getItem' | 'setItem'>;

export interface UpdateCheckDeps {
	fetch: typeof fetch;
	/** The running extension's version (`chrome.runtime.getManifest().version`). */
	current: string;
	now: () => number;
	storage: KeyValue | null;
}

function read(storage: KeyValue | null, key: string): string | null {
	try {
		return storage?.getItem(key) ?? null;
	} catch {
		return null;
	}
}

function write(storage: KeyValue | null, key: string, value: string): void {
	try {
		storage?.setItem(key, value);
	} catch {
		/* storage denied: the next page asks again */
	}
}

/** The newest published version, from the cache when it is fresh, else the feed. */
async function latestVersion(deps: UpdateCheckDeps): Promise<string | null> {
	const cached = read(deps.storage, CHECKED_KEY);
	if (cached) {
		try {
			const { at, latest } = JSON.parse(cached) as { at?: unknown; latest?: unknown };
			const age = deps.now() - Number(at);
			if (age >= 0 && age < CHECK_EVERY_MS && typeof latest === 'string') return latest;
		} catch {
			/* unreadable: ask again */
		}
	}
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS);
	try {
		const response = await deps.fetch(RELEASE_FEED_URL, {
			method: 'GET',
			credentials: 'omit',
			cache: 'no-cache',
			signal: controller.signal
		});
		if (!response.ok) return null;
		const body = (await response.json()) as { version?: unknown };
		if (typeof body?.version !== 'string' || !VERSION.test(body.version)) return null;
		write(deps.storage, CHECKED_KEY, JSON.stringify({ at: deps.now(), latest: body.version }));
		return body.version;
	} catch {
		return null;
	} finally {
		clearTimeout(timer);
	}
}

/**
 * The offer to draw, or `null` — up to date, dismissed for this version, or
 * the feed silent. Never throws.
 */
export async function checkForUpdate(deps: UpdateCheckDeps): Promise<UpdateOffer | null> {
	try {
		if (!VERSION.test(deps.current)) return null;
		const latest = await latestVersion(deps);
		if (latest === null || !isNewer(latest, deps.current)) return null;
		if (read(deps.storage, DISMISSED_KEY) === latest) return null;
		return { current: deps.current, latest };
	} catch {
		return null;
	}
}

/** "Later": this version is not offered again; a newer one will be. */
export function dismissUpdate(storage: KeyValue | null, latest: string): void {
	write(storage, DISMISSED_KEY, latest);
}

/** The running extension's version, or `null` outside the packaged extension. */
export function runningVersion(): string | null {
	try {
		const chrome = (
			globalThis as unknown as {
				chrome?: { runtime?: { getManifest?: () => { version?: string } } };
			}
		).chrome;
		const version = chrome?.runtime?.getManifest?.().version;
		return typeof version === 'string' ? version : null;
	} catch {
		return null;
	}
}
