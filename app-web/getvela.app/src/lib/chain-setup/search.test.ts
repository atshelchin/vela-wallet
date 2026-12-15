import { describe, expect, it } from 'vitest';
import { BUILTIN_HITS, rank, search, type ChainHit } from './search';

const idx: ChainHit[] = [
	{ chainId: 1, name: 'Ethereum', nativeCurrencySymbol: 'ETH', testnet: false },
	{ chainId: 5042, name: 'Arc', nativeCurrencySymbol: 'USDC', testnet: false },
	{ chainId: 5042002, name: 'Arc Testnet', nativeCurrencySymbol: 'USDC', testnet: true },
	{ chainId: 50420, name: 'Somechain', nativeCurrencySymbol: 'SOME', testnet: false },
	{ chainId: 100, name: 'Gnosis', nativeCurrencySymbol: 'xDAI', testnet: false },
	{ chainId: 42161, name: 'Arbitrum', nativeCurrencySymbol: 'ETH', testnet: false },
	{ chainId: 988, name: 'Stable', nativeCurrencySymbol: 'USDT0', testnet: false }
];

describe('search', () => {
	it('an exact chain id wins over ids that merely start with it, and a testnet sinks below a mainnet', () => {
		expect(search(idx, '5042').map((h) => h.chainId)).toEqual([5042, 50420, 5042002]);
	});
	it('a symbol finds every chain whose gas coin it is, mainnets first', () => {
		expect(search(idx, 'usdc').map((h) => h.chainId)).toEqual([5042, 5042002]);
		expect(search(idx, 'eth').map((h) => h.chainId)).toEqual([1, 42161]);
	});
	it('a name prefix is case-insensitive and ranks above a substring', () => {
		expect(search(idx, 'Arc').map((h) => h.chainId)).toEqual([5042, 5042002]);
		expect(search(idx, 'chain').map((h) => h.name)).toContain('Somechain');
	});
	it('nothing matches an empty or unrelated query', () => {
		expect(search(idx, '')).toEqual([]);
		expect(search(idx, 'zzzz')).toEqual([]);
		expect(rank(idx[0], '')).toBeNull();
	});
	it('searches the networks the wallet ships, and nothing else', () => {
		expect(search(BUILTIN_HITS, 'arc').map((h) => h.chainId)).toEqual([5042, 5042002]);
		expect(search(BUILTIN_HITS, 'Ethereum')[0]?.chainId).toBe(1);
		// A chain Vela does not ship has no entry to suggest; its RPC URL is the way in.
		expect(search(BUILTIN_HITS, '777777')).toEqual([]);
		// Spec 111 D14: nor one it no longer ships.
		expect(search(BUILTIN_HITS, 'gnosis')).toEqual([]);
		expect(search(BUILTIN_HITS, '43114')).toEqual([]);
		expect(BUILTIN_HITS).toHaveLength(12);
	});
});
