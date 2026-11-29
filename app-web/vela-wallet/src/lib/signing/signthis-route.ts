/**
 * Spec 110 step 3: where THIS shell sends a signature — the one rule every
 * signing path here asks, and the sheets too (to draw the short sheet and
 * start the page's check when they open).
 *
 * The core decides (`signingRouteWeb`, `signing_venue::signing_route_web`):
 * every `getvela.app` account goes to SignThis, whatever venue it stored —
 * Vela's own sheet or `sign.getvela.app` — so an existing account needs
 * nothing from the person and nothing stored changes; a custom-domain
 * account keeps its own page (or its block), exactly as R7 says. The other
 * shells (iOS, Android, desktop) never call it and keep `signingRoute`.
 *
 * Only where this shell's own passkeys are `getvela.app`'s (Vela's hosts,
 * the Chrome extension): on a development host, a preview or a self-hosted
 * copy the keys are that host's own, SignThis (which signs for `getvela.app`)
 * cannot reach them, and R7 is unchanged (`signingRouteWebOn`). A developer
 * pins the rpId to `getvela.app` with the existing seam
 * (`__VELA_WEBAUTHN_PROXY_RPID__`, `relyingPartyId`) to work against
 * SignThis from `localhost`, as the live tests do.
 *
 * The Safari package is not moved (D11: SignThis has no channel that reaches
 * it): there the route is R7's, as before. Nor is the parallel space — the
 * developer environment whose one difference is that a fixed fixture keyset
 * stands in for the authenticator (`#lib/dev/parallel-space.ts`): SignThis
 * cannot reach those keys, so there signatures stay where R7 puts them, on
 * the fixture. A real key never takes that path.
 *
 * Recovery mode (spec 110 D14, D15): the route is `recovery` only where the
 * core says so (`signingRouteWebNow`) — the person's setting is on for the
 * rpId the account's passkeys are under, the signature is one for value, and
 * this shell can name that rpId. The core reads the stored value itself; the
 * account record, a venue and the parallel-space flag (which only ever swaps
 * in the fixture signer, never a real key) cannot turn it on.
 */
import type { SigningRoute } from '#lib/core/generated/SigningRoute.ts';
import {
	signingRoute,
	signingRouteWebNow,
	signThisCeremonyRouteWeb,
	signThisReminderFor
} from '#lib/core/kernels.ts';
import { relyingPartyId } from '#lib/onboarding/core/passkey.ts';
import { loadAccounts } from '#lib/onboarding/core/storage.ts';
import { parallelActive } from '#lib/dev/parallel-flag.svelte.ts';
import { SIGNING_SURFACE } from './surface';
import type { SignThisChannel } from '#lib/core/kernels.ts';
import { prepareSignThis, signThisNow } from './signthis-handoff.svelte';
import { anyRpHere, recoveryMode, signThisTries } from './signthis-recovery.svelte';

/** Where a request of `method` by the stored `account` goes from this shell. */
export function routeHere(account: unknown, method: string): SigningRoute | null {
	if (SIGNING_SURFACE === 'safari_extension' || parallelActive()) {
		return signingRoute(account, method);
	}
	// The person's Recovery mode, as stored: the core reads it (reactive).
	return signingRouteWebNow(account, method, relyingPartyId(), recoveryMode.raw(), anyRpHere());
}

/**
 * Whether this shell's own passkeys are `getvela.app`'s, so that every
 * signature from here goes to SignThis (the core's rule for this rpId,
 * `ceremony_route_web`) — Vela's hosts and the Chrome extension, not a
 * development host, a preview, a self-hosted copy, the Safari package or the
 * parallel space.
 */
export function signsForVelaHere(): boolean {
	if (SIGNING_SURFACE === 'safari_extension' || parallelActive()) return false;
	return signThisCeremonyRouteWeb(null, relyingPartyId()).type === 'signthis';
}

/**
 * Spec 110 D14: whether the failure sheet where `address` signs `method` may
 * remind the person of Recovery mode now — the core's ruling on its own tries
 * (`signThisReminderFor`): never for an account not on SignThis, never with
 * the mode already on.
 */
export function reminderHere(address: string | null | undefined, method: string): boolean {
	if (SIGNING_SURFACE === 'safari_extension' || parallelActive()) return false;
	if (recoveryMode.on()) return false;
	const record = storedAccount(address);
	if (record === undefined) return false;
	void signThisTries.version;
	return signThisReminderFor(record, method, relyingPartyId(), signThisNow());
}

/** Whether `address` signs `method` in recovery from here, now (the core's route). */
export function inRecoveryHere(address: string | null | undefined, method: string): boolean {
	const record = storedAccount(address);
	if (record === undefined) return false;
	return routeHere(record, method)?.type === 'recovery';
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
 * Which SignThis a request of `method` by `address` is signed on from here —
 * the web page, or the extension the person chose for the account (D13) —
 * or `null` when it is not signed on SignThis.
 */
export function signThisChannelHere(
	address: string | null | undefined,
	method: string
): SignThisChannel | null {
	const record = storedAccount(address);
	if (record === undefined) return null;
	const route = routeHere(record, method);
	return route?.type === 'signthis' ? route.channel : null;
}

/**
 * Whether a request of `method` by `address` is signed on SignThis from here
 * — the short sheet, the check when it opens, the window in the press.
 */
export function signsOnSignThis(address: string | null | undefined, method: string): boolean {
	return signThisChannelHere(address, method) !== null;
}

/**
 * The chosen extension is gone, or no longer a version the core accepts: the
 * account goes back to the web page (the core rules on the venue, R1), and
 * the door has said why, once. Loaded late: the session is not this
 * module's to hold.
 */
export function backToWebPage(address: string): void {
	void import('#lib/session/core/session.svelte.ts').then(({ session }) =>
		session.chooseVenue(address, { type: 'signthis', channel: 'web' })
	);
}

/**
 * Start the page's check for a sheet where `address` signs `method` — on the
 * deployment its route names. `again`: the person's "Try again".
 */
export function prepareSignThisFor(
	address: string | null | undefined,
	method: string,
	again = false
): Promise<void> {
	const channel = signThisChannelHere(address, method) ?? 'web';
	return prepareSignThis(undefined, again, {
		channel,
		onUnusable: () => {
			if (address) backToWebPage(address);
		}
	});
}
