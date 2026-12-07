/**
 * The only place onboarding touches the outside world.
 *
 * Each `ShellOperation` the core declares maps to exactly one call — a passkey
 * ceremony, a storage read or write, a chain read, a timer, a prompt.
 * There is no branching on business meaning here: if this file ever grows an
 * `if` that decides what happens next, that decision belongs in the Rust
 * machine instead.
 *
 * Failure contract: nothing rejects into the effect loop. Every rejection is
 * converted into the result variant that operation answers with, so the core
 * keeps ownership of classification.
 */

import * as Passkey from './passkey';
import { PasskeyError } from './passkey';
import * as Storage from './storage';
import { StorageError } from './storage';
import { readChain } from './chain-read';
import { signThisAccountAfterFlow, type SignThisChannel } from '#lib/core/kernels.ts';
import {
	ceremonyOnSignThis,
	newCeremonyFlow,
	type CeremonyFlow,
	type PageCeremony
} from './signthis-ceremony.svelte';
import { markOffered } from '#lib/signing/signthis-offer.svelte.ts';
import { ceremonyRouteHere } from '#lib/signing/signthis-route.ts';

import type { Assertion as AssertionWire } from '../generated/Assertion';
import type { CompletionMode } from '../generated/CompletionMode';
import type { ProofPurpose } from '../generated/ProofPurpose';
import type { PromptKind } from '../generated/PromptKind';
import type { ShellOperation } from '../generated/ShellOperation';
import type { ShellResult } from '../generated/ShellResult';

/** One effect the core is waiting on. */
export type OnboardingEffect = { id: number; operation: ShellOperation };

export type ExecutorDeps = {
	/** Show a notice or ask a question. `confirmable` selects a two-button
	 *  dialog whose answer is a business decision the core acts on.
	 *  `'alternative'`: the person chose the prompt's secondary action
	 *  (`chain_unreachable` with `address_instead`: "Enter the address
	 *  instead"). */
	prompt(kind: PromptKind, confirmable: boolean): Promise<boolean | 'alternative'>;
	/** Hand the wallet to the app and leave onboarding. */
	complete(mode: CompletionMode): Promise<void>;
};

