// Reports recorded from the live core (network reads), as plain JSON: a
// ParaSwap swap with a decoded least return and quote, a Seaport order whose
// items group, and a user operation the EntryPoint refuses.
import { readFileSync } from 'node:fs';
import type { ReportJson } from '../types.ts';

const load = (name: string): ReportJson =>
	JSON.parse(readFileSync(new URL(`./recorded/${name}.json`, import.meta.url), 'utf8'));

export const PARASWAP_SWAP = load('paraswap-swap');
export const SEAPORT_LISTING = load('seaport-listing');
export const USEROP_REFUSED = load('userop-refused');
