/**
 * Spec 110 step 3, the ceremonies: creating a passkey (a new account, or
 * another founding key), finding an account on this device (sign-in, its
 * recovery proof), and a proof that a key signs — on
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
 * Creating a key is two requests — the key, then the proof that it signs,
 * which the core asks for only once the key exists — so that press holds the
 * window for both: the proof follows in the same window with no second press.
 * A window still held from the previous request is used at once.
 *
 * The request is the core's (`signThisCeremonyRequest`: the challenge is the
 * core's, made from this shell's clock and 8 random bytes), and the answer is
 * accepted only by the core:
 * `signThisAcceptCreate` for a new key (rules 1–5: its attestation holds the
 * key and the id it returns; an answer without a public key is refused),
 * `signThisAcceptDiscovery` for a sign-in or a proof (rules 1–4; the key is
 * then found by the machine). Nothing the page says is used before that.
 *
 * **The extension, by the person's choice** (spec 110 D16, B48). A create or
 * a sign-in is one *flow* ({@link CeremonyFlow}, one per machine). On a card
 * of a flow not yet decided, the wallet looks for SignThis's extension (the
 * core rules on its hash, S6); found at a version the core accepts, the card
 * carries one quiet line that opens it in the press
 * ({@link WaitingCeremony.useExtension}). The flow's first press that opens
 * SignThis — the button or the line — fixes which one the rest of the flow
 * uses; the core then routes its ceremonies there (`ceremonyRoute`).
 * Nothing here chooses the extension by itself, and nothing moves a flow off
 * it by itself: gone, the door checks the web page in its place and says why,
 * and the person's press on the button is what opens the web page. An
 * extension that refuses because it signs for another domain (`wrong_rp`)
 * keeps the card up with that sentence and the button to open it again.
 *
 * **Legacy passkeys** (spec 114 C1, C4). Every ceremony names its rpId: a new
 * key's, `signthis.getvela.app`, unless the person takes the sign-in card's
 * second quiet line — an older passkey of `getvela.app` — which runs the
 * flow in SignThis's extension, for `getvela.app`, and nowhere else. With no
 * extension the wallet accepts, the card says where those keys sign, and
 * nothing opens. No passkey is created under `getvela.app` again.
 */
import {
	signThisAcceptCreate,
	signThisAcceptDiscovery,
	signThisCeremonyRequest
} from '#lib/core/kernels.ts';
import { PageHandoffError } from '#lib/signing/page-handoff.svelte.ts';
import type { SignThisChannel } from '#lib/core/kernels.ts';
import {
	checkSignThisExtension,
	handOffToSignThis,
	openCheckedExtensionInPress,
	openSignThisInPress,
	prepareSignThis,
	releaseSignThisWindow,
	signThisDoor,
	signThisNow,
	signThisSession,
	signThisWindowHeld,
	type CheckedExtension,
	type SignThisDeps
} from '#lib/signing/signthis-handoff.svelte.ts';
import type { Assertion } from '../generated/Assertion';
import type { Registration } from '../generated/Registration';
import { PasskeyError } from './passkey';
import type { ShellOperation } from '../generated/ShellOperation';

/** The three operations a ceremony runs. */
export type PageCeremony = Extract<
	ShellOperation,
	{ type: 'register_passkey' | 'authenticate_passkey' | 'sign_proof' }
>;

/** What the line says the ceremony is. */
export type CeremonyLine = 'create' | 'sign_in' | 'confirm';

/**
 * Spec 110 D16, B48: one create or one sign-in — the machine that runs it —
 * and the SignThis its person chose for it. One per machine (the executor's),
 * so a new flow starts undecided, on the web page.
 */
export interface CeremonyFlow {
	/** `null` until the flow's first press that opens SignThis; then fixed. */
	channel: SignThisChannel | null;
	/**
	 * Spec 114: the rpId of the keys the flow asks — `null` for a new key's
	 * (`signthis.getvela.app`), `getvela.app` once the person took the
	 * legacy line (then the extension only).
	 */
	rpId: string | null;
}

/** A flow not decided yet. */
export function newCeremonyFlow(): CeremonyFlow {
	return { channel: null, rpId: null };
}

/** Spec 114 (C1): the rpId every new passkey is made under. */
const NEW_RP_ID = 'signthis.getvela.app';

/** Spec 114 (C4): the legacy rpId, asked only in SignThis's extension. */
const LEGACY_RP_ID = 'getvela.app';

