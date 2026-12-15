/**
 * Chain search over the networks Vela ships — by id, name or gas-coin symbol —
 * so a person can type "arc" or "USDC" instead of knowing the number.
 *
 * Since spec 111 the wallet fetches nothing about a network: its built-in table
 * (vela-core `BUILTIN_CHAINS`, mirrored in `#lib/networks.ts`) is everything it
 * knows, and a network it does not ship is described by whoever adds it. This
 * page follows suit. A chain outside the table is reached by its RPC URL, which
 * says its own chain id; there is no directory to look its name up in.
 *
 * Ranking stays explicit rather than fuzzy, so "5042" finds chain 5042 first,
 * not "chain 50420" because it shares more characters.
 */
import { BUILTIN_CHAINS, type BuiltinChain } from '../networks.ts';

export interface ChainHit {
	chainId: number;
	name: string;
	nativeCurrencySymbol: string;
	testnet: boolean;
}

/** The built-in table as search hits. */
export const BUILTIN_HITS: readonly ChainHit[] = BUILTIN_CHAINS.map((chain: BuiltinChain) => ({
	chainId: chain.chainId,
	name: chain.name,
	nativeCurrencySymbol: chain.nativeSymbol,
	testnet: chain.testnet
}));

/** Rank: exact id, id prefix, exact symbol/name, name prefix, then substring. Lower is better. */
export function rank(hit: ChainHit, q: string): number | null {
	const query = q.trim().toLowerCase();
	if (!query) return null;
	const id = String(hit.chainId);
	const name = hit.name.toLowerCase();
	const sym = hit.nativeCurrencySymbol.toLowerCase();
	if (id === query) return 0;
	if (/^\d+$/.test(query)) return id.startsWith(query) ? 1 : null;
	// A chain's own name is a stronger claim than sharing a gas coin: "eth" is
	// Ethereum before it is every chain that pays gas in ETH.
	if (name === query) return 2;
	if (sym === query) return 3;
	if (name.startsWith(query)) return 4;
	if (sym.startsWith(query)) return 5;
	if (name.includes(query)) return 6;
	return null;
}

/** Testnets sink below mainnets at equal rank. */
export function search(index: readonly ChainHit[], q: string, limit = 8): ChainHit[] {
	const scored: { hit: ChainHit; score: number }[] = [];
	for (const hit of index) {
		const score = rank(hit, q);
		if (score !== null) scored.push({ hit, score: score * 2 + (hit.testnet ? 1 : 0) });
	}
	scored.sort(
		(a, b) =>
			a.score - b.score || a.hit.name.length - b.hit.name.length || a.hit.chainId - b.hit.chainId
	);
	return scored.slice(0, limit).map((s) => s.hit);
}
