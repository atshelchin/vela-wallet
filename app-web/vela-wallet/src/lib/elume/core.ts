/**
 * Spec 110 I2, I3 — the core's every decision about Elume
 * (`vela_core::elume_link`), JSON in and out, typed for the web. Callable
 * once `loadCore()` has resolved, like every kernel (`#lib/core/kernels.ts`).
 *
 * The shell supplies randomness, the clock and HTTP; nothing here decides.
 */
import * as wasm from '../../../../../rust/pkg-web/vela_core.js';

/** One request to send exactly: `bearer` → `Authorization: Bearer …`; a `body` is JSON. */
export interface ElumeHttp {
	method: string;
	url: string;
	bearer: string | null;
	body: string | null;
}

/** Why a sign-in or a call did not work (`elume_link::LinkError`). */
export type ElumeProblem =
	| { kind: 'sign_in'; detail: string }
	| { kind: 'refused'; detail: string }
	| { kind: 'not_ours'; detail: string }
	| { kind: 'malformed'; detail: string }
	| { kind: 'unavailable' | 'not_configured' | 'expired' };

/** A sign-in under way (`elume_link::Pending`), kept until the exchange is answered. */
export interface ElumePending {
	site: string;
	account: string;
	installation: string;
	label: string;
	nonce: string;
	chain_id: number;
	expires_at_ms: number;
	message: string;
	method: string;
	params: unknown;
	digest_hex: string;
}

/** What the wallet keeps of a sign-in, per (Elume, account). */
export interface ElumeCredential {
	site: string;
	address: string;
	client_id: string;
	client_token: string;
	installation: string;
	expires_at_ms: number;
}

/** The Elume account's plan and points. */
export interface ElumeAccountView {
	plan: string | null;
	plan_ends_ms: number | null;
	points_left: number | null;
	billing: string;
}

/** An explanation asked for, kept until Elume answers. */
export interface ElumeExplaining {
	site: string;
	address: string;
	sent: string;
	request_hash: string;
	id: string;
	expect: string;
	locale: string;
	request: ElumeHttp;
}

/** Elume's grade of a line, kept on every line. */
export type ElumeGrade = 'fact' | 'simulation' | 'inference' | 'claim' | 'inconclusive';

/** One of Elume's lines: its own words, its grade. */
export interface ElumeLine {
	text: string;
	grade: ElumeGrade;
	source: 'explained';
}

/** What the explained block shows of Elume's answer (`elume_link::Explained`). */
export type ElumeExplained =
	| {
			kind: 'shown';
			plain: ElumeLine | null;
			lines: ElumeLine[];
			warnings: number;
			handoff: string;
	  }
	| { kind: 'nothing'; handoff: string }
	| { kind: 'mismatch' }
	| { kind: 'sign_in'; reason: string; handoff: string }
	| { kind: 'payment'; reason: string; handoff: string }
	| { kind: 'quiet' };

type Answer<T, E = ElumeProblem> = { ok: T } | { error: E };

function read<T, E = ElumeProblem>(json: string): Answer<T, E> {
	return JSON.parse(json) as Answer<T, E>;
}

export interface ElumeConstants {
	defaultSite: string;
	app: string;
	installationKey: string;
	clientsKey: string;
	chains: number[];
	/** Spec 111 B18: where the person's own Elume is stored (`vela.elume.site`). */
	siteKey: string;
}

let constants: ElumeConstants | null = null;
export function elumeConstants(): ElumeConstants {
	constants ??= JSON.parse(wasm.elumeConstants()) as ElumeConstants;
	return constants;
}

/** Spec 111 B18: the Elume asked — the stored setting when it reads as one, else Elume's own. */
export const elumeSiteOf = (stored: string | null, dev: boolean): string =>
	wasm.elumeSiteOf(stored ?? undefined, dev);
/** Spec 111 B18: an Elume typed on Service endpoints, as it is stored, or why not. */
export const elumeSiteSetting = (
	typed: string,
	dev: boolean
): { ok: string } | { error: unknown } =>
	JSON.parse(wasm.elumeSiteSetting(typed, dev)) as { ok: string } | { error: unknown };
