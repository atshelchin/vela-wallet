/**
 * Vela Connect's reading of the network catalog (`./chains`), held to the
 * core by the shared vectors (`site-start-chain.json`, `switches`): the
 * refusal's code and sentence, word for word, as `network_space` says them.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
	catalogChainIds,
	chainKnown,
	parseChainId,
	switchChainParam,
	switchRefusal,
	toHexChainId,
	withLastChain
} from './chains';

describe('a chain id, in every shape a site sends', () => {
	it('reads it', () => {
		expect(parseChainId(100)).toBe(100);
		expect(parseChainId('0x64')).toBe(100);
		expect(parseChainId('100')).toBe(100);
		expect(parseChainId('nonsense')).toBe(0);
	});

	it('writes it the minimal way EIP-1193 asks for', () => {
		expect(toHexChainId(1)).toBe('0x1');
		expect(toHexChainId(100)).toBe('0x64');
		expect(toHexChainId('0x64')).toBe('0x64');
		// Nonsense becomes mainnet rather than `0xNaN` on a site's screen.
		expect(toHexChainId(0)).toBe('0x1');
	});

	it('reads the chain a switch names, in either spelling, and refuses the rest', () => {
		expect(switchChainParam([{ chainId: '0x64' }])).toBe(100);
		expect(switchChainParam([{ chainId: '8453' }])).toBe(8453);
		expect(switchChainParam([{ chainId: 1 }])).toBe(1);
		expect(switchChainParam([])).toBe(0);
		expect(switchChainParam([{ chainId: 'mainnet' }])).toBe(0);
		expect(switchChainParam(null)).toBe(0);
	});
});

describe('the catalog', () => {
	it('knows a network of the space NOT in front — 4902 only for one Vela lacks', () => {
		const catalog = {
			space: 'mainnet',
			order: [1, 8453],
			chains: { '1': {}, '8453': {}, '5042002': {} }
		};
		expect(catalogChainIds(catalog)).toEqual([1, 8453, 5042002]);
		expect(chainKnown(catalog, 5042002)).toBe(true);
		expect(chainKnown(catalog, 424242)).toBe(false);
		expect(chainKnown(undefined, 1)).toBe(false);
		expect(catalogChainIds(null)).toEqual([]);
	});

	it('a site moves only within the space in front — the shared switch vectors (spec 105)', () => {
		const { switches } = JSON.parse(
			readFileSync(
				fileURLToPath(
					new URL(
						'../../../../../rust/crates/vela-core/tests/vectors/site-start-chain.json',
						import.meta.url
					)
				),
				'utf8'
			)
		) as {
			switches: {
				name: string;
				space: 'mainnet' | 'testnet';
				space_chain_ids: number[];
				known: number[];
				chain: number;
				allowed: boolean;
				refused?: 'otherSpace' | 'unknown';
				message?: string;
			}[];
		};
		expect(switches.length).toBeGreaterThanOrEqual(4);
		for (const s of switches) {
			const catalog = {
				space: s.space,
				order: s.space_chain_ids,
				chains: Object.fromEntries(s.known.map((id) => [String(id), { chainId: id }]))
			};
			const refusal = switchRefusal(catalog, s.chain);
			expect(refusal === null, s.name).toBe(s.allowed);
			if (s.refused) {
				expect(refusal?.code, s.name).toBe(4902);
				// The sentence word for word — the core's and the corpus's English.
				expect(refusal?.message, s.name).toBe(s.message);
			}
		}
	});

	it('records the chain a site switched to, in the catalog’s space', () => {
		const catalog = { space: 'testnet' };
		expect(withLastChain(catalog, undefined, 84532)).toEqual({ testnet: 84532 });
		expect(withLastChain(catalog, { mainnet: 100 }, 84532)).toEqual({
			mainnet: 100,
			testnet: 84532
		});
		// Nothing new to write.
		expect(withLastChain(catalog, { testnet: 84532 }, 84532)).toBeNull();
		// A switch to the other space's chain keeps the last one used here.
		const listed = { space: 'testnet', order: [11155111, 84532, 5042002] };
		expect(withLastChain(listed, { testnet: 5042002 }, 1)).toBeNull();
		expect(withLastChain(listed, { testnet: 5042002 }, 84532)).toEqual({ testnet: 84532 });
		expect(withLastChain({}, {}, 84532)).toBeNull();
	});
});
