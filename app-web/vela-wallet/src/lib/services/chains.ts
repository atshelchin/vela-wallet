// Ported from src/models/chains.ts @ c13e89d4 (spec 025). Chain brand colours
// are CONTENT (the audit whitelists this file for the same reason it exempts
// fixtures): a design token cannot name another chain's brand.
/**
 * Canonical chain table — the single source of truth for every built-in network.
 *
 * Everything else derives from CHAINS:
 *   - DEFAULT_NETWORKS (models/network.ts) maps these into rich Network objects.
 *   - networkId() / nativeSymbol() (models/network.ts) read from here.
 *   - tokenChainId() (models/types.ts) reverse-maps apiNetworkId -> chainId here.
 *
 * `apiNetworkId` and the chainId form an inverse pair: `chainIdToApiNetwork` and
 * `apiNetworkToChainId` must round-trip for every entry (enforced by tests).
 *
 * This module is a LEAF — it imports nothing from models/network or models/types,
 * so both can depend on it without a require cycle. To add a network, add ONE
 * entry here; no other map needs touching.
 */

export interface ChainMeta {
	/** Stable string id used in code/UI (e.g. 'ethereum'). */
	id: string;
	/** Human-readable name (e.g. 'Ethereum'). */
	displayName: string;
	chainId: number;
	/** Identifier used by the balance API and carried on APIToken.network. */
	apiNetworkId: string;
	/** Native gas-token symbol as the wallet displays it (POL, xDAI, USD, …). */
	nativeSymbol: string;
	/** Short label rendered when the logo can't load. */
	iconLabel: string;
	iconColor: string;
	iconBg: string;
	isL2: boolean;
	rpcURL: string;
	explorerURL: string;
	/**
	 * A testnet (spec 105): its coins have no real value, and it belongs to the
	 * testnet space. The core's `BUILTIN_CHAINS` says the same.
	 */
	testnet?: boolean;
	/**
	 * `false`: a Vela network a person's lists show only once they show it
	 * (owner decision 2026-10-29) — the core's `shown_by_default`; whether
	 * they have is the core-settled `vela.shownNetworks` (`networks.ts`).
	 * Absent: shown by default.
	 */
	shownByDefault?: boolean;
}

/**
 * IN THE ORDER every list shows the networks (owner decision 2026-10-29) —
 * the core's `BUILTIN_CHAINS` order, pinned by `network-admin.test.ts`.
 */
