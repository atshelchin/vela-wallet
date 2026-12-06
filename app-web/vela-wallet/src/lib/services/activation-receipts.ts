/**
 * Spec 111: the wallet's own user operation receipts on Ethereum (chain 1),
 * as the bundler gave them — kept so the activation read can hand the core
 * the one that proves the deploy (`activationFromAnswers`' `receipts`): the
 * wallet's own successful activation needs no second node to say so.
 *
 * Fed by `requestUserOpReceipt` (the one receipt chokepoint: the send's
 * waiter, the tracker and the reconciler all go through it), only for hashes
 * this wallet submitted. Nothing here judges a receipt: what one proves is
 * the core's (`activation::receipt_proves_active` — success, the sender, the
 * EntryPoint's `AccountDeployed` for it). No dependencies, so the receipt
 * path does not pull in the core.
 */

/** Receipts kept, at most — a long-lived tab watches many ops. */
const MAX_RECEIPTS = 32;

/** Oldest first; each a receipt's raw `result` with a string `sender`. */
const receipts: { sender: string; receipt: unknown }[] = [];

/** Keep a chain-1 user operation receipt (`eth_getUserOperationReceipt`'s `result`). */
export function noteChainOneReceipt(receipt: unknown): void {
	if (typeof receipt !== 'object' || receipt === null) return;
	const sender = (receipt as { sender?: unknown }).sender;
	if (typeof sender !== 'string') return;
	receipts.push({ sender: sender.toLowerCase(), receipt });
	if (receipts.length > MAX_RECEIPTS) receipts.splice(0, receipts.length - MAX_RECEIPTS);
}

/** The chain-1 receipts held whose sender is `address`. */
export function chainOneReceiptsOf(address: string): unknown[] {
	const lower = address.toLowerCase();
	return receipts.filter((kept) => kept.sender === lower).map((kept) => kept.receipt);
}

/** Tests only. */
export function _resetChainOneReceipts(): void {
	receipts.length = 0;
}
