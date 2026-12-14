// Reports recorded from the live core (network reads), as plain JSON: a
// ParaSwap swap with a decoded least return and quote, a Seaport order whose
// items group, a user operation the EntryPoint refuses, and a batch of two calls (EIP-5792:
// call 1 approves 0x4444… for unlimited USDC, call 2 sends 1 USDC to 0x5555…).
import { readFileSync } from 'node:fs';
import type { ReportJson } from '../types.ts';

const load = (name: string): ReportJson =>
	JSON.parse(readFileSync(new URL(`./recorded/${name}.json`, import.meta.url), 'utf8'));

export const PARASWAP_SWAP = load('paraswap-swap');
export const SEAPORT_LISTING = load('seaport-listing');
export const USEROP_REFUSED = load('userop-refused');
export const BATCH_APPROVE_SEND = load('batch-approve-send');
/** A synthetic batch of public contracts: approve Disperse for 0.5 USDC, then disperseToken splits it 0.3 / 0.2. */
export const BATCH_DISPERSE = load('batch-disperse');
/** The same batch from a sender USDC blacklists: call 2 reverts. */
export const BATCH_DISPERSE_FAILS = load('batch-disperse-fails');