export const CHAINS: ChainMeta[] = [
	{
		id: 'ethereum',
		displayName: 'Ethereum',
		chainId: 1,
		apiNetworkId: 'eth-mainnet',
		nativeSymbol: 'ETH',
		iconLabel: 'ETH',
		iconColor: '#627EEA',
		iconBg: '#EEF0F8',
		isL2: false,
		rpcURL: 'https://ethereum-rpc.publicnode.com',
		explorerURL: 'https://etherscan.io'
	},
	{
		id: 'bnb',
		displayName: 'BNB Chain',
		chainId: 56,
		apiNetworkId: 'bnb-mainnet',
		nativeSymbol: 'BNB',
		iconLabel: 'BNB',
		iconColor: '#F0B90B',
		iconBg: '#FFF8E1',
		isL2: false,
		rpcURL: 'https://bsc-dataseed.binance.org',
		explorerURL: 'https://bscscan.com'
	},
	{
		id: 'base',
		displayName: 'Base',
		chainId: 8453,
		apiNetworkId: 'base-mainnet',
		nativeSymbol: 'ETH',
		iconLabel: 'BASE',
		iconColor: '#0052FF',
		iconBg: '#E8EEFF',
		isL2: true,
		rpcURL: 'https://mainnet.base.org',
		explorerURL: 'https://basescan.org'
	},
	{
		id: 'polygon',
		displayName: 'Polygon',
		chainId: 137,
		apiNetworkId: 'matic-mainnet',
		nativeSymbol: 'POL',
		iconLabel: 'POL',
		iconColor: '#8247E5',
		iconBg: '#F0EAFF',
		isL2: true,
		rpcURL: 'https://polygon-bor-rpc.publicnode.com',
		explorerURL: 'https://polygonscan.com'
	},
	{
		id: 'arbitrum',
		displayName: 'Arbitrum',
		chainId: 42161,
		apiNetworkId: 'arb-mainnet',
		nativeSymbol: 'ETH',
		iconLabel: 'ARB',
		iconColor: '#28A0F0',
		iconBg: '#E8F4FD',
		isL2: true,
		rpcURL: 'https://arb1.arbitrum.io/rpc',
		explorerURL: 'https://arbiscan.io'
	},
	{
		// Circle's USDC-native L1 (spec 060). The native coin IS USDC: 18
		// decimals on-chain, with a 6-decimal ERC-20 view of the SAME balance at
		// 0x3600…0000 that must never be listed as a token. Priced by
		// Chainlink's USDC / USD feed on Ethereum (spec 111 B5); Arc pays gas
		// natively.
		id: 'arc',
		displayName: 'Arc',
		chainId: 5042,
		apiNetworkId: 'arc-mainnet',
		nativeSymbol: 'USDC',
		iconLabel: 'USDC',
		iconColor: '#2775CA',
		iconBg: '#E6F0FB',
		isL2: false,
		rpcURL: 'https://rpc.mainnet.arc.io',
		explorerURL: 'https://explorer.arc.io'
	},
	// The testnet space (spec 105): common public testnets where this wallet
	// works, in the core's order. Their API id is the custom-network form, so a
	// network someone added before it was built in reads the same.
	{
		id: 'sepolia',
		displayName: 'Sepolia',
		chainId: 11155111,
		apiNetworkId: 'chain-11155111',
		nativeSymbol: 'ETH',
		iconLabel: 'ETH',
		iconColor: '#627EEA',
		iconBg: '#EEF0F8',
		isL2: false,
		rpcURL: 'https://ethereum-sepolia-rpc.publicnode.com',
		explorerURL: 'https://sepolia.etherscan.io',
		testnet: true
	},
	{
		id: 'base-sepolia',
		displayName: 'Base Sepolia',
		chainId: 84532,
		apiNetworkId: 'chain-84532',
		nativeSymbol: 'ETH',
		iconLabel: 'BASE',
		iconColor: '#0052FF',
		iconBg: '#E6EEFF',
		isL2: true,
		rpcURL: 'https://sepolia.base.org',
		explorerURL: 'https://sepolia.basescan.org',
		testnet: true
	},
	{
		id: 'arbitrum-sepolia',
		displayName: 'Arbitrum Sepolia',
		chainId: 421614,
		apiNetworkId: 'chain-421614',
		nativeSymbol: 'ETH',
		iconLabel: 'ARB',
		iconColor: '#28A0F0',
		iconBg: '#E8F5FD',
		isL2: true,
		rpcURL: 'https://sepolia-rollup.arbitrum.io/rpc',
		explorerURL: 'https://sepolia.arbiscan.io',
		testnet: true
	},
	{
		id: 'polygon-amoy',
		displayName: 'Polygon Amoy',
		chainId: 80002,
		apiNetworkId: 'chain-80002',
		nativeSymbol: 'POL',
		iconLabel: 'POL',
		iconColor: '#8247E5',
		iconBg: '#F3EEFC',
		isL2: false,
		rpcURL: 'https://polygon-amoy-bor-rpc.publicnode.com',
		explorerURL: 'https://amoy.polygonscan.com',
		testnet: true
	},
	{
		id: 'bnb-testnet',
		displayName: 'BNB Chain Testnet',
		chainId: 97,
		apiNetworkId: 'chain-97',
		nativeSymbol: 'tBNB',
		iconLabel: 'BNB',
		iconColor: '#F0B90B',
		iconBg: '#FFF8E1',
		isL2: false,
		rpcURL: 'https://bsc-testnet-rpc.publicnode.com',
		explorerURL: 'https://testnet.bscscan.com',
		testnet: true
	},
	{
		id: 'arc-testnet',
		displayName: 'Arc Testnet',
		chainId: 5042002,
		apiNetworkId: 'chain-5042002',
		nativeSymbol: 'USDC',
		iconLabel: 'USDC',
		iconColor: '#2775CA',
		iconBg: '#E6F0FB',
		isL2: false,
		rpcURL: 'https://rpc.testnet.arc.network',
		explorerURL: 'https://testnet.arcscan.app',
		testnet: true
	}
];

/** Look up the canonical metadata for a chain id; undefined if not built in. */
export function chainMeta(chainId: number): ChainMeta | undefined {
	return CHAINS.find((c) => c.chainId === chainId);
}

/**
 * chainId -> API network identifier. Custom (non-built-in) chains use the
 * `chain-{chainId}` form, which {@link apiNetworkToChainId} parses back.
 */
export function chainIdToApiNetwork(chainId: number): string {
	return chainMeta(chainId)?.apiNetworkId ?? `chain-${chainId}`;
}

/**
 * API network identifier -> chainId. Inverse of {@link chainIdToApiNetwork}.
 * Falls back to the `chain-{chainId}` form for custom networks, then to
 * Ethereum (1) for anything unrecognized.
 */
export function apiNetworkToChainId(network: string): number {
	const hit = CHAINS.find((c) => c.apiNetworkId === network);
	if (hit) return hit.chainId;
	const m = network.match(/^chain-(\d+)$/);
	return m ? parseInt(m[1], 10) : 1;
}
