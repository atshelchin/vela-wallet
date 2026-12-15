/**
 * Spec 111 B18 — the person's SignThis endpoints, on the web wallet and in
 * Vela's Chrome extension: Vela's own (`https://signthis.getvela.app`, always
 * first) and any deployment of an official release they add, one of them the
 * default. Stored under the core's key (`vela.signthis.endpoints`); every
 * rule — what an endpoint is, which one an account uses, whether a page is a
 * pinned release — is the core's (`vela_core::signthis::endpoints`).
 *
 * **Every endpoint is verified, the person's own too** ({@link checkEndpoint}):
 * the core names the addresses of the pinned releases on it
 * (`<origin>/b/<H>/sign.html`); this fetches them in order with no cache and
 * no credentials, hashes the first body that comes back, and the core rules.
 * Only a page that is the release its address names is opened; a modified
 * deployment is refused with the reason, never opened.
 */
import {
	signThisEndpointAdd,
	signThisEndpointAdmit,
	signThisEndpointCheckUrls,
	signThisEndpointDefault,
	signThisEndpointRemove,
	signThisEndpointRows,
	signThisEndpoints,
	signThisEndpointsKey,
	type EndpointAdmission,
	type EndpointRefusal,
	type EndpointRow
} from '#lib/core/kernels.ts';

/** The store key when the core is not aboard yet (a test holds it equal to the core's). */
export const ENDPOINTS_KEY = 'vela.signthis.endpoints';

function key(): string {
	try {
		return signThisEndpointsKey();
	} catch {
		return ENDPOINTS_KEY;
	}
}

class EndpointStore {
	/** Bumped on every change here or in another document of this origin. */
	version = $state(0);
	#listening = false;

	#listen(): void {
		if (this.#listening || typeof window === 'undefined' || !window.addEventListener) return;
		this.#listening = true;
		window.addEventListener('storage', (event) => {
			if (event.key === null || event.key === key()) this.version += 1;
		});
	}

	/** The stored value as it is (`null`: none) — the core reads it. */
	raw(): string | null {
		void this.version;
		this.#listen();
		try {
			return typeof localStorage === 'undefined' ? null : localStorage.getItem(key());
		} catch {
			return null;
		}
	}

	#write(value: string): void {
		try {
			localStorage.setItem(key(), value);
		} catch {
			/* storage refused: the list stays as it was */
		}
		this.version += 1;
	}

	/** Every endpoint (Vela's own first) and the default. */
	list(): { list: string[]; default: string } {
		return signThisEndpoints(this.raw());
	}

	/** The rows for an account whose passkeys are under `rpId`. */
	rows(rpId: string): EndpointRow[] {
		return signThisEndpointRows(this.raw(), rpId);
	}

	/** Add `input`; `null` when added, else why not. */
	add(input: string): EndpointRefusal | null {
		const answer = signThisEndpointAdd(this.raw(), input);
		if ('ok' in answer) {
			this.#write(answer.ok);
			return null;
		}
		return answer;
	}

	remove(origin: string): void {
		this.#write(signThisEndpointRemove(this.raw(), origin));
		delete checks.byOrigin[origin];
	}

	setDefault(origin: string): void {
		this.#write(signThisEndpointDefault(this.raw(), origin));
	}

	/** Back to Vela's own alone ("Reset all" on Service endpoints). */
	reset(): void {
		try {
			localStorage.removeItem(key());
		} catch {
			/* storage refused: the list stays as it was */
		}
		for (const origin of Object.keys(checks.byOrigin)) delete checks.byOrigin[origin];
		this.version += 1;
	}
}

export const signThisEndpointStore = new EndpointStore();

/** What the browser gives a check, so a test can stand in for it. */
export interface EndpointCheckDeps {
	fetch: typeof fetch;
	sha256: (bytes: ArrayBuffer) => Promise<string>;
}

async function sha256Hex(bytes: ArrayBuffer): Promise<string> {
	const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
	return Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('');
}

const browserDeps: EndpointCheckDeps = {
	fetch: (input, init) => fetch(input, init),
	sha256: sha256Hex
};

/**
 * Check `origin` (DEPLOY.md §1.5): its pinned release addresses, in the
 * core's order, the first that answers 200 hashed and ruled on. Nothing that
 * answers is `unreachable`; bytes that are not that release, `not_release`.
 */
export async function checkEndpoint(
	origin: string,
	deps: EndpointCheckDeps = browserDeps
): Promise<EndpointAdmission> {
	const urls = signThisEndpointCheckUrls(origin);
	if (urls.length === 0) return { state: 'invalid' };
	for (const url of urls) {
		let response: Response;
		try {
			response = await deps.fetch(url, {
				cache: 'no-store',
				credentials: 'omit',
				redirect: 'error'
			});
		} catch {
			continue;
		}
		if (!response.ok) continue;
		let observed: string | null;
		try {
			observed = await deps.sha256(await response.arrayBuffer());
		} catch {
			observed = null;
		}
		return signThisEndpointAdmit(url, observed);
	}
	return { state: 'unreachable' };
}

/** Each endpoint's last check, for Settings' status line. */
class EndpointChecks {
	byOrigin = $state<Record<string, EndpointAdmission | 'checking'>>({});
}

export const checks = new EndpointChecks();

/** Check every listed endpoint for Settings (each once per call). */
export function checkAllEndpoints(deps?: EndpointCheckDeps): void {
	for (const origin of signThisEndpointStore.list().list) {
		checks.byOrigin[origin] = 'checking';
		void checkEndpoint(origin, deps).then(
			(admission) => (checks.byOrigin[origin] = admission),
			() => (checks.byOrigin[origin] = { state: 'unreachable' })
		);
	}
}
