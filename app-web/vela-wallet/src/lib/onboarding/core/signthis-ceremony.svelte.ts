/**
 * Spec 110 step 3, the ceremonies: creating a passkey (a new account, or
 * another founding key), finding an account on this device (sign-in, its
 * recovery proof), a proof that a key signs, and a member proof — on
 * SignThis, for every `getvela.app` ceremony of the web wallet and the Chrome
 * extension (`signThisCeremonyRouteWeb`). The wallet's own passkey call is
 * not made for them.
 *
 * "A request with no choice and nothing to warn of … has a sheet of the line
 * and the button": the ceremony waits on {@link signThisCeremony} — one line
 * that says what happens there, and the button that opens SignThis in the
 * person's press (a browser opens a window only inside one). The page's check
 * starts when the line appears; a page that fails it is never opened and the
 * sheet says why, with a way to check again.
 *
 * Creating a key is two requests — the key, then its membership proof, which
 * the registry's challenge for the new key makes possible only once the key
 * exists — so that press holds the window for both: the proof follows in the
 * same window with no second press. A window still held from the previous
 * request is used at once.
 *
 * The request is the core's (`signThisCeremonyRequest`: the challenge is the
 * core's, made from this shell's clock and 8 random bytes, or the registry's
 * for a member proof), and the answer is accepted only by the core:
 * `signThisAcceptCreate` for a new key (rules 1–5: its attestation holds the
 * key and the id it returns; an answer without a public key is refused),
 * `signThisAcceptDiscovery` for a sign-in or a proof (rules 1–4; the key is
 * then found by the machine), `signThisAccept` for a member proof (by the key
 * it names). Nothing the page says is used before that.
 */
import {
	signThisAccept,
	signThisAcceptCreate,
	signThisAcceptDiscovery,
	signThisCeremonyRequest
} from '#lib/core/kernels.ts';
import { PageHandoffError } from '#lib/signing/page-handoff.svelte.ts';
import {
	handOffToSignThis,
	openSignThisInPress,
	prepareSignThis,
	releaseSignThisWindow,
	signThisSession,
	signThisWindowHeld,
	type SignThisDeps
} from '#lib/signing/signthis-handoff.svelte.ts';
import type { Assertion } from '../generated/Assertion';
import type { Registration } from '../generated/Registration';
import { PasskeyError } from './passkey';
import type { PageCeremony } from './page-ceremony';
import * as Registry from './registry';

/** What the line says the ceremony is. */
export type CeremonyLine = 'create' | 'sign_in' | 'confirm';

/** The ceremony waiting for the person's press. */
export interface WaitingCeremony {
	line: CeremonyLine;
	/** Inside the person's press: open SignThis (only once its check passed). */
	press: () => void;
	/** The person closed the sheet: nothing is asked, the ceremony is cancelled. */
	cancel: () => void;
	/** "Try again" on a failed check. */
	recheck: () => void;
}

class Ceremonies {
	// Raw: the waiting ceremony is compared by identity when it ends (a deep
	// proxy would never be `===` the object it was made from).
	current = $state.raw<WaitingCeremony | null>(null);
}

/** The ceremony the sheet shows now, if any. */
export const signThisCeremony = new Ceremonies();

/** Stands in for the browser in tests. */
let deps: SignThisDeps | undefined;
export function setSignThisCeremonyDeps(next: SignThisDeps | undefined): void {
	deps = next;
}

/** The line a ceremony is said with. */
export function ceremonyLine(operation: PageCeremony): CeremonyLine {
	switch (operation.type) {
		case 'register_passkey':
			return 'create';
		case 'authenticate_passkey':
			return 'sign_in';
		case 'sign_proof':
			return operation.purpose === 'verify' ? 'confirm' : 'sign_in';
		default:
			return 'confirm';
	}
}

function randomHex(n: number): string {
	return Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) =>
		b.toString(16).padStart(2, '0')
	).join('');
}

/**
 * Wait for the person's press on the ceremony's line. Resolves once SignThis
 * opened in that press; rejects `cancelled` when the person closed the sheet
 * or the machine gave the ceremony up.
 */
function waitForPress(operation: PageCeremony, signal: AbortSignal | undefined): Promise<void> {
	// A window the previous request's press still holds (a key, then its proof).
	if (signThisWindowHeld()) return Promise.resolve();
	void prepareSignThis(deps);
	// A new key is followed by its proof: one press, one window, two requests.
	const requests = operation.type === 'register_passkey' ? 2 : 1;
	return new Promise<void>((resolve, reject) => {
		const end = () => {
			signal?.removeEventListener('abort', abort);
			if (signThisCeremony.current === waiting) signThisCeremony.current = null;
		};
		const abort = () => {
			end();
			reject(new PasskeyError('cancelled', 'The ceremony was cancelled'));
		};
		const waiting: WaitingCeremony = {
			line: ceremonyLine(operation),
			press: () => {
				if (!openSignThisInPress(deps, requests)) return;
				end();
				resolve();
			},
			cancel: abort,
			recheck: () => void prepareSignThis(deps, true)
		};
		if (signal?.aborted) return abort();
		signal?.addEventListener('abort', abort, { once: true });
		signThisCeremony.current = waiting;
	});
}