export function createOnboardingExecutor(deps: ExecutorDeps) {
	/**
	 * The wallet's name as the last key made carries it — what a ceremony on
	 * the page is told to draw ("Savings"); empty for a sign-in, which names
	 * no wallet until it has found one.
	 */
	let walletName = '';
	/**
	 * Spec 110 D16, B48: this machine is one flow (a create, a sign-in) — the
	 * SignThis its person chose on its first card holds for every ceremony
	 * after it, and for the account it saves.
	 */
	const flow: CeremonyFlow = newCeremonyFlow();
	return async function execute(
		effect: OnboardingEffect,
		signal: AbortSignal
	): Promise<ShellResult> {
		const operation = effect.operation;
		// ob-7: the core abandoned this ceremony (Cancel, or Back over its
		// prompt) — close the browser's prompt rather than leave it standing.
		if (operation.type === 'register_passkey' || operation.type === 'sign_proof') {
			signal.addEventListener('abort', () => Passkey.cancelCeremony(), { once: true });
		}
		switch (operation.type) {
			case 'check_passkey_support':
				return { type: 'passkey_support', supported: Passkey.passkeySupported() };

			case 'register_passkey': {
				walletName = operation.name;
				// Spec 111 B18: in the extension, a wallet under the person's own
				// domain — the key is made by its own call, for that domain.
				const ownRp = ownRpIdFor(operation);
				if (ownRp !== null) {
					const registration = await Passkey.register(
						operation.name,
						operation.exclude_credential_ids,
						operation.method,
						ownRp
					);
					return {
						type: 'passkey_registered',
						registration: {
							credential_id: registration.credentialId,
							attestation_object_hex: registration.attestationObjectHex,
							client_data_json_hex: registration.clientDataJSONHex,
							authenticator_attachment: registration.authenticatorAttachment,
							transports: registration.transports
						},
						now_iso: nowIso()
					};
				}
				// Spec 110 step 3: a `getvela.app` key is made on SignThis.
				if (onSignThis(operation, flow)) {
					const made = await ceremonyOnSignThis(operation, {
						walletName,
						signal,
						flow,
						channel: () => signThisChannelFor(operation, flow)
					});
					if (made.type !== 'registered') throw new Error('SignThis did not make a key');
					return { type: 'passkey_registered', registration: made.registration, now_iso: nowIso() };
				}
				// `operation.method` selects the ceremony: the person was asked
				// where the key should live, so it is minted there (founder,
				// 2026-09-26) — not wherever the browser's own sheet looks first.
				const registration = await Passkey.register(
					operation.name,
					operation.exclude_credential_ids,
					operation.method
				);
				return {
					type: 'passkey_registered',
					registration: {
						credential_id: registration.credentialId,
						attestation_object_hex: registration.attestationObjectHex,
						client_data_json_hex: registration.clientDataJSONHex,
						authenticator_attachment: registration.authenticatorAttachment,
						transports: registration.transports
					},
					now_iso: nowIso()
				};
			}

			case 'sign_proof': {
				// B18: a proof under the extension's own domain — its own call.
				const ownRp = ownRpIdFor(operation);
				if (ownRp !== null) {
					const assertion = await Passkey.sign(
						challengeFor(operation.purpose),
						operation.credential_id,
						operation.transports,
						operation.method,
						ownRp
					);
					return { type: 'proof_signed', assertion: toAssertion(assertion), now_iso: nowIso() };
				}
				if (onSignThis(operation, flow)) {
					return {
						type: 'proof_signed',
						assertion: await assertedOnSignThis(operation, walletName, signal, flow),
						now_iso: nowIso()
					};
				}
				// The purpose only selects which challenge label the core minted;
				// the shell signs whatever it is handed, with the key just minted
				// or found, over the method it was minted or found with.
				const assertion = await Passkey.sign(
					challengeFor(operation.purpose),
					operation.credential_id,
					operation.transports,
					operation.method
				);
				return { type: 'proof_signed', assertion: toAssertion(assertion), now_iso: nowIso() };
			}

			case 'authenticate_passkey': {
				// B18: finding an account under the extension's own domain — its
				// own discovery call for it; the account is then looked up by its
				// key as always.
				const ownRp = ownRpIdFor(operation);
				if (ownRp !== null) {
					const assertion = await Passkey.authenticate(operation.method, ownRp);
					return {
						type: 'passkey_authenticated',
						assertion: toAssertion(assertion),
						now_iso: nowIso()
					};
				}
				if (onSignThis(operation, flow)) {
					return {
						type: 'passkey_authenticated',
						assertion: await assertedOnSignThis(operation, '', signal, flow),
						now_iso: nowIso()
					};
				}
				const assertion = await Passkey.authenticate(operation.method);
				return {
					type: 'passkey_authenticated',
					assertion: toAssertion(assertion),
					now_iso: nowIso()
				};
			}

			case 'load_accounts':
				// §18 item 2: the records the core reads, as stored; one it cannot
				// read is kept, never a reason sign-in fails.
				return { type: 'accounts_loaded', accounts: Storage.readStoredAccounts() };

			case 'save_account': {
				// Spec 110 D16, B48: the record as the core makes it for the SignThis
				// this flow's person chose — one taken to the extension signs there
				// (R1), and is already asked: the offer of D13 does not ask what was
				// just chosen. A flow on the web page saves it as the machine made it.
				const saved =
					signThisAccountAfterFlow(operation.account, flow.channel ?? 'web') ?? operation.account;
				Storage.saveAccount(saved);
				if (
					saved.signing_venue.type === 'signthis' &&
					saved.signing_venue.channel === 'extension'
				) {
					markOffered(saved.address);
				}
				return { type: 'account_saved' };
			}

			case 'read_chain':
				// Spec 111: the wallet's key set on Ethereum (or a legacy wallet's
				// registry contract on Gnosis), read through the RPC pool.
				return {
					type: 'chain_answered',
					answer: await readChain(operation.chain_id, operation.read)
				};

			case 'wait':
				await waitCancellably(operation.ms, signal);
				return { type: 'waited' };

			case 'prompt': {
				const answer = await deps.prompt(operation.kind, operation.confirmable);
				return answer === 'alternative'
					? { type: 'prompt_alternative' }
					: { type: 'prompt_answered', accepted: answer };
			}

			case 'complete_onboarding':
				await deps.complete(operation.mode);
				return { type: 'onboarding_completed' };

			default: {
				// Exhaustive: a new operation stops compiling here rather than
				// silently answering nothing.
				const never: never = operation;
				throw new Error(`unhandled shell operation: ${JSON.stringify(never)}`);
			}
		}
	};
}

