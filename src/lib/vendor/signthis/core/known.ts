// Vendored from signthis.dev src/core/known.ts at 0862372683775a08abb114dc94f5a4da86b1cb7d; unmodified below this line (../VENDORED.md).
// The networks and tokens built into the page (SPEC §4): looked up by chain id, and a token by chain
// id and contract address, both taken from what is signed. The table is data (known-data.ts), part
// of the page's hashed bytes; it changes only with a new version. Pure, no network access.

import { KNOWN_NETWORKS, KNOWN_TOKENS } from "./known-data.ts";

/** A chain's own coin: its symbol and how many decimals its smallest unit (wei) has. */
export interface KnownCoin {
  symbol: string;
  decimals: number;
}

/** A network the page knows. */
export interface KnownNetwork {
  chainId: number;
  /** Its name as the page shows it, e.g. "Base". */
  name: string;
  /** The chain's own coin; null when the network has none the page can name. */
  coin: KnownCoin | null;
}

/** A token the page knows on one chain. */
export interface KnownToken {
  chainId: number;
  /** Lowercase hex. */
  address: string;
  /** The contract's own `symbol()`. */
  symbol: string;
  /** The contract's own `decimals()`. */
  decimals: number;
}

export { KNOWN_NETWORKS, KNOWN_TOKENS };

const DECIMAL = /^[1-9][0-9]{0,15}$/;

/** A chain id as the view model shows it ("8453"), or as a number; null if it is not one the table can hold. */
function chainNumber(chainId: string | number): number | null {
  const text = typeof chainId === "number" ? String(chainId) : chainId;
  return DECIMAL.test(text) ? Number(text) : null;
}

const NETWORKS = new Map(KNOWN_NETWORKS.map((network) => [network.chainId, network]));
const TOKENS = new Map(KNOWN_TOKENS.map((token) => [`${token.chainId}:${token.address}`, token]));

/** The network with this chain id, or null when the page does not know it. */
export function knownNetwork(chainId: string | number): KnownNetwork | null {
  const id = chainNumber(chainId);
  return id === null ? null : (NETWORKS.get(id) ?? null);
}

/** The token at `address` (any case) on this chain, or null: an address alone names no token. */
export function knownToken(chainId: string | number, address: string): KnownToken | null {
  const id = chainNumber(chainId);
  return id === null ? null : (TOKENS.get(`${id}:${address.toLowerCase()}`) ?? null);
}
