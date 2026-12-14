/**
 * Vela Connect's reading of the network catalog (spec 109): which chains Vela
 * has, which chain a switch names, whether a site may move there, and the
 * chain last used in a space.
 *
 * The catalog is the one the wallet publishes (`#lib/dapp/core/ext-chains.ts`,
 * `CHAINS_KEY`): every network Vela serves, both spaces, in `chains`, and the
 * space in front with its list order in `space` and `order`.
 *
 * `switchRefusal`'s sentences are the corpus's English
 * (`connect.browser.switchRefusal.*`) and the core's
 * (`network_space::switch_refusal_message`), word for word; the shared vectors
 * (`rust/crates/vela-core/tests/vectors/site-start-chain.json`, `switches`)
 * hold all three together (`chains.test.ts`).
 */

/** EIP-3085 / EIP-3326: the chain is not one the wallet has (or may use here). */
export const CHAIN_NOT_ADDED = 4902;

/** What a Connect window reads of the catalog — loosely, as stored JSON. */
export interface ChainCatalog {
	space?: unknown;
	order?: unknown;
	chains?: unknown;
}

/** Each space's last-used chain, as stored (`LAST_CHAIN_KEY`). */
export type LastBySpace = Record<string, number>;

function asCatalog(catalog: unknown): ChainCatalog | null {
	return catalog && typeof catalog === 'object' ? (catalog as ChainCatalog) : null;
}

/** number | "0x…" | decimal string → number (NaN-safe → 0). */
export function parseChainId(value: unknown): number {
	if (typeof value === 'number') return Math.floor(value);
	if (typeof value === 'string') {
		const n =
			value.startsWith('0x') || value.startsWith('0X') ? parseInt(value, 16) : parseInt(value, 10);
		return Number.isFinite(n) ? n : 0;
	}
	return 0;
}

/** EIP-1193: minimal lower-case hex, e.g. 1 → "0x1". Nonsense reads as mainnet. */
export function toHexChainId(value: number | string): string {
	const n = typeof value === 'string' ? parseInt(value, value.startsWith('0x') ? 16 : 10) : value;
	if (!Number.isFinite(n) || n <= 0) return '0x1';
	return '0x' + Math.floor(n).toString(16);
}

/** The chain ids the catalog holds, in its order. */
export function catalogChainIds(catalog: unknown): number[] {
	const chains = asCatalog(catalog)?.chains;
	if (!chains || typeof chains !== 'object') return [];
	return Object.keys(chains)
		.map((key) => parseChainId(key))
		.filter((id) => id > 0);
}

/**
 * The chain a `wallet_switchEthereumChain` / `wallet_addEthereumChain` names.
 * Both take `[{ chainId: "0x…" }]` (EIP-3326 / EIP-3085). `0`: none named.
 */
export function switchChainParam(params: unknown): number {
	const first: unknown = Array.isArray(params) ? params[0] : null;
	if (!first || typeof first !== 'object') return 0;
	return parseChainId((first as { chainId?: unknown }).chainId);
}

/**
 * Does Vela have this chain at all? `chains` holds every network Vela serves,
 * both spaces; `order` is only the space in front. So 4902 for "not in Vela's
 * networks" is said only of a chain Vela does not have.
 */
export function chainKnown(catalog: unknown, chainId: number): boolean {
	const chains = asCatalog(catalog)?.chains;
	return !!(
		chains &&
		typeof chains === 'object' &&
		(chains as Record<string, unknown>)[String(chainId)]
	);
}

function spaceOrder(catalog: ChainCatalog): number[] {
	return Array.isArray(catalog.order)
		? catalog.order.map((id) => parseChainId(id)).filter((id) => id > 0)
		: [];
}

/**
 * Why a site may not move to `chainId`, or `null`: it may. A site is only ever
 * on a network of the space in front (spec 105): test value is never mistaken
 * for real money, and moving between spaces is the person's own choice in
 * Vela. A network of the other space is named as such; a chain Vela does not
 * have is "not in Vela's networks".
 */
export function switchRefusal(
	catalog: unknown,
	chainId: number
): { code: number; message: string } | null {
	if (!chainKnown(catalog, chainId)) {
		return { code: CHAIN_NOT_ADDED, message: `Chain ${chainId} is not in Vela's networks` };
	}
	const known = asCatalog(catalog) as ChainCatalog;
	const order = spaceOrder(known);
	// A catalog that says no space: nothing to hold the site to.
	if (order.length === 0 || order.includes(chainId)) return null;
	const front = known.space === 'testnet' ? 'testnet' : 'mainnet';
	const other = front === 'testnet' ? 'mainnet' : 'testnet';
	return {
		code: CHAIN_NOT_ADDED,
		message: `Chain ${chainId} is one of Vela's ${other} networks; Vela is showing its ${front} networks. Switch to the ${other} space in Vela to use it.`
	};
}

/**
 * The stored last-used chains once `chainId` was used in the catalog's space;
 * `null`: nothing to write. A chain of the other space is no network of this
 * one: it never replaces the last one used here.
 */
export function withLastChain(
	catalog: unknown,
	lastBySpace: unknown,
	chainId: number
): LastBySpace | null {
	const known = asCatalog(catalog);
	const space = known && typeof known.space === 'string' ? known.space : '';
	if (!space || !(chainId > 0)) return null;
	const order = Array.isArray(known?.order) ? known.order.map((id) => parseChainId(id)) : [];
	if (order.length > 0 && !order.includes(chainId)) return null;
	const before: LastBySpace =
		lastBySpace && typeof lastBySpace === 'object' ? (lastBySpace as LastBySpace) : {};
	return before[space] === chainId ? null : { ...before, [space]: chainId };
}
