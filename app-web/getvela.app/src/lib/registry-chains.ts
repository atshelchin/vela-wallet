/**
 * Where the passkey registry lives, and which nodes the site reads it from.
 *
 * Deliberately free of `#lib/evm/index.ts`: plain data, importable anywhere.
 */

/**
 * A fixed set of reputable public Gnosis RPC endpoints. This is deliberately a
 * hardcoded, vetted list rather than a remotely-fetched one: the whole point of
 * the registry page is "don't trust us — verify," so its root of trust (which
 * nodes it reads from) must not be a mutable third-party source that could be
 * repointed to attacker-controlled endpoints. Order is not significant — the
 * fallback transport tries the next one whenever a request fails or times out.
 */
export const GNOSIS_RPCS = [
	'https://rpc.gnosischain.com',
	'https://rpc.gnosis.gateway.fm',
	'https://gnosis-rpc.publicnode.com',
	'https://gnosis.drpc.org',
	'https://1rpc.io/gnosis',
	'https://gnosis.oat.farm'
] as const;

export type RegistryChainKey = 'gnosis' | 'ethereum';

export interface RegistryChain {
	key: RegistryChainKey;
	chainId: number;
	label: string;
	/** Block explorer base, no trailing slash. */
	explorer: string;
	/** Vetted public RPCs — hardcoded for the same reason as {@link GNOSIS_RPCS}. */
	rpcs: readonly string[];
}

/**
 * Where the passkey registry of wallets created before spec 111 lives:
 * Gnosis, where Vela's service wrote every wallet, and Ethereum, where a
 * wallet's owner could copy its record at their own cost. Both are read-only
 * now — nothing new is written (spec 111 D3/D6).
 */
export const REGISTRY_CHAINS: readonly RegistryChain[] = [
	{
		key: 'gnosis',
		chainId: 100,
		label: 'Gnosis',
		explorer: 'https://gnosisscan.io',
		rpcs: GNOSIS_RPCS
	},
	{
		key: 'ethereum',
		chainId: 1,
		label: 'Ethereum',
		explorer: 'https://etherscan.io',
		rpcs: [
			'https://ethereum-rpc.publicnode.com',
			'https://eth.drpc.org',
			'https://eth-mainnet.public.blastapi.io',
			'https://rpc.mevblocker.io',
			'https://eth.blockrazor.xyz',
			'https://1rpc.io/eth'
		]
	}
];

export const DEFAULT_REGISTRY_CHAIN: RegistryChainKey = 'gnosis';

export function registryChain(key: RegistryChainKey): RegistryChain {
	return REGISTRY_CHAINS.find((c) => c.key === key) ?? REGISTRY_CHAINS[0];
}

/** Parse a `?chain=` value; anything unknown is the default chain. */
export function readRegistryChain(v: string | null): RegistryChainKey {
	return REGISTRY_CHAINS.some((c) => c.key === v)
		? (v as RegistryChainKey)
		: DEFAULT_REGISTRY_CHAIN;
}