/**
 * Spec 110 step 3, spec 111 B18: does this ceremony run on SignThis from this
 * shell? The core's rule (`ceremonyRoute`): in the extension, a wallet under
 * the person's own domain runs in the extension; a `getvela.app` ceremony
 * goes to SignThis; a development host's own passkeys stay in the wallet.
 * The developer parallel space's fixture signer (`hasPasskeyOverride`) is
 * not a passkey and stays as it is.
 */
export function onSignThis(operation: PageCeremony, flow?: CeremonyFlow): boolean {
	return routeOf(operation, flow)?.type === 'signthis';
}

/**
 * Spec 110 D16: which SignThis the core routes `operation` to for `flow` —
 * the extension once its person chose it, else the web.
 */
function signThisChannelFor(operation: PageCeremony, flow: CeremonyFlow): SignThisChannel {
	const route = routeOf(operation, flow);
	return route?.type === 'signthis' ? route.channel : 'web';
}

/**
 * Spec 111 B18: the domain the extension's own call names for this ceremony
 * — the one its flow started with, as the machine fixed it on the operation
 * (`rp_id`) — or `null` (SignThis, or the shell's own default).
 */
export function ownRpIdFor(operation: PageCeremony): string | null {
	const route = routeOf(operation);
	return route?.type === 'in_vela' ? (route.rp_id ?? null) : null;
}

/**
 * The core's route for `operation` here, by the domain its flow started with
 * (`operation.rp_id`) and the SignThis its person chose (`flow`, spec 110
 * D16; the web while undecided); `null` in the parallel space (its fixture
 * signer is no passkey).
 */
function routeOf(operation: PageCeremony, flow?: CeremonyFlow) {
	if (Passkey.hasPasskeyOverride()) return null;
	return ceremonyRouteHere(flow?.channel ?? 'web', operation.rp_id ?? null);
}

/**
 * Whether this shell's ceremonies run on SignThis for a flow about to start
 * under `ownRpId` (the extension's own domain; `null`: `getvela.app`) — the
 * same rule as {@link onSignThis}, for the words a screen says about a
 * ceremony ("Confirm in the SignThis window", not "the system prompt").
 */
export function ceremoniesOnSignThis(ownRpId: string | null = null): boolean {
	if (Passkey.hasPasskeyOverride()) return false;
	return ceremonyRouteHere('web', ownRpId).type === 'signthis';
}

/** A sign-in or a proof on SignThis, as the machine's `Assertion`. */
async function assertedOnSignThis(
	operation: PageCeremony,
	walletName: string,
	signal: AbortSignal,
	flow: CeremonyFlow
): Promise<AssertionWire> {
	const answer = await ceremonyOnSignThis(operation, {
		walletName,
		signal,
		flow,
		channel: () => signThisChannelFor(operation, flow)
	});
	if (answer.type !== 'asserted') throw new Error('SignThis did not sign');
	return answer.assertion;
}

/**
 * The result variant an operation owes when its execution threw.
 *
 * This is the whole failure contract: the effect loop hands every rejection
 * here, and the core sees a described outcome rather than an exception. An
 * operation missing from this map would leave the core waiting forever, so the
 * fallthrough is deliberate and loud.
 */
