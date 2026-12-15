import { describe, expect, it } from 'vitest';
import type { ChainClient } from './evm';
import { CONTRACT_ADDRESS } from './chain';
import { registryDeployment } from './registry-deployment';
import { REGISTRY_CHAINS, readRegistryChain } from './registry-chains';

describe('not deployed', () => {
	const viaCode = (result: unknown) => ({ request: async () => result }) as unknown as ChainClient;

	it('is "not deployed" only on a well-formed empty code answer', async () => {
		expect(await registryDeployment(viaCode('0x'), CONTRACT_ADDRESS)).toBe('not-deployed');
		expect(await registryDeployment(viaCode('0x6080604052'), CONTRACT_ADDRESS)).toBe('deployed');
		// A node that answers an error inside `result` is a failed read, not "no contract".
		await expect(
			registryDeployment(viaCode({ code: 503, message: 'unavailable' }), CONTRACT_ADDRESS)
		).rejects.toThrow();
		await expect(registryDeployment(viaCode(undefined), CONTRACT_ADDRESS)).rejects.toThrow();
	});

	it('asks about the contract it is given', async () => {
		const asked: unknown[] = [];
		const client = {
			request: async ({ params }: { params: unknown[] }) => (asked.push(params[0]), '0x')
		} as unknown as ChainClient;
		expect(await registryDeployment(client, CONTRACT_ADDRESS)).toBe('not-deployed');
		expect(asked).toEqual([CONTRACT_ADDRESS]);
	});
});

describe('registry chains', () => {
	it('are Gnosis and Ethereum, mainnets only', () => {
		expect(REGISTRY_CHAINS.map((c) => c.chainId)).toEqual([100, 1]);
	});

	it('read an unknown ?chain= as the default', () => {
		expect(readRegistryChain('ethereum')).toBe('ethereum');
		expect(readRegistryChain('chiado')).toBe('gnosis');
		expect(readRegistryChain(null)).toBe('gnosis');
	});
});
