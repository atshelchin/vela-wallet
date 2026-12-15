/**
 * Spec 112: a new passkey for an account that already exists — the key an
 * "Add key" or a "Replace" puts on Ethereum.
 *
 * Made where the account's keys are made: on SignThis for every account that
 * signs there (the window the person's press opened, `openSignThisInPress`,
 * held for two requests), by the core's own request and acceptance
 * (`signThisCeremonyRequest`, `signThisAcceptCreate`: the attestation holds
 * the key and the id it returns); with this page's own passkey call only
 * where the account signs here (a development host). Named as the create
 * flow names a later key — "wallet · key" when that fits the passkey's user
 * name, else the key's own name (`create_wallet::passkey_display_name`).
 *
 * **It proves it signs before it is used**, as creation does (issue #1: a
 * provider can report `create()` success and have stored nothing): a `get()`
 * right after, by that credential, over a `vela-verify-…` challenge
 * (`sign_proof`, `signThisAcceptDiscovery`), whose signature must verify
 * under the attested key — the core's ruling ({@link proofSignedBy}). A key
 * that does not is not added ({@link KeyProofError}).
 */
import { assertionSignedBy } from '#lib/core/keys.ts';
import type { Account } from '#lib/core/generated/Account.ts';
import type { AccountKey } from '#lib/core/generated/AccountKey.ts';
import {
	extractPublicKey,
	fromHex,
	signThisAcceptCreate,
	signThisAcceptDiscovery,
	signThisCeremonyRequest
} from '#lib/core/kernels.ts';
import type { Assertion } from '#lib/onboarding/generated/Assertion.ts';
import { MAX_USER_NAME_BYTES, register, sign } from '#lib/onboarding/core/passkey.ts';
import { handOffToSignThis } from '#lib/signing/signthis-handoff.svelte.ts';
import { signsOnSignThis } from '#lib/signing/signthis-route.ts';

/** The new passkey did not prove it signs under the key it was made with: it is not added. */
export class KeyProofError extends Error {
	constructor(reason: string) {
		super(`The new passkey did not prove it signs: ${reason}`);
		this.name = 'KeyProofError';
	}
}

/** The proof's signature, as the core reads an assertion. */
export type KeyProof = Pick<
	Assertion,
	'credential_id' | 'signature_der_hex' | 'authenticator_data_hex' | 'client_data_json_hex'
>;

/**
 * Does `proof` verify under `publicKeyHex`? The core's ruling
 * (`assertionSignedBy`, as the create machine's `signed_by`). Fails closed: a
 * core that does not say, says no.
 */
export function proofSignedBy(proof: KeyProof, publicKeyHex: string): boolean {
	try {
		return assertionSignedBy(proof, publicKeyHex);
	} catch {
		return false;
	}
}

const bare = (id: string) => id.trim().replace(/^0x/i, '').toLowerCase();

/** The proof is by the new credential, and verifies under its key — or it throws. */
function proved(proof: KeyProof, key: AccountKey): AccountKey {
	if (bare(proof.credential_id) !== bare(key.credential_id)) {
		throw new KeyProofError('another credential answered');
	}
	if (!proofSignedBy(proof, key.public_key_hex)) {
		throw new KeyProofError('the signature does not verify under the key it was made with');
	}
	return key;
}

const utf8Length = (text: string) => new TextEncoder().encode(text).length;

/** Does `label` fit a passkey's user name (the core's `name_fits_user_handle`)? */
export function keyNameFits(label: string): boolean {
	const trimmed = label.trim();
	return trimmed !== '' && utf8Length(trimmed) <= MAX_USER_NAME_BYTES;
}

/** The passkey's user name: "wallet · key" when it fits, else the key's own name. */
export function passkeyName(walletName: string, label: string): string {
	const composed = `${walletName.trim()} · ${label.trim()}`;
	return utf8Length(composed) <= MAX_USER_NAME_BYTES ? composed : label.trim();
}

