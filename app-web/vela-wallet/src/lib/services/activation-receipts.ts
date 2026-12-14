/**
 * Spec 111: the wallet's own user operations on Ethereum (chain 1) — that it
 * submitted them, when, and which transaction the bundler's receipt NAMED for
 * each, and nothing more. The receipt is the relay's word: it may tell the
 * activation read which transaction to look at, never what that transaction
 * holds. The read (`activation.ts`) asks the wallet's own RPC pool for that
 * transaction's receipt and the account's code, and the core judges those
 * (`activation::deployment_proves_active` — `UserOperationEvent` with
 * success = 1 and `AccountDeployed` for this userOpHash and the account, in
 * one transaction, and the SafeProxy's code). A relay that names a
 * transaction that does not exist, or that holds something else, names
 * nothing the core accepts (whitepaper A.6, A.13.9).
 *
 * The submit time is what keeps a Save that is on its way from reading as
 * "not saved" while the pool lags (`activation::deployment_pending`: the pool
 * shows no transaction for it yet, and it was submitted less than ten minutes
 * ago). It is the wallet's own clock at its own submit — or, for an operation
 * this browser only learned of from a receipt, the first time it was noted —
 * and a later receipt never moves it, so a relay cannot hold the Save button
 * back for longer than that window.
 *
 * Fed from two places: the tracker's hand-off of every accepted submit
 * (`noteChainOneSubmission`, `tracker-resident.ts`), and
 * `requestUserOpReceipt` (the one receipt chokepoint: the send's waiter, the
 * tracker and the reconciler all go through it), only for hashes this wallet
 * submitted, keyed by the hash the wallet asked about — never the receipt's
 * own `userOpHash`. Kept in this origin's storage, so a reload or a second
 * tab sees a Save that is on its way. No dependencies, so the receipt path
 * does not pull in the core.
 */

/** Operations kept, at most — a long-lived wallet sends many. */
const MAX_OPERATIONS = 32;
/** An operation older than this is dropped: it has long proven or lapsed. */
const KEEP_MS = 7 * 24 * 60 * 60_000;
/** The storage key. Nothing secret: hashes anyone can read on chain. */
export const CHAIN_ONE_OPERATIONS_KEY = 'vela.chainOneOperations';

/** One of the wallet's operations on chain 1. */
export interface ChainOneOperation {
	/** The userOpHash the wallet submitted and asked about. */
	userOpHash: string;
	/** The transaction the relay's receipt named — where to look, not proof. `null`: none yet. */
	transactionHash: string | null;
	/** When the wallet submitted it (first noted), epoch ms by this device's clock. */
	submittedAtMs: number;
}

/** Oldest first; `sender` lowercased (used only to find them again). */
type Kept = ChainOneOperation & { sender: string };

let memory: Kept[] = [];

const isHash = (value: unknown): value is string =>
	typeof value === 'string' && /^0x[0-9a-fA-F]{64}$/.test(value);
const isAddress = (value: unknown): value is string =>
	typeof value === 'string' && /^0x[0-9a-fA-F]{40}$/.test(value);

function storage(): Storage | null {
	try {
		return typeof localStorage === 'undefined' ? null : localStorage;
	} catch {
		return null;
	}
}

/** What is kept: storage when there is one (another tab may have written), else memory. */
function load(): Kept[] {
	const store = storage();
	if (store === null) return memory;
	try {
		const list = JSON.parse(store.getItem(CHAIN_ONE_OPERATIONS_KEY) ?? '[]') as unknown;
		if (!Array.isArray(list)) return [];
		return list.filter(
			(kept): kept is Kept =>
				typeof kept === 'object' &&
				kept !== null &&
				isAddress(kept.sender) &&
				isHash(kept.userOpHash) &&
				(kept.transactionHash === null || isHash(kept.transactionHash)) &&
				typeof kept.submittedAtMs === 'number' &&
				Number.isFinite(kept.submittedAtMs)
		);
	} catch {
		return memory;
	}
}

function save(list: Kept[], now: number): void {
	const kept = list.filter((op) => now - op.submittedAtMs < KEEP_MS).slice(-MAX_OPERATIONS);
	memory = kept;
	try {
		storage()?.setItem(CHAIN_ONE_OPERATIONS_KEY, JSON.stringify(kept));
	} catch {
		// Storage refused: this document still has it in memory.
	}
}

/** Keep `op`, or fill in what is new about an operation already kept. */
function note(
	userOpHash: string,
	sender: string,
	transactionHash: string | null,
	now: number
): void {
	const list = load();
	const lowerHash = userOpHash.toLowerCase();
	const known = list.find((kept) => kept.userOpHash === lowerHash);
	if (known) {
		// The first submit time and the submitting account stay; a receipt
		// only says where to look.
		if (transactionHash !== null) known.transactionHash = transactionHash.toLowerCase();
	} else {
		list.push({
			sender: sender.toLowerCase(),
			userOpHash: lowerHash,
			transactionHash: transactionHash?.toLowerCase() ?? null,
			submittedAtMs: now
		});
	}
	save(list, now);
}

/**
 * The wallet submitted `userOpHash` on chain 1 from `sender`, and the relay
 * took it: from now on, until the pool shows it or ten minutes pass, the
 * activation read treats it as on its way.
 */
export function noteChainOneSubmission(userOpHash: string, sender: string, now = Date.now()): void {
	if (!isHash(userOpHash) || !isAddress(sender)) return;
	note(userOpHash, sender, null, now);
}

/**
 * Keep where a chain-1 user operation was included: `userOpHash` is the one
 * the wallet asked about, `receipt` the relay's `eth_getUserOperationReceipt`
 * `result` (its `sender` and `receipt.transactionHash` are all that is read;
 * `sender` only when the submit was not noted here).
 */
export function noteChainOneInclusion(
	userOpHash: string,
	receipt: unknown,
	now = Date.now()
): void {
	if (!isHash(userOpHash) || typeof receipt !== 'object' || receipt === null) return;
	const sender = (receipt as { sender?: unknown }).sender;
	const transactionHash = (receipt as { receipt?: { transactionHash?: unknown } }).receipt
		?.transactionHash;
	if (!isAddress(sender) || !isHash(transactionHash)) return;
	note(userOpHash, sender, transactionHash, now);
}

/** `address`'s operations on chain 1, newest first, at most `limit`. */
export function chainOneOperationsOf(address: string, limit = 4): ChainOneOperation[] {
	const lower = address.toLowerCase();
	return load()
		.filter((kept) => kept.sender === lower)
		.reverse()
		.slice(0, limit)
		.map(({ userOpHash, transactionHash, submittedAtMs }) => ({
			userOpHash,
			transactionHash,
			submittedAtMs
		}));
}

/** Tests only. */
export function _resetChainOneOperations(): void {
	memory = [];
	try {
		storage()?.removeItem(CHAIN_ONE_OPERATIONS_KEY);
	} catch {
		// Nothing kept.
	}
}
