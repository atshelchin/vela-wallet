import { describe, expect, it } from 'vitest';
import { anyChainAuthorization } from './network.ts';
import input32 from '../fixtures/expert/32-7702-authorization-chainid-0.json';

describe('an EIP-7702 authorization for chain ID 0 (u23 F5)', () => {
	it('is read as valid on every chain, not as naming no network', () => {
		expect(anyChainAuthorization(JSON.stringify(input32.request))).toBe(true);
		expect(
			anyChainAuthorization(
				JSON.stringify({
					method: 'wallet_signAuthorization',
					params: [{ ...input32.request, chainId: 0 }]
				})
			)
		).toBe(true);
	});
	it('a chain-specific authorization, a transaction without a chain, text: not', () => {
		expect(anyChainAuthorization(JSON.stringify({ ...input32.request, chainId: '0x1' }))).toBe(
			false
		);
		expect(
			anyChainAuthorization('{"to":"0x1111111111111111111111111111111111111111","data":"0x"}')
		).toBe(false);
		expect(anyChainAuthorization('hello')).toBe(false);
	});
});
