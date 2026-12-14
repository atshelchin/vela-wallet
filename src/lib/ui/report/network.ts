/**
 * Choosing a network for a request that names none (Contract 5, bare
 * objects copied out of wallets). The chains offered are the ones elume's
 * private RPC route serves (src/lib/server/alchemy.ts), most used first;
 * "Other" takes any chain ID and an optional RPC URL. The choice is kept so
 * it can be offered next time, never applied silently.
 */
import type { Report } from '#lib/core/inspect.ts';
import { gistOf } from '../gist/types.ts';
import { gather } from './gather.ts';

/**
 * Where the network a request is read on comes from: the request itself,
 * a choice made here, the link that was opened (or an example), or a
 * recording. Said as such: never "chosen by you" for a chain a link set.
 */
export type ChainOrigin = 'request' | 'chosen' | 'link' | 'recorded';

/** The line under the ticket for a network the request does not name; null when the request names it. */
export function chainLine(
	origin: ChainOrigin,
	name: string,
	m: {
		chosen: (n: string) => string;
		linked: (n: string) => string;
		recorded: (n: string) => string;
	}
): string | null {
	if (origin === 'request') return null;
	return origin === 'chosen'
		? m.chosen(name)
		: origin === 'recorded'
			? m.recorded(name)
			: m.linked(name);
}

export interface ChainChoice {
	chain: string;
	/** An RPC URL for a chain elume does not serve ("Other"). */
	rpc?: string;
}

/** Most used first; the first six are shown, the rest behind "More". */
export const NETWORKS: readonly { id: string; name: string }[] = [
	{ id: '1', name: 'Ethereum' },
	{ id: '8453', name: 'Base' },
	{ id: '42161', name: 'Arbitrum One' },
	{ id: '10', name: 'OP Mainnet' },
	{ id: '56', name: 'BNB Chain' },
	{ id: '137', name: 'Polygon' },
	{ id: '100', name: 'Gnosis' },
	{ id: '59144', name: 'Linea' },
	{ id: '43114', name: 'Avalanche' },
	{ id: '324', name: 'zkSync Era' },
	{ id: '534352', name: 'Scroll' },
	{ id: '130', name: 'Unichain' },
	{ id: '480', name: 'World Chain' },
	{ id: '5000', name: 'Mantle' },
	{ id: '42220', name: 'Celo' },
	{ id: '143', name: 'Monad' },
	{ id: '4663', name: 'Robinhood Chain' },
	{ id: '5042', name: 'Arc' },
	{ id: '196', name: 'X Layer' },
	{ id: '4217', name: 'Tempo' },
	{ id: '57073', name: 'Ink' },
	{ id: '1868', name: 'Soneium' },
	{ id: '8217', name: 'Kaia' },
	{ id: '7777777', name: 'Zora' },
	{ id: '1101', name: 'Polygon zkEVM' },
	{ id: '11155111', name: 'Sepolia' },
	{ id: '84532', name: 'Base Sepolia' },
	{ id: '421614', name: 'Arbitrum Sepolia' },
	{ id: '11155420', name: 'OP Sepolia' }
];
export const SHOWN_NETWORKS = 6;

/** The list, with any chain the core has a built-in RPC for (`ViewModel.chains`) that it lacks. */
export function networksWith(core: readonly { id: bigint | number | string; name: string }[] = []) {
	const ids = new Set(NETWORKS.map((n) => n.id));
	const extra = core.map((c) => ({ id: String(c.id), name: c.name })).filter((c) => !ids.has(c.id));
	return [...NETWORKS, ...extra];
}

export const networkName = (id: string, list: readonly { id: string; name: string }[] = NETWORKS) =>
	list.find((n) => n.id === id)?.name ?? null;

const KEY = 'elume.chain.last';
export function lastChain(): string | null {
	try {
		const v = localStorage.getItem(KEY);
		return v && /^\d{1,12}$/.test(v) ? v : null;
	} catch {
		return null;
	}
}
export function keepChain(id: string) {
	try {
		localStorage.setItem(KEY, id);
	} catch {
		// Not kept: offered again from scratch next time.
	}
}

/** The chain ID the request itself states (a fact the core read from it), if any. */
export function statedChain(report: Report): string | null {
	const f = report.facts.find(
		(f) => (f.label === 'Chain ID' || f.label === 'Domain chain ID') && /^\d+$/.test(f.value)
	);
	return f?.value ?? null;
}

/**
 * The request names no chain, so nothing chain-dependent ran: the gist's
 * own `needs_chain` when the core sends it; until then, every section that
 * needs a chain reads NoChain.
 */
export function needsChain(report: Report): boolean {
	const flag = gistOf(report)?.needs_chain;
	if (typeof flag === 'boolean') return flag;
	const g = gather(report);
	return (
		g.notRun.length > 0 && g.notRun.every((n) => n.reason === 'noChain') && g.pending.length === 0
	);
}

/**
 * The request holds an EIP-7702 authorization (an object with an address, a nonce and a chain ID)
 * whose chain ID is 0: valid on every chain where the account's nonce matches (u23 F5). The
 * picker then asks which chain to simulate on, never that the request "names no network".
 */
export function anyChainAuthorization(input: string): boolean {
	let value: unknown;
	try {
		value = JSON.parse(input);
	} catch {
		return false;
	}
	const zero = (c: unknown) => c === 0 || c === '0' || (typeof c === 'string' && /^0x0*$/i.test(c));
	const seen = (v: unknown): boolean => {
		if (Array.isArray(v)) return v.some(seen);
		if (!v || typeof v !== 'object') return false;
		const o = v as Record<string, unknown>;
		if ('address' in o && 'nonce' in o && 'chainId' in o && zero(o.chainId)) return true;
		return Object.values(o).some(seen);
	};
	return seen(value);
}

/** Whether the pasted request carries a chain ID itself (anywhere: a transaction's, a domain's). */
export function requestHasChain(input: string): boolean {
	let value: unknown;
	try {
		value = JSON.parse(input);
	} catch {
		return false;
	}
	const seen = (v: unknown, depth = 0): boolean => {
		if (depth > 6 || !v) return false;
		if (typeof v === 'string' && depth > 0 && /^\s*[{[]/.test(v)) {
			try {
				return seen(JSON.parse(v), depth + 1);
			} catch {
				return false;
			}
		}
		if (Array.isArray(v)) return v.some((x) => seen(x, depth + 1));
		if (typeof v === 'object') {
			for (const [k, x] of Object.entries(v)) {
				if ((k === 'chainId' || k === 'chain_id') && x !== null && x !== '') return true;
				if (seen(x, depth + 1)) return true;
			}
		}
		return false;
	};
	return seen(value);
}
