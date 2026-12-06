/**
 * The networks built into the wallet — every one, testnets included.
 *
 * This mirrors vela-core's `BUILTIN_CHAINS` (rust/crates/vela-core/src/app/
 * network_admin.rs) row for row, in the same order: the order every list in the
 * wallet shows them (owner decision 2026-10-29). Since spec 111 that table is
 * the whole of what the wallet knows about a network — nothing about one is
 * fetched — so the site reads the same facts the same way. `networks.test.ts`
 * reads the Rust file and fails on any difference in any field.
 */
export interface BuiltinChain {
	name: string;
	chainId: number;
	nativeSymbol: string;
	rpcUrl: string;
	explorerUrl: string;
	testnet: boolean;
	shownByDefault: boolean;
}

export const BUILTIN_CHAINS: readonly BuiltinChain[] = [
	{
		name: 'Ethereum',
		chainId: 1,
		nativeSymbol: 'ETH',
		rpcUrl: 'https://ethereum-rpc.publicnode.com',
		explorerUrl: 'https://etherscan.io',
		testnet: false,
		shownByDefault: true
	},
	{
		name: 'BNB Chain',
		chainId: 56,
		nativeSymbol: 'BNB',
		rpcUrl: 'https://bsc-dataseed.binance.org',
		explorerUrl: 'https://bscscan.com',
		testnet: false,
		shownByDefault: true
	},
	{
		name: 'Base',
		chainId: 8453,
		nativeSymbol: 'ETH',
		rpcUrl: 'https://mainnet.base.org',
		explorerUrl: 'https://basescan.org',
		testnet: false,
		shownByDefault: true
	},
	{
		name: 'Polygon',
		chainId: 137,
		nativeSymbol: 'POL',
		rpcUrl: 'https://polygon-bor-rpc.publicnode.com',
		explorerUrl: 'https://polygonscan.com',
		testnet: false,
		shownByDefault: true
	},
	{
		name: 'Arbitrum',
		chainId: 42161,
		nativeSymbol: 'ETH',
		rpcUrl: 'https://arb1.arbitrum.io/rpc',
		explorerUrl: 'https://arbiscan.io',
		testnet: false,
		shownByDefault: true
	},
	{
		name: 'Avalanche',
		chainId: 43114,
		nativeSymbol: 'AVAX',
		rpcUrl: 'https://api.avax.network/ext/bc/C/rpc',
		explorerUrl: 'https://snowtrace.io',
		testnet: false,
		shownByDefault: true
	},
	{
		name: 'Optimism',
		chainId: 10,
		nativeSymbol: 'ETH',
		rpcUrl: 'https://mainnet.optimism.io',
		explorerUrl: 'https://optimistic.etherscan.io',
		testnet: false,
		shownByDefault: true
	},
	{
		name: 'Monad',
		chainId: 143,
		nativeSymbol: 'MON',
		rpcUrl: 'https://rpc.monad.xyz',
		explorerUrl: 'https://monadscan.com',
		testnet: false,
		shownByDefault: true
	},
	{
		name: 'Robinhood Chain',
		chainId: 4663,
		nativeSymbol: 'ETH',
		rpcUrl: 'https://rpc.mainnet.chain.robinhood.com',
		explorerUrl: 'https://robinhoodchain.blockscout.com',
		testnet: false,
		shownByDefault: true
	},
	{
		name: 'Arc',
		chainId: 5042,
		nativeSymbol: 'USDC',
		rpcUrl: 'https://rpc.mainnet.arc.io',
		explorerUrl: 'https://explorer.arc.io',
		testnet: false,
		shownByDefault: true
	},
	{
		name: 'X Layer',
		chainId: 196,
		nativeSymbol: 'OKB',
		rpcUrl: 'https://rpc.xlayer.tech',
		explorerUrl: 'https://www.oklink.com/xlayer',
		testnet: false,
		shownByDefault: true
	},
	{
		name: 'Mantle',
		chainId: 5000,
		nativeSymbol: 'MNT',
		rpcUrl: 'https://rpc.mantle.xyz',
		explorerUrl: 'https://mantlescan.xyz',
		testnet: false,
		shownByDefault: true
	},
	{
		name: 'Gnosis',
		chainId: 100,
		nativeSymbol: 'xDAI',
		rpcUrl: 'https://rpc.gnosischain.com',
		explorerUrl: 'https://gnosisscan.io',
		testnet: false,
		shownByDefault: true
	},
	{
		name: 'Tempo',
		chainId: 4217,
		nativeSymbol: 'USD',
		rpcUrl: 'https://rpc.mainnet.tempo.xyz',
		explorerUrl: 'https://explore.tempo.xyz',
		testnet: false,
		shownByDefault: true
	},
	{
		name: 'World Chain',
		chainId: 480,
		nativeSymbol: 'ETH',
		rpcUrl: 'https://worldchain.drpc.org',
		explorerUrl: 'https://worldscan.org',
		testnet: false,
		shownByDefault: true
	},
	{
		name: 'Celo',
		chainId: 42220,
		nativeSymbol: 'CELO',
		rpcUrl: 'https://forno.celo.org',
		explorerUrl: 'https://celoscan.io',
		testnet: false,
		shownByDefault: true
	},
	{
		name: 'Unichain',
		chainId: 130,
		nativeSymbol: 'ETH',
		rpcUrl: 'https://mainnet.unichain.org',
		explorerUrl: 'https://uniscan.xyz',
		testnet: false,
		shownByDefault: true
	},
	{
		name: 'Ink',
		chainId: 57073,
		nativeSymbol: 'ETH',
		rpcUrl: 'https://rpc-gel.inkonchain.com',
		explorerUrl: 'https://explorer.inkonchain.com',
		testnet: false,
		shownByDefault: true
	},
	{
		name: 'Soneium',
		chainId: 1868,
		nativeSymbol: 'ETH',
		rpcUrl: 'https://rpc.soneium.org',
		explorerUrl: 'https://soneium.blockscout.com',
		testnet: false,
		shownByDefault: true
	},
	{
		name: 'Kaia',
		chainId: 8217,
		nativeSymbol: 'KAIA',
		rpcUrl: 'https://public-en.node.kaia.io',
		explorerUrl: 'https://kaiascope.com',
		testnet: false,
		shownByDefault: true
	},
	{
		name: 'Stable',
		chainId: 988,
		nativeSymbol: 'USDT0',
		rpcUrl: 'https://rpc.stable.xyz',
		explorerUrl: 'https://stablescan.xyz',
		testnet: false,
		shownByDefault: false
	},
	{
		name: 'MegaETH',
		chainId: 4326,
		nativeSymbol: 'ETH',
		rpcUrl: 'https://megaeth.drpc.org',
		explorerUrl: 'https://megaeth.blockscout.com',
		testnet: false,
		shownByDefault: false
	},
	{
		name: 'Plume',
		chainId: 98866,
		nativeSymbol: 'PLUME',
		rpcUrl: 'https://rpc.plume.org',
		explorerUrl: 'https://explorer.plume.org',
		testnet: false,
		shownByDefault: false
	},
	{
		name: 'XRPL EVM',
		chainId: 1440000,
		nativeSymbol: 'XRP',
		rpcUrl: 'https://rpc.xrplevm.org',
		explorerUrl: 'https://explorer.xrplevm.org',
		testnet: false,
		shownByDefault: false
	},
	{
		name: 'Sepolia',
		chainId: 11155111,
		nativeSymbol: 'ETH',
		rpcUrl: 'https://ethereum-sepolia-rpc.publicnode.com',
		explorerUrl: 'https://sepolia.etherscan.io',
		testnet: true,
		shownByDefault: true
	},
	{
		name: 'Base Sepolia',
		chainId: 84532,
		nativeSymbol: 'ETH',
		rpcUrl: 'https://sepolia.base.org',
		explorerUrl: 'https://sepolia.basescan.org',
		testnet: true,
		shownByDefault: true
	},
	{
		name: 'Arbitrum Sepolia',
		chainId: 421614,
		nativeSymbol: 'ETH',
		rpcUrl: 'https://sepolia-rollup.arbitrum.io/rpc',
		explorerUrl: 'https://sepolia.arbiscan.io',
		testnet: true,
		shownByDefault: true
	},
	{
		name: 'OP Sepolia',
		chainId: 11155420,
		nativeSymbol: 'ETH',
		rpcUrl: 'https://sepolia.optimism.io',
		explorerUrl: 'https://sepolia-optimism.etherscan.io',
		testnet: true,
		shownByDefault: true
	},
	{
		name: 'Polygon Amoy',
		chainId: 80002,
		nativeSymbol: 'POL',
		rpcUrl: 'https://polygon-amoy-bor-rpc.publicnode.com',
		explorerUrl: 'https://amoy.polygonscan.com',
		testnet: true,
		shownByDefault: true
	},
	{
		name: 'BNB Chain Testnet',
		chainId: 97,
		nativeSymbol: 'tBNB',
		rpcUrl: 'https://bsc-testnet-rpc.publicnode.com',
		explorerUrl: 'https://testnet.bscscan.com',
		testnet: true,
		shownByDefault: true
	},
	{
		name: 'Avalanche Fuji',
		chainId: 43113,
		nativeSymbol: 'AVAX',
		rpcUrl: 'https://api.avax-test.network/ext/bc/C/rpc',
		explorerUrl: 'https://testnet.snowscan.xyz',
		testnet: true,
		shownByDefault: true
	},
	{
		name: 'Arc Testnet',
		chainId: 5042002,
		nativeSymbol: 'USDC',
		rpcUrl: 'https://rpc.testnet.arc.network',
		explorerUrl: 'https://explorer.testnet.arc.io',
		testnet: true,
		shownByDefault: true
	},
	{
		name: 'Tempo Moderato',
		chainId: 42431,
		nativeSymbol: 'USD',
		rpcUrl: 'https://rpc.moderato.tempo.xyz',
		explorerUrl: 'https://explore.testnet.tempo.xyz',
		testnet: true,
		shownByDefault: true
	}
];