/** The credential ids a new key must not reuse: the account's own (hex ones). */
function excluded(account: Account): string[] {
	return account.keys
		.map((key) => key.credential_id)
		.filter((id) => /^(0x)?[0-9a-f]+$/i.test(id) && id.replace(/^0x/i, '').length % 2 === 0);
}

const hex = (bytes: Uint8Array) =>
	Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

/** `04‖x‖y` lowercase hex, whichever way the key was written. */
function uncompressed(key: string): string {
	const body = key.replace(/^0x/i, '').toLowerCase();
	return body.length === 128 ? `04${body}` : body;
}

function randomHex(n: number): string {
	return hex(crypto.getRandomValues(new Uint8Array(n)));
}

/** Spec 114 (C1): the rpId every new passkey is made under. */
export const NEW_RP_ID = 'signthis.getvela.app';

/**
 * A new passkey for `account`, called `label`, proved to sign — always
 * under `signthis.getvela.app` (spec 114 C1): a legacy wallet takes one only
 * in its move to new passkeys (C2: never mixed). On SignThis
 * the window must already be held for two requests (opened in the press).
 * Throws as a ceremony does — the person's no, or why not — and
 * {@link KeyProofError} for a key that does not prove itself.
 */
export async function createAccountKey(input: {
	account: Account;
	label: string;
}): Promise<AccountKey> {
	const { account } = input;
	const label = input.label.trim();
	const name = passkeyName(account.name, label);
	const exclude = excluded(account);
	if (signsOnSignThis(account.address, '')) {
		const request = (operation: object) => (idHex: string) =>
			signThisCeremonyRequest(
				{
					operation,
					walletName: account.name || 'Vela',
					nowMs: Date.now(),
					nonceHex: randomHex(8),
					// Spec 114 (C1): every new passkey is signthis.getvela.app's,
					// named explicitly (the extension holds a list of rpIds).
					rpId: NEW_RP_ID
				},
				idHex
			);
		const created = await handOffToSignThis({
			kind: 'ceremony',
			signer: account.name,
			build: request({
				type: 'register_passkey',
				name,
				exclude_credential_ids: exclude,
				method: 'platform'
			}),
			accept: (answer, kept) => signThisAcceptCreate({ request: kept, answer })
		});
		const key: AccountKey = {
			credential_id: created.credentialId,
			public_key_hex: uncompressed(created.publicKeyHex),
			name: label,
			transports: created.transports.join(',')
		};
		// The same window, the second request: the key just made signs.
		const proof = await handOffToSignThis({
			kind: 'ceremony',
			signer: account.name,
			build: request({
				type: 'sign_proof',
				credential_id: key.credential_id,
				purpose: 'verify',
				method: 'platform',
				transports: key.transports
			}),
			accept: (answer, kept) => signThisAcceptDiscovery({ request: kept, answer })
		});
		return proved(
			{
				credential_id: proof.credentialId,
				signature_der_hex: proof.signatureHex,
				authenticator_data_hex: proof.authenticatorDataHex,
				client_data_json_hex: proof.clientDataJSONHex
			},
			key
		);
	}
	const registration = await register(name, exclude, 'platform');
	const point = extractPublicKey(fromHex(registration.attestationObjectHex));
	if (point === null) throw new KeyProofError('the new passkey has no P-256 public key');
	const key: AccountKey = {
		credential_id: registration.credentialId,
		public_key_hex: `04${hex(point.x)}${hex(point.y)}`,
		name: label,
		transports: registration.transports
	};
	const challenge = hex(new TextEncoder().encode(`vela-verify-${Date.now()}`));
	const proof = await sign(challenge, key.credential_id, key.transports, 'platform');
	return proved(
		{
			credential_id: proof.credentialId,
			signature_der_hex: proof.signatureHex,
			authenticator_data_hex: proof.authenticatorDataHex,
			client_data_json_hex: proof.clientDataJSONHex
		},
		key
	);
}
