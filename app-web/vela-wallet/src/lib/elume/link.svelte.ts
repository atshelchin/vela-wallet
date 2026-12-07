/**
 * Spec 110 I3 — signing in to Elume, on the web wallet and Vela's Chrome
 * extension (which packages this client). The decisions are the core's
 * (`vela_core::elume_link`, `./core.ts`); this is the browser's part: the
 * randomness, the clock, the three requests, and the signature, made
 * through SignThis like any message (I1).
 *
 * - **When**: only on the person's press of "Explain with Elume" on a
 *   signing sheet, for that sheet's account — never before, never by itself.
 *   Each account signs in for itself (Elume's account is the address).
 * - **What is kept**: one credential per (Elume, account) in `localStorage`
 *   under the core's key (`vela.elume.clients`), where spec 106 keeps its
 *   token on the web; and an installation id made once for Elume alone
 *   (`vela.elume.installation`, not spec 106's). Both are under `vela.`, so
 *   an erase of this device takes them.
 * - **Disconnect** forgets the credential first, then asks Elume to remove
 *   it; whatever Elume answers, the wallet holds it no more.
 *
 * Elume's host is the person's (Settings → Service endpoints, spec 111 B18)
 * or `https://elume.dev`; a developer build may also name a local one with
 * `VITE_ELUME_SITE`. The core refuses any host that is not `https://…` (a
 * loopback stand-in only in development).
 */
import { signingPlan, signThisAccept, signThisSignatureRequest } from '#lib/core/kernels.ts';
import { loadAccounts } from '#lib/onboarding/core/storage.ts';
import {
	handOffToSignThis,
	openSignThisInPress,
	releaseSignThisWindow,
	signThisDoor
} from '#lib/signing/signthis-handoff.svelte.ts';
import { PageHandoffError } from '#lib/signing/page-handoff.svelte.ts';
import { backToWebPage, routeHere } from '#lib/signing/signthis-route.ts';
import {
	elumeAccept,
	elumeAccount,
	elumeAccountRequest,
	elumeBegin,
	elumeConstants,
	elumeDisconnect,
	elumeDisconnected,
	elumeExchange,
	elumeForgotten,
	elumeInstallationId,
	elumeIsLive,
	elumeKept,
	elumeSignRequest,
	elumeSiteOf,
	elumeSiteSetting as elumeSiteSetting_,
	elumeStored,
	elumeTouched,
	type ElumeAccountView,
	type ElumeCredential,
	type ElumeHttp,
	type ElumeProblem
} from './core';

/**
 * Elume's host (spec 111 B18): the one the person set on Service endpoints —
 * their own deployment, https only — else Elume's own. A development build
 * may still name a local stand-in with `VITE_ELUME_SITE`, and only it may
 * name a loopback one.
 */
export function elumeSite(): string {
	void elumeSiteSetting.version;
	const dev = import.meta.env.DEV === true;
	const stored = elumeSiteSetting.raw();
	if (stored !== null) return elumeSiteOf(stored, dev);
	const configured = dev ? (import.meta.env.VITE_ELUME_SITE as string | undefined)?.trim() : '';
	return configured ? elumeSiteOf(configured, dev) : elumeConstants().defaultSite;
}

/** The person's Elume setting (`vela.elume.site`), reactive. */
class ElumeSiteSetting {
	version = $state(0);

	raw(): string | null {
		void this.version;
		try {
			return typeof localStorage === 'undefined'
				? null
				: localStorage.getItem(elumeConstants().siteKey);
		} catch {
			return null;
		}
	}

	/**
	 * Set the person's Elume (`''`: back to Elume's own). `false` when the
	 * core would not take it (not https, or a loopback outside development).
	 */
	set(typed: string): boolean {
		const key = elumeConstants().siteKey;
		const trimmed = typed.trim();
		try {
			if (trimmed === '') {
				localStorage.removeItem(key);
			} else {
				const rule = elumeSiteSetting_(trimmed, import.meta.env.DEV === true);
				if (!('ok' in rule)) return false;
				localStorage.setItem(key, rule.ok);
			}
		} catch {
			return false;
		}
		this.version += 1;
		return true;
	}
}

export const elumeSiteSetting = new ElumeSiteSetting();

/** What Elume's account page lists this client as. */
export function elumeLabel(): string {
	const extension = typeof location !== 'undefined' && location.protocol === 'chrome-extension:';
	return extension ? 'Chrome extension' : 'Web';
}

function storage(): Storage | null {
	try {
		return typeof localStorage === 'undefined' ? null : localStorage;
	} catch {
		return null;
	}
}

