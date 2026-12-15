/**
 * Spec 111 B18: where the web wallet sends a signature — the one rule every
 * signing path here asks, and the sheets too (to draw the short sheet and
 * start the endpoint's check when they open).
 *
 * The core decides (`signingRoute`, `signing_venue::signing_route`): **the
 * web wallet confirms only in SignThis** — its code is served fresh on every
 * load, so it is never the place a person confirms; every account goes to the
 * SignThis endpoint that can sign for its domain (the person's default when
 * it can, else the first that can), or the SignThis extension the person
 * chose for a Vela account (spec 110 D13). Spec 114 (C4): a legacy
 * `getvela.app` key signs only in SignThis's extension — never on a web page,
 * and nothing falls back to one; every new key is `signthis.getvela.app`'s.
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
import { ceremonyRoute, signingRoute } from '#lib/core/kernels.ts';
import { relyingPartyId } from '#lib/onboarding/core/passkey.ts';
import { loadAccounts } from '#lib/onboarding/core/storage.ts';
import { parallelActive } from '#lib/dev/parallel-flag.svelte.ts';
import type { SignThisChannel } from '#lib/core/kernels.ts';
import { accountRpIdOfSigners } from '#lib/core/keys.ts';
import { signersKept } from '#lib/services/signers.ts';
import { prepareSignThis } from './signthis-handoff.svelte';
import { signThisEndpointStore } from './signthis-endpoints.svelte';

/** Spec 114 (C4): the legacy rpId, whose keys sign only in SignThis's extension. */
export const LEGACY_RP_ID = 'getvela.app';

/** Spec 114 (C1): the rpId of every new passkey. */
export const NEW_RP_ID = 'signthis.getvela.app';

/** Is `rpId` the legacy `getvela.app`? */
export function isLegacyRpId(rpId: string | null | undefined): boolean {
	return (rpId ?? '').trim().toLowerCase() === LEGACY_RP_ID;
}

/**
 * Where a request of `method` by the stored `account` goes from here —
 * `rpId`: the keys asked, when not the account's own (spec 114 C2).
 */
export function routeHere(
	account: unknown,
	method: string,
	rpId?: string | null
): SigningRoute | null {
	if (parallelActive()) return signingRoute(account, method, 'localhost', null);
	return signingRoute(account, method, relyingPartyId(), signThisEndpointStore.raw(), rpId);
}

/**
 * Spec 114 (C2): the rpId of the keys a signature by `account` on `chainId`
 * is asked of — the account's own, or, on a network not updated since a
 * migration, the founding keys' (read with the network's owners, kept a
 * minute: `signersKept`).
 */
export function signatureRpId(
	account: { address: string; signing_domain: string },
	chainId: number | undefined
): string {
	const signers = chainId === undefined ? null : signersKept(account.address, chainId);
	if (signers === null) return account.signing_domain;
	try {
		return accountRpIdOfSigners(account, signers) ?? account.signing_domain;
	} catch {
		return account.signing_domain;
	}
}

/**
 * Where a key ceremony runs here, for a flow whose person chose `channel`,
 * for keys of `rpId` (absent: a new key's).
 */
export function ceremonyRouteHere(
	channel: SignThisChannel = 'web',
	rpId?: string | null
): SigningRoute {
	if (parallelActive()) return { type: 'in_vela' };
	return ceremonyRoute(relyingPartyId(), signThisEndpointStore.raw(), channel, rpId);
}

/**
 * Whether this page's own passkeys are `getvela.app`'s, so that its
 * ceremonies go to SignThis (the core's rule for this rpId) — Vela's hosts,
 * not a development host, a preview or the parallel space.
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
	method: string,
	chainId?: number
): { channel: SignThisChannel; endpoint: string | null; legacy: boolean } | null {
	const record = storedAccount(address);
	if (record === undefined) return null;
	const rpId = signatureRpId(record, chainId);
	const route = routeHere(record, method, rpId);
	return route?.type === 'signthis'
		? { channel: route.channel, endpoint: route.endpoint ?? null, legacy: isLegacyRpId(rpId) }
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
	again = false,
	chainId?: number
): Promise<void> {
	const target = signThisTargetHere(address, method, chainId);
	return prepareSignThis(undefined, again, {
		channel: target?.channel ?? 'web',
		endpoint: target?.endpoint ?? undefined,
		// Spec 114 (C4): a legacy key has no web page to go back to.
		extensionOnly: target?.legacy ?? false,
		onUnusable: () => {
			if (address && !target?.legacy) backToWebPage(address);
		}
	});
}
