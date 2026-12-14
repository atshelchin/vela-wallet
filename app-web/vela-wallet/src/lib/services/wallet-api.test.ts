/**
 * Which balances a chain's read covers is the CORE's (spec 082 RE9, G24;
 * spec 111 B4): `balance_dashboard::read_plan`, which every client reads —
 * the native coin, the built-in stablecoins, the person's own tokens. The
 * iPhone read only the native coin and custom tokens, so USDC on Base was
 * missing from its total; and a CELO "wrapped native" counted one holding
 * twice (spec 038). These pin what the web's multicall asks for.
 */
import '#lib/i18n/wasm-init.server.ts';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Call3 } from './abi';

const { BASE, CELO, USDC_BASE, GOLD_TOKEN, CUSTOM, asked, wire } = vi.hoisted(() => ({
	BASE: 8453,
	CELO: 42220,
	USDC_BASE: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
	GOLD_TOKEN: '0x471EcE3750Da237f93B8E339c536989b8978a438',
	CUSTOM: '0x' + 'cc'.repeat(20),
	/** Every multicall's calls, per chain, in the order they were asked. */
	asked: new Map<number, { target: string; allowFailure: boolean; callData: string }[]>(),
	/** Each encoded multicall, by the token `encAggregate3` handed back. */
	wire: new Map<string, { target: string; allowFailure: boolean; callData: string }[]>()
}));

vi.mock('./rpc-pool', () => ({
	// The multicall's data is the token below; the chain it was sent on is
	// what files its calls — reads of several chains run at once.
	poolRpcCall: async (_method: string, params: unknown[], chainId: number) => {
		const data = (params[0] as { data: string }).data;
		asked.set(chainId, wire.get(data) ?? []);
		return { result: data };
	},
	getFailedRpcChains: () => new Set<number>(),
	getRateLimitedChains: () => new Set<number>()
}));

vi.mock('./abi', async (importOriginal) => {
	const actual = await importOriginal<typeof import('./abi')>();
	return {
		...actual,
		encAggregate3: (calls: Call3[]) => {
			const token = '0x' + (wire.size + 1).toString(16).padStart(8, '0');
			wire.set(token, calls);
			return token;
		},
		decAggregate3: (hex: string) =>
			(wire.get(hex) ?? []).map(() => ({ success: true, data: '0x' + '0'.repeat(64) }))
	};
});

vi.mock('./records', () => ({
	loadCustomTokens: async () => [
		{ chainId: BASE, contractAddress: CUSTOM, symbol: 'MINE', name: 'Mine', decimals: 9 },
		// …and Celo's GoldToken, which IS the native coin: never read twice.
		{ chainId: CELO, contractAddress: GOLD_TOKEN, symbol: 'CELO', name: 'Celo', decimals: 18 },
		// The person also added USDC by hand: it is read once, as the built-in one.
		{
			chainId: BASE,
			contractAddress: USDC_BASE.toLowerCase(),
			symbol: 'USDC',
			name: 'USD Coin',
			decimals: 6
		}
	]
}));

vi.mock('./chainlink-feeds', () => ({
	readFeedRounds: async () => ({}),
	lastKnownRounds: async () => ({}),
	feedPriceUsd: () => null
}));

vi.mock('./networks', async (importOriginal) => {
	const actual = await importOriginal<typeof import('./networks')>();
	const base = actual.getAllNetworksSync().find((n) => n.chainId === BASE)!;
	// Celo is no network Vela ships since spec 111 D14: a person who held
	// something there keeps it as a network of their own.
	const celo = {
		...base,
		id: 'custom-42220',
		displayName: 'Celo',
		chainId: CELO,
		rpcURL: 'https://celo-rpc.publicnode.com',
		explorerURL: 'https://celoscan.io'
	};
	const only = [base, celo];
	return { ...actual, getAllNetworksSync: () => only, spaceNetworksSync: () => only };
});

import { clearTokenCache, fetchTokens } from './wallet-api';
import { encBalanceOf, encGetEthBalance, MULTICALL3 } from './abi';
import { balanceReadPlan } from '#lib/core/kernels.ts';

/** The chain's built-in stablecoins, in the core's order (lowercase). */
function builtinStables(chainId: number): string[] {
	return balanceReadPlan(chainId, [])
		.filter((slot) => slot.kind === 'stable')
		.map((slot) => slot.contract!.toLowerCase());
}

const ADDRESS = '0x2C1c940000000000000000000000000000347c23';

beforeEach(() => {
	clearTokenCache();
	asked.clear();
	wire.clear();
	vi.spyOn(console, 'log').mockImplementation(() => {});
});

/** The balance reads of one chain's multicall, as `target:kind`. */
function balanceReads(chainId: number): string[] {
	return (asked.get(chainId) ?? []).flatMap((call) => {
		if (call.target === MULTICALL3 && call.callData === encGetEthBalance(ADDRESS)) {
			return ['native'];
		}
		if (call.callData === encBalanceOf(ADDRESS)) return [call.target.toLowerCase()];
		return [];
	});
}

describe('the balance read plan is the core’s (spec 082 RE9)', () => {
	it('Base reads USDC, in the order native → built-in stables → the person’s tokens', async () => {
		await fetchTokens(ADDRESS);
		const stables = builtinStables(BASE);
		expect(stables).toContain(USDC_BASE.toLowerCase());
		expect(balanceReads(BASE)).toEqual(['native', ...stables, CUSTOM]);
	});

	it('a contract is read once, however many lists name it', async () => {
		await fetchTokens(ADDRESS);
		const reads = balanceReads(BASE);
		expect(reads.filter((r) => r === USDC_BASE.toLowerCase())).toHaveLength(1);
	});

	it("Celo's GoldToken is the native coin, so it is not read a second time as a token", async () => {
		await fetchTokens(ADDRESS);
		// No built-in stablecoin on a network the person keeps (spec 111 D14).
		expect(builtinStables(CELO)).toEqual([]);
		expect(balanceReads(CELO)).toEqual(['native']);
		expect(balanceReads(CELO)).not.toContain(GOLD_TOKEN.toLowerCase());
	});
});
