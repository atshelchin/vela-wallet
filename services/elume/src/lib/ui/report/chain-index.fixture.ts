/**
 * For tests: rows of the chain directory's index (`chainIndexUrl`, its `data`), copied
 * verbatim from the live file of 2026-11-16 (`t`): [chainId, name, shortName, nativeCurrencySymbol].
 */
const ROWS: [number, string, string, string][] = [
	[1, 'Ethereum Mainnet', 'eth', 'ETH'],
	[10, 'OP Mainnet', 'oeth', 'ETH'],
	[54, 'Openpiece Mainnet', 'OP', 'BELLY'],
	[56, 'BNB Smart Chain Mainnet', 'bnb', 'BNB'],
	[69, 'Optimism Kovan', 'okov', 'ETH'],
	[97, 'BNB Smart Chain Testnet', 'bnbt', 'tBNB'],
	[118, 'Arcology Testnet', 'arcology', 'Acol'],
	[137, 'Polygon Mainnet', 'pol', 'POL'],
	[195, 'X Layer Testnet', 'tokb', 'OKB'],
	[196, 'X Layer Mainnet', 'okb', 'OKB'],
	[204, 'opBNB Mainnet', 'obnb', 'BNB'],
	[480, 'World Chain', 'wc', 'ETH'],
	[1001, 'Kaia Kairos Testnet', 'kaia-kairos', 'KAIA'],
	[1101, 'Polygon zkEVM', 'zkevm', 'ETH'],
	[1243, 'ARC Mainnet', 'ARC', 'ARC'],
	[1244, 'ARC Testnet', 'TARC', 'ARC'],
	[1578, 'StarCHAIN', 'starchain', 'STARX'],
	[1952, 'X Layer Testnet', 'tokb', 'OKB'],
	[2013, 'Panarchy', 'panarchy', 'GAS'],
	[4217, 'Tempo Mainnet', 'tempo-presto', 'USD'],
	[4663, 'Robinhood Chain', 'robinhoodchain', 'ETH'],
	[4801, 'World Chain Sepolia Testnet', 'wcsep', 'ETH'],
	[5042, 'Arc', 'arc-mainnet', 'USDC'],
	[5611, 'opBNB Testnet', 'obnbt', 'tBNB'],
	[5615, 'Arcturus Testneet', 'arcturus-testnet', 'tARC'],
	[5616, 'Arcturus Chain Testnet', 'ARCT', 'tARCT'],
	[8217, 'Kaia Mainnet', 'kaia-mainnet', 'KAIA'],
	[8453, 'Base', 'base', 'ETH'],
	[42161, 'Arbitrum One', 'arb1', 'ETH'],
	[42429, 'Tempo Testnet Andantino (Deprecated)', 'tempo-andantino', 'USD'],
	[42431, 'Tempo Testnet Moderato', 'tempo-moderato', 'USD'],
	[43113, 'Avalanche Fuji Testnet', 'Fuji', 'AVAX'],
	[43114, 'Avalanche C-Chain', 'avax', 'AVAX'],
	[46630, 'Robinhood Chain Testnet', 'rh-testnet', 'ETH'],
	[80001, 'Mumbai', 'maticmum', 'MATIC'],
	[80002, 'Amoy', 'polygonamoy', 'POL'],
	[84532, 'Base Sepolia Testnet', 'basesep', 'ETH'],
	[421614, 'Arbitrum Sepolia', 'arb-sep', 'ETH'],
	[560048, 'Ethereum Hoodi', 'hoe', 'ETH'],
	[4278608, 'Arcadia Mainnet', 'aip', 'AIP'],
	[5042002, 'Arc Network Testnet', 'arc-testnet', 'USDC'],
	[11155111, 'Ethereum Sepolia', 'sep', 'ETH'],
	[11155420, 'OP Sepolia Testnet', 'opsep', 'ETH']
];

/** The index file's shape, with these rows (and the Fuse index the picker ignores). */
export const CHAIN_INDEX_JSON = {
	v: '3.0.0',
	t: '2026-11-16T05:02:45.013Z',
	data: ROWS.map(([chainId, name, shortName, nativeCurrencySymbol]) => ({
		chainId,
		name,
		shortName,
		nativeCurrencySymbol,
		hasLogo: true
	})),
	index: { keys: [], records: [] }
};