/** The installation id for Elume alone: made once, then kept. */
function installation(): string {
	const store = storage();
	const key = elumeConstants().installationKey;
	const kept = store?.getItem(key);
	if (kept) return kept;
	const made = elumeInstallationId(crypto.getRandomValues(new Uint8Array(16)));
	store?.setItem(key, made);
	return made;
}

function record(): string {
	return storage()?.getItem(elumeConstants().clientsKey) ?? '';
}

function write(value: string): void {
	storage()?.setItem(elumeConstants().clientsKey, value);
	elumeLink.version += 1;
}

/** Reactive: bumped whenever a credential is kept or forgotten. */
class ElumeLinkState {
	version = $state(0);
	/** The account a sign-in is under way for, if any. */
	signingIn = $state<string | null>(null);
	/** The account whose last sign-in failed (not declined), for one line. */
	failedFor = $state<string | null>(null);
	/** The account signed in during this sheet: said once on the form. */
	justSignedIn = $state<string | null>(null);
}
export const elumeLink = new ElumeLinkState();

/** The kept credential for `address` on this Elume, live or not. */
export function elumeCredential(address: string): ElumeCredential | null {
	void elumeLink.version;
	return elumeStored(record(), elumeSite(), address);
}

/** Whether `address` holds a credential that may still be sent. */
export function elumeSignedIn(address: string, now = Date.now()): boolean {
	const credential = elumeCredential(address);
	return credential !== null && elumeIsLive(credential, now);
}

/** Forget `address`'s credential here (no request). */
export function elumeForget(address: string): void {
	write(elumeForgotten(record(), elumeSite(), address));
}

/** After a use Elume answered: its ninety days move, here too. */
export function elumeUsed(credential: ElumeCredential, now = Date.now()): void {
	write(elumeKept(record(), elumeTouched(credential, now)));
}

/** One request, exactly as the core wrote it; no cookies, no cache, no redirect. */
export async function elumeSend(
	request: ElumeHttp,
	signal?: AbortSignal
): Promise<{ status: number; body: string }> {
	const headers: Record<string, string> = {};
	if (request.body !== null) headers['content-type'] = 'application/json';
	if (request.bearer !== null) headers.authorization = `Bearer ${request.bearer}`;
	const response = await fetch(request.url, {
		method: request.method,
		headers,
		body: request.body ?? undefined,
		credentials: 'omit',
		cache: 'no-store',
		redirect: 'error',
		referrerPolicy: 'no-referrer',
		signal
	});
	return { status: response.status, body: await response.text() };
}

/** How a sign-in ended, for the sheet. */
export type ElumeSignInOutcome =
	| { kind: 'signed_in' }
	/** The person closed or declined SignThis: nothing to say. */
	| { kind: 'declined' }
	/** Anything else: one line, and the offer stays. */
	| { kind: 'failed'; why: ElumeProblem | { kind: 'signthis'; detail: string } };

/**
 * "Explain with Elume" for an account with no live credential: in the
 * person's press, open SignThis (its check already passed on this sheet) —
 * then ask Elume for a nonce, have SignThis sign the core's message for the
 * account on Elume's chain, and trade the signature for a credential.
 *
 * Call it inside the press: the browser opens SignThis's window only there.
 * `false`: nothing opened (the door is not ready, the window was blocked,
 * another sign-in is under way), nothing sent.
 */
export function elumeSignInInPress(
	address: string,
	done?: (outcome: ElumeSignInOutcome) => void
): boolean {
	if (elumeLink.signingIn !== null) return false;
	const account = loadAccounts().find((a) => a.address.toLowerCase() === address.toLowerCase());
	if (account === undefined) return false;
	if (signThisDoor.phase !== 'ready' || !openSignThisInPress()) return false;
	elumeLink.signingIn = account.address;
	elumeLink.failedFor = null;
	void signIn(account).then(
		(outcome) => {
			elumeLink.signingIn = null;
			if (outcome.kind === 'signed_in') elumeLink.justSignedIn = account.address;
			if (outcome.kind === 'failed') elumeLink.failedFor = account.address;
			done?.(outcome);
		},
		() => {
			elumeLink.signingIn = null;
			elumeLink.failedFor = account.address;
			done?.({ kind: 'failed', why: { kind: 'unavailable' } });
		}
	);
	return true;
}