/** A built-in network by chain id, or `undefined` for one Vela does not ship. */
export const builtinChain = (chainId: number): BuiltinChain | undefined =>
	BUILTIN_CHAINS.find((chain) => chain.chainId === chainId);

/**
 * The built-in mainnets, as the landing page lists them. Twenty are in every
 * person's lists from the start (`shownByDefault`, the core's
 * `shown_by_default`); the last four are Vela networks all the same, added
 * back in Settings → Add network. `networks.test.ts` also fails on a
 * `home.networks.heading` whose number no longer matches the shown ones. The
 * site said "12 networks" for a week after the wallet shipped 24 (spec 080);
 * this is the check that would have said so.
 */
export const BUILT_IN_NETWORKS = BUILTIN_CHAINS.filter((chain) => !chain.testnet);

/** The networks in every person's lists from the start: the ones the landing page draws and counts. */
export const SHOWN_NETWORKS = BUILT_IN_NETWORKS.filter((n) => n.shownByDefault);

/**
 * The logos the wallet ships (spec 111 B3): `assets/logos/chains/eip155-<id>.png`
 * at the repository root, the same files every Vela app draws from its own
 * bundle. Vite fingerprints them into this site's build, so the page fetches
 * nothing about a network from anywhere else. A network with no bundled logo
 * gets `null` and is drawn with its initial, as in the wallet.
 */
const BUNDLED_LOGOS = import.meta.glob<string>('../../../../assets/logos/chains/eip155-*.png', {
	eager: true,
	query: '?url',
	import: 'default'
});

export const chainLogo = (chainId: number): string | null =>
	BUNDLED_LOGOS[`../../../../assets/logos/chains/eip155-${chainId}.png`] ?? null;