/** A hand-off's ending, as a ceremony's failure the machine reads. */
function failure(error: unknown): unknown {
	if (error instanceof PasskeyError) return error;
	if (!(error instanceof PageHandoffError)) {
		// The core would not build the request: nothing was opened.
		return new PasskeyError('other', error instanceof Error ? error.message : String(error));
	}
	if (error.byPerson) return new PasskeyError('cancelled', 'SignThis was closed');
	switch (error.failure) {
		case 'not_opened':
			return new PasskeyError('other', 'SignThis did not pass its check, so it was not opened');
		case 'silent':
			return new PasskeyError('other', 'SignThis did not answer');
		case 'unverified':
			return new PasskeyError('other', `SignThis's answer did not check out (${error.code})`);
		case 'declined':
			return new PasskeyError(
				'other',
				signThisSession.lastRefusal === 'wrong_rp'
					? 'SignThis signs for another domain than getvela.app'
					: `SignThis refused this request (${signThisSession.lastRefusal ?? 'refused'})`
			);
		default:
			return new PasskeyError('other', `SignThis did not finish (${error.failure})`);
	}
}

/**
 * Run `operation` on SignThis and bring back the machine's own
 * `Registration` / `Assertion`, as the core accepted it. Throws a
 * {@link PasskeyError}, as the wallet's own ceremony would: `cancelled` for
 * the person's no (the sheet closed, SignThis closed or declined), `other`
 * with the reason for anything else.
 */
export async function ceremonyOnSignThis(
	operation: PageCeremony,
	options: {
		walletName: string;
		/** A member proof: the registry's challenge this shell fetched, hex. */
		memberChallengeHex?: string | null;
		signal?: AbortSignal;
	}
): Promise<
	{ type: 'registered'; registration: Registration } | { type: 'asserted'; assertion: Assertion }
> {
	const deployment = operation.type === 'sign_member_proof' ? await Registry.deployment() : null;
	await waitForPress(operation, options.signal);
	const build = (idHex: string) =>
		signThisCeremonyRequest(
			{
				operation,
				walletName: options.walletName || 'Vela',
				registry: Registry.registryUrl(),
				deployment,
				memberChallengeHex: options.memberChallengeHex ?? null,
				nowMs: Date.now(),
				nonceHex: randomHex(8)
			},
			idHex
		);
	try {
		if (operation.type === 'register_passkey') {
			const created = await handOffToSignThis(
				{
					kind: 'ceremony',
					signer: options.walletName,
					build,
					accept: (answer, kept) => signThisAcceptCreate({ request: kept, answer }),
					signal: options.signal
				},
				deps
			);
			return {
				type: 'registered',
				registration: {
					credential_id: created.credentialId,
					attestation_object_hex: created.attestationObjectHex,
					client_data_json_hex: created.clientDataJSONHex,
					authenticator_attachment: created.attachment ?? '',
					transports: created.transports.join(','),
					// A `getvela.app` key, made on SignThis: no page of its own to remember.
					signer_origin: null
				}
			};
		}
		if (operation.type === 'sign_member_proof') {
			const challenge = options.memberChallengeHex ?? '';
			const signed = await handOffToSignThis(
				{
					kind: 'ceremony',
					signer: options.walletName,
					build,
					accept: (answer, kept) =>
						signThisAccept({
							request: kept,
							answer,
							keys: [
								{ credentialId: operation.credential_id, publicKeyHex: operation.public_key_hex }
							],
							digestHex: challenge
						}),
					signal: options.signal
				},
				deps
			);
			return {
				type: 'asserted',
				assertion: {
					credential_id: signed.credentialId,
					signature_der_hex: signed.signatureHex,
					authenticator_data_hex: signed.authenticatorDataHex,
					client_data_json_hex: signed.clientDataJSONHex,
					user_id_hex: null,
					authenticator_attachment: ''
				}
			};
		}
		const found = await handOffToSignThis(
			{
				kind: 'ceremony',
				signer: options.walletName,
				build,
				accept: (answer, kept) => signThisAcceptDiscovery({ request: kept, answer }),
				signal: options.signal
			},
			deps
		);
		return {
			type: 'asserted',
			assertion: {
				credential_id: found.credentialId,
				signature_der_hex: found.signatureHex,
				authenticator_data_hex: found.authenticatorDataHex,
				client_data_json_hex: found.clientDataJSONHex,
				user_id_hex: found.userHandleHex,
				authenticator_attachment: found.attachment ?? ''
			}
		};
	} catch (error) {
		releaseSignThisWindow();
		throw failure(error);
	}
}