async function signIn(
	account: ReturnType<typeof loadAccounts>[number]
): Promise<ElumeSignInOutcome> {
	const site = elumeSite();
	const begun = elumeBegin(site);
	if ('error' in begun) {
		releaseSignThisWindow();
		return { kind: 'failed', why: begun.error };
	}
	let nonce: { status: number; body: string };
	try {
		nonce = await elumeSend(begun.ok);
	} catch {
		releaseSignThisWindow();
		return { kind: 'failed', why: { kind: 'unavailable' } };
	}
	const pending = elumeSignRequest(
		site,
		account.address,
		installation(),
		elumeLabel(),
		nonce.status,
		nonce.body,
		Date.now()
	);
	if ('error' in pending) {
		releaseSignThisWindow();
		return { kind: 'failed', why: pending.error };
	}
	const p = pending.ok;
	const keys =
		account.keys.length > 0
			? account.keys.map((k) => ({ credentialId: k.credential_id, publicKeyHex: k.public_key_hex }))
			: [{ credentialId: account.id, publicKeyHex: account.public_key_hex }];
	const plan = signingPlan(account);
	const route = routeHere(account, p.method);
	let assertion: Awaited<ReturnType<typeof signThisAccept>>;
	try {
		// Signed like any message (I1): the wallet's own `personal_sign` of the
		// core's text — no site — on the chain Elume named, over exactly the
		// digest the core computed (it refuses a request whose `expect` is not).
		assertion = await handOffToSignThis({
			kind: 'elume',
			signer: account.name,
			keyLabel: plan?.key_label ?? null,
			channel: route?.type === 'signthis' ? route.channel : 'web',
			onUnusable: () => backToWebPage(account.address),
			build: (idHex) =>
				signThisSignatureRequest(
					{
						method: p.method,
						params: p.params,
						origin: '',
						chainId: p.chain_id,
						account: account.address,
						accountName: account.name,
						credentialIdsHex: keys.map((k) => k.credentialId),
						keyRoute: plan?.key ?? undefined,
						userOp: null,
						calls: [],
						digestHex: p.digest_hex
					},
					idHex
				),
			accept: (answer, kept) =>
				signThisAccept({ request: kept, answer, keys, digestHex: p.digest_hex })
		});
	} catch (error) {
		if (error instanceof PageHandoffError && error.byPerson) return { kind: 'declined' };
		return {
			kind: 'failed',
			why: { kind: 'signthis', detail: error instanceof Error ? error.message : String(error) }
		};
	}
	// The account's code on Elume's chain is not read: the envelope of ERC-6492
	// goes either way, which Elume's validator takes from a deployed account too.
	const exchange = elumeExchange(p, assertion, keys, null, Date.now());
	if ('error' in exchange) return { kind: 'failed', why: exchange.error };
	let answer: { status: number; body: string };
	try {
		answer = await elumeSend(exchange.ok);
	} catch {
		return { kind: 'failed', why: { kind: 'unavailable' } };
	}
	const accepted = elumeAccept(p, answer.status, answer.body, Date.now());
	if ('error' in accepted) return { kind: 'failed', why: accepted.error };
	write(elumeKept(record(), accepted.ok));
	return { kind: 'signed_in' };
}

/**
 * "Disconnect": the credential is forgotten here at once, then Elume is
 * asked to remove it. `true` when Elume removed it (or it was gone);
 * `false` when Elume could not be told — the token is no longer here
 * either way.
 */
export async function elumeDisconnectAccount(address: string): Promise<boolean> {
	const credential = elumeCredential(address);
	if (credential === null) return true;
	elumeForget(address);
	const request = elumeDisconnect(credential);
	if ('error' in request) return false;
	try {
		const answer = await elumeSend(request.ok);
		return 'ok' in elumeDisconnected(answer.status, answer.body);
	} catch {
		return false;
	}
}

/** A plan read is reused this long: a settings page drawn twice asks once. */
const ACCOUNT_REUSE_MS = 60_000;
/** Not state: a cache no screen draws from. */
const accountRead: Record<string, { at: number; view: ElumeAccountView }> = {};

/** The Elume account's plan and points, or why not; a dead credential is forgotten. */
export async function elumeAccountOf(
	address: string,
	signal?: AbortSignal
): Promise<{ ok: ElumeAccountView } | { error: ElumeProblem | { kind: 'network' } }> {
	const credential = elumeCredential(address);
	if (credential === null || !elumeIsLive(credential, Date.now())) {
		return { error: { kind: 'sign_in', detail: '' } };
	}
	const key = `${credential.site}|${credential.address}|${credential.client_id}`;
	const recent = accountRead[key];
	if (recent !== undefined && Date.now() - recent.at < ACCOUNT_REUSE_MS) return { ok: recent.view };
	const request = elumeAccountRequest(credential);
	if ('error' in request) return request;
	let answer: { status: number; body: string };
	try {
		answer = await elumeSend(request.ok, signal);
	} catch {
		return { error: { kind: 'network' } };
	}
	const read = elumeAccount(answer.status, answer.body);
	if ('error' in read && read.error.kind === 'sign_in') elumeForget(address);
	else if ('ok' in read) {
		accountRead[key] = { at: Date.now(), view: read.ok };
		elumeUsed(credential);
	}
	return read;
}