export const elumeInstallationId = (random: Uint8Array): string => wasm.elumeInstallationId(random);
export const elumeLabelOk = (label: string): boolean => wasm.elumeLabelOk(label);
export const elumeBegin = (site: string) => read<ElumeHttp>(wasm.elumeBegin(site));
export const elumeSignRequest = (
	site: string,
	account: string,
	installation: string,
	label: string,
	status: number,
	body: string,
	now: number
) =>
	read<ElumePending>(wasm.elumeSignRequest(site, account, installation, label, status, body, now));

/** The assertion `signThisAccept` returned, and the account's founding keys. */
export const elumeExchange = (
	pending: ElumePending,
	assertion: {
		credentialId: string;
		signatureHex: string;
		authenticatorDataHex: string;
		clientDataJSONHex: string;
	},
	keys: { credentialId: string; publicKeyHex: string }[],
	code: string | null,
	now: number
) =>
	read<ElumeHttp>(
		wasm.elumeExchange(
			JSON.stringify(pending),
			JSON.stringify({
				credentialId: assertion.credentialId,
				signatureHex: assertion.signatureHex,
				authenticatorDataHex: assertion.authenticatorDataHex,
				clientDataJSONHex: assertion.clientDataJSONHex
			}),
			JSON.stringify(keys),
			code ?? undefined,
			now
		)
	);
export const elumeAccept = (pending: ElumePending, status: number, body: string, now: number) =>
	read<ElumeCredential>(wasm.elumeAccept(JSON.stringify(pending), status, body, now));
export const elumeDisconnect = (credential: ElumeCredential) =>
	read<ElumeHttp>(wasm.elumeDisconnect(JSON.stringify(credential)));
export const elumeDisconnected = (status: number, body: string) =>
	read<true>(wasm.elumeDisconnected(status, body));
export const elumeAccountRequest = (credential: ElumeCredential) =>
	read<ElumeHttp>(wasm.elumeAccountRequest(JSON.stringify(credential)));
export const elumeAccount = (status: number, body: string) =>
	read<ElumeAccountView>(wasm.elumeAccount(status, body));
export const elumeAccountUrl = (site: string): string => wasm.elumeAccountUrl(site);
export const elumeIsLive = (credential: ElumeCredential, now: number): boolean =>
	wasm.elumeIsLive(JSON.stringify(credential), now);
export function elumeTouched(credential: ElumeCredential, now: number): ElumeCredential {
	const answer = read<ElumeCredential>(wasm.elumeTouched(JSON.stringify(credential), now));
	return 'ok' in answer ? answer.ok : credential;
}
export const elumeExplainRequest = (
	credential: ElumeCredential | null,
	request: string,
	locale: string,
	now: number
) =>
	read<ElumeExplaining, { kind: 'sign_in' | 'not_explained' | 'malformed'; detail?: string }>(
		wasm.elumeExplainRequest(JSON.stringify(credential), request, locale, now)
	);
export function elumeExplainAccept(
	explaining: ElumeExplaining,
	status: number,
	body: string
): ElumeExplained {
	const answer = read<ElumeExplained>(
		wasm.elumeExplainAccept(JSON.stringify(explaining), status, body)
	);
	return 'ok' in answer ? answer.ok : { kind: 'quiet' };
}
export const elumeHandoffUrl = (site: string, request: string): string =>
	wasm.elumeHandoffUrl(site, request);
export const elumeStored = (store: string, site: string, address: string) =>
	JSON.parse(wasm.elumeStored(store, site, address)) as ElumeCredential | null;
export const elumeKept = (store: string, credential: ElumeCredential): string =>
	wasm.elumeKept(store, JSON.stringify(credential));
export const elumeForgotten = (store: string, site: string, address: string): string =>
	wasm.elumeForgotten(store, site, address);
/** The risk Elume's block is drawn with: the core's, raised by a warning of Elume's, never lowered. */
export const elumeExplainedRisk = (
	coreRisk: 'safe' | 'normal' | 'caution' | 'danger',
	warnings: number
): 'safe' | 'normal' | 'caution' | 'danger' =>
	wasm.elumeExplainedRisk(coreRisk, warnings) as 'safe' | 'normal' | 'caution' | 'danger';