/** The ceremony waiting for the person's press. */
export interface WaitingCeremony {
	line: CeremonyLine;
	/** Inside the person's press: open SignThis (only once its check passed). */
	press: () => void;
	/**
	 * Spec 110 D16: inside the person's press on the card's quiet line — open
	 * the SignThis extension the card found, and keep the flow there. Only on
	 * a card of a flow not decided yet; the line is drawn only while
	 * {@link Ceremonies.extension} holds an accepted extension.
	 */
	useExtension?: () => void;
	/**
	 * Spec 114 (C4): inside the person's press on the sign-in card's second
	 * quiet line — an older `getvela.app` passkey: the flow moves to the
	 * extension, for `getvela.app`. Only on a sign-in card of a flow not
	 * decided yet. With no extension the wallet accepts, nothing opens and
	 * {@link Ceremonies.legacyBlocked} says why.
	 */
	useLegacy?: () => void;
	/** The person closed the sheet: nothing is asked, the ceremony is cancelled. */
	cancel: () => void;
	/** "Try again" on a failed check. */
	recheck: () => void;
	/**
	 * The extension refused the last request because it signs for another
	 * domain (`wrong_rp`): the card says to set it to `getvela.app`.
	 */
	refusal: 'wrong_rp' | null;
}

class Ceremonies {
	// Raw: the waiting ceremony is compared by identity when it ends (a deep
	// proxy would never be `===` the object it was made from).
	current = $state.raw<WaitingCeremony | null>(null);
	/**
	 * Spec 110 D16: the SignThis extension the card on screen found at a
	 * version the core accepts — what its line opens. `null`: not looked for
	 * (a flow already decided), not found, or not accepted: no line.
	 */
	extension = $state.raw<CheckedExtension | null>(null);
	/**
	 * Spec 114 (C4): the person asked for an older passkey and no extension
	 * the wallet accepts is in this browser — the card says where those keys
	 * sign (desktop Chrome with SignThis's extension).
	 */
	legacyBlocked = $state(false);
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

/** Which card's look for the extension is the latest (an older one's answer is dropped). */
let looks = 0;

/**
 * Spec 110 D16: look for the SignThis extension for the card on screen — its
 * `sign.html` fetched and hashed, the core's ruling. Only an accepted version
 * gives the card its line; anything else says nothing.
 */
function lookForExtension(): void {
	const look = ++looks;
	signThisCeremony.extension = null;
	void checkSignThisExtension(deps).then(
		(found) => {
			if (look !== looks || found.launch === null) return;
			signThisCeremony.extension = {
				launch: found.launch,
				checkedAt: deps?.now() ?? signThisNow()
			};
		},
		() => {}
	);
}

/**
 * Wait for the person's press on the ceremony's card. Resolves once SignThis
 * opened in that press; rejects `cancelled` when the person closed the sheet
 * or the machine gave the ceremony up.
 *
 * `channel`: the SignThis the core routes this ceremony to (the flow's choice,
 * the web page while undecided). `flow`: the flow it belongs to — `undefined`
 * for a ceremony outside one, which is offered nothing.
 */
function waitForPress(
	operation: PageCeremony,
	signal: AbortSignal | undefined,
	channel: SignThisChannel,
	flow: CeremonyFlow | undefined,
	refusal: WaitingCeremony['refusal']
): Promise<void> {
	// A window the previous request's press still holds (a key, then its proof).
	if (signThisWindowHeld()) return Promise.resolve();
	// The extension, when the flow chose it — checked again on every card (its
	// page is read inside the browser: a reused check could open one that is
	// gone). Gone or no longer accepted, the door checks the web page instead
	// and says why; the flow stays as it is until the person presses (no
	// `onUnusable`).
	void prepareSignThis(deps, channel === 'extension', {
		channel,
		extensionOnly: flow?.rpId === LEGACY_RP_ID
	});
	const offer = flow !== undefined && flow.channel === null;
	signThisCeremony.legacyBlocked = false;
	if (offer) lookForExtension();
	else {
		looks += 1;
		signThisCeremony.extension = null;
	}
	// A new key is followed by its proof: one press, one window, two requests.
	const requests = operation.type === 'register_passkey' ? 2 : 1;
	return new Promise<void>((resolve, reject) => {
		const end = () => {
			signal?.removeEventListener('abort', abort);
			if (signThisCeremony.current === waiting) {
				signThisCeremony.current = null;
				signThisCeremony.extension = null;
			}
		};
		const abort = () => {
			end();
			reject(new PasskeyError('cancelled', 'The ceremony was cancelled'));
		};
		const waiting: WaitingCeremony = {
			line: ceremonyLine(operation),
			refusal,
			press: () => {
				// The deployment the door opens: the flow's, or — the extension
				// gone — the web page the card said it would use.
				const opens = signThisDoor.channel;
				if (!openSignThisInPress(deps, requests)) return;
				if (flow !== undefined) flow.channel = opens;
				end();
				resolve();
			},
			useExtension: offer
				? () => {
						const found = signThisCeremony.extension;
						if (found === null || flow === undefined) return;
						// The person's choice, for the rest of this flow.
						flow.channel = 'extension';
						signThisCeremony.extension = null;
						if (openCheckedExtensionInPress(found, deps, requests)) {
							end();
							resolve();
							return;
						}
						// The card's look is too old (B13), or the window was
						// blocked: the button now opens the extension, once the
						// door has checked it again.
						if (signThisDoor.phase !== 'failed') {
							void prepareSignThis(deps, true, { channel: 'extension' });
						}
					}
				: undefined,
			useLegacy:
				offer && operation.type === 'authenticate_passkey'
					? () => {
							if (flow === undefined) return;
							const found = signThisCeremony.extension;
							if (found === null) {
								// No extension here: legacy keys sign nowhere else (C4).
								signThisCeremony.legacyBlocked = true;
								return;
							}
							flow.channel = 'extension';
							flow.rpId = LEGACY_RP_ID;
							signThisCeremony.extension = null;
							if (openCheckedExtensionInPress(found, deps, requests)) {
								end();
								resolve();
								return;
							}
							if (signThisDoor.phase !== 'failed') {
								void prepareSignThis(deps, true, { channel: 'extension', extensionOnly: true });
							}
						}
					: undefined,
			cancel: abort,
			recheck: () =>
				void prepareSignThis(deps, true, {
					channel: flow?.channel ?? channel,
					extensionOnly: flow?.rpId === LEGACY_RP_ID
				})
		};
		if (signal?.aborted) return abort();
		signal?.addEventListener('abort', abort, { once: true });
		signThisCeremony.current = waiting;
	});
}

/** The extension refused the request: it does not sign for the request's rpId. */
function wrongRp(error: unknown): boolean {
	return (
		error instanceof PageHandoffError &&
		error.failure === 'declined' &&
		signThisSession.lastRefusal === 'wrong_rp'
	);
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
					? "SignThis doesn't sign for this passkey's domain"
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
		signal?: AbortSignal;
		/**
		 * Spec 110 D16: the flow this ceremony belongs to (its person's choice
		 * of SignThis); absent for a ceremony outside a create or a sign-in.
		 */
		flow?: CeremonyFlow;
		/**
		 * The SignThis the core routes this ceremony to now, by the flow's
		 * choice (`ceremonyRoute`). Absent: the web page.
		 */
		channel?: () => SignThisChannel;
	}
): Promise<
	{ type: 'registered'; registration: Registration } | { type: 'asserted'; assertion: Assertion }
