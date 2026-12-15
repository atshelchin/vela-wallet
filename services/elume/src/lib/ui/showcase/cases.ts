/**
 * The showcase's cases, in the order they are shown, and where each request
 * comes from. `scripts/showcase/record.mjs` runs each one through the real
 * engine and writes `snapshots/<id>.json`; the pages read those files.
 *
 * Sources, never invented:
 * - `incident`: a fixture of rust/crates/elume-core/src/inspect/fixtures/incidents/
 *   (the request as signed, its chain, its transaction; facts from its metadata).
 * - `tx`: a mined mainnet transaction, rebuilt as the eth_sendTransaction its
 *   sender's wallet sent (from, to, value, data, chainId, nonce).
 * - `urPermit`: the Permit2 PermitSingle a Universal Router transaction carries
 *   (its PERMIT2_PERMIT command), rebuilt as the typed data its owner signed.
 * - `example`: one of src/lib/ui/examples/ (itself taken from the corpora).
 * - `benign`, `userop`, `signature`: the core's other corpora.
 */
import type { Shelf } from './snapshot.ts';

export type CaseSource =
	| { incident: string }
	| { tx: string; chain: string }
	| { urPermit: string; chain: string }
	| { example: string }
	| { benign: string }
	| { userop: string }
	| { signature: string };

export interface ShowcaseCase {
	id: string;
	shelf: Shelf;
	source: CaseSource;
	/**
	 * An incident's date as its fixture states it, for its card (so a shelf
	 * of cards loads no report). snapshots.spec.ts holds it to the snapshot's.
	 */
	date?: string;
	/** A made-up example (not a request seen on chain): its card says so. */
	constructed?: true;
}

export const CASES: readonly ShowcaseCase[] = [
	// Classic incidents: one per mechanism.
	{ id: 'bybit-2025', shelf: 'incident', source: { incident: 'bybit-2025' }, date: '2025-02-21' },
	{
		id: 'curve-dns-approve-2022',
		shelf: 'incident',
		source: { incident: 'curve-dns-approve-2022' },
		date: '2022-08-09'
	},
	{
		id: 'pepe-permit2-batch-2024',
		shelf: 'incident',
		source: { incident: 'pepe-permit2-batch-2024' },
		date: '2024-10-13'
	},
	{
		id: 'kevin-rose-seaport-2023',
		shelf: 'incident',
		source: { incident: 'kevin-rose-seaport-2023' },
		date: '2023-01-25'
	},
	{
		id: 'bayc-instagram-transfer-2022',
		shelf: 'incident',
		source: { incident: 'bayc-instagram-transfer-2022' },
		date: '2022-04-25'
	},
	{
		id: 'eip7702-batch-approve-2025',
		shelf: 'incident',
		source: { incident: 'eip7702-batch-approve-2025' },
		date: '2025-05-24'
	},
	{
		id: 'radiant-2024-arbitrum',
		shelf: 'incident',
		source: { incident: 'radiant-2024-arbitrum' },
		date: '2024-10-16'
	},
	{
		id: 'venus-update-delegate-2025',
		shelf: 'incident',
		source: { incident: 'venus-update-delegate-2025' },
		date: '2025-09-02'
	},

	// Everyday operations.
	{
		id: 'send-usdc',
		shelf: 'everyday',
		source: { tx: '0x7ff584000854a298e33d34c8713d848383f0ca596d3f22478f49325b6641652f', chain: '1' }
	},
	{
		id: 'send-eth',
		shelf: 'everyday',
		source: { tx: '0x7274d7038c82c9dc401ce79d2ea18cddb74db31d26c6fa7cefd5436dcf6a7d33', chain: '1' }
	},
	{
		id: 'approve-permit2',
		shelf: 'everyday',
		// The first transaction of its block (index 0): its state is the parent block's, with
		// no earlier transaction to trace, so it records the same way every time.
		source: { tx: '0xbfaeb3d36aa73f0af14374537291af4e504e2ae373f965f99145530e8febb39a', chain: '1' }
	},
	{
		id: 'uniswap-swap',
		shelf: 'everyday',
		source: { tx: '0x803f1f0f5f5e0b1843263eefa5617c3561a76e0fd657a0b6677e70952f0cbe65', chain: '1' }
	},
	{
		id: 'permit2-signature',
		shelf: 'everyday',
		source: {
			urPermit: '0x2246ec5062dd1cd37704523e1d6a6e10eed0a0df61ccb14600cfcd492aa01404',
			chain: '1'
		}
	},
	{ id: 'uniswapx-order', shelf: 'everyday', source: { example: 'uniswapx-order' } },
	{ id: 'safe-multisend', shelf: 'everyday', source: { benign: 'multisend-1' } },
	{ id: 'siwe', shelf: 'everyday', source: { example: 'personal-sign' }, constructed: true },
	{ id: 'safe-revoke', shelf: 'everyday', source: { benign: 'approve-3' } },
	{ id: 'userop', shelf: 'everyday', source: { userop: 'userop-1' } },
	// Contracts Elume has no built-in reading for: the AI explanation reads their verified source.
	{
		id: 'lido-stake',
		shelf: 'everyday',
		source: { tx: '0x66741e50d6bf84e06368470d3929b6c421b7590027257024dfd59c133f129741', chain: '1' }
	},
	{
		id: 'aave-borrow',
		shelf: 'everyday',
		source: { tx: '0x7bcec7b96e7dc77e321eb04d00f6e39944e9065adca98b3e80a24da9cdca4e12', chain: '1' }
	},
	// Real calls that fail, where the
	// AI explanation reads the contract's verified source (what the call would do
	// with your tokens, and why it fails).
	{
		id: 'okx-swap-fails',
		shelf: 'everyday',
		source: { tx: '0xb5d28e8a9d5829c12a095b7e870593959f4afd52aa3d866969d85baeeb37c64e', chain: '1' }
	},
	{
		id: 'utb-swap-fails',
		shelf: 'everyday',
		source: { tx: '0x119fa67a150033ba1f9f7ebe2c599ce48099350fca3a3b0d9bc9346392e60afe', chain: '1' }
	}
];

export type CaseId = (typeof CASES)[number]['id'];

export const caseOf = (id: string): ShowcaseCase | undefined => CASES.find((c) => c.id === id);

/** The case the landing page opens with: the comparison everything else builds on. */
export const HERO_CASE = 'bybit-2025';

/** Three of each shelf for the landing page. */
export const LANDING_CASES: Record<Shelf, string[]> = {
	incident: ['bybit-2025', 'pepe-permit2-batch-2024', 'kevin-rose-seaport-2023'],
	everyday: ['send-usdc', 'uniswap-swap', 'approve-permit2']
};
