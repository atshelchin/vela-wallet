/**
 * Spec 112 (K3, B1, B13): the account's record on Ethereum — its current
 * keys and m, and its founding set — read for the Keys screen, a key change
 * and the per-network plan, and folded into the stored account through the
 * session (`accountKeysKnown`).
 *
 * The founding set needs the block the account was deployed in on Ethereum
 * only when it cannot be derived (a founding signer proxy was removed, B1).
 * That block comes, best first, from:
 *
 *   (a) the stored account (found once, kept);
 *   (b) the wallet's own record of its operations on chain 1 — the receipt
 *       of each (oldest first) names a block; a wrong one costs nothing, the
 *       core just finds no `SafeSetup` there;
 *   (c) a bounded bisection of `eth_getCode(address, block)` on the wallet's
 *       Ethereum RPCs (`deploymentBlockStep`, archive reads — a node without
 *       old state refuses, and the search ends with nothing).
 *
 * With none, the founding set is *unread*, said as such
 * (`founding_unread`), never guessed. Every judgement is the core's.
 */
import type { Account } from '#lib/core/generated/Account.ts';
import {
	accountRecordStep,
	accountWithDeploymentBlock,
	accountWithRecord,
	deploymentBlockStep,
	type AccountRecord,
	type BlockDone,
	type RecordDone
} from '#lib/core/keys.ts';
import type { RecordOutcome } from '#lib/core/generated/RecordOutcome.ts';
import { session } from '#lib/session/core/session.svelte.ts';
import { chainOneOperationsOf } from './activation-receipts';
import { runWalk } from './core-walk';
import { poolRpcCall } from './rpc-pool';
import { forgetSigners, storedAccount } from './signers';

/** The search bisects ~25 times; this bounds a contract bug, not the network. */
const SEARCH_ROUNDS = 40;

async function recordAt(address: string, block: number | null): Promise<RecordOutcome> {
	const done = await runWalk<RecordDone>((answers) => accountRecordStep(address, block, answers));
	return done?.outcome ?? { type: 'unreadable' };
}

/** (b) The blocks of the wallet's own operations on chain 1, oldest first. */
async function ownOperationBlocks(address: string): Promise<number[]> {
	const blocks: number[] = [];
	for (const op of chainOneOperationsOf(address, 8).reverse()) {
		if (op.transactionHash === null) continue;
		try {
			const response = await poolRpcCall('eth_getTransactionReceipt', [op.transactionHash], 1);
			const receipt = response.result as { blockNumber?: string } | null | undefined;
			const block = receipt?.blockNumber ? Number.parseInt(receipt.blockNumber, 16) : NaN;
			if (Number.isFinite(block) && block > 0 && !blocks.includes(block)) blocks.push(block);
		} catch {
			/* a receipt that cannot be read names no block */
		}
	}
	return blocks;
}

/** (c) The block found by bisecting `eth_getCode`; `null` when nobody could say. */
export async function findDeploymentBlock(address: string): Promise<number | null> {
	const done = await runWalk<BlockDone>(
		(answers) => deploymentBlockStep(address, answers),
		SEARCH_ROUNDS
	);
	return done?.block ?? null;
}

/** Keep what was learned on the stored account (through the session, K3). */
function learned(address: string, next: Account | null): void {
	if (next === null) return;
	session.accountKeysKnown(address, next);
	forgetSigners(address);
}

export interface RecordRead {
	outcome: RecordOutcome;
	/** The record, when Ethereum holds one. */
	record: AccountRecord | null;
}

/**
 * The record of `address` on Ethereum, the founding set included whenever
 * any of (a)–(c) can name the block. A record is folded into the stored
 * account; `searchBlock: false` skips the bisection (a quick read).
 */
export async function readAccountRecord(
	address: string,
	options: { searchBlock?: boolean } = {}
): Promise<RecordRead> {
	const stored = storedAccount(address);
	const known = stored?.deployment_block ?? null;
	let outcome = await recordAt(address, known);
	if (outcome.type === 'record' && outcome.record.founding == null && known === null) {
		// (b) the wallet's own deploying operation, then (c) the search.
		for (const block of await ownOperationBlocks(address)) {
			const again = await recordAt(address, block);
			if (again.type === 'record' && again.record.founding != null) {
				outcome = again;
				if (stored) learned(address, accountWithDeploymentBlock(stored, block));
				break;
			}
		}
		if (
			outcome.type === 'record' &&
			outcome.record.founding == null &&
			options.searchBlock !== false
		) {
			const block = await findDeploymentBlock(address);
			if (block !== null) {
				const again = await recordAt(address, block);
				if (again.type === 'record') outcome = again;
				const now = storedAccount(address);
				if (now && again.type === 'record' && again.record.founding != null) {
					learned(address, accountWithDeploymentBlock(now, block));
				}
			}
		}
	}
	const record = outcome.type === 'record' ? outcome.record : null;
	if (record !== null) {
		const now = storedAccount(address);
		if (now) learned(address, accountWithRecord(now, record));
	}
	return { outcome, record };
}
