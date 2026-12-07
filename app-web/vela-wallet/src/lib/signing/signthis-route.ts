/**
 * Spec 111 B18: where THIS shell sends a signature — the one rule every
 * signing path here asks, and the sheets too (to draw the short sheet and
 * start the endpoint's check when they open).
 *
 * The core decides (`signingRoute`, `signing_venue::signing_route`):
 *
 * - **the web wallet confirms only in SignThis** — its code is served fresh
 *   on every load, so it is never the place a person confirms; every account
 *   goes to the SignThis endpoint that can sign for its domain (the person's
 *   default when it can, else the first that can), or the SignThis extension
 *   the person chose for a `getvela.app` account (spec 110 D13);
 * - **Vela's Chrome extension** honours the account's choice: its own
 *   built-in confirm (`in_vela`, its passkey call naming the account's
 *   domain), or SignThis as above.
 *
 * A development host or preview (the web wallet where its own passkeys are
 * not `getvela.app`'s) signs in the wallet for its own passkeys, as before; a
 * developer pins the rpId to `getvela.app` with the existing seam
 * (`__VELA_WEBAUTHN_PROXY_RPID__`, `relyingPartyId`) to work against
 * SignThis from `localhost`.
 *
 * The parallel space is not moved — the developer environment whose one
 * difference is that a fixed fixture keyset stands in for the authenticator
 * (`#lib/dev/parallel-space.ts`): SignThis cannot reach those keys, so there
 * signatures stay in the wallet, on the fixture. A real key never takes that
 * path.
 */
import type { SigningRoute } from '#lib/core/generated/SigningRoute.ts';
import { ceremonyRoute, signingRoute, type Surface } from '#lib/core/kernels.ts';
import { relyingPartyId } from '#lib/onboarding/core/passkey.ts';
import { loadAccounts } from '#lib/onboarding/core/storage.ts';
import { parallelActive } from '#lib/dev/parallel-flag.svelte.ts';
import { isPackagedApp } from '#lib/extension/page-url.ts';
import type { SignThisChannel } from '#lib/core/kernels.ts';
import { prepareSignThis } from './signthis-handoff.svelte';
import { signThisEndpointStore } from './signthis-endpoints.svelte';

/** Which shell this is: Vela's Chrome extension, or the web wallet. */
export function surfaceHere(): Surface {
	return isPackagedApp() ? 'extension' : 'web';
}

/** Where a request of `method` by the stored `account` goes from this shell. */
export function routeHere(account: unknown, method: string): SigningRoute | null {
	if (parallelActive()) {
		return signingRoute(account, method, 'web', 'localhost', null);
	}
	return signingRoute(
		account,
		method,
		surfaceHere(),
		relyingPartyId(),
		signThisEndpointStore.raw()
	);
}

/**
 * Where a key ceremony of this shell runs, for a flow whose person chose
 * `channel` and (in the extension) `ownRpId`, a domain of their own.
 */
export function ceremonyRouteHere(
	channel: SignThisChannel = 'web',
	ownRpId: string | null = null
): SigningRoute {
	if (parallelActive()) return { type: 'in_vela' };
	return ceremonyRoute(
		surfaceHere(),
		relyingPartyId(),
		signThisEndpointStore.raw(),
		ownRpId,
		channel
	);
}

/**
 * Whether this shell's own passkeys are `getvela.app`'s, so that its
 * ceremonies go to SignThis (the core's rule for this rpId) — Vela's hosts
 * and the Chrome extension, not a development host, a preview or the
 * parallel space.
 */
export function signsForVelaHere(): boolean {
	return ceremonyRouteHere().type === 'signthis';
}

/** The stored record of `address` on this device, if any. */
export function storedAccount(address: string | null | undefined) {
	if (!address) return undefined;
	try {
		return loadAccounts().find((a) => a.address.toLowerCase() === address.toLowerCase());
	} catch {
		return undefined;
	}
}

/**
 * Where a request of `method` by `address` is signed on SignThis from here —
 * the SignThis channel and, for a web endpoint, its origin — or `null` when
 * it is not signed on SignThis.
 */
export function signThisTargetHere(
	address: string | null | undefined,
	method: string
): { channel: SignThisChannel; endpoint: string | null } | null {
	const record = storedAccount(address);
	if (record === undefined) return null;
	const route = routeHere(record, method);
	return route?.type === 'signthis'
		? { channel: route.channel, endpoint: route.endpoint ?? null }
		: null;
}

/** Which SignThis a request of `method` by `address` is signed on from here, or `null`. */
export function signThisChannelHere(
	address: string | null | undefined,
	method: string
): SignThisChannel | null {
	return signThisTargetHere(address, method)?.channel ?? null;
}

/**
 * Whether a request of `method` by `address` is signed on SignThis from here
 * — the short sheet, the check when it opens, the window in the press.
 */
export function signsOnSignThis(address: string | null | undefined, method: string): boolean {
	return signThisChannelHere(address, method) !== null;
}

/**
 * The chosen SignThis extension is gone, or no longer a version the core
 * accepts: the account goes back to a web endpoint, and the door has said
 * why, once. Loaded late: the session is not this module's to hold.
 */
export function backToWebPage(address: string): void {
	void import('#lib/session/core/session.svelte.ts').then(({ session }) =>
		session.chooseVenue(address, { type: 'signthis', channel: 'web' })
	);
}

/**
 * Start the check for a sheet where `address` signs `method` — on the
 * deployment its route names. `again`: the person's "Try again".
 */
export function prepareSignThisFor(
	address: string | null | undefined,
	method: string,
	again = false
): Promise<void> {
	const target = signThisTargetHere(address, method);
	return prepareSignThis(undefined, again, {
		channel: target?.channel ?? 'web',
		endpoint: target?.endpoint ?? undefined,
		onUnusable: () => {
			if (address) backToWebPage(address);
		}
	});
}
