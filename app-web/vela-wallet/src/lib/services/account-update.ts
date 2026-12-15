/**
 * Spec 112 (K5, K6, K11): the wallet's own operation that changes the
 * account's keys — on Ethereum first (a key change built by the core,
 * `keyChangeBuild`), then on each other network (the update the core plans,
 * `networkUpdatePlan`; on a network where the account is not deployed the
 * operation deploys it with its founding initCode and is signed by founding
 * keys).
 *
 * Only this module submits such calls, and only when the core vouches that
 * they are exactly a key change of this account (`ownKeyChange`); a site's
 * request for any of them stays refused (`app::self_call_guard`). Signed like
 * the wallet's own send: SignThis, key by key when the network's owners need
 * more than one (`signChallengeCollected`), checked against THAT network's
 * keys. The fee is the relay's in-band quote at signing time, in the
 * network's coin.
 */
import { fromHex } from '#lib/core/kernels.ts';
import { ownKeyChange, type SelfCall } from '#lib/core/keys.ts';
import { fetchInBandGasQuotes, findInBandGasQuote } from './bundler-service';
import {
	estimateTransactionFee,
	keySetOf,
	requoteInBandFee,
	sendBatchCalls,
	type QuotedInBandFee,
	type OperationToSign,
	type SignFn,
	type SubmitResult
} from './safe-transaction';
import { findAccountByAddress } from './accounts';
import { collectionFor, ensureSigners, forgetSigners } from './signers';
import {
	signChallenge,
	signChallengeCollected,
	type ChallengeSigner
} from '#lib/signing/sign-challenge.ts';

/** The calls are not exactly a key change of this account: nothing is signed. */
export class NotAKeyChangeError extends Error {
	constructor() {
		super('These calls are not a key change of this account; nothing was signed');
		this.name = 'NotAKeyChangeError';
	}
}

/** No coin the relay takes covers this update's fee: nothing is signed. */
export class UpdateFeeUnpayableError extends Error {
	constructor(readonly chainId: number) {
		super(`No coin on chain ${chainId} covers this update's fee; nothing was signed`);
		this.name = 'UpdateFeeUnpayableError';
	}
}

/**
 * The fee as a send prices it (in band, `estimateTransactionFee`: the
 * relay's quote refused above 3× the wallet's own reading of the chain),
 * read right before signing so it is fresh: the network's coin when it
 * covers it, else the first stablecoin the relay takes that does
 * (`requoteInBandFee`, the same gas, priced in that coin).
 */
export async function updateFee(
	account: string,
	chainId: number,
	calls: SelfCall[]
): Promise<{ gasFeeToken: string | null; quoted: QuotedInBandFee }> {
	const batch = calls.map((call) => ({ to: call.to, value: '0', data: call.data }));
	const native = await estimateTransactionFee(account, chainId, 'standard', undefined, batch, null);
	const quotes = (await fetchInBandGasQuotes(chainId, account)) ?? [];
	const nativeRow = findInBandGasQuote(quotes);
	if (native.inBand && native.feeRecipient && nativeRow && nativeRow.balance >= native.totalWei) {
		return {
			gasFeeToken: null,
			quoted: { amount: native.totalWei, recipient: native.feeRecipient, tier: 'standard' }
		};
	}
	for (const row of quotes) {
		if (row.asset !== 'erc20' || row.feeToken === null) continue;
		const priced = await requoteInBandFee(native, chainId, account, row.feeToken);
		if (priced?.feeAsset?.kind !== 'erc20' || !priced.feeRecipient) continue;
		if (row.balance < priced.feeAsset.amount) continue;
		return {
			gasFeeToken: row.feeToken,
			quoted: { amount: priced.feeAsset.amount, recipient: priced.feeRecipient, tier: 'standard' }
		};
	}
	throw new UpdateFeeUnpayableError(chainId);
}

/**
 * Sign and submit `calls` (a key change, or a network's update) for
 * `account` on `chainId`, and wait for its transaction. Resolves with the
 * transaction hash; throws when nothing was sent or it reverted.
 */
export async function submitAccountUpdate(
	account: string,
	chainId: number,
	calls: SelfCall[]
): Promise<{ userOpHash: string; txHash: string }> {
	if (!ownKeyChange(account, calls)) throw new NotAKeyChangeError();
	const stored = findAccountByAddress(account);
	if (!stored) throw new Error('This account is not on this device');
	const keySet = keySetOf(stored);
	forgetSigners(account);
	// Who signs on this network, read now (none for an account that signs plainly).
	await ensureSigners(account, chainId);
	const signer: ChallengeSigner = {
		account,
		keys: keySet.keys,
		credentials: keySet.keys
			.filter((k) => k.credentialId !== '')
			.map((k) => ({ id: k.credentialId })),
		// The wallet's own operation: no method, no site (contract §1).
		request: { method: '', params: [], origin: '', chainId }
	};
	const signFn: SignFn = async (challenge: Uint8Array, toSign?: OperationToSign) => {
		const collection = collectionFor(account, chainId, toSign ? { userOp: toSign.userOp } : null);
		if (collection !== null && toSign) {
			const collected = await signChallengeCollected(challenge, signer, toSign, collection);
			return {
				signature: fromHex(collected.signatureHex),
				authenticatorData: fromHex(collected.authenticatorDataHex),
				clientDataJSON: fromHex(collected.clientDataJSONHex),
				credentialId: collected.credentialId,
				encodedSignature: collected.encodedSignature
			};
		}
		const assertion = await signChallenge(challenge, signer, toSign);
		return {
			signature: fromHex(assertion.signatureHex),
			authenticatorData: fromHex(assertion.authenticatorDataHex),
			clientDataJSON: fromHex(assertion.clientDataJSONHex),
			credentialId: assertion.credentialId
		};
	};
	// The fee, priced now — fresh at the moment the signing starts.
	const fee = await updateFee(account, chainId, calls);
	const result: SubmitResult = await sendBatchCalls(
		account,
		calls.map((call) => ({ to: call.to, value: '0', data: call.data })),
		chainId,
		keySet.keys.length > 1 ? keySet : stored.publicKeyHex,
		signFn,
		undefined,
		fee.gasFeeToken,
		fee.quoted
	);
	const txHash = await result.waitForTxHash();
	forgetSigners(account);
	return { userOpHash: result.userOpHash, txHash };
}
