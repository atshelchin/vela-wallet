/**
 * Spec 111: which transaction on Ethereum (chain 1) carried each of the
 * wallet's own user operations — as the bundler's receipt NAMED it, and
 * nothing more. The receipt is the relay's word: it may tell the activation
 * read which transaction to look at, never what that transaction holds. The
 * read (`activation.ts`) asks the wallet's own RPC pool for that
 * transaction's logs and the account's code, and the core judges those
 * (`activation::deployment_proves_active` — `UserOperationEvent` with
 * success = 1 and `AccountDeployed` for this userOpHash and the account, in
 * one transaction, and the SafeProxy's code). A relay that names a
 * transaction that does not exist, or that holds something else, names
 * nothing the core accepts (whitepaper A.6, A.13.9).
 *
 * Fed by `requestUserOpReceipt` (the one receipt chokepoint: the send's
 * waiter, the tracker and the reconciler all go through it), only for hashes
 * this wallet submitted, keyed by the hash the wallet asked about — never the
 * receipt's own `userOpHash`. No dependencies, so the receipt path does not
 * pull in the core.
 */

/** Pointers kept, at most — a long-lived tab watches many ops. */
const MAX_INCLUSIONS = 32;

/** One of the wallet's operations on chain 1 and the transaction the relay named for it. */
export interface ChainOneInclusion {
	/** The userOpHash the wallet submitted and asked about. */
	userOpHash: string;
	/** The transaction the relay's receipt named — where to look, not proof. */
	transactionHash: string;
}

/** Oldest first; `sender` lowercased (the receipt's, used only to find them again). */
const inclusions: (ChainOneInclusion & { sender: string })[] = [];

const isHash = (value: unknown): value is string =>
	typeof value === 'string' && /^0x[0-9a-fA-F]{64}$/.test(value);

/**
 * Keep where a chain-1 user operation was included: `userOpHash` is the one
 * the wallet asked about, `receipt` the relay's `eth_getUserOperationReceipt`
 * `result` (its `sender` and `receipt.transactionHash` are all that is read).
 */
export function noteChainOneInclusion(userOpHash: string, receipt: unknown): void {
	if (!isHash(userOpHash) || typeof receipt !== 'object' || receipt === null) return;
	const sender = (receipt as { sender?: unknown }).sender;
	const transactionHash = (receipt as { receipt?: { transactionHash?: unknown } }).receipt
		?.transactionHash;
	if (typeof sender !== 'string' || !isHash(transactionHash)) return;
	const lowerHash = userOpHash.toLowerCase();
	const lowerTx = transactionHash.toLowerCase();
	const known = inclusions.findIndex(
		(kept) => kept.userOpHash === lowerHash && kept.transactionHash === lowerTx
	);
	if (known >= 0) inclusions.splice(known, 1);
	inclusions.push({
		sender: sender.toLowerCase(),
		userOpHash: lowerHash,
		transactionHash: lowerTx
	});
	if (inclusions.length > MAX_INCLUSIONS) inclusions.splice(0, inclusions.length - MAX_INCLUSIONS);
}

/** The chain-1 inclusions held for `address`, newest first, at most `limit`. */
export function chainOneInclusionsOf(address: string, limit = 4): ChainOneInclusion[] {
	const lower = address.toLowerCase();
	return inclusions
		.filter((kept) => kept.sender === lower)
		.reverse()
		.slice(0, limit)
		.map(({ userOpHash, transactionHash }) => ({ userOpHash, transactionHash }));
}

/** Tests only. */
export function _resetChainOneInclusions(): void {
	inclusions.length = 0;
}