export function operationFailure(effect: OnboardingEffect, error: unknown): ShellResult {
	const operation = effect.operation;
	switch (operation.type) {
		case 'check_passkey_support':
			return { type: 'passkey_support', supported: false };

		case 'register_passkey':
		case 'sign_proof':
		case 'authenticate_passkey':
			return passkeyFailure(error);

		case 'load_accounts':
		case 'save_account':
			return { type: 'storage_failed', message: describe(error) };

		case 'read_chain':
			// `readChain` never throws; a throw here reached no node.
			return { type: 'chain_answered', answer: { type: 'unreachable' } };

		case 'wait':
			return { type: 'waited' };

		case 'prompt':
			// A dismissed dialog is a refusal, not an error.
			return { type: 'prompt_answered', accepted: false };

		case 'complete_onboarding':
			// The handover already happened as far as the core is concerned; a
			// failure here is the app's to survive, not the machine's.
			return { type: 'onboarding_completed' };

		default: {
			const never: never = operation;
			throw new Error(`no failure variant for operation: ${JSON.stringify(never)}`);
		}
	}
}

function passkeyFailure(error: unknown): ShellResult {
	if (error instanceof PasskeyError) {
		// A classified failure's copy comes from the classification; only
		// `other` carries the platform's own words, because those go into the
		// bug report and must not be prettified.
		return {
			type: 'passkey_failed',
			kind: error.kind,
			message: error.kind === 'other' ? error.message : null,
			// Round 10: the platform's facts — the core names the sentence.
			...(error.facts ? { error: error.facts } : {})
		};
	}
	return { type: 'passkey_failed', kind: 'other', message: describe(error) };
}

/**
 * The challenge a proof purpose signs over.
 *
 * The label strings are preserved verbatim from the shipping Expo client —
 * they are part of the wire, not decoration. The two recovery purposes share a
 * label on purpose: what must differ between the two signatures is the
 * challenge BYTES, and the timestamp tail supplies that. The invariant is not
 * trusted to the shell either way — `recover_public_key_from_assertions`
 * returns nothing unless the two assertions pin down exactly one key, so a
 * repeated challenge fails closed in the core.
 */
function challengeFor(purpose: ProofPurpose): string {
	const label = purpose === 'verify' ? 'vela-verify-' : 'vela-recover-';
	return Passkey.bytesToHex(new TextEncoder().encode(label + Date.now()));
}

function toAssertion(assertion: Passkey.Assertion): AssertionWire {
	return {
		credential_id: assertion.credentialId,
		// `signature_der_hex`, not `signature_hex`: the browser hands back a DER
		// signature and the core normalises it (including low-S) itself. Naming
		// it otherwise would invite a shell to "helpfully" convert first.
		signature_der_hex: assertion.signatureHex,
		authenticator_data_hex: assertion.authenticatorDataHex,
		client_data_json_hex: assertion.clientDataJSONHex,
		// Absent, not empty: no user handle is a different fact from an empty
		// one, and the core's name resolution branches on it.
		user_id_hex: assertion.userIdHex ?? null,
		authenticator_attachment: assertion.authenticatorAttachment
	};
}

/** `wait` is the core's only clock, and the core can cancel it. */
function waitCancellably(ms: number, signal: AbortSignal): Promise<void> {
	return new Promise((resolve, reject) => {
		if (signal.aborted) return reject(signal.reason);
		const timer = setTimeout(() => {
			signal.removeEventListener('abort', onAbort);
			resolve();
		}, ms);
		function onAbort() {
			clearTimeout(timer);
			reject(signal.reason);
		}
		signal.addEventListener('abort', onAbort, { once: true });
	});
}

function nowIso(): string {
	return new Date().toISOString();
}

function describe(error: unknown): string {
	if (error instanceof StorageError) return error.message;
	if (error instanceof Error) return error.message;
	return String(error);
}