> {
	let refusal: WaitingCeremony['refusal'] = null;
	for (;;) {
		await waitForPress(
			operation,
			options.signal,
			options.channel?.() ?? 'web',
			options.flow,
			refusal
		);
		try {
			return await handOff(operation, { ...options, rpId: options.flow?.rpId ?? NEW_RP_ID });
		} catch (error) {
			releaseSignThisWindow();
			// The extension signs for another domain: nothing was signed, and the
			// person can set it right — the card again, with that sentence.
			if (wrongRp(error)) {
				refusal = 'wrong_rp';
				continue;
			}
			throw failure(error);
		}
	}
}

/** One request of `operation` on the SignThis the press opened, as the core accepted its answer. */
async function handOff(
	operation: PageCeremony,
	options: { walletName: string; signal?: AbortSignal; rpId: string }
): Promise<
	{ type: 'registered'; registration: Registration } | { type: 'asserted'; assertion: Assertion }
> {
	const build = (idHex: string) =>
		signThisCeremonyRequest(
			{
				operation,
				walletName: options.walletName || 'Vela',
				nowMs: Date.now(),
				nonceHex: randomHex(8),
				// Always named (spec 114): SignThis's extension holds a list of
				// rpIds and takes the first for a request that names none.
				rpId: options.rpId
			},
			idHex
		);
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
				signer_origin: null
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
}
